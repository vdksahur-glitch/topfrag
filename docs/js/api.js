/* Topfrag website data layer. Live data comes from the Topfrag key server, which forwards to the stats.cc API
   and keeps the key private. With no server set, made-up sample players are used so every page still works. */
(function () {
  'use strict';
  const C = window.TOPFRAG_SITE || {};
  const TF = window.TF, Sample = window.TFSample;
  const MIN = 60e3;

  class Problem extends Error { constructor(code, msg) { super(msg); this.code = code; } }

  const live = () => !!(C.API_BASE && /^https:\/\//.test(C.API_BASE));
  const prefix = () => (C.API_PREFIX == null ? '/siege/v2' : C.API_PREFIX);
  // Takes the server address as written in config.js, with or without a trailing slash or the /siege/v2 part.
  const root = () => { let b = String(C.API_BASE).trim().replace(/\/+$/, ''); const pre = prefix().replace(/\/+$/, ''); if (pre && b.endsWith(pre)) b = b.slice(0, -pre.length); return b + pre; };

  // ---------- small session cache ----------
  const mem = new Map();
  function cacheGet(k) {
    const hit = mem.get(k);
    if (hit && hit.until > Date.now()) return hit.v;
    try {
      const s = sessionStorage.getItem('tf:' + k);
      if (s) { const o = JSON.parse(s); if (o.until > Date.now()) { mem.set(k, o); return o.v; } }
    } catch (e) { /* storage off */ }
    return undefined;
  }
  function cacheSet(k, v, ttl, staleAt) {
    const o = { v, until: Date.now() + ttl };
    if (staleAt) o.staleAt = staleAt;
    mem.set(k, o);
    try { sessionStorage.setItem('tf:' + k, JSON.stringify(o)); } catch (e) { /* full or off */ }
  }
  function cacheDrop(prefix) {
    for (const k of [...mem.keys()]) if (k.startsWith(prefix)) mem.delete(k);
    try { for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (k && k.startsWith('tf:' + prefix)) sessionStorage.removeItem(k); } } catch (e) { /* off */ }
  }

  function staleNote(age) { try { window.dispatchEvent(new CustomEvent('tf:stale', { detail: { age } })); } catch (e) { /* old browser */ } }
  const inflight = new Map();
  async function get(path, ttl, opts) {
    const key = path;
    if (ttl && !(opts && opts.fresh)) { const c = cacheGet(key); if (c !== undefined) { const h = mem.get(key); if (h && h.staleAt) staleNote((Date.now() - h.staleAt) / 1000); return c; } }
    if (inflight.has(key)) return inflight.get(key);
    const job = (async () => {
      let r;
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
      try { r = await fetch(root() + path, { method: (opts && opts.method) || 'GET', headers: { accept: 'application/json' }, signal: ctl.signal }); }
      catch (e) { throw new Problem('offline', 'Couldn\'t reach the Topfrag stats server. Check your connection and try again.'); }
      finally { clearTimeout(t); }
      if (!r.ok) {
        let kind = ''; try { kind = String((await r.json()).kind || ''); } catch (e) { /* no body */ }
        const wait = +r.headers.get('retry-after') || 0;
        if (r.status === 404 && kind !== 'not_allowed') throw new Problem('not_found', 'No player found with that name.');
        if (r.status === 429 && kind === 'client_quota') throw new Problem('busy', 'You\'ve used today\'s lookups. Players you already opened still load; new ones work again tomorrow.');
        if (r.status === 429) throw new Problem('busy', 'Lots of lookups right now. Try again in ' + (wait > 0 && wait < 120 ? wait + ' seconds.' : 'a minute.'));
        if (r.status === 403 && kind === 'origin_not_allowed') throw new Problem('server', 'This website isn\'t on the stats server\'s allowed list yet.');
        if (r.status === 403) throw new Problem('test_stage', 'Topfrag can\'t show this player yet. Live stats open up for everyone soon.');
        if (r.status === 503) throw new Problem('server', 'The stats server isn\'t set up yet. Try again later.');
        if (r.status === 502) throw new Problem('offline', 'stats.cc can\'t be reached right now. Try again shortly.');
        throw new Problem('server', 'The stats service had a problem (' + r.status + '). Try again shortly.');
      }
      let staleAt = 0;
      if (r.headers.get('x-topfrag-cache') === 'stale') {
        const age = +r.headers.get('x-topfrag-age') || 0;
        staleAt = Date.now() - age * 1000; staleNote(age);
      }
      let body; try { body = await r.json(); } catch (e) { throw new Problem('server', 'The stats service sent an answer Topfrag couldn\'t read.'); }
      // A saved copy is only kept for a minute here, so the next visit asks for fresh numbers again.
      if (ttl) cacheSet(key, body, staleAt ? Math.min(ttl, 60000) : ttl, staleAt);
      return body;
    })();
    inflight.set(key, job);
    try { return await job; } finally { inflight.delete(key); }
  }
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const enc = encodeURIComponent;

  // ---------- platform ----------
  const PLATS = { pc: 'PC', psn: 'PlayStation', xbl: 'Xbox' };
  // Ubisoft names follow Ubisoft's rules; PSN IDs and Xbox gamertags are looser (gamertags can have spaces).
  const CONSOLE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._\- ]{1,31}$/;
  function validName(name, plat) { return plat === 'pc' ? TF.NAME_RE.test(name) : CONSOLE_NAME_RE.test(name) && !/ {2}/.test(name); }
  function platKey(p) { p = String(p || '').toLowerCase(); if (/^(pc|uplay|ubi)/.test(p)) return 'pc'; if (/ps|play/.test(p)) return 'psn'; if (/xb|xbox/.test(p)) return 'xbl'; return 'pc'; }
  async function platSlug(p) {
    p = platKey(p); if (p === 'pc') return 'pc';
    const cfg = await config();
    const want = p === 'psn' ? /play/i : /xbox/i;
    const hit = cfg && cfg.platforms && Object.values(cfg.platforms).find(x => want.test(x.display || '') || want.test(x.slug || ''));
    return hit ? hit.slug : p;
  }

  async function config() {
    if (!live()) return null;
    try { const c = await get('/config', 24 * 60 * MIN); learnRankIcons(c); return c; } catch (e) { return null; }
  }
  // The in-game rank pictures, by rank name ("Champion II"), when the stats.cc data feed includes a picture
  // address for each rank. Without one the site draws its own emblem.
  const rankPics = new Map();
  const okPicHost = u => { try { const h = new URL(u).hostname; return /(^|\.)stats\.cc$/.test(h) || /(^|\.)ubisoft\.com$/.test(h) || /(^|\.)ubi\.com$/.test(h) || /^ubisoft-[a-z0-9-]+\.akamaized\.net$/.test(h); } catch (e) { return false; } };
  function learnRankIcons(cfg) {
    if (!cfg || !cfg.ranks || rankPics.size) return;
    const pickUrl = r => {
      for (const k of ['image', 'image_url', 'icon', 'icon_url', 'img', 'image_small']) {
        const v = r && r[k];
        const u = typeof v === 'string' ? v : v && typeof v === 'object' ? (v.url || v.src || v.small || v.default) : null;
        if (typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) && okPicHost(u)) return u;
      }
      return null;
    };
    for (const r of Object.values(cfg.ranks)) {
      const u = pickUrl(r);
      if (u && r && typeof r.display === 'string') rankPics.set(r.display.trim().toLowerCase(), u);
    }
  }
  function rankIcon(rank) {
    if (!rank || !rankPics.size) return null;
    return rankPics.get(String(rank.name || '').toLowerCase()) || (rank.tier === 'Champion' && !rank.div ? rankPics.get('champion') : null) || null;
  }

  // ---------- seasons (stats.cc season records) ----------
  // Champion has divisions (V to I) only since Operation System Override, Y11S2 (season 42). Before that it was one rank.
  const CHAMP_DIVS_FROM = 42;
  function oldChamp(b, n) {
    if (!b || !(n > 0) || n >= CHAMP_DIVS_FROM) return b;
    for (const r of [b.rank, b.peak]) if (r && r.tier === 'Champion') { r.name = 'Champion'; r.short = 'CHAMP'; r.div = ''; }
    return b;
  }
  function seasonsFrom(prof, cfg) {
    if (!prof) return [];
    const keys = new Set([...Object.keys(prof.ranked_season_records || {}), ...Object.keys(prof.ranked_solo_season_records || {})]);
    const sums = (season, solo) => {
      const modes = (prof.season_mode_records || {})[season] || {};
      const t = { kills: 0, deaths: 0, wins: 0, losses: 0, abandons: 0, matches: 0 }; let any = false;
      for (const k of Object.keys(modes)) {
        if (!/rank/i.test(k) || (solo ? !/solo/i.test(k) : /solo/i.test(k))) continue;
        any = true; for (const f of Object.keys(t)) t[f] += +((modes[k] || {})[f]) || 0;
      }
      return any ? t : null;
    };
    const row = (rec, s) => rec || s ? TF.makeBoard(Object.assign({ rp: rec && rec.rank_points, maxRp: rec && rec.max_rank_points,
      rankName: rec && TF.statsccRankName(cfg, rec.rank), peakName: rec && TF.statsccRankName(cfg, rec.max_rank) }, s || {})) : null;
    return [...keys].sort((a, b) => TF.seasonOrder(b, cfg) - TF.seasonOrder(a, cfg)).map(k => {
      const e = cfg && cfg.seasons && cfg.seasons[k];
      const n = TF.seasonOrder(k, cfg);
      return { key: k, n, code: n > 0 ? TF.seasonYearFromId(n) : String(k).toUpperCase(), name: e && e.display ? e.display : '',
        flex: oldChamp(row((prof.ranked_season_records || {})[k], sums(k, false)), n), solo: oldChamp(row((prof.ranked_solo_season_records || {})[k], sums(k, true)), n) };
    });
  }

  // ---------- sample mode ----------
  const SAMPLE_SEASONS = ['Collision Point', 'Prep Phase', 'Daybreak', 'High Stakes', 'Operation Rauora', 'Twin Shells', 'Silent Hunt', 'Silent Fury'];
  function sampleRng(s) { return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function sampleSeasons(p) {
    const r = sampleRng(Sample.seed(p.name + '#seasons'));
    const cur = p.modes;
    const out = [];
    for (let i = 0; i < 8; i++) {
      const n = 44 - i;
      const mk = (b, skip) => {
        if (i === 0) return b;
        if (skip || r() < 0.18) return null;
        const base = b && b.played ? b.rp : 2600;
        const rp = Math.max(1100, Math.round(base - i * (60 + r() * 120) + (r() - 0.5) * 500));
        const m = Math.round(20 + r() * 120), w = Math.round(m * (0.42 + r() * 0.2)), d = Math.round(m * (3.8 + r())), k = Math.round(d * (0.8 + r() * 0.5));
        return TF.makeBoard({ rp, maxRp: rp + Math.round(r() * 250), kills: k, deaths: d, wins: w, losses: m - w, matches: m });
      };
      out.push({ key: 'y' + (Math.floor((n - 1) / 4) + 1) + 's' + (((n - 1) % 4) + 1), n, code: TF.seasonYearFromId(n), name: SAMPLE_SEASONS[i] || '', flex: oldChamp(mk(cur.flex, false), n), solo: oldChamp(mk(cur.solo, i > 5), n) });
    }
    return out;
  }
  function sampleMatch(id, name) {
    const r = sampleRng(Sample.seed('match' + id));
    const h = Sample.history(name || 'Vexa.GG', 12).find(m => m.id === id) || Sample.history(name || 'Vexa.GG', 1)[0];
    const lob = Sample.LOBBY;
    const lead = name || lob.allies[0];
    const mine = [lead].concat(lob.allies.filter(n => n !== lead).slice(0, 4));
    const ppl = (list, team, won) => list.map((n, i) => {
      const k = Math.round(h.rounds * (0.3 + r() * 0.9)), d = Math.round(h.rounds * (0.3 + r() * 0.5));
      return { id: null, name: n, hidden: false, streamer: false, platform: 'pc', team, me: n === name && team === 0, kills: i === 0 && team === 0 && name ? h.kills : k, deaths: i === 0 && team === 0 && name ? h.deaths : d };
    });
    const allies = ppl(mine, 0), enemies = ppl(lob.enemies.filter(n => !mine.includes(n)).slice(0, 4), 1).concat([{ id: null, name: 'Player_2X8K', hidden: true, streamer: true, platform: null, team: 1, me: false, kills: Math.round(h.rounds * 0.6), deaths: Math.round(h.rounds * 0.7) }]);
    return { id: h.id, map: h.map, playlist: h.playlist, endedAt: h.endedAt, scores: [h.roundWins, h.roundLosses], allies, enemies, outcome: h.outcome };
  }

  // ---------- public calls ----------
  // A whole player for the player page. queue data (operators and maps) loads on demand with queueData().
  async function player(platform, name, opts) {
    name = String(name || '').trim();
    const plat = platKey(platform);
    if (!validName(name, plat)) throw new Problem('bad_name', plat === 'pc'
      ? 'That isn\'t a valid Ubisoft name. Names are 3 to 15 letters, numbers, dots, dashes or underscores, starting with a letter.'
      : 'That isn\'t a valid ' + PLATS[plat] + ' name. Check the spelling and try again.');
    if (!live()) {
      await wait(250 + Math.random() * 250);
      const p = Sample.player(name, plat === 'pc' ? 'uplay' : plat);
      p.platform = plat; p.profileId = 'sample-' + Sample.seed(name); p.sample = true; p.seasons = sampleSeasons(p);
      return p;
    }
    const slug = await platSlug(plat);
    const path = `/profiles/${enc(slug)}/${enc(name)}?increment_views=false`;
    let prof;
    try { prof = await get(path, 15 * MIN, opts); }
    catch (e) {
      // stats.cc looks up names it hasn't seen yet in the background, so one retry a moment later can find them.
      if (e.code !== 'not_found') throw e;
      await wait(2500); prof = await get(path, 15 * MIN, { fresh: true });
    }
    const cfg = await config();
    const p = TF.fromStatsCC(prof || { username: name, hidden: true }, {}, {}, cfg);
    if (!p.name) p.name = name;
    p.platform = plat; p.raw = prof; p.cfg = cfg;
    p.seasons = p.hidden ? [] : seasonsFrom(prof, cfg);
    return p;
  }

  // Operators and maps for one queue ('solo' or 'flex'), filled into the player object.
  async function queueData(p, queue) {
    queue = queue === 'flex' ? 'flex' : 'solo';
    if (p.hidden || p.loaded && p.loaded[queue]) return p;
    p.loaded = p.loaded || {};
    if (p.sample) { p.loaded[queue] = true; return p; }
    const season = TF.latestSeason(p.raw, p.cfg);
    const q = 'playlist=' + (queue === 'solo' ? 'ranked-solo' : 'ranked') + (season ? '&season=' + enc(season) : '');
    const base = '/profiles/' + enc(p.profileId);
    const [ops, maps] = await Promise.all([get(`${base}/operators?${q}`, 30 * MIN).catch(() => null), get(`${base}/maps?${q}`, 30 * MIN).catch(() => null)]);
    p.ops = p.ops || {}; p.maps = p.maps || {};
    if (ops) p.ops[queue] = TF.statsccOps(ops, p.cfg);
    if (maps) p.maps[queue] = TF.statsccMaps(maps, p.cfg);
    p.loaded[queue] = true;
    return p;
  }

  async function history(p, limit) {
    if (p.hidden) return [];
    if (p.sample) { await wait(150); return Sample.history(p.name, limit || 20); }
    const list = await get(`/profiles/${enc(p.profileId)}/matches?limit=${limit || 20}`, 2 * MIN);
    return TF.fromStatsCCMatches(list, p.cfg);
  }

  async function match(id, meId, meName) {
    if (!live() || /^sample-/.test(id)) { await wait(200); return sampleMatch(id, meName); }
    const [d, cfg] = await Promise.all([get(`/matches/${enc(id)}`, 60 * MIN), config()]);
    const m = TF.matchRoster(d, meId, cfg);
    if (!m) throw new Problem('not_found', 'That match couldn\'t be found.');
    return m;
  }

  async function encounters(p, queue) {
    if (p.hidden) return [];
    if (p.sample) { await wait(150); return Sample.encounters(); }
    const pl = queue === 'flex' ? 'ranked' : 'ranked-solo';
    const list = await get(`/profiles/${enc(p.profileId)}/encounters?type=enemy&limit=100&playlist=${pl}`, 30 * MIN);
    return (Array.isArray(list) ? list : []).filter(e => e && e.profile && !e.profile.hidden && e.profile.username).map(e => ({
      name: e.profile.username, id: e.profile.id, platform: e.profile.platform || null, count: e.count | 0,
      rpDelta: typeof e.rank_points_delta === 'number' ? e.rank_points_delta : null, rpMatches: e.rank_points_matches | 0, last: e.last_played_at || null
    }));
  }

  async function leaderboard(queue, platform, page) {
    queue = queue === 'flex' ? 'flex' : 'solo';
    const plat = ['pc', 'console', 'all'].includes(platform) ? platform : 'pc';
    page = Math.max(1, Math.min(50, page | 0 || 1));
    if (!live()) { await wait(250); return Object.assign(Sample.leaderboard(queue, plat, page), { sample: true }); }
    const [body] = await Promise.all([get(`/leaderboards/playlists/${queue === 'solo' ? 'ranked-solo' : 'ranked'}?platform=${plat}&stat=rp&page=${page}&per_page=100`, 10 * MIN), config()]);
    const out = TF.fromStatsCCBoard(body, queue);
    // Profile ids, so each row can open its player page and stats.cc page.
    const entries = body && Array.isArray(body.entries) ? body.entries : [];
    out.rows.forEach((row, i) => { const p = (entries[i] || {}).profile || {}; row.id = p.id || null; row.level = typeof p.level === 'number' ? p.level : null; row.avatar = typeof p.avatar_url === 'string' && /^https:\/\//.test(p.avatar_url) ? p.avatar_url : null; });
    out.rows.forEach(row => remember(row, queue, plat));
    return out;
  }

  // Leaderboard rows seen this visit, so a player page can still show their board numbers
  // while the stats server can't open their full profile yet.
  const seen = new Map();
  // Key: pc, psn or xbl when the board says which, else console (a console board row with no platform).
  const seenKey = (plat, name) => plat + '/' + String(name || '').toLowerCase();
  function remember(row, queue, plat) {
    if (!row || row.hidden || !row.name) return;
    const k = seenKey(row.platform ? platKey(row.platform) : plat === 'pc' ? 'pc' : 'console', row.name);
    const was = seen.get(k) || {};
    was[queue] = Object.assign({}, row, { at: Date.now() }); seen.set(k, was);
    try { sessionStorage.setItem('tf:seen:' + k, JSON.stringify(was)); } catch (e) { /* storage off */ }
  }
  // Only plain numbers and names come back from storage; the rank is worked out again from RP.
  function cleanSeen(v) {
    if (!v || typeof v !== 'object') return null;
    const out = {};
    for (const q of ['solo', 'flex']) {
      const x = v[q];
      if (!x || typeof x !== 'object' || typeof x.name !== 'string' || !/^[A-Za-z0-9._-]{2,20}$/.test(x.name)) continue;
      const n = k => (typeof x[k] === 'number' && isFinite(x[k]) ? x[k] : null);
      const rp = n('rp');
      out[q] = { name: x.name, pos: n('pos'), rp, rank: rp == null ? null : TF.rankFromRP(rp, 10), kd: n('kd'), wr: n('wr'), matches: n('matches'), level: n('level'), at: n('at'),
        platform: typeof x.platform === 'string' && /^[a-z0-9_]{1,12}$/i.test(x.platform) ? x.platform : null, id: typeof x.id === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(x.id) ? x.id : null };
    }
    return out.solo || out.flex ? out : null;
  }
  function seenRow(plat, name) {
    const p = platKey(plat);
    for (const k of [seenKey(p, name), p === 'pc' ? null : seenKey('console', name)]) {
      if (!k) continue;
      if (seen.has(k)) return cleanSeen(seen.get(k));
      try { const v = cleanSeen(JSON.parse(sessionStorage.getItem('tf:seen:' + k) || 'null')); if (v) { seen.set(k, v); return v; } } catch (e) { /* none */ }
    }
    return null;
  }

  // Name suggestions while typing. Only live, and only from 3 letters, so it costs few lookups.
  async function search(name, platform) {
    name = String(name || '').trim();
    if (name.length < 3 || !/^[A-Za-z][A-Za-z0-9._-]*$/.test(name)) return [];
    if (!live()) {
      const pool = Sample.LOBBY.enemies.concat(Sample.LOBBY.allies);
      return pool.filter(n => n.toLowerCase().startsWith(name.toLowerCase())).map(n => ({ name: n, platform: 'pc' }));
    }
    const slug = await platSlug(platform);
    const list = await get(`/profiles/search?platform=${enc(slug)}&username=${enc(name)}&limit=8`, 15 * MIN).catch(() => []);
    return (Array.isArray(list) ? list : []).filter(x => x && x.profile && !x.profile.hidden && x.profile.username).map(x => ({ name: x.profile.username, id: x.profile.id, platform: platKey(x.profile.platform), alias: x.type === 'alias' }));
  }

  // Asks stats.cc (through the key server) to update a player's stats now.
  async function refresh(p) {
    if (p.sample) { await wait(600); return true; }
    await get(`/profiles/${enc(p.profileId)}/update`, 0, { method: 'POST' });
    cacheDrop('/profiles/');
    return true;
  }

  // Possible-cheater check, with the same rules as the Topfrag app (SUS in core.js). Only ever "possible", never proof.
  // It spends a match-history lookup only when the season numbers are already close to a line.
  async function topBaseline(queue) {
    try { const lb = await leaderboard(queue, 'pc', 1); return TF.topBaseline(lb.rows); } catch (e) { return TF.topBaseline([]); }
  }
  // Comparison data from players stats.cc lists as banned for cheating (same file as the app's). Loaded once.
  let modelJob = null;
  function cheaterModel() {
    if (!modelJob) modelJob = fetch('data/cheater-model.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => m && m.features ? m : null).catch(() => null);
    return modelJob;
  }
  // Possible cheater check, the same rules as the app. Reads the player's recent matches too (one lookup,
  // already used by the overview page), so single high-kill headshot games count.
  async function cheatCheck(p, queue, hist) {
    queue = queue === 'flex' ? 'flex' : 'solo';
    if (!p || p.hidden || p.cheater) return null;
    await queueData(p, queue);
    const [base, model] = await Promise.all([topBaseline(queue), cheaterModel()]);
    const h = hist || await history(p, 20).catch(() => []);
    return TF.suspicionOf(p, queue, h || [], base, model);
  }

  function statsccLink(p) {
    if (p && p.profileId && !/^sample-/.test(p.profileId) && C.STATSCC_PROFILE_URL) return C.STATSCC_PROFILE_URL.replace('{name}', enc(p.name)).replace('{id}', enc(p.profileId));
    return C.STATSCC_HOME || 'https://stats.cc';
  }

  window.TFApi = { CHAMP_DIVS_FROM, rankIcon, seenRow, config, live, player, cheatCheck, queueData, history, match, encounters, leaderboard, search, refresh, statsccLink, platKey, validName, PLATS, Problem };
})();
