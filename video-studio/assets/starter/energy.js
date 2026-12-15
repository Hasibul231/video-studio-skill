// energy.js: motion and infographic helpers for feed and YouTube-style scenes. Load after gsap and kit-min.js.
// Why it exists: the guidance says "kinetic type, camera push, shockwave, counters, bars" but every agent would rebuild them
// differently. These helpers are the same each time, so the look stays consistent from scene to scene.
//
// Rules every helper follows (so a frame is a pure function of time, and scrubbing back gives the same frame):
//   * It only adds tweens to the paused GSAP timeline you pass in (and creates its DOM up front). No timers, no Math.random.
//   * Every transient effect STARTS hidden (autoAlpha 0 in its first from-state) and ENDS hidden, so nothing shows early or lingers.
//   * It places its sound on the frame of the visual event through K.sfx (pass {sfx:false} to turn that off).
//   * Positions are pixels in the stage; lay a scene out from K.w and K.h, so the same file serves 16:9, 1:1 and 9:16.
// Camera: put your scene content inside <div id="cam"> in #stage (captions live outside it and are never scaled).
//
// E  (energy)        E.split E.words E.slam E.whip E.shockwave E.burst E.speedLines E.highlight E.push E.shake E.drift E.pulse E.out
// G  (infographics)  G.counter G.bars G.ring G.flow G.compare
// Every function returns the time the effect ends (or its element), so beats can be chained without overlap.
(function () {
  const st = document.createElement('style');
  st.textContent = '.e-w{display:inline-block}.e-hid{opacity:0;visibility:hidden}' +
    '.e-ring{position:absolute;border:6px solid #fff;border-radius:50%;opacity:0;visibility:hidden}' +
    '.e-p{position:absolute;width:16px;height:16px;border-radius:4px;opacity:0;visibility:hidden}' +
    '.e-line{position:absolute;height:5px;border-radius:3px;background:#fff;opacity:0;visibility:hidden}' +
    '.g-box{position:absolute;opacity:0;visibility:hidden;font-family:var(--f-head,var(--f-body,system-ui,sans-serif));color:#fff}' +
    '.g-bar{position:absolute;bottom:0;border-radius:10px 10px 0 0;transform-origin:50% 100%}' +
    '.g-step{box-sizing:border-box;border-radius:20px;background:#12313f;border:3px solid #2a6b82;padding:18px 24px;font-weight:700;text-align:center;opacity:0;visibility:hidden}';
  document.head.appendChild(st);

  const $ = (s, root) => (typeof s === 'string' ? (root || document).querySelector(s) : s);
  const jit = (i, a) => Math.sin(i * 12.9898 + 4.1) * a;                       // deterministic jitter: same value every render
  const hit = (o, t, name, extra) => { if (!o || o.sfx !== false) K.sfx(t, name, extra); };
  const mk = (parent, cls, style, html) => { const e = document.createElement('div'); e.className = cls; if (style) Object.assign(e.style, style); if (html != null) e.innerHTML = html; $(parent || '#cam').appendChild(e); return e; };
  const PAL = ['#34c38f', '#ffd166', '#ff6b6b', '#4cc9f0'];

  const E = {
    palette: PAL,
    // split an element's text into word (or char) spans; returns the spans
    split(el, by) {
      el = $(el); const text = el.textContent; el.textContent = ''; const out = [];
      (by === 'char' ? [...text] : text.split(/(\s+)/)).forEach((p) => {
        if (!p.trim()) { if (p) el.appendChild(document.createTextNode(' ')); return; }
        const s = document.createElement('span'); s.className = 'e-w'; s.textContent = p; el.appendChild(s); out.push(s);
      });
      return out;
    },
    // kinetic type: words pop in one after another (the voice's rhythm). Pass the time of the first word. Returns the end time.
    // A hook must never open on a blank frame: by default the FIRST word is already on screen at t=0 and only settles (o.keepFirst=false hides it).
    words(tl, el, t, o) {
      o = o || {}; const w = E.split(el, o.by), gap = o.stagger || 0.09, d = o.dur || 0.35;
      w.forEach((s, i) => {
        const first = i === 0 && o.keepFirst !== false;
        tl.fromTo(s, { autoAlpha: first ? 1 : 0, y: o.y == null ? 50 : o.y, scale: first ? 0.9 : 0.7 }, { autoAlpha: 1, y: 0, scale: 1, duration: d, ease: 'back.out(1.8)' }, first ? 0 : t + i * gap);
        if (i % 2 === 0) hit(o, t + i * gap, 'type', { pitch: 0.9 + (i % 3) * 0.1, gain: -6 });
      });
      return t + (w.length - 1) * gap + d;
    },
    // a heavy arrival: big and fast down to size, then an impact (hit with a low press) and a short shake of the camera
    slam(tl, sel, t, o) {
      o = o || {}; const d = o.dur || 0.28;
      tl.fromTo(sel, { autoAlpha: 0, scale: o.from == null ? 2.4 : o.from, rotation: o.rot || 0 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: d, ease: 'power4.in' }, t);
      hit(o, t + d, 'hit', { haptic: true });
      if (o.shake !== false) E.shake(tl, o.shakeTarget || '#cam', t + d, o.amp || 8);
      return t + d;
    },
    // a fast whip in from the side (dir 1 = from the right, -1 = from the left)
    whip(tl, sel, t, o) {
      o = o || {}; const dir = o.dir || 1, d = o.dur || 0.35;
      tl.fromTo(sel, { autoAlpha: 0, x: dir * K.w * 0.6, skewX: -dir * 18 }, { autoAlpha: 1, x: 0, skewX: 0, duration: d, ease: 'power4.out' }, t);
      hit(o, t, 'whip');
      return t + d;
    },
    // an expanding ring from a point; it ends invisible
    shockwave(tl, x, y, t, o) {
      o = o || {}; const s = o.size || 60, r = mk(o.parent, 'e-ring', { left: x - s / 2 + 'px', top: y - s / 2 + 'px', width: s + 'px', height: s + 'px', borderColor: o.color || PAL[0] });
      tl.fromTo(r, { autoAlpha: 0, scale: 0.2 }, { autoAlpha: 0.9, scale: 0.4, duration: 0.01, ease: 'none' }, t);
      tl.to(r, { scale: o.scale || 12, autoAlpha: 0, duration: o.dur || 0.7, ease: 'power2.out' }, t + 0.01);
      return t + 0.01 + (o.dur || 0.7);
    },
    // confetti: n small pieces thrown from a point, placed by a fixed formula so every render matches
    burst(tl, x, y, t, o) {
      o = o || {}; const n = o.n || 18, R = o.radius || 360, cols = o.colors || PAL;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + jit(i, 0.35), r = R * (0.55 + 0.45 * Math.abs(Math.sin(i * 7.3))), p = mk(o.parent, 'e-p', { left: x + 'px', top: y + 'px', background: cols[i % cols.length] });
        tl.fromTo(p, { autoAlpha: 0, x: 0, y: 0, scale: 0.3, rotation: 0 }, { autoAlpha: 1, duration: 0.01 }, t);
        tl.to(p, { x: Math.cos(a) * r, y: Math.sin(a) * r + 90, scale: 1, rotation: jit(i + 3, 420), duration: 0.9, ease: 'power2.out' }, t + 0.01);
        tl.to(p, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, t + 0.62);
      }
      hit(o, t, 'sparkle');
      return t + 0.95;
    },
    // thin lines streaking across the frame for speed (a whip-pan or a quick transition)
    speedLines(tl, t, o) {
      o = o || {}; const n = o.n || 10, dur = o.dur || 0.45;
      for (let i = 0; i < n; i++) {
        const y = ((i + 0.5) / n) * K.h + jit(i, 30), w = 260 + Math.abs(jit(i + 1, 420)), l = mk(o.parent, 'e-line', { top: y + 'px', left: '0px', width: w + 'px' }), s = t + i * 0.025;
        tl.fromTo(l, { autoAlpha: 0, x: -w }, { autoAlpha: 0.55, duration: 0.01 }, s);
        tl.to(l, { x: K.w + w, duration: dur, ease: 'none' }, s + 0.01);
        tl.to(l, { autoAlpha: 0, duration: 0.05 }, s + dur);
      }
      return t + dur + n * 0.025;
    },
    // an underline (or any bar, transform-origin left) that draws across a word
    highlight(tl, sel, t, o) {
      o = o || {}; tl.fromTo(sel, { autoAlpha: 0, scaleX: 0, transformOrigin: '0% 50%' }, { autoAlpha: 1, scaleX: 1, duration: o.dur || 0.3, ease: 'power3.out' }, t);
      hit(o, t, 'pop'); return t + (o.dur || 0.3);
    },
    // camera push-in (scale) on the wrapper; use it over a long beat for emphasis
    push(tl, sel, t, dur, scale, origin) { tl.to(sel || '#cam', { scale: scale || 1.08, transformOrigin: origin || '50% 50%', duration: dur || 2, ease: 'power1.inOut' }, t); return t + (dur || 2); },
    // a short shake from fixed offsets, back to rest; always pair it with an impact
    shake(tl, sel, t, amp, dur) {
      amp = amp || 10; dur = dur || 0.3; const n = 6, d = dur / n;
      for (let i = 0; i < n; i++) tl.to(sel || '#cam', { x: jit(i, amp) * (1 - i / n), y: jit(i + 7, amp) * (1 - i / n), duration: d, ease: 'none' }, t + i * d);
      tl.to(sel || '#cam', { x: 0, y: 0, duration: 0.05 }, t + dur);
      return t + dur + 0.05;
    },
    // slow ambient movement so a held picture never looks frozen
    drift(tl, sel, t, dur, dx, dy) { tl.to(sel, { x: dx == null ? 30 : dx, y: dy == null ? -20 : dy, duration: dur, ease: 'sine.inOut' }, t); return t + dur; },
    // n small scale pulses (a beat on the music or the voice)
    pulse(tl, sel, t, n, amp) {
      n = n || 3; amp = amp || 0.06;
      for (let i = 0; i < n; i++) { tl.to(sel, { scale: 1 + amp, duration: 0.15, ease: 'power1.out' }, t + i * 0.32); tl.to(sel, { scale: 1, duration: 0.15, ease: 'power1.in' }, t + i * 0.32 + 0.15); }
      return t + n * 0.32;
    },
    // the standard exit: 0.35 s, finishes before the next entrance starts
    out(tl, sel, t) { tl.to(sel, { autoAlpha: 0, y: -30, scale: 0.96, duration: 0.35, ease: 'power2.in' }, t); return t + 0.35; },
  };

  const G = {
    // a number that counts up to a value YOU CONFIRMED (never invent figures). o: from, decimals, prefix, suffix, sep (default ',')
    counter(tl, el, t, dur, to, o) {
      o = o || {}; el = $(el); const from = o.from || 0, dec = o.decimals || 0;
      const fmt = (v) => { const s = v.toFixed(dec), [a, b] = s.split('.'); return (o.prefix || '') + a.replace(/\B(?=(\d{3})+(?!\d))/g, o.sep == null ? ',' : o.sep) + (b ? '.' + b : '') + (o.suffix || ''); };
      K.driver(tl, t, dur, (p) => { el.textContent = fmt(from + (to - from) * p); }, 'power2.out');
      hit(o, t, 'tick'); hit(o, t + dur, 'ping', { gain: -4 });
      return t + dur;
    },
    // a bar chart: data [{label, value}], one accent bar (o.highlight = index) and neutral others. o: x y w h max parent
    bars(tl, data, t, o) {
      o = o || {}; const w = o.w || 640, h = o.h || 380, max = o.max || Math.max(...data.map((d) => d.value)), gap = 18, bw = (w - gap * (data.length - 1)) / data.length;
      const box = mk(o.parent, 'g-box', { left: (o.x || 0) + 'px', top: (o.y || 0) + 'px', width: w + 'px', height: h + 40 + 'px' });
      tl.fromTo(box, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, t);
      data.forEach((d, i) => {
        const bh = Math.max(4, (d.value / max) * h), hl = o.highlight === i;
        const b = mk(box, 'g-bar', { left: i * (bw + gap) + 'px', width: bw + 'px', height: bh + 'px', bottom: '40px', background: hl ? PAL[0] : '#5b7a89' });
        const lab = mk(box, '', { position: 'absolute', left: i * (bw + gap) + 'px', width: bw + 'px', bottom: '0px', textAlign: 'center', fontSize: '24px', opacity: 0 }, d.label);
        tl.fromTo(b, { scaleY: 0 }, { scaleY: 1, duration: 0.6, ease: 'power3.out' }, t + 0.1 + i * 0.12);
        tl.fromTo(lab, { opacity: 0 }, { opacity: 1, duration: 0.25 }, t + 0.3 + i * 0.12);
        hit(o, t + 0.1 + i * 0.12, 'tick', { pitch: 1 + i * 0.12, gain: -5 });
      });
      return box;
    },
    // a progress ring to pct (0 to 100) with a counting label; pct must be a confirmed value. o: x y size stroke color parent
    ring(tl, pct, t, o) {
      o = o || {}; const size = o.size || 260, sw = o.stroke || 22, r = (size - sw) / 2, C = 2 * Math.PI * r;
      const box = mk(o.parent, 'g-box', { left: (o.x || 0) + 'px', top: (o.y || 0) + 'px', width: size + 'px', height: size + 'px' });
      box.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#244553" stroke-width="${sw}"/>` +
        `<circle class="g-prog" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${o.color || PAL[0]}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>` +
        `<div class="g-num" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:${Math.round(size / 4)}px;font-weight:800">0%</div>`;
      const dur = o.dur || 1.1;
      tl.fromTo(box, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, t);
      tl.fromTo(box.querySelector('.g-prog'), { strokeDashoffset: C }, { strokeDashoffset: C * (1 - pct / 100), duration: dur, ease: 'power2.out' }, t + 0.1);
      G.counter(tl, box.querySelector('.g-num'), t + 0.1, dur, pct, { suffix: '%', sfx: o.sfx });
      return box;
    },
    // a flow of steps joined by arrows, drawn one by one. steps: [label]; vertical on vertical frames. o: x y w parent
    flow(tl, steps, t, o) {
      o = o || {}; const v = K.vertical, w = o.w || (v ? K.w - 160 : K.w - 320);
      const box = mk(o.parent, 'g-box', { left: (o.x == null ? (K.w - w) / 2 : o.x) + 'px', top: (o.y || 0) + 'px', width: w + 'px', display: 'flex', flexDirection: v ? 'column' : 'row', alignItems: v ? 'stretch' : 'center', justifyContent: 'space-between', gap: '16px' });
      tl.fromTo(box, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, t);
      steps.forEach((s, i) => {
        const el = mk(box, 'g-step', { flex: v ? '0 0 auto' : '1 1 0', fontSize: v ? '56px' : '34px', padding: v ? '36px 24px' : '18px 24px' }, s);
        tl.fromTo(el, { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'back.out(1.8)' }, t + 0.2 + i * 0.5);
        hit(o, t + 0.2 + i * 0.5, 'pop', { pitch: 1 + i * 0.1 });
        if (i < steps.length - 1) {
          const ar = mk(box, '', { fontSize: '56px', opacity: 0, color: PAL[0], textAlign: 'center' }, v ? '↓' : '→');
          tl.fromTo(ar, { opacity: 0 }, { opacity: 1, duration: 0.2 }, t + 0.45 + i * 0.5);
        }
      });
      return box;
    },
    // before and after: the right panel wipes over the left. left/right: {title, text}. o: x y w h parent
    compare(tl, left, right, t, o) {
      o = o || {}; const w = o.w || K.w - 240, h = o.h || 420, x = o.x == null ? (K.w - w) / 2 : o.x;
      const panel = (d, bg, extra) => mk(o.parent, 'g-box', Object.assign({ left: x + 'px', top: (o.y || 0) + 'px', width: w + 'px', height: h + 'px', boxSizing: 'border-box', padding: '36px', borderRadius: '28px', background: bg, fontSize: '40px', fontWeight: 700 }, extra || {}), `<div style="opacity:.7;font-size:28px;margin-bottom:12px">${d.title}</div>${d.text}`);
      const a = panel(left, '#3a2a30'), b = panel(right, '#12423a');
      const dl = o.delay || 1.2;
      tl.fromTo(a, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, t);
      // sequential, so one animation finishes before the next starts: the left panel leaves (0.3 s), then the right panel
      // is revealed by a clip wipe. It is never stacked over the left one.
      tl.to(a, { autoAlpha: 0, x: -40, duration: 0.3, ease: 'power2.in' }, t + dl);
      tl.set(b, { autoAlpha: 1, clipPath: 'inset(0 0 0 100%)' }, t + dl + 0.32);
      tl.to(b, { clipPath: 'inset(0 0 0 0%)', duration: 0.5, ease: 'power3.out' }, t + dl + 0.32);
      hit(o, t + dl + 0.32, 'whoosh');
      return b;
    },
  };
  window.E = E; window.G = G;
})();
