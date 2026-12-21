# Product vision and architecture

People building different model railways should be able to sketch a station on a tablet, refine it on a desktop and open the result in RocView. Common operations should be available near the selection. Hardware choices, language and the size of one person's yard must never dictate the editor's defaults.

## Decisions through 0.50 beta

| Boundary | Responsibility |
| --- | --- |
| `src/index.html`, `src/ui/editor.css` | Page structure, controls and responsive layout |
| `src/editor.js` | Current session, input, edit transactions, diagnostics, level operations and persistence. Migrate one tested feature at a time. |
| `src/core/geometry.ts` | Grid coordinates, dimensions, rotations, overlap and track runs |
| `src/core/design.ts`, `src/ui/designer.ts` | Physical section lengths, clearance, braking and explicit channel reservations before automatic allocation |
| `src/core/addresses.ts`, `src/ui/ports.ts` | Channel map, range validation and proposed XML writes for review before the inventory transaction |
| `src/core/network.ts` | Ports and their connectivity on a single level |
| `src/core/routes.ts`, `src/ui/routes.ts` | Multi-level search, branch diagnostics and non-exportable previews for uncertain connections |
| `src/core/series.ts`, `src/ui/series.ts` | Detached block series, tabular drafts and address checks before the single apply transaction |
| `src/rocrail/review.ts` | Local structural comparison with the last XML baseline, including extension fields |
| `src/ui/commands.ts` | Searchable command list and browser-local recent commands |
| `src/core/history.ts` | Reversible changes between serialized XML states |
| `src/rocrail/xml.ts`, `archive.ts` | XML parsing, semantic verification and ZIP creation |
| `src/ui/symbols.ts` | SVG from element attributes and selection state |
| `src/core/project.ts` | Inventory schema, project version checks and ZIP integrity |
| `src/core/library.ts`, `src/ui/library.ts` | Recipe validation, revision numbers, JSON exchange and sidebar |
| `src/core/yard.ts`, `src/ui/yard.ts` | Nested block expansion, track ladders and optional channel allocation |
| `src/core/block.ts` | Detached block proposal, unique IDs and input channel allocation |
| `src/ui/inventory.ts`, `src/ui/block.ts` | Module assignments and configurable block previews |
| `src/i18n.ts`, `locales/` | Local message lookup, regional fallback and named values |
| `src/core/blockSettings.ts`, `src/ui/blockSettings.ts` | Reusable XML attribute allowlist, defaults, directional sensor events and shared fields |
| `src/ui/help.ts` | Localized descriptions, hover titles and focus hints for static and generated controls |
| `src/core/checks.ts`, `routes.ts` | Project validation and directed path search |
| `src/rocrail/live.ts`, `src/ui/monitor.ts` | Bounded read-only snapshots and polling lifecycle |
| `src/ui/docking.ts` | Panel placement and independent layout persistence |
| `scripts/release.py` | Reproducible source and editor ZIP from an explicit file list |
| `scripts/build.mjs` | Inline the Vite bundle, CSS and GPL text into the standalone editor |

### Keep a lossless editing path

Treat the loaded XML DOM as the working document. Modify only intended nodes and attributes. An exhaustive conversion into a smaller internal schema would discard unfamiliar Rocrail extensions. Preserve comments, hidden entries, locomotive data, IDs and references. Reject DOCTYPE and parser errors. Escape plan content in SVG and use textContent for labels.

Before writing, serialize, parse again and compare the trees. Normalize copies when adjacent text nodes have merged. This check detects serialization changes. Test intended edits separately against the input. Verify RocView compatibility using a virtual workspace. Keep filtered exports separate from the complete document.

### Make an edit reversible

Input creates a preview. Check footprints, collisions, references and affected connections before applying it. A completed gesture calls `change` once. Cancellation and pinch interruption leave the document untouched. Store changed XML spans and level metadata so undo can cross tabs. Preserve existing storage keys and draft compatibility, or provide a tested migration. A saved file is independent of the recoverable browser draft.

### Extend incrementally

Use strict TypeScript for extracted logic. Geometry and network code currently read a small set of XML attributes. Keep session, file access and page controls outside these modules. Move remaining commands and input handlers out of the JavaScript controller when their behavior is covered. Retain the classic offline script while the existing regression scenarios exercise editor functions directly.

## Portable projects and templates

The v1 project is a deterministic stored ZIP with UTF-8 entries `plan.xml` and `project.json` in that order. Metadata contains `version`, `level` and `hardware`. Module names identify channel banks. Assignments use a one-based channel and a pair of XML tag and ID. Verify canonical ZIP bytes including CRCs, metadata version, compatible module types, uniqueness, channel bounds and XML before replacing the session. Preserve the v1 reader when adding a new format.

Inventory changes replace the inventory object. History stores the previous object only for transactions that change it. Block previews allocate IDs and channels against the current document and inventory without mutating either. The normal placement transaction commits both. One undo restores both. XML file saves and project downloads have separate change indicators.

A placement expands into standard elements. Library JSON uses the format identifier `niceRoc-templates`, schema version 1 and at most 200 named entries. Each yard embeds its block specification. Neither the source template nor hardware identifiers are required to reopen it. Each placement resolves new IDs and optional free channels against the project. Local storage and JSON exchange are independent of project archives. Keep physical lengths independent from grid widths and hardware reservations separate from Rocrail addresses.

The optional v1 hardware fields `profiles` and `sections` hold custom channel presets and sensor lengths. The checks module joins these to standard XML by ID. Route search uses directed ports and emits hidden route nodes with simple switch commands. The controller commits changes through the normal history mechanism.

The read-only adapter in `src/rocrail/live.ts` parses bounded RocWeb snapshots. The monitor keeps these separate from the editor, compares typed IDs and stops on errors or dismissal. The optional Python bridge binds to loopback with a fixed upstream origin and follows no redirects. Control commands require an explicit separate task and a virtual test layout.
