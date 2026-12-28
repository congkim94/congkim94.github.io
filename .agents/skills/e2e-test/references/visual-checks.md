# Visual checks

## Find the standard first

"Inconsistent" means different from the project's own rules, so find those before judging. In order of authority:

1. A design file or mockup the user supplied.
2. Design tokens, theme file, CSS variables, asset catalog, style guide, or notes in CLAUDE.md.
3. Shared components, and what most similar elements do.

If two conventions compete and nothing says which one wins, ask, or follow the more common one and mention it. When something looks odd but is documented, or repeated consistently, treat it as deliberate.

## What to capture

Take the affected screens through the combinations that can plausibly differ, not every possible one:

- **State**: empty, one, many, long text, loading, error, disabled, selected, focused, hover, pressed.
- **Size**: smallest supported, typical, largest. Then drag slowly between them, since breakpoints fail in the gaps.
- **Theme**: light and dark. High contrast and large text if supported.
- **Neighbors**: one or two untouched screens, so you can see whether the new one belongs with them.

Long text, empty and dark mode reveal the most for the least effort.

## How to look

For each capture, go region by region and write down what is there before deciding whether it's right. Then zoom in on edges, corners, icons and text, because full-screen captures are often scaled down and hide errors of a few pixels.

Check:

- **Alignment**: shared left and right edges, baselines of text beside icons, true centering. Being off by 1 to 3 px is nearly always a mistake.
- **Spacing**: equal gaps between equal things; padding that matches sibling cards, rows and buttons.
- **Shape**: corner radius, border width, shadow, icon size and stroke weight. An inner corner should be tighter than the outer one it sits inside.
- **Type**: size, weight, line height, letter case and number format for the same role.
- **Color**: values from the palette, readable contrast in both themes, and one meaning per color.
- **Overflow**: clipped, wrapped, overlapping or escaping content; unexpected scrollbars.
- **State styling**: hover, focus, pressed, disabled and selected exist and match those of similar controls.
- **Layering**: menus, sheets, toasts and keyboards don't cover what is needed or get cut off.
- **Motion**: no jump, flash or layout shift as content loads. Capture several frames or a short recording; one still can't show it.
- **Words**: same term for the same thing, matching capitalization and punctuation, no placeholder text, correct plurals ("1 items").

## Measure

Eyes, including yours, miss a 14 px padding beside a 16 px one. Read the numbers from computed styles, the accessibility tree's frames, a layout inspector or the source, and compare siblings side by side. Any value used only once in a group of similar elements is a suspect.

## Fix without redesigning

- Bring the outlier into line with the majority, using the existing token or component. Don't add a new value when one exists.
- If a shared token is wrong, fix it there and recheck the other places that use it.
- If the whole group is consistent but unattractive, that is a design opinion. Mention it at most; don't change it.
- Capture the same view again after the fix and compare it with the first capture. Check that nothing else moved.
