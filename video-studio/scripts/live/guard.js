// Read-only click guard for live recordings: a seat belt so a wrong locator can never press Save, Delete or Send on
// a real account.
//
//   const guard = require('./guard');
//   const g = await guard.install(context, ['nav a', '[data-record-ok]']);   // BEFORE the first page.goto
//   ...record... (page.click / locator.click / el.click() on anything else does nothing and is logged)
//   console.log(g.blocked());   // [{type:'click', target:'button#save "Save settings"', url, t}]
//   g.summary();                // {allow:[...], blockedClicks: n, blocked:[...]}   (also write it next to the video)
//
// install(target, allowSelectors)  target = Playwright BrowserContext (best, covers popups) or Page. An init script
//   registers capture-phase listeners on window for pointerdown, mousedown, pointerup, mouseup, click, dblclick,
//   auxclick, contextmenu and submit. If the event target is not inside (closest) one of the allow selectors, the
//   event is stopped before the page's own handlers see it (stopImmediatePropagation + preventDefault) and reported to
//   Node, which prints "BLOCKED click on ..." immediately and keeps the list. Attempts are counted per kind of event,
//   so one blocked mouse click is several entries; summary().blockedClicks counts the 'click' ones.
//   Reports go through page.exposeFunction (not a page variable), so the log survives navigations and reloads.
//
// Honest limits: this is a seat belt for recording, not a security boundary. It does not stop keyboard-only actions
// that do not produce a click or submit event (typing into a field is not blocked: do not type), programmatic
// form.submit(), requests the page makes by itself (auto-save, polling), or drags. A click on a <label> that
// forwards to an input is judged on the label (allowed) and again on the input (blocked unless allowed too). If the
// allow list is empty everything is blocked. Allow only navigation: sidebar links, tabs, record cards.
const fs = require('fs');
const EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'submit'];

async function install(target, allow) {
  if (!Array.isArray(allow)) throw new Error('guard.install needs an array of allowed selectors (use [] to block everything)');
  const blocked = [], t0 = Date.now();
  try {
    await target.exposeFunction('__recGuardLog', (e) => {
      const rec = { ...e, t: +((Date.now() - t0) / 1000).toFixed(2) }; blocked.push(rec);
      if (e.type === 'click' || e.type === 'submit') console.warn(`BLOCKED ${e.type} on ${e.target} (not in the allow list; page ${e.url})`);
    });
  } catch (err) { if (!/already registered/i.test(String(err.message))) throw err; }
  await target.addInitScript(({ allow, events }) => {
    const sel = allow.join(',');
    const describe = (el) => { const t = (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30); return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (t ? ` "${t}"` : ''); };
    const handler = (e) => {
      let el = e.target; if (el && el.nodeType !== 1) el = el.parentElement;
      let ok = false; try { ok = !!(sel && el && el.closest(sel)); } catch { ok = false; }
      if (ok) return;
      e.stopImmediatePropagation(); e.preventDefault();
      try { window.__recGuardLog({ type: e.type, target: el ? describe(el) : '(none)', url: location.pathname.split('/').pop() + location.hash }); } catch { /* binding not ready */ }
    };
    for (const ev of events) window.addEventListener(ev, handler, true);
  }, { allow, events: EVENTS });
  return {
    blocked: () => blocked.slice(),
    summary: () => ({ allow, blockedClicks: blocked.filter((b) => b.type === 'click' || b.type === 'submit').length, blocked: blocked.slice() }),
    write: (file) => fs.writeFileSync(file, JSON.stringify({ allow, blockedClicks: blocked.filter((b) => b.type === 'click' || b.type === 'submit').length, blocked }, null, 1)),
  };
}

module.exports = { install };
