-- Video library schema (runs inside the "burger" schema owned by burger_api).

CREATE TABLE videos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind             text NOT NULL CHECK (kind IN ('youtube', 'upload')),
  youtube_id       text CHECK (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  file_name        text CHECK (file_name ~ '^[0-9a-f-]{36}\.(mp4|webm|mov|ogv)$'),
  mime             text CHECK (mime IN ('video/mp4', 'video/webm', 'video/quicktime', 'video/ogg')),
  size_bytes       bigint CHECK (size_bytes > 0),
  title            text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  visible          boolean NOT NULL DEFAULT true,
  source_platform  text CHECK (source_platform IN ('youtube', 'tiktok', 'instagram', 'twitter', 'facebook', 'reddit', 'vimeo', 'other')),
  source_url       text CHECK (char_length(source_url) <= 2048),
  source_title     text CHECK (char_length(source_title) <= 200),
  source_channel   text CHECK (char_length(source_channel) <= 200),
  source_published date,
  source_notes     text CHECK (char_length(source_notes) <= 2000),
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       text,
  CONSTRAINT kind_fields CHECK (
    (kind = 'youtube' AND youtube_id IS NOT NULL AND file_name IS NULL)
    OR (kind = 'upload' AND file_name IS NOT NULL AND mime IS NOT NULL AND youtube_id IS NULL)
  )
);

CREATE UNIQUE INDEX videos_youtube_id_unique ON videos (youtube_id) WHERE youtube_id IS NOT NULL;
CREATE INDEX videos_visible_created ON videos (visible, created_at);

CREATE TABLE admins (
  email      text PRIMARY KEY CHECK (email = lower(email) AND char_length(email) <= 254),
  user_id    uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
