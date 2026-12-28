# Google Analytics 4: setup and testing

## 1. The property

Already connected: Tag Manager container `GTM-T24S76WS`, which sends to the Analytics property `G-KXB51Q81DP`. Both IDs
are in `assets/js/config.js`. `GA4_MEASUREMENT_ID` and `GTM_CONTAINER_ID` in Vercel replace them, if you ever need others.

Check these settings in Google Analytics > **Admin**:

1. **Data collection and modification > Data collection**: turn **off** "User-provided data collection". The container is
   set to look for email addresses, phone numbers and postal addresses on the page.
2. In the same place, leave Google signals off.
3. **Data streams > your stream > Enhanced measurement**: turn **off** "Form interactions", and under Page views >
   Advanced settings "Page changes based on browser history events". The site does not need either.

Do not add a second GA4 tag for the same property inside Tag Manager: every page view would count twice.

## 2. Custom dimensions and metrics

**Admin > Custom definitions**. The scope is **Event** for all of them.

| Kind | Name | Event parameter | Unit |
| --- | --- | --- | --- |
| Dimension | Game ID | `game_id` | |
| Dimension | Game name | `game_name` | |
| Dimension | Game category | `game_category` | |
| Dimension | Device type | `device_type` | |
| Metric | Play time | `duration_seconds` | Seconds |
| Metric | Score | `score` | Standard |

Do not register `play_session_id`: it has a new value for every opened game, and GA4 handles that badly in reports.
It is there for BigQuery exports.

## 3. What is sent

| Event | When | Extra |
| --- | --- | --- |
| `page_view` | Once per page | |
| `game_card_click` | A game card is clicked | |
| `game_open` | The game window opens | |
| `game_start` | Each round starts, also "Play again" (when the 3-2-1 begins) | |
| `game_pause` | Paused by button, key, or switching away | `duration_seconds`, `score` |
| `game_resume` | Continue | |
| `game_over` | The round ends | `duration_seconds`, `score` |
| `game_exit` | The window closes, another game opens, or the page is left | `duration_seconds` of all rounds, `score` |

Every game event has `game_id`, `game_name`, `game_category` and `device_type`. All but the card click also have
`play_session_id`, a random value for one opened game. Time spent paused is not counted. `game_favorite` is not there
because the site has no favorites.

## 4. Privacy

- Every visitor is asked first. Google's script is not loaded until they choose "Enable cookies".
- A browser that sends Global Privacy Control is never asked and never counted.
- The question is asked once. "Change my choice" on the privacy page is the only place to change the answer. Choosing no also removes the cookies.
- **Kids' games are not counted at all**, on their own pages or from other lists. Rules for children's sites (such as
  COPPA in the US) are strict about tracking, and your privacy page already keeps ads off those pages. Ask a lawyer
  before changing this. It is decided by the two `'kids'` checks in `assets/js/analytics.js`.
- Only campaign labels (`utm_...`) are kept from page addresses, in case a link ever carries an email address.
- This question covers Analytics only. AdSense needs its own consent message for visitors in the EEA, UK and Switzerland:
  AdSense > **Privacy & messaging**.

## 5. Test it

1. Open `https://www.gamingmindlabs.com/games.html?ga_debug=1` and choose Enable cookies. An ad blocker must be off.
2. In GA4 open **Admin > DebugView**. (Tag Manager's **Preview** button works too.)
3. Click a card, play, pause, continue, lose, and close the game. The events appear in that order within seconds.
   Debug mode lasts for that page only, so stay on it.
4. Normal reports take up to 48 hours to fill.
