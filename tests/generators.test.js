import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../extension/lib/prng.js';
import {
  generatePersona,
  generateCnic,
  generateMobile,
  generateEmail,
  generateIban,
  generateDob,
  generatePassword,
  generateAddress,
  generateCompany,
  MIN_AGE,
  MAX_AGE,
} from '../extension/lib/generators.js';
import {
  isValidCnic,
  cnicGender,
  isValidMobile,
  isValidPkIban,
  ibanMod97,
  ageOn,
  POSTAL_CODE_PATTERN,
} from '../extension/lib/validators.js';
import { CITIES, PROVINCES, MALE_FIRST_NAMES, FEMALE_FIRST_NAMES, LAST_NAMES } from '../extension/lib/data.js';

const TODAY = new Date(2026, 11, 16);
const SAMPLES = 1000;
const personas = Array.from({ length: SAMPLES }, (_, i) => generatePersona({ seed: `sample-${i}`, today: TODAY }));

describe('generatePersona: formats (1000 samples)', () => {
  it('CNIC matches ^[1-9]\\d{4}-\\d{7}-\\d$ with first digit 1-7', () => {
    for (const p of personas) {
      assert.ok(isValidCnic(p.cnic), p.cnic);
      assert.match(p.cnic, /^[1-7]/);
    }
  });

  it('CNIC last digit matches gender', () => {
    for (const p of personas) assert.equal(cnicGender(p.cnic), p.gender, `${p.cnic} ${p.gender}`);
  });

  it('CNIC region digit matches the province of the address', () => {
    const codeByName = Object.fromEntries(Object.values(PROVINCES).map((v) => [v.name, String(v.cnicCode)]));
    for (const p of personas) assert.equal(p.cnic[0], codeByName[p.province], `${p.cnic} ${p.province}`);
  });

  it('mobile is 03XX-XXXXXXX with a prefix between 300 and 349', () => {
    for (const p of personas) {
      assert.ok(isValidMobile(p.mobile), p.mobile);
      const prefix = Number(p.mobile.slice(1, 4));
      assert.ok(prefix >= 300 && prefix <= 349, p.mobile);
      assert.equal(p.mobileIntl, `+92${p.mobile.slice(1).replace('-', '')}`);
      assert.ok(['Jazz', 'Zong', 'Ufone', 'Telenor'].includes(p.network));
    }
  });

  it('email uses only example.com or example.pk and is derived from the name', () => {
    for (const p of personas) {
      assert.match(p.email, /^[a-z][a-z0-9._]*@example\.(com|pk)$/, p.email);
      assert.ok(p.email.includes(p.lastName.toLowerCase()), p.email);
    }
  });

  it('IBAN matches ^PK\\d{2}[A-Z]{4}\\d{16}$, uses the TEST bank code and mod-97 == 1', () => {
    for (const p of personas) {
      assert.match(p.iban, /^PK\d{2}[A-Z]{4}\d{16}$/);
      assert.equal(p.iban.slice(4, 8), 'TEST');
      assert.equal(ibanMod97(p.iban), 1, p.iban);
      assert.ok(isValidPkIban(p.ibanDisplay));
    }
  });

  it('postal code is 5 digits and belongs to the city', () => {
    for (const p of personas) {
      assert.match(p.postalCode, POSTAL_CODE_PATTERN);
      const city = CITIES.find((c) => c.name === p.city);
      assert.ok(city, p.city);
      assert.ok(city.postalCodes.includes(p.postalCode));
    }
  });

  it('city and province are consistent', () => {
    for (const p of personas) {
      const city = CITIES.find((c) => c.name === p.city);
      assert.equal(p.province, PROVINCES[city.province].name);
      assert.ok(city.areas.includes(p.area));
      assert.equal(p.country, 'Pakistan');
      assert.ok(p.fullAddress.includes(p.city) && p.fullAddress.includes(p.postalCode));
    }
  });

  it('date of birth gives an age between 18 and 65', () => {
    for (const p of personas) {
      assert.match(p.dob, /^\d{4}-\d{2}-\d{2}$/);
      const age = ageOn(p.dob, TODAY);
      assert.ok(age >= MIN_AGE && age <= MAX_AGE, `${p.dob} -> ${age}`);
      assert.equal(p.age, age);
      const [y, m, d] = p.dob.split('-');
      assert.equal(p.dobDisplay, `${d}/${m}/${y}`);
    }
  });

  it('names come from the gendered lists, father shares the family name', () => {
    for (const p of personas) {
      const firsts = p.gender === 'male' ? MALE_FIRST_NAMES : FEMALE_FIRST_NAMES;
      assert.ok(firsts.includes(p.firstName), p.firstName);
      assert.ok(LAST_NAMES.includes(p.lastName));
      assert.notEqual(p.firstName, p.lastName);
      assert.equal(p.fullName, `${p.firstName} ${p.lastName}`);
      assert.ok(p.fatherName.endsWith(` ${p.lastName}`));
      assert.ok(MALE_FIRST_NAMES.includes(p.fatherName.split(' ')[0]));
    }
  });

  it('password is strong', () => {
    for (const p of personas) {
      assert.equal(p.password.length, 16);
      assert.match(p.password, /[a-z]/);
      assert.match(p.password, /[A-Z]/);
      assert.match(p.password, /\d/);
      assert.match(p.password, /[^A-Za-z0-9]/);
    }
  });

  it('produces both genders and many cities', () => {
    const genders = new Set(personas.map((p) => p.gender));
    const cities = new Set(personas.map((p) => p.city));
    assert.deepEqual([...genders].sort(), ['female', 'male']);
    assert.ok(cities.size >= 15, `only ${cities.size} cities`);
  });
});

describe('generatePersona: options and reproducibility', () => {
  it('same seed and options give the same persona', () => {
    const a = generatePersona({ seed: 'repro', today: TODAY });
    const b = generatePersona({ seed: 'repro', today: TODAY });
    assert.deepEqual(a, b);
    assert.equal(a.seed, 'repro');
  });

  it('different seeds give different personas', () => {
    const a = generatePersona({ seed: 'one', today: TODAY });
    const b = generatePersona({ seed: 'two', today: TODAY });
    assert.notEqual(a.cnic, b.cnic);
  });

  it('respects a forced gender', () => {
    for (let i = 0; i < 100; i++) {
      assert.equal(generatePersona({ seed: `m${i}`, gender: 'male' }).gender, 'male');
      const f = generatePersona({ seed: `f${i}`, gender: 'female' });
      assert.equal(f.gender, 'female');
      assert.equal(cnicGender(f.cnic), 'female');
    }
  });

  it('respects the email domain option', () => {
    for (let i = 0; i < 50; i++) {
      assert.ok(generatePersona({ seed: `d${i}`, emailDomain: 'example.pk' }).email.endsWith('@example.pk'));
    }
  });

  it('generates a random seed when none is given', () => {
    const p = generatePersona();
    assert.match(p.seed, /^[a-z0-9]{8}$/);
  });
});

describe('individual generators', () => {
  const rng = createRng('individual');

  it('generateCnic honours province and gender', () => {
    for (let i = 0; i < 200; i++) {
      const cnic = generateCnic(rng, 'female', 'SD');
      assert.ok(isValidCnic(cnic));
      assert.equal(cnic[0], '4');
      assert.equal(cnicGender(cnic), 'female');
    }
    assert.match(generateCnic(rng, 'male'), /^[1-7]\d{4}-\d{7}-[13579]$/);
  });

  it('generateMobile, generateEmail, generateIban, generateCompany', () => {
    assert.ok(isValidMobile(generateMobile(rng).mobile));
    assert.match(generateEmail(rng, 'Ayesha', 'Khan', 'example.com'), /@example\.com$/);
    assert.ok(isValidPkIban(generateIban(rng).iban));
    assert.match(generateCompany(rng), /^[A-Z][\w-]*( [\w-]+)* \S+/);
  });

  it('generateAddress can force a city', () => {
    const a = generateAddress(rng, 'Quetta');
    assert.equal(a.city, 'Quetta');
    assert.equal(a.province, 'Balochistan');
    assert.ok(['87300', '87500'].includes(a.postalCode));
  });

  it('generateDob covers both ends of the range', () => {
    const ages = new Set();
    for (let i = 0; i < 5000; i++) ages.add(generateDob(rng, TODAY).age);
    assert.equal(Math.min(...ages), MIN_AGE);
    assert.equal(Math.max(...ages), MAX_AGE);
  });

  it('generateDob stays within the age range on 29 February', () => {
    const leapDay = new Date(2028, 1, 29);
    const youngest = generateDob({ int: (min, max) => max }, leapDay);
    const oldest = generateDob({ int: (min) => min }, leapDay);
    assert.deepEqual([youngest.dob, youngest.age], ['2010-02-28', MIN_AGE]);
    assert.deepEqual([oldest.dob, oldest.age], ['1962-03-01', MAX_AGE]);
  });

  it('generatePassword clamps length to 12-64', () => {
    assert.equal(generatePassword(rng, 4).length, 12);
    assert.equal(generatePassword(rng, 24).length, 24);
    assert.equal(generatePassword(rng, 500).length, 64);
  });
});
