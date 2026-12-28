---
name: e2e-test
description: Test finished work end to end by running the real thing and using it the way a person would, in any project (web, iOS, Android, Mac, browser extension, API, CLI). Finds bugs, probes edge cases, checks the look of every affected screen, fixes what it finds and retests. Use it after building or changing a feature, screen, flow, endpoint or command, before telling the user it is done, even if they did not ask for testing. Also use it when the user says "test this", "QA it", "does it work", "check your work", "find bugs", "try to break it", "polish it", "does this look right", or reports that something looks off or inconsistent. Not for doc-only or comment-only edits, for only running an existing unit test suite, or for reviewing a diff without running it.
---

# End-to-end test

Code that compiles and passes unit tests is still a guess. This skill replaces the guess with observation: run the real product, use it, try to break it, look at it closely, fix what is wrong, and check again.

You often wrote the thing you are testing, so you know how it is meant to be used and will drift toward using it that way. Work against that. The goal of a pass is to find what is broken, and a pass that finds nothing should make you ask whether you tried hard enough.

## 1. Scope the pass

Work out three things before launching anything:

- **What changed.** Read the diff (`git diff`, `git status`, recent commits) and the user's request. If there is no diff, the scope is what the user named, or the main flows of the product.
- **What it should do.** Collect the expected behavior from the request, README, CLAUDE.md, design files and existing tests. Note anything documented as deliberate, so you don't "fix" it later.
- **What else it touches.** Search for callers of the changed code, screens that share its components, and data it reads or writes. Regressions usually turn up there.

Match the depth to the change. A one-line style fix needs that screen and its neighbors in each theme and size. A new feature needs everything below. When unsure, go deeper on anything that saves, deletes, sends or charges.

Write down a short list of checks: the main flow first, then edge cases, then screens to look at. Record the starting `git status` too, so your fixes can be told apart from work that was already there. If the project isn't in version control, copy its source somewhere safe before the first edit.

## 2. Run the real thing

Read the guide for the platform you're testing. Each covers launching, driving, inspecting and the traps particular to it:

| Project | Guide |
|---|---|
| Website, web app, browser extension, Electron | [workflows/web.md](workflows/web.md) |
| iPhone or iPad app | [workflows/ios.md](workflows/ios.md) |
| Android app | [workflows/android.md](workflows/android.md) |
| Mac app | [workflows/macos.md](workflows/macos.md) |
| API, server, cloud functions, database rules | [workflows/api.md](workflows/api.md) |
| Command-line tool, script, library | [workflows/cli.md](workflows/cli.md) |
| Any of these in a cloud session, or on a machine without a screen | [workflows/cloud.md](workflows/cloud.md) as well |

A change that spans several of these (an app and its backend, say) needs the path tested across all of them, because the seams are where each side's assumptions differ.

**Prove you are testing the current code.** Stale builds, cached bundles and a second running copy cause false passes and false failures. Before trusting any result, confirm that something only the new code does is visible.

**Keep real things safe.** Use local servers, emulators, simulators and throwaway accounts and data. If only a production service or the user's own data is available, stick to reading and ask before doing anything that writes, sends, charges or deletes.

A test copy is only separate if you make it so. By default it shares the real app's data folder, settings, port and network name, and it can find real devices nearby. Work out each of those before launching, change them in a copy of the source rather than in the project, and then check from outside that the real app's data didn't change. Before pressing anything that contacts another device or account, read its name and make sure it's the test one.

If you cannot run it at all, say so plainly and name what is missing. Don't let code reading stand in for a test in the report.

## 3. Walk the main flow

Do what the user would do, from a cold start to the finished result, through the real interface. Calling the function directly or setting state by hand skips the wiring, which is often the broken part.

After each step check three layers:

1. **What the person sees**: the right thing appeared, promptly, with feedback.
2. **What was stored or sent**: the record, file or request matches. Quit and reopen to see that it survived.
3. **What was logged**: no new errors or warnings in the console, server log or crash log.

A screen that looks right while the save failed is one of the most common bugs, and only layers 2 and 3 show it.

## 4. Try to break it

Read [references/edge-cases.md](references/edge-cases.md) and pick the cases that this change could plausibly get wrong. Start from the code: each input, condition, list, async call and stored field suggests its own cases. Ten that come from the diff beat fifty from a generic list.

Run them against the live product. When you're tempted to mark one as fine from reading the code, that is the one to run.

**Check your own setup before blaming the product.** Stand-ins, forwarders, simulated input and test permissions fail too, and they fail in ways that look like bugs. Before recording a finding, ask what in your setup could cause it and rule that out. Equally, a check that passes on a version you know is broken proves nothing.

When something looks odd, stop and chase it. A flicker, a value off by one or a warning that "always shows up" is often the visible end of a real bug.

## 5. Look at it closely

Skip this for work with no visual output. For a CLI, treat the terminal output as the interface.

Read [references/visual-checks.md](references/visual-checks.md). In short:

- Capture every affected screen in the states that matter: empty, one item, many items, long content, loading, error. Include light and dark, and the smallest and largest supported size.
- Open each capture and describe what is there before judging it. Glancing at a screenshot to confirm it "looks good" misses nearly everything.
- Measure instead of eyeballing. Compare actual padding, height, radius, font size and color against sibling elements. On the web, [scripts/layout-audit.js](scripts/layout-audit.js) does much of this for you.
- Judge against the project's own design: its tokens, its shared components, and what most similar elements do. Your personal taste is not the standard.

## 6. Fix and retest

For each problem:

1. **Reproduce it** with the shortest reliable steps. If you can't reproduce it, report it as seen once rather than fixing by guesswork.
2. **Find the cause**, then look for the same mistake elsewhere. A bad pattern is rarely used once.
3. **Fix the cause with the smallest change** that fits the codebase. For visual issues, correct the shared token or component if that is where the error lives, not a one-off override.
4. **Rerun the exact steps that failed**, on a fresh build, then the neighbors that the fix could affect.
5. **Add a regression test** if the project has a suite where one fits. Never loosen or delete a test to get it passing.

What to fix and what to raise:

- **Fix**: bugs and visual inconsistencies in the work under test, and anything the change broke elsewhere.
- **Report, don't fix**: older problems outside the scope, unless the fix is trivial and clearly safe. Unrequested changes make the user's diff harder to trust.
- **Don't extend**: a fix restores what the product was meant to do. New options, wider input formats and extra messages are features, even when they are small and helpful. Suggest them instead. If a fix changes something the docs describe, update that line.
- **Ask**: anything where the right behavior is a product decision, or where the fix means a redesign, a data migration or a new dependency.

After the last fix, walk the main flow once more on the final build, since fixes break things too. Start that pass from clean test data, because leftovers from earlier runs change the results. Repeat steps 3 to 6 until a full pass turns up nothing new. If a third round still finds serious problems, stop and tell the user, because the design probably needs rethinking.

For a large or risky change, when you can start a subagent, give a fresh one the running product and a description of what it should do, without your diff or your opinion of it, and ask it to break it. It won't share your blind spots.

## 7. Clean up and report

Stop the servers and simulators you started, remove test data and temporary files, and undo any setting you changed (dark mode, text size, network, permissions). Check `git status` so that only intended changes remain. Leave committing to the user unless they asked for it.

Then report briefly, leading with the verdict:

```markdown
**<Works / Works with open issues / Not ready>**: <one sentence on why>

**Fixed**
- <what the user would have seen> → <what happens now> (`file:line`)

**Still open**
- <problem, how to reproduce it, and what you need from the user>

**Tested**: <flows, edge cases, sizes, themes and devices you actually ran>
**Not tested**: <what you skipped or couldn't reach, and why>
```

Pick the verdict by known problems only. Questions and ideas don't make it "with open issues". Put the fixes that matter most first, and fold minor touches into one line, so the user can take in the report at a glance.

Leave out sections that are empty, except "Not tested". Every claim under "Tested" must be something you watched happen in this session. Being honest about the gaps is what makes the rest believable, and it tells the user where to look.
