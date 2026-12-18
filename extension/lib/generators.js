/**
 * Fake Pakistani test data generators. Every generator takes an Rng from
 * prng.js, so the same seed always gives the same values.
 *
 * All values are FAKE. CNICs and IBANs are random, format-valid numbers that
 * could coincidentally match a real one: use them in test environments only.
 */
import { createRng, randomSeed } from './prng.js';
import {
  MALE_FIRST_NAMES,
  FEMALE_FIRST_NAMES,
  LAST_NAMES,
  PROVINCES,
  CITIES,
  MOBILE_NETWORKS,
  COMPANY_PREFIXES,
  COMPANY_SECTORS,
  COMPANY_SUFFIXES,
  EMAIL_DOMAINS,
  FAKE_BANK_CODE,
} from './data.js';
import { ibanCheckDigits, formatIban, ageOn } from './validators.js';

/** @typedef {import('./prng.js').Rng} Rng */
/** @typedef {'male' | 'female'} Gender */

export const MIN_AGE = 18;
export const MAX_AGE = 65;

/**
 * @param {Rng} rng
 * @param {Gender | 'random'} [gender]
 * @returns {Gender}
 */
export function pickGender(rng, gender = 'random') {
  if (gender === 'male' || gender === 'female') return gender;
  return rng.bool() ? 'male' : 'female';
}

/**
 * @param {Rng} rng
 * @param {Gender} gender
 */
export function generateName(rng, gender) {
  const firstName = rng.pick(gender === 'male' ? MALE_FIRST_NAMES : FEMALE_FIRST_NAMES);
  let lastName = rng.pick(LAST_NAMES);
  // Avoid "Ali Ali" or "Ahmed Ahmed".
  while (lastName === firstName) lastName = rng.pick(LAST_NAMES);
  return { firstName, lastName, fullName: `${firstName} ${lastName}` };
}

/**
 * CNIC in XXXXX-XXXXXXX-X form. The first digit is the region code of the
 * province (1-7); the last digit is odd for men and even for women.
 * @param {Rng} rng
 * @param {Gender} gender
 * @param {keyof typeof PROVINCES} [provinceKey]
 */
export function generateCnic(rng, gender, provinceKey) {
  const region = provinceKey && PROVINCES[provinceKey] ? PROVINCES[provinceKey].cnicCode : rng.int(1, 7);
  const district = rng.int(1, 9) + rng.digits(3);
  const serial = rng.int(1, 9) + rng.digits(6);
  const last = gender === 'male' ? rng.pick([1, 3, 5, 7, 9]) : rng.pick([2, 4, 6, 8]);
  return `${region}${district}-${serial}-${last}`;
}

/**
 * Mobile number in 03XX-XXXXXXX form with a real network prefix.
 * @param {Rng} rng
 * @returns {{ mobile: string, mobileIntl: string, network: string }}
 */
export function generateMobile(rng) {
  const network = rng.pick(MOBILE_NETWORKS);
  const [from, to] = rng.pick(network.ranges);
  const prefix = rng.int(from, to);
  const subscriber = rng.int(1, 9) + rng.digits(6);
  return {
    mobile: `0${prefix}-${subscriber}`,
    mobileIntl: `+92${prefix}${subscriber}`,
    network: network.name,
  };
}

const ascii = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '');

/**
 * Email on a reserved test domain only (example.com / example.pk).
 * @param {Rng} rng
 * @param {string} firstName
 * @param {string} lastName
 * @param {'example.com' | 'example.pk' | 'random'} [domain]
 */
export function generateEmail(rng, firstName, lastName, domain = 'random') {
  const first = ascii(firstName);
  const last = ascii(lastName);
  const host = EMAIL_DOMAINS.includes(domain) ? domain : rng.pick(EMAIL_DOMAINS);
  const local = rng.pick([
    `${first}.${last}`,
    `${first}.${last}${rng.int(1, 99)}`,
    `${first}${last}${rng.int(10, 999)}`,
    `${first}_${last}`,
    `${first[0]}${last}${rng.int(1, 99)}`,
  ]);
  return `${local}@${host}`;
}

/**
 * @param {Rng} rng
 * @param {string} firstName
 * @param {string} lastName
 */
export function generateUsername(rng, firstName, lastName) {
  return `${ascii(firstName)}${ascii(lastName).slice(0, 1)}${rng.int(10, 999)}`;
}

/**
 * Street address in a well-known city, with matching province and a postal
 * code used in that city.
 * @param {Rng} rng
 * @param {string} [cityName] - force a city from CITIES
 */
export function generateAddress(rng, cityName) {
  const city = CITIES.find((c) => c.name === cityName) ?? rng.pick(CITIES);
  const area = rng.pick(city.areas);
  const province = PROVINCES[city.province];
  const line1 = rng.pick([
    () => `House ${rng.int(1, 450)}, Street ${rng.int(1, 40)}`,
    () => `House ${rng.int(1, 120)}-${rng.pick(['A', 'B', 'C', 'D', 'E'])}, Street ${rng.int(1, 30)}`,
    () => `Flat ${rng.int(1, 20)}0${rng.int(1, 9)}, ${rng.pick(['Al-Habib', 'Gulzar', 'Rose', 'Crystal', 'Saima'])} Heights`,
    () => `Plot ${rng.int(1, 300)}, Lane ${rng.int(1, 15)}`,
  ])();
  const line2 = rng.bool(0.6) && !/\d\/\d|^[A-Z]-\d/.test(area)
    ? `Block ${rng.pick([rng.int(1, 19), rng.pick(['A', 'B', 'C', 'D', 'H', 'J', 'L', 'N'])])}, ${area}`
    : area;
  const postalCode = rng.pick(city.postalCodes);
  return {
    addressLine1: line1,
    addressLine2: line2,
    address: `${line1}, ${line2}`,
    area,
    city: city.name,
    province: province.name,
    provinceKey: city.province,
    provinceAliases: [...province.aliases],
    postalCode,
    country: 'Pakistan',
    fullAddress: `${line1}, ${line2}, ${city.name} ${postalCode}, ${province.name}, Pakistan`,
  };
}

/**
 * @param {Rng} rng
 */
export function generateCompany(rng) {
  return `${rng.pick(COMPANY_PREFIXES)} ${rng.pick(COMPANY_SECTORS)} ${rng.pick(COMPANY_SUFFIXES)}`;
}

/**
 * Pakistani IBAN with the fake bank code "TEST": PK + check digits + TEST + 16
 * digits. Passes ^PK\d{2}[A-Z]{4}\d{16}$ and the mod-97 check.
 * @param {Rng} rng
 */
export function generateIban(rng) {
  const bban = `${FAKE_BANK_CODE}${rng.digits(16)}`;
  const iban = `PK${ibanCheckDigits('PK', bban)}${bban}`;
  return { iban, ibanDisplay: formatIban(iban) };
}

const pad = (n) => String(n).padStart(2, '0');

/** The same day `years` earlier; 29 February becomes 28 February in a common year. */
function yearsBefore(date, years) {
  const year = date.getFullYear() - years;
  const lastDay = new Date(year, date.getMonth() + 1, 0).getDate();
  return new Date(year, date.getMonth(), Math.min(date.getDate(), lastDay));
}
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Date of birth for an adult aged MIN_AGE to MAX_AGE on `today`.
 * @param {Rng} rng
 * @param {Date} [today]
 * @returns {{ dob: string, dobDisplay: string, age: number }}
 */
export function generateDob(rng, today = new Date()) {
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Latest: exactly MIN_AGE today. Earliest: the day after turning MAX_AGE + 1.
  const latest = yearsBefore(base, MIN_AGE);
  const turned = yearsBefore(base, MAX_AGE + 1);
  const earliest = new Date(turned.getFullYear(), turned.getMonth(), turned.getDate() + 1);
  const span = Math.round((latest - earliest) / 86400000);
  const date = new Date(earliest.getFullYear(), earliest.getMonth(), earliest.getDate() + rng.int(0, span));
  const dob = isoDate(date);
  return {
    dob,
    dobDisplay: `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`,
    age: ageOn(dob, base),
  };
}

const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*-_=+?';

/**
 * Strong test password with at least one lowercase letter, uppercase letter,
 * digit and symbol. Ambiguous characters (0/O, 1/l/I) are left out.
 * @param {Rng} rng
 * @param {number} [length]
 */
export function generatePassword(rng, length = 16) {
  const size = Math.min(64, Math.max(12, Math.floor(length) || 16));
  const all = LOWER + UPPER + DIGITS + SYMBOLS;
  const chars = [rng.pick(LOWER), rng.pick(UPPER), rng.pick(DIGITS), rng.pick(SYMBOLS)];
  while (chars.length < size) chars.push(all[rng.int(0, all.length - 1)]);
  return rng.shuffle(chars).join('');
}

/**
 * @typedef {object} PersonaOptions
 * @property {string} [seed] - reproduce a persona; random when omitted
 * @property {Gender | 'random'} [gender]
 * @property {'example.com' | 'example.pk' | 'random'} [emailDomain]
 * @property {number} [passwordLength]
 * @property {Date} [today] - reference date for the age range
 */

/**
 * Generates a complete, internally consistent fake person: the CNIC region
 * matches the province of the address, the CNIC last digit matches the gender,
 * the email is derived from the name, and the father's name shares the family name.
 * @param {PersonaOptions} [options]
 */
export function generatePersona(options = {}) {
  const seed = options.seed ? String(options.seed) : randomSeed();
  const genderOption = ['male', 'female'].includes(options.gender) ? options.gender : 'random';
  const rng = createRng(`${seed}|${genderOption}`);

  const gender = pickGender(rng, genderOption);
  const name = generateName(rng, gender);
  let fatherFirst = rng.pick(MALE_FIRST_NAMES);
  while (fatherFirst === name.firstName || fatherFirst === name.lastName) fatherFirst = rng.pick(MALE_FIRST_NAMES);
  const address = generateAddress(rng);
  const mobile = generateMobile(rng);
  const { iban, ibanDisplay } = generateIban(rng);

  return {
    seed,
    gender,
    ...name,
    fatherName: `${fatherFirst} ${name.lastName}`,
    username: generateUsername(rng, name.firstName, name.lastName),
    email: generateEmail(rng, name.firstName, name.lastName, options.emailDomain),
    ...mobile,
    cnic: generateCnic(rng, gender, address.provinceKey),
    ...generateDob(rng, options.today),
    ...address,
    company: generateCompany(rng),
    iban,
    ibanDisplay,
    password: generatePassword(rng, options.passwordLength),
  };
}
