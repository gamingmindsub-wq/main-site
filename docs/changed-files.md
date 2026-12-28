# Changed and new files

No game script was changed.

## Changed

| File | Change |
| --- | --- |
| `assets/js/engine.js` | Announces open, start, pause, resume, over and exit. Skips hidden games in "Try next" |
| `assets/js/site.js` | Search and filter also cover cards added later. Loads the three scripts below |
| `assets/css/style.css` | Styles for the visit question and the "not available" page |
| `privacy.html` | Describes Google Analytics and Supabase |
| `vercel.json` | Build command, and security headers for `/admin/` |
| `.gitignore`, `.vercelignore` | Keep local settings, tests and build output out |

## New

| File | Purpose |
| --- | --- |
| `assets/js/config.js` | Public settings for the database and Google |
| `assets/js/catalog.js` | Keeps pages in step with the database |
| `assets/js/analytics.js` | Google Analytics events and the visit question |
| `admin/` | Game manager, with an unchanged copy of supabase-js 2.121.0 |
| `supabase/migrations/20261228000000_games_cms.sql` | Tables, indexes, rules and picture storage |
| `supabase/seed.sql` | The first import |
| `tools/build.mjs` | Builds `dist/` for hosting |
| `tools/inventory.mjs` | Checks every game, writes the inventory and the seed |
| `tests/` | Automated tests |
| `.env.example` | Names of the settings |
| `docs/` | These guides and `game-inventory.csv` |

The `games` table has two fields beyond your list: `card_label` (the small text on each card, used by search) and
`second_category` (Tea Cart Drift is in both Arcade and Racing).

## Added with player accounts and uploads

| File | Purpose |
| --- | --- |
| `login.html`, `signup.html`, `account.html` | The account pages |
| `assets/js/account.js` | Login, sign-up, messages to guests, saving progress to the account |
| `game.html` | The shared page of uploaded games |
| `game-test.html`, `assets/js/game-test.js` | The sealed test of an uploaded script |
| `assets/js/vendor/supabase.js` | Moved here from `admin/vendor` |
| `supabase/migrations/20261228100000_players_and_uploads.sql` | Progress, switches, player list, script storage |
| `docs/accounts-setup.md` | Setup guide |

Also changed: `engine.js` and `kit.js` (scores and progress go through one place), `site.js`, `catalog.js`, `analytics.js`, the
dashboard, and the texts about saving on the about, support, privacy, terms, home, simulation and kids' pages.

## Profiles and preview videos (29 December 2026)

New: `assets/js/countries.js`, `supabase/migrations/20261229000000_profiles_and_previews.sql`. The videos moved from `assets/preview` to
the Supabase bucket `game-previews`; game pages get the address of their clip from the database. `/games` and other addresses
without `.html` now lead to the right page.

## New look (29 December 2026)

Every page has a new footer and a shorter header menu, set in the HTML. The dark look is in `assets/css/style.css`; the colors
are at the top of that file. `assets/img/logo-light.png` is the logo for dark backgrounds. The home page ends with a sign-up
banner. `login.html` and `signup.html` have a picture side and a form side; the form itself is in `assets/js/account.js`.
