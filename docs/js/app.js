/* Topfrag website: pages and rendering. */
(function () {
  'use strict';
  const TF = window.TF, API = window.TFApi, BANS = window.TFBans, C = window.TOPFRAG_SITE || {};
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
  const other = q => q === 'flex' ? 'solo' : 'flex';
  const platName = p => API.PLATS[API.platKey(p)] || 'PC';
  const played = b => !!(b && b.played);
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function soft(hex, a) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return 'rgba(255,255,255,' + a + ')';
    const v = parseInt(m[1], 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`;
  }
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
    $$('.toast').forEach(x => x.remove());
    const t = document.createElement('div'); t.className = 'toast fade'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  function wrColor(wr) { if (wr == null) return 'var(--s4)'; return wr >= 0.55 ? 'var(--win)' : wr >= 0.48 ? 'var(--text2)' : wr >= 0.42 ? 'var(--amber)' : 'var(--loss)'; }
  function kdClass(v) { return v == null ? '' : v >= 1.2 ? 'win' : v < 0.9 ? 'loss' : ''; }

  // ---------- icons (one stroke set, so every glyph matches) ----------
  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    right: '<path d="M5 12h14m-5-5 5 5-5 5"/>', left: '<path d="M19 12H5m5-5-5 5 5 5"/>',
    check: '<path d="m5 12 5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    layers: '<path d="M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5"/>',
    user: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16"/>',
    scan: '<path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 12h10"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/>',
    down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m6 15 6-6 6 6"/>'
  };
  const icon = (n, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  // ---------- rank emblem (Topfrag's own design) ----------
  // A layered hexagon: a rim in the tier colour, a black core, and the division as a numeral.
  // Emerald and Diamond carry a gem facet, Champion a crown.
  function emblem(rank, size) {
    size = size || 56;
    const pic = rank && API.rankIcon && API.rankIcon(rank);
    if (pic) return `<span class="emb" style="width:${size}px;height:${size}px">${drawEmblem(rank, size)}<img src="${esc(pic)}" alt="" width="${size}" height="${size}" decoding="async" referrerpolicy="no-referrer" onload="this.parentNode.classList.add('pic')" onerror="this.remove()"></span>`;
    return drawEmblem(rank, size);
  }
  function drawEmblem(rank, size) {
    const tier = rank ? rank.tier : 'Unranked', col = rank && rank.color || '#5B6468';
    const id = 'e' + Math.random().toString(36).slice(2, 8);
    const div = rank && rank.div || '';
    const hex = 'M32 2l27 15.5v29L32 62 5 46.5v-29z', inner = 'M32 8.5l21.5 12.4v22.2L32 55.5 10.5 43.1V20.9z';
    let mark = '';
    if (tier === 'Champion') mark = `<path d="M21 ${div ? 21 : 26}l4 5 7-8 7 8 4-5-2 ${div ? 11 : 13}H23z" fill="${col}"/>`;
    else if (tier === 'Diamond' || tier === 'Emerald') mark = `<path d="M32 15l6 6-6 6-6-6z" fill="${col}" opacity=".95"/>`;
    const PIPS = { Copper: 1, Bronze: 2, Silver: 3, Gold: 4, Platinum: 5 }[tier] || 0;
    const small = size < 40;
    for (let i = 0; i < PIPS; i++) mark += small ? `<circle cx="${32 + (i - (PIPS - 1) / 2) * 8}" cy="32" r="3.2" fill="${col}"/>` : `<circle cx="${32 + (i - (PIPS - 1) / 2) * 5}" cy="17" r="1.8" fill="${col}"/>`;
    const numY = tier === 'Champion' || tier === 'Diamond' || tier === 'Emerald' ? 46 : 40;
    const num = tier === 'Unranked' ? (small ? `<path d="M25 32h14" stroke="#8A9599" stroke-width="3" stroke-linecap="round"/>` : `<text x="32" y="38" text-anchor="middle" font-family="Barlow SC, sans-serif" font-weight="800" font-size="13" letter-spacing=".5" fill="#8A9599">UNR</text>`)
      : small ? '' : div ? `<text x="32" y="${numY}" text-anchor="middle" font-family="Barlow SC, sans-serif" font-weight="800" font-size="${div.length > 2 ? 15 : 18}" fill="#fff">${div}</text>` : '';
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" style="flex:none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}"/><stop offset="1" stop-color="${col}" stop-opacity=".45"/></linearGradient></defs>
      <path d="${hex}" fill="url(#${id})" ${tier === 'Unranked' ? 'fill-opacity=".35"' : ''}/>
      <path d="${inner}" fill="#07090A"/><path d="${inner}" fill="none" stroke="${col}" stroke-opacity=".55" stroke-width="1.2"/>
      <path d="M32 8.5l21.5 12.4L32 33 10.5 20.9z" fill="#fff" opacity=".04"/>${mark}${num}</svg>`;
  }
  function avatar(p, cls) {
    if (p && p.avatar) return `<div class="avatar ${cls || ''}"><img src="${esc(p.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>`;
    return `<div class="avatar ${cls || ''}" aria-hidden="true">${esc(initials(p && p.name))}</div>`;
  }
  function powered(p) {
    return `<div class="powered">Stats powered by <a href="${esc(API.statsccLink(p))}" target="_blank" rel="noopener">stats.cc</a></div>`;
  }
  function errorBox(e, retry) {
    const code = e && e.code;
    const title = code === 'not_found' ? 'Player not found' : code === 'bad_name' ? 'Check the name' : code === 'busy' ? 'Busy right now' : code === 'test_stage' ? 'Not available yet' : 'Something went wrong';
    return `<div class="empty fade"><h1 class="big">${title}</h1><p>${esc(e && e.message || 'Please try again.')}</p><div class="acts">${retry ? '<button class="btn" data-retry>Try again</button>' : ''}<a class="btn-ghost" href="#/">Back to search</a></div></div>`;
  }
  const skel = (h, w) => `<div class="skel" style="height:${h}px;${w ? 'width:' + w : ''}"></div>`;
  const hint = '<div class="scroll-hint muted xs">Swipe the table sideways for more</div>';
  const tbl = (label, inner, wide = true) => `${wide ? hint : ''}<div class="tbl-wrap" role="region" aria-label="${esc(label)}" tabindex="0">${inner}</div>`;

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
    const pop = document.createElement('div'); pop.className = 'pop fade' + (r.strong ? '' : ' mild');
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true'); pop.setAttribute('aria-labelledby', 'popTitle');
    pop.innerHTML = `<button class="pop-x" aria-label="Close">${icon('x')}</button><h3 id="popTitle"><span class="flag-c${r.strong ? '' : ' mild'} sm" aria-hidden="true">C</span>Possible cheater</h3><div class="dim sm"><b>${r.strong ? 'Very unusual' : 'Unusual'} stats, not proof.</b> These numbers sit well past ${base}. Very strong players, smurfs, shared accounts and hot streaks can look like this too. Only a ban from Ubisoft confirms cheating.</div>
      <ul class="sm" style="margin:10px 0 0;padding-left:18px">${(r.reasons || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${rows ? `<table><tr><td class="muted xs">What stands out</td><td class="muted xs">${esc(p.name)}</td><td class="muted xs">Top players</td><td class="muted xs">Flag line</td></tr>${rows}</table>` : ''}
      ${games ? `<div class="pop-h">Games with ${TF.SUS.gameKills}+ kills and ${TF.SUS.gameHs}%+ headshots</div><table>${games}</table>` : ''}
      ${like}
      ${hist ? `<div class="pop-h">Rank history · ${esc(qName(queue))}</div><table><tr><td class="muted xs">Season</td><td class="muted xs">Best rank</td><td class="muted xs">K/D</td><td class="muted xs">Games</td></tr>${hist}</table>` : ''}
      <div class="muted xs" style="margin-top:10px">Worked out in your browser from public stats.cc numbers. Please don't harass anyone over it; report players in game if you think they cheat.</div>`;
    document.body.appendChild(pop);
    const behind = [$('.skip'), view, $('.top'), $('.foot')].filter(Boolean);
    behind.forEach(el => el.inert = true);
    const close = () => { behind.forEach(el => el.inert = false); pop.remove(); document.removeEventListener('keydown', onKey); document.removeEventListener('click', off); if (document.body.contains(btn)) btn.focus(); };
    const onKey = ev => { if (ev.key === 'Escape') close(); };
    const off = ev => { if (!pop.contains(ev.target) && ev.target !== btn) close(); };
    $('.pop-x', pop).onclick = close;
    const b = btn.getBoundingClientRect();
    pop.style.top = Math.max(12, Math.min(window.innerHeight - pop.offsetHeight - 12, b.bottom + 8)) + 'px';
    pop.style.left = Math.max(12, Math.min(window.innerWidth - pop.offsetWidth - 12, b.left - 20)) + 'px';
    $('.pop-x', pop).focus();
    document.addEventListener('keydown', onKey);
    setTimeout(() => document.addEventListener('click', off), 0);
  }
  async function addFlag(p, queue) {
    let r = null;
    try { r = await API.cheatCheck(p, queue, P && P.p === p ? P.hist : null); } catch (e) { return; }
    if (!r || !r.possible || !stillOn(p)) return;
    const host = $('.p-title'); if (!host || $('#flagC')) return;
    host.insertAdjacentHTML('beforeend', `<button class="flag-c${r.strong ? '' : ' mild'}" id="flagC" aria-haspopup="dialog" aria-label="Possible cheater: ${r.strong ? 'very ' : ''}unusual stats, not proof. Show the numbers."><span class="c" aria-hidden="true">C</span><span class="t" aria-hidden="true">Possible cheater</span></button>`);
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
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false');
    let box = null, items = [], idx = -1, timer = 0, seq = 0; const lbId = 'sg' + Math.random().toString(36).slice(2, 7);
    const close = () => { if (box) box.remove(); box = null; items = []; idx = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const paint = () => {
      if (!items.length) return close();
      if (!box) { box = document.createElement('div'); box.className = 'suggest'; box.id = lbId; box.setAttribute('role', 'listbox'); form.appendChild(box); input.setAttribute('aria-controls', lbId); }
      input.setAttribute('aria-expanded', 'true');
      if (idx >= 0) input.setAttribute('aria-activedescendant', lbId + '-' + idx); else input.removeAttribute('aria-activedescendant');
      box.innerHTML = items.map((x, i) => `<button type="button" role="option" id="${lbId}-${i}" aria-selected="${i === idx}" data-i="${i}" class="${i === idx ? 'on' : ''}"><span class="avatar sm" aria-hidden="true">${esc(initials(x.name))}</span><b>${esc(x.name)}</b>${x.alias ? '<span class="muted xs">old name</span>' : ''}<span class="tag">${esc(platName(x.platform))}</span></button>`).join('');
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
  const INPUT_ATTRS = 'type="search" maxlength="200" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" enterkeyhint="search"';

  // ---------- Home ----------
  function sampleNotice() {
    return API.live() ? '' : '<div class="notice"><b>Preview.</b> Live stats switch on soon. Until then every player here is made up, so you can see how Topfrag looks.</div>';
  }
  async function home() {
    document.title = 'Topfrag: Rainbow Six Siege player stats';
    const recent = store.get('recent', []);
    view.innerHTML = `<section class="hero fade">
        <h1>Every Siege stat.<br><em>None of the clutter.</em></h1>
        <p>Rank, K/D, win rate, mains, best maps, past seasons and recent matches for any Rainbow Six Siege player.</p>
        <form class="search big" id="heroSearch" autocomplete="off" role="search">
          ${icon('search')}
          <input name="q" ${INPUT_ATTRS} placeholder="Ubisoft name, PSN or Xbox gamertag" aria-label="Player name">
          <select name="plat" aria-label="Platform"><option value="pc">PC</option><option value="psn">PlayStation</option><option value="xbl">Xbox</option></select>
          <button class="btn" type="submit">Search</button>
        </form>
        ${recent.length ? `<div class="recent"><span class="label">Recent</span>${recent.map(r => `<a href="${playerHref(r.plat, r.name)}">${esc(r.name)} <span class="muted">· ${esc(platName(r.plat))}</span></a>`).join('')}</div>` : ''}
        ${sampleNotice()}
      </section>
      <div class="home-grid">
        <section class="card top-list" id="topPc"><div class="card-h"><h2>Top PC · Solo/Duo</h2><a class="more" href="#/leaderboard/solo/pc">Full board ${icon('right')}</a></div>${skel(300)}</section>
        <section class="card top-list" id="topConsole"><div class="card-h"><h2>Top Console · Solo/Duo</h2><a class="more" href="#/leaderboard/solo/console">Full board ${icon('right')}</a></div>${skel(300)}</section>
      </div>
      ${promo()}
      <div class="features">
        <div class="card feature"><div class="f-ico">${icon('layers')}</div><h3>Both ranked queues</h3><p>Solo/Duo and Flex kept apart, with rank, division, RP to the next one, K/D, win % and headshots.</p></div>
        <div class="card feature"><div class="f-ico">${icon('map')}</div><h3>Operators and maps</h3><p>Mains on attack and defense, opening duels, and the maps a player wins and loses.</p></div>
        <a class="card feature" href="#/bans"><div class="f-ico">${icon('ban')}</div><h3>A ban for every round</h3><p>Enter the enemy team and get a ban for round one, then what to ban after you win or lose each round.</p></a>
      </div>`;
    wireSearch($('#heroSearch'));
    // Focus the search on computers only; on phones it would pop the keyboard over the page.
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) { const hi = $('#heroSearch input'); if (hi) hi.focus({ preventScroll: true }); }
    const fill = async (id, plat) => {
      const el = $('#' + id);
      try {
        const lb = await API.leaderboard('solo', plat, 1);
        el.innerHTML = el.querySelector('.card-h').outerHTML + (lb.rows.length ? lb.rows.slice(0, 8).map(r => topRow(r, plat)).join('') : '<div class="muted sm">No players yet.</div>') + `<div style="margin-top:12px">${powered()}</div>`;
      } catch (e) { el.innerHTML = el.querySelector('.card-h').outerHTML + `<div class="muted sm">${esc(e.message)}</div>`; }
    };
    fill('topPc', 'pc'); fill('topConsole', 'console');
  }
  function rowHref(r, plat) {
    if (r.hidden) return null;
    if (r.platform) return playerHref(API.platKey(r.platform), r.name);
    if (plat === 'pc') return playerHref('pc', r.name);
    return playerHref('psn', r.name); // console row without a platform: the page reads the board row either way
  }
  const linkAttrs = h => h ? (/^#/.test(h) ? `href="${esc(h)}"` : `href="${esc(h)}" target="_blank" rel="noopener"`) : '';
  function topRow(r, plat) {
    const h = rowHref(r, plat);
    const inner = `<span class="pos p${r.pos}">${r.pos}</span>${emblem(r.rank, 30)}<b class="nm">${esc(r.name)}</b><span class="dim tnum sm kdx">${kd(r.kd)} K/D</span><b class="tnum">${int(r.rp)} RP</b>`;
    return h ? `<a class="row" ${linkAttrs(h)}>${inner}</a>` : `<div class="row">${inner}</div>`;
  }
  function promo() {
    const rk = rp => TF.rankFromRP(rp, 10);
    return `<section class="card promo">
      <div>
        <span class="tag acc">Free for Windows</span>
        <h3>Know the lobby<br>before round one</h3>
        <p class="dim" style="margin:0">Hold Tab in game and the Topfrag overlay reads the scoreboard, then shows every enemy's rank, K/D and mains, and what to ban each round.</p>
        <ul><li>${icon('check')}Reads names from a screenshot, never touches the game</li><li>${icon('check')}A ban for every round, from the current ranked map pool</li><li>${icon('check')}Streamer-mode players stay hidden</li></ul>
        <div class="cta"><a class="btn" href="${esc(C.APP_URL)}" target="_blank" rel="noopener">${icon('download')}Download Topfrag</a><a class="btn-ghost" href="#/app">How it works</a></div>
      </div>
      <div class="mock" aria-hidden="true">
        <div class="bar-t"><b>ENEMY TEAM</b><span class="muted xs">Hold Tab</span></div>
        ${[['Nightjar.TV', 4720, '1.48'], ['Halcyon_7', 3980, '1.21'], ['brickwall', 3240, '1.05'], ['Ostrava', 3610, '0.97']].map(([n, rp, k]) => `<div class="mrow">${emblem(rk(rp), 24)}<span>${n}</span><span class="dim xs">${esc(rk(rp).name)}</span><b class="tnum">${k}</b></div>`).join('')}
        <div class="mrow">${emblem(null, 24)}<span class="muted">Player_2X8K</span><span class="dim xs">Hidden</span><b class="tnum muted">–</b></div>
        <div class="ban"><span class="label">Ban now</span><span class="tag loss">${icon('ban')}Ash</span><span class="muted xs">Won the round? Thermite next</span></div>
      </div>
    </section>`;
  }

  // ---------- App page ----------
  function appPage() {
    document.title = 'Topfrag overlay app';
    view.innerHTML = `<div class="lb-head"><div><h1>Topfrag overlay</h1><p class="dim" style="margin:6px 0 0">A free Windows app that scouts your Siege lobby.</p></div><a class="btn" href="${esc(C.APP_URL)}" target="_blank" rel="noopener">${icon('download')}Download for Windows</a></div>
      ${promo()}
      <div class="features">
        <div class="card feature"><div class="f-ico" style="font:800 20px var(--head)">1</div><h3>Set Siege to Borderless</h3><p>The overlay draws on top of the game, and the scan needs to see the scoreboard.</p></div>
        <div class="card feature"><div class="f-ico" style="font:800 20px var(--head)">2</div><h3>Hold Tab</h3><p>Topfrag takes a screenshot, reads the ten names and looks up each player.</p></div>
        <div class="card feature"><div class="f-ico" style="font:800 20px var(--head)">3</div><h3>Ban and play</h3><p>See the enemy's mains and which operator to ban each round, and which map to ban.</p></div>
      </div>
      <div class="card"><h2 style="margin-bottom:10px">Can it get me banned?</h2><p class="dim" style="margin:0">No. Topfrag is a normal window. It only reads a screenshot of your screen, like a screen recorder, and never reads game memory, injects anything or touches the game files. Windows may warn about a new app the first time you open it.</p></div>`;
  }

  // ---------- Ranks ----------
  // Every rank and division with its rank points, newest rank pictures first.
  function ranksPage() {
    document.title = 'Ranks · Topfrag';
    const tiers = TF.TIERS.filter(t => t.name !== 'Unranked');
    const cell = (r, rp) => `<div class="rk-cell">${emblem(r, 64)}<b>${esc(r.name)}</b><span class="dim xs tnum">${rp}</span></div>`;
    const row = (t, legacy) => {
      if (t.name === 'Champion' && legacy) { const r = TF.rankFromRP(t.min, 10); r.name = 'Champion'; r.div = ''; r.legacy = true; return cell(r, '4,500+ RP'); }
      return [0, 1, 2, 3, 4].map(i => { const rp = t.min + i * 100; const r = TF.rankFromRP(rp, 10); if (legacy) r.legacy = true;
        return cell(r, t.name === 'Champion' && i === 4 ? '4,900+ RP' : `${int(rp)} to ${int(rp + 99)} RP`); }).join('');
    };
    const unr = legacy => { const r = TF.rankFromRP(0, 0); if (legacy) r.legacy = true; return cell(r, 'Not placed'); };
    view.innerHTML = `<div class="fade"><h1>Ranks</h1><p class="dim" style="margin:6px 0 18px">Every Siege rank and division, and the rank points it takes.</p>
      <section class="card"><div class="card-h"><h2>This season</h2></div><div class="rk-grid">${unr(false)}${tiers.map(t => row(t, false)).join('')}</div></section>
      <section class="card" style="margin-top:16px"><div class="card-h"><h2>Before Y11S2</h2><span class="dim sm">Champion was one rank</span></div><div class="rk-grid">${unr(true)}${tiers.map(t => row(t, true)).join('')}</div></section></div>`;
  }

  // ---------- Leaderboard ----------
  async function leaderboard(queue, plat, page) {
    queue = queue === 'flex' ? 'flex' : 'solo'; plat = ['pc', 'console', 'all'].includes(plat) ? plat : 'pc'; page = Math.max(1, page | 0 || 1);
    document.title = `${qShort(queue)} leaderboard · Topfrag`;
    const L = (q, p, n) => `#/leaderboard/${q}/${p}${n > 1 ? '/' + n : ''}`;
    view.innerHTML = `<div class="lb-head fade"><div><h1>Leaderboards</h1><p class="dim" style="margin:6px 0 0">The highest ranked Siege players this season. <a href="#/ranks">See all ranks</a></p></div>
        <div class="lb-tools">
          <div class="seg" role="group" aria-label="Queue"><a href="${L('solo', plat)}" class="${queue === 'solo' ? 'on' : ''}" ${queue === 'solo' ? 'aria-current="page"' : ''}>Solo/Duo</a><a href="${L('flex', plat)}" class="${queue === 'flex' ? 'on' : ''}" ${queue === 'flex' ? 'aria-current="page"' : ''}>Flex</a></div>
          <div class="seg" role="group" aria-label="Platform">${[['pc', 'PC'], ['console', 'Console'], ['all', 'All']].map(([k, l]) => `<a href="${L(queue, k)}" class="${plat === k ? 'on' : ''}" ${plat === k ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</div>
          <label class="search lb-find">${icon('search')}<input id="lbFind" ${INPUT_ATTRS} placeholder="Find on this page" aria-label="Find a player on this page"></label>
        </div></div>${sampleNotice()}<div id="lbBody" style="margin-top:16px">${skel(160)}<div style="height:16px"></div>${skel(500)}</div>`;
    const body = $('#lbBody');
    let lb;
    try { lb = await API.leaderboard(queue, plat, page); } catch (e) { body.innerHTML = errorBox(e, true); $('[data-retry]', body).onclick = () => leaderboard(queue, plat, page); return; }
    if (!lb.rows.length) { body.innerHTML = `<div class="card empty fade"><div class="big">No players yet</div><p>${page > 1 ? 'This board doesn\'t have that many pages.' : 'Nobody is on this board yet this season.'}</p>${page > 1 ? `<a class="btn-ghost" href="${L(queue, plat, 1)}">Back to page 1</a>` : ''}</div>`; return; }
    const top3 = lb.rows.slice(0, 3), order = page === 1 && top3.length === 3 ? [top3[1], top3[0], top3[2]] : [];
    const podium = order.length ? `<div class="podium fade">${order.map(r => { const h = rowHref(r, plat); return `<${h ? 'a' : 'div'} class="card p${r.pos}" ${linkAttrs(h)}><span class="wm" aria-hidden="true">${r.pos}</span><div class="pos-t">#${r.pos}</div><div class="em">${emblem(r.rank, r.pos === 1 ? 72 : 56)}</div><div class="nm">${esc(r.name)}</div><div class="rp"><b class="tnum">${int(r.rp)} RP</b><span class="dim sm">${esc(r.rank ? r.rank.name : '')}</span></div><div class="dim sm kdw" style="margin-top:6px">${kd(r.kd)} K/D · ${pct(r.wr, 0)} win</div></${h ? 'a' : 'div'}>`; }).join('')}</div>` : '';
    const delta = d => d == null || d === 0 ? '' : `<span class="${d > 0 ? 'delta-up' : 'delta-down'}"><span class="sr-only">${d > 0 ? 'Up' : 'Down'} </span>${icon(d > 0 ? 'up' : 'down')}${Math.abs(d)}</span>`;
    const row = r => {
      const h = rowHref(r, plat);
      const nm = r.hidden ? `<span class="name-cell muted">${avatar(r, 'sm')}Hidden player</span>` : h ? `<a class="name-cell pl" ${linkAttrs(h)}>${avatar(r, 'sm')}${esc(r.name)}</a>` : `<span class="name-cell">${avatar(r, 'sm')}${esc(r.name)}</span>`;
      return `<tr data-n="${esc(String(r.name).toLowerCase())}"><td><span class="pos p${r.pos}">${r.pos}</span></td><td>${nm}</td>
        <td><span class="name-cell" title="${esc(r.rank ? r.rank.name : '')}">${emblem(r.rank, 28)}<span class="sm dim rk-t">${esc(r.rank ? r.rank.name : '–')}</span></span></td>
        <td class="r tnum"><b>${int(r.rp)}</b></td><td class="r xs tnum hide-sm">${delta(r.delta)}</td><td class="r tnum hide-sm ${kdClass(r.kd)}">${kd(r.kd)}</td><td class="r tnum hide-sm">${pct(r.wr)}</td><td class="r tnum dim hide-sm">${int(r.matches)}</td>
</tr>`;
    };
    body.innerHTML = podium + `<section class="card fade">${tbl('Leaderboard', `<table class="t"><thead><tr><th>#</th><th>Player</th><th>Rank</th><th class="r">RP</th><th class="r hide-sm" title="Places moved in the last 24 hours">24h</th><th class="r hide-sm">K/D</th><th class="r hide-sm">Win %</th><th class="r hide-sm">Matches</th></tr></thead><tbody>
      ${lb.rows.map(row).join('')}</tbody></table>`, false)}<div class="muted sm" id="lbNone" role="status" hidden style="padding:16px 0 0">Nobody by that name on this page.</div></section>
      <nav class="pager" aria-label="Pages">${page > 1 ? `<a class="btn-ghost sm" href="${L(queue, plat, page - 1)}">${icon('left')}Previous</a>` : ''}<span class="dim sm">Page ${page}</span>${lb.more ? `<a class="btn-ghost sm" href="${L(queue, plat, page + 1)}">Next${icon('right')}</a>` : ''}</nav>
      <div style="text-align:center">${powered()}${lb.updated ? ` <span class="muted xs">· Updated ${esc(ago(lb.updated))}</span>` : ''}</div>`;
    $('#lbFind').addEventListener('input', ev => {
      const q = ev.target.value.trim().toLowerCase(); let n = 0;
      $$('#lbBody tbody tr').forEach(tr => { const on = !q || tr.dataset.n.includes(q); tr.hidden = !on; n += on; });
      $('#lbNone').hidden = n > 0;
    });
  }

  // ---------- Player ----------
  const TABS = [['overview', 'Overview'], ['matches', 'Matches'], ['seasons', 'Seasons'], ['operators', 'Operators'], ['maps', 'Maps'], ['encounters', 'Encounters']];
  let P = null; // the player on screen: { key, p, hist }
  // The queue you picked, unless that queue has no games this season and the other one does.
  function queueFor(p) {
    const q = store.get('queue', 'solo') === 'flex' ? 'flex' : 'solo';
    return !played(p.modes && p.modes[q]) && played(p.modes && p.modes[other(q)]) ? other(q) : q;
  }

  async function playerPage(plat, name, tab) {
    plat = API.platKey(plat); tab = TABS.some(t => t[0] === tab) ? tab : 'overview';
    const key = plat + '/' + name.toLowerCase();
    if (!P || P.key !== key) {
      P = { key, p: null, hist: null, err: null };
      view.innerHTML = `<div style="margin-top:24px">${skel(150)}</div><div style="height:16px"></div>${skel(48)}<div style="height:16px"></div><div class="side-grid">${skel(360)}${skel(360)}</div>`;
      try { P.p = await API.player(plat, name); }
      catch (e) { if (!P || P.key !== key) return; if (e.code === 'test_stage') { P = null; return shortPage(plat, name); } { document.title = (e.code === 'not_found' || e.code === 'bad_name' ? 'Player not found' : 'Player') + ' · Topfrag'; view.innerHTML = errorBox(e, e.code !== 'not_found' && e.code !== 'bad_name'); const b = $('[data-retry]'); if (b) b.onclick = () => { P = null; playerPage(plat, name, tab); }; } return; }
      if (!P || P.key !== key) return;
      remember(P.p.name || name, plat);
    }
    const p = P.p;
    const queue = queueFor(p), b = p.modes ? p.modes[queue] : null;
    const r = played(b) ? b.rank : null;
    document.title = `${p.name} · Siege stats · Topfrag`;
    const meta = [`<span>${esc(platName(p.platform))}</span>`];
    if (p.level) meta.push(`<span>Level ${int(p.level)}</span>`);
    if (p.seasonYear) meta.push(`<span>Season ${esc(p.seasonYear)}</span>`);
    meta.push('<span id="lastPlayed" hidden></span>');
    const tags = [];
    if (p.cheater || p.banned) tags.push('<span class="tag loss">Banned for cheating</span>');
    if (p.hidden) tags.push('<span class="tag amber">Private profile</span>');
    const col = r ? r.color : null;
    view.innerHTML = `<section class="p-hero fade" ${col ? `style="--tier:${col};--tier-soft:${soft(col, 0.14)}"` : ''}>
        ${emblem(r, 96)}
        <div class="who"><div class="p-title"><h1 class="p-name">${esc(p.name)}</h1></div>
          ${p.hidden ? '' : `<div class="p-rank" style="${col ? 'color:' + col : ''}">${r ? `${esc(r.name)}<span class="tnum">${int(b.rp)} RP</span>` : '<span class="dim">Unranked this season</span>'}<span class="muted sm" style="margin-left:10px;font-weight:600;letter-spacing:.06em">${qShort(queue)}</span></div>`}
          <div class="p-meta">${meta.join('')}</div>
          ${tags.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${tags.join('')}</div>` : ''}</div>
        <div class="p-actions">
          ${p.hidden ? '' : `<button class="btn-ghost sm" id="btnRefresh">${icon('refresh')}<span>Update</span></button>`}
          <button class="btn-ghost sm" id="btnShare">${icon('link')}Copy link</button>
        </div></section>
      ${p.hidden ? '' : `<div class="p-nav"><nav class="utabs" aria-label="Player pages">${TABS.map(([k, l]) => `<a href="${playerHref(plat, p.name, k)}" class="${k === tab ? 'on' : ''}" ${k === tab ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
        ${tab === 'seasons' || tab === 'matches' ? '' : `<div class="seg" id="queueTabs" role="group" aria-label="Ranked queue"><button data-q="solo" class="${queue === 'solo' ? 'on' : ''}" aria-pressed="${queue === 'solo'}">Solo/Duo</button><button data-q="flex" class="${queue === 'flex' ? 'on' : ''}" aria-pressed="${queue === 'flex'}">Flex</button></div>`}</div>`}
      ${p.sample ? sampleNotice() : ''}
      <div id="pBody" style="margin-top:${p.hidden ? 16 : 0}px"></div>
      <div style="margin-top:20px">${powered(p)}</div>`;
    const on = $('.utabs .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('#btnShare').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(location.href).then(() => toast('Link copied'), () => toast(location.href)); };
    const rb = $('#btnRefresh');
    if (rb) rb.onclick = async () => {
      rb.disabled = true; rb.lastChild.textContent = 'Updating…';
      try { await API.refresh(p); P = null; await playerPage(plat, name, tab); refocus('#btnRefresh'); toast('Stats updated'); }
      catch (e) { rb.disabled = false; rb.lastChild.textContent = 'Update'; toast(e.message || 'Couldn\'t update right now'); }
    };
    $$('#queueTabs button').forEach(bt => bt.onclick = async () => { const q = bt.dataset.q; store.set('queue', q); await playerPage(plat, name, tab); refocus(`#queueTabs [data-q="${q}"]`); });
    const body = $('#pBody');
    if (p.hidden) { body.innerHTML = `<div class="empty"><div class="big">This profile is private</div><p>${esc(p.name)} hides their stats, so Topfrag shows nothing more. Players in streamer mode stay hidden too.</p></div>`; return; }
    getHist(p).then(h => { const lp = $('#lastPlayed'); if (lp && stillOn(p) && h && h[0] && h[0].endedAt) { lp.textContent = 'Last played ' + ago(h[0].endedAt); lp.hidden = false; } }).catch(() => {});
    addFlag(p, queue);
    try {
      if (tab === 'overview') await overview(body, p, queue);
      else if (tab === 'operators') await operatorsTab(body, p, queue);
      else if (tab === 'maps') await mapsTab(body, p, queue);
      else if (tab === 'matches') await matchesTab(body, p);
      else if (tab === 'seasons') seasonsTab(body, p);
      else if (tab === 'encounters') await encountersTab(body, p, queue);
    } catch (e) { body.innerHTML = errorBox(e, true); const bt = $('[data-retry]', body); if (bt) bt.onclick = () => playerPage(plat, name, tab); }
  }
  const stillOn = p => P && P.p === p;

  // While the stats server can only open some profiles, a locked player still gets a Topfrag page:
  // their leaderboard numbers if they are on a board, and a plain note on what opens up later.
  async function shortPage(plat, name) {
    const here = location.hash;
    await API.config();
    let seenRows = API.seenRow(plat, name);
    const old = seenRows && Object.values(seenRows).every(x => !x || !x.at || Date.now() - x.at > 10 * 60 * 1000);
    if (!seenRows || old) { // opened from a link or search, or the numbers are old: look on the top of their board
      for (const q of ['solo', 'flex']) { try { await API.leaderboard(q, plat === 'pc' ? 'pc' : 'console', 1); } catch (e) { /* board down */ } if (API.seenRow(plat, name)) break; }
      seenRows = API.seenRow(plat, name);
    }
    if (location.hash !== here) return; // they moved on while this loaded
    seenRows = seenRows || {};
    const q = seenRows.solo && seenRows.solo.rank ? 'solo' : seenRows.flex && seenRows.flex.rank ? 'flex' : null, r = q ? seenRows[q] : null;
    document.title = `${r ? r.name : name} · Siege stats · Topfrag`;
    const rank = r && r.rank, col = rank ? rank.color : null;
    const T = (k, v, sub, cls) => `<div class="stat"><div class="k">${k}</div><div class="v tnum ${cls || ''}">${v}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;
    view.innerHTML = `<section class="p-hero fade" ${col ? `style="--tier:${col};--tier-soft:${soft(col, 0.14)}"` : ''}>
        ${rank ? emblem(rank, 96) : `<div class="emb-ph" aria-hidden="true">${esc(name.charAt(0).toUpperCase())}</div>`}
        <div class="who"><div class="p-title"><h1 class="p-name">${esc(r ? r.name : name)}</h1></div>
          ${r ? `<div class="p-rank" style="color:${col}">${esc(rank.name)}<span class="tnum">${int(r.rp)} RP</span><span class="muted sm" style="margin-left:10px;font-weight:600;letter-spacing:.06em">${qShort(q)}</span></div>` : ''}
          <div class="p-meta"><span>${esc(r && r.platform ? platName(API.platKey(r.platform)) : r && plat !== 'pc' ? 'Console' : platName(plat))}</span>${r && r.level ? `<span>Level ${int(r.level)}</span>` : ''}${r ? `<span>#${int(r.pos)} on the ${qShort(q)} board</span>` : ''}</div></div>
        <div class="p-actions"><button class="btn-ghost sm" id="btnShare">${icon('link')}Copy link</button></div></section>
      ${r ? `<div class="stats s4" style="margin-top:16px">
        ${T('Rank points', int(r.rp), esc(rank.name))}${T('K/D', kd(r.kd), '', kdClass(r.kd))}${T('Win %', pct(r.wr), '', r.wr == null ? '' : r.wr >= 0.55 ? 'win' : r.wr < 0.45 ? 'loss' : '')}${T('Matches', int(r.matches), 'this season')}
      </div>` : ''}
      <section class="card" style="margin-top:16px"><h2 style="margin-bottom:8px">Full stats are on the way</h2><p class="dim" style="margin:0">We can only show full stats for some players right now. ${r ? 'These are their numbers from the leaderboard.' : 'Check the name is spelled right, or look for them on the leaderboard.'} Operators, maps, matches and past seasons will show up here soon.</p>${r ? '' : `<div class="acts" style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn-ghost sm" href="#/">Back to search</a><a class="btn-ghost sm" href="#/leaderboard/solo/${plat === 'pc' ? 'pc' : 'console'}/1">Leaderboard</a></div>`}</section>
      <div style="margin-top:20px">${powered({ name: r ? r.name : name, profileId: r && r.id })}</div>`;
    $('#btnShare').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(location.href).then(() => toast('Link copied'), () => toast(location.href)); };
  }
  // After a control re-draws the page, put keyboard focus back on it.
  const refocus = sel => { const el = $(sel); if (el) el.focus({ preventScroll: true }); };

  async function getHist(p) {
    if (P && P.p === p && P.hist) return P.hist;
    if (P && P.p === p && P.histJob) return P.histJob;
    const job = API.history(p, 20);
    if (P && P.p === p) P.histJob = job;
    const h = await job;
    if (P && P.p === p) P.hist = h;
    return h;
  }

  // The next division up and how far away it is. Champion I is the top.
  function nextStep(b) {
    if (!played(b) || b.rank.tier === 'Unranked') return null;
    const rp = b.rp;
    if (b.rank.tier === 'Champion' && rp >= 4900) return { top: true };
    const target = Math.max(1000, (Math.floor(rp / 100) + 1) * 100);
    return { need: target - rp, name: TF.rankFromRP(target, 1).name, into: rp >= 1000 ? rp % 100 : 0 };
  }
  function rankCard(b, queue) {
    const has = played(b);
    const r = has ? b.rank : TF.rankFromRP(0, 0), pk = has ? b.peak : null, nx = nextStep(b);
    return `<section class="card rank-card o-rank" style="--tier:${r.color}">
      <div class="card-h"><h2>${qName(queue)}</h2>${b && b.position ? `<span class="tag">#${int(b.position)} on the board</span>` : ''}</div>
      <div class="rank-main">${emblem(r, 80)}<div><div class="rank-name" style="color:${r.color}">${esc(has ? r.name : 'Unranked')}</div>${has ? `<div class="rank-rp tnum">${int(b.rp)} RP</div>` : '<div class="dim sm" style="margin-top:4px">No ranked games this season</div>'}</div></div>
      ${nx && !nx.top ? `<div class="next"><div class="row"><span><b class="tnum">${int(nx.need)} RP</b> <span class="dim">to ${esc(nx.name)}</span></span><span class="muted tnum">${nx.into}/100</span></div><div class="bar" role="img" aria-label="${nx.into} of 100 RP into this division"><i style="width:${nx.into}%"></i></div></div>` : ''}
      ${nx && nx.top ? `<div class="next dim sm">Top division${b.position ? `, #${int(b.position)} on the leaderboard` : ''}.</div>` : ''}
      ${has ? `<div class="peak">${emblem(pk, 32)}<div><div class="label">Season peak</div><b>${esc(pk.name)}</b> <span class="dim sm tnum">${int(b.maxRp)} RP</span></div><div style="margin-left:auto;text-align:right"><div class="label">Record</div><b class="tnum"><span class="win">${int(b.wins)}W</span> <span class="loss">${int(b.losses)}L</span>${b.abandons ? ` <span class="muted">${int(b.abandons)}A</span>` : ''}</b></div></div>` : ''}
    </section>`;
  }
  // Totals from the operator list: kills per round, headshot share and opening duels.
  function opTotals(ops) {
    const t = { kills: 0, rounds: 0, hsK: 0, hsKills: 0, oK: 0, oD: 0 };
    for (const o of ops || []) {
      t.kills += o.kills; t.rounds += o.rounds; t.oK += o.openingKills || 0; t.oD += o.openingDeaths || 0;
      if (o.hsPct != null) { t.hsK += o.hsPct * o.kills; t.hsKills += o.kills; }
    }
    return { kpr: t.rounds ? t.kills / t.rounds : null, rounds: t.rounds, hs: t.hsKills ? t.hsK / t.hsKills : null, oK: t.oK, oD: t.oD, entry: t.oK + t.oD ? t.oK / (t.oK + t.oD) : null };
  }
  function statTiles(b, s, queue) {
    const T = (k, v, sub, cls) => `<div class="stat"><div class="k">${k}</div><div class="v tnum ${cls || ''}">${v}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;
    const o = opTotals(s.ops), from = s.opsFrom && s.opsFrom !== queue ? (s.opsFrom === 'any' ? 'all ranked' : qShort(s.opsFrom)) : '';
    const note = x => from ? `${x} · ${from}` : x;
    if (!played(b)) return `<div class="stats o-stats">${T('K/D', '–', 'not ranked yet')}${T('Win %', '–')}${T('Kills / round', o.kpr == null ? '–' : o.kpr.toFixed(2), o.rounds ? note(`${int(o.rounds)} rounds`) : '')}${T('Headshot %', pct100(o.hs, 0), o.hs == null ? '' : note('of kills'))}${T('Entry %', pct(o.entry, 0), o.oK + o.oD ? note(`${int(o.oK)} won, ${int(o.oD)} lost`) : '')}${T('W-L-A', '–', 'shows once ranked')}</div>`;
    return `<div class="stats o-stats">
      ${T('K/D', kd(b.kd), `${int(b.kills)} K · ${int(b.deaths)} D`, kdClass(b.kd))}
      ${T('Win %', pct(b.wr), `${int(b.matches)} matches`, b.wr >= 0.55 ? 'win' : b.wr < 0.45 ? 'loss' : '')}
      ${T('Kills / round', o.kpr == null ? '–' : o.kpr.toFixed(2), o.rounds ? note(`${int(o.rounds)} rounds`) : '')}
      ${T('Headshot %', pct100(o.hs, 0), o.hs == null ? '' : note('of kills'))}
      ${o.oK + o.oD ? T('Entry %', pct(o.entry, 0), note(`${int(o.oK)} won, ${int(o.oD)} lost`)) : T('Kills / match', b.kpm == null ? '–' : (+b.kpm).toFixed(2), `${int(b.kills)} kills`)}
      ${T('W-L-A', `${int(b.wins)}-${int(b.losses)}-${int(b.abandons)}`, b.abandons ? `${int(b.abandons)} abandoned` : 'no abandons')}
    </div>`;
  }
  function opBadge(o, cls) { return `<span class="op-badge ${o.side || 'atk'} ${cls || ''}" aria-hidden="true">${esc(String(o.name).slice(0, 2).toUpperCase())}</span>`; }
  function opCard(o, what) {
    return `<div class="op">${opBadge(o)}<div style="min-width:0"><b>${esc(o.name)}</b><span class="dim xs tnum">${what === 'pick' ? `${pct(o.share, 0)} of rounds · ${int(o.rounds)} rounds` : `${kd(o.kd)} K/D · ${pct100(o.winPct, 0)} win`}</span></div></div>`;
  }
  const sideLabel = sd => `<div class="side-label"><span class="dot" style="background:var(--${sd})"></span><span class="label">${sd === 'atk' ? 'Attack' : 'Defense'}</span></div>`;
  function sparkRP(hist, b, queue, width) {
    const list = (hist || []).filter(m => m.queue === queue && m.rpDelta != null).slice(0, 20);
    if (list.length < 2 || !played(b)) return '';
    const pts = [b.rp]; for (const m of list) pts.push(pts[pts.length - 1] - m.rpDelta);
    pts.reverse();
    const W = Math.max(280, width || 560), H = 110, pad = 8, lo = Math.min(...pts), hi = Math.max(...pts), span = Math.max(1, hi - lo);
    const xy = pts.map((v, i) => [pad + i * (W - 2 * pad) / (pts.length - 1), pad + (H - 2 * pad) * (1 - (v - lo) / span)]);
    const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const net = pts[pts.length - 1] - pts[0], line = cssVar('--text') || '#F4F7F8', win = cssVar('--win'), loss = cssVar('--loss');
    return `<div class="chart"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="label">RP over the last ${list.length} ${qShort(queue)} matches</span><b class="tnum ${net >= 0 ? 'win' : 'loss'}">${signed(net)} RP</b></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="RP went ${net >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(net))} over ${list.length} matches"><defs><linearGradient id="rpf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${line}" stop-opacity=".14"/><stop offset="1" stop-color="${line}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L${xy[xy.length - 1][0]} ${H} L${xy[0][0]} ${H} Z" fill="url(#rpf)"/><path d="${d}" fill="none" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>
      ${xy.map((p, i) => i ? `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${list[list.length - i].rpDelta >= 0 ? win : loss}"/>` : '').join('')}</svg></div>`;
  }
  function formStrip(hist, queue) {
    const list = (hist || []).filter(m => !queue || m.queue === queue).slice(0, 20);
    if (!list.length) return '<div class="muted sm">No recent matches in this queue.</div>';
    const w = list.filter(m => m.outcome === 'win').length, l = list.filter(m => m.outcome === 'loss').length;
    return `<div class="form" role="img" aria-label="Last ${list.length}: ${w} wins, ${l} losses">${list.slice().reverse().map(m => `<i class="${m.outcome === 'win' ? 'w' : m.outcome === 'loss' ? 'l' : 'd'}" title="${esc(m.map)} · ${m.outcome === 'left' ? 'abandoned' : m.outcome}">${m.outcome === 'win' ? 'W' : m.outcome === 'loss' ? 'L' : m.outcome === 'left' ? 'A' : '–'}</i>`).join('')}</div>`;
  }
  function matchRow(m, p) {
    const href = `#/m/${encodeURIComponent(m.id)}?me=${encodeURIComponent(p.profileId || '')}&n=${encodeURIComponent(p.name)}&pl=${p.platform}&o=${m.outcome}&s=${m.roundWins}-${m.roundLosses}`;
    const mkd = m.deaths ? m.kills / m.deaths : m.kills;
    const hs = m.headshots != null && m.kills ? Math.round(100 * m.headshots / m.kills) : null;
    const q = m.queue === 'other' ? esc(m.playlist || 'Match') : qShort(m.queue);
    const res = m.outcome === 'win' ? 'Win' : m.outcome === 'loss' ? 'Loss' : m.outcome === 'left' ? 'Abandoned' : 'Draw';
    return `<a class="match ${m.outcome}" href="${href}" aria-label="${esc(m.map)}, ${q}, ${esc(ago(m.endedAt))}, ${res}, ${m.roundWins} to ${m.roundLosses}, ${m.kills} kills ${m.deaths} deaths${m.rpDelta != null ? ', ' + signed(m.rpDelta) + ' RP' : ''}"><span class="edge"></span>
      <div><div class="mmap">${esc(m.map)}${m.outcome === 'left' ? ' <span class="tag">Abandoned</span>' : ''}</div><div class="muted xs">${q} · ${esc(ago(m.endedAt))}<span class="kda-s"> · ${m.kills}/${m.deaths}/${m.assists}</span></div></div>
      <div class="score tnum"><span class="${m.outcome === 'win' ? 'win' : ''}">${m.roundWins}</span><span class="muted"> : </span><span class="${m.outcome === 'loss' ? 'loss' : ''}">${m.roundLosses}</span></div>
      <div class="kd tnum"><b>${m.kills} / ${m.deaths} / ${m.assists}</b><div class="muted xs">${kd(mkd)} K/D${hs != null ? ` · ${hs}% HS` : ''}</div></div>
      <div class="rp-d tnum ${m.rpDelta > 0 ? 'win' : m.rpDelta < 0 ? 'loss' : 'muted'}">${m.rpDelta == null ? '' : signed(m.rpDelta)}</div></a>`;
  }
  function peakEver(p) {
    let best = null;
    for (const x of p.seasons || []) for (const q of ['solo', 'flex']) { const b = x[q]; if (played(b) && (!best || b.maxRp > best.b.maxRp)) best = { b, code: x.code, q }; }
    return best;
  }

  async function overview(body, p, queue) {
    body.innerHTML = `<div class="side-grid"><div class="stack">${skel(300)}</div><div class="stack">${skel(110)}${skel(200)}${skel(240)}</div></div>`;
    const [, hist] = await Promise.all([API.queueData(p, queue), getHist(p).catch(() => [])]);
    if (!stillOn(p)) return;
    const s = TF.summarize(p, queue), b = p.modes[queue], oq = other(queue), ob = p.modes[oq];
    const seasons = (p.seasons || []).slice(1, 5), life = p.lifetime, pe = peakEver(p);
    const opsNote = s.opsFrom && s.opsFrom !== queue ? `<span class="muted xs" style="text-transform:none;letter-spacing:0">from ${s.opsFrom === 'any' ? 'all ranked' : qShort(s.opsFrom)}</span>` : '';
    const inQ = (hist || []).filter(m => m.queue === queue), latest = (inQ.length ? inQ : hist || []).slice(0, 5);
    const pool = s.ops && s.ops.length ? { atk: BANS.pool([{ name: p.name, ops: s.ops, board: b, threat: s.threat }], 'atk'), def: BANS.pool([{ name: p.name, ops: s.ops, board: b, threat: s.threat }], 'def') } : null;
    const banList = sd => (pool[sd] || []).filter(e => e.perf >= 0.97).sort((x, y) => y.danger - x.danger).slice(0, 2);
    const banLine = (e, sd) => { const t = e.by[0]; return `<div class="op">${opBadge({ name: e.op, side: sd })}<div style="min-width:0"><b>${esc(e.op)}</b><span class="dim xs tnum">${t ? `${Math.round(t.share * 100)}% of ${sd === 'atk' ? 'attack' : 'defense'} rounds · ${t.kd.toFixed(2)} K/D` : ''}</span></div></div>`; };
    const width = Math.max(280, (body.clientWidth || 800) - (window.innerWidth > 1040 ? 400 : 40));
    body.innerHTML = `<div class="side-grid fade">
      <div class="stack">
        ${rankCard(b, queue)}
        <button type="button" class="card o-other" id="otherQ" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer">${emblem(played(ob) ? ob.rank : null, 44)}<span><span class="label" style="display:block">${qName(oq)}</span><b>${played(ob) ? esc(ob.rank.name) + ` <span class="dim tnum">${int(ob.rp)} RP</span>` : 'Unranked'}</b></span><span class="more" style="margin-left:auto">Show ${icon('right')}</span></button>
        ${life || pe ? `<section class="card o-life"><div class="card-h"><h2>Career</h2></div>
          ${pe ? `<div class="mini">${emblem(pe.b.peak, 40)}<div><div class="label">Peak ever</div><b>${esc(pe.b.peak.name)}</b> <span class="dim sm tnum">${int(pe.b.maxRp)} RP · ${esc(pe.code)} ${qShort(pe.q)}</span></div></div>` : ''}
          ${life ? `<div class="stats compact" style="margin-top:${pe ? 16 : 0}px"><div class="stat"><div class="k">Ranked K/D</div><div class="v tnum">${kd(life.kd)}</div></div><div class="stat"><div class="k">Matches</div><div class="v tnum">${int(life.matches)}</div></div><div class="stat"><div class="k">Seasons</div><div class="v tnum">${int(life.seasons)}</div></div></div>` : ''}
        </section>` : ''}
        ${seasons.length ? `<section class="card o-seasons"><div class="card-h"><h2>Past seasons</h2><a class="more" href="${playerHref(p.platform, p.name, 'seasons')}">All ${icon('right')}</a></div>${seasons.map(x => { const bb = played(x[queue]) ? x[queue] : x[oq]; const which = played(x[queue]) ? '' : played(x[oq]) ? ` · ${qShort(oq)}` : ''; return `<div class="season-cell" style="padding:7px 0">${emblem(played(bb) ? bb.peak : null, 34)}<div><b>Season ${esc(x.code)}</b> <span class="muted xs">${esc(x.name)}</span><div class="dim sm">${played(bb) ? `${esc(bb.peak.name)} peak · ${kd(bb.kd)} K/D${which}` : 'Not played'}</div></div></div>`; }).join('')}</section>` : ''}
      </div>
      <div class="stack">
        ${statTiles(b, s, queue)}
        <section class="card o-form"><div class="card-h"><h2>Recent form</h2><a class="more" href="${playerHref(p.platform, p.name, 'matches')}">All matches ${icon('right')}</a></div>${formStrip(hist, queue)}<div style="margin-top:16px">${sparkRP(hist, b, queue, width)}</div></section>
        <section class="card o-mains"><div class="card-h"><h2>Mains ${opsNote}</h2><a class="more" href="${playerHref(p.platform, p.name, 'operators')}">All operators ${icon('right')}</a></div>
          ${s.mainsAtk.length || s.mainsDef.length ? `${sideLabel('atk')}<div class="ops-top">${s.mainsAtk.map(o => opCard(o, 'pick')).join('') || '<span class="muted sm">No attack rounds</span>'}</div>
          <div style="height:16px"></div>${sideLabel('def')}<div class="ops-top">${s.mainsDef.map(o => opCard(o, 'pick')).join('') || '<span class="muted sm">No defense rounds</span>'}</div>` : '<div class="muted sm">No operator stats for this queue yet.</div>'}
        </section>
        ${pool && (pool.atk.length || pool.def.length) ? `<section class="card o-bans"><div class="card-h"><h2>Bans against ${esc(p.name)}</h2><a class="more" href="#/bans?e=${encodeURIComponent(p.name)}&pl=${p.platform}&q=${queue}">Plan for the whole team ${icon('right')}</a></div>
          <div class="grid g2"><div>${sideLabel('atk')}<div class="muted xs" style="margin:-4px 0 8px">When you defend</div><div class="grid" style="gap:8px">${banList('atk').map(e => banLine(e, 'atk')).join('') || '<span class="muted sm">No attacker they do better on than usual</span>'}</div></div>
          <div>${sideLabel('def')}<div class="muted xs" style="margin:-4px 0 8px">When you attack</div><div class="grid" style="gap:8px">${banList('def').map(e => banLine(e, 'def')).join('') || '<span class="muted sm">No defender they do better on than usual</span>'}</div></div></div></section>` : ''}
        <section class="card o-maps"><div class="card-h"><h2>Maps</h2><a class="more" href="${playerHref(p.platform, p.name, 'maps')}">All maps ${icon('right')}</a></div>${mapCallouts(s)}</section>
        <section class="card o-matches"><div class="card-h"><h2>Latest matches${inQ.length ? ' · ' + qShort(queue) : ''}</h2></div>${latest.map(m => matchRow(m, p)).join('') || '<div class="muted sm">No recent matches.</div>'}</section>
      </div></div>`;
    $('#otherQ').onclick = async () => { store.set('queue', oq); await playerPage(p.platform, p.name, 'overview'); refocus(`#queueTabs [data-q="${oq}"]`); };
  }
  function mapCallouts(s) {
    if (!s.bestMaps.length && !s.worstMaps.length) return '<div class="muted sm">Not enough games on any map yet.</div>';
    const c = (m, good) => `<div class="callout"><div class="big ${good ? 'win' : 'loss'} tnum">${pct(m.wr, 0)}</div><div style="min-width:0"><b>${esc(m.map)}</b><div class="muted xs">${m.wins}W ${m.losses}L · ${kd(m.kd)} K/D</div></div><span class="tag ${good ? 'win' : 'loss'}" style="margin-left:auto">${good ? 'Best' : 'Worst'}</span></div>`;
    return `<div class="grid g2">${s.bestMaps.map(m => c(m, true)).join('')}${s.worstMaps.map(m => c(m, false)).join('')}</div>`;
  }

  // Operators tab
  const opSort = { key: 'rounds', dir: -1 };
  let opMin = 0;
  async function operatorsTab(body, p, queue) {
    body.innerHTML = skel(500);
    await API.queueData(p, queue); if (!stillOn(p)) return;
    const s = TF.summarize(p, queue);
    const best = sd => TF.topOps(s.ops, sd, 'perf', 2, 20), entry = s.ops.some(o => o.openingKills || o.openingDeaths);
    const draw = () => {
      const side = (sd, title) => {
        const all = s.ops.filter(o => o.side === sd);
        const total = all.reduce((a, o) => a + o.rounds, 0) || 1;
        all.forEach(o => { o.pick = o.rounds / total; o.entryPct = o.openingKills + o.openingDeaths ? o.openingKills / (o.openingKills + o.openingDeaths) : null; o.entryNet = o.openingKills - o.openingDeaths; });
        const list = all.filter(o => o.rounds >= opMin);
        list.sort((a, b) => ((a[opSort.key] == null ? -1 : a[opSort.key]) - (b[opSort.key] == null ? -1 : b[opSort.key])) * opSort.dir);
        const th = (k, l, cls, tip) => `<th class="r ${cls || ''} ${opSort.key === k ? 'sorted' : ''}" aria-sort="${opSort.key === k ? (opSort.dir < 0 ? 'descending' : 'ascending') : 'none'}"><button data-k="${k}" ${tip ? `title="${tip}"` : ''}>${l}${opSort.key === k ? icon(opSort.dir < 0 ? 'down' : 'up') : ''}</button></th>`;
        return `<section class="card"><div class="card-h"><h2 style="display:flex;align-items:center;gap:8px"><span class="dot" style="width:8px;height:8px;border-radius:2px;background:var(--${sd})"></span>${title}</h2><span class="muted xs">${int(total)} rounds</span></div>
          ${list.length ? tbl(title, `<table class="t"><thead><tr><th>Operator</th>${th('rounds', 'Rounds')}${th('pick', 'Pick %')}${th('kd', 'K/D')}${th('winPct', 'Win %')}${th('hsPct', 'HS %', 'hide-sm', 'Share of kills that were headshots')}${th('kpr', 'KPR', 'hide-sm', 'Kills per round')}${entry ? th('entryNet', 'Entry K–D', 'hide-sm', 'Opening kills and opening deaths') + th('entryPct', 'Entry %', 'hide-sm', 'Opening duels won') : ''}</tr></thead><tbody>
          ${list.map(o => `<tr class="${o.rounds < 10 ? 'thin' : ''}"><td><span class="name-cell">${opBadge(o, 'sm')}${esc(o.name)}</span></td><td class="r tnum">${int(o.rounds)}</td><td class="r tnum"><div style="display:flex;gap:8px;align-items:center;justify-content:flex-end"><div class="bar" style="width:56px" aria-hidden="true"><i style="width:${Math.round(o.pick * 100)}%;background:var(--${sd})"></i></div>${pct(o.pick, 0)}</div></td><td class="r tnum ${kdClass(o.kd)}">${kd(o.kd)}</td><td class="r tnum">${pct100(o.winPct, 0)}</td><td class="r tnum hide-sm">${pct100(o.hsPct, 0)}</td><td class="r tnum hide-sm">${o.kpr == null ? '–' : o.kpr.toFixed(2)}</td>${entry ? `<td class="r tnum dim hide-sm">${o.openingKills || o.openingDeaths ? `${o.openingKills}–${o.openingDeaths}` : '–'}</td><td class="r tnum hide-sm">${pct(o.entryPct, 0)}</td>` : ''}</tr>`).join('')}
          </tbody></table>`) : `<div class="muted sm">${all.length ? 'No operator with that many rounds.' : 'No rounds on this side.'}</div>`}</section>`;
      };
      body.innerHTML = `<div class="grid fade">${s.opsFrom && s.opsFrom !== queue ? `<div class="notice">No ${qShort(queue)} operator stats, so these are from ${s.opsFrom === 'any' ? 'all ranked games' : qShort(s.opsFrom)}.</div>` : ''}
        <div class="grid g2"><section class="card"><div class="card-h"><h2>Best on attack</h2><span class="muted xs">20+ rounds</span></div><div class="grid" style="gap:8px">${best('atk').map(o => opCard(o, 'perf')).join('') || '<span class="muted sm">No attacker with 20+ rounds yet</span>'}</div></section>
        <section class="card"><div class="card-h"><h2>Best on defense</h2><span class="muted xs">20+ rounds</span></div><div class="grid" style="gap:8px">${best('def').map(o => opCard(o, 'perf')).join('') || '<span class="muted sm">No defender with 20+ rounds yet</span>'}</div></section></div>
        <div class="filters" style="margin:0"><span class="label">Show operators with</span><div class="seg" id="opMin" role="group" aria-label="Minimum rounds">${[0, 10, 25, 50].map(n => `<button data-n="${n}" class="${opMin === n ? 'on' : ''}" aria-pressed="${opMin === n}">${n ? n + '+ rounds' : 'Any rounds'}</button>`).join('')}</div></div>
        ${side('atk', 'Attackers')}${side('def', 'Defenders')}</div>`;
      $$('th button', body).forEach(bt => bt.onclick = () => { const k = bt.dataset.k; opSort.dir = opSort.key === k ? -opSort.dir : -1; opSort.key = k; draw(); const again = $(`th button[data-k="${k}"]`, body); if (again) again.focus(); });
      $$('#opMin button', body).forEach(bt => bt.onclick = () => { opMin = +bt.dataset.n; draw(); refocus(`#opMin [data-n="${opMin}"]`); });
    };
    draw();
  }

  // Maps tab
  async function mapsTab(body, p, queue) {
    body.innerHTML = skel(500);
    await API.queueData(p, queue); if (!stillOn(p)) return;
    const s = TF.summarize(p, queue);
    const maps = s.maps.slice().sort((a, b) => b.matches - a.matches || (b.wr || 0) - (a.wr || 0));
    const pool = new Set(TF.DEFAULT_POOL.map(TF.mapKey));
    body.innerHTML = `<div class="grid fade"><section class="card"><div class="card-h"><h2>Strongest and weakest</h2><span class="muted xs">3+ games</span></div>${mapCallouts(s)}</section>
      <section class="card"><div class="card-h"><h2>All maps · ${qShort(queue)}</h2><span class="muted xs">Most played first · the line marks 50%</span></div>
      ${maps.length ? `<div class="map-row" style="padding-top:0"><span class="label">Map</span><span class="wbl"></span><span class="label wl" style="text-align:right">W–L</span><span class="label" style="text-align:right">Win %</span><span class="label mx" style="text-align:right">K/D</span></div>` + maps.map(m => `<div class="map-row ${m.matches < 3 ? 'thin' : ''}"><div style="min-width:0"><b>${esc(m.map)}</b>${pool.has(TF.mapKey(m.map)) ? '' : ' <span class="muted xs">not in ranked</span>'}<div class="muted xs">${m.matches} ${m.matches === 1 ? 'match' : 'matches'}${m.matches < 3 ? ', too few to judge' : ''}</div></div><div class="wr-bar" aria-hidden="true"><i style="width:${Math.round((m.wr || 0) * 100)}%;background:${wrColor(m.wr)}"></i></div><span class="wl dim tnum sm" style="text-align:right">${m.wins}–${m.losses}</span><b class="tnum" style="text-align:right">${pct(m.wr, 0)}</b><span class="mx dim tnum sm" style="text-align:right">${kd(m.kd)}</span></div>`).join('') : '<div class="muted sm">No map stats for this queue yet.</div>'}
      </section></div>`;
  }

  // Matches tab
  let matchFilter = 'all';
  async function matchesTab(body, p) {
    body.innerHTML = skel(600);
    const all = await getHist(p); if (!stillOn(p)) return;
    if (!all.length) { body.innerHTML = '<div class="empty"><div class="big">No matches yet</div><p>Recent matches show here once this player has played.</p></div>'; return; }
    const kinds = [['all', 'All'], ['solo', 'Solo/Duo'], ['flex', 'Flex']].concat(all.some(m => m.queue === 'other') ? [['other', 'Other']] : []);
    if (!kinds.some(k => k[0] === matchFilter)) matchFilter = 'all';
    const hist = matchFilter === 'all' ? all : all.filter(m => m.queue === matchFilter);
    const w = hist.filter(m => m.outcome === 'win').length, l = hist.filter(m => m.outcome === 'loss').length, a = hist.filter(m => m.outcome === 'left').length;
    const k = hist.reduce((x, m) => x + m.kills, 0), d = hist.reduce((x, m) => x + m.deaths, 0);
    const rp = hist.filter(m => m.rpDelta != null).reduce((x, m) => x + m.rpDelta, 0);
    const groups = []; for (const m of hist) { const lab = dayLabel(m.endedAt); const g = groups[groups.length - 1]; if (g && g.lab === lab) g.list.push(m); else groups.push({ lab, list: [m] }); }
    body.innerHTML = `<div class="fade"><div class="stats s4">
        <div class="stat"><div class="k">Last ${hist.length}</div><div class="v tnum"><span class="win">${w}W</span> <span class="loss">${l}L</span>${a ? ` <span class="muted">${a}A</span>` : ''}</div></div>
        <div class="stat"><div class="k">Win %</div><div class="v tnum">${pct(w + l ? w / (w + l) : null, 0)}</div></div>
        <div class="stat"><div class="k">K/D</div><div class="v tnum ${kdClass(d ? k / d : null)}">${hist.length ? kd(d ? k / d : k) : '–'}</div></div>
        <div class="stat"><div class="k">RP change</div><div class="v tnum ${rp >= 0 ? 'win' : 'loss'}">${hist.some(m => m.rpDelta != null) ? signed(rp) : '–'}</div></div></div>
      <div class="filters"><div class="seg" id="mFilter" role="group" aria-label="Show matches from">${kinds.map(([kk, lab]) => `<button data-f="${kk}" class="${matchFilter === kk ? 'on' : ''}" aria-pressed="${matchFilter === kk}">${lab}</button>`).join('')}</div><span class="muted xs">Last ${all.length} matches stats.cc has</span></div>
      ${hist.length ? groups.map(g => { const gw = g.list.filter(m => m.outcome === 'win').length, gl = g.list.filter(m => m.outcome === 'loss').length, gr = g.list.filter(m => m.rpDelta != null).reduce((x, m) => x + m.rpDelta, 0); return `<h2 class="day"><span>${esc(g.lab)}</span><span>${gw}W ${gl}L${gr ? ` · <span class="${gr > 0 ? 'win' : 'loss'}">${signed(gr)} RP</span>` : ''}</span></h2>${g.list.map(m => matchRow(m, p)).join('')}`; }).join('') : '<div class="empty" style="padding:40px 0"><p>No matches in this playlist among the recent ones.</p></div>'}</div>`;
    $$('#mFilter button', body).forEach(bt => bt.onclick = async () => { matchFilter = bt.dataset.f; await matchesTab(body, p); refocus(`#mFilter [data-f="${matchFilter}"]`); });
  }

  // Seasons tab
  function seasonsTab(body, p) {
    const list = p.seasons || [];
    if (!list.length) { body.innerHTML = '<div class="empty"><div class="big">No season history</div><p>Past ranked seasons show here once there are some.</p></div>'; return; }
    const cell = (b, lab) => `<div class="season-cell"><span class="q-lab label">${lab}</span>${played(b) ? `${emblem(b.peak, 40)}<div style="min-width:0"><b>${esc(b.peak.name)}</b> <span class="muted xs">peak</span><div class="dim sm tnum">${int(b.maxRp)} RP · ${kd(b.kd)} K/D · ${pct(b.wr, 0)} win · ${int(b.matches)} games${b.abandons ? ` · ${int(b.abandons)} abandoned` : ''}</div><div class="muted xs">Finished ${esc(b.rank.name)}, ${int(b.rp)} RP</div></div>` : '<span class="muted sm">Not played</span>'}</div>`;
    body.innerHTML = `<div class="grid fade"><section class="card chart"><div class="card-h"><h2>Peak rank by season</h2><span class="legend"><span><i style="background:var(--solo)"></i>Solo/Duo</span><span><i style="background:var(--flex)"></i>Flex</span></span></div>${seasonChart(list, body.clientWidth - 40)}</section>
      <section class="card"><div class="season-row head" style="padding-top:0"><span class="label">Season</span><span class="label">Ranked Solo/Duo</span><span class="label">Ranked Flex</span></div>
      ${list.map(x => `<div class="season-row"><div><b style="font:700 18px var(--head)">${esc(x.code)}</b><div class="muted xs">${esc(x.name)}</div></div>${cell(x.solo, 'Solo/Duo')}${cell(x.flex, 'Flex')}</div>`).join('')}</section></div>`;
  }
  // Ranked 2.0 started in Y7S4 (season 28); RP before that isn't comparable, so the chart starts there.
  const CHART_FROM = 28;
  function seasonChart(list, width) {
    const s = list.filter(x => !(x.n > 0) || x.n >= CHART_FROM).slice().reverse();
    if (s.length < 2) return '<div class="muted sm">Needs two seasons or more since Y7S4.</div>';
    const W = Math.max(320, Math.min(1100, width || 760)), H = 240, L = 78, R = 16, T = 14, B = 30;
    const vals = s.flatMap(x => [x.solo, x.flex]).filter(played).map(b => b.maxRp);
    if (!vals.length) return '';
    const lo = Math.max(1000, Math.floor((Math.min(...vals) - 200) / 500) * 500), hi = Math.ceil((Math.max(...vals) + 100) / 500) * 500;
    const x = i => L + i * (W - L - R) / (s.length - 1), y = v => T + (H - T - B) * (1 - (v - lo) / Math.max(1, hi - lo));
    let g = '';
    for (const t of TF.TIERS) if (t.min >= lo && t.min <= hi) g += `<line x1="${L}" x2="${W - R}" y1="${y(t.min)}" y2="${y(t.min)}" stroke="${t.color}" stroke-opacity=".3" stroke-dasharray="3 5"/><text x="${L - 8}" y="${y(t.min) + 4}" text-anchor="end" style="fill:${t.color}">${t.name}</text>`;
    const every = Math.max(1, Math.ceil(s.length / Math.floor((W - L) / 56)));
    const line = (key, col) => {
      const pts = s.map((v, i) => played(v[key]) ? [x(i), y(v[key].maxRp), v[key], v.code] : null);
      let d = '', pen = false; pts.forEach(pt => { if (!pt) { pen = false; return; } d += (pen ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1) + ' '; pen = true; });
      return `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>` + pts.filter(Boolean).map(pt => `<circle cx="${pt[0]}" cy="${pt[1]}" r="4.5" fill="${pt[2].peak.color}" stroke="${col}" stroke-width="2"><title>${esc(pt[3])}: ${esc(pt[2].peak.name)}, ${pt[2].maxRp} RP</title></circle>`).join('');
    };
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Peak rank for each season since Y7S4">${g}${s.map((v, i) => i % every && i !== s.length - 1 ? '' : `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(v.code)}</text>`).join('')}${line('flex', cssVar('--flex') || '#F4F7F8')}${line('solo', cssVar('--solo') || '#19D3C5')}</svg>`;
  }

  // Encounters tab
  async function encountersTab(body, p, queue) {
    body.innerHTML = skel(400);
    const list = await API.encounters(p, queue); if (!stillOn(p)) return;
    body.innerHTML = `<section class="card fade"><div class="card-h"><h2>Opponents faced most · ${qShort(queue)}</h2><span class="muted xs">Enemies only</span></div>
      ${list.length ? tbl('Opponents', `<table class="t"><thead><tr><th>Player</th><th class="r">Times faced</th><th class="r" title="RP ${esc(p.name)} won or lost in matches against them">RP against them</th><th class="r">Last faced</th></tr></thead><tbody>
      ${list.sort((a, b) => b.count - a.count).map(e => `<tr><td><a class="name-cell pl" href="${playerHref(e.platform || p.platform, e.name)}">${avatar(e, 'sm')}${esc(e.name)}</a></td><td class="r tnum"><b>${e.count}</b></td><td class="r tnum ${e.rpDelta > 0 ? 'win' : e.rpDelta < 0 ? 'loss' : ''}">${e.rpDelta == null ? '–' : signed(e.rpDelta)}</td><td class="r dim">${esc(ago(e.last))}</td></tr>`).join('')}
      </tbody></table>`, false) : '<div class="muted sm">No repeat opponents yet.</div>'}</section>`;
  }

  // ---------- Match page ----------
  async function matchPage(id, params) {
    document.title = 'Match · Topfrag';
    view.innerHTML = `<div style="padding-top:28px">${skel(160)}<div style="height:16px"></div><div class="roster">${skel(320)}${skel(320)}</div></div>`;
    let m;
    try { m = await API.match(id, params.get('me') || null, params.get('n') || null); }
    catch (e) { view.innerHTML = errorBox(e, true); const b = $('[data-retry]'); if (b) b.onclick = () => matchPage(id, params); return; }
    const plat = params.get('pl') || 'pc';
    const o = params.get('o'), sc = /^(\d+)-(\d+)$/.exec(params.get('s') || '');
    const pRow = x => {
      const xkd = x.deaths ? x.kills / x.deaths : x.kills;
      const nm = x.streamer ? `<span class="dim nm">${esc(x.name)}</span><span class="tag">Streamer mode</span>` : x.hidden ? '<span class="muted nm">Hidden player</span>' : `<a class="pl" href="${playerHref(x.platform || plat, x.name)}"><b>${esc(x.name)}</b></a>`;
      return `<div class="pl-row ${x.me ? 'me' : ''}">${avatar(x.hidden ? { name: '?' } : x, 'sm')}<div>${nm}</div><span class="tnum dim" style="text-align:right">${x.kills} – ${x.deaths}</span><b class="tnum ${kdClass(xkd)}" style="text-align:right">${kd(xkd)}</b></div>`;
    };
    const head = '<div class="pl-row head"><span></span><span class="label">Player</span><span class="label" style="text-align:right">K – D</span><span class="label" style="text-align:right">K/D</span></div>';
    const team = (title, list, won) => `<section class="card"><div class="team-h"><b class="${won === true ? 'win' : won === false ? 'loss' : ''}">${title}</b>${won == null ? '' : `<span class="tag ${won ? 'win' : 'loss'}">${won ? 'Won' : 'Lost'}</span>`}</div>${head}${list.slice().sort((a, b) => b.kills - a.kills).map(pRow).join('')}</section>`;
    const pl = /solo/.test(m.playlist) ? 'Ranked Solo/Duo' : /rank/.test(m.playlist) ? 'Ranked Flex' : String(m.playlist || 'Match');
    let left, right, a, b, myWin = null;
    if (m.allies.length) {
      // We know whose match this is: their team goes left, and the result comes from their match list.
      myWin = o === 'win' ? true : o === 'loss' ? false : null;
      left = team('Your team', m.allies, myWin); right = team('Enemy team', m.enemies, myWin == null ? null : !myWin);
      a = sc ? +sc[1] : null; b = sc ? +sc[2] : null;
    } else {
      // Nobody on the page is "you": show both teams as they are, without picking a side.
      const ids = [...new Set(m.enemies.map(x => x.team))];
      left = team('Team A', m.enemies.filter(x => x.team === ids[0]), null); right = team('Team B', m.enemies.filter(x => x.team !== ids[0]), null);
      a = m.scores[0] != null ? m.scores[0] : null; b = m.scores[1] != null ? m.scores[1] : null;
    }
    view.innerHTML = `<div class="fade" style="padding-top:28px"><section class="card match-head">
        <div class="label">${esc(pl)} · ${esc(ago(m.endedAt))}</div>
        <h1>${esc(m.map)}</h1>
        <div class="scoreboard"><div><div class="sc tnum ${myWin === true ? 'win' : myWin === false ? 'loss' : ''}">${a != null ? a : '–'}</div><div class="who">${m.allies.length ? 'Your team' : 'Team A'}</div></div><span class="muted" style="font:700 22px var(--head)">VS</span><div><div class="sc tnum ${myWin === false ? 'win' : myWin === true ? 'loss' : ''}">${b != null ? b : '–'}</div><div class="who">${m.allies.length ? 'Enemy team' : 'Team B'}</div></div></div>
      </section>
      <div class="roster" style="margin-top:16px">${left}${right}</div>
      <div style="margin-top:20px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px">${params.get('n') ? `<a class="btn-ghost sm" href="${playerHref(plat, params.get('n'), 'matches')}">${icon('left')}Back to ${esc(params.get('n'))}</a>` : '<span></span>'}${powered()}</div></div>`;
  }

  // ---------- Ban planner ----------
  async function bansPage(params) {
    document.title = 'Ban planner · Topfrag';
    const names = (params.get('e') || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 5);
    const plat = API.platKey(params.get('pl') || store.get('plat', 'pc')), queue = params.get('q') === 'flex' ? 'flex' : 'solo', first = params.get('first') === 'atk' ? 'atk' : 'def';
    view.innerHTML = `<div class="lb-head"><div><h1>Ban planner</h1><p class="dim" style="margin:6px 0 0;max-width:620px">Ranked bans one operator before every round, and the bans stay until the teams swap sides. Enter the enemy team to get a ban for round one, then what to ban after you win or lose each round.</p></div></div>
      <form class="card" id="bpForm" autocomplete="off">
        <div class="card-h"><h2>Enemy team</h2><span class="muted xs">Up to 5 names</span></div>
        <div class="bp-form">${[0, 1, 2, 3, 4].map(i => `<input name="e${i}" ${INPUT_ATTRS.replace('enterkeyhint="search"', 'enterkeyhint="go"').replace('type="search"', 'type="text"')} placeholder="Enemy ${i + 1}" aria-label="Enemy ${i + 1} name" value="${esc(names[i] || '')}">`).join('')}</div>
        <div class="bp-opts">
          <select class="sel" name="pl" aria-label="Platform"><option value="pc">PC</option><option value="psn">PlayStation</option><option value="xbl">Xbox</option></select>
          <div class="seg" role="group" aria-label="Queue"><button type="button" data-q="solo" class="${queue === 'solo' ? 'on' : ''}" aria-pressed="${queue === 'solo'}">Solo/Duo</button><button type="button" data-q="flex" class="${queue === 'flex' ? 'on' : ''}" aria-pressed="${queue === 'flex'}">Flex</button></div>
          <span class="label">You start on</span>
          <div class="seg" role="group" aria-label="Your first side"><button type="button" data-first="def" class="${first === 'def' ? 'on' : ''}" aria-pressed="${first === 'def'}">Defense</button><button type="button" data-first="atk" class="${first === 'atk' ? 'on' : ''}" aria-pressed="${first === 'atk'}">Attack</button></div>
          <button class="btn" type="submit" style="margin-left:auto">${icon('ban')}Make ban plan</button>
        </div>
      </form>
      ${sampleNotice()}
      <div id="bpOut" style="margin-top:16px"></div>`;
    const form = $('#bpForm'), F = n => form.querySelector(`[name="${n}"]`);
    F('pl').value = plat;
    let q = queue, f = first;
    $$('[data-q]', form).forEach(bt => bt.onclick = () => { q = bt.dataset.q; $$('[data-q]', form).forEach(x => { x.classList.toggle('on', x === bt); x.setAttribute('aria-pressed', x === bt); }); });
    $$('[data-first]', form).forEach(bt => bt.onclick = () => { f = bt.dataset.first; $$('[data-first]', form).forEach(x => { x.classList.toggle('on', x === bt); x.setAttribute('aria-pressed', x === bt); }); });
    form.onsubmit = ev => {
      ev.preventDefault();
      const list = [0, 1, 2, 3, 4].map(i => parseQuery(F('e' + i).value, F('pl').value)).filter(Boolean);
      if (!list.length) { toast('Type at least one enemy name'); F('e0').focus(); return; }
      store.set('plat', F('pl').value);
      const h = `#/bans?e=${list.map(encodeURIComponent).join(',')}&pl=${F('pl').value}&q=${q}&first=${f}`;
      if (location.hash === h) bansPage(new URLSearchParams(h.split('?')[1])); else location.hash = h;
    };
    if (!names.length) { $('#bpOut').innerHTML = `<section class="card"><div class="dim sm">Tip: open any player and use <b>Plan for the whole team</b> to start a plan with their name already filled in.</div></section>`; return; }
    const out = $('#bpOut');
    out.innerHTML = `<div class="bp-team" style="margin-bottom:16px">${names.map(n => `<span class="chip"><span class="avatar sm" aria-hidden="true">${esc(initials(n))}</span>${esc(n)} <span class="muted xs">looking up…</span></span>`).join('')}</div>${skel(320)}`;
    const looked = await Promise.all(names.map(async n => {
      try {
        const p = await API.player(plat, n);
        if (p.hidden) return { name: p.name || n, err: 'Private profile' };
        await API.queueData(p, queue);
        const s = TF.summarize(p, queue);
        return { name: p.name || n, plat, ops: s.ops || [], board: s.board, threat: s.threat, rank: played(s.board) ? s.board.rank : null, from: s.opsFrom };
      } catch (e) { return { name: n, err: e.code === 'not_found' || e.code === 'bad_name' ? 'Not found' : 'Couldn\'t look up' }; }
    }));
    if (!document.body.contains(out)) return;
    const ok = looked.filter(x => !x.err && x.ops.length);
    const chips = `<div class="bp-team" style="margin-bottom:16px">${looked.map(x => x.err ? `<span class="chip"><span class="avatar sm" aria-hidden="true">${esc(initials(x.name))}</span>${esc(x.name)} <span class="loss xs">${esc(x.err)}</span></span>` : `<a class="chip" href="${playerHref(x.plat, x.name)}">${emblem(x.rank, 26)}${esc(x.name)} <span class="muted xs">${esc(x.rank ? x.rank.name : 'Unranked')}</span></a>`).join('')}</div>`;
    if (!ok.length) { out.innerHTML = chips + '<section class="card"><div class="dim">None of these players has operator stats to plan from. Check the names and the platform.</div></section>'; return; }
    const plan = BANS.plan(ok, first);
    const pickBox = (n, label, cls, tg) => n ? `<div class="ban-pick">${label ? `<span class="when ${cls}">${label}</span>` : ''}${opBadge({ name: n.op, side: n.side })}<b>${esc(n.op)} <span class="tag ${n.strong ? '' : 'amber'}">${esc(tg || n.tag)}</span></b><p>${esc(n.stat)}</p></div>` : `<div class="ban-pick"><span class="when ${cls}">${label}</span><p style="margin:0">No ban the stats back here. Ban what hurt you last round.</p></div>`;
    const same = (a, b) => a && b && a.op === b.op;
    const pair = (w, l, lw, ll) => same(w, l) ? pickBox(w, 'Either way', 'both', w.strong ? 'Next ban' : null) : pickBox(w, lw, 'win') + pickBox(l, ll, 'loss');
    // Round 3: show each different ban once, with every path that leads to it.
    const r3boxes = r3 => {
      const paths = [['ww', 'Won both', 'win'], ['wl', 'Won, then lost', 'loss'], ['lw', 'Lost, then won', 'win'], ['ll', 'Lost both', 'loss']];
      const groups = [];
      for (const [k, lab, cls] of paths) { const n = r3[k]; const g = n && groups.find(x => x.n && x.n.op === n.op); if (g) { g.labs.push(lab); g.cls = g.cls === cls ? cls : 'both'; } else groups.push({ n, labs: [lab], cls }); }
      return groups.map(g => pickBox(g.n, g.labs.length === 4 ? 'Any result' : g.labs.join(' · '), g.cls, g.labs.length > 1 && g.n && g.n.strong ? 'Next ban' : null)).join('');
    };
    const halfCard = (h, i) => {
      const youDef = h.you === 'def';
      const head = `<div class="card-h"><h2 class="half-h"><span class="dot" style="background:var(--${youDef ? 'def' : 'atk'})"></span>${i ? 'After the swap' : 'First half'} · You ${youDef ? 'defend' : 'attack'}</h2><span class="muted xs">Ban ${youDef ? 'an attacker' : 'a defender'} each round</span></div>`;
      if (h.empty) return `<section class="card">${head}<div class="muted sm">Not enough ${youDef ? 'attack' : 'defense'} rounds from these players to plan from.</div></section>`;
      return `<section class="card">${head}
        <div class="round"><div class="rn">Round ${i ? 4 : 1}<small>Opening ban</small></div><div class="branches">${pickBox(h.r1, '', 'first')}</div></div>
        <div class="round"><div class="rn">Round ${i ? 5 : 2}<small>${esc(h.r1.op)} stays banned</small></div><div class="branches">${pair(h.r2.win, h.r2.loss, 'If you won', 'If you lost')}</div></div>
        <div class="round"><div class="rn">Round ${i ? 6 : 3}<small>Both bans stay</small></div><div class="branches">${r3boxes(h.r3)}</div></div>
      </section>`;
    };
    out.innerHTML = chips + `<div class="grid">${plan.map(halfCard).join('')}</div>
      <p class="muted xs" style="margin-top:14px">After a win the plan takes away what they will likely switch to; after a loss it takes away their most dangerous pick still open. Best left means nothing they do better on than usual is still open. If one operator clearly won them the last round, ban that instead. Bans reset when the teams swap sides. In overtime, ban the operator that did the most damage to you in regulation. Built from each player's ${qShort(queue)} operator stats this season, the same on every map.</p>`;
  }

  // ---------- Router ----------
  // A saved copy shown because stats.cc is busy or down: say how old it is, never pass it off as current.
  window.addEventListener('tf:stale', ev => {
    const age = (ev.detail && ev.detail.age) || 0;
    const when = age < 90 ? 'a minute' : age < 5400 ? Math.round(age / 60) + ' minutes' : Math.round(age / 3600) + ' hours';
    let n = $('#staleNote');
    if (!n) { const w = document.createElement('div'); w.className = 'wrap'; w.id = 'staleWrap'; w.innerHTML = '<div class="notice" id="staleNote" role="status"></div>'; view.before(w); n = $('#staleNote'); n._age = 0; }
    if (age < n._age) return;
    n._age = age; n.innerHTML = '<b>Saved copy.</b> stats.cc is busy right now, so some numbers here are from about ' + when + ' ago.';
  });
  function setNav(which) {
    $$('#nav a').forEach(a => { const on = a.dataset.nav === which; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const ts = $('#topSearch'); ts.hidden = which === 'home'; wireSearch(ts);
  }
  let first = true;
  async function route() {
    $$('.pop').forEach(x => x.remove()); [$('.skip'), view, $('.top'), $('.foot')].forEach(el => el && (el.inert = false));
    const sw = $('#staleWrap'); if (sw) sw.remove();
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    const params = new URLSearchParams(qs || '');
    window.scrollTo(0, 0);
    // Move keyboard and screen-reader focus to the new page (not on the first load).
    if (!first) view.focus({ preventScroll: true });
    first = false;
    if (!parts.length) { setNav('home'); return home(); }
    if (parts[0] === 'p' && parts[2]) { setNav('player'); return playerPage(parts[1], parts[2], parts[3]); }
    if (parts[0] === 'm' && parts[1]) { setNav('match'); return matchPage(parts[1], params); }
    if (parts[0] === 'leaderboard') { setNav('leaderboard'); return leaderboard(parts[1], parts[2], +parts[3]); }
    if (parts[0] === 'bans') { setNav('bans'); return bansPage(params); }
    if (parts[0] === 'app') { setNav('app'); return appPage(); }
    if (parts[0] === 'ranks') { setNav('ranks'); return ranksPage(); }
    // A bare name after the # (topfrag.../#Vexa.GG) opens that player.
    if (parts.length === 1 && TF.NAME_RE.test(parts[0])) { location.replace(playerHref('pc', parts[0])); return; }
    setNav(''); document.title = 'Page not found · Topfrag';
    view.innerHTML = '<div class="empty"><h1 class="big">Page not found</h1><p>That page doesn\'t exist.</p><a class="btn" href="#/">Search a player</a></div>';
  }
  $('.skip').onclick = ev => { ev.preventDefault(); view.focus(); };
  $('#btnApp').href = '#/app';
  const fr = $('#footRepo'); if (fr && C.REPO_URL) fr.href = C.REPO_URL;
  window.addEventListener('hashchange', route);
  route();
})();
