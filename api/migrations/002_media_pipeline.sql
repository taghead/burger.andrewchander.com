-- Media pipeline: uploads (and ZIP imports) are converted to WebM by the worker, and
-- YouTube clips get a local copy. `status` is the work queue:
--   pending    waiting for the worker
--   processing the worker has it
--   ready      playable from this server (uploads: converted; YouTube: downloaded)
--   failed     gave up after retries (YouTube clips still play from the embed)
--   skipped    YouTube downloads are switched off (YOUTUBE_DOWNLOAD=false)

ALTER TABLE videos
  ADD COLUMN status         text NOT NULL DEFAULT 'ready'
                            CHECK (status IN ('pending', 'processing', 'ready', 'failed', 'skipped')),
  ADD COLUMN status_message text CHECK (char_length(status_message) <= 500),
  ADD COLUMN attempts       int  NOT NULL DEFAULT 0,
  ADD COLUMN incoming_file  text CHECK (incoming_file ~ '^[0-9a-f-]{36}\.[a-z0-9]{2,5}$'),
  ADD COLUMN duration_s     real CHECK (duration_s >= 0),
  ADD COLUMN import_id      uuid,
  ADD COLUMN updated_at     timestamptz NOT NULL DEFAULT now();

-- Uploads may now wait for conversion without a playable file yet, and YouTube clips
-- may carry a downloaded copy.
ALTER TABLE videos DROP CONSTRAINT kind_fields;
ALTER TABLE videos ADD CONSTRAINT kind_fields CHECK (
  (kind = 'youtube' AND youtube_id IS NOT NULL)
  OR (kind = 'upload' AND youtube_id IS NULL AND (file_name IS NOT NULL OR status <> 'ready'))
);
ALTER TABLE videos ADD CONSTRAINT ready_has_file CHECK (
  status <> 'ready' OR kind = 'youtube' OR file_name IS NOT NULL
);
ALTER TABLE videos ADD CONSTRAINT file_has_mime CHECK (file_name IS NULL OR mime IS NOT NULL);

-- Existing YouTube clips get a local copy too.
UPDATE videos SET status = 'pending' WHERE kind = 'youtube' AND file_name IS NULL;

CREATE INDEX videos_queue ON videos (created_at) WHERE status IN ('pending', 'processing');

-- ZIP / sidecar imports, unpacked by the worker.
CREATE TABLE imports (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name     text NOT NULL CHECK (file_name ~ '^[0-9a-f-]{36}\.(zip|json)$'),
  original_name text CHECK (char_length(original_name) <= 255),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'done', 'failed')),
  added         int  NOT NULL DEFAULT 0,
  errors        jsonb NOT NULL DEFAULT '[]'::jsonb,
  visible       boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    text,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE videos ADD CONSTRAINT videos_import_fk FOREIGN KEY (import_id) REFERENCES imports (id) ON DELETE SET NULL;

-- Version 2.0.0 replaced the 7 dead clips of the original playlist with 13 others.
-- They are removed again; only rows the seed itself created, never clips an admin added.
DELETE FROM videos
WHERE created_by = 'seed' AND youtube_id IN (
  'B3kkddBq-pY', 'SnVT_Xge-Ek', 'FeC8bPMDP94', 'ZhZGJuVpBMM', 'eGW1UljfGyk', '0OKJjCVOePk',
  'TZ51n8Odbuc', '28-pwP2wg54', 'dn7qsrc_h_4', 'VIa2USvGDrM', 'JXCkcO3Yr2c', 'MPd3_nUnKK8',
  'mYBRTi8MM3c'
);
