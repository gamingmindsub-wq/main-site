# Testing report, 28 December 2026

Run on Windows 11 with Chrome and Node 26. 31 automated tests, all passing.

| Area | What was checked | Result |
| --- | --- | --- |
| Inventory | 114 pages, 114 scripts, pictures, preview clips, names and categories match each other | Pass, 0 problems |
| Games | All 114 opened from their own page, drew a picture, took taps and keys, paused, resumed and closed | Pass, no errors |
| Import | 114 games, 10 categories, 10 featured. Running it twice changes nothing | Pass |
| Database rules | Visitors read published games and public columns only. Visitors and ordinary accounts cannot write. Administrators can, but cannot add administrators | Pass |
| Bad values | Outside addresses, `javascript:` links, SVG uploads, duplicate slugs and incomplete published games are refused | Pass |
| Lists | With everything published, the lists on 13 pages (home, all games, 10 categories, one game page) are identical to the original HTML | Pass |
| Publish and unpublish | Hidden games leave lists, search, featured, the home page demo, "Try next" and their own page, and come back | Pass |
| Database down or empty | Pages keep working and games still open | Pass |
| Sign-in | Wrong password and non-administrators are refused. Rights removed during a session stop changes at once | Pass |
| Pictures | A fake JPG is refused. A real one is resized and shown on the site. Old pictures are removed | Pass |
| Analytics | Nothing before yes, after no, with Global Privacy Control, or for kids' games. Each event sent once, in order. A broken tag does not affect a game | Pass |
| Layout | Four public pages and all six admin screens at phone size have no sideways scrolling | Pass |

| Uploads | Seven kinds of bad script refused. The test frame cannot reach storage, cookies or the dashboard. An uploaded game gets a page, a card and a picture, and can be updated | Pass |
| Accounts | Guest message, sign-up inside a game with the score kept, second device, old browser scores moved over, log out, delete account. No scores left in the browser | Pass |
| Administrators | Asking for access, letting in, removing, switches | Pass |
| Kids | No sign-up message, no analytics | Pass |

## Not tested yet, because it needs your accounts

- Changes on the real Supabase project. Reading works there and visitors were refused every change, but signing in and
  editing were only tested locally, with a real Postgres database with this project's migration, behind a small stand-in
  for Supabase's web API. File size and type limits are enforced by Supabase Storage itself and were only checked as settings.
- Events arriving in Google Analytics. The real container `GTM-T24S76WS` was loaded and its hits read on this PC
  (`tests/gtm.probe.mjs`): right property, each event once, cleaned addresses, nothing personal. They were not sent on.
- Logging in through Google, LinkedIn and Facebook, and the emails, which need your keys and an email service.
- Uploading a script to the real storage.
- Safari and Firefox.

After setup, check these by hand: sign in, unpublish a game and look at the site, upload a picture, and follow part 5 of
`analytics-setup.md`.

## Run the tests again

```powershell
cd tests; npm install
npm test
```

## Added 29 December 2026

| Area | What was checked |
| --- | --- |
| Profiles | Sign-up with phone number, wrong numbers refused, saving and changing the profile, new password, menu, other players' profiles closed |
| Preview videos | Add, replace and remove in the dashboard, hover on a computer, automatic on a phone. All 114 files in storage are identical to the originals |
| Dashboard on a phone | All nine screens at 375 px: no sideways scrolling, every control at least 44 px high |
| Games on other devices | `DEVICE=phone`, `small`, `wide`, `tablet` and `ENGINE=webkit` (Safari) or `firefox` for `tests/games.test.mjs`: the game fits the screen, takes touches, survives turning the phone, pauses and closes |
