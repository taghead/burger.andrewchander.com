import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

// Read DATE columns as 'YYYY-MM-DD' text. The default turns them into a local
// midnight Date, which shifts by a day when converted back in another timezone.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

export function createPool(dbConfig) {
  const pool = new pg.Pool({ ...dbConfig, max: 10, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 });
  pool.on('error', (err) => console.error('db pool error:', err.message));
  return pool;
}

/** Applies migrations/*.sql once each, in order, inside transactions. */
export async function migrate(pool) {
  const dir = new URL('../migrations/', import.meta.url);
  const files = (await readdir(dir)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  const client = await pool.connect();
  try {
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(new URL(file, dir), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`db: applied ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`migration ${file} failed: ${err.message}`);
      }
    }
  } finally {
    client.release();
  }
}

/** First start only: copy the built-in playlist into the database. */
export async function seed(pool, seedFile) {
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM videos');
  if (rows[0].n > 0) return 0;
  let list = [];
  try {
    list = JSON.parse(await readFile(seedFile, 'utf8'));
  } catch {
    return 0;
  }
  let added = 0;
  for (const v of list) {
    if (typeof v?.id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(v.id) || typeof v.title !== 'string') continue;
    await pool.query(
      `INSERT INTO videos (kind, youtube_id, title, status, source_platform, source_url, created_by)
       VALUES ('youtube', $1, $2, 'pending', 'youtube', $3, 'seed') ON CONFLICT DO NOTHING`,
      [v.id, v.title.slice(0, 200), `https://www.youtube.com/watch?v=${v.id}`],
    );
    added++;
  }
  console.log(`db: seeded ${added} clips from the built-in playlist`);
  return added;
}

/** Shape a row for the public playlist / admin list. */
export function toClip(row, { admin = false } = {}) {
  const clip = {
    id: row.id,
    kind: row.kind,
    title: row.title,
    source: {
      platform: row.source_platform,
      url: row.source_url,
      title: row.source_title,
      channel: row.source_channel,
      published: row.source_published ?? null,
      notes: row.source_notes,
    },
  };
  if (row.kind === 'youtube') clip.youtubeId = row.youtube_id;
  // A playable local file: converted uploads, and downloaded YouTube clips.
  if (row.status === 'ready' && row.file_name) {
    clip.src = `uploads/${row.file_name}`;
    clip.mime = row.mime;
  }
  if (admin) {
    clip.visible = row.visible;
    clip.status = row.status;
    clip.statusMessage = row.status_message ?? null;
    clip.sizeBytes = row.size_bytes === null ? null : Number(row.size_bytes);
    clip.durationS = row.duration_s ?? null;
    clip.createdAt = row.created_at;
    clip.createdBy = row.created_by;
  }
  return clip;
}

/** Public list: YouTube clips always (embed or local copy); uploads once converted. */
export const PUBLIC_WHERE = "visible AND (kind = 'youtube' OR (status = 'ready' AND file_name IS NOT NULL))";

export function toImport(row) {
  return {
    id: row.id,
    name: row.original_name,
    status: row.status,
    added: row.added,
    errors: row.errors ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
