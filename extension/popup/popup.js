import { chromeStore } from '../lib/settings.js';
import { runInTab, friendlyError } from '../lib/inject.js';
import { wireExternalLinks, h, toast } from '../ui/common.js';

const store = chromeStore();
const $ = (id) => document.getElementById(id);

const COPY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
const CHECK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

/** Rows shown in the persona card: [label, value to show, value to copy, monospace?, tag] */
const ROWS = (p) => [
  ['Full name', p.fullName, p.fullName],
  ["Father's name", p.fatherName, p.fatherName],
  ['CNIC', p.cnic, p.cnic, true],
  ['Mobile', p.mobile, p.mobile, true, p.network],
  ['Email', p.email, p.email, true],
  ['Date of birth', p.dobDisplay, p.dobDisplay, false, `${p.age} yrs`],
  ['Address', p.address, p.fullAddress],
  ['City', p.city, p.city],
  ['Province', p.province, p.province],
  ['Postal code', p.postalCode, p.postalCode, true],
  ['Company', p.company, p.company],
  ['IBAN', p.ibanDisplay, p.iban, true],
  ['Username', p.username, p.username, true],
  ['Password', p.password, p.password, true],
];

let settings = await store.getSettings();
let persona = await store.getPersona();
let gender = settings.gender;

wireExternalLinks();
$('open-options').addEventListener('click', () => chrome.runtime.openOptionsPage());

async function copy(text, label, button) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${label} copied`);
    if (button) {
      button.innerHTML = CHECK_ICON;
      button.classList.add('is-copied');
      setTimeout(() => {
        button.innerHTML = COPY_ICON;
        button.classList.remove('is-copied');
      }, 1200);
    }
  } catch {
    toast('Copy failed: clipboard not available');
  }
}

function render() {
  const initials = `${persona.firstName[0]}${persona.lastName[0]}`;
  $('avatar').textContent = initials;
  $('persona-name').textContent = persona.fullName;
  $('persona-meta').textContent = `${persona.gender === 'male' ? 'Male' : 'Female'} · ${persona.age} years · ${persona.city}, ${persona.province}`;
  $('seed').value = persona.seed;

  const rows = ROWS(persona).flatMap(([label, shown, copyValue, mono, tag]) => {
    const button = h('button', {
      type: 'button',
      class: 'icon-btn copy-btn',
      'aria-label': `Copy ${label}`,
      title: `Copy ${label}`,
    });
    button.innerHTML = COPY_ICON;
    button.addEventListener('click', () => copy(copyValue, label, button));
    return [
      h('dt', {}, label),
      h('dd', { class: mono ? 'mono' : '' }, shown, tag ? h('span', { class: 'tag' }, tag) : null),
      h('div', {}, button),
    ];
  });
  $('fields').replaceChildren(...rows);

  for (const input of document.querySelectorAll('input[name="gender"]')) input.checked = input.value === gender;
}

async function regenerate(overrides = {}) {
  persona = await store.newPersona({ gender, ...overrides });
  render();
}

/* Initial persona: reuse the session one unless it contradicts a fixed gender setting. */
if (!persona || (gender !== 'random' && persona.gender !== gender)) {
  await regenerate();
} else {
  render();
}

for (const input of document.querySelectorAll('input[name="gender"]')) {
  input.addEventListener('change', () => {
    gender = input.value;
    // Same seed, new gender: easy to compare male/female variants.
    regenerate({ seed: persona.seed });
  });
}

$('regenerate').addEventListener('click', () => {
  regenerate();
  setStatus('');
});

$('seed-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const seed = $('seed').value.trim();
  if (seed) regenerate({ seed });
});

$('copy-json').addEventListener('click', () => {
  const { provinceAliases, provinceKey, ...data } = persona;
  copy(JSON.stringify(data, null, 2), 'Persona JSON');
});

function setStatus(text, tone = '') {
  const status = $('status');
  status.textContent = text;
  status.classList.toggle('is-error', tone === 'error');
  status.classList.toggle('is-success', tone === 'success');
}

$('fill').addEventListener('click', async () => {
  const button = $('fill');
  button.disabled = true;
  setStatus('Filling...');
  try {
    settings = await store.getSettings();
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');
    const result = await runInTab({ tabId: tab.id }, 'fillForm', [
      persona,
      { onlyEmpty: settings.onlyEmpty, highlight: settings.highlight, scope: 'document' },
    ]);
    if (!result || result.filled === 0) {
      setStatus('No fillable fields recognised on this page.', 'error');
    } else {
      setStatus(`Filled ${result.filled} field${result.filled === 1 ? '' : 's'} as ${persona.fullName}. Nothing was submitted.`, 'success');
    }
  } catch (error) {
    setStatus(friendlyError(error), 'error');
  } finally {
    button.disabled = false;
  }
});

$('fill').focus();
