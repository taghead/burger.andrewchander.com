# Dead clips from the original 2021 playlist

The original site had 12 YouTube clips. These 7 are no longer available (checked
2026-12-28 with YouTube's oEmbed endpoint) and have been **removed** from the
built-in playlist rather than replaced. If you have archived copies, upload them in the
admin area (or in a ZIP with `sidecars.json`, see the README) with the original link as
the source, and they'll play in the YouTube-style "archived copy" player.

| # | Original link | Status |
|---|---|---|
| 1 | https://www.youtube.com/watch?v=j8H4pm9Q-Rw | Not found (removed) |
| 2 | https://www.youtube.com/watch?v=ud-jsyDQBOY | Not found (removed) |
| 3 | https://www.youtube.com/watch?v=KcDVHkdrBlw | Forbidden (private, or embedding turned off) |
| 4 | https://www.youtube.com/watch?v=6f8jqEmDFVo | Not found (removed) |
| 5 | https://www.youtube.com/watch?v=1Ma4K2518NA | Not found (removed) |
| 6 | https://www.youtube.com/watch?v=doQljoFtBIs | Forbidden (private, or embedding turned off) |
| 7 | https://www.youtube.com/watch?v=0y0y-nRqn5Q | Not found (removed) |

The 5 originals that still work are the built-in playlist (`src/app/videos.json`).
The 13 clips that version 2.0.0 added as replacements were removed too.

A ready-made `sidecars.json` for these is in `examples/dead-links-sidecars.json`:
put it in a ZIP next to your video files (rename the files or edit `file`), and
upload the ZIP.
