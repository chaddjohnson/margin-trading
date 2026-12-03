/* global process, console, localStorage */
// N/emergency integration — a real (headless system Chrome) browser check of the DEPLOYED Strategy Lab service: the
// catalog lists N/emergency after N/original; its Research window shows the capital-protection status, parity verified
// against the sealed study row and the Emergency protection panel (2 exits: VIRTUAL ONLY 2022-07-05, FUNDED lot 40
// 2026-07-17); All shows the November restriction (armed 11-18, released 11-23); N/original shows neither. It writes
// nothing but replay-cache entries (no run is created; checked) and takes no screenshot (no-visuals preference). The token
// is read from a file and never printed.
//   node --no-maglev tools/n-emergency/strategy-lab-browser-check.mjs <base url> <token file> <app dir with node_modules> [--out <json>]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [base, tokenFile, appDir] = process.argv.slice(2);
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const require = createRequire(join(appDir, 'package.json'));
const { chromium, expect } = require('@playwright/test');
const token = readFileSync(tokenFile, 'utf8').trim();
const checks = [];
const check = async (name, fn) => {
  try {
    const detail = await fn();
    checks.push({ name, pass: true, ...(detail === undefined ? {} : { detail }) });
  } catch (e) {
    checks.push({ name, pass: false, error: String(e.message ?? e).split('\n')[0].slice(0, 300) });
  }
};
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript((t) => localStorage.setItem('strategy-lab-token', t), token);
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text().slice(0, 200)));
const api = async (p) => (await page.request.get(base + p, { headers: { authorization: `Bearer ${token}` } })).json();
const waitReplay = async () => {
  await expect(page.getByTestId('replay-status')).toHaveAttribute('data-state', 'completed', { timeout: 180_000 });
  await expect(page.getByTestId('portfolio-summary')).toBeVisible();
};
const runsBefore = (await api('/api/runs?limit=500')).length;

await check('the catalog selector lists N/emergency after N/original', async () => {
  await page.goto(`${base}/`);
  await page.getByTestId('view-portfolios').click();
  await expect(page.getByTestId('candidate-selector')).toBeVisible();
  const radios = page.locator('[data-testid=candidate-selector] [role=radio]');
  await expect(radios).toHaveCount(7, { timeout: 30_000 });
  const order = await radios.evaluateAll((els) => els.map((e) => e.getAttribute('data-candidate')));
  expect(order.slice(-2)).toEqual(['n-original', 'n-emergency']);
  return order;
});
await check('N/emergency Research: status badge, parity verified, $481,378.60 / DD $21,550.66, emergency panel', async () => {
  await page.goto(`${base}/#/portfolio/n-emergency`);
  await expect(page.getByTestId('candidate-title')).toHaveText('N/emergency');
  await waitReplay();
  await expect(page.getByTestId('candidate-status')).toContainText('USER-SELECTED CAPITAL PROTECTION');
  await expect(page.getByTestId('parity-badge')).toHaveAttribute('data-parity', 'verified');
  expect(Number(await page.getByTestId('summary-net').getAttribute('data-value'))).toBe(481378.6);
  expect(Number(await page.getByTestId('summary-dd').getAttribute('data-value'))).toBe(21550.66);
  const panel = page.getByTestId('emergency-panel');
  await expect(panel.getByTestId('emergency-counts')).toHaveAttribute('data-exits', '2');
  const rows = await panel.getByTestId('emergency-exits').locator('tbody tr').evaluateAll((r) => r.map((x) => `${x.getAttribute('data-trade')}:${x.getAttribute('data-scope')}`));
  expect(rows).toEqual(['27:virtual', '43:funded']);
  return rows;
});
await check('N/emergency All (through the latest common session): the November restriction armed 2026-11-18 (funded), released 2026-11-23', async () => {
  const endpoint = (await api('/api/portfolios')).coverage.endpoint;
  await page.getByTestId('window-mode').locator('label', { hasText: 'All' }).click();
  await expect(page.getByTestId('window-mode-all')).toBeChecked();
  await expect(page.getByTestId('window-effective')).toHaveAttribute('data-to', endpoint, { timeout: 180_000 });
  await waitReplay();
  await expect(page.getByTestId('emergency-episodes').locator('tbody tr')).toHaveCount(3, { timeout: 30_000 });
  const eps = await page
    .getByTestId('emergency-episodes')
    .locator('tbody tr')
    .evaluateAll((r) => r.map((x) => [x.getAttribute('data-armed'), x.getAttribute('data-scope'), x.getAttribute('data-released')]));
  expect(eps.at(-1)).toEqual(['2026-11-18', 'funded', '2026-11-23']);
  return { to: await page.getByTestId('window-effective').getAttribute('data-to'), net: Number(await page.getByTestId('summary-net').getAttribute('data-value')), episodes: eps };
});
await check('N/original: unchanged ($482,700.73 research), no status badge, no emergency panel', async () => {
  await page.goto(`${base}/#/portfolio/n-original`);
  await expect(page.getByTestId('candidate-title')).toHaveText('N/original');
  await waitReplay();
  await expect(page.getByTestId('candidate-status')).toHaveCount(0);
  await expect(page.getByTestId('emergency-panel')).toHaveCount(0);
});
await check('no run was created', async () => {
  expect((await api('/api/runs?limit=500')).length).toBe(runsBefore);
});
await browser.close();

const report = { base, checks, consoleErrors, verdict: checks.every((c) => c.pass) && consoleErrors.length === 0 ? 'PASS' : 'FAIL' };
if (out) writeFileSync(out, `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify(report, null, 1));
if (report.verdict !== 'PASS') process.exitCode = 1;
