# Contributing to niceRoc

Read the [architecture](docs/architecture.md) and [roadmap](ROADMAP.md) before changing behavior. Keep the editor usable directly from disk. Use independent implementations, original symbols and synthetic fixtures. Only include material you can contribute under [GPL-3.0-only](LICENSE).

## Local workflow

Use Node.js 24 with npm. From the repository root run

```sh
npm ci
npm run build
npm test
npx playwright install chromium webkit
npm run test:browser
```

Open the root `index.html` to try the result. Rebuild after changing source files. Commit the generated HTML alongside the sources. The build reads the version from `package.json`. Keep the lockfile in sync.

- `npm run typecheck` checks the TypeScript modules and unit tests in strict mode. The legacy JavaScript controller is covered by behavior tests.
- `npm run check:build` compares a fresh in-memory build with the tracked HTML.
- `npm test` runs both checks, Vitest, simulated gestures, recovery and file-handle tests.
- `npm run test:browser` runs the built HTML offline in disposable browser profiles. The XML scenarios replace the current draft. Never paste them into a working editor tab.
- Run these checks locally before opening a pull request.

## Conventions

Write new code, identifiers, comments, tests, commit messages and developer documentation in English. Keep native Rocrail XML names and protocol values intact. User guides and localized strings use their target languages. Use descriptive names, two-space indentation and small modules. Prefer strict TypeScript for new logic. Add a regression test with every behavior fix.

Use stable message keys in `locales/en.json` and `locales/de.json`. Use `data-i18n` for text-only buttons or `t('selected', { count })` for dynamic text. Keep placeholders identical. Never translate user names, XML identifiers or stored values. Register additional catalogs in `src/i18n.ts` and extend parity tests. Test both choices in the language selector. German is the default.

## Review and release

- Describe the user-visible change, steps to reproduce it, tests run and any unverified devices. Leave unrelated changes untouched.
- Check keyboard, pointer, touch, pinch cancellation and both tablet orientations. Verify relevant XML changes in a separate virtual Rocrail workspace. Browser automation alone cannot verify RocView rendering or physical touch.
- Use only synthetic plans and anonymized examples. Keep real XML, backups, logs, network details, screenshots of private layouts and credentials out of Git and issue reports.
- Before a public release, review the complete Git history and asset provenance, update the changelog and make matching source, build scripts and the license available with each release. Publication requires a separate decision.

## Local beta packaging

Run `npm run release` with Python 3 and the build dependencies installed. This checks that the tracked editor matches the sources, then writes a ZIP and SHA-256 file under `dist/`. The command does not publish. Review `scripts/release-files.txt` whenever source, documentation or tests change. Only the listed working-tree files enter the archive. Check the Git diff and the archive contents before distribution.

Extract to a clean directory, run `npm ci`, `npm test` and `npm run release`, then compare the rebuilt ZIP checksum with the original. Check the extracted HTML directly in an offline browser. Keep developer dependencies out of the archive.
