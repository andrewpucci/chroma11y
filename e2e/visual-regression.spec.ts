/**
 * Visual Regression E2E Tests
 * Argos-only visual coverage for high-risk UI states.
 */

import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  ensureGenerationAdvancedExpanded,
  ensureOutputControlsExpanded,
  waitForAppReady
} from './test-utils';
import { maybeCaptureArgosVisual } from './visual';

test.skip(
  process.env.ARGOS_UPLOAD !== 'true',
  'Visual snapshots run only when Argos uploads are enabled.'
);

async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  const themeSelect = page.locator('#theme-preference');
  const outputSummary = page
    .getByTestId('output-controls-card')
    .locator(':scope > summary.card-summary');
  const expandedForSelection = !(await themeSelect.isVisible());

  if (expandedForSelection) {
    await ensureOutputControlsExpanded(page);
  }

  await themeSelect.selectOption(theme);
  await page.waitForFunction(
    (nextTheme) => document.documentElement.getAttribute('data-theme') === nextTheme,
    theme
  );

  if (expandedForSelection && (await outputSummary.isVisible())) {
    await outputSummary.click();
    await expect(themeSelect).not.toBeVisible();
  }
}

type Box = { x: number; y: number; width: number; height: number };

/** Room around a clipped capture so the tooltip's drop shadow is not cut off. */
const CLIP_PADDING_PX = 16;
/**
 * Layout uses fractional pixels but scroll offsets are whole pixels, so a fully scrolled element
 * can overhang its scroll container by under a pixel without any visible clipping.
 */
const SUBPIXEL_TOLERANCE_PX = 1;

function contains(outer: Box, inner: Box): boolean {
  const t = SUBPIXEL_TOLERANCE_PX;
  return (
    inner.x >= outer.x - t &&
    inner.y >= outer.y - t &&
    inner.x + inner.width <= outer.x + outer.width + t &&
    inner.y + inner.height <= outer.y + outer.height + t
  );
}

async function requireBox(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  expect(box, `${locator} is rendered`).not.toBeNull();
  return box!;
}

/** Smallest whole-pixel region covering every box, padded and kept inside the viewport. */
function clipAround(boxes: Box[], viewport: { width: number; height: number }): Box {
  const left = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.x)) - CLIP_PADDING_PX));
  const top = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.y)) - CLIP_PADDING_PX));
  const right = Math.min(
    viewport.width,
    Math.ceil(Math.max(...boxes.map((b) => b.x + b.width)) + CLIP_PADDING_PX)
  );
  const bottom = Math.min(
    viewport.height,
    Math.ceil(Math.max(...boxes.map((b) => b.y + b.height)) + CLIP_PADDING_PX)
  );
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Checks the state Argos is about to capture, after it has moved the pointer away: the tooltip is
 * still open, it and its field group sit inside the clip, and the group is fully visible in the
 * sidebar's scroll area rather than cut off at whatever offset the sidebar is scrolled to.
 */
async function expectTooltipInCapture(
  clip: Box,
  tooltip: Locator,
  group: Locator,
  scroller: Locator
): Promise<void> {
  await expect(tooltip).toBeVisible();

  const [tooltipBox, groupBox, scrollerBox] = await Promise.all([
    requireBox(tooltip),
    requireBox(group),
    requireBox(scroller)
  ]);

  const show = (box: Box): string => JSON.stringify(box);
  expect(
    contains(clip, tooltipBox),
    `tooltip ${show(tooltipBox)} is inside the capture ${show(clip)}`
  ).toBe(true);
  expect(
    contains(clip, groupBox),
    `field group ${show(groupBox)} is inside the capture ${show(clip)}`
  ).toBe(true);
  expect(
    contains(scrollerBox, groupBox),
    `field group ${show(groupBox)} is not cut off by the sidebar ${show(scrollerBox)}`
  ).toBe(true);
}

test.describe('Visual Regression', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);
  });

  test('app full page light', async ({ page }, testInfo) => {
    await expect(page.getByTestId('app-layout')).toBeVisible();

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'app-full-light',
      fullPage: true
    });
  });

  test('app full page dark', async ({ page }, testInfo) => {
    await setTheme(page, 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'app-full-dark',
      fullPage: true
    });
  });

  test('focus indicator light', async ({ page }, testInfo) => {
    const hexInput = page.locator('#baseColorHex');
    await hexInput.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(hexInput).toBeFocused();

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'focus-indicator-light',
      element: hexInput
    });
  });

  test('focus indicator dark', async ({ page }, testInfo) => {
    await setTheme(page, 'dark');

    const hexInput = page.locator('#baseColorHex');
    await hexInput.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(hexInput).toBeFocused();

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'focus-indicator-dark',
      element: hexInput
    });
  });

  test('mobile full page light (375x667)', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await waitForAppReady(page);

    const layout = page.getByTestId('app-layout');
    await expect(layout).toBeVisible();

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'mobile-full-light-375x667',
      fullPage: true
    });
  });

  test('mobile full page dark (375x667)', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await waitForAppReady(page);

    await setTheme(page, 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'mobile-full-dark-375x667',
      fullPage: true
    });
  });

  test('sidebar controls panel compact default state', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await waitForAppReady(page);

    const sidebar = page.getByTestId('app-sidebar');
    await expect(sidebar).toBeVisible();
    await expect(page.getByTestId('generation-controls-card')).toHaveJSProperty('open', false);

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'sidebar-controls-compact-default',
      element: sidebar
    });
  });

  test('output settings tooltip open in oklch mode', async ({ page }, testInfo) => {
    const displaySpace = page.locator('#display-color-space');
    await displaySpace.selectOption('oklch');
    await expect(displaySpace).toHaveValue('oklch');

    const advancedGroup = page.getByTestId('output-advanced-group');
    await advancedGroup.locator('summary').click();
    // The group animates its height open; scroll only once it has reached its full size.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    await advancedGroup.scrollIntoViewIfNeeded();

    const infoButton = page.getByRole('button', { name: 'Explain OKLCH significant digits' });
    const tooltip = page.locator('#oklch-significant-digits-help');
    // Open with focus, not hover: Argos moves the pointer to (0, 0) before capturing, which
    // closes a hover-opened tooltip.
    await infoButton.focus();
    await expect(tooltip).toBeVisible();

    // The tooltip is a fixed overlay that spills past the sidebar, so no single element contains
    // it. Capture the viewport region around the group and the tooltip instead.
    const viewport = page.viewportSize();
    expect(viewport, 'page has a fixed viewport').not.toBeNull();
    const clip = clipAround(
      [await requireBox(advancedGroup), await requireBox(tooltip)],
      viewport!
    );
    const sidebarScroller = page.getByTestId('app-sidebar').locator('.sidebar-inner');

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'output-tooltip-open',
      clip,
      beforeScreenshot: () => expectTooltipInCapture(clip, tooltip, advancedGroup, sidebarScroller)
    });
  });

  test('drawer open from neutral swatch', async ({ page }, testInfo) => {
    const neutralSwatch = page.getByTestId('neutral-palette').locator('.color-swatch').first();

    await neutralSwatch.click();

    const drawer = page.getByRole('dialog', { name: /./ });
    await expect(drawer).toBeVisible();
    await expect(page.locator('#drawer-title')).toBeVisible();

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'drawer-open-neutral',
      element: drawer
    });
  });

  test('palette grid after hue nudger change', async ({ page }, testInfo) => {
    const hueInput = page.locator('#hue-nudger-0');
    await hueInput.fill('24');
    await hueInput.blur();
    await expect(hueInput).toHaveValue('24');

    const palettes = page.getByTestId('generated-palettes');
    await expect(palettes).toBeVisible();

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'palette-grid-hue-nudger-updated',
      element: palettes
    });
  });

  test('bezier editor after control point move', async ({ page }, testInfo) => {
    await ensureGenerationAdvancedExpanded(page);

    const p1xInput = page.getByLabel('P1 X coordinate');
    const initialX = parseFloat((await p1xInput.inputValue()) || '0');

    const p1Slider = page.getByRole('slider', { name: 'Control point P1' });
    await p1Slider.focus();

    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('ArrowRight');
    }

    await expect
      .poll(async () => parseFloat((await p1xInput.inputValue()) || '0'))
      .toBeGreaterThan(initialX);

    const bezierEditor = page.locator('.bezier-editor');
    await expect(bezierEditor).toBeVisible();

    await maybeCaptureArgosVisual({
      page,
      testInfo,
      name: 'bezier-editor-control-point-moved',
      element: bezierEditor
    });
  });
});
