# iPhone and iPad apps

## Launch

- Use the session's iOS Simulator tools if it has them, attaching first so the user can watch. Otherwise use `xcodebuild` and `xcrun simctl`.
- Build, install and launch again after every code change. The app on the simulator is whatever was last installed, which may be hours old.
- Test on a simulator, not the user's phone, unless they ask. Installing over the app on a phone can touch their real data.
- If the change depends on hardware that the simulator lacks (camera, haptics, Bluetooth, real push delivery, true performance), list it under "Not tested".

## Drive

Find controls through the accessibility tree and tap those, rather than guessing coordinates. A control you can't find there is also invisible to VoiceOver, which is a finding in itself.

Watch the app's log while driving:

```bash
xcrun simctl spawn booted log stream --level error --predicate 'process == "<AppName>"'
```

After saving something, terminate and relaunch the app to check that it persisted.

## Conditions to set

```bash
xcrun simctl ui booted appearance dark
```

```bash
xcrun simctl ui booted content_size accessibility-extra-large
```

```bash
xcrun simctl privacy booted reset all <bundle.id>
```

Read the current appearance and text size first (run the same command without a value) and restore them at the end. If more than one simulator is booted, use its UDID instead of `booted`.

For other languages, launch with `-AppleLanguages "(ar)"` for right to left, or `-NSDoubleLocalizedStrings YES` for longer text.

## Cases particular to iOS

- Send it to the background and return, both quickly and after the system has ended it.
- Keyboard up: is the focused field still visible, can the keyboard be dismissed, does the layout recover?
- Interrupted gestures: start a swipe back or a sheet drag, then let go halfway.
- Permission denied, limited photo access, and permission changed in Settings while the app is running.
- Share extensions and widgets run separately with their own memory limits and storage. Test them from another app.
- Upgrade: install the older build, create data, then install the new one over it.
- Smallest supported iPhone, largest iPhone, rotation if supported, and iPad split view if it's an iPad app.

## Look

Check the safe areas (Dynamic Island, home indicator), large text without truncation, dark mode, navigation title transitions, and that tap targets are at least 44×44 pt. Compare frames in the accessibility tree to measure alignment and size.
