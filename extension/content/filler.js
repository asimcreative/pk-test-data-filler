/**
 * Content script injected on demand (chrome.scripting.executeScript) into the
 * active tab when the user clicks "Fill this form" or a context menu item.
 *
 * It is a classic script, not a module, because injected files cannot use
 * static imports. Everything is exposed on one global so the service worker
 * can call it with executeScript({ func }) and the unit tests can load it in jsdom.
 *
 * It never submits forms.
 */
(() => {
  if (globalThis.__pkTestDataFiller) return;

  /* ------------------------------------------------------------------ */
  /* Field detection                                                     */
  /* ------------------------------------------------------------------ */

  /** Field kinds this script knows how to fill. */
  const KINDS = [
    'firstName', 'lastName', 'fullName', 'fatherName', 'username', 'email', 'phone', 'cnic',
    'address', 'address2', 'city', 'province', 'postalCode', 'country', 'company', 'iban',
    'dob', 'gender', 'password',
  ];

  /** HTML autocomplete tokens (strongest signal). */
  const AUTOCOMPLETE = {
    'given-name': 'firstName',
    'family-name': 'lastName',
    name: 'fullName',
    username: 'username',
    nickname: 'username',
    email: 'email',
    tel: 'phone',
    'tel-national': 'phone',
    'tel-local': 'phone',
    mobile: 'phone',
    'street-address': 'address',
    'address-line1': 'address',
    'address-line2': 'address2',
    'address-level2': 'city',
    'address-level1': 'province',
    'postal-code': 'postalCode',
    country: 'country',
    'country-name': 'country',
    organization: 'company',
    bday: 'dob',
    sex: 'gender',
    'new-password': 'password',
    'current-password': 'password',
  };

  /** Fields that must never be filled. */
  const SKIP = /\b(captcha|otp|one time|verification code|coupon|promo|voucher|search|query|q|cvv|cvc|credit card|debit card|card ?holder|expiry|amount|quantity|qty)\b/;

  /**
   * Keyword rules on the normalised name/id/label/placeholder text. Order
   * matters: more specific rules come first ("email address" is an email,
   * "father name" is not the applicant's name).
   */
  const RULES = [
    ['cnic', /\b(cnic|nic|nicop|national id|national identity|identity card|id card|id card no|shanakhti|b form|bform|computeri[sz]ed national)\b/],
    ['iban', /\b(iban|bank account|account number|account no|acc no|acct no)\b/],
    ['email', /\b(e ?mail|email address)\b/],
    ['password', /\b(pass ?word|passwd|pwd|pass code|passcode)\b/],
    ['username', /\b(user ?name|login ?id|login name|user ?id|screen name|handle)\b/],
    ['dob', /\b(dob|date of birth|birth ?date|birth ?day|bday|d o b|born)\b/],
    ['fatherName', /\b(father|guardian|husband|s o|d o|w o)\b/],
    ['firstName', /\b(first ?name|given ?name|f ?name|forename|first)\b/],
    ['lastName', /\b(last ?name|surname|family ?name|l ?name|second name|last)\b/],
    ['company', /\b(company|organi[sz]ation|business ?name|employer|firm|org|institution)\b/],
    ['gender', /\b(gender|sex)\b/],
    ['postalCode', /\b(zip|zip ?code|postal|postal ?code|post ?code|postcode|pin ?code)\b/],
    ['address2', /\b(address ?line ?2|address 2|addr ?2|address2|apartment|apt|suite|area|locality|sector)\b/],
    ['province', /\b(province|state|region|territory)\b/],
    ['city', /\b(city|town|district|tehsil)\b/],
    ['country', /\b(country|nationality)\b/],
    ['address', /\b(address|street|addr|residence|residential|house|address ?line ?1|address1)\b/],
    ['phone', /\b(phone|mobile|cell|cellphone|telephone|tel|whats ?app|msisdn|contact (no|num|number)|mobile no|phone no)\b/],
    ['fullName', /\b(full ?name|your name|applicant name|customer name|contact name|name)\b/],
  ];

  /**
   * Lower-cases, splits camelCase and replaces separators with spaces:
   * "txtFirstName" -> "txt first name", "user[e-mail]" -> "user e mail".
   * @param {string | null | undefined} text
   */
  function normalise(text) {
    return String(text ?? '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .toLowerCase()
      .replace(/['’]/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  /**
   * Visible label text for a control: <label for>, wrapping <label>,
   * aria-labelledby, then a short text node right before the control.
   * @param {Element} el
   */
  function labelText(el) {
    const parts = [];
    if (el.labels && el.labels.length) {
      for (const label of el.labels) parts.push(label.textContent);
    }
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      for (const id of labelledBy.split(/\s+/)) {
        const ref = el.ownerDocument.getElementById(id);
        if (ref) parts.push(ref.textContent);
      }
    }
    if (!parts.length) {
      const prev = el.previousElementSibling;
      if (prev && !prev.matches('input, select, textarea, button') && prev.textContent.length < 60) {
        parts.push(prev.textContent);
      }
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  /**
   * Plain description of a form control; also the shape the tests use.
   * @param {Element} el
   */
  function describe(el) {
    return {
      tag: el.tagName.toLowerCase(),
      type: (el.getAttribute('type') || '').toLowerCase(),
      name: el.getAttribute('name') || '',
      id: el.id || '',
      placeholder: el.getAttribute('placeholder') || '',
      autocomplete: el.getAttribute('autocomplete') || '',
      ariaLabel: el.getAttribute('aria-label') || '',
      title: el.getAttribute('title') || '',
      label: labelText(el),
    };
  }

  /**
   * Decides what a field is for. Accepts the output of describe() or any
   * object with the same keys.
   * @param {Partial<ReturnType<typeof describe>>} d
   * @returns {string | null} a kind from KINDS, or null to leave it alone
   */
  function classify(d) {
    const tag = (d.tag || 'input').toLowerCase();
    const type = (d.type || (tag === 'input' ? 'text' : '')).toLowerCase();
    if (tag === 'input' && ['hidden', 'submit', 'button', 'reset', 'image', 'file', 'checkbox', 'range', 'color', 'search'].includes(type)) {
      return null;
    }

    const haystack = normalise([d.name, d.id, d.placeholder, d.ariaLabel, d.title, d.label].filter(Boolean).join(' '));
    if (SKIP.test(haystack) || /one-time-code|cc-/.test(d.autocomplete || '')) return null;

    // 1. autocomplete attribute, ignoring section-*, shipping, billing, home, work...
    const tokens = (d.autocomplete || '').toLowerCase().split(/\s+/).filter(Boolean);
    for (let i = tokens.length - 1; i >= 0; i--) {
      if (AUTOCOMPLETE[tokens[i]]) {
        const kind = AUTOCOMPLETE[tokens[i]];
        // A national-ID field mislabelled autocomplete="tel" stays a CNIC.
        if (kind === 'phone' && RULES[0][1].test(haystack)) return 'cnic';
        return kind;
      }
    }

    // 2. Input types that are unambiguous.
    if (type === 'email') return 'email';
    if (type === 'password') return 'password';
    if (type === 'radio') return /\b(gender|sex|male|female)\b/.test(haystack) ? 'gender' : null;

    // 3. Keyword rules.
    for (const [kind, pattern] of RULES) {
      if (pattern.test(haystack)) {
        if (type === 'date' && kind !== 'dob') continue;
        return kind;
      }
    }

    if (type === 'tel') return 'phone';
    return null;
  }

  globalThis.__pkTestDataFiller = {
    version: 1,
    KINDS,
    normalise,
    describe,
    classify,
  };
})();
