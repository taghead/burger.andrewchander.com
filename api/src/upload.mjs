import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import Busboy from 'busboy';
import { HttpError, sniffVideo } from './validate.mjs';

/**
 * Streams one multipart video upload to disk. The file is written under a temp
 * name, identified from its first bytes (the browser's declared type is
 * ignored), then renamed to <uuid>.<ext>. Anything unexpected deletes it.
 * Resolves { fields, file: { name, mime, size } }.
 */
export function receiveUpload(req, { mediaDir, maxBytes }) {
  return new Promise((resolve, reject) => {
    const type = req.headers['content-type'] ?? '';
    if (!type.startsWith('multipart/form-data')) return reject(new HttpError(415, 'send the video as multipart/form-data'));

    let bb;
    try {
      bb = Busboy({ headers: req.headers, limits: { files: 1, fileSize: maxBytes, fields: 20, fieldSize: 4096, parts: 25 } });
    } catch {
      return reject(new HttpError(400, 'malformed upload'));
    }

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

    bb.on('file', (name, stream) => {
      if (name !== 'file' || tmpPath) {
        fail(new HttpError(400, 'send exactly one file, in the "file" field'));
        stream.resume();
        return;
      }
      const id = randomUUID();
      tmpPath = join(mediaDir, `.upload-${id}`);
      const out = createWriteStream(tmpPath, { flags: 'wx', mode: 0o644 });
      let head = Buffer.alloc(0);
      let size = 0;
      let checked = false;
      stream.on('data', (chunk) => {
        if (head.length < 64) head = Buffer.concat([head, chunk.subarray(0, 64 - head.length)]);
        size += chunk.length;
        // As soon as the header is in, stop writing anything that isn't a video.
        if (!checked && head.length >= 64) {
          checked = true;
          if (!sniffVideo(head)) {
            fail(new HttpError(415, 'that file is not an MP4, WebM, MOV or Ogg video'));
            stream.unpipe(out);
            out.end();
            stream.resume();
          }
        }
      });
      stream.on('limit', () => fail(new HttpError(413, `the video is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`)));
      writing = new Promise((done) => {
        out.on('finish', done);
        out.on('error', (err) => {
          fail(new HttpError(500, `could not save the video (${err.code ?? 'error'})`));
          done();
        });
      });
      stream.pipe(out);
      stream.on('end', () => {
        const kind = sniffVideo(head);
        if (size === 0) fail(new HttpError(400, 'the file is empty'));
        else if (!kind) fail(new HttpError(415, 'that file is not an MP4, WebM, MOV or Ogg video'));
        fileInfo = { id, size, ...(kind ?? {}) };
      });
    });

    bb.on('error', () => fail(new HttpError(400, 'malformed upload')));
    bb.on('close', async () => {
      await writing;
      const cleanup = () => (tmpPath ? rm(tmpPath, { force: true }) : Promise.resolve());
      if (failure || !fileInfo) {
        await cleanup();
        return reject(failure ?? new HttpError(400, 'no video was attached'));
      }
      const name = `${fileInfo.id}.${fileInfo.ext}`;
      try {
        await rename(tmpPath, join(mediaDir, name));
      } catch {
        await cleanup();
        return reject(new HttpError(500, 'could not save the video'));
      }
      resolve({ fields, file: { name, mime: fileInfo.mime, size: fileInfo.size } });
    });

    req.on('aborted', () => fail(new HttpError(400, 'upload was interrupted')));
    req.pipe(bb);
  });
}
