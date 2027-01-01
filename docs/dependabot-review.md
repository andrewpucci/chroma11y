# Dependabot reviewer

This repository calls the shared reviewer in
[dependency-update-advisor](https://github.com/andrewpucci/dependency-update-advisor) on Dependabot
PRs. The reviewer posts one comment and a `dependabot-review` commit status. Both are advice:
`dependabot-review` must never become a required check.

[Issue #284](https://github.com/andrewpucci/chroma11y/issues/284) tracks the adoption, and its trial
records belong there.

The reviewer is live, pinned to `8587bb5143ebac1eb946a636ad51293ff18f0cac`, the revision the first two
adopters run. Its trials passed on 2027-01-01.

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
  runs whether CI passed or failed, and doesn't judge the result, so check CI separately. It skips a
  run started by someone else's push to a Dependabot branch, whichever workflow it follows.
- **Provider and model:** Mistral, `mistral-large-latest`, the same as the first two adopters.
- **Source excerpts: off.** No source lines are sent to the model. Turning them on needs the
  disclosure review in the
  [adoption contract](https://github.com/andrewpucci/dependency-update-advisor/blob/main/docs/specs/SPEC-repo-adoption.md)
  first. `sourceRoots` has no effect while they're off.
- **Policy: shared defaults.**
- **Limits: raised for large PRs.** See [Limits](#limits).

### Limits

The reviewer rejects a PR whole if it has more changes than `packetChanges`, which defaults to 160. On
2026-12-31, the reviewer's own inventory code (revision `c689e5e3`) counted the changes in all 231
Dependabot PRs opened here so far:

| Changes      | PRs | Notes                                                                            |
| ------------ | --- | -------------------------------------------------------------------------------- |
| 160 or fewer | 219 | The median is 4                                                                  |
| 161 to 256   | 6   | Includes #288 and #315, which merged, and #306, a security update of one package |
| Over 256     | 6   | #298, #301, #302, #305, #308 and #309, none merged                               |

The six largest were all `npm-development-minor-patch` PRs from before that group was split on
2026-12-14. The split doesn't prevent every large PR: #315 came after it, and its 4 updates made 227
changes. So the config uses the limits the second adopter used in its live trials:

- `packetChanges` is 256. The default 32 model calls of 8 updates each can't assess more than that.
- `upstream` is 768 requests. The second adopter's review of a 164-package PR used 588.
- `snapshot`, `session` and `workflows` are lower, to make room under a shared request maximum. This
  repository has five workflow files, and no Dependabot PR has changed more than three.
- `deadlineMs`, `maxConcurrentCalls` and the caller's `job_timeout_minutes` give large reviews time to
  finish.

The largest live review in the first two adoption records covered 165 updates, so a PR near 256 may
still end incomplete. Several large reviews in the same hour can also use up the repository's GitHub request
quota. The
[budget guide](https://github.com/andrewpucci/dependency-update-advisor/blob/main/docs/budget-guide.md)
explains each setting.

## Inventory, 2026-12-31

- **Dependabot:** `github-actions` and `npm`, both at `/`, weekly on Tuesday at 08:00 and 09:00
  America/Los_Angeles. The adoption doesn't change `.github/dependabot.yml`.
- **CI identity:** `Unit Tests`, `.github/workflows/unit-tests.yml`, workflow ID 237145637.
- **Existing reviewer:** none. Argos, Cloudflare Pages and Socket comment on Dependabot PRs, and none
  of them uses the `dependabot-review` status.
- **Branch rules on `main`:** classic branch protection with one approval, approval of the last push,
  signed commits, resolved conversations and a locked branch. Administrators can bypass it. No status
  checks are required, and there are no rulesets.
- **Lockfile:** every package entry has a download URL and a hash, on `main` and on all 231 Dependabot
  PRs. Missing ones left the second adopter's rehearsal incomplete.
- **Credentials:** workflows used only `ARGOS_TOKEN` before the adoption. The reviewer adds the Actions
  secrets `llm_api_key`, `review_app_client_id` and `review_app_private_key`.
- **App:** `dependency-update-advisor`, shared with the other adopters. On 2027-01-01 it was installed
  on four selected repositories: `andrewpucci.com`, `chroma11y`, `dependency-update-advisor` and
  `shotplot`, the planned fourth adopter. A leaked key reaches all four.

## Trials

The rehearsal ran with the caller pinned to `a258af8deb6d8cb6495f4d9023e3510d5aef98f8`, the last
revision that posts nothing. The live trials ran on the current pin, on #337.

| Trial              | Review run    | Result                                                          |
| ------------------ | ------------- | --------------------------------------------------------------- |
| Rehearsal, #337    | `53050173132` | `model-unavailable (reference)`; nothing published              |
| Success            | `53061789523` | Status `success`, and one App comment naming the head           |
| Success, new head  | `53062891381` | Status `success`; the same comment updated to name the new head |
| Stale run          | `53063576267` | `event skipped (obsolete)`; comment and statuses unchanged      |
| Unsupported config | `53065002854` | `invalid-config`, status `failure`; comment unchanged           |
| Config restored    | `53065899278` | Status `success`                                                |

`model-unavailable (reference)` means the model's reply cited evidence wrongly. The live revision
retries a rejected reply once, but a review can still fail this way. Rerun `Unit Tests` on the PR to
start a new review.

To change the pin, use a full commit SHA from the shared repository's `main` that has passed its own
checks, update this page, then rerun `Unit Tests` on a Dependabot PR's current head. `dependabot-review`
must be `success`, and the App's one comment must name that head.

## Rollback

To stop new reviews at once, run `gh workflow disable dependabot-review-caller.yml`. A review that is
already running can still post, so cancel it with `gh run cancel <run-id>`.

To remove the reviewer, merge one PR that deletes the three files listed under
[How it runs](#how-it-runs), this page, and the "Dependabot reviewer" section of `AGENTS.md`. Comments
and statuses already posted stay, and block nothing. Then delete the three secrets, revoke this
repository's private key, and remove the repository from the App's installation. Don't uninstall the
App while another repository uses it.
