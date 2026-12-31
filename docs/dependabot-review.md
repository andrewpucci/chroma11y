# Dependabot reviewer

This repository calls the shared reviewer in
[dependency-update-advisor](https://github.com/andrewpucci/dependency-update-advisor) on Dependabot
PRs. The reviewer posts one comment and a `dependabot-review` commit status. Both are advice:
`dependabot-review` must never become a required check.

[Issue #284](https://github.com/andrewpucci/chroma11y/issues/284) tracks the adoption, and its trial
records belong there.

**Current stage: no-write rehearsal.** The caller is pinned to
`a258af8deb6d8cb6495f4d9023e3510d5aef98f8`, which posts nothing to PRs. Its job always fails, by
design. Update this section when the pin changes.

## How it runs

| File                                             | Purpose                                                  |
| ------------------------------------------------ | -------------------------------------------------------- |
| `.github/workflows/dependabot-review-caller.yml` | Starts a review when `Unit Tests` completes              |
| `.github/dependabot-review.json`                 | Provider, model and disclosure choices, read from `main` |
| `tests/dependabotReview.spec.ts`                 | Fails if the caller or config leaves its approved shape  |

The caller has read-only token permissions and passes three named secrets. It never checks out or
runs PR code, and uses no artifacts or caches.

## Choices

- **CI workflow: `Unit Tests`.** Dependabot PRs also run `E2E Tests`, but the caller can follow only
  one. `Unit Tests` finishes sooner, doesn't depend on Argos, and has no manual trigger. The reviewer
  runs whether CI passed or failed, and doesn't judge the result, so check CI separately.
- **Provider and model:** Mistral, `mistral-large-latest`, the same as the first two adopters.
- **Source excerpts: off.** No source lines are sent to the model. Turning them on needs the
  disclosure review in the
  [adoption contract](https://github.com/andrewpucci/dependency-update-advisor/blob/main/docs/specs/SPEC-repo-adoption.md)
  first. `sourceRoots` has no effect while they're off.
- **Policy and limits: shared defaults.** On 2026-12-31, the largest of the seven open Dependabot PRs
  (#334) changed 38 lockfile packages, against a default limit of 160. The reviewer rejects a PR over
  the limit whole. If that happens, see the
  [budget guide](https://github.com/andrewpucci/dependency-update-advisor/blob/main/docs/budget-guide.md).

## Inventory, 2026-12-31

- **Dependabot:** `github-actions` and `npm`, both at `/`, weekly on Tuesday at 08:00 and 09:00
  America/Los_Angeles. The adoption doesn't change `.github/dependabot.yml`.
- **CI identity:** `Unit Tests`, `.github/workflows/unit-tests.yml`, workflow ID 237145637.
- **Existing reviewer:** none. Argos, Cloudflare Pages and Socket comment on Dependabot PRs, and none
  of them uses the `dependabot-review` status.
- **Branch rules on `main`:** classic branch protection with one approval, approval of the last push,
  signed commits, resolved conversations and a locked branch. Administrators can bypass it. No status
  checks are required, and there are no rulesets.
- **Lockfile:** every package entry has a download URL and a hash, on `main` and on all seven open
  Dependabot PRs. Missing ones left the second adopter's rehearsal incomplete.
- **Credentials:** workflows used only `ARGOS_TOKEN` before the adoption. The reviewer needs the
  Actions secrets `llm_api_key`, `review_app_client_id` and `review_app_private_key`. Whether they
  exist, and where the App is installed, still needs a maintainer to confirm.

## Rollout

1. **Set up credentials.** Follow the
   [setup guide](https://github.com/andrewpucci/dependency-update-advisor/blob/main/docs/adoption-setup.md)
   before merging the caller. If you reuse the App the other adopters share, generate a separate
   private key for this repository.
2. **Rehearse.** Merge the caller, then rerun `Unit Tests` on an open Dependabot PR. The review job's
   log must show `no-write rehearsal recorded` and `nothing was published`, and the PR must gain no
   comment or status from the App.
3. **Go live.** Re-pin to `c689e5e3f4addff20f225162bd701c3c4fd843b2`, or a later revision that has
   passed its own checks.
4. **Prove a success.** Rerun `Unit Tests` on a Dependabot PR's current head. `dependabot-review` must
   be `success` on that head, and the App's one comment must name it.
5. **Prove stale runs are rejected.** Comment `@dependabot rebase` on that PR. After the new head's
   review finishes, rerun `Unit Tests` for the old commit. The log must show
   `event skipped (obsolete)`, and the comment and statuses must not change.
6. **Prove a bad config fails safely.** Merge a PR that sets `"version": 2` in the config, then rerun
   `Unit Tests` on the Dependabot PR. The status must be `failure` and the older comment unchanged.
   `Unit Tests` fails on `main` until you revert that PR, because the config test rejects it.
7. **Record it.** Post the revisions, commands, observed heads and statuses, and rehearsal findings on
   issue #284. Keep secrets, raw model payloads and private links out.

## Rollback

To stop new reviews at once, run `gh workflow disable dependabot-review-caller.yml`. A review that is
already running can still post, so cancel it with `gh run cancel <run-id>`.

To remove the reviewer, merge one PR that deletes the three files listed under
[How it runs](#how-it-runs), this page, and the "Dependabot reviewer" section of `AGENTS.md`. Comments
and statuses already posted stay, and block nothing. Then delete the three secrets, revoke this
repository's private key, and remove the repository from the App's installation. Don't uninstall the
App while another repository uses it.
