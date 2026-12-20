# Rocrail objects in niceRoc

Use this guide when deciding what to store in a yard template and what to configure after placing it. The field names below follow the [Rocrail XML wrapper reference](https://www.rocrail-wiki.net/rocrail-snapshot/rocrail/wrapper-en.html). The [object index](https://www.rocrail-wiki.net/rocrail-snapshot/rocrail/wrapper-en-index.html) distinguishes blocks, feedback events, staging blocks, routes and their child elements. The reference tracks a development snapshot. Verify the values in your installed version before using them.

## Choose a yard model

A niceRoc yard expands to ordinary blocks (`bk`), sensors (`fb`), track (`tk`) and turnouts (`sw`). Two blocks on a long track have distinct IDs, lengths, events and reservations. Rocrail also has a dedicated staging block (`sb`) with section children. The generator does not create that structure or a motorised selection table. Existing specialised structures remain in full-plan XML.

For a two-way storage track, create a block template, enable the two end sensors and choose **Both directions** under **Sensor events**. Add the middle sensor if it has a separate occupancy input. Enter the usable length in the same unit as your rolling stock. For an example timed stop, choose **Wait → Yes**, **Wait mode → Fixed** and **Fixed wait → 35**. Save the template. In **Build a yard**, choose this template before making any yard-specific overrides. Switching the source reloads its values. Overrides apply to every generated block, including both halves of doubled tracks. Edit individual exceptions after placement.

## Sensor links and events

A sensor's `blockid` associates it with a block. The block's child `fbevent` records specify how Rocrail should interpret a report. The generated pair uses the two outside detectors. The middle detector has no automatic stopping action. The identifiers follow the block on rotation or mirroring.

| Arrival at block | Sensor for `enter` | Sensor for `in` | `from` and `byroute` |
| --- | --- | --- | --- |
| Plus end, marked + | B-01-entry | B-01-exit | `all` |
| Minus end | B-01-exit | B-01-entry | `all-reverse` |

**Block links only** keeps legacy behaviour and creates no events. **+ → −** creates the first row only. **Both directions** creates both rows. A preferred direction arrow is a separate choice. Events alone do not create routes, set decoder addresses or reserve channels. Check sensor locations and braking distances independently.

Double-click a placed block to reassign sensors. A route-specific event keeps its other attributes when you change the sensor. Configure special actions such as `enter2in`, route-specific overrides, braking setup and timer selection in RocView. The simple generator never infers a timed stop from one detector.

## Reusable block settings

The block editor, block template and yard dialog share 27 XML attributes. **Default** displays the wrapper value and omits the attribute on new blocks. Clearing an optional value in the editor removes that explicit override. Unedited fields and unrelated children remain intact in full-plan XML. The server may apply other settings, including locomotive and route preferences.

| Group | XML attributes | Practical meaning |
| --- | --- | --- |
| Operation | `type`, `manual`, `terminalstation`, `allowchgdir` | Category, automatic selection, reversal on arrival and permission to change direction. Choose terminal behaviour deliberately, including for stub tracks. |
| Train selection | `electrified`, `commuter`, `minlen`, `maxweight` | Electric traction, commuter eligibility, minimum train length and weight limit. The physical block length is `len`. Drawing width and `smallsymbol` affect the diagram. |
| Waiting | `wait`, `waitmode`, `waittime`, `minwaittime`, `maxwaittime` | Waiting permission, mode, fixed duration and random bounds in seconds. Zero and an omitted attribute can mean different things. |
| Sides and departure | `waitside`, `waittimeMin`, `minwaittimeMin`, `maxwaittimeMin`, `departdelay` | Both sides, one side or separate timing. The capitalised suffix Min means the minus side. Departure delay is in seconds. |
| Speed | `maxkmh`, `speed`, `speedpercent`, `stopspeed`, `stopspeedpercent`, `exitspeed`, `exitspeedpercent` | Layout speed limit and separate arrival, stopping approach and departure presets. Choose Percent to use the corresponding 0–100 value. |
| Event timers | `evttimer`, `evttimer2` | Delays in milliseconds. An event must select the appropriate timer. |

## Configure individual objects

Hover over a field, focus it with the keyboard or tap it to see its help. Values stored as IDs are never translated.

| Object | Available properties and boundaries |
| --- | --- |
| Block `bk` | ID, orientation, description, length, drawing size, settings above, sensor assignments and normal/reverse home signals (`signal`, `signalR`). Signal references belong to individual blocks. Live occupancy, locomotive IDs, actions and permission lists stay outside templates. |
| Sensor `fb` | ID, orientation, block, description, interface, bus, address and `timer`. The latter delays release in units of 100 ms. A module channel in the project is a planning reservation. |
| Turnout `sw` | ID, orientation, block, description, interface, bus, decoder address and port. Three-way turnouts and double slips expose a second pair. Reopen after changing type. Check the station-specific address format. |
| Signal `sg` | ID, orientation, block, description, interface, bus, light or semaphore, aspect count and up to four address/port pairs. Configure detailed aspect patterns in RocView. |
| Track `tk` and text `tx` | Track type, direction and block link, or text content, size, grid footprint and alignment. |
| Route `st` | Use the Routes tab for direct paths and simple switch commands. Preserve complex conditions and actions in RocView. |

The editor uses ordinary plan XML for placed settings. Save library JSON separately to reuse definitions and use a `.niceroc` project to keep module assignments and detection lengths. Older template readers can discard new optional settings. Retain the original library when switching versions.

Applied module ranges fill sensor `addr` or the first output `addr1` and optionally `port1`. A positive port count groups outputs by decoder with ports numbered from one. Zero advances the address per channel. Range checks compare like module types on the same interface and bus. Review station-specific address formats before use.

## Verification boundary

A separate virtual server test retained a block length of 240, sensor addresses 101–103 and all four directional enter/in events in both the saved plan and the RocWeb snapshot. The section split, clearance and braking guides stay in niceRoc.

The event pattern was checked against the installed Rocrail demo and a synthetic paired yard. A virtual server retained 15 blocks, 45 sensors and 60 event assignments through a save and a RocWeb snapshot. The test compared event IDs, directions and actions and checked fixed wait and percentage arrival settings. It did not simulate train movements, validate physical wiring or check every combination of options.
