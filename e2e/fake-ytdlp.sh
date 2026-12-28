#!/bin/sh
# Used by CI (docker-compose.ci.yml) so tests never depend on YouTube itself.
# Stand-in for yt-dlp in tests: writes the fixture clip where -o points.
out=""
while [ $# -gt 0 ]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    --) shift; url="$1"; shift ;;
    *) shift ;;
  esac
done
case "$url" in *NoSuchVideo*) echo "ERROR: [youtube] NoSuchVideo: Video unavailable" >&2; exit 1 ;; esac
dest=$(printf '%s' "$out" | sed 's/%(ext)s/webm/')
cp "${FAKE_YTDLP_CLIP:-/fake/archived-clip.webm}" "$dest"
