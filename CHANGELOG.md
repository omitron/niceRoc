# Changelog

## 0.33.0-beta.2

- Show automatic suggestions between the old and new IDs. Accept one suggestion with an arrow or fill unchanged rows without overwriting manual edits.

## 0.33.0-beta.1

- Add per-project naming rules for blocks, sensors, turnouts, signals and tracks, including yard sections and detector events.
- Preview batch renames in an editable list, highlight objects on the plan and update supported XML and hardware references in one undo step.

## 0.32.0-beta.6

- Create levels from the tab bar. Review linked deletions, require a typed level identifier and verify a local recovery copy before removing levels. Undo restores XML and hardware assignments together.

## 0.32.0-beta.5

- Count page loads on the official GitHub Pages site with GoatCounter. Add a bilingual privacy notice and opt-out. Exclude local copies and honor Do Not Track and Global Privacy Control.

## 0.32.0-beta.4

- Cycle through four diagonal branch directions. Preview placement on the neighboring curve or move an existing turnout there in one undo step.

## 0.32.0-beta.3

- Fit left and right turnouts to diagonal and straight tracks. Preview placement and change the branch with R or Rotate. Use the same common end for orientation and route commands.

## 0.32.0-beta.2

- Draw diagonal tracks from the toolbar or empty-cell menu. Single curves snap to adjacent ports on placement and replacement. Rotate for manual orientation.

## 0.32.0-beta.1

- Include the 0.31 block designer with draggable sections, up to 12 detectors, directional braking and stop guides, clearance and per-sensor channel choices. Reuse dimensions across yards.
- Show a channel map and preview module addresses. Protect existing addresses, detect conflicts and apply changes in one undo step. Store ranges in project files.

## 0.30.0-beta.3

- Show consistent tooltips when hovering over fields or labels, including generated controls in dialogs. Keyboard focus and touch show help immediately. Escape dismisses the tooltip first.

## 0.30.0-beta.2

- Share 27 operating settings across blocks, templates and yards. Optionally generate directional enter/in events using both end sensors.
- Align block polarity with sensor positions when rotating a group. Add individual home signal references, interface and bus fields, sensor release delays and signal outputs.
- Add bilingual hover, keyboard and touch help. Document XML mappings and virtual verification in the [object guide](docs/rocrail-objects.md).

## 0.30.0-beta.1

- Open the footer version for a German or English quick guide and the GPL text. The footer now indicates when RocWeb monitoring is active.
- Keep the drawing area accessible on short screens with horizontally scrolling toolbars.
- Preserve distinct hardware revisions in automatic backups when the track XML is unchanged.
- Restore selected route endpoints on return to a level and disable deletion when the endpoints are unavailable.
- Package the offline editor with matching source, documentation and tests in a reproducible ZIP. The project and template formats remain at version 1.

## 0.29.0

- Read RocWeb snapshots in a separate monitor. Add an optional loopback bridge for browsers that restrict direct requests.

## 0.28.0

- Dock the library and plan tools independently and remember desktop layouts.

## 0.27.0

- Highlight direct routes between blocks and generate simple turnout commands with undo.

## 0.26.0

- Generate paired yards with scissors crossovers and optional opposite running directions.

## 0.25.0

- Add two device presets and reusable project profiles for input and output modules.

## 0.24.0

- Review marked plan issues, assignments, detection lengths and references before export.

## 0.23.1

- Float the library within the workspace or dock it at any of the four edges. Its position persists locally across reloads.

## 0.23.0

- Generate through staging yards and stub-end fiddle yards from block definitions. Double selected tracks and allocate free channels across modules.
- Preview a complete yard, check for collisions and undo the placement and assignments together.

## 0.22.0

- Added a collapsible component library with module usage and links to assignments.
- Save and revise local templates and exchange validated JSON libraries.

## 0.21.0

- Preview entry, main and exit detection, place independent blocks and undo channel reservations with the placement.
- Prevent a touch on an empty cell from selecting the menu item that appears under it.

## 0.20.0

- Added input and output modules, assignment validation, capacity indicators and undoable inventory edits.

## 0.19.0

- Added versioned project ZIPs and local metadata recovery. Kept XML files available separately.

## 0.18.0

- Added a persistent German and English interface, including controls, dialogs and diagnostics.

## 0.17.0

- Adopted GPL-3.0-only and documented the project direction and contribution workflow.
- Extracted typed geometry, connectivity, history, XML, archive and symbol modules. Kept the standalone HTML entry point and draft format.
- Added German and English catalogs for the first set of messages. The visible interface remains German.
- Automated build verification, unit tests and offline browser scenarios in Chromium and WebKit.

## 0.16

- Baseline standalone editor with level management, XML exports, local recovery, history and track editing.
