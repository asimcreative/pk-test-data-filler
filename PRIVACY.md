# Privacy Policy

**PK Test Data Filler** - last updated 16 December 2026

PK Test Data Filler is a browser extension by Muhammad Asim Saleem that fills
web forms with fake test data. It does not collect any information about you.

## What the extension stores

| Data | Where | Why |
| --- | --- | --- |
| Settings (default gender, email domain, password length, fill options) | `chrome.storage.sync` | So your preferences follow your browser profile. |
| The current fake persona | `chrome.storage.session` (memory, cleared when the browser closes) | So the popup and the right-click menu use the same persona. |

`chrome.storage.sync` is synchronised by your browser vendor as part of your
own browser profile, under their privacy policy. The extension author has no
access to it.

## What the extension does with web pages

- It touches a page **only when you ask it to**: clicking *Fill this form* in the
  popup, or choosing one of its right-click menu items. The browser's
  `activeTab` permission grants access to that one tab at that moment only.
- It reads the attributes and labels of form fields to decide what to fill, and
  writes fake values into them. It does not read or store what is already on
  the page, and it never submits forms.
- Nothing from the page is saved or sent anywhere.

## What the extension does not do

- No collection, transmission, sale or sharing of personal data.
- No analytics, telemetry, crash reporting or advertising.
- No network requests and no remote code.

## About the generated data

All names, CNICs, phone numbers, addresses, IBANs and other values are
generated locally from a pseudo-random seed. They are fake and intended for
test environments only. Because CNICs and IBANs are random but format-valid,
a generated value can coincidentally match a real one; do not use generated
values in production systems or to represent real people.

## Removing your data

Uninstalling the extension deletes all of its stored data. Session data is
cleared automatically when the browser closes.

## Contact

Questions or concerns: open an issue at
https://github.com/asimcreative/pk-test-data-filler/issues
