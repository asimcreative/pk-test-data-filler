import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidCnic,
  cnicGender,
  isValidMobile,
  ibanMod97,
  ibanCheckDigits,
  isValidIbanChecksum,
  isValidPkIban,
  formatIban,
  ageOn,
} from '../extension/lib/validators.js';

describe('CNIC', () => {
  it('accepts XXXXX-XXXXXXX-X with a non-zero first digit', () => {
    assert.equal(isValidCnic('35202-1234567-1'), true);
    assert.equal(isValidCnic('42101-7654321-8'), true);
  });

  it('rejects other shapes', () => {
    for (const bad of ['3520212345671', '05202-1234567-1', '35202-123456-1', '35202-1234567-12', ' 35202-1234567-1', null]) {
      assert.equal(isValidCnic(bad), false, String(bad));
    }
  });

  it('reads gender from the last digit', () => {
    assert.equal(cnicGender('35202-1234567-1'), 'male');
    assert.equal(cnicGender('35202-1234567-4'), 'female');
    assert.equal(cnicGender('nope'), null);
  });
});

describe('mobile', () => {
  it('accepts 03XX-XXXXXXX', () => {
    assert.equal(isValidMobile('0300-1234567'), true);
    assert.equal(isValidMobile('03001234567'), false);
    assert.equal(isValidMobile('+92 300 1234567'), false);
  });
});

describe('IBAN', () => {
  it('validates published example IBANs', () => {
    // Example IBANs from the SWIFT IBAN registry.
    assert.equal(isValidIbanChecksum('PK36SCBL0000001123456702'), true);
    assert.equal(isValidIbanChecksum('GB82 WEST 1234 5698 7654 32'), true);
    assert.equal(isValidPkIban('PK36SCBL0000001123456702'), true);
  });

  it('detects a single changed digit', () => {
    assert.equal(isValidPkIban('PK36SCBL0000001123456703'), false);
    assert.equal(isValidPkIban('PK37SCBL0000001123456702'), false);
  });

  it('computes check digits that make mod-97 equal 1', () => {
    const bban = 'TEST0000001234567890';
    const check = ibanCheckDigits('PK', bban);
    assert.match(check, /^\d{2}$/);
    const iban = `PK${check}${bban}`;
    assert.equal(ibanMod97(iban), 1);
    assert.equal(isValidPkIban(iban), true);
    assert.equal(ibanCheckDigits('PK', 'SCBL0000001123456702'), '36');
  });

  it('rejects wrong PK structure even with a valid checksum', () => {
    assert.equal(isValidPkIban('GB82WEST12345698765432'), false);
    assert.equal(isValidPkIban('PK36SCB10000001123456702'), false);
  });

  it('ibanMod97 returns NaN for invalid characters', () => {
    assert.ok(Number.isNaN(ibanMod97('PK36TEST00000000000000-1')));
  });

  it('formats in groups of four', () => {
    assert.equal(formatIban('PK36SCBL0000001123456702'), 'PK36 SCBL 0000 0011 2345 6702');
  });
});

describe('ageOn', () => {
  const today = new Date(2026, 11, 16);
  it('counts whole years', () => {
    assert.equal(ageOn('2008-12-16', today), 18);
    assert.equal(ageOn('2008-12-17', today), 17);
    assert.equal(ageOn('1961-12-17', today), 64);
    assert.equal(ageOn('1961-12-16', today), 65);
  });
});
