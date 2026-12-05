# Morning handover (written 5 Dec 2026, when the usage limit was reached)

## What is finished
**Full Bars** (wifi coverage puzzle, game id `signal`) is complete and live on Reddit as app
`test-hack-26`, version 0.0.6, in r/test_hack_26_dev2. Design notes: `docs/signal.md`.

To test on Reddit: open r/test_hack_26_dev2, open the "Full Bars #5" post, press Play.
Check: dragging routers on a phone, the go-live sequence, the three result views, "Draw your own flat"
(it creates a new post), and "Comment my result". None of this has been seen on Reddit by Claude.

To test locally:
    cd arcade && npm run build && npx tsx tools/local/server.ts 5199
    open http://localhost:5199/signal.html?u=alice&day=2026-12-05

## What is NOT finished
The other three games were being built in parallel workspaces and were cut off by the usage limit.
Their work is saved but uncommitted, unreviewed and not merged. On Reddit their posts still show
placeholder pages.

| Game | Workspace | State when cut off |
|---|---|---|
| Cafe seating (`cafe`) | .claude/worktrees/agent-a2fe9643a3522d0e0 | 14 changed files, uncommitted |
| Imposter clues (`clue`) | .claude/worktrees/agent-aff6f2c4fb79b5001 | 15 changed files, uncommitted; stopped while building the line-up and reveal screens |
| Paint line (`paint`) | .claude/worktrees/agent-ad8714050dfaef795 | 23 changed files, uncommitted |

To continue: ask Claude to resume those three builds (the limit resets at 8:20 am Toronto time), then
review each against `docs/BRIEF.md`, merge its folders into `arcade/`, and upload.

## Reminders
- Deadline: 8 December 2026, 6:00 pm Pacific. Do not update a submitted app during judging.
- Any game you submit needs its own app with its final name (names are permanent): create it at
  developers.reddit.com/new, set that name in `arcade/devvit.json`, and upload.
- A live VERIPIE_API_KEY appeared in this session's tool output; rotate it if the transcript is shared.
