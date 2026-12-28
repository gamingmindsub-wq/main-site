# Player accounts: setup

Everything is built and switched **off**. Do part 1, then switch it on in the dashboard under **Sign-in Options**.

## 1. Email sign-up (needed first)

In Supabase:

1. **Authentication > URL Configuration**: set Site URL to `https://www.gamingmindlabs.com` and add these Redirect URLs:
   `https://www.gamingmindlabs.com/account.html` and `https://www.gamingmindlabs.com/account.html?window=1`
2. **Authentication > Sign In / Providers**: "Allow new users to sign up" must be **on**. An account gives no rights in the
   dashboard; only the people you choose under Players get in.
3. Emails. Supabase's own email service only writes to members of your Supabase team, so players would never get theirs.
   Choose one:
   - **Best:** add an email service under **Authentication > Emails > SMTP Settings** (Resend, Brevo and others have free plans).
   - **Quick start:** turn off "Confirm email" under Sign In / Providers > Email. Players can then join at once, but anyone
     can type an address that is not theirs, and "Forgot your password?" does not work until an email service is added.
4. In the same place, set the minimum password length to 8.

Then open the dashboard > **Sign-in Options** and switch on **Player accounts**.

## 2. Google, LinkedIn and Facebook (each one optional)

Each company gives you an ID and a secret. Put them in Supabase under **Authentication > Sign In / Providers**, never in the
website project. All three ask for this address:

    https://hythikgzlspoxkboerxp.supabase.co/auth/v1/callback

| | Where | What to do |
| --- | --- | --- |
| Google | console.cloud.google.com > Google Auth Platform | Create a client of type "Web application" and add the address above as an authorized redirect URI. Publish the app, or only test users can log in |
| LinkedIn | linkedin.com/developers | Create an app, add the product "Sign In with LinkedIn using OpenID Connect", and add the address under Auth. In Supabase use the provider **LinkedIn (OIDC)** |
| Facebook | developers.facebook.com | Create an app with Facebook Login, add the address under Valid OAuth Redirect URIs, allow `email`, and set the app to Live. Privacy policy: `/privacy.html`. Data deletion: `/privacy.html`, which explains how to delete an account |

Once a provider is on in Supabase, its switch in **Sign-in Options** can be turned on. The switch shows or hides the button.
To close a provider completely, turn it off in Supabase as well.

## 3. How progress is kept

| | Accounts off | Accounts on |
| --- | --- | --- |
| Guest | In the browser, as before | Until the page closes. A message asks them to sign up |
| Logged in | | In the database, on every device |

- The browser only remembers the login itself (without it, people would log in again on every page), the sound setting, the
  cookie choice and the list of games. No scores and no progress.
- Scores already in someone's browser are not lost: they move to the account at the first login and are then removed there.
- Someone who signs up in the middle of a game keeps the score they have.
- If the account already has a saved game that is further on, that one is kept.
- Children are never asked to sign up: the kids' games show no message. Accounts ask for an age of 13, or 16 where needed.

## 4. Administrators

The dashboard has no sign-up. To let someone in, they first make a player account on the website; an administrator then opens
**Players** and presses "Make administrator". Do this only for people you trust fully: an administrator can upload game scripts, and those run
on your website for every visitor. Nobody can remove themselves, so there is always one administrator.

## 5. Profiles

Name, email, phone number and password are required at sign-up. The address is optional and is filled in under **My profile**.
Someone who joins with Google, LinkedIn or Facebook is asked for the phone number on their profile page. Phone numbers are checked
for the right length only; nobody gets a text message. Phone and address are in the table `profiles`: each player can read and
change only their own, and administrators see phone and country under **Players**. They are never kept in the browser.
