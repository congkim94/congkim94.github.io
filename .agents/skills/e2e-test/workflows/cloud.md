# Cloud sessions

Read this with the platform guide when you are on a cloud machine (`CLAUDE_CODE_REMOTE` is `true`) or any Linux machine without a screen.

## What can be tested here

| Work | In the cloud |
|---|---|
| Web app, API, server, command-line tool | Yes, for real |
| Android app | Build and unit tests at most, and only if the SDK is set up. No emulator |
| iPhone, iPad or Mac app | No. It needs a Mac |

For what can't run here, test the parts that can (shared logic, the backend, builds), then list the rest under "Not tested" with the exact steps to check on the user's own computer. Don't describe a build or a unit test as if someone had used the app.

## Browser

There is no browser pane. Chrome is preinstalled at `/usr/bin/google-chrome` (also in `CHROME_PATH`); drive it with Playwright. If the project has Playwright, use that. Otherwise install only the driver, outside the project so that its `package.json` and lockfile stay unchanged:

```bash
npm install --prefix /tmp/e2e-tools playwright-core
```

Skip `npx playwright install`: it downloads a second browser, which the network rules may block.

**Capture first.** This opens the page at three sizes in light and dark, saves full-page screenshots, runs the layout audit, and lists console errors and failed requests:

```bash
NODE_PATH=/tmp/e2e-tools/node_modules node <this skill's folder>/scripts/capture.cjs http://localhost:<port>/ /tmp/e2e-shots
```

If it says dark mode was not checked, find how the site chooses its theme (a button, a saved setting, the time of day), set that in a Playwright script, and capture again.

Then open every screenshot and look at it. The script finds measurable problems; it can't tell you whether the page looks right.

**Then use the product.** Write a short Playwright script for each flow, starting with `chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome" })`:

- Use `page.click`, `page.fill` and `page.keyboard`, which act like a person and fail on covered or disabled controls. Don't pass `force: true` or call `element.click()` to get past a failure, because the failure is the finding.
- Check the result on screen, then what was stored or sent, then reload and check again.
- Take a screenshot at each step and open it.
- Use `page.route` to make requests slow or fail, and `context.setOffline(true)` for offline.

## Traps

- **Blocked network.** Only approved sites are reachable. `ERR_TUNNEL_CONNECTION_FAILED` or a 403 from the proxy is the machine's limit, not a bug in the product. Missing web fonts, maps or images change the layout too, so rule this out before reporting a visual problem.
- **No graphics card.** WebGL, shaders and video run in software. Whether they draw is a fair test. Speed, smoothness and fine color are not, so leave those for a real device.
- **One browser.** Only Chrome is installed. List Safari and Firefox under "Not tested".
- **Paused machine.** An idle machine can pause and lose its running servers. If something stops responding, restart the server before suspecting the code.
- **No production secrets.** Expect missing keys and services. Use the project's emulators or test mode, and say which parts ran against stand-ins.

## Handing over

The user can't open this machine's `localhost`, so show them the screenshots that matter, before and after.

Work left only on the machine can disappear with it. Follow the session's own instructions on committing and pushing to its working branch, never push to the default branch, and tell the user the branch name. Leave screenshots and test tools out of the commit.
