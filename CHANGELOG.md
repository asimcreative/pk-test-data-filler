# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-16

### Added

- Persona generator with a seedable PRNG: Pakistani names, father's name,
  CNIC (province region digit, gender-consistent last digit), mobile with real
  network prefixes, email on example.com / example.pk, address with matching
  city, province and postal code, company, date of birth (18-65), username,
  strong password and IBAN with the fake bank code `TEST` and valid mod-97
  check digits.
- *Fill this form* from the popup and from the right-click menu on editable fields.
- *Insert test value* submenu: CNIC, mobile number, email, name, address, IBAN.
- Field detection from `autocomplete`, `name`, `id`, `placeholder`, labels and
  ARIA attributes; `maxlength`/`pattern`-aware formatting; select and radio
  matching including province abbreviations; open shadow DOM support.
- Framework-friendly value setting with `input` and `change` events. Forms are
  never submitted.
- Popup with persona preview, copy buttons, copy-as-JSON, gender switch,
  regenerate and reproducible seeds.
- Options page: default gender, email domain, password length, only fill empty
  fields, highlight filled fields, new persona for every right-click fill.
- `Alt+Shift+F` keyboard shortcut, light and dark theme.
- Unit tests (node:test + jsdom), headless Chromium smoke test and a zip
  packaging script.
