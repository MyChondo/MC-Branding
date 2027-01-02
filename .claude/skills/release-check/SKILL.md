---
name: release-check
description: Check that the repository is ready for a release before the version is raised. Run it before changing the version in extension.json.
disable-model-invocation: true
---

A push to `main` that changes the version in `extension.json` publishes a release automatically, so check everything first. Only report; change nothing unless the user asks.

1. Read the version in `extension.json` and in `package.json`. They must be equal. The new version must be higher than the latest tag (`git tag --sort=-v:refname | head -1`) and the release must not exist yet.
2. `CHANGELOG.md` must have an entry for the new version.
3. `checkVersionUrl` in `extension.json` must be `https://mychondo.github.io/MC-Branding/` with the trailing slash.
4. The working tree must be clean and the branch must be a `feature/...`, `fix/...` or similar branch, never `main`.
5. Run `npm run i18n-check`: English, Ukrainian and Polish must have the same files and keys.
6. Run `vendor/bin/phpstan` and `vendor/bin/phpunit` if `vendor/` is installed; otherwise say that CI will run them.
7. Run `node build --extension` and confirm `build/mc-branding-<version>.zip` appears.
8. Remind the user that a green build does not prove the extension works: install the ZIP on a test instance, open the login page and the CRM, and check the logs.

Finish with a short list: passed, failed, and skipped (with the reason).
