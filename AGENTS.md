# Branding

EspoCRM extension: favicon, login page links and background, winter snow, holiday logos. Built on the official EspoCRM ext-template.
These instructions are for all AI agents. Do not add a `CLAUDE.md`: Claude Code would then stop reading this file.

## Layout

- `src/files/custom/Espo/Modules/McBranding`: backend (PHP, metadata, translations).
- `src/files/client/custom/modules/mc-branding`: frontend. `src/` is bundled into `lib/` by the build. `js/start.js` is a plain script: the login page has no metadata and no setup handlers before login, and the CRM must open even if Branding does not load.
- `src/scripts`: install and uninstall scripts.
- `extension.json`: name, version and supported EspoCRM versions.
- `tests/unit`: unit tests. `tests/live`: the CI install test (API, browser, upgrade, uninstall) on a clean EspoCRM.

## Build and test

- `npm ci --ignore-scripts --allow-git=all`: install the build tools. Do not change the global npm settings.
- `node build --extension`: build the installable ZIP into `build/`.
- PHP lint, PHPStan, PHPUnit and the install test run in GitHub Actions (`.github/workflows/ci.yml`).
- `npm run i18n-check`: language files.

## Code rules

- Support PHP 8.3 and EspoCRM 10.1.10 or later. Do not raise these limits without approval.
- Use the standard EspoCRM extension points. Do not change core files. Do not duplicate what the core does.
- EspoCRM finds an extension by its manifest name: do not rename "Branding".
- The state (`StateProvider`) and the pictures in use are public. Do not add other data to them.
- Validate on the server. The address rules are in two places: `Classes/LinkUrl.php` and `src/helpers/link-url.js`.
- Never change `companyLogoId` and never hide the EspoCRM copyright line on the login page.
- The core clears `body` when it renders: the snow and the background are added to the `html` element.
- Branding is a decoration: an error in it must never stop the login page or the CRM. Do not add it to core views (navbar items, setup handlers).
- The snow must not take clicks, the keyboard or the focus.
- After uninstall, leave no parameters, pictures or files.
- Update the English, Ukrainian and Polish texts together.

## Releases

A push to `main` that changes the version in `extension.json` publishes a release automatically.

- `extension.json` and `package.json` must have the same version.
- `checkVersionUrl` in `extension.json` must be the exact GitHub Pages address with a trailing slash. `tools/manifest-extras.mjs` adds it to the package manifest; the release workflow publishes `release/latest/` there. Do not put other pages on GitHub Pages of this repository.
- Finish all checks before the version change is merged: the merge is the release.
- A successful build does not prove that the extension works. Install the ZIP on a test instance, test the change and check the logs.

## Safety

- Never push to `main` directly. Branch protection requires a pull request.
- Work on a short branch from the latest `main`: `feature/<short-name>` for new features, `fix/<short-name>` for bug fixes, `docs/<short-name>` or `chore/<short-name>` for the rest. One branch, one purpose.
- Open a pull request to `main`, get it reviewed, then merge. Delete the branch after the merge.
- Ask the owner before you commit, merge or publish a release.
- Never force-push to `main`, and never move or delete release tags.
- Never commit `.env` files, passwords, tokens or customer data.
- Never test on a production CRM.
