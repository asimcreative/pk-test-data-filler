/**
 * Format validators shared by the generators, the popup and the tests.
 */

export const CNIC_PATTERN = /^[1-9]\d{4}-\d{7}-\d$/;
export const PK_MOBILE_PATTERN = /^03\d{2}-\d{7}$/;
export const PK_IBAN_PATTERN = /^PK\d{2}[A-Z]{4}\d{16}$/;
export const POSTAL_CODE_PATTERN = /^\d{5}$/;

/**
 * @param {string} value
 * @returns {boolean}
 */
export function isValidCnic(value) {
  return typeof value === 'string' && CNIC_PATTERN.test(value);
}

/**
 * Gender encoded in the last CNIC digit: odd for male, even for female.
 * @param {string} cnic
 * @returns {'male' | 'female' | null}
 */
export function cnicGender(cnic) {
  if (!isValidCnic(cnic)) return null;
  return Number(cnic.at(-1)) % 2 === 1 ? 'male' : 'female';
}

/**
 * Pakistani mobile in 03XX-XXXXXXX form.
 * @param {string} value
 * @returns {boolean}
 */
export function isValidMobile(value) {
  return typeof value === 'string' && PK_MOBILE_PATTERN.test(value);
}

/**
 * Remainder of an IBAN modulo 97 as defined by ISO 13616 / ISO 7064:
 * move the first four characters to the end, map A-Z to 10-35, then mod 97.
 * Processed in chunks, so it works without BigInt.
 * @param {string} iban - Compact IBAN (no spaces)
 * @returns {number}
 */
export function ibanMod97(iban) {
  const rearranged = (iban.slice(4) + iban.slice(0, 4)).toUpperCase();
  let remainder = 0;
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0);
    let digits;
    if (code >= 48 && code <= 57) digits = ch;
    else if (code >= 65 && code <= 90) digits = String(code - 55);
    else return NaN;
    for (const d of digits) remainder = (remainder * 10 + Number(d)) % 97;
  }
  return remainder;
}

/**
 * Computes the two IBAN check digits for a country code and BBAN.
 * @param {string} countryCode - e.g. "PK"
 * @param {string} bban - e.g. "TEST0000001234567890"
 * @returns {string} two digits
 */
export function ibanCheckDigits(countryCode, bban) {
  const remainder = ibanMod97(`${countryCode}00${bban}`);
  return String(98 - remainder).padStart(2, '0');
}

/**
 * Any IBAN: structure plus mod-97 checksum equal to 1.
 * @param {string} value
 * @returns {boolean}
 */
export function isValidIbanChecksum(value) {
  if (typeof value !== 'string') return false;
  const compact = value.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(compact)) return false;
  return ibanMod97(compact) === 1;
}

/**
 * Pakistani IBAN: PK + 2 check digits + 4-letter bank code + 16 digits, checksum valid.
 * @param {string} value
 * @returns {boolean}
 */
export function isValidPkIban(value) {
  if (typeof value !== 'string') return false;
  const compact = value.replace(/\s+/g, '');
  return PK_IBAN_PATTERN.test(compact) && ibanMod97(compact) === 1;
}

/**
 * Groups an IBAN in blocks of four for display.
 * @param {string} iban
 * @returns {string}
 */
export function formatIban(iban) {
  return iban.replace(/\s+/g, '').replace(/(.{4})(?=.)/g, '$1 ');
}

/**
 * Whole years between a YYYY-MM-DD date of birth and a reference date.
 * @param {string} isoDate
 * @param {Date} [today]
 * @returns {number}
 */
export function ageOn(isoDate, today = new Date()) {
  const [y, m, d] = isoDate.split('-').map(Number);
  let age = today.getFullYear() - y;
  const month = today.getMonth() + 1;
  if (month < m || (month === m && today.getDate() < d)) age--;
  return age;
}
