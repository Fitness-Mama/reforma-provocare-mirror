// Page runtime: UTM capture, GetCourse widget mounting, Meta Pixel. Kept tiny on purpose.
import { readUtm, pickUtm, withUtm, rewriteWidgetHtml, STORAGE_KEY } from './utm.js';

const cfg = window.REFORMA || {};

function loadStored() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    return null; // private mode or blocked storage: labels from the URL still work
  }
}

function saveStored(utm) {
  try {
    if (Object.keys(utm).length) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(utm));
  } catch {
    /* storage unavailable: nothing to do */
  }
}

// The GetCourse widget script also reads the page address, so when the labels
// came from storage we put them back into the URL (no reload) before mounting.
function restoreUrl(utm) {
  const current = readUtm(location.search);
  if (!Object.keys(utm).length || Object.keys(current).length) return;
  const next = withUtm(location.href, utm);
  try {
    history.replaceState(history.state, '', next);
  } catch {
    /* sandboxed iframe: ignore */
  }
}

function mountWidgets(utm) {
  const tpl = document.getElementById('gc-widget');
  document.querySelectorAll('[data-gc-slot]').forEach((slot) => {
    const rand = `reforma${slot.dataset.gcSlot}`;
    if (!tpl) {
      // Placeholder mode: expose the src the real widget would get, for tests and QA.
      slot.dataset.widgetSrc = withUtm(`${cfg.gcBase}/pl/lite/widget/script?id=0`, utm, { rand });
      return;
    }
    const holder = document.createElement('div');
    holder.innerHTML = rewriteWidgetHtml(tpl.innerHTML, utm, rand);
    // Scripts inserted via innerHTML do not run; re-create them so the widget loads.
    holder.querySelectorAll('script').forEach((old) => {
      const s = document.createElement('script');
      for (const a of old.attributes) s.setAttribute(a.name, a.value);
      s.text = old.text;
      if (s.id) s.addEventListener('load', () => { if (document.readyState !== 'loading') document.dispatchEvent(new Event('StartWidget' + s.id)); });
      old.replaceWith(s);
    });
    slot.replaceChildren(...holder.childNodes);
    const firstSrc = slot.querySelector('script[src],iframe[src]');
    if (firstSrc) slot.dataset.widgetSrc = firstSrc.getAttribute('src');
  });
}

function loadPixel(id, event) {
  if (!id) return;
  /* Standard Meta Pixel bootstrap, loaded after the page is interactive. */
  const f = window;
  if (f.fbq) return;
  const n = (f.fbq = function () {
    n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
  });
  if (!f._fbq) f._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = '2.0';
  n.queue = [];
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(s);
  f.fbq('init', id);
  f.fbq('track', 'PageView');
  if (event) f.fbq('track', event);
}


const utm = pickUtm(readUtm(location.search), loadStored());
saveStored(utm);
restoreUrl(utm);
mountWidgets(utm);

const startPixel = () => loadPixel(cfg.pixelId, document.body.dataset.pixelEvent);
if (document.readyState === 'complete') setTimeout(startPixel, 0);
else window.addEventListener('load', () => setTimeout(startPixel, 0), { once: true });
