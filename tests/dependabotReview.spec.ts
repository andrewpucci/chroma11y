import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const readGitHubFile = (path: string): Promise<string> =>
  readFile(new URL(`../.github/${path}`, import.meta.url), 'utf8');

const APPROVED_CALLER = `name: Dependabot review caller

on:
  workflow_run:
    workflows: [Unit Tests]
    types: [completed]

permissions:
  actions: read
  contents: read
  pull-requests: read

jobs:
  review:
    uses: andrewpucci/dependency-update-advisor/.github/workflows/dependabot-review.yml@<full-sha>
    with:
      ci_workflow: .github/workflows/unit-tests.yml
      job_timeout_minutes: 30
    secrets:
      llm_api_key: \${{ secrets.llm_api_key }}
      review_app_client_id: \${{ secrets.review_app_client_id }}
      review_app_private_key: \${{ secrets.review_app_private_key }}
`;

describe('shared Dependabot reviewer', () => {
  it('is called only in the approved shape, pinned to a full commit SHA', async () => {
    const caller = await readGitHubFile('workflows/dependabot-review-caller.yml');

    // This job receives credentials, so any change to it needs review: compare the whole file.
    // The pin itself is left out so that a re-pin doesn't have to change this test.
    expect(caller.replace(/@[a-f0-9]{40}$/m, '@<full-sha>')).toBe(APPROVED_CALLER);
  });

  it('follows a workflow that exists under the name the caller listens for', async () => {
    const workflow = await readGitHubFile('workflows/unit-tests.yml');

    // Renaming the workflow would silently stop every review.
    expect(workflow).toMatch(/^name: Unit Tests$/m);
    expect(workflow).toMatch(/^ {2}pull_request:$/m);
  });

  it('uses the approved provider, model and limits, and sends no source excerpts', async () => {
    const config: unknown = JSON.parse(await readGitHubFile('dependabot-review.json'));

    expect(config).toEqual({
      version: 1,
      analysis: { provider: 'mistral', model: 'mistral-large-latest' },
      context: { sourceRoots: ['src'], sendSourceExcerptsToModel: false },
      limits: {
        coverage: { packetChanges: 256, workflows: 8 },
        githubRequests: { upstream: 768, snapshot: 60, session: 60 },
        evidence: { deadlineMs: 300000 },
        analysis: { maxConcurrentCalls: 4 }
      }
    });
  });
});
