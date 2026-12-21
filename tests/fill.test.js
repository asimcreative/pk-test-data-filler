import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadFiller, fixture } from './helpers/dom.js';
import { generatePersona } from '../extension/lib/generators.js';

const TODAY = new Date(2026, 11, 16);
const persona = (overrides = {}) => generatePersona({ seed: 'fill-test', today: TODAY, ...overrides });
const signup = await fixture('signup.html');

/** Persona fixed to a city/province whose option labels differ from our names. */
function peshawarPersona() {
  for (let i = 0; i < 500; i++) {
    const p = generatePersona({ seed: `kp-${i}`, today: TODAY, gender: 'female' });
    if (p.city === 'Peshawar') return p;
  }
  throw new Error('no Peshawar persona found');
}

describe('fillForm on the signup fixture', () => {
  it('fills recognised fields with persona values', () => {
    const { api, document } = loadFiller(signup);
    const p = persona();
    const result = api.fillForm(p, { highlight: false });
    const val = (sel) => document.querySelector(sel).value;

    assert.equal(val('#fn'), p.firstName);
    assert.equal(val('[name=lastName]'), p.lastName);
    assert.equal(val('[name=guardian]'), p.fatherName);
    assert.equal(val('[name=txtCNIC]'), p.cnic);
    assert.equal(val('#mobile'), p.mobile);
    assert.equal(val('[name="user[email]"]'), p.email);
    assert.equal(val('#dob'), p.dob, 'type=date gets ISO format');
    assert.equal(val('#addr1'), p.addressLine1, 'line 1 only when a line 2 field exists');
    assert.equal(val('#addr2'), p.addressLine2);
    assert.equal(val('[name=zip]'), p.postalCode);
    assert.equal(val('[name=companyName]'), p.company);
    assert.equal(val('[name=iban]'), p.ibanDisplay, 'placeholder with spaces gets the grouped IBAN');
    assert.equal(val('[name=password]'), p.password);
    assert.equal(val('[name=password_confirmation]'), p.password);
    assert.equal(val('[name=username]'), p.username);
    assert.ok(result.filled >= 18, `filled ${result.filled}`);
  });

  it('leaves hidden, captcha, OTP, checkbox and unknown fields untouched', () => {
    const { api, document } = loadFiller(signup);
    api.fillForm(persona(), { highlight: false });
    assert.equal(document.querySelector('[name=csrf_token]').value, 'abc123');
    assert.equal(document.querySelector('[name=captcha]').value, '');
    assert.equal(document.querySelector('[name=otp]').value, '');
    assert.equal(document.querySelector('#terms').checked, false);
    assert.equal(document.querySelector('[name=notes]').value, '');
  });

  it('selects the gender radio matching the persona', () => {
    for (const gender of ['male', 'female']) {
      const { api, document } = loadFiller(signup);
      api.fillForm(persona({ gender }), { highlight: false });
      const checked = document.querySelector('[name=gender]:checked');
      assert.ok(checked, 'a radio is checked');
      assert.equal(checked.value, gender === 'male' ? 'M' : 'F');
    }
  });

  it('chooses matching <select> options for city and province, including abbreviations', () => {
    const { api, document } = loadFiller(signup);
    const p = peshawarPersona();
    api.fillForm(p, { highlight: false });
    assert.equal(document.querySelector('#city').value, 'pew');
    assert.equal(document.querySelector('#province').value, 'KPK', 'Khyber Pakhtunkhwa matches "KPK"');
  });

  it('leaves a <select> alone when no option matches', () => {
    const { api, document } = loadFiller(signup);
    let p;
    for (let i = 0; i < 500 && !p; i++) {
      const candidate = generatePersona({ seed: `nomatch-${i}`, today: TODAY });
      if (candidate.city === 'Gilgit') p = candidate;
    }
    api.fillForm(p, { highlight: false });
    assert.equal(document.querySelector('#city').value, '');
    assert.equal(document.querySelector('#province').value, 'GB');
  });

  it('dispatches input and change events that bubble (React/Vue/Angular)', () => {
    const { api, document } = loadFiller(signup);
    const events = [];
    const form = document.querySelector('#signup');
    form.addEventListener('input', (e) => events.push(`input:${e.target.name}`));
    form.addEventListener('change', (e) => events.push(`change:${e.target.name}`));
    api.fillForm(peshawarPersona(), { highlight: false });
    for (const name of ['first_name', 'txtCNIC', 'city', 'province', 'gender']) {
      assert.ok(events.includes(`input:${name}`), `input for ${name}`);
      assert.ok(events.includes(`change:${name}`), `change for ${name}`);
    }
  });

  it('updates a value that a React-style tracker overrides on the instance', () => {
    const { api, document, window } = loadFiller('<form><input name="email"></form>');
    const input = document.querySelector('input');
    // React replaces the instance "value" property to track changes; a plain
    // assignment would only update the tracker, not the DOM value.
    const nativeDescriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    let tracked = '';
    Object.defineProperty(input, 'value', {
      configurable: true,
      get() { return nativeDescriptor.get.call(this); },
      set(v) { tracked = v; nativeDescriptor.set.call(this, v); },
    });
    let sawChange = false;
    input.addEventListener('input', () => { sawChange = input.value !== tracked; });
    const p = persona();
    api.fillForm(p, { highlight: false });
    assert.equal(nativeDescriptor.get.call(input), p.email);
    assert.equal(sawChange, true, 'tracker still holds the old value when input fires, so React sees a change');
  });

  it('never submits the form', () => {
    const { api, document, window } = loadFiller(signup);
    let submitted = false;
    document.querySelector('#signup').addEventListener('submit', (e) => { submitted = true; e.preventDefault(); });
    window.HTMLFormElement.prototype.submit = () => { submitted = true; };
    window.HTMLFormElement.prototype.requestSubmit = () => { submitted = true; };
    api.fillForm(persona(), { highlight: false });
    assert.equal(submitted, false);
  });

  it('onlyEmpty keeps existing values', () => {
    const { api, document } = loadFiller(signup);
    document.querySelector('#fn').value = 'Existing';
    document.querySelector('#city').value = 'lhr';
    api.fillForm(persona(), { highlight: false, onlyEmpty: true });
    assert.equal(document.querySelector('#fn').value, 'Existing');
    assert.equal(document.querySelector('#city').value, 'lhr');
    assert.notEqual(document.querySelector('[name=lastName]').value, '');
  });

  it('skips disabled and readonly fields', () => {
    const { api, document } = loadFiller('<form><input name="email" disabled><input name="cnic" readonly><input name="city"></form>');
    const r = api.fillForm(persona(), { highlight: false });
    assert.equal(document.querySelector('[name=email]').value, '');
    assert.equal(document.querySelector('[name=cnic]').value, '');
    assert.equal(r.filled, 1);
  });

  it('scope "focused-form" fills only the form containing the focused field', () => {
    const { api, document } = loadFiller(signup);
    document.querySelector('[name=a1]').focus();
    api.fillForm(persona(), { highlight: false, scope: 'focused-form' });
    assert.notEqual(document.querySelector('[name=a1]').value, '');
    assert.equal(document.querySelector('#fn').value, '', 'other form untouched');
    assert.equal(document.activeElement, document.querySelector('[name=a1]'), 'focus restored');
  });
});

describe('format adaptation', () => {
  it('uses digits-only CNIC and phone when maxlength or pattern require it', () => {
    const { api, document } = loadFiller(signup);
    const p = persona();
    api.fillForm(p, { highlight: false });
    assert.equal(document.querySelector('[name=nic]').value, p.cnic.replace(/-/g, ''), 'pattern \\d{13}');
    assert.equal(document.querySelector('[name=phone]').value, p.mobile.replace('-', ''), 'maxlength 11');
  });

  it('uses plain digits in number inputs, which reject dashes and "+"', () => {
    const { api, document } = loadFiller(`<form>
      <label>CNIC <input type="number" name="cnic"></label>
      <label>Mobile <input type="number" name="mobile" placeholder="+92"></label>
      <label>Postal code <input type="number" name="zip"></label>
      <label>City <input type="number" name="city"></label></form>`);
    const p = persona();
    const result = api.fillForm(p, { highlight: false });
    assert.equal(document.querySelector('[name=cnic]').value, p.cnic.replaceAll('-', ''));
    assert.equal(document.querySelector('[name=mobile]').value, p.mobileIntl.slice(1));
    assert.equal(document.querySelector('[name=zip]').value, p.postalCode);
    assert.equal(document.querySelector('[name=city]').value, '');
    assert.equal(result.filled, 3, 'a field that takes no value is not counted');
  });

  it('uses +92 format when the placeholder shows it', () => {
    const { api, document } = loadFiller('<input name="phone" placeholder="+92 3XX XXXXXXX">');
    const p = persona();
    api.fillForm(p, { highlight: false });
    assert.equal(document.querySelector('input').value, p.mobileIntl);
  });

  it('formats a text date of birth from its placeholder', () => {
    const p = persona();
    const [y, m, d] = p.dob.split('-');
    const cases = [
      ['<input name="dob">', `${d}/${m}/${y}`],
      ['<input name="dob" placeholder="YYYY-MM-DD">', p.dob],
      ['<input name="dob" placeholder="mm/dd/yyyy">', `${m}/${d}/${y}`],
      ['<input name="dob" placeholder="DD-MM-YYYY">', `${d}-${m}-${y}`],
    ];
    for (const [html, expected] of cases) {
      const { api, document } = loadFiller(html);
      api.fillForm(p, { highlight: false });
      assert.equal(document.querySelector('input').value, expected, html);
    }
  });

  it('fills day / month / year selects', () => {
    const p = persona();
    const [y, m, d] = p.dob.split('-').map(Number);
    const days = Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join('');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      .map((name, i) => `<option value="${i + 1}">${name}</option>`).join('');
    const years = Array.from({ length: 80 }, (_, i) => `<option>${1950 + i}</option>`).join('');
    const { api, document } = loadFiller(`
      <select name="dob_day"><option value="">Day</option>${days}</select>
      <select name="dob_month"><option value="">Month</option>${months}</select>
      <select name="dob_year"><option value="">Year</option>${years}</select>`);
    api.fillForm(p, { highlight: false });
    assert.equal(document.querySelector('[name=dob_day]').value, String(d));
    assert.equal(document.querySelector('[name=dob_month]').value, String(m));
    assert.equal(document.querySelector('[name=dob_year]').value, String(y));
  });

  it('selects Pakistan in a country list and Male/Female in a gender select', () => {
    const { api, document } = loadFiller(`
      <select name="country"><option value="">Choose</option><option value="IN">India</option><option value="PK">Pakistan</option></select>
      <select name="gender"><option value="">Select</option><option value="1">Female</option><option value="2">Male</option></select>`);
    api.fillForm(persona({ gender: 'male' }), { highlight: false });
    assert.equal(document.querySelector('[name=country]').value, 'PK');
    assert.equal(document.querySelector('[name=gender]').value, '2', '"Male" must not match "Female"');
  });

  it('fills fields inside open shadow roots', () => {
    const { api, document } = loadFiller('<div id="host"></div>');
    const root = document.querySelector('#host').attachShadow({ mode: 'open' });
    root.innerHTML = '<input name="email">';
    const p = persona();
    api.fillForm(p, { highlight: false });
    assert.equal(root.querySelector('input').value, p.email);
  });

  it('highlights filled fields and restores the original outline', async () => {
    const { api, document } = loadFiller('<input name="email" style="outline: 1px dotted red">');
    api.fillForm(persona());
    const input = document.querySelector('input');
    assert.match(input.style.outline, /solid/);
    await new Promise((r) => setTimeout(r, 1700));
    assert.equal(input.style.outline, '1px dotted red');
  });
});

describe('insertValue (context menu)', () => {
  it('replaces the value of the focused field', () => {
    const { api, document } = loadFiller('<input id="x" value="old">');
    const input = document.querySelector('#x');
    input.focus();
    input.select();
    const p = persona();
    const r = api.insertValue('cnic', p);
    assert.deepEqual({ ok: r.ok, value: input.value }, { ok: true, value: p.cnic });
  });

  it('inserts at the caret when the field already has text', () => {
    const { api, document } = loadFiller('<textarea id="t">CNIC: </textarea>');
    const t = document.querySelector('#t');
    t.focus();
    t.setSelectionRange(6, 6);
    const p = persona();
    api.insertValue('cnic', p);
    assert.equal(t.value, `CNIC: ${p.cnic}`);
  });

  it('respects the field format for inserted values', () => {
    const { api, document } = loadFiller('<input id="m" maxlength="11">');
    document.querySelector('#m').focus();
    const p = persona();
    api.insertValue('phone', p);
    assert.equal(document.querySelector('#m').value, p.mobile.replace('-', ''));
  });

  it('works for each menu kind', () => {
    const p = persona();
    const expected = { cnic: p.cnic, phone: p.mobile, email: p.email, fullName: p.fullName, address: p.address, iban: p.iban };
    for (const [kind, value] of Object.entries(expected)) {
      const { api, document } = loadFiller('<input id="f">');
      document.querySelector('#f').focus();
      assert.equal(api.insertValue(kind, p).ok, true);
      assert.equal(document.querySelector('#f').value, value, kind);
    }
  });

  it('reports when nothing editable is focused', () => {
    const { api } = loadFiller('<p>No fields</p>');
    const r = api.insertValue('cnic', persona());
    assert.equal(r.ok, false);
    assert.match(r.reason, /text field/);
  });
});
