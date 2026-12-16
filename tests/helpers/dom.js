import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const fillerSource = await readFile(new URL('../../extension/content/filler.js', import.meta.url), 'utf8');

/**
 * Creates a jsdom document from HTML and runs the real content script in it,
 * the same way chrome.scripting.executeScript would.
 * @param {string} html
 */
export function loadFiller(html) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.eval(fillerSource);
  return { window: dom.window, document: dom.window.document, api: dom.window.__pkTestDataFiller };
}

/** @param {string} name */
export async function fixture(name) {
  return readFile(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');
}
