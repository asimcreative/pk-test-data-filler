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
   * Names of someone or something else. Only the generic "name" rule would match
   * them, and the applicant's full name is the wrong value.
   */
  const OTHER_NAME = /\b(middle ?name|m ?name|mother|spouse|wife|child|son|daughter|kin|nominee|reference|bank|branch|school|college|university|course|project|product|file|domain|host ?name|event|pet)\b/;

  /**
   * Other people. Their first and last names are not the applicant's either.
   * Narrower than OTHER_NAME so that "event[first_name]" is still filled.
   */
  const OTHER_PERSON = /\b(mother|spouse|wife|child|son|daughter|kin|nominee|reference)\b/;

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
        if (kind === 'fullName' && OTHER_NAME.test(haystack)) return null;
        if ((kind === 'firstName' || kind === 'lastName') && OTHER_PERSON.test(haystack)) return null;
        return kind;
      }
    }

    if (type === 'tel') return 'phone';
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Values for a field                                                  */
  /* ------------------------------------------------------------------ */

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad = (n) => String(n).padStart(2, '0');

  /** Text near the field that hints at the expected format. */
  function hintText(el, d) {
    return `${d.placeholder} ${d.label} ${d.title} ${el.getAttribute('aria-describedby') ? describedBy(el) : ''}`.toLowerCase();
  }

  function describedBy(el) {
    return el.getAttribute('aria-describedby').split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent ?? '')
      .join(' ');
  }

  function formatDob(persona, hint) {
    const [y, m, d] = persona.dob.split('-');
    const usOrder = /mm\s*[-/.]\s*dd\s*[-/.]\s*yyyy/.test(hint);
    const isoOrder = /yyyy\s*[-/.]\s*mm\s*[-/.]\s*dd/.test(hint);
    const sep = (hint.match(/(?:dd|mm|yyyy)\s*([-/.])/) || [])[1] || '/';
    if (isoOrder) return [`${y}${sep}${m}${sep}${d}`];
    if (usOrder) return [`${m}${sep}${d}${sep}${y}`];
    return [`${d}${sep}${m}${sep}${y}`, `${d}-${m}-${y}`, persona.dob];
  }

  /**
   * Ordered list of acceptable values for a text-like field. The first one
   * that fits the field's maxlength and pattern is used.
   */
  function candidatesFor(kind, persona, el, d, context = {}) {
    const hint = hintText(el, d);
    const digitsOnly = /without dash|no dash|digits only|only digits|numbers only|without hyphen|\b\d{11,13}\b|x{11,13}/.test(hint.replace(/\s+/g, ' '));
    switch (kind) {
      case 'firstName': return [persona.firstName];
      case 'lastName': return [persona.lastName];
      case 'fullName': return [persona.fullName];
      case 'fatherName': return [persona.fatherName];
      case 'username': return [persona.username];
      case 'email': return [persona.email];
      case 'password': return [persona.password];
      case 'company': return [persona.company];
      case 'city': return [persona.city];
      case 'province': return [persona.province];
      case 'postalCode': return [persona.postalCode];
      case 'country': return /nationality/.test(normalise(`${d.name} ${d.id} ${d.label}`)) ? ['Pakistani', 'Pakistan'] : ['Pakistan'];
      case 'gender': return [persona.gender === 'male' ? 'Male' : 'Female'];
      case 'address': return context.hasAddress2 ? [persona.addressLine1, persona.address] : [persona.address, persona.addressLine1];
      case 'address2': return [persona.addressLine2];
      case 'iban': return /\s/.test(d.placeholder) ? [persona.ibanDisplay, persona.iban] : [persona.iban, persona.ibanDisplay];
      case 'dob': return el.type === 'date' ? [persona.dob] : formatDob(persona, hint);
      case 'cnic': {
        const dashed = persona.cnic;
        const plain = dashed.replace(/-/g, '');
        return digitsOnly ? [plain, dashed] : [dashed, plain];
      }
      case 'phone': {
        const local = persona.mobile.replace('-', '');
        const forms = [persona.mobile, local, persona.mobileIntl, persona.mobileIntl.slice(1), local.slice(1)];
        if (/\+\s*92|^\s*92/.test(d.placeholder) || /\+92|country code/.test(hint)) {
          return [persona.mobileIntl, persona.mobileIntl.slice(1), persona.mobile, local];
        }
        if (/\b03\d{9}\b|x{11}/.test(hint) || digitsOnly) return [local, ...forms];
        return forms;
      }
      default: return [];
    }
  }

  /** Respects type, maxlength and pattern so the browser's own validation passes. */
  function fits(el, value) {
    if (typeof value !== 'string' || value === '') return false;
    // A number input turns "35202-1234567-1" or "+92300..." into an empty value.
    if (el.type === 'number' && !/^\d+$/.test(value)) return false;
    if (el.maxLength > 0 && value.length > el.maxLength) return false;
    const pattern = el.getAttribute('pattern');
    if (pattern) {
      let re;
      try { re = new RegExp(`^(?:${pattern})$`, 'v'); } catch {
        try { re = new RegExp(`^(?:${pattern})$`, 'u'); } catch { re = null; }
      }
      if (re && !re.test(value)) return false;
    }
    return true;
  }

  function chooseValue(el, candidates) {
    return candidates.find((value) => fits(el, value)) ?? null;
  }

  /* ------------------------------------------------------------------ */
  /* <select> and radio matching                                         */
  /* ------------------------------------------------------------------ */

  function optionCandidates(kind, persona, el, d) {
    const hay = normalise(`${d.name} ${d.id} ${d.label} ${d.placeholder}`);
    if (kind === 'dob') {
      const [y, m, day] = persona.dob.split('-').map(Number);
      if (/\b(day|dd)\b/.test(hay)) return [String(day), pad(day)];
      if (/\b(month|mm)\b/.test(hay)) return [MONTHS[m - 1], MONTHS[m - 1].slice(0, 3), String(m), pad(m)];
      if (/\b(year|yyyy|yy)\b/.test(hay)) return [String(y)];
      return [persona.dob];
    }
    if (kind === 'province') return [persona.province, ...(persona.provinceAliases || [])];
    if (kind === 'country') return ['Pakistan', 'Pakistani', 'PK', 'PAK', '+92', '92'];
    if (kind === 'gender') {
      return persona.gender === 'male' ? ['Male', 'M', 'Man', 'Mr'] : ['Female', 'F', 'Woman', 'Ms', 'Mrs'];
    }
    return candidatesFor(kind, persona, el, d);
  }

  function scoreText(text, candidate, rank) {
    const t = normalise(text);
    const c = normalise(candidate);
    if (!t || !c) return 0;
    if (t === c) return 1000 - rank;
    if (c.length > 2 && t.startsWith(c)) return 500 - rank;
    if (c.length > 2 && ` ${t} `.includes(` ${c} `)) return 250 - rank;
    return 0;
  }

  /**
   * Picks the best matching <option> for a list of candidate values.
   * @returns {HTMLOptionElement | null}
   */
  function matchOption(select, candidates) {
    const options = [...select.options].filter((o) => !o.disabled && o.value !== ''
      && !/^\s*(select|choose|please|--|-)/i.test(o.textContent));
    let best = null;
    let bestScore = 0;
    candidates.forEach((candidate, rank) => {
      for (const option of options) {
        const score = Math.max(scoreText(option.textContent, candidate, rank), scoreText(option.value, candidate, rank) - 1);
        if (score > bestScore) {
          best = option;
          bestScore = score;
        }
      }
    });
    return best;
  }

  function radioLabel(radio) {
    return `${radio.value} ${labelText(radio)} ${radio.getAttribute('aria-label') || ''}`;
  }

  /* ------------------------------------------------------------------ */
  /* Writing values the way frameworks expect                            */
  /* ------------------------------------------------------------------ */

  function nativeSetter(el) {
    const view = el.ownerDocument.defaultView;
    const proto = el instanceof view.HTMLTextAreaElement ? view.HTMLTextAreaElement.prototype
      : el instanceof view.HTMLSelectElement ? view.HTMLSelectElement.prototype
        : view.HTMLInputElement.prototype;
    return Object.getOwnPropertyDescriptor(proto, 'value').set;
  }

  function fire(el, type) {
    el.dispatchEvent(new el.ownerDocument.defaultView.Event(type, { bubbles: true }));
  }

  /**
   * Sets a value through the native setter (so React's value tracker sees a
   * change) and dispatches input + change, plus focus/blur for validators.
   */
  function setValue(el, value) {
    el.focus?.({ preventScroll: true });
    nativeSetter(el).call(el, value);
    fire(el, 'input');
    fire(el, 'change');
    el.blur?.();
  }

  function highlight(el) {
    const { outline, outlineOffset, transition } = el.style;
    el.style.transition = 'outline-color 0.4s';
    el.style.outline = '2px solid #00dca0';
    el.style.outlineOffset = '1px';
    setTimeout(() => {
      el.style.outline = outline;
      el.style.outlineOffset = outlineOffset;
      el.style.transition = transition;
    }, 1600);
  }

  function hasValue(el) {
    if (el.type === 'radio') {
      const group = el.form ? el.form.elements.namedItem(el.name) : null;
      return group && 'value' in group ? group.value !== '' : el.checked;
    }
    if (el.tagName === 'SELECT') return el.selectedIndex > 0 && el.value !== '';
    return el.value.trim() !== '';
  }

  /* ------------------------------------------------------------------ */
  /* Finding fields                                                      */
  /* ------------------------------------------------------------------ */

  /** All form controls under root, including inside open shadow roots. */
  function collectFields(root) {
    const found = [...root.querySelectorAll('input, select, textarea')];
    for (const host of root.querySelectorAll('*')) {
      if (host.shadowRoot) found.push(...collectFields(host.shadowRoot));
    }
    return found;
  }

  function isVisible(el) {
    if (typeof el.checkVisibility === 'function') {
      return el.checkVisibility({ visibilityProperty: true });
    }
    return true;
  }

  function deepActiveElement(doc) {
    let active = doc.activeElement;
    while (active && active.shadowRoot && active.shadowRoot.activeElement) active = active.shadowRoot.activeElement;
    return active;
  }

  /* ------------------------------------------------------------------ */
  /* Public actions                                                      */
  /* ------------------------------------------------------------------ */

  /**
   * Fills every recognised field. Never submits.
   * @param {object} persona - from generators.generatePersona()
   * @param {{ onlyEmpty?: boolean, highlight?: boolean, scope?: 'document' | 'focused-form', includeHidden?: boolean }} [options]
   * @returns {{ filled: number, found: number, kinds: string[] }}
   */
  function fillForm(persona, options = {}) {
    const opts = { onlyEmpty: false, highlight: true, scope: 'document', includeHidden: false, ...options };
    const doc = document;
    const previouslyFocused = deepActiveElement(doc);

    let root = doc;
    if (opts.scope === 'focused-form' && previouslyFocused && previouslyFocused !== doc.body) {
      root = previouslyFocused.form || previouslyFocused.closest('form') || doc;
    }

    const fields = collectFields(root)
      .filter((el) => !el.disabled && !el.readOnly && (opts.includeHidden || isVisible(el)))
      .map((el) => {
        const d = describe(el);
        return { el, d, kind: classify(d) };
      })
      .filter((f) => f.kind);

    const context = { hasAddress2: fields.some((f) => f.kind === 'address2') };
    const doneRadioGroups = new Set();
    const kinds = [];

    for (const { el, d, kind } of fields) {
      if (opts.onlyEmpty && hasValue(el)) continue;

      if (el.type === 'radio') {
        const groupKey = `${el.form ? 'f' : 'd'}:${el.name}`;
        if (doneRadioGroups.has(groupKey)) continue;
        doneRadioGroups.add(groupKey);
        const scope = el.form || root;
        const group = [...scope.querySelectorAll('input[type="radio"]')].filter((r) => r.name === el.name && !r.disabled);
        const wanted = optionCandidates(kind, persona, el, d);
        let best = null;
        let bestScore = 0;
        wanted.forEach((candidate, rank) => {
          for (const radio of group) {
            const words = radioLabel(radio);
            const score = Math.max(scoreText(radio.value, candidate, rank), scoreText(labelText(radio), candidate, rank), scoreText(words, candidate, rank) - 2);
            if (score > bestScore) { best = radio; bestScore = score; }
          }
        });
        if (best) {
          if (!best.checked) best.click();
          if (opts.highlight) highlight(best);
          kinds.push(kind);
        }
        continue;
      }

      if (el.tagName === 'SELECT') {
        const option = matchOption(el, optionCandidates(kind, persona, el, d));
        if (!option) continue;
        el.focus?.({ preventScroll: true });
        nativeSetter(el).call(el, option.value);
        fire(el, 'input');
        fire(el, 'change');
        el.blur?.();
      } else {
        const value = chooseValue(el, candidatesFor(kind, persona, el, d, context));
        if (value == null) continue;
        setValue(el, value);
      }
      if (opts.highlight) highlight(el);
      kinds.push(kind);
    }

    if (previouslyFocused && previouslyFocused !== doc.body && previouslyFocused.focus) {
      previouslyFocused.focus({ preventScroll: true });
    }
    return { filled: kinds.length, found: fields.length, kinds };
  }

  /**
   * Inserts one value into the focused field (context menu "Insert test value").
   * Replaces a selection, or inserts at the caret if the field already has text.
   * @param {string} kind - e.g. 'cnic', 'phone', 'email', 'fullName', 'address', 'iban'
   * @param {object} persona
   * @returns {{ ok: boolean, kind?: string, value?: string, reason?: string }}
   */
  function insertValue(kind, persona) {
    const el = deepActiveElement(document);
    if (!el || el === document.body || el === document.documentElement) {
      return { ok: false, reason: 'Click into a text field first.' };
    }

    if (el.isContentEditable) {
      const value = candidatesFor(kind, persona, el, describe(el))[0];
      document.execCommand('insertText', false, value);
      return { ok: true, kind, value };
    }

    if (!el.matches('input, textarea, select') || el.disabled || el.readOnly) {
      return { ok: false, reason: 'The focused element is not an editable field.' };
    }

    const d = describe(el);
    if (el.tagName === 'SELECT') {
      const option = matchOption(el, optionCandidates(kind, persona, el, d));
      if (!option) return { ok: false, reason: 'No matching option in this list.' };
      nativeSetter(el).call(el, option.value);
      fire(el, 'input');
      fire(el, 'change');
      return { ok: true, kind, value: option.value };
    }

    const candidates = candidatesFor(kind, persona, el, d);
    const value = chooseValue(el, candidates) ?? candidates[0];
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const replaceAll = !el.value || start == null || (start === 0 && end === el.value.length);

    if (!replaceAll) {
      try {
        el.setRangeText(value, start, end, 'end');
        fire(el, 'input');
        fire(el, 'change');
        return { ok: true, kind, value };
      } catch {
        // email/number inputs do not support selection APIs; replace instead.
      }
    }
    nativeSetter(el).call(el, value);
    fire(el, 'input');
    fire(el, 'change');
    return { ok: true, kind, value };
  }

  globalThis.__pkTestDataFiller = {
    version: 1,
    KINDS,
    normalise,
    describe,
    classify,
    candidatesFor,
    matchOption,
    fits,
    fillForm,
    insertValue,
  };
})();
