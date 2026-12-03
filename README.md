# HCDD440 Capstone Project

## Project overview

Rulebook is a browser-based demo for managing D&D 5e rulesets, house rules, campaign invites, GM rulings, and dice rolls. Most of the user interface and application logic currently lives in one file: [`index.html`](index.html).

## Project files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | The complete demo interface: styles, page templates, application state, navigation, and event handlers. |
| [`seed-data.json`](seed-data.json) | Starting rules, conditions, terms, and sample campaign data for MongoDB seeding. |
| [`seed.js`](seed.js) | Loads `seed-data.json` into MongoDB. It requires `MONGODB_URI` in the environment. |
| [`package.json`](package.json) | Lists the Node.js dependencies used by the seed script. |

## Guide to `index.html`

Line links below are landmarks, not a substitute for the section headings in the source. Line numbers may change as the file is edited.

| Approx. location | Section | What to look for |
| --- | --- | --- |
| [Lines 18–492](index.html#L18) | CSS styles | Theme colors, layout, responsive rules, and component styles. |
| [Lines 495–496](index.html#L495) | App mount and script | `#root` is where JavaScript places the visible application. |
| [Around line 534](index.html#L534) | Shared visual helpers | SVG icons, decorative hexagons, and cover-photo helpers. |
| [Around line 594](index.html#L594) | Rule and reference data | Official rules, conditions, and common terms. |
| [Around lines 749–817](index.html#L749) | App data and navigation state | Sample data, saved state (`S`), temporary UI state (`V`), and route helpers. |
| [Around line 821](index.html#L821) | Dice roller logic | Dice notation parsing, rolling, and saved roll presets. |
| [Around line 879](index.html#L879) | Shared behavior helpers | Rule-change highlighting, theme handling, form helpers, and sign-in/demo screens. |
| [Around line 999](index.html#L999) | Shared layout and page templates | Sidebar, page header, and the individual page-building functions. |
| [Around line 1041](index.html#L1041) | Home and GM pages | Home screen, GM dashboard, and ruleset creation/editing. |
| [Around line 1156](index.html#L1156) | Player and reference pages | Player dashboard, campaign joining, campaign rules, and conditions/terms. |
| [Around line 1267](index.html#L1267) | Dialogs and rendering | Modal markup and `render()`, which chooses the current page and writes it into `#root`. |
| [Around line 1373](index.html#L1373) | Event handlers | `bind()` connects buttons and forms to actions such as navigation, editing, saving, and sharing. |
| [End of the script](index.html#L1502) | Startup | Applies the theme, restores a route when appropriate, and renders the app. |

## How a page is displayed

1. A page function, such as `homePage()` or `gmPage()`, returns HTML for that view.
2. `render()` selects a page function based on `V.view` and inserts its HTML into `#root`.
3. `bind()` attaches behavior to the newly rendered buttons and forms. Navigation controls use attributes such as `data-go="gm"`.
4. Navigation updates the view state and calls `render()` again.

In short: **user action → state update → render the selected page → attach its event handlers**.

## Where data is stored

The current browser demo stores its application data in `localStorage` under `rulebook-v1`; dice settings and display preferences use separate keys. This means demo data is local to that browser and is not automatically shared across users or devices.

`seed.js` is a separate MongoDB seeding script. Although it prepares sample data in MongoDB, the current `index.html` reads and writes its demo data through browser `localStorage`; do not assume the website is connected to MongoDB.

The sign-in flow is also part of the browser demo, not production authentication. Do not enter a real password.

## Suggested reading order

For a first pass through the implementation, follow this path:

1. [`#root` and the main script](index.html#L495)
2. [Application state and routes](index.html#L767)
3. [Page templates](index.html#L1041)
4. [`render()`](index.html#L1344)
5. [`bind()` and its event handlers](index.html#L1373)
