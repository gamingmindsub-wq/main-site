# Game manager: setup and daily use

The website stays a set of plain files on Vercel. Supabase holds the list of games. Each page loads that list and
adjusts itself. The game manager is at `/admin/` on the same website, so there is nothing else to host.

## 1. Set up Supabase (once)

1. Create a project at supabase.com and pick a region close to your visitors.
2. Open **SQL Editor**, paste all of `supabase/migrations/20261228000000_games_cms.sql` and press Run.
3. Do the same with `supabase/seed.sql`. This adds the 114 games and 10 categories.
   To check: `select count(*) from games;` should say 114.
4. Run the other files in `supabase/migrations` as well, in the order of their names.
5. Open **Authentication > Users > Add user**, and create your own login with a long password.
6. Back in **SQL Editor**, make that login an administrator (use your own address):

   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

   To remove an administrator later, delete their row from `admin_users`. It works at once.

## 2. Connect the website

Already done: the project address and the publishable key are in `assets/js/config.js`. Both are public values, and the
database rules decide what they can do. **Never put a secret or `service_role` key there.**

To use another project, change them there, or set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Vercel under
**Project > Settings > Environment Variables** and redeploy. A wrong value, such as a secret key, is skipped with a
warning in the build log and never published. For a custom Supabase domain, add it next to `https://*.supabase.co` in
`vercel.json`.

Vercel runs `node tools/build.mjs`, which copies the site into `dist/`. You can run the same on this PC and serve `dist/`.

## 3. Daily use

| You want to | Do this |
| --- | --- |
| Hide a game for now | **Unpublish** (becomes a draft) or **Disable** |
| Bring back a disabled game | **Enable**, then **Publish** |
| Move a game up in its lists | Edit > Order: lower numbers come first. All games start at 100, which keeps today's order |
| Put a game on the home page | The star, or **Featured Games** |

Visitors see a change within about a minute, on their next page. The page of a hidden game says it is not available.

## 4. Adding a new game

You only need the game's `.js` file. **Copy prompt** on that page gives you a text for an AI that explains exactly how to write one.

1. Choose **Add New Game** and pick the file. It is checked and then played for a few seconds in a sealed frame that cannot
   reach the website, the login or the internet.
2. If it works, the name, description, address and a picture are filled in. Change what you like, and choose a category.
3. Set the status to Published and save. The page `/games/<name>.html` is there at once, made by the shared page `game.html`.

To fix a game, open it and upload a new version. It must register the same name, so scores and progress stay.

The file must call `GML.register('my-game', { title, hint, create(api) })`, like the ones in `assets/js/games`. It is refused
when it uses the internet, browser storage, other files or web addresses. To save progress use `GML.kit.save` and
`GML.kit.load`. The checks catch mistakes; they cannot prove that code is harmless, so only upload scripts you trust.

A game can still be added to the website project instead: `assets/js/games/my-game.js` plus a page `games/my-game.html`. That
gives it its own guide texts, search data and preview clip, which is better for Google. Add such a page to `sitemap.xml`.

## 5. Game files and preview videos

**Game Files** lists the script, picture and video of every game. Each can be downloaded and replaced. A new script is tested first
and must register the same name. The first 114 games also have their files in the website project: an upload is used in place of
those, and **Original** brings the project's file back. If the database cannot be reached, visitors get the project's files.

The short clips on game cards and game pages are stored in Supabase, in the bucket `game-previews`. Manage them under
**Game Files**: play, add, replace or remove. The same can be done while adding or editing a game; the video is optional. MP4 (H.264) works on every device;
keep clips to a few seconds and under 1 MB if you can, because every visitor downloads them. Removing a video deletes the file.

On a computer a clip plays when you point at a card. On a phone or tablet the cards in view play one after the other once
scrolling stops. Data saver, a very slow connection and "reduce motion" switch this off.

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
