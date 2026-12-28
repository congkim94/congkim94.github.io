# Mac apps

## Launch

- Build, then open that exact build by its path. `open -a Name` may start an older installed copy instead.
- **Check for a second copy.** An installed version and your build usually share one bundle identifier, so they share settings and data, and the old one may still be running in the menu bar. Find it with `pgrep -fl <AppName>`. Ask before quitting a copy that the user is using.
- **Read the build script before running it.** An install step often quits the running app and replaces the user's copy.
- Because they share data, testing can change the user's real library. Build from a copy of the source with its own bundle identifier, name and port, and give it its own home folder:

  ```bash
  open -n --env CFFIXED_USER_HOME=<temp folder> <path to the test build>.app
  ```

  Application Support and Downloads then resolve inside that folder (create them first). Confirm that files really appear there, and compare the real data before and after. If you can't isolate it, copy the app's data aside before any test that writes, and restore it afterward.
- An app that listens on the network brings up firewall and local network prompts, and other devices can see it. In the test copy, listen on 127.0.0.1 only and turn off Bonjour.
- First launch of a new build can trigger permission prompts (accessibility, screen recording, files). Those are for the user to approve.

## Drive

Use the session's computer-control tools if it has them, preferring ones that act on a single app without taking over the screen. Otherwise use the project's UI tests, and list what you couldn't drive under "Not tested".

Those tools may not find a menu bar app, or one outside the Applications folder. In that case add a small inspector to the test copy, never to the project: a timer that reads commands from a file, opens the menu or window through the app's own action, and saves each window with `bitmapImageRepForCachingDisplay` and `cacheDisplay`. It needs no permissions and doesn't take the user's focus. Its pictures leave out blur and translucency, and a popover follows the menu bar's appearance, so set `popover.appearance` to see light mode.

Watch the log while driving, and check `~/Library/Logs/DiagnosticReports` for new crash reports afterward:

```bash
log stream --level error --predicate 'process == "<AppName>"'
```

## Cases particular to the Mac

- Close the last window, reopen from the Dock, quit and relaunch. Is state restored?
- Resize to the minimum and to full screen, use split view, and move to a second display with a different scale.
- Every menu command and shortcut, including Undo, Copy, Paste, Select All, Close and Settings. Menu items that should be disabled are.
- Drag and drop in and out, multiple selection, right-click menus.
- Sleep and wake, network lost and restored, a file moved or deleted while open.
- Work that arrives while the screen is locked or asleep. Animations don't finish then, so anything waiting for one to end gets stuck. Check whether the screen was locked before judging timing or visuals.
- Sandboxed or signed builds can fail where debug builds work (file access, keychain, network), so test the build type that will ship.

## Look

Check light and dark, active and inactive windows, translucent backgrounds over light and dark wallpaper, focus rings, accent colors other than blue, and that toolbar and sidebar metrics match the rest of the app.
