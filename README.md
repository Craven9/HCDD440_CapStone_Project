# HCDD440 Capstone Project

## Project overview

Rulebook is a browser-based demo for managing D&D 5e rulesets, house rules, campaign invites, GM rulings, and dice rolls. MongoDB Atlas stores shared rulesets and account data; Vercel serverless functions provide the API. Most of the user interface and application logic currently lives in one file: [`index.html`](index.html).

HCDD 440 Capstone Classwork final presentation slides:
https://docs.google.com/presentation/d/1fB4UnhaOGrtpUsKOplxqbb0fW-QedEy4QsF4l9b7N6o/edit?usp=sharing

## Project files

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | The complete demo interface: styles, page templates, application state, navigation, and event handlers. |
| [`seed-data.json`](seed-data.json) | Starting rules, conditions, terms, and sample campaign data for MongoDB seeding. |
| [`seed.js`](seed.js) | Loads `seed-data.json` into MongoDB. It requires `MONGODB_URI` in the environment. |
| [`api/auth.js`](api/auth.js) | Vercel serverless function at `/api/auth`: sign up, log in, demo login, and log out. |
| [`lib/auth.js`](lib/auth.js) | Password hashing (scrypt, from Node's built-in `crypto`) and login sessions. |
| [`api/profile.js`](api/profile.js) | Vercel serverless function at `/api/profile`: each account's joined campaigns and dice presets. |
| [`api/rulesets.js`](api/rulesets.js) | Vercel serverless function at `/api/rulesets`. Reads, saves, and deletes rulesets in MongoDB. |
| [`lib/db.js`](lib/db.js) | Opens one shared MongoDB connection for the API, using `MONGODB_URI`. |
| [`lib/rulesets.js`](lib/rulesets.js) | Converts rulesets between the shape `index.html` uses and the shape stored in MongoDB. |
| [`package.json`](package.json) | Lists the Node.js dependencies used by the API and the seed script. |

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

The API connects to the `rulebook` database in MongoDB Atlas using the server-side `MONGODB_URI` environment variable. The connection string is never sent to the browser. The database contains these collections:

| Collection | Contents |
| --- | --- |
| `rulesets` | Campaign rulesets, including house rules, GM rulings, invite codes, players, and cover photos. |
| `users` | Account email, display name, password hash, and account-specific joined campaigns and dice presets. |
| `sessions` | Hashed login tokens and their expiration dates. |
| `officialRules`, `conditions`, `terms` | Reference data loaded by the seed script. |

The browser currently reads and writes shared rulesets through `/api/rulesets`, account and session actions through `/api/auth`, and account-specific joined campaigns and dice presets through `/api/profile`. The reference collections are initialized by `npm run seed`; the page's built-in reference content remains in `index.html`.

On startup, `loadCloud()` fetches rulesets from MongoDB. Those rulesets are combined with any local-only rulesets on the browser's first cloud sync. Subsequent saves send changed rulesets with `PUT` and removed rulesets with `DELETE`. If the API is unavailable (for example, when opening `index.html` directly from a folder), the app continues using browser `localStorage` (`rulebook-v1`). Changes made while offline remain browser-local and are not shared with MongoDB.

### API routes

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/rulesets` | `GET`, `PUT`, `DELETE` | List rulesets; create or update a ruleset; delete a ruleset. `PUT` and `DELETE` require a login. |
| `/api/auth` | `POST` | Sign up (`action: "signup"`), log in (`"login"`), start a demo session (`"demo"`), or log out (`"logout"`). |
| `/api/profile` | `GET`, `PUT` | Load or save the logged-in user's joined campaign IDs and dice presets. Requires a login. |

### Accounts

Accounts are stored in the `users` collection as `{ email, name, passwordHash, createdAt }`.

- **Passwords are never stored as typed.** Each one gets a random salt and is hashed with scrypt on the server, so the database holds only `scrypt$<salt>$<hash>`. Nobody, including us, can read a password back out of it.
- **Logging in** checks the typed password against that hash. A wrong email and a wrong password get the same message, so the form doesn't reveal who has an account.
- **Sessions:** a successful sign-up or log-in returns a random token. The browser keeps it in `localStorage` (`rulebook-token`) and sends it with every save. The database keeps only a SHA-256 of the token in the `sessions` collection, which expires after 30 days. Logging out deletes it.
- **Ruleset permissions:** saving or deleting a ruleset requires a valid login. The GM who created a ruleset (`ownerEmail`) can change anything in it; other users can only change its player list, which is how joining and leaving work. Rulesets with no `ownerEmail`, such as the seeded sample, can be edited by any logged-in user.

- **Joined campaigns and dice presets** are saved on the user's document (`joined` and `presets` fields) through `/api/profile`, so they follow the account to any device. They load after log-in and save with every `save()`.

Display settings (language, theme, highlight toggle, and last dice tray setup) still live only in the browser's `localStorage`. Choose English or Simplified Chinese from the language selector in the top bar. The interface labels are translated, while campaign names and user-authored rules stay in the language they were entered in. If the API can't be reached, sign-in falls back to the old browser-only demo accounts.

## Running it with the database

Requirements: Node.js 20 or newer, an Atlas cluster, and the Vercel CLI (`npm install -g vercel`) for local API development.

1. In Atlas, create a database user with a strong password and grant it access to the project database. Configure Atlas Network Access so the app's host can reach the cluster. Vercel functions do not have fixed outbound IP addresses; if you allow `0.0.0.0/0`, use a strong database password and restrict the database user's permissions.
2. Create a `.env` file in the project folder (`.env` is ignored by Git):
   ```
   MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/?retryWrites=true&w=majority
   ```
   Replace the placeholders with your Atlas connection details. Keep this value private and do not commit it.
3. Run `npm install` to install the MongoDB driver and other project dependencies.
4. Run `npm run seed` to load the official rules, conditions, terms, and sample Emberfall campaign into the `rulebook` database. The script can be run again: reference collections are replaced and the sample campaign is updated rather than duplicated.
5. Run `npm run dev` and open http://localhost:3000. This starts `vercel dev`, which serves the site and `/api` functions together. Live Server or opening the file directly cannot run the API.
6. For deployment, add `MONGODB_URI` in Vercel → Project → Settings → Environment Variables for the environments you use, then redeploy. Do not put the connection string in `index.html` or any client-side file.

## Suggested reading order

For a first pass through the implementation, follow this path:

1. [`#root` and the main script](index.html#L495)
2. [Application state and routes](index.html#L767)
3. [Page templates](index.html#L1041)
4. [`render()`](index.html#L1344)
5. [`bind()` and its event handlers](index.html#L1373)
