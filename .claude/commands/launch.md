---
description: Start the local Jekyll dev server with LiveReload
---
From the project root, start the dev server in the background:

```bash
bundle exec jekyll serve --host 0.0.0.0 --livereload --force_polling
```

- `--force_polling`: macOS often misses native file events; polling keeps rebuilds and LiveReload reliable.
- `--host 0.0.0.0`: on this Mac open http://127.0.0.1:4000/. On a phone on the same Wi-Fi, open `http://<lan-ip>:4000/` (find it with `ipconfig getifaddr en0`).

Wait for "Server running" in the log, then tell me the URL. Use a regular browser tab; LiveReload logs "Browser connected" when it attaches. Stop with Ctrl+C.
