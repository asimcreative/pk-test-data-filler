# PK Test Data Filler

PK Test Data Filler is a free, open-source Chrome extension for developers and QA engineers that fills web forms with realistic, fake Pakistani test data (names, CNIC, mobile numbers, addresses, IBAN) in one click. Built by [Muhammad Asim Saleem](https://www.asimsaleem.dev). No more typing `Test Test`, `12345-1234567-1` and `0300-0000000` into every signup, checkout and KYC form.

**Install:** `git clone https://github.com/asimcreative/pk-test-data-filler.git`, then load the `extension` folder unpacked ([steps below](#install)). It is not on the Chrome Web Store yet.

[![CI](https://github.com/asimcreative/pk-test-data-filler/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/pk-test-data-filler/actions/workflows/ci.yml)

| Popup, light theme | Popup, dark theme |
| --- | --- |
| ![PK Test Data Filler popup in light theme showing a generated persona with CNIC, mobile, address and IBAN, and the Fill this form button](docs/popup-light.png) | ![PK Test Data Filler popup in dark theme](docs/popup-dark.png) |

Works in Google Chrome, Microsoft Edge, Brave and other Chromium browsers (Manifest V3).

> **The data is fake and for testing only.** CNICs and IBANs are randomly generated, format-valid values. They may coincidentally match a real person's CNIC or a real bank account, so never use them outside test environments, never submit them to production systems, and never use them to impersonate anyone.

## Features

- **One-click "Fill this form"** from the popup, or right-click any field and choose *Fill this form with test data* (fills the form that field belongs to).
- **Insert a single value** into the focused field: right-click, then *Insert test value → CNIC / Mobile number / Email / Name / Address / IBAN*.
- **Realistic, internally consistent personas**
  - Common Pakistani first and family names, male and female.
  - **CNIC** in `XXXXX-XXXXXXX-X` format. The first digit is the region code of the persona's province (1-7) and the last digit matches the gender (odd for male, even for female).
  - **Mobile** in `03XX-XXXXXXX` format with real network prefixes (Jazz, Zong, Ufone, Telenor; 300-349 range), plus the `+92` form.
  - **Email** derived from the name, only on the reserved test domains `example.com` and `example.pk`.
  - **Address**: house/street/block in a familiar neighbourhood of a well-known city, with the correct province and a 5-digit postal code used in that city.
  - **Company** names, **date of birth** for ages 18-65, **father's name**, **username** and a **strong test password**.
  - **IBAN** in Pakistani format with the obviously fake bank code `TEST` and correct mod-97 check digits, e.g. `PK50 TEST 4675 5214 1790 7561`. It passes `^PK\d{2}[A-Z]{4}\d{16}$` and the ISO 13616 checksum.
- **Reproducible**: every persona has a seed. Type the seed back into the popup to get the same persona again (same seed + gender + day), handy in bug reports.
- **Smart field detection** using `autocomplete`, `name`, `id`, `placeholder`, `<label>`, `aria-label` and `aria-labelledby`, including camelCase and snake_case names (`txtFirstName`, `user[email]`, `cnic_no`).
- **Format-aware**: respects `maxlength` and `pattern`, so a CNIC field limited to 13 characters gets `3520212345671`, a phone field with a `+92` placeholder gets `+923001234567`, and a text date field with `MM/DD/YYYY` gets that format.
- **Selects and radios**: picks the matching city, province (understands `KPK`, `ICT`, `Sindh`/`Sind`...), country, gender and day/month/year options.
- **Framework friendly**: values are set through the native setter and `input` and `change` events are dispatched, so React, Vue, Angular and Svelte forms register them.
- **Safe by design**: never submits a form; skips hidden, disabled and readonly fields, captchas, OTP, coupon and payment card fields.
- Works inside open shadow DOM. Optional *only fill empty fields* and a short highlight on every filled field.
- Copy any single value or the whole persona as JSON from the popup.
- Light and dark theme, fully keyboard accessible, `Alt+Shift+F` opens the popup.

## Screenshots

The images at the top are the real popup, rendered from `extension/popup/popup.html` with the unpacked extension loaded in Chromium. Other parts of the UI:

- **Right-click menu** on any text field: *Fill this form with test data* and *Insert test value* with a submenu.
- **After filling:** each filled field briefly gets an emerald outline, and the popup reports how many fields were filled (from the right-click menu, the toolbar icon shows a green badge with the count instead).
- **Options page:** cards for *About the data* (the fake-data warning), *Persona* (default gender, email domain, password length), *Filling* (only empty fields, highlight, new persona for every right-click fill) and *Keyboard shortcut*.

`npm run smoke` saves screenshots (popup in both themes, options page and a filled test form) to `dist/smoke/`.

## Install

The extension is not on the Chrome Web Store yet. Install it from source:

### Chrome / Brave

1. Clone or download this repository: `git clone https://github.com/asimcreative/pk-test-data-filler.git`
2. Open `chrome://extensions` (Brave: `brave://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `extension` folder.
5. Pin *PK Test Data Filler* from the puzzle-piece menu.

### Microsoft Edge

1. Clone or download the repository.
2. Open `edge://extensions`.
3. Turn on **Developer mode** (left sidebar).
4. Click **Load unpacked** and select the `extension` folder.

## Usage

1. Open the form you want to test.
2. Click the toolbar icon (or `Alt+Shift+F`), check the persona, and click **Fill this form**. Change the gender or click **Regenerate** for someone new.
3. Or right-click a field: **Fill this form with test data** fills just that form, **Insert test value** fills only the field you clicked.
4. Review the values and submit the form yourself.

The popup and the right-click menu share the same persona until you regenerate it (or turn on *New persona for every right-click fill*).

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `activeTab` | Gives temporary access to the current tab **only after you click** the toolbar button or a menu item, so the extension can fill that page. No access to any other tab or page. |
| `scripting` | Injects the form-filling script into that tab on demand (`chrome.scripting.executeScript`). Nothing runs on pages until you ask. |
| `contextMenus` | Adds *Fill this form* and *Insert test value* to the right-click menu of editable fields. |
| `storage` | Saves your settings (`storage.sync`) and keeps the current persona for this browser session (`storage.session`). |

No host permissions, no content scripts that run automatically, no access to your browsing history.

## Privacy

- Everything is generated locally from a pseudo-random seed.
- No analytics, telemetry, ads or remote code; the extension makes **no network requests**.
- It reads a page's form fields only at the moment you ask it to fill them and never sends anything anywhere.

Full details in [PRIVACY.md](PRIVACY.md).

## FAQ

### Is the generated CNIC, mobile number or IBAN real?

No. Every value is generated locally and is fake, but format-valid: CNICs follow `XXXXX-XXXXXXX-X` with a matching province and gender digit, mobiles use real network prefixes, and IBANs use the bank code `TEST` with correct mod-97 check digits. A generated value may still match a real one by chance, so use it only in test environments.

### What data does the extension read, and does it send anything?

It reads a page's form fields only when you click the toolbar button or a menu item, so it can fill them. It never submits a form, makes no network requests, has no analytics and stores only your settings and the current persona in `chrome.storage`.

### How do I install it from GitHub?

It is not on the Chrome Web Store yet. Clone or download this repository, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the `extension` folder. Full steps are in [Install](#install).

### Is there a keyboard shortcut?

`Alt+Shift+F` opens the popup. You can change it at `chrome://extensions/shortcuts`; the options page links there.

### Which browsers are supported?

Google Chrome, Microsoft Edge, Brave and other Chromium browsers, version 111 or newer (Manifest V3). Firefox and Safari are not supported.

### Does it work with React, Vue or Angular forms?

Yes. Values are set through the native input setter and `input` and `change` events are dispatched, so framework-controlled forms register them.

## Development

Requirements: Node.js 22 or newer.

```bash
npm install        # dev tools only: jsdom (tests), sharp (icons), playwright-core (smoke test)
npm test           # unit tests (node:test + jsdom)
npm run smoke      # load the extension in headless Chromium and fill a real page
npm run icons      # re-render extension/icons/*.png from assets/icon.svg
npm run zip        # package extension/ into dist/pk-test-data-filler-<version>.zip
```

### Project layout

```
extension/              Load-unpacked folder (what ships)
  manifest.json
  background.js         Service worker: context menus and badge feedback
  content/filler.js     Injected on demand: field detection, filling, insertion
  lib/                  ES modules, unit tested
    prng.js             Seedable PRNG (mulberry32 + string hashing)
    data.js             Names, cities, provinces, network prefixes, companies
    generators.js       Persona and individual value generators
    validators.js       CNIC, mobile and IBAN (mod-97) validation
    settings.js         chrome.storage wrapper
    inject.js           executeScript helper and friendly errors
  popup/  options/  ui/  icons/
assets/icon.svg         Icon source
scripts/                Icon rendering, zip packaging and smoke test
tests/                  Unit tests and HTML fixtures
```

`content/filler.js` is a classic script (injected files cannot use `import`), exposing one global. The tests load the very same file into jsdom.

### Tests

- `generators.test.js` generates 1,000 personas and checks every CNIC against `^[1-9]\d{4}-\d{7}-\d$` (first digit 1-7, region matching the province, last digit matching the gender), every mobile against `03XX-XXXXXXX` with prefix 300-349, every IBAN against `^PK\d{2}[A-Z]{4}\d{16}$` with mod-97 == 1, emails, postal codes, city/province consistency and the 18-65 age range.
- `validators.test.js` checks the validators against published example IBANs.
- `detect.test.js` covers the field-detection heuristics with attribute objects and an HTML fixture (labels, `aria-labelledby`, autocomplete sections, fields that must be skipped).
- `fill.test.js` fills fixtures in jsdom: values, events, React-style value tracking, select and radio matching, `maxlength`/`pattern` formats, shadow DOM, *only empty*, focus scope, and that nothing is submitted.
- `scripts/smoke.mjs` loads the real extension in Chromium to test the popup and options page, then a temporary copy with a host permission for the test site (automation cannot perform the click that grants `activeTab`) to run the real content script on a live page. Branded Google Chrome ignores `--load-extension`, so the script uses a Playwright Chromium build or the binary in `CHROME_PATH`.

## Known limitations

- Forms inside cross-origin iframes may not be reachable from the popup button, because `activeTab` covers the top page. Right-click inside the frame instead.
- Browsers block extensions on their own pages (settings, extension stores, the PDF viewer); the popup tells you when that happens.
- Rich-text editors that are not `contenteditable` or native inputs are not filled.

## Roadmap

- Custom field rules per site (e.g. "field `applicant_ref` is a CNIC").
- NTN, passport and vehicle registration number generators.
- Urdu names in Urdu script for RTL testing.
- Fill multiple rows (repeating sections) with different personas.
- Export a batch of personas as CSV/JSON for seeding test databases.
- Chrome Web Store and Edge Add-ons listings.

## License

[MIT](LICENSE) © 2026 Muhammad Asim Saleem

---

Developed by [Asim Saleem](https://www.asimsaleem.dev)
