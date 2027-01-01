# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## Unreleased

### Fixed

- First and last name fields of another person, such as "Mother's first name", "spouse_last_name" or "nomineeFirstName", were filled with the applicant's name. Like the full name fields fixed in 1.0.1, they are now left alone.

## [1.0.1] - 2026-12-21

### Fixed

- Fields such as "Middle name", "Mother's name", "Next of kin name" and "Bank name" were filled with the applicant's full name. The tool has no value for them, so they are now left alone.
- CNIC and mobile fields built as `<input type="number">` stayed empty but were counted as filled, because a number input rejects dashes and `+`. They now get plain digits, and a number field that fits no value is left alone.
- Date of birth: on 29 February the generator could produce a 17-year-old (born 1 March, 18 years earlier), below the promised minimum age of 18. Dates that fall on 29 February in a common year now move back to 28 February instead of forward to 1 March.

## [1.0.0] - 2026-12-16

### Added

- Persona generator with a seedable PRNG: Pakistani names, father's name, CNIC (province region digit, gender-consistent last digit), mobile with real network prefixes, email on example.com / example.pk, address with matching city, province and postal code, company, date of birth (18-65), username, strong password and IBAN with the fake bank code `TEST` and valid mod-97 check digits.
- *Fill this form* from the popup and from the right-click menu on editable fields.
- *Insert test value* submenu: CNIC, mobile number, email, name, address, IBAN.
- Field detection from `autocomplete`, `name`, `id`, `placeholder`, labels and ARIA attributes; `maxlength`/`pattern`-aware formatting; select and radio matching including province abbreviations; open shadow DOM support.
- Framework-friendly value setting with `input` and `change` events. Forms are never submitted.
- Popup with persona preview, copy buttons, copy-as-JSON, gender switch, regenerate and reproducible seeds.
- Options page: default gender, email domain, password length, only fill empty fields, highlight filled fields, new persona for every right-click fill.
- `Alt+Shift+F` keyboard shortcut, light and dark theme.
- Unit tests (node:test + jsdom), headless Chromium smoke test and a zip packaging script.
