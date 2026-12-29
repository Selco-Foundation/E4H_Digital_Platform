---
name: duplicate-check
description: Use before starting work on a ticket, or when asked who else is working on something. Compares the task with the GitHub Project board and open PRs to find overlapping or duplicate work assigned to someone else.
---

Find out whether someone else is already working on the same or overlapping work. **Read only:** never comment on, reassign, edit or close anything.

## Prerequisites (once per developer)

- `gh` is installed and logged in.
- Reading the project board needs the `read:project` scope: `gh auth refresh -s read:project`. This is a one-time step for each developer. If the board read fails with a scope or permission error, tell the developer to run this command, then use the fallback in step 2.

## Steps

1. **Find the board and who you are.**
   - `gh project list --owner Selco-Foundation --format json --jq '.projects[] | {number, title}'`, then pick the board for this repo. If it's unclear which one, ask once.
   - The developer's GitHub login: `gh api user --jq .login`. Use it to leave out their own items and PRs; the goal is work assigned to someone else.

2. **Read all items, keeping only the fields needed.**
   ```
   gh project item-list <n> --owner Selco-Foundation --format json --limit 1000 \
     --jq '{total: .totalCount, items: [.items[] | {title, status, assignees, labels, issue: .content.number}]}'
   ```
   - If `total` is more than the number of items returned, the list was cut off. Say so in the report, and run again with a higher `--limit`.
   - **Fallback** if the board isn't readable: `gh issue list --state open --json number,title,assignees,labels --limit 200`.

3. **Read open and recently merged PRs.**
   ```
   gh pr list --state open --json number,title,author,headRefName,isDraft --limit 100
   gh pr list --state merged --search "merged:>=<date 30 days ago, YYYY-MM-DD>" --json number,title,author,mergedAt --limit 100
   ```
   - Merged PRs are often where "someone already did this" turns up.
   - For the top 3–5 candidates only, also run `gh pr diff <n> --name-only` to see which files they change.

4. **Compare the current ticket with each item.** Strong signals of overlap:
   - same service or module (see the Services table in `backend/CLAUDE.md`);
   - same API path, entity or DB table;
   - same workflow state or action;
   - similar title keywords;
   - an open or recently merged PR changing the same files.

   Leave out items and PRs assigned to or authored by the developer. Ignore board items that are done or closed, unless they look like the same bug coming back, but always report a recently merged PR that already does the work.

5. **Report.** Give a short table:

   | Item / PR | Owner | Status | Why it looks similar | Verdict |

   - **Verdict:** likely duplicate / already done (merged) / related / unrelated.
   - **Recommendation:**
     - talk to the owner before starting;
     - link the items as related and split the work;
     - or go ahead.
   - **When coordination is needed:** draft a short message the developer can send to the owner.
   - **If nothing overlaps:** say so in one line.
