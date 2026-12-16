/**
 * Service worker: context menus for editable fields.
 *   Fill this form with test data
 *   Insert test value > CNIC / Mobile number / Email / Name / Address / IBAN
 *                       New persona
 */
import { chromeStore } from './lib/settings.js';
import { runInTab, friendlyError } from './lib/inject.js';

const store = chromeStore();

const MENU_FILL = 'pktdf-fill';
const MENU_INSERT = 'pktdf-insert';
const MENU_NEW = 'pktdf-new-persona';
const INSERT_PREFIX = 'pktdf-insert:';

const INSERT_ITEMS = Object.freeze([
  ['cnic', 'CNIC'],
  ['phone', 'Mobile number'],
  ['email', 'Email'],
  ['fullName', 'Name'],
  ['address', 'Address'],
  ['iban', 'IBAN'],
]);

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_FILL, title: 'Fill this form with test data', contexts: ['editable'] });
    chrome.contextMenus.create({ id: MENU_INSERT, title: 'Insert test value', contexts: ['editable'] });
    for (const [kind, title] of INSERT_ITEMS) {
      chrome.contextMenus.create({ id: INSERT_PREFIX + kind, parentId: MENU_INSERT, title, contexts: ['editable'] });
    }
    chrome.contextMenus.create({ id: 'pktdf-sep', parentId: MENU_INSERT, type: 'separator', contexts: ['editable'] });
    chrome.contextMenus.create({ id: MENU_NEW, parentId: MENU_INSERT, title: 'Switch to a new persona', contexts: ['editable'] });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  handleMenu(info, tab).catch((error) => showBadge(tab, '!', '#d93025', friendlyError(error)));
});

/**
 * @param {chrome.contextMenus.OnClickData} info
 * @param {chrome.tabs.Tab | undefined} tab
 */
async function handleMenu(info, tab) {
  if (!tab || tab.id == null || tab.id < 0) return;
  const target = { tabId: tab.id, frameIds: [info.frameId ?? 0] };
  const id = String(info.menuItemId);

  if (id === MENU_NEW) {
    const persona = await store.newPersona();
    await showBadge(tab, 'new', '#00a67d', `New persona: ${persona.fullName}`);
    return;
  }

  if (id === MENU_FILL) {
    const settings = await store.getSettings();
    const persona = settings.newPersonaEachFill ? await store.newPersona() : await store.currentPersona();
    const result = await runInTab(target, 'fillForm', [
      persona,
      { onlyEmpty: settings.onlyEmpty, highlight: settings.highlight, scope: 'focused-form' },
    ]);
    if (!result || result.filled === 0) {
      await showBadge(tab, '0', '#9aa5a1', 'No fields recognised in this form.');
    } else {
      await showBadge(tab, String(result.filled), '#00a67d', `Filled ${result.filled} field${result.filled === 1 ? '' : 's'} as ${persona.fullName}`);
    }
    return;
  }

  if (id.startsWith(INSERT_PREFIX)) {
    const kind = id.slice(INSERT_PREFIX.length);
    const persona = await store.currentPersona();
    const result = await runInTab(target, 'insertValue', [kind, persona]);
    if (!result?.ok) await showBadge(tab, '!', '#d93025', result?.reason ?? 'Could not insert a value here.');
  }
}

/**
 * Short-lived badge on the toolbar icon for feedback from the context menu.
 * @param {chrome.tabs.Tab | undefined} tab
 */
async function showBadge(tab, text, color, title) {
  const tabId = tab?.id >= 0 ? tab.id : undefined;
  await chrome.action.setBadgeBackgroundColor({ color, tabId });
  await chrome.action.setBadgeTextColor?.({ color: '#ffffff', tabId });
  await chrome.action.setBadgeText({ text, tabId });
  await chrome.action.setTitle({ title: `PK Test Data Filler\n${title}`, tabId });
  setTimeout(() => {
    chrome.action.setBadgeText({ text: '', tabId }).catch(() => {});
    chrome.action.setTitle({ title: 'PK Test Data Filler', tabId }).catch(() => {});
  }, 4000);
}
