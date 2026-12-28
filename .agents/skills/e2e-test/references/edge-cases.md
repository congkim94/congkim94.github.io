# Edge cases

Use this to generate cases for the change in front of you, not as a checklist to run in full.

## Derive cases from the code

Go through the diff and ask of each piece:

| You see | Try |
|---|---|
| A text input | empty, spaces only, very long, emoji, accents, right-to-left text, `<b>x</b>`, quotes, line breaks, pasted text with trailing spaces |
| A number or amount | 0, negative, decimals, `1,200.50`, `1.200,50`, huge, letters, blank, sums that don't divide evenly |
| A date or time | today, month end, 29 Feb, clock change, another time zone, midnight, past where future is expected |
| A list | none, one, two, hundreds, duplicates, item removed while open, sorted and filtered at once, item added while a filter hides it |
| An index or id | act on an item **while a filter, sort or search is active**; act on one that was just deleted |
| A division, average or percentage | zero items, zero total, rounding: do the parts still add up to the whole? |
| A save or load | reload, quit and reopen, older saved data without the new field, corrupt data, storage full or blocked |
| A new field | is it saved, loaded, edited, duplicated, exported, searched and synced, or only displayed? |
| A network call | slow, offline, 401, 404, 500, empty body, response after leaving the screen, responses out of order |
| A button that does work | double-click, click while the first is still running, press Enter as well as click. If a row disappears on click, the second click lands on the next row |
| Undo | several actions then undo, undo after reload or leaving the screen, whether the item returns to its old place |
| A condition | both sides, and the exact boundary value plus one either side |
| A permission | denied, revoked later, not yet asked |
| A file | missing, empty, wrong type, huge, spaces or unicode in the name, read-only location, same input and output path |

## Interrupt and combine

Single actions tend to get tested while being built. Bugs that survive are usually in sequences:

- Do it, undo it, do it again. Create, delete, then create with the same name.
- Go back, refresh, rotate, resize, switch theme or lock the device halfway through.
- Start two things at once. Open the same record in two windows or as two users.
- Leave mid-way and come back. Return after the session has expired.
- Use the new feature together with each older feature on the same screen.

## Different people

- First-time user with no data, and a long-time user with years of it.
- Signed out, ordinary user, admin, and someone else's record reached by editing the URL or id.
- Keyboard only. Screen reader labels. Large text. Reduced motion.
- A language with longer words, and a different number and date format.

## Which first

Order by harm × likelihood:

1. Loses, corrupts or exposes data, or charges or sends wrongly.
2. Blocks the main flow or crashes.
3. Gives a wrong result that looks right.
4. Confuses, or fails without saying why.

An error case passes when the person is told what happened in plain words, nothing is lost, and they can carry on. "It didn't crash" is not enough.
