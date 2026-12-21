# Roadmap

Versions 0.17 through 0.29 are implemented. The 0.52 beta is ready for local evaluation. Each milestone keeps the offline HTML usable.

| Version | Outcome | Acceptance example |
| --- | --- | --- |
| 0.17 | Modular foundation | Rebuild one file and run the offline regression suite in two browser engines. |
| 0.18 | Complete German and English interface | Switch languages and reload without changing the plan, IDs, user text or undo history. Cover dialogs, validation and accessibility labels. |
| 0.19 | Portable projects | Round-trip a versioned `.niceroc` ZIP containing standard plan XML and separate editor metadata. Keep plain XML import and export available. |
| 0.20 | Hardware inventory | Represent modules, channels and assignments without requiring one manufacturer. Flag duplicate assignments and exhausted capacity. |
| 0.21 | First reusable block | Preview an entry, main and exit section with configurable detection. Place all parts in one undo step. Edit each placement independently. |
| 0.22 | Template libraries | Save, share, validate and version reusable definitions. |
| 0.23 | Nested assemblies | Generate configurable hidden yards or fiddle yards from simpler templates. |
| 0.24 | Integrated checks | Review geometry, references, section lengths and hardware capacity before export. |
| 0.25 | Hardware profiles | Create modules from presets or custom project profiles. |
| 0.26 | Paired yards | Place opposite direction markers and two scissors crossovers in one undo step. |
| 0.27 | Visual routes | Pick adjacent blocks, inspect a path and write simple switch commands. |
| 0.28 | Workspace | Float or dock the library and plan tools independently. |
| 0.29 | Read-only monitoring | Fetch RocWeb snapshots without changing the open plan. |
| 0.30 | Open-source beta | Rebuild the extracted sources and test upgrades, offline help and recovery. |
| 0.31 | Block designer | Reuse a 30/180/30 split in a yard with directional stop markers and a 20-unit clearance. |
| 0.32 | Hardware addressing | Inspect channels, preview addresses and undo all changes for one module together. |
| 0.33 | Project naming conventions | Highlight a row, swap block IDs and undo the batch with references intact. |
| 0.34 | Additional plan elements | Place and configure yard objects and bridge connections, then verify the XML with a virtual Rocrail server. |
| 0.35 | Project objects | Find hidden objects, inspect references and undo a filtered edit. |
| 0.36 | Hardware | Edit interface IDs, decoder CVs and inverted outputs. |
| 0.37 | Blocks | Create a sensor pair and add a route-specific event. |
| 0.38 | Connections | Assign a unique pair of connectors across two levels. |
| 0.39 | Outputs | Place push buttons and toggle switches with colors and action links. |
| 0.40 | Routes | Review path options or specify commands and access manually. |
| 0.41 | Automation | Link actions, conditions and variables without running commands. |
| 0.42 | Operations | Configure groups, locations and scheduled stops. |
| 0.43 | Compatibility | Compare local definitions and check exports in a virtual workspace. |
| 0.44 | Connection diagnostics | Locate gaps, direction barriers and unpaired connectors. |
| 0.45 | Route assistant | Audit existing routes and separate direct paths from assumptions. |
| 0.46 | Block series | Create numbered parallel blocks with independent detectors and undo together. |
| 0.47 | Tables | Paste, fill, filter and validate before committing. |
| 0.48 | Assemblies | Preview a loop or roundhouse and save selected geometry locally. |
| 0.49 | Export review | Compare the full XML tree and inspect unfamiliar fields. |
| 0.50 | Beta candidate | Find commands, context actions and first steps in both languages. |
| 0.51 | Layout setup | Stage turnout commands, preview output bends and review sensor assignments alongside direct routes. |
| 0.52 | Block events | Edit filtered blocks together, check sensor IDs and routes, and undo the batch. |

## Yard acceptance scenario

The automated two-yard test covers 45 input and 28 turnout assignments across modules, including eight drives for the two scissors crossovers.

Use a synthetic pair of six-track through yards with opposite preferred directions and scissors crossovers at both ends. Nine tracks have three detection sections each and three long tracks have six each. This uses 45 of 48 inputs across three 16-input modules. Include four eight-output servo modules. Leave long-track positions, addresses and device models configurable.
