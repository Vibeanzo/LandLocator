import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-semi-condensed/400.css';
import '@fontsource/barlow-semi-condensed/500.css';
import '@fontsource/barlow-semi-condensed/600.css';
import '@fontsource/barlow-semi-condensed/700.css';
import './styles.css';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { AbGrid, gunzip } from './core/abgrid';
import { SkCalibration } from './core/skcalib';
import { Locator, type Location } from './core/locate';
import { parse, format, describe, type LandDescription } from './core/parse';
import { TOWNSHIP_ROWS, SECTION_ROWS, sectionCell, lsdCell, QUARTER_CELL } from './core/grid';
import * as links from './core/links';
import { Store, type Place, type ThemeId, type MapStyle } from './storage';
import { ResultMap } from './map';
import { startIntro } from './intro';
import { copyText, deviceOs, isNative, openExternal, shareText } from './platform';

// ---------- icons (inline stroke SVG) ----------
const svg = (d: string, w = 2) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  star: svg('<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3z"/>'),
  nav: svg('<path d="M3 11l18-8-8 18-2-8-8-2z"/>', 2.4),
  back: svg('<path d="M15 5l-7 7 7 7"/>', 2.4),
  palette: svg('<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="16" cy="10" r="1.3"/><path d="M12 21c-1.5 0-2-1-2-2s1-2 2-2h1.5a3.5 3.5 0 0 0 3.5-3.5"/>'),
  check: svg('<path d="M5 12l5 5 9-10"/>', 3),
  warn: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>', 2.4),
  arrow: '<svg width="22" height="40" viewBox="0 0 22 40" aria-hidden="true"><path d="M2 20h16M12 13l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  more: svg('<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>'),
};

const THEMES: { id: ThemeId; name: string; blurb: string; sw: string[] }[] = [
  { id: 'plat', name: 'Plat', blurb: 'Survey ink on paper', sw: ['#EDF0EA', '#1E3A5C', '#F3C318'] },
  { id: 'night', name: 'Night cab', blurb: 'Dark, for early starts', sw: ['#0F151C', '#A9CBEA', '#F3C318'] },
  { id: 'hivis', name: 'Hi-vis', blurb: 'Strongest contrast for bright sun', sw: ['#FFFFFF', '#000000', '#FFD400'] },
  { id: 'prairie', name: 'Prairie', blurb: 'Field green and canola', sw: ['#E6EBEE', '#2E5B2F', '#E9B21E'] },
];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const spaced = (lld: string) => lld.replace(/W(\d)$/, ' W$1');
const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;

// ---------- state ----------
type View = 'lookup' | 'saved' | 'settings';
const store = new Store();
let locator: Locator | null = null;
let loadError = '';
let view: View = 'lookup';
let savedTab: 'favourites' | 'history' = 'favourites';
let input = '';
let current: { d: LandDescription; loc: Location; lld: string } | null = null;
let error = '';
let map: ResultMap | null = null;

const app = $('#app');

// ---------- data ----------
async function loadData() {
  try {
    const [abRes, skRes] = await Promise.all([fetch('data/ab-grid.llg'), fetch('data/sk-calibration.json')]);
    let buf = await abRes.arrayBuffer();
    const head = new Uint8Array(buf, 0, 2);
    if (head[0] === 0x1f && head[1] === 0x8b) buf = await gunzip(buf); // some servers decompress for us
    locator = new Locator(new AbGrid(buf), new SkCalibration(await skRes.json()));
  } catch (e) {
    loadError = 'Survey data could not be loaded. Restart the app.';
    console.error(e);
  }
}

// ---------- theme ----------
function applyTheme() {
  document.documentElement.dataset.theme = store.settings.theme;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  $('meta[name="theme-color"]')?.setAttribute('content', bg);
  if (isNative()) {
    StatusBar.setBackgroundColor({ color: bg }).catch(() => {});
    StatusBar.setStyle({ style: store.settings.theme === 'night' ? Style.Dark : Style.Light }).catch(() => {});
  }
}
const cssVar = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// ---------- rendering ----------
function zoomHtml(d: LandDescription): string {
  const twp = TOWNSHIP_ROWS.flat().map((n) => `<div class="${n === d.sec ? 'on' : ''}">${n}</div>`).join('');
  let inner: string, cols: number, caption: string, label: string;
  if (d.kind === 'lsd') {
    cols = 4;
    inner = SECTION_ROWS.flat().map((n) => `<div class="${n === d.lsd ? 'on' : ''}">${n}</div>`).join('');
    caption = `Section ${d.sec}`; label = `Section ${d.sec}, LSD ${d.lsd} highlighted`;
  } else if (d.kind === 'quarter') {
    cols = 2;
    inner = ['NW', 'NE', 'SW', 'SE'].map((q) => `<div class="${q === d.quarter ? 'on' : ''}">${q}</div>`).join('');
    caption = `Section ${d.sec}`; label = `Section ${d.sec}, ${d.quarter} quarter highlighted`;
  } else {
    cols = 1; inner = `<div class="on">${d.sec}</div>`; caption = `Section ${d.sec}`; label = `Section ${d.sec}`;
  }
  return `<div class="zoom">
    <figure><div class="grid twp" role="img" aria-label="Township ${d.twp}, range ${d.rge} W${d.mer}, section ${d.sec} highlighted">${twp}</div>
      <figcaption>Twp ${d.twp}, Rge ${d.rge} W${d.mer}</figcaption></figure>
    <span class="arrow">${I.arrow}</span>
    <figure><div class="grid sec" style="grid-template-columns: repeat(${cols}, 1fr)" role="img" aria-label="${label}">${inner}</div>
      <figcaption>${caption}</figcaption></figure>
  </div>`;
}

function accuracyHtml(loc: Location) {
  const icon = loc.accuracy === 'approximate' ? I.warn : I.check;
  return `<span class="acc ${loc.accuracy}">${icon}${esc(loc.accuracyText)}</span>`;
}

function lookupHtml(): string {
  const loading = !locator && !loadError;
  let body = '';
  if (current) {
    const { d, loc, lld } = current;
    const fav = store.favouriteFor(lld);
    body = `
      ${zoomHtml(d)}
      <div>
        <h2 class="title-lld">${esc(spaced(lld))}</h2>
        <p class="reading">${esc(describe(d))}. ${esc(loc.region)}.</p>
      </div>
      <div class="map-wrap"><div id="map"></div>
        <button class="map-toggle" data-act="toggle-map">${store.settings.map === 'satellite' ? 'Street map' : 'Satellite'}</button></div>
      <div class="coords"><span class="ll">${links.coordText(loc.lat, loc.lon)}</span>${accuracyHtml(loc)}</div>
      <button class="navigate" data-act="navigate">${I.nav}Navigate with Google Maps</button>
      <div class="row4">
        <button class="secondary" data-act="other-app">Other app</button>
        <button class="secondary" data-act="share">Share</button>
        <button class="secondary" data-act="copy">Copy</button>
        <button class="secondary" data-act="save" aria-pressed="${fav ? 'true' : 'false'}">${fav ? 'Saved' : 'Save'}</button>
      </div>
      <p class="source">Pin is the centre of the ${d.kind === 'lsd' ? 'LSD' : d.kind}. Source: ${esc(loc.source)}.</p>`;
  } else if (!error) {
    body = `<div class="empty"><strong>Find a land location</strong>
      Type an LSD like 01-30-050-01W4, a quarter like NE-14-047-22W3, or a section like 14-047-22W3.
      Works for Alberta and Saskatchewan, with or without signal.</div>`;
  }
  return `<main class="screen">
    <header class="top"><h1>LandLocator</h1>
      <div class="actions">
        <button class="icon-btn" data-act="go-settings" aria-label="Themes and map settings">${I.palette}</button>
        <button class="icon-btn" data-act="go-saved">${I.star}Saved</button>
      </div></header>
    <form class="search" data-act="find" autocomplete="off">
      <label for="lld">Land description</label>
      <div class="box">
        <input id="lld" name="lld" value="${esc(input)}" placeholder="01-30-050-01W4" inputmode="text" autocapitalize="characters" spellcheck="false" enterkeyhint="search">
        <button class="find" type="submit" ${loading ? 'disabled' : ''}>${loading ? '…' : 'Find'}</button>
      </div>
      ${loadError ? `<p class="error" role="alert">${esc(loadError)}</p>` : ''}
      ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
      ${loading ? '<p class="hint">Loading survey data…</p>' : ''}
    </form>
    ${body}
  </main>`;
}

function glyphHtml(p: Place): string {
  const d = parse(p.lld);
  if (!d.ok) return '';
  const v = d.value;
  let cols = 1, on = 0;
  if (v.kind === 'lsd') { cols = 4; const c = lsdCell(v.lsd!); on = (3 - c.row) * 4 + c.col; }
  else if (v.kind === 'quarter') { cols = 2; const c = QUARTER_CELL[v.quarter!]; on = (1 - c.row) * 2 + c.col; }
  const cells = Array.from({ length: cols * cols }, (_, i) => `<div class="${i === on ? 'on' : ''}"></div>`).join('');
  return `<div class="grid glyph" style="grid-template-columns: repeat(${cols}, 1fr)" aria-hidden="true">${cells}</div>`;
}

function placeRow(p: Place, editable: boolean): string {
  const when = new Date(p.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const meta = p.note || (p.approximate ? p.accuracyText : (editable ? `Saved ${when}` : `Looked up ${when}`));
  return `<li>
    <button class="open" data-act="open" data-id="${p.id}" data-list="${editable ? 'fav' : 'hist'}">
      ${glyphHtml(p)}
      <span class="text">${p.name ? `<span class="name">${esc(p.name)}</span>` : ''}
        <span class="lld">${esc(spaced(p.lld))}</span>
        <span class="meta ${p.approximate && !p.note ? 'approximate' : ''}">${esc(meta)}</span></span>
    </button>
    ${editable ? `<button class="edit" data-act="edit" data-id="${p.id}" aria-label="Edit ${esc(p.name || p.lld)}">${I.more}</button>` : ''}
    <button class="go" data-act="go" data-id="${p.id}" data-list="${editable ? 'fav' : 'hist'}" aria-label="Navigate to ${esc(p.name || p.lld)}">${I.nav}</button>
  </li>`;
}

function savedHtml(): string {
  const fav = savedTab === 'favourites';
  const items = fav ? store.favourites : store.history;
  const list = items.length
    ? `<ul class="list">${items.map((p) => placeRow(p, fav)).join('')}</ul>`
    : `<div class="empty"><strong>${fav ? 'No favourites yet' : 'No history yet'}</strong>
        ${fav ? 'Look up a location and tap Save to keep it here with a name and notes.' : 'Locations you look up appear here.'}</div>`;
  return `<main class="screen">
    <header class="top"><div style="display:flex;align-items:center;gap:2px">
      <button class="icon-btn back" data-act="go-lookup" aria-label="Back to look up">${I.back}</button><h1>Saved places</h1></div></header>
    <div class="tabs" role="tablist">
      <button role="tab" aria-selected="${fav}" data-act="tab" data-tab="favourites">Favourites</button>
      <button role="tab" aria-selected="${!fav}" data-act="tab" data-tab="history">History</button>
    </div>
    ${list}
    ${!fav && items.length ? '<button class="link-btn" data-act="clear-history">Clear history</button>' : ''}
  </main>`;
}

function settingsHtml(): string {
  const t = store.settings.theme, m = store.settings.map;
  const themeCards = THEMES.map((th) => `
    <button class="theme-card" role="radio" aria-checked="${th.id === t}" data-act="theme" data-theme-id="${th.id}">
      <span class="sw">${th.sw.map((c) => `<span style="background:${c}"></span>`).join('')}</span>
      <b>${th.name}</b><small>${th.blurb}</small></button>`).join('');
  const mapBtn = (id: MapStyle, label: string) =>
    `<button class="theme-card" role="radio" aria-checked="${m === id}" data-act="map-style" data-map="${id}"><b>${label}</b></button>`;
  return `<main class="screen">
    <header class="top"><div style="display:flex;align-items:center;gap:2px">
      <button class="icon-btn back" data-act="go-lookup" aria-label="Back to look up">${I.back}</button><h1>Look and map</h1></div></header>
    ${installHtml()}
    <h2 class="section-title">Theme</h2>
    <div class="themes" role="radiogroup" aria-label="Theme">${themeCards}</div>
    <h2 class="section-title">Map</h2>
    <div class="radio-row" role="radiogroup" aria-label="Map">${mapBtn('satellite', 'Satellite')}${mapBtn('street', 'Street map')}</div>
    <div class="about">
      <h2 class="section-title" style="color:var(--ink)">About the locations</h2>
      <p>Alberta locations come from the Alberta Township System survey data published by the Government of Alberta, and are usually within 10 m.</p>
      <p>Saskatchewan's official grid isn't free to use, so LandLocator calculates it and corrects it with public well locations from the Government of Saskatchewan. Most places are within 100 to 250 m. Remote areas with no wells nearby are marked approximate.</p>
      <p>The pin is the centre of the LSD, quarter or section. Always confirm access and ownership on site.</p>
      <p>Contains information licensed under the Open Government Licence – Alberta. Contains information licensed under the Government of Saskatchewan Standard Unrestricted Use Data Licence (Version 2.0). LandLocator isn't affiliated with or endorsed by either government.</p>
      <p><a href="https://github.com/Vibeanzo/LandLocator" target="_blank" rel="noopener" style="color:var(--brand)">Source code on GitHub</a></p>
    </div>
  </main>`;
}

function render() {
  map?.destroy(); map = null;
  app.innerHTML = view === 'lookup' ? lookupHtml() : view === 'saved' ? savedHtml() : settingsHtml();
  if (view === 'lookup' && current) {
    map = new ResultMap($('#map'), store.settings.map);
    map.show(current.loc.lat, current.loc.lon, current.loc.outline, cssVar('--accent'), cssVar('--brand'));
  }
}

// ---------- actions ----------
function toast(msg: string) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

function placeFromCurrent(): Place {
  const { d, loc, lld } = current!;
  return { id: crypto.randomUUID(), lld, kind: d.kind, lat: loc.lat, lon: loc.lon, accuracyText: loc.accuracyText,
           approximate: loc.accuracy === 'approximate', at: Date.now() };
}

function find(text: string, record = true) {
  input = text;
  error = '';
  if (!locator) return render();
  const p = parse(text);
  if (!p.ok) { error = p.error; current = null; return render(); }
  const r = locator.locate(p.value);
  if (!r.ok) { error = r.error; current = null; return render(); }
  current = { d: p.value, loc: r.value, lld: format(p.value) };
  input = current.lld;
  if (record) store.addHistory(placeFromCurrent());
  render();
}

function findPlace(id: string, list: string): Place | undefined {
  return (list === 'fav' ? store.favourites : store.history).find((p) => p.id === id);
}

function currentShare() {
  const fav = store.favouriteFor(current!.lld);
  return links.shareText({ name: fav?.name, lld: current!.lld, lat: current!.loc.lat, lon: current!.loc.lon, note: fav?.note });
}

function openDialog(html: string): HTMLDialogElement {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = html;
  document.body.appendChild(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
  return dlg;
}

function otherAppDialog(lat: number, lon: number, label: string) {
  const os = deviceOs();
  const first = os === 'ios' ? `<button class="btn-plain" data-url="${esc(links.appleMaps(lat, lon, label))}">Apple Maps</button>`
    : os === 'android' ? `<button class="btn-plain" data-url="${esc(links.geoUri(lat, lon, label))}">Choose a maps app</button>` : '';
  const dlg = openDialog(`<h2>Open in another app</h2><div class="app-list">
    ${first}
    <button class="btn-plain" data-url="${esc(links.wazeNavigate(lat, lon))}">Waze</button>
    <button class="btn-plain" data-url="${esc(links.googlePin(lat, lon))}">Google Maps (pin only)</button>
    <div class="buttons"><button class="btn-plain" value="cancel" data-close>Cancel</button></div></div>`);
  dlg.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.url) openExternal(b.dataset.url);
    dlg.close();
  });
}

function editDialog(p: Place, isNew: boolean) {
  const dlg = openDialog(`<h2>${isNew ? 'Save place' : 'Edit place'}</h2>
    <form method="dialog">
      <p style="margin:0" class="condensed"><b style="font-size:22px;color:var(--brand)">${esc(spaced(p.lld))}</b></p>
      <label>Name<input name="name" value="${esc(p.name ?? '')}" placeholder="Smith lease wellsite" maxlength="80"></label>
      <label>Notes<textarea name="note" rows="3" maxlength="300" placeholder="Gate on the north side">${esc(p.note ?? '')}</textarea></label>
      <div class="buttons">
        ${isNew ? '' : '<button type="button" class="btn-danger" data-del>Remove</button>'}
        <button type="button" class="btn-plain" data-cancel>Cancel</button>
        <button class="btn-primary" type="submit">Save</button>
      </div>
    </form>`);
  const form = dlg.querySelector('form')!;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    await store.saveFavourite({ ...p, name: String(fd.get('name') ?? '').trim() || undefined,
                                note: String(fd.get('note') ?? '').trim() || undefined });
    dlg.close(); toast(isNew ? 'Saved to favourites' : 'Changes saved'); render();
  });
  dlg.querySelector('[data-cancel]')!.addEventListener('click', () => dlg.close());
  dlg.querySelector('[data-del]')?.addEventListener('click', async () => {
    await store.removeFavourite(p.id); dlg.close(); toast('Removed from favourites'); render();
  });
}

app.addEventListener('submit', (e) => {
  const form = e.target as HTMLFormElement;
  if (form.dataset.act !== 'find') return;
  e.preventDefault();
  (document.activeElement as HTMLElement)?.blur(); // close the keyboard
  find(($('#lld') as unknown as HTMLInputElement).value);
});

app.addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === 'lld') input = t.value;
});

app.addEventListener('click', async (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el || el.tagName === 'FORM') return;
  const act = el.dataset.act!;
  switch (act) {
    case 'go-saved': view = 'saved'; render(); break;
    case 'go-settings': view = 'settings'; render(); break;
    case 'go-lookup': view = 'lookup'; render(); break;
    case 'tab': savedTab = el.dataset.tab as typeof savedTab; render(); break;
    case 'toggle-map':
      await store.saveSettings({ map: store.settings.map === 'satellite' ? 'street' : 'satellite' });
      render(); break;
    case 'navigate': openExternal(links.googleNavigate(current!.loc.lat, current!.loc.lon)); break;
    case 'other-app': otherAppDialog(current!.loc.lat, current!.loc.lon, current!.lld); break;
    case 'share': if (!(await shareText(current!.lld, currentShare()))) toast('Copied. Paste it into a message'); break;
    case 'copy': await copyText(`${links.coordText(current!.loc.lat, current!.loc.lon)}`); toast('Coordinates copied'); break;
    case 'save': {
      const fav = store.favouriteFor(current!.lld);
      editDialog(fav ?? placeFromCurrent(), !fav); break;
    }
    case 'open': {
      const p = findPlace(el.dataset.id!, el.dataset.list!);
      if (p) { view = 'lookup'; find(p.lld, el.dataset.list !== 'hist'); }
      break;
    }
    case 'go': {
      const p = findPlace(el.dataset.id!, el.dataset.list!);
      if (p) openExternal(links.googleNavigate(p.lat, p.lon));
      break;
    }
    case 'edit': { const p = findPlace(el.dataset.id!, 'fav'); if (p) editDialog(p, false); break; }
    case 'clear-history': await store.clearHistory(); render(); break;
    case 'theme': await store.saveSettings({ theme: el.dataset.themeId as ThemeId }); applyTheme(); render(); break;
    case 'install':
      if (installPrompt) { await installPrompt.prompt(); installPrompt = null; render(); }
      break;
    case 'map-style': await store.saveSettings({ map: el.dataset.map as MapStyle }); render(); break;
  }
});

// ---------- web app install ----------
interface InstallPrompt extends Event { prompt(): Promise<void> }
let installPrompt: InstallPrompt | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e as InstallPrompt;
  if (view === 'settings') render();
});
window.addEventListener('appinstalled', () => { installPrompt = null; if (view === 'settings') render(); });
const standalone = () => window.matchMedia('(display-mode: standalone)').matches;

function installHtml(): string {
  if (isNative() || standalone()) return '';
  const how = installPrompt
    ? '<button class="btn-primary" style="min-height:50px;border-radius:6px;font-weight:700" data-act="install">Install LandLocator</button>'
    : deviceOs() === 'ios'
      ? '<p class="hint">In Safari, tap the Share button, then Add to Home Screen.</p>'
      : '<p class="hint">Use your browser menu and choose Install app or Add to Home screen.</p>';
  return `<h2 class="section-title">Add to your home screen</h2>
    <p class="hint" style="margin-top:0">It opens like an app and finds locations without signal.</p>${how}`;
}

// ---------- start ----------
if (!isNative() && 'serviceWorker' in navigator) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {});
}

(async () => {
  const intro = startIntro();
  if (isNative()) SplashScreen.hide({ fadeOutDuration: 0 }).catch(() => {}); // the intro takes over from the splash
  await store.load();
  applyTheme();
  render();
  await Promise.all([loadData(), intro.done]);
  if (input) find(input); else render();
  await intro.finish();
})();
