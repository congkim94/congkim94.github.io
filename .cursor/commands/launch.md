# launch

From the project root, run:

```bash
bundle exec jekyll serve --host 0.0.0.0 --livereload --force_polling
```

- **`--force_polling`**: macOS + Cursor/VS Code often miss native file events; polling makes rebuilds reliable so LiveReload can fire.
- **`--host 0.0.0.0`**: listen on every interface. On this Mac open **http://127.0.0.1:4000/**. On a phone using the same Wi-Fi, open **http://<this-mac-lan-ip>:4000/** (find the address with `ipconfig getifaddr en0`). LiveReload follows whichever host the browser used.

Leave the terminal open. In the Jekyll log you should see **LiveReload: Browser connected** after a normal browser tab loads the page. Use a regular browser window (Chrome/Safari/Firefox); embedded/simple preview panes sometimes block WebSockets.

Stop with Ctrl+C.

This command will be available in chat with /launch
