// fx.js: ready-made signature effects. Load after gsap, kit-min.js and energy.js.
// Same rules as energy.js: it only adds tweens to your paused timeline, never uses timers or Math.random,
// every layer starts hidden, and positions come from K.w and K.h so one scene serves 16:9, 1:1 and 9:16.
//
// Every effect is  FX.name(tl, t, options)  and returns { el, end }. The layer stays on screen after `end`;
// remove it with  FX.out(tl, fx.el, time)  before the next one arrives.
// Pass {parent:'#someDiv'} to place a layer elsewhere, {sfx:false} to silence it, {accent:'#ff8a1f'} to recolour.
// Text is set as text, never as HTML. Use only real, confirmed names, numbers and screenshots.
(function () {
  const css = document.createElement('style');
  css.textContent = `
  .fx{position:absolute;inset:0;opacity:0;visibility:hidden;font-family:var(--f-head,var(--f-body,system-ui,sans-serif));color:#fff}
  .fx div,.fx span{box-sizing:border-box}
  .fx-a{position:absolute}
  .fx-c{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}`;
  document.head.appendChild(css);

  const u = () => Math.min(K.w, K.h) / 1080;                 // one design unit
  const px = (n) => Math.round(n * u()) + 'px';
  const accent = (o) => o.accent || '#ff8a1f';
  const q = (s) => (typeof s === 'string' ? document.querySelector(s) : s);
  const hit = (o, t, name, extra) => { if (o.sfx !== false) K.sfx(t, name, extra); };
  const el = (parent, cls, style, text) => { const e = document.createElement('div'); if (cls) e.className = cls; Object.assign(e.style, style || {}); if (text != null) e.textContent = text; parent.appendChild(e); return e; };
  const layer = (tl, t, o) => { const l = el(q(o.parent || '#cam'), 'fx'); if (o.id) l.id = o.id; tl.fromTo(l, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01, immediateRender: false }, t); return l; };
  // centre a box of w x h (design units) in the frame
  const box = (parent, w, h, style, cls) => el(parent, cls || 'fx-a', Object.assign({ left: (K.w - w * u()) / 2 + 'px', top: (K.h - h * u()) / 2 + 'px', width: px(w), height: px(h) }, style || {}));
  const fit = (h) => Math.min(1, (K.h * 0.8) / (h * u()));   // shrink tall objects on wide frames
  const media = (parent, src, style) => { const i = document.createElement('img'); i.src = src; Object.assign(i.style, { width: '100%', display: 'block' }, style || {}); parent.appendChild(i); return i; };

  const FX = {
    // three or four big lines: plain, on a tilted colour band, outline. o.lines = ['BIG','HEADLINES','STACKED']
    headlineStack(tl, t, o) {
      o = o || {}; const lines = o.lines || [], l = layer(tl, t, o);
      const col = el(l, 'fx-c', { inset: '0', left: '0', top: '0', width: '100%', height: '100%' });
      const longest = Math.max(1, ...lines.map((s) => [...s].length)), size = Math.min(190, 1500 / longest);
      lines.forEach((s, i) => {
        const style = i % 3, row = el(col, '', { fontSize: px(size), fontWeight: 900, lineHeight: 1.12, padding: `0 ${px(36)}`, margin: `${px(8)} 0`, whiteSpace: 'nowrap' }, s);
        if (style === 1) Object.assign(row.style, { background: accent(o), color: '#0b1020', borderRadius: px(18), transform: 'rotate(-2.5deg)' });
        if (style === 2) Object.assign(row.style, { color: 'transparent', webkitTextStroke: `${px(4)} ${accent(o)}` });
        const at = t + i * 0.22;
        tl.fromTo(row, { autoAlpha: 0, x: (i % 2 ? 1 : -1) * K.w, rotation: style === 1 ? -9 : 0 }, { autoAlpha: 1, x: 0, rotation: style === 1 ? -2.5 : 0, duration: 0.45, ease: 'power4.out' }, at);
        hit(o, at + 0.2, style === 1 ? 'hit' : 'whip', style === 1 ? { haptic: true } : { gain: -6 });
      });
      return { el: l, end: t + lines.length * 0.22 + 0.45 };
    },

    // an object rises out of a drawn frame. o.icon (a character or emoji) or o.image (path), o.label
    frameEscape(tl, t, o) {
      o = o || {}; const l = layer(tl, t, o), W = 760, H = 430;
      const frame = box(l, W, H, { marginTop: px(90), border: `${px(8)} solid #fff`, borderRadius: px(40) });
      const card = box(l, 380, 380, { marginTop: px(90), background: accent(o), borderRadius: px(84), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: px(230), color: '#0b1020', overflow: 'hidden', boxShadow: `0 ${px(60)} ${px(90)} rgba(0,0,0,.55)` });
      if (o.image) media(card, o.image, { height: '100%', objectFit: 'cover' }); else card.textContent = o.icon || '★';
      tl.fromTo(frame, { autoAlpha: 0, scale: 0.8 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'power3.out' }, t);
      tl.fromTo(card, { autoAlpha: 0, scale: 0.45, y: 0, rotation: 0 }, { autoAlpha: 1, scale: 0.7, duration: 0.35, ease: 'power2.out' }, t + 0.25);
      tl.to(card, { scale: 1.2, y: -190 * u(), rotation: -9, duration: 0.55, ease: 'back.out(2)' }, t + 0.75);
      hit(o, t + 0.75, 'whoosh'); hit(o, t + 1.25, 'pop');
      if (o.label) { const lab = el(l, 'fx-a', { left: '0', width: '100%', textAlign: 'center', top: (K.h / 2 + 340 * u()) + 'px', fontSize: px(60), fontWeight: 800 }, o.label); tl.fromTo(lab, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.3 }, t + 1.1); }
      return { el: l, end: t + 1.4 };
    },

    // tasks tick off one after another. o.items = ['Intro','Footage','Edit','Export'], o.gap seconds (match the voice)
    checklist(tl, t, o) {
      o = o || {}; const items = o.items || [], gap = o.gap || 0.6, l = layer(tl, t, o);
      const col = el(l, 'fx-c', { left: (K.w - 860 * u()) / 2 + 'px', top: '0', width: px(860), height: '100%', alignItems: 'stretch' });
      items.forEach((s, i) => {
        const row = el(col, '', { display: 'flex', alignItems: 'center', gap: px(34), padding: `${px(34)} ${px(40)}`, margin: `${px(12)} 0`, background: '#141c2b', border: `${px(2)} solid #2b3750`, borderRadius: px(30), fontSize: px(52), fontWeight: 700, textAlign: 'left' });
        const dot = el(row, '', { flex: '0 0 auto', width: px(76), height: px(76), borderRadius: '50%', border: `${px(5)} solid ${accent(o)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0b1020', fontSize: px(48), fontWeight: 900 });
        el(row, '', {}, s);
        const tick = el(dot, '', { opacity: 0 }, '✓'), at = t + i * gap;
        tl.fromTo(row, { autoAlpha: 0, y: 50, scale: 0.85 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.3, ease: 'back.out(1.7)' }, at);
        tl.fromTo(dot, { backgroundColor: 'rgba(0,0,0,0)' }, { backgroundColor: accent(o), duration: 0.15 }, at + 0.28);
        tl.fromTo(tick, { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(3)' }, at + 0.3);
        hit(o, at + 0.3, 'tick', { pitch: 1 + i * 0.1 });
      });
      return { el: l, end: t + (items.length - 1) * gap + 0.55 };
    },

    // transition: a ringed circle opens from a point and reveals the next layer. o.to (element), o.x, o.y
    zoomPortal(tl, t, o) {
      o = o || {}; const to = q(o.to), x = o.x == null ? K.w / 2 : o.x, y = o.y == null ? K.h / 2 : o.y, R = Math.hypot(Math.max(x, K.w - x), Math.max(y, K.h - y)), d = o.dur || 0.8;
      const l = layer(tl, t, Object.assign({}, o, { parent: o.parent || '#stage', id: null }));
      const ring = el(l, 'fx-a', { left: x - R + 'px', top: y - R + 'px', width: 2 * R + 'px', height: 2 * R + 'px', borderRadius: '50%', border: `${px(26)} solid ${accent(o)}` });
      tl.fromTo(ring, { scale: 0.02 }, { scale: 1.04, duration: d, ease: 'power3.inOut', immediateRender: false }, t);
      tl.set(l, { autoAlpha: 0 }, t + d);
      tl.set(to, { autoAlpha: 1 }, t);
      tl.fromTo(to, { clipPath: `circle(0px at ${x}px ${y}px)`, scale: 1.25 }, { clipPath: `circle(${Math.ceil(R)}px at ${x}px ${y}px)`, scale: 1, transformOrigin: `${x}px ${y}px`, duration: d, ease: 'power3.inOut', immediateRender: false }, t);
      tl.set(to, { clipPath: 'none' }, t + d);
      hit(o, t, 'sweepdown'); hit(o, t + d, 'boom', { gain: -5 });
      return { el: to, end: t + d };
    },

    // the background rushes away while the subject grows: a dolly-zoom look for one moment of doubt or realisation.
    // o.title, o.image (subject, optional)
    dollyZoom(tl, t, o) {
      o = o || {}; const l = layer(tl, t, o), d = o.dur || 2.2;
      const bg = el(l, 'fx-a', { left: '-60%', top: '-60%', width: '220%', height: '220%', backgroundImage: `repeating-radial-gradient(circle at 50% 50%, transparent 0 ${px(96)}, rgba(255,255,255,.14) ${px(96)} ${px(104)})` });
      const sub = box(l, 700, 700, { display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: px(118), fontWeight: 900, lineHeight: 1.1 });
      if (o.image) media(sub, o.image); else sub.textContent = o.title || '';
      tl.fromTo(bg, { scale: 1.55, autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, immediateRender: false }, t);
      tl.fromTo(bg, { scale: 1.55 }, { scale: 0.75, duration: d, ease: 'power2.in', immediateRender: false }, t);
      tl.fromTo(sub, { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, duration: 0.25 }, t);
      tl.to(sub, { scale: 1.18, duration: d - 0.25, ease: 'power2.in' }, t + 0.25);
      hit(o, t, 'riser', { dur: d }); hit(o, t + d, 'thump', { haptic: true });
      return { el: l, end: t + d };
    },

    // a magazine cover built around one person, product or result. o.masthead, o.headline, o.lines[], o.image, o.issue
    magazineCover(tl, t, o) {
      o = o || {}; const l = layer(tl, t, o), W = 780, H = 1040;
      const c = box(l, W, H, { background: `linear-gradient(160deg,#23324f,#0e1423 70%)`, borderRadius: px(16), overflow: 'hidden', boxShadow: `0 ${px(50)} ${px(100)} rgba(0,0,0,.6)` });
      if (o.image) media(c, o.image, { position: 'absolute', left: 0, top: 0, height: '100%', objectFit: 'cover' });
      else el(c, 'fx-a', { left: px(140), top: px(300), width: px(500), height: px(500), borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${accent(o)}, #5a2a12)` });
      const m = el(c, 'fx-a', { left: 0, top: px(34), width: '100%', textAlign: 'center', fontSize: px(Math.min(170, 1100 / Math.max(1, [...(o.masthead || '')].length))), fontWeight: 900, textTransform: 'uppercase' }, o.masthead || '');
      const iss = el(c, 'fx-a', { right: px(40), top: px(225), fontSize: px(28), opacity: 0.8 }, o.issue || '');
      const head = el(c, 'fx-a', { left: px(44), right: px(44), bottom: px(150), fontSize: px(92), fontWeight: 900, lineHeight: 1.05, textShadow: '0 4px 24px rgba(0,0,0,.7)' }, o.headline || '');
      const side = el(c, 'fx-a', { left: px(44), top: px(300) }); (o.lines || []).forEach((s) => el(side, '', { fontSize: px(34), fontWeight: 700, marginBottom: px(18), borderLeft: `${px(6)} solid ${accent(o)}`, paddingLeft: px(14), maxWidth: px(300) }, s));
      const bar = el(c, 'fx-a', { right: px(44), bottom: px(40), width: px(190), height: px(70), background: 'repeating-linear-gradient(90deg,#fff 0 4px,transparent 4px 7px,#fff 7px 9px,transparent 9px 14px)' });
      tl.fromTo(c, { autoAlpha: 0, scale: 1.35 * fit(H), rotation: -7 }, { autoAlpha: 1, scale: fit(H), rotation: -1.5, duration: 0.45, ease: 'power4.out' }, t);
      [m, iss, head, side, bar].forEach((e, i) => tl.fromTo(e, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.25 }, t + 0.35 + i * 0.12));
      hit(o, t + 0.4, 'slam', { haptic: true });
      return { el: l, end: t + 1.1 };
    },

    // transition: fly through the outgoing layer into the next one. o.from, o.to (elements), o.x, o.y (the point flown into)
    zoomThrough(tl, t, o) {
      o = o || {}; const a = q(o.from), b = q(o.to), d = o.dur || 0.7, origin = `${o.x == null ? K.w / 2 : o.x}px ${o.y == null ? K.h / 2 : o.y}px`;
      tl.to(a, { scale: 6, filter: 'blur(14px)', autoAlpha: 0, transformOrigin: origin, duration: d * 0.55, ease: 'power3.in' }, t);
      tl.fromTo(b, { autoAlpha: 0, scale: 0.35, filter: 'blur(14px)' }, { autoAlpha: 1, scale: 1, filter: 'blur(0px)', transformOrigin: origin, duration: d * 0.45, ease: 'power3.out', immediateRender: false }, t + d * 0.55);
      hit(o, t, 'whoosh'); hit(o, t + d, 'thump', { gain: -4 });
      return { el: b, end: t + d };
    },

    // a phone holding a REAL screenshot (o.image; o.scroll = design units to scroll) or labelled mock rows (o.rows)
    phone(tl, t, o) {
      o = o || {}; const l = layer(tl, t, o), W = 540, H = 1120, k = fit(H);
      const p = box(l, W, H, { background: '#05070b', border: `${px(14)} solid #2a3244`, borderRadius: px(86), padding: px(18), boxShadow: `0 ${px(60)} ${px(110)} rgba(0,0,0,.6)` });
      const scr = el(p, '', { position: 'relative', width: '100%', height: '100%', borderRadius: px(62), overflow: 'hidden', background: '#111a2a' });
      const inner = el(scr, '', { position: 'absolute', left: 0, top: 0, width: '100%' });
      if (o.image) media(inner, o.image);
      else { el(inner, '', { padding: `${px(100)} ${px(34)} ${px(20)}`, fontSize: px(46), fontWeight: 800 }, o.title || '');
        (o.rows || []).forEach((s) => el(inner, '', { margin: `${px(16)} ${px(26)}`, padding: px(30), background: '#1d2940', borderRadius: px(28), fontSize: px(34) }, s)); }
      if (o.illustrative !== false && !o.image) el(scr, 'fx-a', { left: 0, width: '100%', bottom: px(24), textAlign: 'center', fontSize: px(24), opacity: 0.65 }, 'Illustrative');
      el(p, 'fx-a', { left: '50%', marginLeft: px(-80), top: px(30), width: px(160), height: px(40), borderRadius: px(30), background: '#05070b' });
      tl.fromTo(p, { autoAlpha: 0, y: K.h * 0.6, rotation: 8, scale: k }, { autoAlpha: 1, y: 0, rotation: -3, scale: k, duration: 0.6, ease: 'power3.out' }, t);
      if (o.scroll) tl.to(inner, { y: -o.scroll * u(), duration: o.scrollDur || 1.6, ease: 'power1.inOut' }, t + 0.8);
      hit(o, t, 'whoosh');
      return { el: l, end: t + (o.scroll ? 0.8 + (o.scrollDur || 1.6) : 0.6) };
    },

    // a browser window for a website or web app. o.url, o.image (real screenshot), o.scroll
    browser(tl, t, o) {
      o = o || {}; const l = layer(tl, t, o), W = Math.min(1600, K.w / u() - 100), H = Math.round(W * 0.66);
      const w = box(l, W, H, { background: '#111a2a', borderRadius: px(26), overflow: 'hidden', border: `${px(2)} solid #33415e`, boxShadow: `0 ${px(50)} ${px(100)} rgba(0,0,0,.55)` });
      const bar = el(w, '', { display: 'flex', alignItems: 'center', gap: px(14), height: px(76), padding: `0 ${px(26)}`, background: '#1b253a' });
      ['#ff5f57', '#febc2e', '#28c840'].forEach((c) => el(bar, '', { width: px(20), height: px(20), borderRadius: '50%', background: c }));
      el(bar, '', { marginLeft: px(20), flex: 1, padding: `${px(8)} ${px(22)}`, borderRadius: px(20), background: '#0e1525', fontSize: px(28), opacity: 0.85 }, o.url || '');
      const view = el(w, '', { position: 'relative', height: px(H - 76), overflow: 'hidden' }), inner = el(view, '', { width: '100%' });
      if (o.image) media(inner, o.image);
      else { [[60, 90], [40, 44], [50, 44]].forEach(([pc, h]) => el(inner, '', { width: pc + '%', height: px(h), margin: `${px(36)} ${px(44)} 0`, borderRadius: px(16), background: '#263553' }));
        if (o.illustrative !== false) el(view, 'fx-a', { left: 0, width: '100%', bottom: px(18), textAlign: 'center', fontSize: px(24), opacity: 0.65 }, 'Illustrative'); }
      tl.fromTo(w, { autoAlpha: 0, scale: 0.75 * fit(H), y: 80 }, { autoAlpha: 1, scale: fit(H), y: 0, duration: 0.45, ease: 'back.out(1.5)' }, t);
      if (o.scroll) tl.to(inner, { y: -o.scroll * u(), duration: o.scrollDur || 1.6, ease: 'power1.inOut' }, t + 0.7);
      hit(o, t, 'pop');
      return { el: l, end: t + (o.scroll ? 0.7 + (o.scrollDur || 1.6) : 0.45) };
    },

    // cards dealt into a fanned pile, one per point. o.cards = ['First','Second','Third']
    cardStack(tl, t, o) {
      o = o || {}; const cards = o.cards || [], gap = o.gap || 0.55, l = layer(tl, t, o);
      cards.forEach((s, i) => {
        const c = box(l, 720, 440, { background: i % 2 ? '#1c2740' : accent(o), color: i % 2 ? '#fff' : '#0b1020', borderRadius: px(40), display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: px(50), fontSize: px(72), fontWeight: 900, lineHeight: 1.15, boxShadow: `0 ${px(24)} ${px(60)} rgba(0,0,0,.5)` });
        c.textContent = s;
        tl.fromTo(c, { autoAlpha: 0, y: K.h * 0.7, rotation: 14 }, { autoAlpha: 1, y: (i - (cards.length - 1) / 2) * 56 * u(), rotation: (i % 2 ? 1 : -1) * 3, duration: 0.4, ease: 'power3.out' }, t + i * gap);
        hit(o, t + i * gap, 'whip', { gain: -5 });
      });
      return { el: l, end: t + (cards.length - 1) * gap + 0.4 };
    },

    // notifications dropping in. o.items = [{title, text}]; label mock messages as illustrative
    notifications(tl, t, o) {
      o = o || {}; const items = o.items || [], gap = o.gap || 0.55, l = layer(tl, t, o);
      const col = el(l, 'fx-c', { left: (K.w - 880 * u()) / 2 + 'px', top: '0', width: px(880), height: '100%', alignItems: 'stretch', textAlign: 'left' });
      items.forEach((n, i) => {
        const row = el(col, '', { display: 'flex', gap: px(28), alignItems: 'center', padding: px(32), margin: `${px(10)} 0`, background: 'rgba(240,244,255,.96)', color: '#10182a', borderRadius: px(40) });
        el(row, '', { flex: '0 0 auto', width: px(88), height: px(88), borderRadius: px(22), background: accent(o) });
        const body = el(row, '', {}); el(body, '', { fontSize: px(40), fontWeight: 800 }, n.title || ''); el(body, '', { fontSize: px(34), opacity: 0.75 }, n.text || '');
        tl.fromTo(row, { autoAlpha: 0, y: -120 * u(), scale: 0.85 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, ease: 'back.out(1.6)' }, t + i * gap);
        hit(o, t + i * gap, 'chime', { gain: -8, pitch: 1 + i * 0.08 });
      });
      if (o.illustrative !== false) el(col, '', { textAlign: 'center', fontSize: px(26), opacity: 0.65, marginTop: px(14) }, 'Illustrative');
      return { el: l, end: t + (items.length - 1) * gap + 0.35 };
    },

    // dim everything but one spot, to point at a control or a number. o.x, o.y, o.r (pixels), o.label
    spotlight(tl, t, o) {
      o = o || {}; const l = layer(tl, t, Object.assign({}, o, { parent: o.parent || '#stage' })), x = o.x == null ? K.w / 2 : o.x, y = o.y == null ? K.h / 2 : o.y, r = o.r || 200 * u();
      const hole = el(l, 'fx-a', { left: x - r + 'px', top: y - r + 'px', width: 2 * r + 'px', height: 2 * r + 'px', borderRadius: '50%', border: `${px(8)} solid ${accent(o)}`, boxShadow: `0 0 0 ${Math.hypot(K.w, K.h)}px rgba(3,6,12,.76)` });
      tl.fromTo(hole, { scale: 3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'power3.out' }, t);
      if (o.label) el(l, 'fx-a', { left: 0, width: '100%', textAlign: 'center', top: Math.min(K.h - (K.vertical ? 420 : 150) * u(), y + r + 40 * u()) + 'px', fontSize: px(56), fontWeight: 800 }, o.label);
      hit(o, t + 0.35, 'lock');
      return { el: l, end: t + 0.5 };
    },

    // a rubber stamp for a verdict that is TRUE ('DONE', 'FREE'). o.text
    stamp(tl, t, o) {
      o = o || {}; const l = layer(tl, t, o);
      const w = el(l, 'fx-c', { left: 0, top: 0, width: '100%', height: '100%' });
      const s = el(w, '', { border: `${px(16)} solid ${accent(o)}`, color: accent(o), borderRadius: px(32), padding: `${px(20)} ${px(60)}`, fontSize: px(Math.min(200, 1300 / Math.max(1, [...(o.text || '')].length))), fontWeight: 900, textTransform: 'uppercase', whiteSpace: 'nowrap' }, o.text || '');
      tl.fromTo(s, { autoAlpha: 0, scale: 3, rotation: -24 }, { autoAlpha: 1, scale: 1, rotation: -9, duration: 0.22, ease: 'power4.in' }, t);
      hit(o, t + 0.22, 'slam', { haptic: true });
      return { el: l, end: t + 0.22 };
    },

    // leave before the next thing arrives
    out(tl, target, t) { tl.to(target, { autoAlpha: 0, scale: 0.94, duration: 0.3, ease: 'power2.in' }, t); return t + 0.3; },
  };
  window.FX = FX;
})();
