/**
 * Runs the content script in a tab. Used by the popup ("Fill this form") and
 * by the service worker (context menu). Relies on activeTab: access is granted
 * only for the tab the user just clicked the toolbar button or menu item in.
 */

/**
 * @param {chrome.scripting.InjectionTarget} target
 * @param {'fillForm' | 'insertValue'} action
 * @param {unknown[]} args
 */
export async function runInTab(target, action, args) {
  await chrome.scripting.executeScript({ target, files: ['content/filler.js'] });
  const [first] = await chrome.scripting.executeScript({
    target,
    func: (name, params) => globalThis.__pkTestDataFiller[name](...params),
    args: [action, args],
  });
  return first?.result;
}

/**
 * Turns scripting errors into a message a person can act on.
 * @param {unknown} error
 * @returns {string}
 */
export function friendlyError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (/cannot be scripted|cannot access|chrome:\/\/|edge:\/\/|extensions gallery|webstore|Missing host permission|Cannot access contents/i.test(message)) {
    return 'The browser does not allow extensions on this page (browser settings, extension stores, PDF viewer). Try it on a regular web page.';
  }
  if (/No tab with id|No frame with id/i.test(message)) {
    return 'That tab or frame is no longer available. Reload the page and try again.';
  }
  return `Could not fill this page: ${message}`;
}
