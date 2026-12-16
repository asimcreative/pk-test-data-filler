import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, sanitizeSettings, DEFAULT_SETTINGS, personaOptions } from '../extension/lib/settings.js';

function memoryArea() {
  const data = new Map();
  return {
    data,
    async get(keys) {
      const out = {};
      for (const k of [].concat(keys)) if (data.has(k)) out[k] = structuredClone(data.get(k));
      return out;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) data.set(k, structuredClone(v));
    },
  };
}

describe('settings', () => {
  it('sanitizes invalid values to defaults', () => {
    assert.deepEqual(sanitizeSettings({}), DEFAULT_SETTINGS);
    const s = sanitizeSettings({ gender: 'other', emailDomain: 'gmail.com', passwordLength: 6, onlyEmpty: 'yes', highlight: false });
    assert.equal(s.gender, 'random');
    assert.equal(s.emailDomain, 'random', 'only reserved test domains are allowed');
    assert.equal(s.passwordLength, 16);
    assert.equal(s.onlyEmpty, false);
    assert.equal(s.highlight, false);
  });

  it('maps settings to persona options', () => {
    const opts = personaOptions(sanitizeSettings({ gender: 'female', emailDomain: 'example.pk', passwordLength: 20 }), { seed: 'x' });
    assert.deepEqual(opts, { gender: 'female', emailDomain: 'example.pk', passwordLength: 20, seed: 'x' });
  });

  it('stores settings in sync and the persona in session storage', async () => {
    const sync = memoryArea();
    const session = memoryArea();
    const store = createStore({ sync, session });
    await store.saveSettings({ gender: 'male', emailDomain: 'example.pk' });
    const first = await store.currentPersona();
    assert.equal(first.gender, 'male');
    assert.ok(first.email.endsWith('@example.pk'));
    assert.deepEqual(await store.currentPersona(), first, 'persona is reused');
    assert.equal(sync.data.has('currentPersona'), false);
    const second = await store.newPersona({ seed: 'fixed' });
    assert.equal(second.seed, 'fixed');
    assert.deepEqual(await store.getPersona(), second);
  });
});
