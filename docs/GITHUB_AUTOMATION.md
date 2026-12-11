# GitHub Automation

AI Context Companion uses GitHub Actions to enforce the **issue-first** contribution policy without manual triage bottlenecks.

---

## Workflows

| Workflow | File | Trigger | Permissions |
|---|---|---|---|
| **Issue Assignment Commands** | [.github/workflows/assign.yml](../.github/workflows/assign.yml) | `issue_comment` (`created` on issues, non-bot) | `issues: write`, `pull-requests: read` |
| **Assignment Expiration** | [.github/workflows/assignment-expiry.yml](../.github/workflows/assignment-expiry.yml) | Daily `schedule` (`02:15 UTC`) + `workflow_dispatch` (`dry_run`) | `issues: write`, `pull-requests: read` |

Both workflows share `.github/scripts/assignment-policy.mjs` and run inside the same repository-wide concurrency group:

```yaml
concurrency:
  group: issue-assignments-${{ github.repository }}
  cancel-in-progress: false
```

`cancel-in-progress: false` ensures concurrent `/assign`, `/unassign`, `/extend`, and scheduled expiration runs execute sequentially without cancelling an active mutation.

---

## Policy Rules

1. **Approval Required (`ready-for-contribution`)**:
   - Contributors may open new issues and request assignment on their own issues, **only after** the maintainer adds `ready-for-contribution` (and removes `needs-triage`).
   - Issue authorship alone does not grant assignment eligibility.
2. **Maximum 3 Active Assignments**:
   - Paginated open-issue lookup (`listForRepo`, `state: 'open'`, excluding pull requests) enforces a maximum of **3** active assigned issues per contributor (`0`, `1`, or `2` eligible; `>= 3` rejected).
3. **7-Day Assignment Duration & 6-Day Reminder**:
   - Assignment age is calculated strictly from the contributor's **latest `assigned` timeline event** (`listEventsForTimeline`), never from `issue.created_at` or `issue.updated_at`.
   - At **~6 days** (24 hours before expiry), a single deduplicated reminder comment is posted (`<!-- assignment-reminder:<login>:<assignedAt> -->`).
   - At **>= 7 days**, the contributor is unassigned, `in-progress` is removed only if no assignees remain, `ready-for-contribution` is preserved, and the issue remains **open** for another eligible contributor.
   - *Cron timing note*: Scheduled GitHub Actions workflows may be delayed during platform load; expiration occurs on the **first successful scheduled run after the 7-day deadline**, not at an exact guaranteed minute.
4. **Linked PR Protection**:
   - If the assignee has an **open pull request** linked to the issue (`cross-referenced` or `Closes/Fixes/Resolves #<n>`), automatic expiration is skipped so work awaiting review is never unassigned.
5. **Maintainer Extensions (`/extend`)**:
   - Maintainers (`OWNER`, `MEMBER`, `COLLABORATOR`) can comment `/extend` to add **7 days** from the current UTC time (`<!-- assignment-extended:<login>:<untilIso> -->`).
6. **Re-Claim Cooldown**:
   - Immediately re-claiming an issue within **24 hours** of unassignment or expiration is blocked for non-maintainers to prevent resetting the 7-day clock.
