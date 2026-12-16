// End-to-end smoke test in Chromium (new headless mode).
//
// 1. Loads the real extension/ folder and drives the popup and options page.
// 2. Loads a temporary copy with host_permissions added, because automation
//    cannot perform the user click that grants activeTab, and runs the real
//    content script against a test form exactly as the popup/menu would.
//
// Networking is disabled; the test form is served by request interception.
// Usage: npm run smoke   (CHROME_PATH overrides the Chromium binary)
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, rm, mkdir, cp, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extensionPath = path.join(root, 'extension');
const shotsDir = path.join(root, 'dist', 'smoke');
const headed = process.argv.includes('--headed');

function findChromium() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try {
    const p = chromium.executablePath();
    if (p && existsSync(p)) return p;
  } catch {}
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH
    || (process.platform === 'win32'
      ? path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
      : process.platform === 'darwin'
        ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
        : path.join(os.homedir(), '.cache', 'ms-playwright'));
  if (!existsSync(cache)) return null;
  const builds = readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
  const candidates = ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux64/chrome', 'chrome-linux/chrome',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium'];
  for (const build of builds) {
    for (const rel of candidates) {
      const full = path.join(cache, build, rel);
      if (existsSync(full)) return full;
    }
  }
  return null;
}

const executablePath = findChromium();
if (!executablePath) {
  console.error('No Chromium build found. Run "npx playwright-core install chromium" or set CHROME_PATH.');
  process.exit(1);
}

const results = [];
const started = Date.now();
const stamp = () => `[${((Date.now() - started) / 1000).toFixed(1)}s]`;
async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ok   ${name} ${stamp()}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`  FAIL ${name}\n       ${error.message.split('\n').slice(0, 4).join('\n       ')}`);
  }
}

const TEST_FORM = `<!doctype html><html><head><title>Signup</title>
<style>body{font:14px system-ui;margin:24px;max-width:480px}label{display:block;margin-top:8px}input,select{width:100%;padding:6px}</style>
</head><body><h1>Create account</h1>
<form id="signup" action="/never">
  <label>First name <input name="first_name"></label>
  <label>Last name <input name="last_name"></label>
  <label>CNIC <input name="cnic" placeholder="XXXXX-XXXXXXX-X"></label>
  <label>Mobile <input name="mobile" type="tel"></label>
  <label>Email <input name="email" type="email"></label>
  <label>Date of birth <input name="dob" type="date"></label>
  <label>City <select name="city"><option value="">Select</option><option>Karachi</option><option>Lahore</option><option>Islamabad</option><option>Rawalpindi</option><option>Faisalabad</option><option>Multan</option><option>Peshawar</option><option>Quetta</option><option>Hyderabad</option><option>Sukkur</option><option>Gujranwala</option><option>Sialkot</option><option>Bahawalpur</option><option>Abbottabad</option><option>Mardan</option><option>Gwadar</option><option>Gilgit</option><option>Skardu</option></select></label>
  <label>Province <select name="province"><option value="">Select</option><option value="pb">Punjab</option><option value="sd">Sindh</option><option value="kp">KPK</option><option value="ba">Balochistan</option><option value="ict">ICT</option><option value="gb">Gilgit-Baltistan</option></select></label>
  <label>IBAN <input name="iban"></label>
  <label>Password <input name="password" type="password"></label>
  <label>Captcha <input name="captcha"></label>
  <button>Submit</button>
</form>
<script>
  window.inputEvents = 0;
  document.addEventListener('input', () => window.inputEvents++);
  document.getElementById('signup').addEventListener('submit', (e) => { e.preventDefault(); document.body.dataset.submitted = 'yes'; });
</script></body></html>`;

/** Closing a persistent context with an extension can stall in headless mode; don't wait forever. */
async function closeQuietly(context) {
  let timer;
  await Promise.race([
    context.close().catch(() => {}),
    new Promise((resolve) => { timer = setTimeout(resolve, 10000); }),
  ]);
  clearTimeout(timer);
}

async function launch(extPath, profileDir) {
  const context = await chromium.launchPersistentContext(profileDir, {
    executablePath,
    headless: !headed,
    viewport: { width: 400, height: 760 },
    args: [
      `--disable-extensions-except=${extPath}`,
      `--load-extension=${extPath}`,
      '--host-resolver-rules=MAP * ~NOTFOUND',
    ],
  });
  await context.route('http://forms.test/**', (route) => route.fulfill({ contentType: 'text/html', body: TEST_FORM }));
  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker', { timeout: 15000 });
  return { context, worker, base: `chrome-extension://${new URL(worker.url()).host}` };
}

const tmp = await mkdtemp(path.join(os.tmpdir(), 'pktdf-smoke-'));
await mkdir(shotsDir, { recursive: true });
console.log(`Chromium: ${executablePath}\n`);

try {
  /* ---------------- Part 1: the real extension ---------------- */
  console.log('Real extension (as shipped):');
  const { context, worker, base } = await launch(extensionPath, path.join(tmp, 'profile-1'));

  await step('service worker registers the context menus', async () => {
    let lastError;
    for (let i = 0; i < 30; i++) {
      try {
        await worker.evaluate(async () => {
          for (const id of ['pktdf-fill', 'pktdf-insert', 'pktdf-insert:cnic', 'pktdf-insert:iban', 'pktdf-new-persona']) {
            await chrome.contextMenus.update(id, {});
          }
        });
        return;
      } catch (error) {
        lastError = error;
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw lastError;
  });

  const popup = await context.newPage();
  await popup.goto(`${base}/popup/popup.html`);
  await popup.waitForSelector('#fields dt');
  const field = async (label) => (await popup.locator(`#fields dt:text-is("${label}") + dd`).textContent()).replace(/\s*\S+ yrs$/, '');

  await step('popup shows a persona with valid formats', async () => {
    assert.match(await field('CNIC'), /^[1-7]\d{4}-\d{7}-\d$/);
    assert.match((await field('Mobile')).slice(0, 12), /^03[0-4]\d-\d{7}$/);
    assert.match(await field('Email'), /@example\.(com|pk)$/);
    assert.match(await field('IBAN'), /^PK\d{2} TEST( \d{4}){4}$/);
    assert.match(await field('Postal code'), /^\d{5}$/);
  });

  await step('branded footer links to the developer site', async () => {
    const a = popup.locator('.app-footer a');
    assert.equal((await a.textContent()).trim(), 'Asim Saleem');
    assert.equal(await a.getAttribute('href'), 'https://www.asimsaleem.dev');
  });

  await step('Female switch gives an even CNIC last digit, Male an odd one', async () => {
    await popup.click('label[for="g-female"]');
    await popup.waitForFunction(() => document.querySelector('#persona-meta').textContent.startsWith('Female'));
    assert.equal(Number((await field('CNIC')).at(-1)) % 2, 0);
    await popup.click('label[for="g-male"]');
    await popup.waitForFunction(() => document.querySelector('#persona-meta').textContent.startsWith('Male'));
    assert.equal(Number((await field('CNIC')).at(-1)) % 2, 1);
  });

  await step('the same seed reproduces the same persona', async () => {
    await popup.fill('#seed', 'smoke-seed');
    await popup.press('#seed', 'Enter');
    await popup.waitForFunction(() => document.querySelector('#seed').value === 'smoke-seed');
    const first = await field('CNIC');
    await popup.click('#regenerate');
    await popup.waitForFunction((cnic) => !document.querySelector('#fields').textContent.includes(cnic), first);
    await popup.fill('#seed', 'smoke-seed');
    await popup.press('#seed', 'Enter');
    await popup.waitForFunction((cnic) => document.querySelector('#fields').textContent.includes(cnic), first);
  });

  await step('persona is shared with the service worker via session storage', async () => {
    const stored = await worker.evaluate(() => chrome.storage.session.get('currentPersona'));
    assert.equal(stored.currentPersona.seed, 'smoke-seed');
  });

  await step('Fill on a page the browser protects shows a friendly error', async () => {
    // The popup is open as a tab here, so the "active tab" is the extension page itself.
    await popup.click('#fill');
    await popup.waitForFunction(() => document.querySelector('#status').classList.contains('is-error'));
    assert.match(await popup.textContent('#status'), /does not allow extensions|Could not fill/);
  });

  await popup.click('#regenerate');
  await popup.evaluate(() => { document.querySelector('#status').textContent = ''; });
  await popup.screenshot({ path: path.join(shotsDir, 'popup-light.png'), fullPage: true });
  await popup.emulateMedia({ colorScheme: 'dark' });
  await popup.waitForTimeout(2500);
  await popup.screenshot({ path: path.join(shotsDir, 'popup-dark.png'), fullPage: true });

  const options = await context.newPage();
  await options.setViewportSize({ width: 900, height: 900 });
  await options.goto(`${base}/options/options.html`);

  await step('options page saves gender, email domain and password length', async () => {
    await options.click('label[for="g-female"]');
    await options.selectOption('#email-domain', 'example.pk');
    await options.fill('#password-length', '24');
    await options.locator('#password-length').dispatchEvent('change');
    await options.waitForFunction(async () => {
      const s = await chrome.storage.sync.get(['gender', 'emailDomain', 'passwordLength']);
      return s.gender === 'female' && s.emailDomain === 'example.pk' && s.passwordLength === 24;
    });
  });

  await step('new personas follow the saved settings', async () => {
    await popup.reload();
    await popup.click('#regenerate');
    await popup.waitForFunction(() => document.querySelector('#persona-meta').textContent.startsWith('Female'));
    assert.match(await field('Email'), /@example\.pk$/);
    assert.equal((await field('Password')).length, 24);
  });

  await options.screenshot({ path: path.join(shotsDir, 'options-light.png'), fullPage: true });
  await closeQuietly(context);

  /* ---------------- Part 2: filling a real page ---------------- */
  console.log('\nTest copy with host access (content script on a live page):');
  const testExt = path.join(tmp, 'ext-with-hosts');
  await cp(extensionPath, testExt, { recursive: true });
  const manifestPath = path.join(testExt, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.host_permissions = ['http://forms.test/*'];
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  const second = await launch(testExt, path.join(tmp, 'profile-2'));
  const page = await second.context.newPage();
  await page.setViewportSize({ width: 560, height: 900 });
  await page.goto('http://forms.test/signup');

  // Open the popup once so a persona exists in session storage, as it would for a user.
  const popup2 = await second.context.newPage();
  await popup2.goto(`${second.base}/popup/popup.html`);
  await popup2.waitForSelector('#fields dt');
  await popup2.close();
  await page.bringToFront();

  /** Same two executeScript calls lib/inject.js makes for the "Insert test value" menu. */
  const insertInFormTab = (kind) => second.worker.evaluate(async (kind) => {
    const [tab] = await chrome.tabs.query({ url: 'http://forms.test/*' });
    const persona = (await chrome.storage.session.get('currentPersona')).currentPersona;
    const target = { tabId: tab.id };
    await chrome.scripting.executeScript({ target, files: ['content/filler.js'] });
    const [first] = await chrome.scripting.executeScript({
      target,
      func: (name, params) => globalThis.__pkTestDataFiller[name](...params),
      args: ['insertValue', [kind, persona]],
    });
    return { result: first.result, persona };
  }, kind);

  const outcome = await second.worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ url: 'http://forms.test/*' });
    const persona = (await chrome.storage.session.get('currentPersona')).currentPersona;
    const target = { tabId: tab.id };
    await chrome.scripting.executeScript({ target, files: ['content/filler.js'] });
    // A second injection must be a harmless no-op.
    await chrome.scripting.executeScript({ target, files: ['content/filler.js'] });
    const [first] = await chrome.scripting.executeScript({
      target,
      func: (name, params) => globalThis.__pkTestDataFiller[name](...params),
      args: ['fillForm', [persona, { highlight: true, scope: 'document' }]],
    });
    return { result: first.result, persona };
  });
  const { result, persona } = outcome;

  await step('content script fills the form with the popup persona', async () => {
    assert.equal(await page.inputValue('[name=first_name]'), persona.firstName);
    assert.equal(await page.inputValue('[name=last_name]'), persona.lastName);
    assert.equal(await page.inputValue('[name=cnic]'), persona.cnic);
    assert.equal(await page.inputValue('[name=mobile]'), persona.mobile);
    assert.equal(await page.inputValue('[name=email]'), persona.email);
    assert.equal(await page.inputValue('[name=dob]'), persona.dob);
    assert.equal(await page.inputValue('[name=city]'), persona.city);
    assert.equal(await page.inputValue('[name=iban]'), persona.iban);
    assert.equal(await page.inputValue('[name=password]'), persona.password);
    assert.equal(result.filled, 10, 'every field except the captcha');
  });

  await step('province select matches by name or alias', async () => {
    const expected = { Punjab: 'pb', Sindh: 'sd', 'Khyber Pakhtunkhwa': 'kp', Balochistan: 'ba', 'Islamabad Capital Territory': 'ict', 'Gilgit-Baltistan': 'gb' };
    assert.equal(await page.inputValue('[name=province]'), expected[persona.province]);
  });

  await step('page scripts receive the input events', async () => {
    assert.ok((await page.evaluate(() => window.inputEvents)) >= 10);
  });

  await step('captcha is left empty and the form is not submitted', async () => {
    assert.equal(await page.inputValue('[name=captcha]'), '');
    assert.equal(await page.evaluate(() => document.body.dataset.submitted ?? 'no'), 'no');
  });

  await page.screenshot({ path: path.join(shotsDir, 'filled-form.png'), fullPage: true });

  await step('insertValue puts a CNIC into the focused field', async () => {
    await page.fill('[name=captcha]', '');
    await page.focus('[name=captcha]');
    const { result: r } = await insertInFormTab('cnic');
    assert.equal(r.ok, true);
    assert.equal(await page.inputValue('[name=captcha]'), persona.cnic);
  });

  await closeQuietly(second.context);
} finally {
  await rm(tmp, { recursive: true, force: true }).catch(() => {});
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} smoke checks passed. Screenshots: ${path.relative(root, shotsDir)}`);
process.exit(failed ? 1 : 0);
