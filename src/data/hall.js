/* ---- Prestaties en geschenken: het venster ---- */
// Uit app.js gehaald (audit 15/12/2026, A10-006): het venster #feats met de tabbladen Prestaties en Geschenken, de
// tegels, de rang bovenaan en de rangbadge in Instellingen en onder de lijst. Rekenen gebeurt in feats.js; wanneer er
// iets ontgrendelt en wat een geschenk doet, beslist app.js (de regisseur). Hier enkel tekenen en de klikken in het venster.

import { tx, LOCALE } from '../core/i18n.js';
import { badgeSvg, rankSvg, rankMetal, RANK_BOX } from '../core/badge.js';
import { GIFTS, giftsAt } from '../core/gifts.js';
import { FEATS, RANK_NAMES, GROUPS, groupName } from './feats.js';

const $ = id => document.getElementById(id);
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const DAY_MS = 86400000;
const DATE_SHORT = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

// dialog: het venster #feats; now(): stand van de prestaties (evaluate uit feats.js); giftState(): {level, prefs};
// toggleGift(id): een geschenk aan of uit (app.js bewaart en past toe)
export function createHall({ dialog, now, giftState, toggleGift }) {
  // Geschenken staan in een eigen tabblad naast Prestaties (P3 met schakelaar S1, Victor 10/11/2026): niet vooraan bij het
  // openen, wel één tik ver. De knop Bekijk in de geschenkmelding opent meteen dit tabblad.
  let featsTab = 'feats';
  function giftSection() {
    const sec = el('section', 'feats-group is-gifts');
    const ul = el('ul', 'feats-grid');
    ul.append(...GIFTS.map(giftTile));
    sec.append(el('p', 'gifts-note', tx('gifts.note')), ul);
    return sec;
  }
  function giftTile(g) {
    // G1 Inkt (Victor, 10/11/2026, in plaats van de schakelaar): de hele tegel is de knop. Aan krijgt ze een zweem van het
    // metaal van de rang met een fijn zeshoekig raster, die openvloeit vanaf de tik; uit staat het rangteken in grafiet.
    const { level, prefs } = giftState();
    const got = g.rank <= level;
    const li = el('li');
    const tile = el(got ? 'button' : 'div', `feat gift${got ? ' is-got' : ''}`);
    tile.style.setProperty('--tint', `var(--tier-${rankMetal(g.rank)})`);
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', RANK_BOX); icon.setAttribute('class', 'feat-badge gift-badge'); icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = rankSvg(g.rank);
    const body = el('span', 'feat-body');
    body.append(el('span', 'feat-name', got ? tx(`gift.${g.id}`) : tx('gift.locked')),
      el('span', 'feat-desc', got ? tx(`gift.${g.id}.desc`) : tx('gift.lockedDesc', { n: g.rank, name: RANK_NAMES[g.rank - 1] })));
    tile.append(icon, body);
    if (got) {
      tile.type = 'button';
      tile.setAttribute('role', 'switch');
      tile.setAttribute('aria-checked', String(!prefs.off[g.id]));
      tile.addEventListener('click', e => {
        const r = tile.getBoundingClientRect(), mouse = e.detail > 0;   // toetsenbord: vanuit het midden
        tile.style.setProperty('--x', `${mouse ? e.clientX - r.left : r.width / 2}px`);
        tile.style.setProperty('--y', `${mouse ? e.clientY - r.top : r.height / 2}px`);
        toggleGift(g.id);
        tile.setAttribute('aria-checked', String(!giftState().prefs.off[g.id]));   // ter plaatse, zodat de inkt zichtbaar vloeit
      });
    }
    li.append(tile);
    return li;
  }
  function renderFeatsBadge(r = now()) {
    const b = $('feats-badge'), hint = $('stats-rank-hint');
    if (b) {
      b.style.setProperty('--tier', `var(--tier-${rankMetal(r.rank.level)})`);
      b.style.setProperty('--rank-cut', 'var(--surface)');
      if (r.stars) {
        b.innerHTML = `<svg viewBox="${RANK_BOX}" aria-hidden="true">${rankSvg(r.rank.level)}</svg><span>${tx('feats.badge', { rank: r.rank.name, n: r.points.toLocaleString(LOCALE) })}</span>`;
      } else {
        b.innerHTML = `<span>${tx('feats.title')}</span>`;
      }
    }
    if (hint) {
      hint.hidden = !r.stars;
      if (r.stars) {
        hint.style.setProperty('--tier', `var(--tier-${rankMetal(r.rank.level)})`);
        hint.style.setProperty('--rank-cut', 'var(--bg)');
        hint.innerHTML = `<svg viewBox="${RANK_BOX}" aria-hidden="true">${rankSvg(r.rank.level)}</svg><span class="stats-rank-name">${r.rank.name}</span>`;
        hint.title = `${r.rank.name} · ${r.points.toLocaleString(LOCALE)} pts (${tx('feats.title')})`;
      }
    }
  }
  function renderFeats() {
    const r = now();
    $('feats-level').textContent = tx('feats.level', { n: r.rank.level });
    $('feats-rankname').textContent = r.rank.name;
    $('feats-rank-badge').innerHTML = rankSvg(r.rank.level);
    $('feats-rank').style.setProperty('--tier', `var(--tier-${rankMetal(r.rank.level)})`);
    const pts = tx('feats.points', { n: r.points.toLocaleString(LOCALE) });
    $('feats-points').textContent = r.rank.next ? `${pts} · ${tx('feats.next', { n: (r.rank.next.at - r.points).toLocaleString(LOCALE), name: r.rank.next.name })}` : `${pts} · ${tx('feats.max')}`;
    $('feats-bar').style.width = `${r.rank.next ? Math.round((r.points - r.rank.from) / (r.rank.next.at - r.rank.from) * 100) : 100}%`;
    const list = $('feats-list');
    // Recent bovenaan (Victor, 01/11/2026: niet zoeken of scrollen naar wat je net behaalde): de vier laatst behaalde
    // prestaties, nieuwste eerst; minder dan een dag oud krijgt een rood stipje. Ze staan daarna ook gewoon in hun groep.
    const recent = r.list.filter(x => x.at).sort((a, b) => b.at - a.at).slice(0, RECENT_FEATS);
    const groups = GROUPS.map(([g]) => {
      const items = r.list.filter(x => x.group === g);
      const got = items.filter(x => x.at || x.value >= x.goal).length;
      return featSection(groupName(g), `${got}/${items.length}`, items);
    });
    // titel en teller linksboven en rechtsboven volgen het tabblad (Victor, 10/11/2026: geen getal naast de tabs)
    const gifts = featsTab === 'gifts';
    $('feats-title').textContent = tx(gifts ? 'gifts.title' : 'feats.title');
    $('feats-count').textContent = gifts ? tx('feats.count', { a: giftsAt(giftState().level).length, b: GIFTS.length }) : tx('feats.count', { a: r.earned, b: FEATS.length });
    for (const t of ['feats', 'gifts']) $(`feats-tab-${t}`).setAttribute('aria-selected', String(featsTab === t));
    list.setAttribute('aria-labelledby', `feats-tab-${featsTab}`);
    if (featsTab === 'gifts') { list.replaceChildren(giftSection()); return; }
    list.replaceChildren(...(recent.length ? [featSection(tx('feats.recent'), '', recent, true)] : []), ...groups);
  }
  const RECENT_FEATS = 4;   // vier past zonder gat in het raster van twee kolommen
  function gotLabel(at) {   // vandaag, gisteren of de datum
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / DAY_MS);
    return days === 0 ? tx('feats.gotToday') : days === 1 ? tx('feats.gotYesterday') : tx('feats.got', { date: DATE_SHORT.format(at) });
  }
  function featSection(title, count, items, isRecent = false) {
    const sec = el('section', `feats-group${isRecent ? ' is-recent' : ''}`);
    const h = el('h3', 'feats-group-title', title);
    h.append(el('span', '', count));
    const ul = el('ul', 'feats-grid');
    ul.append(...items.map(x => featTile(x, isRecent)));
    sec.append(h, ul);
    return sec;
  }
  function featTile(x, isRecent) {
    const earned = Boolean(x.at) || x.value >= x.goal, hidden = x.secret && !earned;
    const fresh = isRecent && x.at && Date.now() - x.at < DAY_MS;
    const li = el('li', `feat tier-${x.tier}${earned ? ' is-got' : ''}${fresh ? ' is-fresh' : ''}`);
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '-12 -12 24 24'); icon.setAttribute('class', 'feat-badge'); icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = badgeSvg(hidden, x.tier);
    const body = el('div', 'feat-body');
    const name = el('p', 'feat-name', hidden ? tx('feats.secret') : x.name);
    name.append(el('span', 'feat-pts', `+${x.points}`));
    body.append(name, el('p', 'feat-desc', hidden ? tx('feats.secretDesc') : x.desc));
    if (earned) body.append(el('p', 'feat-meta', x.at ? gotLabel(x.at) : ''));
    else if (x.goal > 1 && !hidden) {
      const bar = el('div', 'feat-bar'), fill = el('i');
      fill.style.width = `${Math.round(x.value / x.goal * 100)}%`;
      bar.append(fill);
      body.append(bar, el('p', 'feat-meta', `${x.value.toLocaleString(LOCALE)} / ${x.goal.toLocaleString(LOCALE)}`));
    }
    li.append(icon, body);
    return li;
  }
  function openFeats(tab) {
    featsTab = tab === 'gifts' ? 'gifts' : 'feats';   // ook als klik-handler: dan is tab een event, dus Prestaties
    renderFeats();
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.feats-card').scrollTop = 0;
  }
  $('feats-close').addEventListener('click', () => dialog.close());
  for (const t of ['feats', 'gifts']) $(`feats-tab-${t}`).addEventListener('click', () => { featsTab = t; renderFeats(); dialog.querySelector('.feats-card').scrollTop = 0; });
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

  return { render: renderFeats, badge: renderFeatsBadge, open: openFeats };
}
