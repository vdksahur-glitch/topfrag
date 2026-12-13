/* Topfrag website: pages and rendering. */
(function () {
  'use strict';
  const TF = window.TF, API = window.TFApi, C = window.TOPFRAG_SITE || {};
  const view = document.getElementById('view');

  // ---------- helpers ----------
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const int = n => n == null || !isFinite(n) ? '–' : Math.round(n).toLocaleString('en-US');
  const kd = n => n == null || !isFinite(n) ? '–' : (+n).toFixed(2);
  const pct = (n, d = 1) => n == null || !isFinite(n) ? '–' : (n * 100).toFixed(d) + '%';
  const pct100 = (n, d = 1) => n == null || !isFinite(n) ? '–' : (+n).toFixed(d) + '%';
  const signed = n => n == null ? '' : (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(Math.round(n));
  const initials = n => String(n || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';
  const qName = q => q === 'flex' ? 'Ranked Flex' : 'Ranked Solo/Duo';
  const qShort = q => q === 'flex' ? 'Flex' : 'Solo/Duo';
  const platName = p => API.PLATS[API.platKey(p)] || 'PC';
  function ago(iso) {
    const t = Date.parse(iso); if (!t) return '';
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + 'm ago'; if (s < 86400) return Math.round(s / 3600) + 'h ago';
    if (s < 86400 * 30) return Math.round(s / 86400) + 'd ago';
    return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function dayLabel(iso) {
    const d = new Date(iso); if (isNaN(d)) return 'Earlier';
    const today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === y.toDateString()) return 'Yesterday';
    return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  }
  const playerHref = (plat, name, tab) => `#/p/${API.platKey(plat)}/${encodeURIComponent(name)}${tab && tab !== 'overview' ? '/' + tab : ''}`;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('tf:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tf:' + k, JSON.stringify(v)); } catch (e) { /* off */ } }
  };
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast fade'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  function wrColor(wr) { if (wr == null) return 'var(--s4)'; return wr >= 0.55 ? 'var(--win)' : wr >= 0.48 ? 'var(--acc2)' : wr >= 0.42 ? 'var(--amber)' : 'var(--loss)'; }
  function kdClass(v) { return v == null ? '' : v >= 1.2 ? 'win' : v < 0.9 ? 'loss' : ''; }

  // ---------- rank emblem (Topfrag's own design) ----------
  function emblem(rank, size) {
    size = size || 56;
    const tier = rank ? rank.tier : 'Unranked', col = rank && rank.color || '#6B7280';
    const id = 'e' + Math.random().toString(36).slice(2, 8);
    const divs = { V: 1, IV: 2, III: 3, II: 4, I: 5 }[rank && rank.div] || 0;
    let inner = '';
    if (tier === 'Champion') inner = `<path d="M32 17l4.2 8.6 9.4 1.3-6.8 6.6 1.6 9.4L32 38.5l-8.4 4.4 1.6-9.4-6.8-6.6 9.4-1.3z" fill="#fff" opacity=".95"/>`;
    else if (tier === 'Unranked') inner = `<text x="32" y="37" text-anchor="middle" font-family="Barlow SC, sans-serif" font-weight="800" font-size="13" fill="#9AA3B5">UNR</text>`;
    else for (let i = 0; i < divs; i++) { const y = 41 - i * 5.2; inner += `<path d="M21 ${y}l11-6.2 11 6.2v3.2l-11-6.2-11 6.2z" fill="#fff" opacity="${0.55 + i * 0.1}"/>`; }
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}"/><stop offset="1" stop-color="${col}" stop-opacity=".55"/></linearGradient></defs>
      <path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="url(#${id})" ${tier === 'Unranked' ? 'fill-opacity=".25"' : ''}/>
      <path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
      <path d="M32 9.5l19.5 11.3v22.4L32 54.5 12.5 43.2V20.8z" fill="rgba(0,0,0,.28)"/>${inner}</svg>`;
  }
  function avatar(p, cls) {
    if (p && p.avatar) return `<div class="avatar ${cls || ''}"><img src="${esc(p.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>`;
    return `<div class="avatar ${cls || ''}">${esc(initials(p && p.name))}</div>`;
  }
  function powered(p) {
    return `<div class="powered">Stats powered by <a href="${esc(API.statsccLink(p))}" target="_blank" rel="noopener">stats.cc</a></div>`;
  }
  function errorBox(e, retry) {
    const code = e && e.code;
    const title = code === 'not_found' ? 'Player not found' : code === 'bad_name' ? 'Check the name' : code === 'busy' ? 'Busy right now' : code === 'test_stage' ? 'Not available yet' : 'Something went wrong';
    return `<div class="empty fade"><div class="big">${title}</div><p>${esc(e && e.message || 'Please try again.')}</p>${retry ? '<button class="btn" data-retry>Try again</button> ' : ''}<a class="btn-ghost" href="#/">Back to search</a></div>`;
  }
  const skel = (h, w) => `<div class="skel" style="height:${h}px;${w ? 'width:' + w : ''}"></div>`;

  // ---------- possible-cheater flag (rules shared with the app) ----------
  function cheatPop(btn, p, r, queue) {
    $$('.pop').forEach(x => x.remove());
    const f2 = v => v == null || !isFinite(v) ? '–' : (+v).toFixed(2);
    const unit = (x, v) => v == null ? '–' : x.unit === '%' ? Math.round(v) + '%' : x.unit === 'x' ? f2(v) + 'x' : x.unit === 'level' ? (x.key === 'level' && v === x.limit ? 'under ' + int(v) : int(v)) : x.unit === 'games' ? int(v) : f2(v);
    const rows = r.signals.map(x => `<tr><td>${esc(x.label)}</td><td><b class="loss">${unit(x, x.value)}</b></td><td class="muted">${x.top == null ? '–' : typeof x.top === 'string' ? esc(x.top) : unit(x, x.top)}</td><td class="muted">${x.limit == null ? '–' : unit(x, x.limit)}</td></tr>`).join('');
    const hist = (r.history || []).map(h => `<tr><td>${esc(h.season)}</td><td>${esc(h.rank)}</td><td>${h.kd == null ? '–' : f2(h.kd)}</td><td>${int(h.matches)}</td></tr>`).join('');
    const games = (r.hsGames || []).map(g => `<tr><td>${esc(g.map || 'Match')}</td><td>${int(g.kills)}-${int(g.deaths)}</td><td><b class="loss">${Math.round(g.hs)}%</b></td><td class="muted">${g.endedAt ? esc(ago(g.endedAt)) : ''}</td></tr>`).join('');
    const base = r.base && r.base.fromBoard ? `the top ${int(r.base.players)} players on the ${qName(queue)} leaderboard (K/D ${f2(r.base.kd)})` : 'top players';
    let like = '';
    if (r.like) {
      const names = { kd: 'K/D', hs: 'Headshot share', level: 'Account level', kpr: 'Kills per round', hsGames: 'High-kill headshot games' };
      const v = (k, x) => k === 'hs' || k === 'hsGames' ? Math.round(x) + '%' : k === 'level' ? int(x) : f2(x);
      like = `<div class="pop-h">Compared with banned cheaters: ${int(r.like.score)}% alike</div><table><tr><td class="muted xs">Number</td><td class="muted xs">${esc(p.name)}</td><td class="muted xs">Typical</td><td class="muted xs">Banned</td></tr>${r.like.parts.map(x => `<tr><td>${esc(names[x.key] || x.key)}</td><td>${v(x.key, x.value)}</td><td class="muted">${v(x.key, x.normal)}</td><td class="muted">${v(x.key, x.banned)}</td></tr>`).join('')}</table><div class="muted xs">From ${int(r.like.banned)} players stats.cc lists as banned for cheating and ${int(r.like.normal)} other players.</div>`;
    }
    const pop = document.createElement('div'); pop.className = 'pop fade';
    pop.innerHTML = `<button class="pop-x" aria-label="Close">×</button><h3><span class="flag-c${r.strong ? '' : ' mild'} sm">C</span> Possible cheater</h3><div class="dim sm"><b>${r.strong ? 'Very unusual' : 'Unusual'} stats, not proof.</b> These numbers sit well past ${base}. Very strong players, smurfs, shared accounts and hot streaks can look like this too. Only a ban from Ubisoft confirms cheating.</div>
      <ul class="sm" style="margin:10px 0 0;padding-left:18px">${(r.reasons || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${rows ? `<table><tr><td class="muted xs">What stands out</td><td class="muted xs">${esc(p.name)}</td><td class="muted xs">Top players</td><td class="muted xs">Flag line</td></tr>${rows}</table>` : ''}
      ${games ? `<div class="pop-h">Games with ${TF.SUS.gameKills}+ kills and ${TF.SUS.gameHs}%+ headshots</div><table>${games}</table>` : ''}
      ${like}
      ${hist ? `<div class="pop-h">Rank history · ${esc(qName(queue))}</div><table><tr><td class="muted xs">Season</td><td class="muted xs">Best rank</td><td class="muted xs">K/D</td><td class="muted xs">Games</td></tr>${hist}</table>` : ''}
      <div class="muted xs" style="margin-top:10px">Worked out in your browser from public stats.cc numbers. Please don't harass anyone over it; report players in game if you think they cheat.</div>`;
    document.body.appendChild(pop);
    $('.pop-x', pop).onclick = () => pop.remove();
    const b = btn.getBoundingClientRect();
    pop.style.top = Math.max(12, Math.min(window.innerHeight - pop.offsetHeight - 12, b.bottom + 8)) + 'px';
    pop.style.left = Math.max(12, Math.min(window.innerWidth - pop.offsetWidth - 12, b.left - 20)) + 'px';
    setTimeout(() => document.addEventListener('click', function off(ev) { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('click', off); } }), 0);
  }
  async function addFlag(p, queue) {
    let r = null;
    try { r = await API.cheatCheck(p, queue, P && P.p === p ? P.hist : null); } catch (e) { return; }
    if (!r || !r.possible || !stillOn(p)) return;
    const host = $('.p-name'); if (!host || $('#flagC')) return;
    host.insertAdjacentHTML('beforeend', `<button class="flag-c${r.strong ? '' : ' mild'}" id="flagC" title="Possible cheater: ${r.strong ? 'very ' : ''}unusual stats, not proof. Click for the numbers.">C</button>`);
    $('#flagC').onclick = ev => { ev.stopPropagation(); cheatPop(ev.currentTarget, p, r, queue); };
  }

  // ---------- search (header and home) ----------
  function parseQuery(q, plat) {
    q = String(q || '').trim();
    if (/[\/]/.test(q)) {
      try {
        const parts = decodeURIComponent(q).split(/[\/?#]/).filter(Boolean);
        const hit = parts.reverse().find(x => TF.NAME_RE.test(x) && !/^(siege|r6|profile|overview|pc|psn|xbl|uplay|www|https?:?)$/i.test(x));
        if (hit) return hit;
      } catch (e) { /* plain text */ }
    }
    // Ubisoft names have no spaces; Xbox gamertags can.
    return API.platKey(plat) === 'pc' ? q.replace(/\s+/g, '') : q.replace(/\s+/g, ' ');
  }
  function goPlayer(name, plat) {
    name = parseQuery(name, plat);
    if (!name) return;
    location.hash = playerHref(plat || 'pc', name);
  }
  function wireSearch(form) {
    if (!form || form._wired) return; form._wired = true;
    const input = form.querySelector('input'), sel = form.querySelector('select');
    if (sel) sel.value = store.get('plat', 'pc');
    let box = null, items = [], idx = -1, timer = 0, seq = 0;
    const close = () => { if (box) box.remove(); box = null; items = []; idx = -1; };
    const paint = () => {
      if (!items.length) return close();
      if (!box) { box = document.createElement('div'); box.className = 'suggest'; form.appendChild(box); }
      box.innerHTML = items.map((x, i) => `<button type="button" data-i="${i}" class="${i === idx ? 'on' : ''}"><span class="avatar sm">${esc(initials(x.name))}</span><b>${esc(x.name)}</b>${x.alias ? '<span class="muted xs">old name</span>' : ''}<span class="tag">${esc(platName(x.platform))}</span></button>`).join('');
      $$('button', box).forEach(b => b.addEventListener('mousedown', ev => { ev.preventDefault(); const it = items[+b.dataset.i]; close(); input.value = it.name; goPlayer(it.name, it.platform); }));
    };
    input.addEventListener('input', () => {
      clearTimeout(timer); const v = input.value.trim(); const my = ++seq;
      if (v.length < 3) return close();
      timer = setTimeout(async () => { const list = await API.search(v, sel ? sel.value : 'pc').catch(() => []); if (my !== seq) return; items = list.slice(0, 7); idx = -1; paint(); }, 380);
    });
    input.addEventListener('keydown', ev => {
      if (!items.length) return;
      if (ev.key === 'ArrowDown') { idx = (idx + 1) % items.length; paint(); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp') { idx = (idx - 1 + items.length) % items.length; paint(); ev.preventDefault(); }
      else if (ev.key === 'Escape') close();
    });
    input.addEventListener('blur', () => setTimeout(close, 120));
    if (sel) sel.addEventListener('change', () => store.set('plat', sel.value));
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      if (idx >= 0 && items[idx]) { const it = items[idx]; close(); return goPlayer(it.name, it.platform); }
      close(); goPlayer(input.value, sel ? sel.value : 'pc'); input.blur();
    });
  }
  function remember(name, plat) {
    const list = store.get('recent', []).filter(x => !(x.name.toLowerCase() === name.toLowerCase() && x.plat === plat));
    list.unshift({ name, plat }); store.set('recent', list.slice(0, 8));
  }

  // ---------- Home ----------
  const SEARCH_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  function sampleNotice() {
    return API.live() ? '' : '<div class="notice"><b>Preview.</b> Live stats switch on soon. Until then every player here is made up, so you can see how Topfrag looks.</div>';
  }
  async function home() {
    document.title = 'Topfrag: Rainbow Six Siege player stats';
    const recent = store.get('recent', []);
    view.innerHTML = `<section class="hero fade">
        <div class="kicker"><span class="tag acc">New</span> The Topfrag overlay scouts your lobby while you play</div>
        <h1>Every Siege stat.<br><em>None of the clutter.</em></h1>
        <p>Look up any Rainbow Six Siege player: rank, K/D, win rate, mains, best maps, seasons and recent matches.</p>
        <form class="search big" id="heroSearch" autocomplete="off" role="search">
          ${SEARCH_ICON}
          <input name="q" placeholder="Ubisoft name, PSN or Xbox gamertag" maxlength="200" spellcheck="false" aria-label="Player name">
          <select name="plat" aria-label="Platform"><option value="pc">PC</option><option value="psn">PlayStation</option><option value="xbl">Xbox</option></select>
          <button class="btn" type="submit">Search</button>
        </form>
        ${recent.length ? `<div class="recent">${recent.map(r => `<a href="${playerHref(r.plat, r.name)}">${esc(r.name)} <span class="muted">· ${esc(platName(r.plat))}</span></a>`).join('')}</div>` : ''}
        ${sampleNotice()}
      </section>
      <div class="home-grid">
        <div class="card top-list" id="topPc"><div class="card-h"><h2>Top PC · Solo/Duo</h2><a class="btn-ghost sm" href="#/leaderboard/solo/pc">Full board</a></div>${skel(300)}</div>
        <div class="card top-list" id="topConsole"><div class="card-h"><h2>Top Console · Solo/Duo</h2><a class="btn-ghost sm" href="#/leaderboard/solo/console">Full board</a></div>${skel(300)}</div>
      </div>
      ${promo()}
      <div class="features">
        <div class="card feature"><div class="ico">◆</div><h3>Both ranked queues</h3><p>Solo/Duo and Flex kept apart, with rank, peak, K/D, win rate and kills per match.</p></div>
        <div class="card feature"><div class="ico">▲</div><h3>Operators that matter</h3><p>Mains and best performers on attack and defense, with pick rate, K/D, win rate and headshots.</p></div>
        <div class="card feature"><div class="ico">◎</div><h3>Maps and seasons</h3><p>Strongest and weakest maps, plus every past season's rank side by side.</p></div>
      </div>`;
    wireSearch($('#heroSearch'));
    // Focus the search on computers only; on phones it would pop the keyboard over the page.
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) { const hi = $('#heroSearch input'); if (hi) hi.focus({ preventScroll: true }); }
    const fill = async (id, plat) => {
      const el = $('#' + id);
      try {
        const lb = await API.leaderboard('solo', plat, 1);
        el.innerHTML = el.querySelector('.card-h').outerHTML + lb.rows.slice(0, 8).map(r => topRow(r, plat)).join('') + `<div style="margin-top:10px">${powered()}</div>`;
      } catch (e) { el.innerHTML = el.querySelector('.card-h').outerHTML + `<div class="muted sm">${esc(e.message)}</div>`; }
    };
    fill('topPc', 'pc'); fill('topConsole', 'console');
  }
  function topRow(r, plat) {
    const pl = r.platform ? API.platKey(r.platform) : plat === 'console' ? 'psn' : 'pc';
    const inner = `<span class="pos p${r.pos}">${r.pos}</span>${emblem(r.rank, 30)}<b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</b><span class="dim tnum sm">${kd(r.kd)} K/D</span><b class="tnum">${int(r.rp)} RP</b>`;
    return r.hidden ? `<div class="row">${inner}</div>` : `<a class="row" href="${playerHref(pl, r.name)}">${inner}</a>`;
  }
  function promo() {
    return `<div class="card promo">
      <div>
        <span class="tag acc">Free for Windows</span>
        <h3 style="margin-top:12px">Know the lobby<br>before round one</h3>
        <p class="dim">Hold Tab in game and the Topfrag overlay reads the scoreboard, then shows every enemy's rank, K/D and mains, and what to ban.</p>
        <ul><li>Reads names from a screenshot, never touches the game</li><li>Ban advice from the current ranked map pool</li><li>Streamer-mode players stay hidden</li></ul>
        <a class="btn" href="${esc(C.APP_URL)}" target="_blank" rel="noopener">Download Topfrag</a> <a class="btn-ghost" href="#/app">How it works</a>
      </div>
      <div class="mock" aria-hidden="true">
        <div class="row" style="justify-content:space-between;margin-bottom:8px"><b style="font-family:var(--head);letter-spacing:.06em">ENEMY TEAM</b><span class="tag coral">Ban: Ash · Mute</span></div>
        ${[['Vexa.GG', 'Diamond II', '1.48'], ['Kestrel_007', 'Emerald I', '1.21'], ['RonaldRuss', 'Platinum III', '1.05'], ['SilentWire', 'Emerald IV', '0.97'], ['Player_2X8K', 'Hidden', '–']].map(([n, r, k]) => `<div class="mrow"><span>${n}</span><span class="dim">${r}</span><b class="tnum">${k}</b></div>`).join('')}
      </div>
    </div>`;
  }

  // ---------- App page ----------
  function appPage() {
    document.title = 'Topfrag overlay app';
    view.innerHTML = `<div class="lb-head"><div><h1>Topfrag overlay</h1><p class="dim" style="margin:6px 0 0">A free Windows app that scouts your Siege lobby.</p></div><a class="btn" href="${esc(C.APP_URL)}" target="_blank" rel="noopener">Download for Windows</a></div>
      ${promo()}
      <div class="features">
        <div class="card feature"><div class="ico">1</div><h3>Set Siege to Borderless</h3><p>The overlay draws on top of the game, and the scan needs to see the scoreboard.</p></div>
        <div class="card feature"><div class="ico">2</div><h3>Hold Tab</h3><p>Topfrag takes a screenshot, reads the ten names and looks up each player.</p></div>
        <div class="card feature"><div class="ico">3</div><h3>Ban and play</h3><p>See the enemy's mains and which operator and map to ban against them.</p></div>
      </div>
      <div class="card"><h2 style="margin-bottom:10px">Can it get me banned?</h2><p class="dim" style="margin:0">No. Topfrag is a normal window. It only reads a screenshot of your screen, like a screen recorder, and never reads game memory, injects anything or touches the game files. Windows may warn about a new app the first time you open it.</p></div>`;
  }

  // ---------- Leaderboard ----------
  async function leaderboard(queue, plat, page) {
    queue = queue === 'flex' ? 'flex' : 'solo'; plat = ['pc', 'console', 'all'].includes(plat) ? plat : 'pc'; page = Math.max(1, page | 0 || 1);
    document.title = `${qShort(queue)} leaderboard · Topfrag`;
    const L = (q, p, n) => `#/leaderboard/${q}/${p}${n > 1 ? '/' + n : ''}`;
    view.innerHTML = `<div class="lb-head fade"><div><h1>Leaderboards</h1><p class="dim" style="margin:6px 0 0">The highest ranked Siege players this season.</p></div>
        <div class="row" style="display:flex;gap:10px;flex-wrap:wrap">
          <div class="tabs"><a href="${L('solo', plat)}" class="${queue === 'solo' ? 'on' : ''}">Solo/Duo</a><a href="${L('flex', plat)}" class="${queue === 'flex' ? 'on' : ''}">Flex</a></div>
          <div class="tabs"><a href="${L(queue, 'pc')}" class="${plat === 'pc' ? 'on' : ''}">PC</a><a href="${L(queue, 'console')}" class="${plat === 'console' ? 'on' : ''}">Console</a><a href="${L(queue, 'all')}" class="${plat === 'all' ? 'on' : ''}">All</a></div>
        </div></div>${sampleNotice()}<div id="lbBody" style="margin-top:16px">${skel(160)}<div style="height:16px"></div>${skel(500)}</div>`;
    const body = $('#lbBody');
    let lb;
    try { lb = await API.leaderboard(queue, plat, page); } catch (e) { body.innerHTML = errorBox(e, true); $('[data-retry]', body).onclick = () => leaderboard(queue, plat, page); return; }
    const href = r => playerHref(r.platform || (plat === 'console' ? 'psn' : 'pc'), r.name);
    const podium = page === 1 ? `<div class="podium fade">${lb.rows.slice(0, 3).map(r => `<a class="card p${r.pos}" ${r.hidden ? '' : `href="${href(r)}"`}>${avatar(r)}<div class="pos p${r.pos}" style="font-size:13px">#${r.pos}</div><div class="nm">${esc(r.name)}</div><div class="row" style="display:flex;justify-content:center;gap:8px;align-items:center;margin-top:8px">${emblem(r.rank, 28)}<b class="tnum">${int(r.rp)} RP</b></div><div class="dim sm" style="margin-top:6px">${kd(r.kd)} K/D · ${pct(r.wr)} WR</div></a>`).join('')}</div>` : '';
    if (!lb.rows.length) { body.innerHTML = `<div class="card empty fade"><div class="big">No players yet</div><p>${page > 1 ? 'This board doesn\'t have that many pages.' : 'Nobody is on this board yet this season.'}</p>${page > 1 ? `<a class="btn-ghost" href="${L(queue, plat, 1)}">Back to page 1</a>` : ''}</div>`; return; }
    const delta = d => d == null || d === 0 ? '<span class="muted">–</span>' : `<span class="${d > 0 ? 'delta-up' : 'delta-down'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</span>`;
    body.innerHTML = podium + `<div class="card fade"><div class="tbl-wrap" style="margin-top:-8px"><table class="t"><thead><tr><th></th><th>#</th><th>Player</th><th>Rank</th><th class="r">RP</th><th class="r">K/D</th><th class="r">Win rate</th><th class="r">Matches</th><th></th></tr></thead><tbody>
      ${lb.rows.map(r => `<tr><td class="xs tnum">${delta(r.delta)}</td><td><span class="pos p${r.pos}">${r.pos}</span></td>
        <td>${r.hidden ? `<span class="name-cell muted">${avatar(r, 'sm')}Hidden player</span>` : `<a class="name-cell pl" href="${href(r)}">${avatar(r, 'sm')}${esc(r.name)}</a>`}</td>
        <td><span class="name-cell">${emblem(r.rank, 26)}<span class="sm">${esc(r.rank ? r.rank.name : '–')}</span></span></td>
        <td class="r tnum"><b>${int(r.rp)}</b></td><td class="r tnum ${kdClass(r.kd)}">${kd(r.kd)}</td><td class="r tnum">${pct(r.wr)}</td><td class="r tnum dim">${int(r.matches)}</td>
        <td class="r">${r.id && !r.hidden ? `<a class="muted xs" title="Open on stats.cc" href="${esc(API.statsccLink({ name: r.name, profileId: r.id }))}" target="_blank" rel="noopener">stats.cc ↗</a>` : ''}</td></tr>`).join('')}
      </tbody></table></div></div>
      <div class="pager">${page > 1 ? `<a class="btn-ghost sm" href="${L(queue, plat, page - 1)}">← Previous</a>` : ''}<span class="btn-ghost sm" style="pointer-events:none">Page ${page}</span>${lb.more ? `<a class="btn-ghost sm" href="${L(queue, plat, page + 1)}">Next →</a>` : ''}</div>
      <div style="text-align:center">${powered()}${lb.updated ? ` <span class="muted xs">· Updated ${esc(ago(lb.updated))}</span>` : ''}</div>`;
  }

  // ---------- Player ----------
  const TABS = [['overview', 'Overview'], ['matches', 'Matches'], ['seasons', 'Seasons'], ['operators', 'Operators'], ['maps', 'Maps'], ['encounters', 'Encounters']];
  let P = null; // the player on screen: { key, p, hist }
  const getQueue = () => store.get('queue', 'solo');

  async function playerPage(plat, name, tab) {
    plat = API.platKey(plat); tab = TABS.some(t => t[0] === tab) ? tab : 'overview';
    const key = plat + '/' + name.toLowerCase();
    if (!P || P.key !== key) {
      P = { key, p: null, hist: null, err: null };
      view.innerHTML = `<div class="p-head"><div class="p-banner">${skel(84, '84px')}<div style="flex:1">${skel(38, '280px')}<div style="height:10px"></div>${skel(22, '200px')}</div></div></div>${skel(48)}<div style="height:16px"></div><div class="side-grid">${skel(360)}${skel(360)}</div>`;
      try { P.p = await API.player(plat, name); }
      catch (e) { if (P.key === key) { document.title = (e.code === 'not_found' || e.code === 'bad_name' ? 'Player not found' : 'Player') + ' · Topfrag'; view.innerHTML = errorBox(e, e.code !== 'not_found' && e.code !== 'bad_name'); const b = $('[data-retry]'); if (b) b.onclick = () => { P = null; playerPage(plat, name, tab); }; } return; }
      if (P.key !== key) return;
      remember(P.p.name || name, plat);
    }
    const p = P.p;
    document.title = `${p.name} · Siege stats · Topfrag`;
    const tags = [`<span class="tag">${esc(platName(p.platform))}</span>`];
    if (p.level) tags.push(`<span class="tag">Level ${int(p.level)}</span>`);
    if (p.seasonYear) tags.push(`<span class="tag">${esc(p.seasonYear)}</span>`);
    if (p.views) tags.push(`<span class="tag">${int(p.views)} views</span>`);
    if (p.cheater || p.banned) tags.push('<span class="tag coral">Banned for cheating</span>');
    if (p.hidden) tags.push('<span class="tag amber">Private profile</span>');
    if (p.sample) tags.push('<span class="tag amber">Preview player</span>');
    view.innerHTML = `<section class="p-head fade"><div class="p-banner">${avatar(p)}
        <div style="min-width:0"><div class="p-name">${esc(p.name)}</div><div class="p-tags">${tags.join('')}</div></div>
        <div class="p-actions">
          <a class="btn-ghost sm" href="${esc(API.statsccLink(p))}" target="_blank" rel="noopener">View on stats.cc ↗</a>
          ${p.hidden ? '' : '<button class="btn-ghost sm" id="btnRefresh" title="Ask for the newest stats">⟳ Update</button>'}
          <button class="btn-ghost sm" id="btnShare">Copy link</button>
        </div></div></section>
      ${p.hidden ? '' : `<div class="p-nav"><div class="tabs">${TABS.map(([k, l]) => `<a href="${playerHref(plat, p.name, k)}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('')}</div>
        ${tab === 'seasons' || tab === 'matches' ? '' : `<div class="tabs" id="queueTabs"><button data-q="solo" class="${getQueue() === 'solo' ? 'on' : ''}">Solo/Duo</button><button data-q="flex" class="${getQueue() === 'flex' ? 'on' : ''}">Flex</button></div>`}</div>`}
      ${p.sample ? sampleNotice() : ''}
      <div id="pBody" style="margin-top:16px"></div>
      <div style="margin-top:18px">${powered(p)}</div>`;
    $('#btnShare').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(location.href).then(() => toast('Link copied'), () => toast(location.href)); };
    const rb = $('#btnRefresh');
    if (rb) rb.onclick = async () => {
      rb.disabled = true; rb.textContent = 'Updating…';
      try { await API.refresh(p); P = null; await playerPage(plat, name, tab); toast('Stats updated'); }
      catch (e) { rb.disabled = false; rb.textContent = '⟳ Update'; toast(e.message || 'Couldn\'t update right now'); }
    };
    $$('#queueTabs button').forEach(b => b.onclick = () => { store.set('queue', b.dataset.q); playerPage(plat, name, tab); });
    const body = $('#pBody');
    if (p.hidden) { body.innerHTML = `<div class="empty"><div class="big">This profile is private</div><p>${esc(p.name)} hides their stats, so Topfrag shows nothing more. Players in streamer mode stay hidden too.</p></div>`; return; }
    const queue = getQueue();
    addFlag(p, queue);
    try {
      if (tab === 'overview') await overview(body, p, queue);
      else if (tab === 'operators') await operatorsTab(body, p, queue);
      else if (tab === 'maps') await mapsTab(body, p, queue);
      else if (tab === 'matches') await matchesTab(body, p);
      else if (tab === 'seasons') seasonsTab(body, p);
      else if (tab === 'encounters') await encountersTab(body, p, queue);
    } catch (e) { body.innerHTML = errorBox(e, true); const b = $('[data-retry]', body); if (b) b.onclick = () => playerPage(plat, name, tab); }
  }
  const stillOn = p => P && P.p === p;

  async function getHist(p) {
    if (P && P.p === p && P.hist) return P.hist;
    const h = await API.history(p, 20);
    if (P && P.p === p) P.hist = h;
    return h;
  }

  function rankCard(board, queue, main) {
    const has = board && board.played;
    const r = has ? board.rank : TF.rankFromRP(0, 0), pk = has ? board.peak : null;
    const t = r.tier !== 'Champion' && r.tier !== 'Unranked' ? TF.TIERS.find(x => x.name === r.tier) : null;
    const into = t ? ((board.rp - t.min) % 100) : null;
    return `<div class="card rank-card" style="--glow:${r.color}26">
      <div class="card-h"><h2>${qName(queue)}</h2>${board && board.position ? `<span class="tag acc">#${int(board.position)}</span>` : ''}</div>
      <div class="rank-main">${emblem(r, main ? 78 : 58)}<div><div class="rank-name" style="color:${r.color}">${esc(has ? r.name : 'Unranked')}</div>${has ? `<div class="rank-rp tnum">${int(board.rp)} RP</div>` : '<div class="dim sm" style="margin-top:4px">No ranked games this season</div>'}</div></div>
      ${t ? `<div style="margin-top:14px"><div class="row" style="display:flex;justify-content:space-between" ><span class="muted xs">Next division</span><span class="muted xs tnum">${into}/100</span></div><div class="bar" style="margin-top:6px"><i style="width:${into}%"></i></div></div>` : ''}
      ${has ? `<div class="peak">${emblem(pk, 30)}<div><div class="muted xs">SEASON PEAK</div><b>${esc(pk.name)}</b> <span class="dim sm tnum">${int(board.maxRp)} RP</span></div><div style="margin-left:auto;text-align:right"><div class="muted xs">RECORD</div><b class="tnum"><span class="win">${int(board.wins)}W</span> <span class="loss">${int(board.losses)}L</span></b></div></div>` : ''}
    </div>`;
  }
  function statTiles(b) {
    const T = (k, v, s, cls) => `<div class="stat"><div class="k">${k}</div><div class="v tnum ${cls || ''}">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
    if (!b || !b.played) return `<div class="stats">${T('K/D', '–')}${T('Win rate', '–')}${T('Kills / match', '–')}${T('Matches', '0')}</div>`;
    return `<div class="stats">${T('K/D', kd(b.kd), `${int(b.kills)} K · ${int(b.deaths)} D`, kdClass(b.kd))}${T('Win rate', pct(b.wr), `${int(b.wins)} W · ${int(b.losses)} L`, b.wr >= 0.55 ? 'win' : b.wr < 0.45 ? 'loss' : '')}${T('Kills / match', b.kpm == null ? '–' : b.kpm.toFixed(2))}${T('Matches', int(b.matches), b.abandons ? `${int(b.abandons)} abandoned` : 'this season')}</div>`;
  }
  function opBadge(o) { return `<span class="op-badge ${o.side || 'atk'}">${esc(String(o.name).slice(0, 2).toUpperCase())}</span>`; }
  function opCard(o, what) {
    return `<div class="op">${opBadge(o)}<div style="min-width:0"><b>${esc(o.name)}</b><span class="dim xs tnum">${what === 'pick' ? `${pct(o.share, 0)} picks · ${int(o.rounds)} rounds` : `${kd(o.kd)} K/D · ${pct100(o.winPct, 0)} WR`}</span></div></div>`;
  }
  function sparkRP(hist, board, queue) {
    const list = (hist || []).filter(m => m.queue === queue && m.rpDelta != null).slice(0, 20);
    if (list.length < 2 || !board || !board.played) return '';
    const pts = [board.rp]; for (const m of list) pts.push(pts[pts.length - 1] - m.rpDelta);
    pts.reverse();
    const W = 560, H = 110, pad = 8, lo = Math.min(...pts), hi = Math.max(...pts), span = Math.max(1, hi - lo);
    const xy = pts.map((v, i) => [pad + i * (W - 2 * pad) / (pts.length - 1), pad + (H - 2 * pad) * (1 - (v - lo) / span)]);
    const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const net = pts[pts.length - 1] - pts[0];
    return `<div class="chart"><div class="row" style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="muted xs">RP OVER LAST ${list.length} ${qShort(queue).toUpperCase()} MATCHES</span><b class="tnum ${net >= 0 ? 'win' : 'loss'}">${signed(net)} RP</b></div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:110px"><defs><linearGradient id="rpf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#19D3C5" stop-opacity=".35"/><stop offset="1" stop-color="#19D3C5" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L${xy[xy.length - 1][0]} ${H} L${xy[0][0]} ${H} Z" fill="url(#rpf)"/><path d="${d}" fill="none" stroke="#19D3C5" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      ${xy.map((p, i) => i ? `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${list[list.length - i].rpDelta >= 0 ? '#4BE08A' : '#FF5C7A'}"/>` : '').join('')}</svg></div>`;
  }
  function formStrip(hist, queue) {
    const list = (hist || []).filter(m => !queue || m.queue === queue).slice(0, 20);
    if (!list.length) return '<div class="muted sm">No recent matches in this queue.</div>';
    return `<div class="form">${list.slice().reverse().map(m => `<i class="${m.outcome === 'win' ? 'w' : m.outcome === 'loss' ? 'l' : 'd'}" title="${esc(m.map)} · ${m.outcome}">${m.outcome === 'win' ? 'W' : m.outcome === 'loss' ? 'L' : '–'}</i>`).join('')}</div>`;
  }
  function matchRow(m, p) {
    const href = `#/m/${encodeURIComponent(m.id)}?me=${encodeURIComponent(p.profileId || '')}&n=${encodeURIComponent(p.name)}&pl=${p.platform}`;
    const rw = m.roundWins, rl = m.roundLosses;
    const mkd = m.deaths ? m.kills / m.deaths : m.kills;
    return `<a class="match ${m.outcome}" href="${href}"><span class="edge"></span>
      <div><div class="mmap">${esc(m.map)}</div><div class="muted xs">${m.queue === 'other' ? esc(m.playlist || 'Match') : qName(m.queue)} · ${esc(ago(m.endedAt))}</div></div>
      <div class="score tnum"><span class="${m.outcome === 'win' ? 'win' : ''}">${rw}</span><span class="muted"> : </span><span class="${m.outcome === 'loss' ? 'loss' : ''}">${rl}</span></div>
      <div class="kd tnum"><b>${m.kills} / ${m.deaths} / ${m.assists}</b><div class="muted xs">${kd(mkd)} K/D</div></div>
      <div class="rp-d tnum ${m.rpDelta > 0 ? 'win' : m.rpDelta < 0 ? 'loss' : 'muted'}">${m.rpDelta == null ? '' : signed(m.rpDelta)}</div></a>`;
  }

  async function overview(body, p, queue) {
    body.innerHTML = `<div class="side-grid"><div class="stack">${skel(300)}</div><div class="stack">${skel(110)}${skel(200)}${skel(240)}</div></div>`;
    const [_, hist] = await Promise.all([API.queueData(p, queue), getHist(p).catch(() => [])]);
    if (!stillOn(p)) return;
    const s = TF.summarize(p, queue), b = p.modes[queue], other = queue === 'solo' ? 'flex' : 'solo';
    const ob = p.modes[other];
    const seasons = (p.seasons || []).slice(1, 5);
    const opsNote = s.opsFrom && s.opsFrom !== queue ? `<span class="muted xs">${s.opsFrom === 'any' ? 'all ranked' : qShort(s.opsFrom)}</span>` : '';
    body.innerHTML = `<div class="side-grid fade">
      <div class="stack">
        ${rankCard(b, queue, true)}
        <a class="card" href="#" id="otherQ" style="display:flex;gap:12px;align-items:center">${emblem(ob && ob.played ? ob.rank : null, 42)}<div><div class="muted xs">${qName(other).toUpperCase()}</div><b>${ob && ob.played ? esc(ob.rank.name) + ` <span class="dim tnum">${int(ob.rp)} RP</span>` : 'Unranked'}</b></div><span class="muted" style="margin-left:auto">→</span></a>
        ${seasons.length ? `<div class="card"><div class="card-h"><h2>Past seasons</h2><a class="btn-ghost sm" href="${playerHref(p.platform, p.name, 'seasons')}">All</a></div>${seasons.map(x => { const bb = x[queue] || x[other]; return `<div class="season-cell" style="padding:7px 0">${emblem(bb && bb.played ? bb.peak : null, 32)}<div><b>${esc(x.code)}</b> <span class="muted xs">${esc(x.name)}</span><div class="dim sm">${bb && bb.played ? `${esc(bb.peak.name)} peak · ${kd(bb.kd)} K/D` : 'Not played'}</div></div></div>`; }).join('')}</div>` : ''}
      </div>
      <div class="stack">
        ${statTiles(b)}
        <div class="card"><div class="card-h"><h2>Recent form</h2><a class="btn-ghost sm" href="${playerHref(p.platform, p.name, 'matches')}">All matches</a></div>${formStrip(hist, queue)}<div style="margin-top:14px">${sparkRP(hist, b, queue)}</div></div>
        <div class="card"><div class="card-h"><h2>Mains ${opsNote}</h2><a class="btn-ghost sm" href="${playerHref(p.platform, p.name, 'operators')}">All operators</a></div>
          ${s.mainsAtk.length || s.mainsDef.length ? `<div class="muted xs" style="margin-bottom:8px">ATTACK</div><div class="ops-top">${s.mainsAtk.map(o => opCard(o, 'pick')).join('') || '<span class="muted sm">No attack rounds</span>'}</div>
          <div class="muted xs" style="margin:14px 0 8px">DEFENSE</div><div class="ops-top">${s.mainsDef.map(o => opCard(o, 'pick')).join('') || '<span class="muted sm">No defense rounds</span>'}</div>` : '<div class="muted sm">No operator stats for this queue yet.</div>'}
        </div>
        <div class="card"><div class="card-h"><h2>Maps</h2><a class="btn-ghost sm" href="${playerHref(p.platform, p.name, 'maps')}">All maps</a></div>${mapCallouts(s)}</div>
        <div class="card"><div class="card-h"><h2>Latest matches</h2></div>${(hist || []).slice(0, 5).map(m => matchRow(m, p)).join('') || '<div class="muted sm">No recent matches.</div>'}</div>
      </div></div>`;
    $('#otherQ').onclick = ev => { ev.preventDefault(); store.set('queue', other); playerPage(p.platform, p.name, 'overview'); };
  }
  function mapCallouts(s) {
    if (!s.bestMaps.length && !s.worstMaps.length) return '<div class="muted sm">Not enough games on any map yet.</div>';
    const c = (m, good) => `<div class="callout"><div class="big ${good ? 'win' : 'loss'} tnum">${pct(m.wr, 0)}</div><div><b>${esc(m.map)}</b><div class="muted xs">${m.wins}W ${m.losses}L · ${kd(m.kd)} K/D</div></div><span class="tag ${good ? 'acc' : 'coral'}" style="margin-left:auto">${good ? 'Best' : 'Worst'}</span></div>`;
    return `<div class="grid g2">${s.bestMaps.map(m => c(m, true)).join('')}${s.worstMaps.map(m => c(m, false)).join('')}</div>`;
  }

  // Operators tab
  const opSort = { key: 'rounds', dir: -1 };
  async function operatorsTab(body, p, queue) {
    body.innerHTML = skel(500);
    await API.queueData(p, queue); if (!stillOn(p)) return;
    const s = TF.summarize(p, queue);
    const draw = () => {
      const side = (sd, title) => {
        const list = s.ops.filter(o => o.side === sd);
        const total = list.reduce((a, o) => a + o.rounds, 0) || 1;
        list.forEach(o => { o.pick = o.rounds / total; });
        list.sort((a, b) => ((a[opSort.key] == null ? -1 : a[opSort.key]) - (b[opSort.key] == null ? -1 : b[opSort.key])) * opSort.dir);
        const th = (k, l) => `<th class="r sort ${opSort.key === k ? 'sorted' : ''}" data-k="${k}">${l}${opSort.key === k ? (opSort.dir < 0 ? ' ↓' : ' ↑') : ''}</th>`;
        return `<div class="card"><div class="card-h"><h2>${title}</h2><span class="muted xs">${int(total)} rounds</span></div>
          ${list.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Operator</th>${th('rounds', 'Rounds')}${th('pick', 'Pick')}${th('kd', 'K/D')}${th('winPct', 'Win')}${th('hsPct', 'HS')}${th('kpr', 'Kills/rd')}<th class="r">Opening K–D</th></tr></thead><tbody>
          ${list.map(o => `<tr><td><span class="name-cell">${opBadge(o)}${esc(o.name)}</span></td><td class="r tnum">${int(o.rounds)}</td><td class="r tnum"><div style="display:flex;gap:8px;align-items:center;justify-content:flex-end"><div class="bar" style="width:60px"><i style="width:${Math.round(o.pick * 100)}%"></i></div>${pct(o.pick, 0)}</div></td><td class="r tnum ${kdClass(o.kd)}">${kd(o.kd)}</td><td class="r tnum">${pct100(o.winPct, 0)}</td><td class="r tnum">${pct100(o.hsPct, 0)}</td><td class="r tnum">${o.kpr == null ? '–' : o.kpr.toFixed(2)}</td><td class="r tnum dim">${o.openingKills || o.openingDeaths ? `${o.openingKills}–${o.openingDeaths}` : '–'}</td></tr>`).join('')}
          </tbody></table></div>` : '<div class="muted sm">No rounds on this side.</div>'}</div>`;
      };
      body.innerHTML = `<div class="grid fade">${s.opsFrom && s.opsFrom !== queue ? `<div class="notice">No ${qShort(queue)} operator stats, so these are from ${s.opsFrom === 'any' ? 'all ranked games' : qShort(s.opsFrom)}.</div>` : ''}
        <div class="grid g2"><div class="card"><div class="card-h"><h2>Best on attack</h2></div><div class="grid">${s.bestAtk.map(o => opCard(o, 'perf')).join('') || '<span class="muted sm">Needs 5+ rounds</span>'}</div></div>
        <div class="card"><div class="card-h"><h2>Best on defense</h2></div><div class="grid">${s.bestDef.map(o => opCard(o, 'perf')).join('') || '<span class="muted sm">Needs 5+ rounds</span>'}</div></div></div>
        ${side('atk', 'Attackers')}${side('def', 'Defenders')}</div>`;
      $$('th.sort', body).forEach(th => th.onclick = () => { const k = th.dataset.k; opSort.dir = opSort.key === k ? -opSort.dir : -1; opSort.key = k; draw(); });
    };
    draw();
  }

  // Maps tab
  async function mapsTab(body, p, queue) {
    body.innerHTML = skel(500);
    await API.queueData(p, queue); if (!stillOn(p)) return;
    const s = TF.summarize(p, queue);
    const maps = s.maps.slice().sort((a, b) => (b.wr || 0) - (a.wr || 0) || b.matches - a.matches);
    const pool = new Set(TF.DEFAULT_POOL.map(TF.mapKey));
    body.innerHTML = `<div class="grid fade"><div class="card"><div class="card-h"><h2>Strongest and weakest</h2></div>${mapCallouts(s)}</div>
      <div class="card"><div class="card-h"><h2>All maps · ${qShort(queue)}</h2><span class="muted xs">Line marks 50%</span></div>
      ${maps.length ? maps.map(m => `<div class="map-row"><div><b>${esc(m.map)}</b>${pool.has(TF.mapKey(m.map)) ? '' : ' <span class="muted xs">off pool</span>'}<div class="muted xs">${m.matches} matches</div></div><div class="wr-bar"><i style="width:${Math.round((m.wr || 0) * 100)}%;background:${wrColor(m.wr)}"></i></div><b class="tnum" style="text-align:right">${pct(m.wr, 0)}</b><span class="mx dim tnum sm" style="text-align:right">${kd(m.kd)} K/D</span></div>`).join('') : '<div class="muted sm">No map stats for this queue yet.</div>'}
      </div></div>`;
  }

  // Matches tab
  async function matchesTab(body, p) {
    body.innerHTML = skel(600);
    const hist = await getHist(p); if (!stillOn(p)) return;
    if (!hist.length) { body.innerHTML = '<div class="empty"><div class="big">No matches yet</div><p>Recent matches show here once this player has played.</p></div>'; return; }
    const w = hist.filter(m => m.outcome === 'win').length, l = hist.filter(m => m.outcome === 'loss').length;
    const k = hist.reduce((a, m) => a + m.kills, 0), d = hist.reduce((a, m) => a + m.deaths, 0);
    const rp = hist.filter(m => m.rpDelta != null).reduce((a, m) => a + m.rpDelta, 0);
    const groups = []; for (const m of hist) { const lab = dayLabel(m.endedAt); const g = groups[groups.length - 1]; if (g && g.lab === lab) g.list.push(m); else groups.push({ lab, list: [m] }); }
    body.innerHTML = `<div class="fade"><div class="stats" style="margin-bottom:6px">
        <div class="stat"><div class="k">Last ${hist.length}</div><div class="v tnum"><span class="win">${w}W</span> <span class="loss">${l}L</span></div></div>
        <div class="stat"><div class="k">Win rate</div><div class="v tnum">${pct(w + l ? w / (w + l) : null, 0)}</div></div>
        <div class="stat"><div class="k">K/D</div><div class="v tnum ${kdClass(d ? k / d : null)}">${kd(d ? k / d : k)}</div></div>
        <div class="stat"><div class="k">RP change</div><div class="v tnum ${rp >= 0 ? 'win' : 'loss'}">${signed(rp)}</div></div></div>
      ${groups.map(g => { const gw = g.list.filter(m => m.outcome === 'win').length, gl = g.list.filter(m => m.outcome === 'loss').length, gr = g.list.filter(m => m.rpDelta != null).reduce((a, m) => a + m.rpDelta, 0); return `<div class="day"><span>${esc(g.lab)}</span><span>${gw}W ${gl}L${gr ? ` · <span class="${gr > 0 ? 'win' : 'loss'}">${signed(gr)} RP</span>` : ''}</span></div>${g.list.map(m => matchRow(m, p)).join('')}`; }).join('')}</div>`;
  }

  // Seasons tab
  function seasonsTab(body, p) {
    const list = p.seasons || [];
    if (!list.length) { body.innerHTML = '<div class="empty"><div class="big">No season history</div><p>Past ranked seasons show here once there are some.</p></div>'; return; }
    const cell = b => b && b.played ? `<div class="season-cell">${emblem(b.peak, 40)}<div><b>${esc(b.peak.name)}</b> <span class="muted xs">peak</span><div class="dim sm tnum">${int(b.maxRp)} RP · ${kd(b.kd)} K/D · ${pct(b.wr, 0)} WR · ${int(b.matches)} games</div><div class="muted xs">Finished ${esc(b.rank.name)}, ${int(b.rp)} RP</div></div></div>` : '<span class="muted sm">Not played</span>';
    body.innerHTML = `<div class="grid fade"><div class="card chart"><div class="card-h"><h2>Peak rank by season</h2><span class="xs"><span class="acc">●</span> Solo/Duo &nbsp; <span style="color:var(--violet)">●</span> Flex</span></div>${seasonChart(list)}</div>
      <div class="card"><div class="season-row" style="padding-top:0"><span class="muted xs">SEASON</span><span class="muted xs">RANKED SOLO/DUO</span><span class="muted xs">RANKED FLEX</span></div>
      ${list.map(x => `<div class="season-row"><div><b style="font:700 18px var(--head)">${esc(x.code)}</b><div class="muted xs">${esc(x.name)}</div></div>${cell(x.solo)}${cell(x.flex)}</div>`).join('')}</div></div>`;
  }
  function seasonChart(list) {
    const s = list.slice().reverse();
    if (s.length < 2) return '<div class="muted sm">Needs two seasons or more.</div>';
    const W = 760, H = 220, L = 40, R = 14, T = 14, B = 30;
    const vals = s.flatMap(x => [x.solo, x.flex]).filter(b => b && b.played).map(b => b.maxRp);
    if (!vals.length) return '';
    const lo = Math.max(1000, Math.floor((Math.min(...vals) - 200) / 500) * 500), hi = Math.ceil((Math.max(...vals) + 100) / 500) * 500;
    const x = i => L + i * (W - L - R) / (s.length - 1), y = v => T + (H - T - B) * (1 - (v - lo) / Math.max(1, hi - lo));
    let g = '';
    for (const t of TF.TIERS) if (t.min >= lo && t.min <= hi) g += `<line x1="${L}" x2="${W - R}" y1="${y(t.min)}" y2="${y(t.min)}" stroke="${t.color}" stroke-opacity=".25" stroke-dasharray="3 5"/><text x="${L - 6}" y="${y(t.min) + 4}" text-anchor="end" style="fill:${t.color}">${t.name.slice(0, 4)}</text>`;
    const line = (key, col) => {
      const pts = s.map((v, i) => v[key] && v[key].played ? [x(i), y(v[key].maxRp), v[key]] : null);
      let d = '', pen = false; pts.forEach(pt => { if (!pt) { pen = false; return; } d += (pen ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1) + ' '; pen = true; });
      return `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>` + pts.filter(Boolean).map(pt => `<circle cx="${pt[0]}" cy="${pt[1]}" r="4.5" fill="${pt[2].peak.color}" stroke="${col}" stroke-width="2"><title>${esc(pt[2].peak.name)} · ${pt[2].maxRp} RP</title></circle>`).join('');
    };
    return `<svg viewBox="0 0 ${W} ${H}">${g}${s.map((v, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(v.code)}</text>`).join('')}${line('flex', '#A98BFF')}${line('solo', '#19D3C5')}</svg>`;
  }

  // Encounters tab
  async function encountersTab(body, p, queue) {
    body.innerHTML = skel(400);
    const list = await API.encounters(p, queue); if (!stillOn(p)) return;
    body.innerHTML = `<div class="card fade"><div class="card-h"><h2>Players met most · ${qShort(queue)}</h2><span class="muted xs">As enemies</span></div>
      ${list.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Player</th><th class="r">Times met</th><th class="r">RP vs them</th><th class="r">Last met</th></tr></thead><tbody>
      ${list.sort((a, b) => b.count - a.count).map(e => `<tr><td><a class="name-cell pl" href="${playerHref(e.platform || p.platform, e.name)}">${avatar(e, 'sm')}${esc(e.name)}</a></td><td class="r tnum"><b>${e.count}</b></td><td class="r tnum ${e.rpDelta > 0 ? 'win' : e.rpDelta < 0 ? 'loss' : ''}">${e.rpDelta == null ? '–' : signed(e.rpDelta)}</td><td class="r dim">${esc(ago(e.last))}</td></tr>`).join('')}
      </tbody></table></div>` : '<div class="muted sm">No repeat opponents yet.</div>'}</div>`;
  }

  // ---------- Match page ----------
  async function matchPage(id, params) {
    document.title = 'Match · Topfrag';
    view.innerHTML = `<div style="padding-top:28px">${skel(160)}<div style="height:16px"></div><div class="roster">${skel(320)}${skel(320)}</div></div>`;
    let m;
    try { m = await API.match(id, params.get('me') || null, params.get('n') || null); }
    catch (e) { view.innerHTML = errorBox(e, true); const b = $('[data-retry]'); if (b) b.onclick = () => matchPage(id, params); return; }
    const plat = params.get('pl') || 'pc';
    const myWin = m.scores && m.scores.length >= 2 ? m.scores[0] > m.scores[1] : m.outcome === 'win';
    const pRow = x => {
      const xkd = x.deaths ? x.kills / x.deaths : x.kills;
      const nm = x.streamer ? `<span class="dim">${esc(x.name)}</span> <span class="tag">Streamer mode</span>` : x.hidden ? '<span class="muted">Hidden player</span>' : `<a class="pl" href="${playerHref(x.platform || plat, x.name)}"><b>${esc(x.name)}</b></a>`;
      return `<div class="pl-row ${x.me ? 'me' : ''}">${avatar(x.hidden ? { name: '?' } : x, 'sm')}<div style="min-width:0">${nm}</div><span class="tnum dim">${x.kills} / ${x.deaths}</span><b class="tnum ${kdClass(xkd)}" style="min-width:42px;text-align:right">${kd(xkd)}</b></div>`;
    };
    const team = (title, list, won) => `<div class="card"><div class="team-h"><b class="${won ? 'win' : 'loss'}">${title}</b><span class="muted xs">${won ? 'WON' : 'LOST'}</span></div>${list.sort((a, b) => b.kills - a.kills).map(pRow).join('')}</div>`;
    const s = m.scores || [];
    view.innerHTML = `<div class="fade" style="padding-top:28px"><div class="card" style="text-align:center">
        <div class="muted xs">${esc(/solo/.test(m.playlist) ? 'RANKED SOLO/DUO' : /rank/.test(m.playlist) ? 'RANKED FLEX' : String(m.playlist || 'MATCH').toUpperCase())} · ${esc(ago(m.endedAt))}</div>
        <h1 style="font-size:34px;text-transform:uppercase;margin-top:4px">${esc(m.map)}</h1>
        <div class="scoreboard"><span class="sc ${myWin ? 'win' : 'loss'} tnum">${s[0] != null ? s[0] : '–'}</span><span class="muted" style="font:700 22px var(--head)">VS</span><span class="sc ${myWin ? 'loss' : 'win'} tnum">${s[1] != null ? s[1] : '–'}</span></div>
      </div>
      <div class="roster" style="margin-top:16px">${team('Your team', m.allies, myWin)}${team('Enemy team', m.enemies, !myWin)}</div>
      <div style="margin-top:18px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px">${params.get('n') ? `<a class="btn-ghost sm" href="${playerHref(plat, params.get('n'), 'matches')}">← Back to ${esc(params.get('n'))}</a>` : '<span></span>'}${powered()}</div></div>`;
  }

  // ---------- Router ----------
  // A saved copy shown because stats.cc is busy or down: say how old it is, never pass it off as current.
  window.addEventListener('tf:stale', ev => {
    const age = (ev.detail && ev.detail.age) || 0;
    const when = age < 90 ? 'a minute' : age < 5400 ? Math.round(age / 60) + ' minutes' : Math.round(age / 3600) + ' hours';
    let n = $('#staleNote');
    if (!n) { const w = document.createElement('div'); w.className = 'wrap'; w.id = 'staleWrap'; w.innerHTML = '<div class="notice" id="staleNote"></div>'; view.before(w); n = $('#staleNote'); n._age = 0; }
    if (age < n._age) return;
    n._age = age; n.innerHTML = '<b>Saved copy.</b> stats.cc is busy right now, so some numbers here are from about ' + when + ' ago.';
  });
  function setNav(which) {
    $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === which));
    const ts = $('#topSearch'); ts.hidden = which === 'home'; wireSearch(ts);
  }
  async function route() {
    $$('.pop').forEach(x => x.remove());
    const sw = $('#staleWrap'); if (sw) sw.remove();
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    const params = new URLSearchParams(qs || '');
    window.scrollTo(0, 0);
    if (!parts.length) { setNav('home'); return home(); }
    if (parts[0] === 'p' && parts[2]) { setNav('player'); return playerPage(parts[1], parts[2], parts[3]); }
    if (parts[0] === 'm' && parts[1]) { setNav('match'); return matchPage(parts[1], params); }
    if (parts[0] === 'leaderboard') { setNav('leaderboard'); return leaderboard(parts[1], parts[2], +parts[3]); }
    if (parts[0] === 'app') { setNav('app'); return appPage(); }
    // A bare name after the # (topfrag.../#Vexa.GG) opens that player.
    if (parts.length === 1 && TF.NAME_RE.test(parts[0])) { location.replace(playerHref('pc', parts[0])); return; }
    setNav(''); document.title = 'Page not found · Topfrag';
    view.innerHTML = '<div class="empty"><div class="big">Page not found</div><p>That page doesn\'t exist.</p><a class="btn" href="#/">Search a player</a></div>';
  }
  $('#btnApp').href = '#/app';
  const fr = $('#footRepo'); if (fr && C.REPO_URL) fr.href = C.REPO_URL;
  window.addEventListener('hashchange', route);
  route();
})();
