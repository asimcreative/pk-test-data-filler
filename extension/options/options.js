import { chromeStore } from '../lib/settings.js';
import { wireExternalLinks, toast } from '../ui/common.js';

const store = chromeStore();
const $ = (id) => document.getElementById(id);

let settings = await store.getSettings();

wireExternalLinks();
$('version').textContent = `v${chrome.runtime.getManifest().version}`;
$('open-shortcuts').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));

async function save(patch, message = 'Saved') {
  settings = await store.saveSettings(patch);
  toast(message);
}

for (const input of document.querySelectorAll('input[name="gender"]')) {
  input.checked = input.value === settings.gender;
  input.addEventListener('change', () => save({ gender: input.value }, 'Default gender saved'));
}

const domain = $('email-domain');
domain.value = settings.emailDomain;
domain.addEventListener('change', () => save({ emailDomain: domain.value }, 'Email domain saved'));

const length = $('password-length');
const lengthHint = $('password-hint');
length.value = String(settings.passwordLength);
length.addEventListener('input', () => {
  const n = Number(length.value);
  const valid = Number.isInteger(n) && n >= 12 && n <= 64;
  length.setAttribute('aria-invalid', String(!valid));
  lengthHint.textContent = valid ? '' : 'Choose a whole number from 12 to 64.';
  lengthHint.classList.toggle('is-error', !valid);
});
length.addEventListener('change', () => {
  const n = Number(length.value);
  if (Number.isInteger(n) && n >= 12 && n <= 64) save({ passwordLength: n }, `Passwords will be ${n} characters`);
});

function bindSwitch(id, key) {
  const input = $(id);
  input.checked = settings[key];
  input.addEventListener('change', () => save({ [key]: input.checked }));
}
bindSwitch('only-empty', 'onlyEmpty');
bindSwitch('highlight', 'highlight');
bindSwitch('new-each-fill', 'newPersonaEachFill');
