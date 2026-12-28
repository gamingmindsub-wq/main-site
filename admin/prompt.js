/* The text behind "Copy prompt" on the Add New Game page. It tells an AI how to write a game that passes the upload test.
   Keep it in step with assets/js/engine.js, assets/js/kit.js and the FORBIDDEN list in admin.js.
   tests/browser.test.mjs uploads the example below, so a mistake in it shows up there. */
window.GML_PROMPT = ({ idea, names, categories }) => `You are writing one browser game for my website, Gaming Mind Labs. Give me a single JavaScript file that I upload as it is. My website already has the game window, the score display, pause, sound, restart and the page around the game. You only write the game.

THE GAME I WANT
${idea || 'Choose a fresh, simple idea that is fun within ten seconds and fits a phone screen. Tell me in one sentence what you chose.'}

RULES FOR THE IDEA
- It must be original: your own name, characters and world. Do not use names, characters or levels of existing games, films or brands.
- It starts very easy and gets harder with time or score. The first minute must be friendly.
- One round should be playable in one to five minutes, and the player should want one more go.
- It must work with a finger on a phone and with a mouse and keyboard on a computer.
- It must suit all ages: no blood, gambling, alcohol or scary content.
- These names are taken, so choose another one: ${names.join(', ')}.

HOW THE FILE MUST LOOK
- One plain JavaScript file. No HTML, no CSS, no imports, no libraries, no TypeScript.
- It calls GML.register exactly once: GML.register('my-game', { title, hint, create(api) }).
- 'my-game' is the game's name in small letters, numbers and single dashes. Name the file the same: my-game.js.
- title is the name players see. hint is one short sentence that says how to play. Both are plain text.
- Everything else stays inside create(api). Do not make global variables.
- The file must be smaller than 1 MB.

WHAT create(api) RETURNS
An object with these functions. Only start, step and draw are always needed.
- start(): begins a new round. It is called more than once, also for "Play again", so reset everything here.
- step(dt): moves the game on. dt is seconds since the last frame, at most 0.034. Multiply every speed by dt. It is not called while the game is paused.
- draw(ctx): draws the whole picture with canvas 2D. Fill the whole area first. Never change the game here.
- tap(x, y): a finger or mouse press. If there is no dir function, the space bar also calls it.
- move(x, y): the finger or mouse moves. up(x, y): the finger is lifted.
- dir(d): 'left', 'right', 'up' or 'down', from arrow keys, WASD or a swipe. Swipes only work when there is no tap function.
- key(k): any other key, for example ' ' or 'Enter'. The keys P and Escape belong to the website.
- calm: true if the game needs no 3-2-1 countdown, such as a puzzle.

WHAT api GIVES YOU
- api.W and api.H: the size of the playing area in game units, at least 360 by 560. It can be tall (phone) or wide (computer) and can change at any moment, so work out positions from api.W and api.H and never assume a fixed size. x, y and ctx already use these units.
- api.add(points) adds to the score. api.score(total) sets it. The score starts at 0 and must never be negative.
- api.over('One short sentence about the round.') ends the round. The website then shows the score and "Play again".
- api.sfx(name) plays a sound: 'tap', 'good', 'perfect', 'bad', 'flip' or 'win'. There are no other sounds.
- api.held is a Set with 'left', 'right', 'up', 'down' and 'space' while those keys are down. api.fingers is a Map of the places being pressed, each { x, y }.
- api.touch is true on a phone or tablet. api.pad() returns { left, right, up } from keys or on-screen buttons, and api.drawPad(ctx) draws those buttons on touch screens.

HELPERS YOU MAY USE
- GML.ui.text(ctx, text, x, y, size, color, align), GML.ui.wrap(ctx, text, x, y, width, size, color), GML.ui.box(ctx, x, y, w, h, radius, color)
- GML.ui.btn(ctx, { x, y, w, h, t: 'Label' }, background, color) draws a button. GML.ui.on(button, x, y) tells if a point is on it.
- GML.kit.disc(ctx, x, y, radius, color), GML.kit.oval(ctx, x, y, a, b, color, turn), GML.kit.poly(ctx, [[x, y], ...], color), GML.kit.line(ctx, [[x, y], ...], width, color)
- GML.kit.sky(ctx, api, topColor, bottomColor) fills the background. GML.kit.hearts(ctx, lives, max) shows lives at the top left.
- GML.kit.r(a, b) random number, GML.kit.int(a, b) random whole number, GML.kit.pick(list), GML.kit.shuffle(list), GML.kit.clamp(value, min, max)
- const fx = GML.kit.fx() for small effects: fx.burst(x, y, color), fx.say(x, y, 'text'), fx.step(dt), fx.draw(ctx)
- GML.kit.load('my-game', { coins: 0 }) and GML.kit.save('my-game', data) keep progress between visits. Use them only if the game has something to continue. The best score is kept for you.

THE UPLOAD IS REFUSED IF THE FILE CONTAINS
- fetch, XMLHttpRequest, WebSocket, EventSource, sendBeacon or importScripts
- localStorage, sessionStorage, indexedDB or document.cookie (use GML.kit.save)
- import, eval or new Function, also when the word import is only part of a text
- any web address (http or https), script tags or iframes
- window.open, or variables called top, parent or opener that are used with a dot
Also do not use setTimeout, setInterval, requestAnimationFrame, alert or your own event listeners. Count time in step(dt), or the game will run on while it is paused. Do not load pictures, fonts or sounds. Draw everything with shapes.

HOW IT SHOULD LOOK AND FEEL
- Colorful and clean, with a clear background, a main character with some life in it, and small movements everywhere.
- Every action gets an answer at once: a sound, a small burst, a bounce.
- Big, readable text and targets of at least 44 units, so they work with a thumb.
- Keep the top 50 units free of important things, and keep anything the player must see away from the edges.
- The first three seconds must already look good, because the website takes the game's picture then.

A SMALL WORKING EXAMPLE OF THE FORMAT (do not copy the game, only the structure)
GML.register('pond-hop', {
  title: 'Pond Hop',
  hint: 'Tap when the frog is over a leaf.',
  create(api) {
    const K = GML.kit, U = GML.ui;
    let t, x, leaf, lives, speed, fx;
    const place = () => { leaf = K.r(70, api.W - 70); };
    return {
      start() { t = 0; x = 60; lives = 3; speed = 110; fx = K.fx(); place(); },
      step(dt) {
        t += dt; fx.step(dt);
        x = api.W / 2 + Math.sin(t * speed / 90) * (api.W / 2 - 50);
      },
      tap() {
        const y = api.H * .7;
        if (Math.abs(x - leaf) < 46) { api.add(1); api.sfx('good'); fx.burst(x, y, '#ffd43b'); speed = Math.min(300, speed + 6); place(); }
        else { lives--; api.sfx('bad'); fx.say(x, y - 50, 'Splash!'); if (!lives) api.over('The frog needs a towel.'); }
      },
      draw(ctx) {
        const y = api.H * .7;
        K.sky(ctx, api, '#8fd8f0', '#2f7fa8');
        K.oval(ctx, leaf, y + 18, 52, 18, '#4caf50');
        K.disc(ctx, x, y - 14 + Math.sin(t * 8) * 4, 22, '#8bd450');
        K.disc(ctx, x - 8, y - 32, 6, '#fff'); K.disc(ctx, x + 8, y - 32, 6, '#fff');
        K.disc(ctx, x - 8, y - 32, 3, '#222'); K.disc(ctx, x + 8, y - 32, 3, '#222');
        fx.draw(ctx); K.hearts(ctx, lives); U.text(ctx, 'Tap over the leaf', api.W / 2, api.H * .9, 20, '#fff');
      }
    };
  }
});

BEFORE YOU ANSWER, CHECK
1. Does start() reset everything, and does it work when it is called twice in a row?
2. Does it work at 360 by 560 and at 1000 by 560 units?
3. Can a beginner get points within ten seconds, and can the round really end?
4. Is nothing from the refused list in the file?

YOUR ANSWER
First the complete file in one code block, with nothing left out and no placeholders. Then these lines, which I fill in on my website:
- Title:
- Description: two or three sentences, for the top of the game page
- Type of game: two or three words, such as Endless runner
- Category: one of ${categories.join('; ')}
- SEO title: up to 60 characters
- SEO description: up to 155 characters
`;
