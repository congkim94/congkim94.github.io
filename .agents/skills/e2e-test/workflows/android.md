# Android apps

## Launch

- **See what is attached first** with `adb devices -l`. An attached device is often the user's own phone, holding their real data. Prefer an emulator (`emulator -list-avds`). Saved emulators may hold someone's test data, so start one without changing it or opening a window: `emulator -avd <name> -read-only -no-snapshot-save -no-window -port 5580`. `adb` and `emulator` may be off the PATH, under `~/Library/Android/sdk/` on a Mac.
- Pass `-s <serial>` on every command, so that nothing lands on the wrong device.
- On the user's phone, only do what they asked for there. Without their OK, never run `pm clear`, uninstall, or tests that write to their data. If an install fails because signatures don't match, stop, because the usual fix of uninstalling erases the app's data.
- **An emulator is on your real network.** It can discover and reach real devices and apps, including other people's, so check names before connecting to anything. The computer itself is at `10.0.2.2`.
- Build and reinstall after each code change (`./gradlew installDebug`, or the project's own task), then check that `adb shell dumpsys package <package>` shows a fresh `lastUpdateTime`.

## Drive

Find controls and their bounds with the view tree, then tap the center:

```bash
adb -s <serial> exec-out uiautomator dump /dev/tty
```

```bash
adb -s <serial> exec-out screencap -p > screen.png
```

The view tree waits for the screen to settle, so it hangs or comes back empty during animations and while a notification keeps updating. Give it a time limit, read positions before the motion starts, and use screenshots or `screenrecord` for anything that moves.

Choose files through the real picker. A share sent with `am start` often lacks permission to read the file, which looks like an app bug. For steps in the middle of a transfer (cancel, rotate, lose the connection), pass the traffic through a small forwarder with a speed limit, because local transfers finish too fast to interrupt.

Watch for crashes and errors while driving, with `adb -s <serial> logcat --pid=$(adb -s <serial> shell pidof <package>) "*:W"`. The process id changes after a restart. After saving something, force-stop and relaunch the app to see that it persisted.

## Conditions to set

Read and note each current value first, and restore it at the end.

| Condition | Command after `adb -s <serial> shell` |
|---|---|
| Dark mode | `cmd uimode night yes` |
| Large text | `settings put system font_scale 2.0` |
| Rotated | `settings put system accelerometer_rotation 0`, then `settings put system user_rotation 1` |
| Small screen | `wm size 720x1280`, undo with `wm size reset` |
| Offline | `cmd connectivity airplane-mode enable` |
| Killed in the background | press Home, then `am kill <package>`, then reopen from Recents |

Going offline cuts a device that is connected over Wi-Fi (its serial is an address or contains `_adb-tls-connect`), and you can't switch it back on. Only do that on an emulator or over USB.

## Cases particular to Android

- Rotation, dark mode switch and font change partway through a flow. Each one recreates the screen and loses state that wasn't saved.
- The system ending the app in the background, then reopening from Recents.
- System Back and the predictive back gesture from every screen, including with the keyboard, a sheet or a dialog open.
- Permission denied once, denied permanently, and revoked while in the background.
- Share into and out of the app, notification taps, and deep links, each with the app closed and already open.
- Upgrade over the previous version with existing data, especially if the database schema changed.
- The oldest supported Android version as well as the newest, plus a tablet or foldable width if supported.

## Look

Check edge-to-edge drawing behind the status and navigation bars, both gesture and three-button navigation, keyboard overlap, dark mode, large text, touch targets of at least 48×48 dp, and ripples clipped to the shape of their control. Use bounds from the view tree to measure alignment and size, converting pixels to dp with the device density.
