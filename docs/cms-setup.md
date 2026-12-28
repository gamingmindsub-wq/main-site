# Game manager: setup and daily use

The website stays a set of plain files on Vercel. Supabase holds the list of games. Each page loads that list and
adjusts itself. The game manager is at `/admin/` on the same website, so there is nothing else to host.

## 1. Set up Supabase (once)

1. Create a project at supabase.com and pick a region close to your visitors.
2. Open **SQL Editor**, paste all of `supabase/migrations/20261228000000_games_cms.sql` and press Run.
3. Do the same with `supabase/seed.sql`. This adds the 114 games and 10 categories.
   To check: `select count(*) from games;` should say 114.
4. Open **Authentication > Sign In / Providers** and turn **off** "Allow new users to sign up".
5. Open **Authentication > Users > Add user**, and create your own login with a long password.
6. Back in **SQL Editor**, make that login an administrator (use your own address):

   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

   To remove an administrator later, delete their row from `admin_users`. It works at once.

## 2. Connect the website (once)

In Vercel open **Project > Settings > Environment Variables** and add these for Production:

| Name | Where to find it |
| --- | --- |
| `SUPABASE_URL` | Supabase > Project Settings > Data API > Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys > Publishable key |

Then choose **Deployments > Redeploy**. Both values are public. The Google IDs are already in the project. Never enter a secret or `service_role` key: the
build stops if you do. If you use a custom Supabase domain, add it next to `https://*.supabase.co` in `vercel.json`.

Vercel runs `node tools/build.mjs`, which copies the site into `dist/` and writes the settings into
`assets/js/config.js` there. Without the variables, the site works on its own, without the database.

On this PC: copy `.env.example` to `.env`, fill it in, run `node --env-file=.env tools/build.mjs`, and serve `dist/`.

## 3. Daily use

| You want to | Do this |
| --- | --- |
| Hide a game for now | **Unpublish** (becomes a draft) or **Disable** |
| Bring back a disabled game | **Enable**, then **Publish** |
| Move a game up in its lists | Edit > Order: lower numbers come first. All games start at 100, which keeps today's order |
| Put a game on the home page | The star, or **Featured Games** |

Visitors see a change within about a minute, on their next page. The page of a hidden game says it is not available.

## 4. Adding a new game

Game code is never uploaded in the game manager. It goes through the project, so it can be checked first.

1. Add `assets/js/games/my-game.js`. It must call `GML.register('my-game', ...)`.
2. Copy an existing page to `games/my-game.html` and change its texts, links and `data-play="my-game"`.
3. If you like, add a preview clip at `assets/preview/my-game.mp4`.
4. Commit and push. Vercel deploys it.
5. In the game manager choose **Add New Game**, upload the picture and press **Check files**.
6. Set the status to Published. Publishing is refused until both files are live and match each other.

Between steps 4 and 6 the page says the game is not available. For search engines, also add the page to `sitemap.xml`
and a card to `games.html`; `node tools/inventory.mjs --check` tells you if a game is missing there.

## Good to know

- **The website shows changes with JavaScript.** Google reads those, but link previews on social media use the text in
  the HTML file. After changing an SEO title, change it in the page file too if previews matter.
- An unpublished game's page asks search engines not to list it. Its address stays in `sitemap.xml`, and names mentioned in
  running text on other pages stay too. The page and script files can still be reached by someone who knows the address.
- If Supabase is down, visitors get the last list their browser saw, or the page as it was built. A game hidden
  recently can show up again during that time for new visitors.
- If no game at all is published, the site treats that as a setup mistake and shows its built-in list.
- A new category gets a button on the games page. A page of its own is a file you add to the project.
- Uploaded pictures are checked, cropped to 4:3 and redrawn as JPG in the browser. The storage bucket itself only takes
  JPG, PNG and WebP up to 2 MB, and only from administrators.
