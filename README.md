# Station Rotation

A small website for station rotations (reviews, labs, centres).

1. Paste or load a class list (saved on this device only).
2. Tap the students who are away.
3. Pick the number of stations (2 to 12), and add station names if you like.
4. **Make rotation**: every student visits every station once, group sizes stay even, and groups are mixed so the same students aren't always together.

A round timer stays at the top of the screen as you scroll. It is one row that never wraps (labels turn into icons on narrow screens), and the **AA** button cycles it through four sizes. Set the minutes, start or pause, and an optional chime plays at zero. **Next** moves everyone on, scrolls to that round's groups and restarts the timer. With **Auto** on, this happens by itself a few seconds after time is up.

**Present** opens the current round full screen for the projector, with the timer along the top. Names are sized to fill the screen. Use the arrow keys or the bar's ◀ ▶ to change rounds, and ✕ or Esc to go back.

The summary line (pair repeats, balance, keep-apart) sits in a closed **Mix details** panel under Make rotation, out of the students' view. Printouts show only the class and date.

**💾 Save** keeps the rotation by name in this browser and locks it, so Re-roll can't replace it (tap 🔒 to unlock). Saved rotations are listed at the bottom of the page with the round you're on. To use one on another computer, download the **⬇ CSV** and use **Load from a CSV** there.

**👋 Late arrival or left early** (under the Rotation heading): a late student joins the round you're on and then visits a different station each round, in the smallest groups, away from keep-apart partners and with their keep-together partner. Someone who leaves is taken out from the round you're on. Nobody else's group changes, and the CSV marks missed rounds as "Not here".

Views: by round and by student. Print or save as PDF, download a CSV, or copy as text.

## Privacy

Everything runs in the browser. Class lists, attendance and rotations are kept in the browser's local storage. Nothing is sent to a server, and there are no analytics or outside scripts.

## How the mixing works

- With 2, 3, 4, 5, 7, 8, 9 or 11 stations (up to stations × (stations − 1) students, e.g. 56 for 8 stations) it uses an exact pattern where no two students are ever grouped together twice, then shuffles students, rounds and station numbers so there is no visible pattern.
- With other counts (6, 10, 12) it searches for the best mix: pairs meet at most twice, and as few pairs as possible meet twice.
- "Keep apart" pairs are kept out of the same group.
- "Keep together" groups (e.g. a student and their support partner) are in the same group every round, and group sizes stay even. With keep-together groups the exact pattern can't be used, so a few pairs may meet twice even with 8 stations.
- Optional "Balance groups" (teacher only, saved per class): tag students B or G and the mixer avoids leaving anyone as the only one of their tag in a group. It never shows in groups, printouts or exports. With 6 stations and 26 to 30 students it balances every group; groups of 3 (e.g. 8 stations) can't always be balanced, and the summary says how many groups weren't.

Tests: `node test/test.js`
