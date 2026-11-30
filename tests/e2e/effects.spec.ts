import { test, expect } from '@playwright/test';
import { cues } from '../../apps/web/src/sound';

const effects = ['logo-sparkle', 'submit-impact', 'score-low', 'score-mid', 'score-high', 'perfect', 'skip-smoke', 'invalid-glitch', 'results-fireworks', 'countdown-pop', 'answered-sparkle', 'heart-break', 'eliminated-poof', 'winner-fireworks'];

test('every sound cue and pixel effect sheet is served', async ({ request }) => {
  for (const cue of cues) {
    const response = await request.get(`/audio/sfx/${cue}.mp3`);
    expect(response.status(), cue).toBe(200);
  }
  for (const name of effects) {
    const sheet = await request.get(`/fx/${name}.json`);
    expect(sheet.status(), name).toBe(200);
    const meta = (await sheet.json()).meta.pixelfx;
    expect(meta.frames, name).toBeGreaterThan(0);
    expect((await request.get(`/fx/${name}.png`)).status(), name).toBe(200);
  }
});

test('pixel effects play with Motion on and leave no canvas with Motion off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  // The marquee twinkle starts the shared overlay on the home screen.
  await expect(page.locator('canvas.fx-layer')).toHaveCount(1);
  await expect(page.locator('canvas.fx-layer')).toHaveCSS('pointer-events', 'none');
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await page.getByRole('button', { name: /^Motion/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await expect(page.locator('canvas.fx-layer')).toHaveCount(0);
  await page.getByRole('button', { name: 'Tutup', exact: true }).click();
  await page.getByRole('button', { name: 'Main', exact: true }).click();
  await page.getByRole('textbox').fill('restoran'); await page.getByRole('textbox').press('Enter');
  await expect(page.getByRole('region', { name: 'Hasil tebakan' })).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator('canvas.fx-layer')).toHaveCount(0);
});

test('reduced motion never creates the effects overlay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Main', exact: true }).click();
  await page.getByRole('textbox').fill('restoran'); await page.getByRole('textbox').press('Enter');
  await expect(page.getByRole('region', { name: 'Hasil tebakan' })).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator('canvas.fx-layer')).toHaveCount(0);
});
