import { argosScreenshot } from '@argos-ci/playwright';
import type { Locator, Page, TestInfo } from '@playwright/test';

interface VisualCaptureOptions {
  page: Page;
  testInfo: TestInfo;
  name: string;
  element?: Locator;
  fullPage?: boolean;
  /** Viewport region to capture; use for overlays that extend past any single element. */
  clip?: { x: number; y: number; width: number; height: number };
  /**
   * Runs after Argos prepares the page (including moving the pointer away) and right before the
   * capture, so assertions here check the state that actually ends up in the snapshot.
   */
  beforeScreenshot?: () => Promise<void>;
}

/**
 * Captures a visual snapshot in Argos during CI for trusted PRs and main pushes.
 * Snapshot names include browser/project suffix to avoid cross-browser baseline collisions.
 */
export async function maybeCaptureArgosVisual(options: VisualCaptureOptions): Promise<void> {
  const shouldUpload = process.env.ARGOS_UPLOAD === 'true';

  if (!shouldUpload) {
    return;
  }

  const snapshotName = `${options.name}-${options.testInfo.project.name}`;

  await argosScreenshot(options.page, snapshotName, {
    element: options.element,
    // A clip is relative to the viewport only when fullPage is off.
    fullPage: options.clip ? false : options.fullPage,
    clip: options.clip,
    beforeScreenshot: options.beforeScreenshot
  });
}
