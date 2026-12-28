import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { access, constants, mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import Busboy from 'busboy';
import { HttpError, sniffUpload } from './validate.mjs';

export const INCOMING = 'incoming';
/**
 * Checks that this process can write uploads: <mediaDir> and <mediaDir>/incoming.
 * Resolves null when all is well, otherwise a message saying what to fix.
 */
export async function mediaProblem(mediaDir) {
  const dir = join(mediaDir, INCOMING);
  try {
    await mkdir(dir, { recursive: true });
    await access(mediaDir, constants.W_OK);
    await access(dir, constants.W_OK);
    return null;
  } catch (err) {
    const uid = process.getuid?.() ?? '?';
    return `${err.path ?? dir} is not writable by uid ${uid} (${err.code ?? err.message}); uploads and conversions will fail. With Docker Compose, run "docker compose up -d" again so the init container fixes the owners.`;
  }
}

const JSON_LIMIT = 1024 * 1024;
const NOT_ACCEPTED = 'that file is not a video, a ZIP of videos or a sidecar .json';

/**
 * Streams one multipart upload to <mediaDir>/incoming/, which nginx never serves.
 * The file is written under a temp name and identified from its first bytes (the
 * browser's declared type and the file name are ignored): a video in any common
 * container, a ZIP, or a sidecar JSON file. It is then renamed to <uuid>.<ext> for
 * the worker to convert. Anything unexpected deletes it.
 * Resolves { fields, file: { name, type, ext, size, originalName } }.
 */
export function receiveUpload(req, { mediaDir, maxBytes }) {
  return new Promise((resolve, reject) => {
    const type = req.headers['content-type'] ?? '';
    if (!type.startsWith('multipart/form-data')) return reject(new HttpError(415, 'send the file as multipart/form-data'));

    let bb;
    try {
      bb = Busboy({ headers: req.headers, limits: { files: 1, fileSize: maxBytes, fields: 20, fieldSize: 4096, parts: 25 } });
    } catch {
      return reject(new HttpError(400, 'malformed upload'));
    }

    const dir = join(mediaDir, INCOMING);
    const fields = {};
    let tmpPath = null;
    let fileInfo = null;
    let failure = null;
    let writing = null;

    const fail = (err) => {
      if (!failure) failure = err;
    };

    bb.on('field', (name, value, info) => {
      if (info.valueTruncated) fail(new HttpError(400, `${name} is too long`));
      fields[name] = value;
    });

    bb.on('file', (name, stream, info) => {
      if (name !== 'file' || tmpPath) {
        fail(new HttpError(400, 'send exactly one file, in the "file" field'));
        stream.resume();
        return;
      }
      const id = randomUUID();
      tmpPath = join(dir, `.upload-${id}`);
      const out = createWriteStream(tmpPath, { flags: 'wx', mode: 0o644 });
      let head = Buffer.alloc(0);
      let size = 0;
      let kind = null;
      let stopped = false;
      const stop = (err) => {
        fail(err);
        if (stopped) return;
        stopped = true;
        stream.unpipe(out);
        out.end();
        stream.resume();
      };
      stream.on('data', (chunk) => {
        if (head.length < 512) head = Buffer.concat([head, chunk.subarray(0, 512 - head.length)]);
        size += chunk.length;
        // As soon as the header is in, stop writing anything we don't accept.
        if (!kind && !stopped && head.length >= 512) {
          kind = sniffUpload(head);
          if (!kind) stop(new HttpError(415, NOT_ACCEPTED));
        }
        if (kind?.type === 'json' && size > JSON_LIMIT) stop(new HttpError(413, 'a sidecar .json may be at most 1 MB'));
      });
      stream.on('limit', () => fail(new HttpError(413, `the file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`)));
      writing = new Promise((done) => {
        out.on('finish', done);
        out.on('error', (err) => {
          fail(new HttpError(500, `could not save the file (${err.code ?? 'error'})`));
          done();
        });
      });
      stream.pipe(out);
      stream.on('end', () => {
        kind ??= sniffUpload(head);
        if (size === 0) fail(new HttpError(400, 'the file is empty'));
        else if (!kind) fail(new HttpError(415, NOT_ACCEPTED));
        const originalName = typeof info?.filename === 'string' ? info.filename.slice(0, 255) : null;
        fileInfo = { id, size, originalName, ...(kind ?? {}) };
      });
    });

    bb.on('error', () => fail(new HttpError(400, 'malformed upload')));
    bb.on('close', async () => {
      await writing;
      const cleanup = () => (tmpPath ? rm(tmpPath, { force: true }) : Promise.resolve());
      if (failure || !fileInfo) {
        await cleanup();
        return reject(failure ?? new HttpError(400, 'no file was attached'));
      }
      const name = `${fileInfo.id}.${fileInfo.ext}`;
      try {
        await rename(tmpPath, join(dir, name));
      } catch (err) {
        await cleanup();
        return reject(new HttpError(500, `could not save the file (${err.code ?? 'error'})`));
      }
      resolve({
        fields,
        file: { name, type: fileInfo.type, ext: fileInfo.ext, size: fileInfo.size, originalName: fileInfo.originalName },
      });
    });

    req.on('aborted', () => fail(new HttpError(400, 'upload was interrupted')));
    mkdir(dir, { recursive: true }).then(
      () => req.pipe(bb),
      (err) => reject(new HttpError(500, `could not save the file: ${dir} is not writable (${err.code ?? 'error'})`)),
    );
  });
}
