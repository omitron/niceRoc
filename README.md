# niceRoc 0.52.0-beta.1

**[Try niceRoc online →](https://omitron.github.io/niceRoc/)**

Open the six-track demo in your browser. No installation or sign-in required. Choose **EN** in the header for English. Export your project before switching browsers or moving to the offline editor.

niceRoc is an independent, offline-capable editor for Rocrail track plans. Draw tracks, move groups, inspect connections and edit individual elements with a mouse or touch. Keep working across reloads, undo a sequence of changes and export all levels or selected levels for testing in RocView.

**[German user guide](docs/guide.de.md)** · [Architecture](docs/architecture.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

### Connecting a round turntable

Place a track directly beside the square footprint on the same level with its end pointing towards the table. In Select mode, double-click the turntable and choose **Add adjacent tracks**. Check the suggested numbers against your hardware before applying. Existing connections are retained. The route finder stops at the moving bridge.

## Working with larger layouts

Open **Search** or press **Ctrl/⌘ + K**. Expand **First steps** for an introduction. Select an object first for context actions. Recently used commands stay in this browser.

- **Routes → Layout assistant** proposes two unassigned sensors per block, intervening tracks, four bidirectional feedback events and unique direct routes. Select each suggestion or a group and apply in one undo step. Missing sensors and shared detectors require manual review.
- **Project objects → Blocks → Block events** edits feedback events across filtered blocks. Paste tab-separated rows without headers (block ID, sensor ID, action, optionally origin and route, then timer 2 and end pulse). Suggestions use configured plus and minus sensors. Both paste and suggestions skip overwriting existing events. Create referenced routes before applying. Undo restores the whole batch.
- **Project objects → Routes → Turnout commands** edits the filtered routes. Paste tab-separated rows without headers (route ID, turnout ID, command, optionally lock, check, protect, reduceV, atfree and mode together). Review before applying. Paste and suggestions target empty sequences only.
- **Check routes** groups stored routes by whether geometry, block sides and switch settings match. Select a result to inspect the path, differences and search boundaries. A possible straight or curved continuation under an output, a double slip or movement across a bridge is for review only. The editor cannot establish safety or operational readiness.
- **Project objects → Blocks → Create block series** suggests the next ID, spacing and feedback addresses. Clear the first address for blocks without sensors. The series uses fresh standard events. Review the preview before applying.
- **Table** edits selected columns for blocks, sensors, switches, signals, outputs, routes, text and tracks. Use column headings to sort, paste tab-separated values, or fill numbers down the current visible order. Click an ID to locate the object. Remove filters hiding pending changes before applying. Rename IDs separately to update references.
- The yard dialog previews geometry and supports extra straight cells, a two-section reversing loop and roundhouse tracks with a turntable. Select items on the plan and use **Save selection as assembly** to store geometry and labels. These copies omit addresses, actions, references and bridge connections. Review the new IDs, wiring and assignments independently. Keep a backup before using newer templates with older versions.
- **Check plan → Review XML before export** compares the current full document against the last opened or saved version. The report lists changes and plan checks, including extension fields. The comparison is structural. It does not evaluate external scripts or guarantee compatibility with a specific Rocrail installation.

## Project objects

In **Library → Project objects**, filter the blocks and choose **Equip multiple blocks**. Select free blocks and enter the first feedback address. Check the assignments before applying. Undo restores the whole batch. For individual edits, **Apply & next** follows the filtered list.

For a new route, choose the start and destination and review the proposed path and switch commands. You can also copy commands into an empty sequence.

Open **Library → Project objects** or select an element, open its properties and choose **Advanced**. Find hidden sensors, decoder addresses, switches, signals, outputs, routes, actions, variables, block groups, locations and schedules by type and ID. Apply changes to one object or a filtered set. Close the dialog to undo a change. **Interfaces** edits device IDs in the plan. Check hardware module ranges separately.

On a block, assign existing plus and minus sensors or prepare a hidden pair with four directional events. Edit event source, route, action and timing separately. Pair two placed connectors under **Pair connectors**. Use **Routes → Find all paths** for bounded suggestions and **Edit / new route** for explicit commands and restrictions. Dashed marks identify configured objects when no path can be confirmed.

**Compare with XML** reads another local plan and reports differences in supported object definitions, including child order and explicit defaults. It does not import it, compare vehicle rosters or validate automation. External actions are saved as references. Review any script independently before opening a plan in an isolated virtual Rocrail workspace.

## Additional plan elements

Choose **Library → More plan elements** or click an empty cell. Place a level crossing, block state signal, block with embedded sensors and/or state signal, virtual block, staging block, turntable, traverser or building. Use Select and double-click to configure the object. Add virtual block members in track order. For staging sections and bridge connections, fill the group marked **+** to reveal the next group.

The symbols are schematic. Bridge positions and track numbers are plan data. The editor sends no commands and does not infer a route across a moving bridge. Check decoder setup, sensor assignments and automation separately in Rocrail. Use full XML or project export to keep object references. The geometry-only import intentionally omits assignments and child definitions.

## Naming objects

Open **Names** and select an object type on the active level. Select a row to locate its object. The **Suggestion** column updates automatically. Use the arrow to copy a suggestion into **New**, or choose **Fill unchanged** to keep your manual edits and fill the remaining rows. Review the list and choose **Apply**. The batch updates supported references across levels and project assignments in one undo step. Resolve ambiguous references before applying. Review external scripts separately.

Under **Naming conventions**, enable automatic IDs for new objects and macros. The area code and patterns travel with the `.niceroc` project. Plain XML contains the resulting IDs. Automatic naming starts disabled.

## Privacy

The editor at `https://omitron.github.io/niceRoc/` counts page loads through [GoatCounter](https://www.goatcounter.com/help/privacy). It sends a fixed page name and, when available, the referring hostname. GoatCounter processes IP and browser information to estimate unique visits and provide aggregate browser, operating system and location statistics. The counter uses no cookies and receives no layout data, filenames, settings or URL parameters.

Choose **Privacy** in the footer to opt out of future counts in this browser. The editor stores only the opt-out preference for statistics. Do Not Track and Global Privacy Control also disable counting. Downloaded copies, local servers and forks do not contact the counter.

## Testing the beta

Extract the entire ZIP into a new folder and open `index.html`. The version button in the footer opens a quick guide and the license. On small screens, scroll the toolbars sideways.

**Upgrading from 0.29** — In the old editor, export the project as `.niceroc` and export your Library separately. Keep the old folder. Browser drafts, undo history and local backups may be specific to the original path. Open the project in this beta and import the library if it is missing. To return to the previous version, use your original folder and backups.

The beta is for offline planning and virtual testing. [Beta notes](docs/beta.md) cover compatibility, verification and reporting a problem.

## Try it

1. Open the downloaded [index.html](index.html) directly in a modern browser. It includes the editor, symbols, help labels and license. No installation or internet connection is needed.
2. Start with the fictional six-track yard. Choose **Track / L** and drag on empty squares. Turn a corner while dragging to draw an L. Choose **Diagonal** and drag between cells for a 45° run. **Curve** snaps to neighboring track ends. Rotate to set the orientation manually and reselect **Curve** to resume snapping. Use **Select** to select a group or double-click an element to edit it.
3. Choose **Open** to load a UTF-8 copy of a Rocrail `plan.xml`. Keep your original and an independent backup. Browser storage can be cleared or unavailable.
4. Save with Cmd/Ctrl+S. Depending on the browser, choose a separate output file or check your downloads. **Levels & export** offers per-level exports. Keep the complete XML for further editing.
5. Check the exported copy in a separate Rocrail workspace with a virtual command station. Never overwrite an active layout.

Choose **DE** or **EN** in the header. German is the default. The browser remembers your choice. For a tablet on a trusted private network, run `python3 serve.py` from the project directory and open the printed LAN address. Plans stay on the device. Stop the server with Ctrl+C.

## Manage levels and review deletions

Click **+** by the tabs, name the new level and choose **Apply**. Under **Levels & export**, **×** marks a level for deletion. **Undo marking** or **Cancel** leaves the plan untouched. Keep at least one visible level. Select **Review deletion**, check the visible and total counts (including hidden objects), type the displayed identifier such as `Z 2` and confirm.

Deleting linked items also shows affected routes, links and hardware channels. Unknown references or unsupported objects block deletion. Review the listed object and attribute in Properties or RocView. Unlinked elements still delete directly. Reviewed deletions require a local recovery copy under **Recent & backups** and can be undone in one step. Keep an independent project backup as browser storage is limited.

## Place a turnout on a diagonal

Choose **Left turnout** or **Right turnout** and point at a track cell. Hover with the mouse or press and drag on touch to preview. Click or release to place. On a diagonal, the selected turnout uses its diverging path to preserve the track. **R** or **↻** switches to the other branch, which requires the opposite turnout hand on curves. On straight track it keeps the hand and flips the orientation when both fit. Reselect the tool to reset. Undo restores the previous piece.

For a diagonal descending from upper left to lower right, choose **Left turnout**, point at the right-facing turnout and press **R twice** until the preview shows **↓**. Click the original turnout. The switch moves onto the neighboring curve and the previous cell becomes a curve. Its ID and address stay with the switch. On touch, use **↻** twice before tapping. The two neighboring options require a free branch and an unprotected curve. Disconnect any track already attached to the extra leg before moving the turnout.

To repair a wrongly oriented turnout between two connected neighbors, choose the correct turnout hand and tap the turnout in place. Check existing routes after editing a plan. The route generator calculates commands when you create a route. Existing route definitions are left alone.

## Rocrail object settings

Hover, focus or tap an input for help. Double-click a block to edit operation, waiting, speed, timers, home signals and sensor assignments. Block templates and yards share the operating settings. The [Rocrail object guide](docs/rocrail-objects.md) explains the XML fields, directional events, device configuration and remaining RocView steps.

## Build a yard with block templates

1. Select **New**. Optionally open **Hardware**, add a sensor input module and specify the channel count. Each module has a unique name. Outputs can be assigned manually to turnouts or signals. Each target and each channel can have one assignment. Unassign all channels before deleting a module. Deleting an assigned element offers to release its channel.
2. Select **+ Block template** or tap an empty cell in Select mode and choose **Block template**. Choose an ID prefix, the physical length in your plan's units and a drawing width of 7–64 cells.
3. Choose entry, main and exit sensors independently. Select an input module to reserve the first available channels in order. The preview lists the proposed assignments. A full module cannot accept another sensor.
4. Choose **Preview placement**. Drag, tap a destination, rotate or mirror. Red indicates an invalid footprint. Confirm with ✓ or cancel with ×. Undo reverses the whole placement and its assignments.
5. Repeat for the next track. The template retains the form values during this session and finds the next available ID. Elements are ordinary editable Rocrail objects. Double-click one to change its properties. Sensors and adjoining tracks store the block ID. Choose links only or generate enter/in events for one or both directions. Configure actual Rocrail addresses separately.

### Size a block and connect its sensors

For a 240-unit block, drag the boundaries or enter **30 / 180 / 30**. Arrow keys move a focused boundary by one unit, Shift by ten. Changing the total or detector count splits the length evenly again. Add middle detectors for up to 12 sections. A **total clearance of 20** leaves room for a train of 220. Choose both directions to see the stop points and set a braking distance such as 60. These are planning guides. The exported block length stays 240.

Choose a module and optionally override the module or channel per sensor. Templates reuse the dimensions while each placement gets its own wiring. Under **Hardware**, select a module, inspect the channel map, enter a starting address and review the proposed changes. Apply explicitly to update the local XML in one undo step. Existing addresses are preserved. For outputs, only the first address/port pair is filled. Check additional drives and signal aspects manually. Save a **.niceroc** project to retain dimensions, wiring and module ranges.

## Save templates and generate a yard

Open **Library** on the level bar. Drag the dotted title bar to float the library over the canvas. Release at any highlighted edge to dock it. Escape cancels a drag. Use the position menu next to × or focus the grip and use the arrow keys. The browser remembers the position and desktop visibility independently of the plan. On narrow screens it opens as a drawer and closes for placement. Select a hardware module to inspect its assignments. Usage bars update with edits and undo.

1. Choose **Block template**, configure a block, enter a template name and select **Save template**. This saves the definition without placing anything. A confirmed save under the same name replaces the previous definition and increments its revision. Use a new name to keep both variants.
2. Choose **Build a yard**. Select a through staging yard or a stub-end fiddle yard, 2–12 tracks, a saved block or the default, and an ID prefix. Check individual tracks for two blocks in sequence. For example, six tracks with one doubled track and three sensors per block produce seven blocks and 21 sensors.
3. Optionally assign inputs for sensors and outputs for turnouts. The generator takes available channels in module order. Check the proposed assignments before placement. Insufficient capacity blocks the preview until you adjust the options.
4. Save the yard under its own name for reuse. It embeds the block settings, so later block changes leave the yard definition intact. **Preview placement** creates a movable assembly with connected turnout ladders or buffer stops. Rotate, mirror, cancel or confirm. One undo removes the placement and releases its channels. Placed objects remain individually editable.

The local library is shared across plans in this browser. Use **Library → Export** to back it up or share it on another device. **Import** validates the JSON before merging. Conflicting names receive a suffix. Project files contain the placed elements and assignments. Library files contain reusable definitions without hardware reservations.

## Check and connect a yard

- In **Hardware**, select GBM16TS (16 inputs), ReadyServo8 (8 outputs) or save a custom profile with a channel type and count. Profiles describe planning capacity. Set actual decoder addresses separately.
- In **Build a yard**, choose **Paired yards with scissors crossovers**. Six tracks per yard, three doubled tracks and three sensors per block use 45 inputs and 28 turnout outputs. The two fixed crossings are passive. Choose a direction to place opposite arrows on the two banks.
- Open **Check plan**. Under **Checks**, enter detection section lengths in the same units as block lengths. Select a visible issue to jump to it. Incomplete geometry and setup hints allow export. Cancel the warning prompt to review conflicts before saving.
- Open **Routes** and tap two blocks or use the selectors. Inspect the highlighted path and switch commands before creating the route. Swap endpoints to check the reverse path. The search stops at intermediate blocks and respects direction arrows. It handles ordinary left and right turnouts and fixed crossings across levels linked by unique pairs of numbered connectors (20 and up). Three-way turnouts support straight, left and right branches. Double slips require manual review. Only simple commands can be recalculated. Check the result in virtual Rocrail before use.
- Drag **Plan tools** independently of **Library** or use either position menu. Desktop visibility and placement are stored locally. The monitor always starts disconnected.

## Optional read-only monitor

Open **Check plan → Monitor**. If the browser allows cross-origin requests, enter a trusted RocWeb origin such as `http://127.0.0.1:8088` and connect. Use your actual RocWeb HTTP port. Alternatively, run `python3 serve.py --rocweb http://127.0.0.1:8088`, open `http://127.0.0.1:8765/` and leave the address blank. This mode binds to loopback and forwards only the fixed snapshot request. Stop it with Ctrl+C. Browser storage is separate for each origin.

The monitor reads `plan.xml` every five seconds and lists reported block, sensor, switch and signal states. A dash indicates missing state. The difference count compares IDs by type, without comparing geometry or settings. The monitor never uploads the local plan, replaces it or sends control commands. Disconnect, close the panel or change tabs to stop polling. A failed request stops the session. Snapshots are limited to 8 MiB and can lag actual conditions.

## Choose a file format

| Goal | Action | Contents |
| --- | --- | --- |
| Continue on another device | **Export project**, then **Open** the downloaded `.niceroc` | All levels, current level, modules, profiles, section lengths and assignments |
| Use in Rocrail | **Save** or **Export XML** | Standard XML with all levels and existing Rocrail settings |
| Test a single level | **Levels & export** | Filtered copies described in the German guide |

Project export starts a download. Verify the file before discarding work. The project indicator can remain after export because a download has no write confirmation. Cmd/Ctrl+S still saves XML. Hardware reservations are planning data and never change decoder addresses automatically. Undo history, language and viewport stay local. Keep the original project archive intact. Version 1 accepts archives produced by niceRoc and rejects repacked or damaged files.

## Scope

Rocrail handles automation and hardware. niceRoc edits a local XML document. It preserves unfamiliar data on full saves, though XML formatting may change. Per-level and visual exports deliberately filter content. Some special symbols are approximate. Diagnostics cannot verify every reference, route or wiring decision.

## Development

Use Node.js 24 and npm. Run `npm ci`, edit the source under `src/` or `locales/`, then run `npm run build` and `npm test`. The generated root HTML stays in Git. [Contributor instructions](CONTRIBUTING.md) cover browser tests and the release checklist.

## License

niceRoc is free software under the [GNU General Public License, version 3 only](LICENSE) (`GPL-3.0-only`). It is distributed without warranty. This project is independent of Rocrail.
