---
name: duplicate-check
description: Use before starting work on a ticket, or when asked who else is working on something. Compares the task with the GitHub Project board and open PRs to find overlapping or duplicate work assigned to someone else.
---

Find out whether someone else is already working on the same or overlapping work. **Read only:** never comment on, reassign, edit or close anything.

## Prerequisites

- `gh` is installed and logged in.
- Reading the project board needs the `read:project` scope: `gh auth refresh -s read:project`.
- If the board can't be read, use the fallback in step 2.

## Steps

1. **Find the board.** Run `gh project list --owner Selco-Foundation --format json --jq '.projects[] | {number, title}'`, then pick the board for this repo. If it's unclear which one, ask once.

2. **Read all items, keeping only the fields needed.**
   ```
   gh project item-list <n> --owner Selco-Foundation --format json --limit 300 \
     --jq '.items[] | {title, status, assignees, labels, issue: .content.number}'
   ```
   - **Fallback** if the board isn't readable: `gh issue list --state open --json number,title,assignees,labels --limit 100`.

3. **Read open work in progress.**
   ```
   gh pr list --state open --json number,title,author,headRefName,isDraft --limit 50
   ```
   - For the top 3–5 candidates only, also run `gh pr diff <n> --name-only` to see which files they change.

4. **Compare the current ticket with each item.** Strong signals of overlap:
   - same service or module (see the Services table in `backend/CLAUDE.md`);
   - same API path, entity or DB table;
   - same workflow state or action;
   - similar title keywords;
   - an open PR changing the same files.

   Ignore items that are done or closed, unless they look like the same bug coming back.

5. **Report.** Give a short table:

   | Item / PR | Owner | Status | Why it looks similar | Verdict |

   - **Verdict:** likely duplicate / related / unrelated.
   - **Recommendation:**
     - talk to the owner before starting;
     - link the items as related and split the work;
     - or go ahead.
   - **When coordination is needed:** draft a short message the developer can send to the owner.
   - **If nothing overlaps:** say so in one line.
