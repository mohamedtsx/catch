# Contributing to Catch

Bug reports, keyboard and accessibility checks, documentation fixes and code
changes are welcome. Please follow our [code of conduct](CODE_OF_CONDUCT.md).

## Pick a change

- Search [open issues](https://github.com/mohamedtsx/catch/issues) first. If
  you're taking a larger issue, leave a comment to avoid duplicate work.
- For a bug, include a minimal example with synthetic content. For a new feature
  or a change to permissions, storage or exports, describe the user problem and
  expected behavior before starting implementation.
- Report possible data leaks or security flaws [privately](SECURITY.md).
  Keep private pages, notes, tokens, personal URLs and recordings out of GitHub.

## Run a local copy

Install Node 24.21 or newer within 24.x and pnpm 10.34.6. Fork
[mohamedtsx/catch](https://github.com/mohamedtsx/catch/fork), then replace
`YOUR-USERNAME` below with your GitHub username.

```sh
git clone https://github.com/YOUR-USERNAME/catch.git
cd catch
git remote add upstream https://github.com/mohamedtsx/catch.git
git switch -c fix/short-description
pnpm install --frozen-lockfile
pnpm build
```

In a disposable Chrome profile, open `chrome://extensions`, enable Developer
mode and load `dist/` unpacked. On a normal web page, activate Catch and save
a note. After editing, rebuild, click Reload on the extension and refresh the
test page. See [usage and shortcuts](README.md#give-feedback).

## Make a focused change

Read the relevant [product requirement](product/README.md) and
[engineering contract](docs/README.md). Under `apps/extension/src/`, `capture`
owns targeting and screenshots, `records` owns storage and reports, `voice`
owns dictation, and `overlay` brings them together. Keep tests beside the code.
Update the matching docs if you change behavior. Maintainers manage `TASKS.md`,
Caravan assignments, versions and publication.

Use the existing libraries where practical. Keep the extension local by default.
Explain new dependencies or permissions in the pull request. Use your own code
and assets. Exclude generated builds, local profiles and third-party extension
files from commits.

## Verify what changed

Choose checks based on risk. For a documentation change, check the links and
commands you edited. For code changes:

```sh
pnpm check                                     # format, lint, TypeScript
pnpm exec vitest run apps/extension/src/capture # example: one feature
pnpm test                                      # all unit tests
```

For interactions, messaging, storage or packaging, also check the built extension:

```sh
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The Playwright suite uses disposable profiles and synthetic pages. Run
`pnpm package` for release changes with Info-ZIP installed. The
[GitHub workflow](https://github.com/mohamedtsx/catch/actions/workflows/verify.yml)
is manual. Maintainers can run it on a reviewed branch. Keep private browsing
data out of logs, test screenshots and artifacts.

## Open a pull request

Commit the focused changes, push your branch to your fork and open a pull
request into `mohamedtsx/catch:main`. Link the issue if there is one. Explain
what changed for the user, how you checked it and what remains untested.
For visible changes, a short before/after example using sample data helps.

By submitting a contribution, you agree to license it under the project's
[MIT License](LICENSE).
