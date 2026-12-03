# HCDD440 Capstone Project

## Project overview

Rulebook is a browser-based demo for managing D&D 5e rulesets, house rules, campaign invites, GM rulings, and dice rolls. Most of the user interface and application logic currently lives in one file: [`index.html`](index.html).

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

Rulesets (rules, house rules, rulings, invite codes, players, and cover photos) are stored in MongoDB Atlas, in the `rulebook` database's `rulesets` collection. The page talks to the database only through `/api/rulesets`; the connection string never reaches the browser.

- On page load, `loadCloud()` in `index.html` fetches every ruleset from the API. The database's copies replace the browser's copies.
- Every `save()` also calls `syncRulesets()`, which sends any changed ruleset with `PUT` and any removed one with `DELETE`.
- If the API can't be reached, for example when `index.html` is opened straight from a folder, the app falls back to `localStorage` (`rulebook-v1`) as before.

### Accounts

Accounts are stored in the `users` collection as `{ email, name, passwordHash, createdAt }`.

- **Passwords are never stored as typed.** Each one gets a random salt and is hashed with scrypt on the server, so the database holds only `scrypt$<salt>$<hash>`. Nobody, including us, can read a password back out of it.
- **Logging in** checks the typed password against that hash. A wrong email and a wrong password get the same message, so the form doesn't reveal who has an account.
- **Sessions:** a successful sign-up or log-in returns a random token. The browser keeps it in `localStorage` (`rulebook-token`) and sends it with every save. The database keeps only a SHA-256 of the token in the `sessions` collection, which expires after 30 days. Logging out deletes it.
- **Ruleset permissions:** saving or deleting a ruleset requires a valid login. The GM who created a ruleset (`ownerEmail`) can change anything in it; other users can only change its player list, which is how joining and leaving work. Rulesets with no `ownerEmail`, such as the seeded sample, can be edited by any logged-in user.

- **Joined campaigns and dice presets** are saved on the user's document (`joined` and `presets` fields) through `/api/profile`, so they follow the account to any device. They load after log-in and save with every `save()`.

Display settings (theme, highlight toggle, last dice tray setup) still live only in the browser's `localStorage`. If the API can't be reached, sign-in falls back to the old browser-only demo accounts.

## Running it with the database

1. In Atlas, create a database user and allow network access from `0.0.0.0/0` (Vercel has no fixed IP addresses).
2. Create a `.env` file in the project folder (it is ignored by Git):
   ```
   MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/?retryWrites=true&w=majority
   ```
3. `npm install`, then `npm run seed` to load the official rules, conditions, terms, and the sample Emberfall campaign.
4. `npm run dev` (runs `vercel dev`) and open http://localhost:3000. Live Server or opening the file directly cannot run the `/api` function.
5. For the deployed site, add the same `MONGODB_URI` under Vercel → Project → Settings → Environment Variables, then redeploy.

## Suggested reading order

For a first pass through the implementation, follow this path:

1. [`#root` and the main script](index.html#L495)
2. [Application state and routes](index.html#L767)
3. [Page templates](index.html#L1041)
4. [`render()`](index.html#L1344)
5. [`bind()` and its event handlers](index.html#L1373)
