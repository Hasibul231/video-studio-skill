// Minimal motion kit: the contract every scene page follows. Grow it per project (icons, device frames, counters).
// Rule of the whole approach: no wall-clock time, no CSS transitions. Every visible value is a function of K.now,
// which only __seek(t) changes. That is what makes parallel rendering and re-rendering produce identical frames.
window.K = {
  now: 0,
  q: new URLSearchParams(location.search),
  get lang() { return this.q.get('lang') || 'en'; },
  get captionsOn() { return this.q.get('cap') !== '0'; },   // ?cap=0 is the mute test
  // frame size comes from the page URL (capture.js adds &w=&h= from SIZE or project.json); lay scenes out from K.w and K.h
  get w() { return +this.q.get('w') || 1920; },
  get h() { return +this.q.get('h') || 1080; },
  get vertical() { return this.h > this.w; },
  get capBottom() { return this.vertical ? 260 : 56; },   // captions sit higher on vertical video, clear of the app's own controls
  sfxLog: (window.__sfx = []),
  // record a sound cue; sfx-render.js renders them offline. Names: tick click pop whoosh chime thump riser slam lock ping hit whip sparkle type boom swell snap sweepdown.
  // Optional extras: {gain: dB, pitch: ratio, dur: seconds (riser and swell; t is where the rise starts), haptic: true (adds a low press under impacts)}.
  sfx(t, name, extra) { this.sfxLog.push(Object.assign({ t, name }, extra || {})); },
  // start time of sentence i, optionally shifted to where a phrase falls inside it. This is an ESTIMATE by character
  // position (a few tenths of a second off); tight in-sentence sync needs real word timestamps.
  at(cues, i, phrase) {
    const s = cues.sent[i]; if (!phrase) return s.t0;
    const p = s.text.indexOf(phrase); if (p < 0) return s.t0;
    return s.t0 + (s.t1 - s.t0) * (p / s.text.length);
  },
  // drive any value that is not a CSS property (a counter, typing, a canvas) from the timeline: fn(p) gets progress
  // 0..1 whenever the timeline renders, so it is a pure function of K.now. Example, a counter from 0 to 1200:
  //   K.driver(tl, 2, 1.5, (p) => { el.textContent = Math.round(1200 * p); }, 'power2.out');
  // fn(0) runs at once, so the element shows its starting value before the tween begins.
  driver(tl, t0, dur, fn, ease) {
    const o = { p: 0 }; fn(0);
    tl.to(o, { p: 1, duration: dur, ease: ease || 'none', onUpdate: () => fn(o.p) }, t0);
  },
  // caption bar #cap: shows each sentence while it is spoken. Drawn in the page because many ffmpeg builds lack
  // drawtext/subtitles, and Chrome shapes every script (Bangla, Arabic, Devanagari...) correctly. One line spans about
  // y 943-1024; two lines reach about y 895. Restyle from the scene's CSS with !important (the bar is inline-styled).
  captions(tl, cues) {
    if (!this.captionsOn) return;
    const bar = document.createElement('div');
    bar.id = 'cap'; bar.style.cssText = `position:absolute;left:${this.vertical ? 48 : 160}px;right:${this.vertical ? 48 : 160}px;bottom:${this.capBottom}px;padding:16px 28px;border-radius:14px;background:rgba(8,20,30,.78);color:#fff;font-weight:600;font-size:${this.vertical ? 46 : 36}px;line-height:1.35;font-family:var(--f-cap,system-ui,sans-serif);text-align:center;opacity:0`;
    document.getElementById('stage').appendChild(bar);
    cues.sent.forEach((s) => {
      tl.set(bar, { textContent: s.text }, s.t0);
      tl.to(bar, { opacity: 1, duration: 0.2 }, s.t0);
      tl.to(bar, { opacity: 0, duration: 0.2 }, Math.max(s.t0 + 0.2, s.t1 - 0.2));
    });
  },
  // finish a scene: pad the timeline to the cue-sheet length and register the frame-seek hook
  finish(tl, cues) {
    tl.set({}, {}, cues.total);
    window.__seek = (t) => { this.now = t; tl.time(Math.min(t, cues.total), false); };
  },
};
// size the stage from the URL: scenes use var(--W) and var(--H), or K.w and K.h, so one scene file can serve another frame size
(function () { const st = document.getElementById('stage'); document.documentElement.style.setProperty('--W', K.w + 'px'); document.documentElement.style.setProperty('--H', K.h + 'px'); if (st) { st.style.width = K.w + 'px'; st.style.height = K.h + 'px'; } })();
