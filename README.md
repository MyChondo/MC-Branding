# Branding

![Branding features: tab icon, login page, winter snow and holiday logos](docs/images/branding-cover.png)

**Your own look for EspoCRM: browser tab icon, login page, winter snow and holiday logos.**

English · [Українська](README.uk.md)

EspoCRM **≥ 10.1.10** · PHP **≥ 8.3** · AGPL-3.0

## What it does

All settings are on one page: **Administration → Branding**.

- **Browser tab icon.** Upload a PNG or SVG. It replaces the EspoCRM favicon.
- **Links on the login page.** Add items under the login form. An item with an address is a link, an item without an address is plain text. Only `https://` and `mailto:` addresses are accepted.
- **Login page background.** Upload a picture. Without a picture, the theme background is shown.
- **Snow in winter.** It snows from 1 December to the end of February, on the login page and in the CRM. One checkbox turns it off. The snow never takes clicks or the keyboard: in the CRM it falls behind the content. On the login page, snow lies on the form, and you can roll a snowball from it.
- **Holiday logos.** Each holiday has a name, a start, an end and a logo. The logo replaces the system logo on the login page and in the CRM from the first to the last day, every year. The list starts with one holiday that you can change: *Winter holidays*, 20 December – 10 January. Without a picture, the logo does not change.
- **Clean uninstall.** The settings and the uploaded pictures are removed with the extension. The system logo is never changed.

The interface is in English, Ukrainian and Polish.

## Installation

1. Download `mc-branding-X.Y.Z.zip` from the [latest release](../../releases/latest). Do not use the automatic "Source code (zip)" file: it cannot be installed.
2. In EspoCRM, open **Administration → Extensions**, upload the ZIP and click **Install**.
3. Reload the page and open **Administration → Branding**.

To update, upload the new ZIP the same way. The settings and the pictures stay. EspoCRM shows a notification in **Administration** when a new version is out.

## Good to know

- The dates follow the time zone of the system (**Administration → Settings**).
- If the dates of two holidays overlap, the upper one with a picture is used.
- After a new icon is saved, reload the page. A browser can show the old icon for a while.
- Snow is not shown to people who turned off animation on their device. On a slow device it stops by itself.
- Portals have no snow, holiday logo, links or background. Only the browser tab icon is shared: EspoCRM has one icon for the CRM and the portals.
- The icon of an installed web app (PWA) comes from the PWA extension, not from Branding.

## Security

- Only administrators can read and change the settings. The server checks every address, date and picture.
- The login page is public, so what it shows is public too: the links, the background, the current holiday logo and "is it snowing". The list of holidays is not public.
- Without login, the server gives only the pictures that are set in Branding now. No other file can be opened this way.
- No external fonts, scripts or requests in the browser.
- The version check is made by the EspoCRM server (core code): one request a day to mychondo.github.io. To turn it off, clear the option in **Administration → Notifications** (for all extensions).

## For developers

Built on the official [EspoCRM extension template](https://github.com/espocrm/ext-template). Only official extension points are used, no core files are changed.

```bash
npm ci --ignore-scripts
node build --all        # full development site
node build --extension  # installable ZIP in build/
npm run sa              # static analysis (phpstan)
npm run unit-tests      # unit tests (phpunit)
npm run i18n-check      # language files
```

If `npm ci` stops with a "git packages disabled" error, run `npm ci --ignore-scripts --allow-git=all`.

CI installs a clean EspoCRM with MySQL, installs the extension, tests the API and the pages in a browser (screenshots are a build artifact), upgrades it, uninstalls it and checks that nothing is left.

**Releases.** Raise the version in `extension.json` and `package.json` and merge it into `main`. The workflow creates the release with the ZIP. See [CHANGELOG.md](CHANGELOG.md).

## Translations

English (`en_US`) is the source; Ukrainian (`uk_UA`) and Polish (`pl_PL`) are complete. To add a language:

1. Copy `src/files/custom/Espo/Modules/McBranding/Resources/i18n/en_US` to a folder with your language code, for example `de_DE`.
2. Translate only the texts, not the keys. If you leave a key out, EspoCRM shows the English text.
3. Run `npm run i18n-check` and open a pull request.

## Author and license

Developed by [bshumylo](https://github.com/bshumylo). Licensed under the [GNU AGPL v3](LICENSE). Use it at your own risk and test new versions on a copy of your CRM first.

Found a bug or have an idea? Open an [issue](../../issues).
