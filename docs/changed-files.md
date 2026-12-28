# Changed and new files

No game script, game page or other listing page was changed.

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
| `assets/js/config.js` | Public settings: the Google IDs, and the database settings once the build fills them in |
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
