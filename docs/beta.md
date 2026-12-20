# Testing niceRoc 0.30 beta

The ZIP includes the standalone editor, matching sources, build scripts, tests, translations, documentation and GPL-3.0-only license. Node and Python are optional for editing plans. The editor uses inline SVG symbols, system fonts and browser APIs. No Rocrail binary, theme or user layout is included.

## Verify the download

Place the ZIP and its checksum file in the same folder. On macOS, run the following command before extracting the ZIP.

```sh
shasum -a 256 -c niceRoc-0.32.0-beta.5.zip.sha256
```

The checksum checks the downloaded bytes. Obtain it from a trusted source. See [Contributing](../CONTRIBUTING.md) to rebuild the editor and archive.

## Test a copy

1. Back up your project and library in the previous version. Use a fresh browser profile for the supplied demonstration.
2. Open the extracted HTML. Switch between German and English. Open the version button and check that help follows the language.
3. Draw an L, try a collision, undo, reload and redo. Rotate a tablet and check that panels and the drawing surface remain reachable.
4. Open an exported project copy. Check levels, hardware assignments, lengths and IDs. Export it again and reopen the result. Import library definitions separately.
5. Check XML exports in an isolated virtual Rocrail workspace. Compare block sides, crossings, direction arrows and turnout commands in RocView. Keep real hardware disconnected.

## Known limits

Browser storage depends on the browser profile and location of the file. The editor cannot confirm that a browser download was kept. Use an independent backup. Complex routes, unusual symbols and level-only exports need manual review. Three-way turnouts and double slips stop automatic route search. The monitor polls snapshots, which can lag the server. Desktop WebKit emulation does not cover every iPad gesture.

## Report a problem

Include the exact version from the footer, operating system, browser version, input device, language, steps, expected behavior and actual result. Say whether the bug occurs with the demo, a local file or the optional server. Share only a minimal fictional example. Omit real plans, network details, credentials and personal information.
