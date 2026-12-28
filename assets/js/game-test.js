/* Runs a game script that is about to be uploaded, inside a sealed frame of the dashboard (game-test.html).
   The frame has no access to the site, its storage, the sign-in or the network: the server sends it with a "sandbox" policy.
   It reports to the dashboard whether the game starts, and sends a picture of it. */
(() => {
  'use strict';
  if (window === parent) return;
  const errors = [], names = [], register = GML.register;
  let info = null, done = false;
  const report = extra => { if (done) return; done = true; parent.postMessage({ gmlTest: true, errors: errors.slice(0, 5), names, ...info, ...extra }, '*'); };
  const bad = m => { errors.push(String(m).slice(0, 300)); if (!done) report({ ok: false }); else parent.postMessage({ gmlTest: true, late: true, errors: [String(m).slice(0, 300)] }, '*'); };
  addEventListener('error', e => bad(e.message + (e.lineno ? ' (line ' + e.lineno + ')' : '')));
  addEventListener('unhandledrejection', e => bad(e.reason && e.reason.message || e.reason));
  GML.register = (slug, def) => { names.push(slug); info = { title: def && def.title, hint: def && def.hint, create: typeof (def && def.create) === 'function' }; register(slug, def); };
  addEventListener('message', async e => {
    if (e.source !== parent || !e.data || typeof e.data.code !== 'string' || names.length || done) return;
    const s = document.createElement('script'); s.textContent = e.data.code; document.head.append(s);
    if (done) return;
    if (names.length !== 1 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(names[0])) return bad(names.length ? 'The file must register one game, with a name like my-game.' : 'The file does not call GML.register.');
    if (!info.create || typeof info.title !== 'string' || !info.title || typeof info.hint !== 'string') return bad('The game needs a title, a hint and create(api).');
    await GML.open(names[0]);
    const press = () => { const st = document.querySelector('.stage.on'); if (!st) return; const r = st.getBoundingClientRect(), at = { bubbles: true, pointerId: 1, clientX: r.left + r.width * (.3 + Math.random() * .4), clientY: r.top + r.height * (.3 + Math.random() * .4) }; st.dispatchEvent(new PointerEvent('pointerdown', at)); st.dispatchEvent(new PointerEvent('pointerup', at)); };
    setTimeout(press, 2300); setTimeout(press, 2700); setTimeout(press, 3100);
    setTimeout(() => {
      const c = document.querySelector('.stage canvas'), stage = document.querySelector('.stage');
      if (!stage || (!c && stage.children.length < 2)) return bad('The game did not draw anything.');
      if (c) c.toBlob(picture => report({ ok: true, picture }), 'image/jpeg', .9); else report({ ok: true });
    }, 3500);
  });
  parent.postMessage({ gmlTest: true, ready: true }, '*');
})();
