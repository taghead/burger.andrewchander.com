import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import yauzl from 'yauzl';

/*
 * Unpacks an import ZIP. Entries are never written under their own names: each
 * video goes to <outDir>/<uuid>.<ext>, sidecar JSON is read into memory (1 MB
 * each). Sizes are counted while reading, not trusted from the ZIP's headers, so
 * a "zip bomb" stops at the limits. Hidden files, macOS metadata, folders and
 * anything that isn't a video or .json are skipped and reported.
 */

export const VIDEO_EXTENSIONS = ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'avi', 'ogv', 'ogg', 'mpg', 'mpeg', 'ts', 'm2ts', 'mts', 'wmv', 'flv', '3gp'];
const JSON_LIMIT = 1024 * 1024;

const open = (file) =>
  new Promise((resolve, reject) =>
    yauzl.open(file, { lazyEntries: true, autoClose: true, strictFileNames: false, validateEntrySizes: true }, (err, zip) =>
      err ? reject(err) : resolve(zip),
    ),
  );

const openEntry = (zip, entry) =>
  new Promise((resolve, reject) => zip.openReadStream(entry, (err, stream) => (err ? reject(err) : resolve(stream))));

function counter(limit, onBytes, message) {
  let n = 0;
  return new Transform({
    transform(chunk, _enc, done) {
      n += chunk.length;
      if (n > limit) return done(new Error(message));
      onBytes(chunk.length);
      done(null, chunk);
    },
  });
}

/**
 * Returns { videos: [{ name, path, ext, size }], sidecars: [{ name, text }], skipped: [{ item, error }] }.
 * On a fatal problem (not a ZIP, over the limits) every extracted file is removed and it throws.
 */
export async function extractZip(zipFile, outDir, { maxFileBytes, maxTotalBytes, maxEntries = 1000 }) {
  const zip = await open(zipFile).catch(() => {
    throw new Error("that ZIP file couldn't be opened");
  });
  if (zip.entryCount > maxEntries * 4) {
    zip.close();
    throw new Error(`the ZIP has too many entries (over ${maxEntries * 4})`);
  }
  const videos = [];
  const sidecars = [];
  const skipped = [];
  let total = 0;
  const addTotal = (n) => {
    total += n;
    if (total > maxTotalBytes) throw new Error(`the ZIP unpacks to more than ${Math.round(maxTotalBytes / 1024 / 1024)} MB`);
  };

  try {
    await new Promise((resolve, reject) => {
      zip.on('error', reject);
      zip.on('end', resolve);
      zip.on('entry', async (entry) => {
        try {
          const name = entry.fileName.replace(/\\/g, '/');
          const base = name.split('/').pop();
          const ext = base.includes('.') ? base.split('.').pop().toLowerCase() : '';
          const hidden = name.split('/').some((part) => part.startsWith('.') || part === '__MACOSX');
          if (name.endsWith('/') || hidden) {
            // folders and metadata: nothing to report
          } else if (entry.generalPurposeBitFlag & 0x1) {
            skipped.push({ item: name, error: 'encrypted entries are not supported' });
          } else if (ext === 'json') {
            if (entry.uncompressedSize > JSON_LIMIT) skipped.push({ item: name, error: 'sidecar is larger than 1 MB' });
            else {
              const chunks = [];
              const stream = await openEntry(zip, entry);
              await pipeline(stream, counter(JSON_LIMIT, () => {}, 'sidecar is larger than 1 MB'), async function* (source) {
                for await (const chunk of source) chunks.push(chunk);
              });
              sidecars.push({ name, text: Buffer.concat(chunks).toString('utf8') });
            }
          } else if (VIDEO_EXTENSIONS.includes(ext)) {
            if (videos.length >= maxEntries) skipped.push({ item: name, error: `only the first ${maxEntries} videos are imported` });
            else if (entry.uncompressedSize > maxFileBytes) {
              skipped.push({ item: name, error: `larger than ${Math.round(maxFileBytes / 1024 / 1024)} MB` });
            } else {
              const path = join(outDir, `${randomUUID()}.${ext}`);
              videos.push({ name, path, ext, size: 0 });
              const record = videos[videos.length - 1];
              const stream = await openEntry(zip, entry);
              await pipeline(
                stream,
                counter(maxFileBytes, (n) => {
                  record.size += n;
                  addTotal(n);
                }, `${name} is larger than ${Math.round(maxFileBytes / 1024 / 1024)} MB`),
                createWriteStream(path, { flags: 'wx', mode: 0o644 }),
              );
            }
          } else {
            skipped.push({ item: name, error: 'not a video or sidecar .json' });
          }
          zip.readEntry();
        } catch (err) {
          reject(err);
        }
      });
      zip.readEntry();
    });
  } catch (err) {
    zip.close();
    await Promise.all(videos.map((v) => rm(v.path, { force: true })));
    throw new Error(err.message?.startsWith('the ZIP') || err.message?.includes('larger than') ? err.message : `the ZIP is damaged (${err.message})`);
  }
  return { videos, sidecars, skipped };
}
