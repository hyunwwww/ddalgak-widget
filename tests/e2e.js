// Realistic end-to-end UI verification with Playwright driving the real Electron app.
// Run: node tests/e2e.js   (exit 0 = all pass)
const { _electron: electron } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');

const results = [];
function check(name, cond, extra) {
  results.push({ name, pass: !!cond, extra });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  [' + extra + ']' : ''));
}

async function findOtherWindow(app, widget, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const other = app.windows().find(w => w !== widget);
    if (other) return other;
    await new Promise(r => setTimeout(r, 100));
  }
  return null;
}

async function waitForWindowCount(app, n, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (app.windows().length === n) return true;
    await new Promise(r => setTimeout(r, 80));
  }
  return false;
}

(async () => {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ddalgak-e2e-'));
  // Pre-seed a STALE window state (old 240 height, no layout version) to verify the
  // migration shrinks it to the new 2/3 default height on launch.
  fs.writeFileSync(path.join(userDataDir, 'state.json'),
    JSON.stringify({ x: 200, y: 200, width: 760, height: 240 }));
  const app = await electron.launch({
    args: ['.', '--user-data-dir=' + userDataDir],
    cwd: process.cwd()
  });

  const win = await app.firstWindow();
  await win.waitForSelector('.card', { timeout: 10000 });

  // --- First-install state (C1-C3) ---
  check('sample card rendered', (await win.locator('.card').count()) === 1);
  check('sample title = "Sample Memo"',
    (await win.locator('.card .card-title').first().innerText()).trim() === 'Sample Memo');
  check('sample body = "Click here to copy"',
    (await win.locator('.card .card-body').first().innerText()).trim() === 'Click here to copy');

  // --- R1/R2: header + overall height reduced to ~2/3 ---
  const bounds = await app.evaluate(async ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
  check('stale height 240 migrated -> 160 (2/3)', bounds.height === 160, 'h=' + bounds.height);
  const topbar = await win.locator('#topbar').boundingBox();
  check('header height slim (<= 28px)', topbar.height <= 28, 'h=' + topbar.height);
  const bodyBox = await win.locator('.card .card-body').first().boundingBox();
  check('card body shows ~4 lines (height >= 60px)', bodyBox.height >= 60, 'h=' + bodyBox.height);
  check('no "Click to copy" hint on cards', (await win.locator('.card-hint').count()) === 0);

  // --- Desktop widget: behind other apps (not on top, non-activating) ---
  const onTop = await app.evaluate(async ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isAlwaysOnTop());
  check('widget is NOT always-on-top', onTop === false, 'onTop=' + onTop);
  const focusable = await app.evaluate(async ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFocusable());
  check('widget is focusable (click brings it to front)', focusable === true, 'focusable=' + focusable);

  // --- Bug regression: clicking the header must NOT resize/grow the widget ---
  const tb = await win.locator('#topbar').boundingBox();
  for (let i = 0; i < 6; i++) {
    await win.mouse.click(tb.x + tb.width / 2, tb.y + tb.height / 2);
    await win.waitForTimeout(40);
  }
  let b2 = await app.evaluate(async ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
  check('header clicks do NOT grow the widget', b2.width === bounds.width && b2.height === bounds.height,
    'w=' + b2.width + ' h=' + b2.height);

  // --- A3: click body copies the FULL text (not just visible) ---
  await win.locator('.card .card-body').first().click();
  await win.waitForTimeout(300);
  let clip = await app.evaluate(async ({ clipboard }) => clipboard.readText());
  check('click body copies full sample text', clip === 'Click here to copy', JSON.stringify(clip));
  check('copy toast shown', (await win.locator('#toast.show').count()) === 1);

  // --- A6 + R3: gear opens popup attached BELOW the card (not centered) ---
  const cardBox = await win.locator('.card').first().boundingBox();
  await win.locator('.card .gear').first().click();
  const popup = await findOtherWindow(app, win);
  check('gear opens settings popup', !!popup);

  if (popup) {
    await popup.waitForSelector('#title', { timeout: 5000 });
    const popupHandle = await app.browserWindow(popup);
    const pB = await popupHandle.evaluate(w => w.getBounds());
    const cardScreenLeft = bounds.x + cardBox.x;
    const cardScreenBottom = bounds.y + cardBox.y + cardBox.height;
    const cardScreenTop = bounds.y + cardBox.y;
    const belowOrAbove = pB && (Math.abs(pB.y - (cardScreenBottom + 6)) <= 8 || Math.abs((pB.y + 480) - (cardScreenTop - 6)) <= 8);
    check('popup x aligned to card (not screen-centered)', pB && Math.abs(pB.x - cardScreenLeft) <= 8,
      'popupX=' + (pB && pB.x) + ' cardX=' + cardScreenLeft);
    check('popup attached directly below/above card', belowOrAbove,
      'popupY=' + (pB && pB.y) + ' cardBottom=' + cardScreenBottom);
    check('popup pre-loaded the memo title',
      (await popup.locator('#title').inputValue()) === 'Sample Memo');

    // --- B1/B4: edit + save (with a LONG body to prove full-copy on truncation) ---
    const longBody = Array.from({ length: 40 }, (_, i) => 'Line ' + (i + 1) + ' of a long memo body.').join('\n');
    await popup.locator('#title').fill('Renamed');
    await popup.locator('#body').fill(longBody);
    await popup.locator('#saveBtn').click();
    await win.waitForTimeout(400);
    check('save updates card title in Main',
      (await win.locator('.card .card-title').first().innerText()).trim() === 'Renamed');
    check('long body overflows -> fade mask applied',
      (await win.locator('.card .card-body.overflow').count()) >= 1);

    // Click the (visually truncated) card and confirm the WHOLE body is copied (A3.2)
    await win.locator('.card .card-body').first().click();
    await win.waitForTimeout(300);
    clip = await app.evaluate(async ({ clipboard }) => clipboard.readText());
    check('full text copied even when card truncates', clip === longBody,
      'len=' + clip.length + '/' + longBody.length);
  }

  // --- A7: N button creates a new memo; empty-save guard (EDGE 8) ---
  await win.locator('#newBtn').click();
  const newPopup = await findOtherWindow(app, win);
  check('N opens a popup', !!newPopup);
  if (newPopup) {
    await newPopup.waitForSelector('#saveBtn', { timeout: 5000 });
    check('Save disabled when title+body empty', (await newPopup.locator('#saveBtn').isDisabled()) === true);
    await newPopup.locator('#body').fill('Second memo body');
    await newPopup.locator('#saveBtn').click();
    await win.waitForTimeout(400);
    check('N creates a second card', (await win.locator('.card').count()) === 2,
      'count=' + (await win.locator('.card').count()));
  }

  // --- pop1: Enter key saves ---
  await waitForWindowCount(app, 1); // let the previous popup fully close
  await win.locator('#newBtn').click();
  const p3 = await findOtherWindow(app, win);
  if (p3) {
    await p3.waitForSelector('#body', { timeout: 5000 });
    await p3.locator('#body').fill('Third via Enter');
    // Enter saves and closes the popup; press() rejects because the page closes — expected.
    await p3.locator('#body').press('Enter').catch(() => {});
    await win.waitForTimeout(500);
    check('Enter key saves the memo', (await win.locator('.card').count()) === 3,
      'count=' + (await win.locator('.card').count()));
  } else {
    check('Enter-save popup opened', false);
  }

  await app.close();
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}

  const failed = results.filter(r => !r.pass).length;
  console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('TEST ERROR', e); process.exit(2); });
