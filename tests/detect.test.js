import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadFiller, fixture } from './helpers/dom.js';

const { api, document } = loadFiller('<!doctype html><body></body>');
const classify = (attrs) => api.classify(attrs);

describe('classify: attribute objects', () => {
  const cases = [
    [{ name: 'first_name' }, 'firstName'],
    [{ name: 'firstName' }, 'firstName'],
    [{ id: 'txtFName' }, 'firstName'],
    [{ name: 'fname' }, 'firstName'],
    [{ name: 'given-name' }, 'firstName'],
    [{ name: 'last_name' }, 'lastName'],
    [{ name: 'surname' }, 'lastName'],
    [{ placeholder: 'Family name' }, 'lastName'],
    [{ name: 'full_name' }, 'fullName'],
    [{ name: 'name' }, 'fullName'],
    [{ label: 'Your name' }, 'fullName'],
    [{ label: "Father's Name" }, 'fatherName'],
    [{ label: 'S/O' }, 'fatherName'],
    [{ name: 'username' }, 'username'],
    [{ name: 'user_name' }, 'username'],
    [{ name: 'email' }, 'email'],
    [{ name: 'e-mail' }, 'email'],
    [{ label: 'Email address' }, 'email'],
    [{ type: 'email', name: 'x1' }, 'email'],
    [{ name: 'mobile' }, 'phone'],
    [{ name: 'phone_number' }, 'phone'],
    [{ name: 'cellNo' }, 'phone'],
    [{ label: 'WhatsApp number' }, 'phone'],
    [{ type: 'tel', name: 'x2' }, 'phone'],
    [{ name: 'cnic' }, 'cnic'],
    [{ name: 'cnic_no' }, 'cnic'],
    [{ label: 'National Identity Card Number' }, 'cnic'],
    [{ placeholder: 'CNIC (without dashes)' }, 'cnic'],
    [{ type: 'tel', name: 'cnic' }, 'cnic'],
    [{ name: 'address' }, 'address'],
    [{ name: 'street_address' }, 'address'],
    [{ name: 'address_line_2' }, 'address2'],
    [{ name: 'city' }, 'city'],
    [{ name: 'town' }, 'city'],
    [{ name: 'province' }, 'province'],
    [{ name: 'state' }, 'province'],
    [{ name: 'zip' }, 'postalCode'],
    [{ name: 'postal_code' }, 'postalCode'],
    [{ name: 'postcode' }, 'postalCode'],
    [{ name: 'country' }, 'country'],
    [{ name: 'company' }, 'company'],
    [{ label: 'Organization' }, 'company'],
    [{ name: 'company_name' }, 'company'],
    [{ name: 'iban' }, 'iban'],
    [{ label: 'Bank account number' }, 'iban'],
    [{ name: 'dob' }, 'dob'],
    [{ label: 'D.O.B' }, 'dob'],
    [{ name: 'date_of_birth', type: 'date' }, 'dob'],
    [{ name: 'birthday' }, 'dob'],
    [{ name: 'gender' }, 'gender'],
    [{ name: 'sex', tag: 'select' }, 'gender'],
    [{ name: 'password' }, 'password'],
    [{ type: 'password', name: 'pw' }, 'password'],
    [{ name: 'confirm_password' }, 'password'],
  ];
  for (const [attrs, expected] of cases) {
    it(`${JSON.stringify(attrs)} -> ${expected}`, () => assert.equal(classify(attrs), expected));
  }
});

describe('classify: autocomplete wins over keywords', () => {
  it('maps standard tokens including section and shipping/billing prefixes', () => {
    assert.equal(classify({ autocomplete: 'given-name', name: 'field1' }), 'firstName');
    assert.equal(classify({ autocomplete: 'shipping family-name' }), 'lastName');
    assert.equal(classify({ autocomplete: 'section-a billing postal-code' }), 'postalCode');
    assert.equal(classify({ autocomplete: 'address-level2' }), 'city');
    assert.equal(classify({ autocomplete: 'bday' }), 'dob');
    assert.equal(classify({ autocomplete: 'new-password' }), 'password');
    assert.equal(classify({ autocomplete: 'tel', name: 'cnic' }), 'cnic');
  });

  it('falls back to keywords for autocomplete="off"', () => {
    assert.equal(classify({ autocomplete: 'off', name: 'cnic' }), 'cnic');
  });
});

describe('classify: fields that must be left alone', () => {
  const ignored = [
    { type: 'hidden', name: 'name' },
    { type: 'submit', name: 'email' },
    { type: 'checkbox', name: 'gender' },
    { type: 'file', name: 'cnic' },
    { type: 'search', name: 'q' },
    { name: 'captcha' },
    { name: 'otp_code' },
    { autocomplete: 'one-time-code' },
    { autocomplete: 'cc-number', name: 'card' },
    { name: 'coupon_code' },
    { name: 'notes' },
    { name: 'message', tag: 'textarea' },
    { type: 'date', name: 'appointment' },
    { type: 'radio', name: 'plan' },
    { name: 'middle_name' },
    { name: 'mname' },
    { label: "Mother's name" },
    { name: 'spouseName' },
    { label: 'Next of kin name' },
    { name: 'bank_name' },
    { label: 'Name of school' },
    { name: 'project_name' },
    { label: "Mother's first name" },
    { name: 'spouse_last_name' },
    { name: 'nomineeFirstName' },
    { label: 'Next of kin surname' },
    { name: 'child[first_name]' },
    { label: 'Reference 1 last name' },
    {},
  ];
  for (const attrs of ignored) {
    it(`${JSON.stringify(attrs)} -> null`, () => assert.equal(classify(attrs), null));
  }
});

describe('normalise', () => {
  it('splits camelCase and separators', () => {
    assert.equal(api.normalise('txtFirstName'), 'txt first name');
    assert.equal(api.normalise('user[e-mail]'), 'user e mail');
    assert.equal(api.normalise('CNICNumber'), 'cnic number');
    assert.equal(api.normalise("Father's Name"), 'father s name');
  });
});

describe('describe + classify on fixture HTML', async () => {
  const { api: fixtureApi, document: doc } = loadFiller(await fixture('signup.html'));
  const kindOf = (selector) => fixtureApi.classify(fixtureApi.describe(doc.querySelector(selector)));

  it('reads <label for>, wrapping labels and aria-labelledby', () => {
    assert.match(fixtureApi.describe(doc.querySelector('#fn')).label, /First name/);
    assert.match(fixtureApi.describe(doc.querySelector('[name=lastName]')).label, /Last name/);
    assert.match(fixtureApi.describe(doc.querySelector('[name=guardian]')).label, /Father/);
  });

  const expected = {
    '#fn': 'firstName',
    '[name=lastName]': 'lastName',
    '[name=guardian]': 'fatherName',
    '[name=txtCNIC]': 'cnic',
    '#mobile': 'phone',
    '[name="user[email]"]': 'email',
    '#dob': 'dob',
    '[name=gender][value=M]': 'gender',
    '#addr1': 'address',
    '#addr2': 'address2',
    '#city': 'city',
    '#province': 'province',
    '[name=zip]': 'postalCode',
    '[name=companyName]': 'company',
    '[name=iban]': 'iban',
    '[name=password]': 'password',
    '[name=password_confirmation]': 'password',
    '[name=username]': 'username',
    '[name=csrf_token]': null,
    '[name=captcha]': null,
    '[name=otp]': null,
    '#terms': null,
    '[name=notes]': null,
    '[name=a1]': 'firstName',
    '[name=a2]': 'lastName',
    '[name=a3]': 'phone',
    '[name=a4]': 'postalCode',
    '[name=a5]': 'province',
    '[name=a6]': 'company',
    '[name=fullName]': 'fullName',
    '[name=shipping_address]': 'address',
    '[name=phone]': 'phone',
    '[name=nic]': 'cnic',
  };
  for (const [selector, kind] of Object.entries(expected)) {
    it(`${selector} -> ${kind}`, () => assert.equal(kindOf(selector), kind));
  }
});

// Keep the shared document referenced so linters do not flag it.
void document;
