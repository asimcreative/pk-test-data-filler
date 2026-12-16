/**
 * Settings (chrome.storage.sync) and the current persona (chrome.storage.session).
 *
 * The persona lives in session storage: it is shared between the popup and the
 * right-click menu while the browser is open, and is gone when it closes.
 */
import { generatePersona } from './generators.js';

export const DEFAULT_SETTINGS = Object.freeze({
  gender: 'random',
  emailDomain: 'random',
  passwordLength: 16,
  onlyEmpty: false,
  highlight: true,
  newPersonaEachFill: false,
});

const GENDERS = ['random', 'male', 'female'];
const DOMAINS = ['random', 'example.com', 'example.pk'];
const PERSONA_KEY = 'currentPersona';

/**
 * @param {Record<string, unknown>} raw
 * @returns {typeof DEFAULT_SETTINGS}
 */
export function sanitizeSettings(raw = {}) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const length = Number(r.passwordLength);
  const bool = (key) => (typeof r[key] === 'boolean' ? r[key] : DEFAULT_SETTINGS[key]);
  return {
    gender: GENDERS.includes(r.gender) ? r.gender : DEFAULT_SETTINGS.gender,
    emailDomain: DOMAINS.includes(r.emailDomain) ? r.emailDomain : DEFAULT_SETTINGS.emailDomain,
    passwordLength: Number.isInteger(length) && length >= 12 && length <= 64 ? length : DEFAULT_SETTINGS.passwordLength,
    onlyEmpty: bool('onlyEmpty'),
    highlight: bool('highlight'),
    newPersonaEachFill: bool('newPersonaEachFill'),
  };
}

/**
 * Options for generatePersona() derived from settings.
 * @param {typeof DEFAULT_SETTINGS} settings
 * @param {{ seed?: string, gender?: string }} [overrides]
 */
export function personaOptions(settings, overrides = {}) {
  return {
    gender: overrides.gender ?? settings.gender,
    emailDomain: settings.emailDomain,
    passwordLength: settings.passwordLength,
    seed: overrides.seed,
  };
}

/**
 * @param {{ sync: chrome.storage.StorageArea, session: chrome.storage.StorageArea }} areas
 */
export function createStore({ sync, session }) {
  async function getSettings() {
    return sanitizeSettings(await sync.get(Object.keys(DEFAULT_SETTINGS)));
  }

  async function saveSettings(patch) {
    const next = sanitizeSettings({ ...(await getSettings()), ...patch });
    await sync.set(next);
    return next;
  }

  async function getPersona() {
    const data = await session.get(PERSONA_KEY);
    return data[PERSONA_KEY] ?? null;
  }

  async function setPersona(persona) {
    await session.set({ [PERSONA_KEY]: persona });
    return persona;
  }

  /** Generates and stores a new persona. */
  async function newPersona(overrides = {}) {
    const settings = await getSettings();
    return setPersona(generatePersona(personaOptions(settings, overrides)));
  }

  /** The current persona, creating one if there is none yet. */
  async function currentPersona() {
    return (await getPersona()) ?? newPersona();
  }

  return { getSettings, saveSettings, getPersona, setPersona, newPersona, currentPersona };
}

export function chromeStore() {
  return createStore({ sync: chrome.storage.sync, session: chrome.storage.session });
}
