/* Topfrag stats core: turns stats.cc answers into ranks, boards and summaries. Shared with the Topfrag app.
   Pure functions only, no network and no DOM, so it runs in the app and in the tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TF = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const num = x => (typeof x === 'number' && isFinite(x) ? x : (typeof x === 'string' && x.trim() !== '' && isFinite(+x) ? +x : null));
  const n0 = x => num(x) || 0;
  const round = (x, d = 2) => (x == null || !isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);

  // ---------- Ranks (Ranked 3.0: 100 RP per division, Copper V starts at 1000, Champion at 4500) ----------
  const TIERS = [
    { name: 'Copper', min: 1000, color: '#B4583A' },
    { name: 'Bronze', min: 1500, color: '#B88A4A' },
    { name: 'Silver', min: 2000, color: '#AEB7C4' },
    { name: 'Gold', min: 2500, color: '#E9B949' },
    { name: 'Platinum', min: 3000, color: '#3FC6C2' },
    { name: 'Emerald', min: 3500, color: '#2FD47F' },
    { name: 'Diamond', min: 4000, color: '#A98BFF' },
    { name: 'Champion', min: 4500, color: '#FF4D7E' }
  ];
  const ROMAN = ['V', 'IV', 'III', 'II', 'I'];
  function rankFromRP(rp, matches) {
    rp = num(rp);
    if (rp == null || rp <= 0 || matches === 0) return { name: 'Unranked', short: 'UNR', tier: 'Unranked', div: '', color: '#6B7280', rp: rp || 0 };
    let t = TIERS[0];
    for (const x of TIERS) if (rp >= x.min) t = x;
    if (t.name === 'Champion') return { name: 'Champion', short: 'CHAMP', tier: 'Champion', div: '', color: t.color, rp };
    const div = ROMAN[clamp(Math.floor((Math.max(rp, t.min) - t.min) / 100), 0, 4)];
    return { name: t.name + ' ' + div, short: t.name.slice(0, 4).toUpperCase() + ' ' + div, tier: t.name, div, color: t.color, rp };
  }

  // Season numbers count up from 1 (Y1S1). Season 44 is Y11S4.
  function seasonYearFromId(id) {
    id = num(id);
    if (!id || id < 1) return null;
    return 'Y' + (Math.floor((id - 1) / 4) + 1) + 'S' + (((id - 1) % 4) + 1);
  }

  // ---------- Operators ----------
  // Used only when the API leaves an operator's side blank, and for sample data.
  const ATTACKERS = ['Sledge', 'Thatcher', 'Ash', 'Thermite', 'Twitch', 'Montagne', 'Glaz', 'Fuze', 'Blitz', 'IQ', 'Buck', 'Blackbeard', 'Capitão', 'Hibana', 'Jackal', 'Ying', 'Zofia', 'Dokkaebi', 'Lion', 'Finka', 'Maverick', 'Nomad', 'Gridlock', 'Nøkk', 'Amaru', 'Kali', 'Iana', 'Ace', 'Zero', 'Flores', 'Osa', 'Sens', 'Grim', 'Brava', 'Ram', 'Deimos', 'Striker', 'Rauora'];
  const DEFENDERS = ['Smoke', 'Mute', 'Castle', 'Pulse', 'Doc', 'Rook', 'Kapkan', 'Tachanka', 'Jäger', 'Bandit', 'Frost', 'Valkyrie', 'Caveira', 'Echo', 'Mira', 'Lesion', 'Ela', 'Vigil', 'Maestro', 'Alibi', 'Clash', 'Kaid', 'Mozzie', 'Warden', 'Goyo', 'Wamai', 'Oryx', 'Melusi', 'Aruni', 'Thunderbird', 'Thorn', 'Azami', 'Solis', 'Fenrir', 'Tubarão', 'Sentry', 'Skopós'];
  const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ø/gi, 'o').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const SIDE_OF = {};
  ATTACKERS.forEach(o => { SIDE_OF[fold(o)] = 'atk'; });
  DEFENDERS.forEach(o => { SIDE_OF[fold(o)] = 'def'; });
  SIDE_OF.jager = 'def'; SIDE_OF.nokk = 'atk'; SIDE_OF.capitao = 'atk'; SIDE_OF.tubarao = 'def'; SIDE_OF.skopos = 'def';
  function sideOf(op, given) {
    const g = String(given || '').trim().toLowerCase();
    if (/^a(tk|tt|ttack)/.test(g)) return 'atk';
    if (/^d(ef|efend)/.test(g)) return 'def';
    return SIDE_OF[fold(op)] || null;
  }

  // ---------- Maps ----------
  // The ranked pool at the start of Y11S4 (December 2026). Settings can change it when Ubisoft rotates maps.
  const DEFAULT_POOL = ['Bank', 'Border', 'Calypso Casino', 'Chalet', 'Clubhouse', 'Coastline', 'Consulate', 'Fortress', 'Kafe Dostoyevsky', 'Kanal', 'Lair', 'Nighthaven Labs', 'Oregon', 'Outback', 'Villa'];
  const ALL_MAPS = DEFAULT_POOL.concat(['Skyscraper', 'Theme Park', 'Emerald Plains', 'Stadium', 'Favela', 'Hereford Base', 'House', 'Plane', 'Tower', 'Yacht', 'Close Quarter', 'Lab']);
  const MAP_ALIAS = { kafedostoyevsky: 'kafe', nighthavenlabs: 'nighthaven', calypsocasino: 'calypso', presidentialplane: 'plane', herefordbase: 'hereford', stadiumbravo: 'stadium', stadiumalpha: 'stadium', clubhouse: 'clubhouse', club: 'clubhouse' };
  function mapKey(m) { const f = fold(m); return MAP_ALIAS[f] || f; }
  function sameMap(a, b) { return mapKey(a) === mapKey(b); }

  // ---------- Normalized player ----------
  // Every data source is turned into the same shape:
  // { name, platform, level, avatar, banned, cheater, hidden, source, seasonYear,
  //   modes: { solo: Board|null, flex: Board|null }, ops: { solo, flex }, maps: { solo, flex } }
  function makeBoard(o) {
    const kills = n0(o.kills), deaths = n0(o.deaths), wins = n0(o.wins), losses = n0(o.losses), abandons = n0(o.abandons);
    const matches = num(o.matches) != null ? Math.max(n0(o.matches), wins + losses + abandons) : wins + losses + abandons;
    const rp = n0(o.rp), maxRp = Math.max(n0(o.maxRp), rp);
    const rank = rankFromRP(rp, matches), peak = rankFromRP(maxRp, matches);
    if (o.rankName && matches) rank.name = o.rankName;
    if (o.peakName && matches) peak.name = o.peakName;
    return {
      rp, maxRp, kills, deaths, wins, losses, abandons, matches,
      kd: deaths ? kills / deaths : (kills ? kills : null),
      kpm: matches ? kills / matches : null,
      wr: wins + losses ? wins / (wins + losses) : null,
      rank, peak, played: matches > 0, position: num(o.position)
    };
  }
  function makeOp(o) {
    const name = String(o.name || '').trim();
    const rounds = n0(o.rounds), kills = n0(o.kills), deaths = n0(o.deaths), wins = n0(o.wins), losses = n0(o.losses);
    let winPct = num(o.winPct);
    if (winPct == null && wins + losses) winPct = 100 * wins / (wins + losses);
    return {
      name, side: sideOf(name, o.side), rounds, kills, deaths, wins, losses,
      kd: deaths ? kills / deaths : (kills || null), winPct,
      hsPct: num(o.hsPct) != null ? num(o.hsPct) : (kills && num(o.headshots) != null ? 100 * n0(o.headshots) / kills : null),
      kpr: rounds ? kills / rounds : null,
      openingKills: n0(o.openingKills), openingDeaths: n0(o.openingDeaths)
    };
  }
  function makeMap(o) {
    const wins = n0(o.wins), losses = n0(o.losses), kills = n0(o.kills), deaths = n0(o.deaths);
    return { map: String(o.map || ''), wins, losses, matches: Math.max(n0(o.matches), wins + losses), kills, deaths, kd: deaths ? kills / deaths : (kills || null), wr: wins + losses ? wins / (wins + losses) : null };
  }

  // --- Arenyze (public-api.arenyze.com) ---
  function arenyzeBoard(fp) {
    if (!fp) return null;
    const p = fp.profile || {}, s = fp.season_statistics || {}, mo = s.match_outcomes || {};
    const hasS = num(s.kills) != null || num(mo.wins) != null;
    return makeBoard({
      rp: p.rank_points, maxRp: p.max_rank_points,
      kills: hasS ? s.kills : p.kills, deaths: hasS ? s.deaths : p.deaths,
      wins: hasS ? mo.wins : p.wins, losses: hasS ? mo.losses : p.losses, abandons: hasS ? mo.abandons : p.abandon
    });
  }
  function pickBoard(boards, ids) {
    for (const b of boards) {
      if (ids.includes(String(b.board_id || '').toLowerCase())) {
        const fps = (b.full_profiles || []).slice().sort((a, c) => n0(c.season_id) - n0(a.season_id));
        return fps[0] || null;
      }
    }
    return null;
  }
  function arenyzeOps(resp) {
    const list = (((resp || {}).operators || {}).operators) || [];
    return list.map(o => {
      let winPct = num(o.winPercent);
      if (winPct != null && winPct > 0 && winPct <= 1) winPct *= 100;
      return makeOp({ name: o.operator || o.name, side: o.side, rounds: o.roundsPlayed, kills: o.kills, deaths: o.deaths, wins: o.wins, losses: o.losses, winPct, hsPct: o.headshotPercent });
    }).filter(o => o.name && o.rounds > 0);
  }
  // opsRanked covers both ranked queues together (Arenyze has no Flex-only filter), opsSolo covers Solo/Duo.
  function fromArenyze(profile, opsRanked, opsSolo, mapsBy) {
    if (!profile || typeof profile !== 'object') throw new Error('The stats service sent an empty answer.');
    const fam = (((profile.stats || {}).platform_families_full_profiles) || [])[0] || {};
    const boards = fam.board_ids_full_profiles || [];
    const flexFp = pickBoard(boards, ['ranked', 'pvp_ranked']), soloFp = pickBoard(boards, ['ranked_solo', 'pvp_ranked_solo', 'ranked-solo']);
    const acct = profile.account || {}, ban = profile.banned || {};
    const seasonId = num((flexFp || soloFp || {}).season_id);
    const any = opsRanked ? arenyzeOps(opsRanked) : null;
    return {
      name: (profile.player && profile.player.nameOnPlatform) || '',
      platform: (profile.player && profile.player.platformType) || 'uplay',
      level: num(acct.level) || (acct.profile && num(acct.profile.level)) || null,
      avatar: typeof acct.profilePicture === 'string' && /^https:\/\//.test(acct.profilePicture) ? acct.profilePicture : null,
      banned: !!ban.isBanned, cheater: false, hidden: false,
      source: profile.sample ? 'sample' : 'arenyze',
      seasonYear: seasonYearFromId(seasonId),
      modes: { solo: arenyzeBoard(soloFp), flex: arenyzeBoard(flexFp) },
      ops: { solo: opsSolo ? arenyzeOps(opsSolo) : null, flex: any },
      opsNote: { flex: any ? 'Both ranked queues together' : '' },
      maps: { solo: mapsBy && mapsBy.solo ? mapsBy.solo.map(makeMap) : null, flex: mapsBy && mapsBy.flex ? mapsBy.flex.map(makeMap) : null }
    };
  }

  // --- stats.cc (api.stats.cc/siege/v2) ---
  // Season slugs are ordered by the season number in stats.cc's config, or by a Y11S4-style code as a fallback.
  function seasonOrder(s, cfg) {
    const e = cfg && cfg.seasons && cfg.seasons[s];
    if (e && num(e.season) != null) return num(e.season);
    const m = /y(\d+)s(\d+)/i.exec(String(s || ''));
    if (m) return (+m[1] - 1) * 4 + +m[2];
    const d = /(\d+)/.exec(String(s || ''));
    return d ? +d[1] : -1;
  }
  function latestKey(rec, cfg) { return Object.keys(rec || {}).sort((a, b) => seasonOrder(b, cfg) - seasonOrder(a, cfg))[0] || null; }
  function latestSeason(profile, cfg) {
    if (!profile) return null;
    const keys = [latestKey(profile.ranked_season_records, cfg), latestKey(profile.ranked_solo_season_records, cfg)].filter(Boolean);
    return keys.sort((a, b) => seasonOrder(b, cfg) - seasonOrder(a, cfg))[0] || null;
  }
  function sumModes(modes, solo) {
    const keys = Object.keys(modes || {}).filter(k => /rank/i.test(k) && (solo ? /solo/i.test(k) : !/solo/i.test(k)));
    if (!keys.length) return null;
    const t = { kills: 0, deaths: 0, wins: 0, losses: 0, abandons: 0, matches: 0 };
    for (const k of keys) { const m = modes[k] || {}; for (const f of Object.keys(t)) t[f] += n0(m[f]); }
    return t;
  }
  function statsccRankName(cfg, slug) {
    const r = cfg && cfg.ranks && cfg.ranks[slug];
    return r && typeof r.display === 'string' ? r.display : null;
  }
  function statsccOpName(cfg, slug) {
    const o = cfg && cfg.operators && cfg.operators[slug];
    return (o && typeof o.display === 'string' && o.display) || String(slug || '').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }
  function statsccMapName(cfg, slug) {
    const m = cfg && cfg.maps && cfg.maps[slug];
    return (m && m.display) || String(slug || '').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }
  function statsccOps(list, cfg) {
    return (Array.isArray(list) ? list : []).map(o => {
      const c = cfg && cfg.operators && cfg.operators[o.operator];
      return makeOp({ name: statsccOpName(cfg, o.operator), side: c ? c.side : null, rounds: o.rounds_played, kills: o.kills, deaths: o.deaths, wins: o.wins, losses: o.losses, headshots: o.headshots, openingKills: o.opening_kills, openingDeaths: o.opening_deaths });
    }).filter(o => o.name && o.rounds > 0);
  }
  function statsccMaps(list, cfg) {
    return (Array.isArray(list) ? list : []).map(m => makeMap({ map: statsccMapName(cfg, m.map), wins: m.wins, losses: m.losses, matches: m.matches_played, kills: m.kills, deaths: m.deaths })).filter(m => m.map && m.matches > 0);
  }
  // opsBy / mapsBy: { solo: [...], flex: [...] } raw arrays from the operators and maps endpoints (either may be missing).
  function fromStatsCC(profile, opsBy, mapsBy, cfg) {
    if (!profile || typeof profile !== 'object') throw new Error('The stats service sent an empty answer.');
    const hidden = !!profile.hidden;
    const flexKey = latestKey(profile.ranked_season_records, cfg), soloKey = latestKey(profile.ranked_solo_season_records, cfg);
    const season = latestSeason(profile, cfg);
    const modes = (profile.season_mode_records || {})[season] || {};
    const board = (rec, sums) => {
      if (!rec && !sums) return null;
      rec = rec || {};
      return makeBoard(Object.assign({ rp: rec.rank_points, maxRp: rec.max_rank_points, rankName: statsccRankName(cfg, rec.rank), peakName: statsccRankName(cfg, rec.max_rank), position: rec.rank_position }, sums || {}));
    };
    const flexRec = flexKey && flexKey === season ? profile.ranked_season_records[flexKey] : null;
    const soloRec = soloKey && soloKey === season ? profile.ranked_solo_season_records[soloKey] : null;
    opsBy = opsBy || {}; mapsBy = mapsBy || {};
    let topAny = null;
    if (profile.top_operators && typeof profile.top_operators === 'object') {
      topAny = [];
      for (const [side, list] of Object.entries(profile.top_operators)) for (const o of list || []) {
        const op = statsccOps([o], cfg)[0]; if (op) { if (!op.side) op.side = sideOf(op.name, side); topAny.push(op); }
      }
    }
    return {
      name: profile.username || '', platform: profile.platform || 'pc', level: num(profile.level),
      avatar: typeof profile.avatar_url === 'string' && /^https:\/\//.test(profile.avatar_url) ? profile.avatar_url : null,
      banned: false, cheater: !!profile.is_cheating_banned, hidden,
      source: 'statscc', seasonYear: season ? (seasonOrder(season, cfg) > 0 && cfg && cfg.seasons && cfg.seasons[season] ? seasonYearFromId(seasonOrder(season, cfg)) : String(season).toUpperCase()) : null, profileId: profile.id || null,
      modes: hidden ? { solo: null, flex: null } : { solo: board(soloRec, sumModes(modes, true)), flex: board(flexRec, sumModes(modes, false)) },
      ops: { solo: opsBy.solo ? statsccOps(opsBy.solo, cfg) : null, flex: opsBy.flex ? statsccOps(opsBy.flex, cfg) : null, any: topAny },
      opsNote: {},
      maps: { solo: mapsBy.solo ? statsccMaps(mapsBy.solo, cfg) : null, flex: mapsBy.flex ? statsccMaps(mapsBy.flex, cfg) : null },
      ranks: hidden ? { solo: [], flex: [] } : { solo: rankHistory(profile, true, cfg), flex: rankHistory(profile, false, cfg) }
    };
  }
  // Past seasons' rank and K/D for one queue, newest first (up to 6 seasons).
  function rankHistory(profile, solo, cfg) {
    const recs = (solo ? profile.ranked_solo_season_records : profile.ranked_season_records) || {};
    const keys = Object.keys(recs).sort((a, b) => seasonOrder(b, cfg) - seasonOrder(a, cfg)).slice(0, 6);
    return keys.map(k => {
      const rec = recs[k] || {}, sums = sumModes(((profile.season_mode_records || {})[k]) || {}, solo) || {};
      const matches = n0(sums.matches) || n0(sums.wins) + n0(sums.losses), rp = n0(rec.max_rank_points) || n0(rec.rank_points);
      const rank = rankFromRP(rp, matches || null);
      const nice = statsccRankName(cfg, rec.max_rank) || statsccRankName(cfg, rec.rank);
      const o = seasonOrder(k, cfg);
      return { season: o > 0 && cfg && cfg.seasons && cfg.seasons[k] ? seasonYearFromId(o) : String(k).toUpperCase(), order: o,
        rank: nice || rank.name, tier: rank.tier, tierIndex: TIERS.findIndex(t => t.name === rank.tier), rp, matches,
        kd: n0(sums.deaths) ? n0(sums.kills) / n0(sums.deaths) : null };
    }).filter(h => h.matches > 0 || h.rp > 0);
  }

  // ---------- Player summary and threat ----------
  const kdAdj = (k, d, prior = 1, w = 30) => (n0(k) + prior * w) / (n0(d) + w);
  const wrAdj = (w, l, wt = 10) => (n0(w) + 0.5 * wt) / (n0(w) + n0(l) + wt);

  function modeFor(profile, queue) {
    const want = queue === 'flex' ? 'flex' : 'solo', other = want === 'flex' ? 'solo' : 'flex';
    const a = profile.modes[want], b = profile.modes[other];
    if (a && a.played) return { board: a, queue: want, fallback: false };
    if (b && b.played) return { board: b, queue: other, fallback: true };
    return { board: a || b || null, queue: want, fallback: false };
  }

  function threatOf(board) {
    if (!board || !board.played) return { score: null, level: 'Unknown' };
    const kd = clamp((kdAdj(board.kills, board.deaths) - 0.6) / 1.0, 0, 1);
    const rp = clamp(((board.rp || board.maxRp) - 1500) / 3500, 0, 1);
    const wr = clamp((wrAdj(board.wins, board.losses) - 0.35) / 0.3, 0, 1);
    const score = Math.round(100 * (0.4 * kd + 0.35 * rp + 0.25 * wr));
    return { score, level: score >= 70 ? 'High' : score >= 45 ? 'Medium' : 'Low' };
  }

  function topOps(ops, side, by, n = 3, minRounds = 5) {
    const list = ops.filter(o => o.side === side && o.rounds >= (by === 'rounds' ? 1 : minRounds));
    const sideRounds = ops.filter(o => o.side === side).reduce((a, o) => a + o.rounds, 0) || 1;
    const score = o => by === 'rounds' ? o.rounds : kdAdj(o.kills, o.deaths, 1, 10) * (0.8 + 0.4 * clamp((o.winPct == null ? 50 : o.winPct) / 100, 0, 1)) * Math.min(1, o.rounds / 20 + 0.5);
    return list.slice().sort((a, b) => score(b) - score(a)).slice(0, n).map(o => Object.assign({ share: o.rounds / sideRounds }, o));
  }

  function pickQueued(obj, queue) {
    const other = queue === 'flex' ? 'solo' : 'flex';
    if (obj && obj[queue] && obj[queue].length) return { list: obj[queue], from: queue };
    if (obj && obj.any && obj.any.length) return { list: obj.any, from: 'any' };
    if (obj && obj[other] && obj[other].length) return { list: obj[other], from: other };
    return { list: [], from: null };
  }
  function bestWorstMaps(maps, n = 2, minGames = 3) {
    const ok = (maps || []).filter(m => m.matches >= minGames);
    const sc = m => (m.wins + 2) / (m.wins + m.losses + 4);
    const sorted = ok.slice().sort((a, b) => sc(b) - sc(a));
    // With only a few maps, split them so the same map is never both best and worst.
    const k = Math.min(n, Math.ceil(sorted.length / 2)), w = Math.min(n, sorted.length - k);
    return { best: sorted.slice(0, k), worst: w > 0 ? sorted.slice(-w).reverse() : [] };
  }
  // player: a normalized player. queue: 'solo' or 'flex'.
  function summarize(player, queue) {
    queue = queue === 'flex' ? 'flex' : 'solo';
    const m = modeFor(player, queue);
    const t = player.hidden ? { score: null, level: 'Unknown' } : threatOf(m.board);
    const o = pickQueued(player.ops, queue), mp = pickQueued(player.maps, queue);
    const ops = o.list, maps = mp.list;
    const bw = bestWorstMaps(maps);
    return {
      name: player.name, platform: player.platform, level: player.level, avatar: player.avatar,
      banned: player.banned, cheater: player.cheater, hidden: player.hidden, source: player.source, seasonYear: player.seasonYear,
      queue: m.queue, fallback: m.fallback, board: m.board, modes: player.modes,
      threat: t.score, threatLevel: t.level,
      opsFrom: o.from, opsNote: (player.opsNote || {})[o.from] || '', mapsFrom: mp.from,
      mainsAtk: topOps(ops, 'atk', 'rounds'), mainsDef: topOps(ops, 'def', 'rounds'),
      bestAtk: topOps(ops, 'atk', 'perf', 2), bestDef: topOps(ops, 'def', 'perf', 2),
      bestMaps: bw.best, worstMaps: bw.worst,
      ops, maps
    };
  }

  // ---------- Possible cheater check ----------
  // Compares a player's numbers with the best players on the stats.cc leaderboard. It only ever says "possible":
  // great players, smurfs and lucky streaks can look like this too, so it is never shown as proof.
  // Every line that decides a flag is in SUS, so it can be tuned in one place.
  const SUS = {
    minSeason: 50,          // season games needed before season numbers count (so one hot game never flags)
    minRecent: 20,          // recent matches needed before recent numbers count
    // Headshot share of kills. The best players sit around 50 to 60 percent.
    hsMinKills: 200,        // kills needed before the headshot share counts
    hsFlag: 80,             // this share over 50+ games flags on its own
    hsHigh: 65,             // "very high": only counts together with another sign
    // K/D 2.0 over 50+ games. Plenty of strong legit players sit here, so it never flags alone.
    kdHigh: 2.0,
    lowLevel: 50,           // account level under this counts as a new or low account
    // Past the best players: K/D this many times the leaderboard's top players' K/D, and never under kdAbs.
    topKdFloor: 1.6,        // used when the leaderboard can't be read
    kdTimes: 1.75, kdAbs: 3.0, farKdTimes: 2.4,
    kprLimit: 1.5, kprFar: 2.1, kprMinRounds: 150,   // kills per round over recent matches; the best sit near 1.0
    // Rank jump since a past season. Only adds weight; never flags alone.
    jumpTiers: 3, jumpKdTimes: 1.8, jumpMinPast: 20, jumpMaxNow: 120
  };
  // Top players' K/D: the 90th percentile of leaderboard rows with enough matches.
  function topBaseline(rows) {
    const kds = (rows || []).filter(r => r && !r.hidden && num(r.kd) != null && n0(r.matches) >= 30).map(r => num(r.kd)).sort((a, b) => a - b);
    if (kds.length < 20) return { kd: SUS.topKdFloor, players: 0, fromBoard: false };
    const at = q => kds[Math.min(kds.length - 1, Math.floor(kds.length * q))];
    return { kd: Math.max(1.2, Math.min(3, at(0.9))), median: at(0.5), max: kds[kds.length - 1], players: kds.length, fromBoard: true };
  }
  // player: a normalized player. recent: matches from fromStatsCCMatches. base: from topBaseline.
  // Returns { possible, signals, reasons, ... }. Hidden players and players already banned are never checked.
  function suspicionOf(player, queue, recent, base) {
    const out = { possible: false, checked: false, signals: [], reasons: [], base: base || null, recent: null, history: [], jump: null, level: null };
    if (!player || player.hidden || player.cheater) return out;
    base = base || { kd: SUS.topKdFloor, players: 0, fromBoard: false }; out.base = base;
    const sig = (key, label, value, top, limit, unit) => { const x = { key, label, value, top, limit, unit: unit || '' }; out.signals.push(x); return x; };
    const kdLimit = Math.max(SUS.kdAbs, base.kd * SUS.kdTimes), farKd = Math.max(SUS.kdAbs * 1.4, base.kd * SUS.farKdTimes);
    const beyond = [], far = [];

    // Season numbers (50+ games)
    const m = modeFor(player, queue), b = m.board;
    const seasonOk = !!(b && b.matches >= SUS.minSeason);
    const ops = pickQueued(player.ops, queue).list.filter(o => o.hsPct != null && o.kills);
    const hk = ops.reduce((a, o) => a + o.kills, 0), hp = hk ? 100 * ops.reduce((a, o) => a + o.kills * o.hsPct / 100, 0) / hk : null;
    const hsOk = seasonOk && hk >= SUS.hsMinKills && hp != null;
    const level = num(player.level); out.level = level;
    const low = level != null && level > 0 && level < SUS.lowLevel;
    if (hsOk && hp >= SUS.hsHigh) sig('hs', `Headshot share of ${hk} kills (${b.matches} games)`, hp, 'about 50 to 60%', hp >= SUS.hsFlag ? SUS.hsFlag : SUS.hsHigh, '%');
    const kdHigh = seasonOk && b.kd != null && b.kd >= SUS.kdHigh;
    if (seasonOk && b.kd != null && b.kd >= kdLimit) { beyond.push(sig('seasonKd', `Season K/D over ${b.matches} games`, b.kd, base.kd, kdLimit)); if (b.kd >= farKd) far.push('seasonKd'); }
    else if (kdHigh) sig('kd2', `Season K/D over ${b.matches} games`, b.kd, base.kd, SUS.kdHigh);
    if (low && (kdHigh || (hsOk && hp >= SUS.hsHigh))) sig('level', 'Account level', level, null, SUS.lowLevel, 'level');

    // Recent matches (20+)
    const games = (recent || []).filter(x => x && (x.queue === 'solo' || x.queue === 'flex' || /standard|unranked|quick/i.test(x.playlist || '')) && x.rounds >= 3);
    if (games.length >= SUS.minRecent) {
      const k = games.reduce((a, x) => a + x.kills, 0), d = games.reduce((a, x) => a + x.deaths, 0), r = games.reduce((a, x) => a + x.rounds, 0);
      const kd = d ? k / d : k, kpr = r ? k / r : null;
      out.recent = { matches: games.length, kills: k, deaths: d, rounds: r, kd, kpr };
      if (kd >= kdLimit) { beyond.push(sig('recentKd', `K/D over the last ${games.length} matches`, kd, base.kd, kdLimit)); if (kd >= farKd) far.push('recentKd'); }
      if (kpr != null && r >= SUS.kprMinRounds && kpr >= SUS.kprLimit) { beyond.push(sig('kpr', `Kills per round over the last ${games.length} matches`, kpr, 1.0, SUS.kprLimit)); if (kpr >= SUS.kprFar) far.push('kpr'); }
    }
    out.checked = seasonOk || games.length >= SUS.minRecent;

    // Rank jump since a past season: three or more tiers up and K/D close to double, on few games this season.
    const hist = ((player.ranks || {})[m.queue] || []).filter(h => h.tierIndex >= 0);
    out.history = hist;
    const now = hist[0], past = hist.slice(1).find(h => h.matches >= SUS.jumpMinPast && h.kd != null);
    if (now && past && now.kd != null && now.matches >= 10 && now.matches <= SUS.jumpMaxNow) {
      const tiers = now.tierIndex - past.tierIndex, ratio = past.kd > 0 ? now.kd / past.kd : 0;
      if (tiers >= SUS.jumpTiers && ratio >= SUS.jumpKdTimes) { out.jump = { from: past, to: now, tiers, ratio }; sig('jump', `Climb from ${past.rank} (${past.season}) to ${now.rank}, K/D change`, ratio, null, SUS.jumpKdTimes, 'x'); }
    }

    // The rules. Any one of these flags; nothing else does.
    const why = t => out.reasons.push(t);
    if (hsOk && hp >= SUS.hsFlag) why(`Headshot share of ${Math.round(hp)}% over ${b.matches} games`);
    if (kdHigh && hsOk && hp >= SUS.hsHigh) why(`K/D ${b.kd.toFixed(2)} with ${Math.round(hp)}% headshots over ${b.matches} games`);
    if (kdHigh && low) why(`K/D ${b.kd.toFixed(2)} over ${b.matches} games on a level ${level} account`);
    if (far.length) why('Numbers far past the best players on the leaderboard');
    if (beyond.length >= 2) why('Two numbers past the best players on the leaderboard');
    if (beyond.length === 1 && out.jump) why('A number past the best players, plus a big rank climb');
    out.possible = out.checked && out.reasons.length > 0;
    return out;
  }

  const NAME_RE = /^[A-Za-z][A-Za-z0-9._-]{2,14}$/;

  // ---------- Leaderboards and match history ----------
  function boardRow(o) {
    const rp = o.rp == null ? null : n0(o.rp);
    return {
      pos: n0(o.pos), delta: o.delta == null ? null : n0(o.delta), name: o.hidden ? 'Hidden player' : String(o.name || ''), hidden: !!o.hidden,
      platform: o.platform || null, rp, rank: rp == null ? null : rankFromRP(rp, 10), kd: o.kd == null ? null : round(+o.kd, 2),
      wr: o.wr == null ? null : (+o.wr > 1 ? +o.wr / 100 : +o.wr), matches: o.matches == null ? null : n0(o.matches), value: o.value == null ? null : +o.value
    };
  }
  // stats.cc LeaderboardEntity. queue picks which ranked record to read from each profile.
  function fromStatsCCBoard(resp, queue) {
    const solo = queue === 'solo';
    const rows = (resp && Array.isArray(resp.entries) ? resp.entries : []).map(e => {
      const p = e.profile || {}, season = (solo ? p.ranked_solo_season_record : p.ranked_season_record) || {}, mode = (solo ? p.ranked_solo_season_mode_record : p.ranked_season_mode_record) || e.record || {};
      const wins = n0(mode.wins), losses = n0(mode.losses);
      return boardRow({ pos: e.position, delta: e.position_delta, name: p.username, hidden: p.hidden, platform: p.platform, rp: season.rank_points != null ? season.rank_points : (resp.stat === 'rp' ? e.value : null), kd: mode.kd, wr: mode.wr != null ? mode.wr : (wins + losses ? wins / (wins + losses) : null), matches: mode.matches, value: e.value });
    });
    return { rows, updated: resp && resp.last_updated || null, more: !!(resp && resp.pagination && (resp.pagination.next || resp.pagination.has_more || (resp.pagination.page && resp.pagination.total_pages && resp.pagination.page < resp.pagination.total_pages))) || rows.length >= 100 };
  }
  // Arenyze /v2/leaderboard (Ranked Flex only).
  function fromArenyzeBoard(resp) {
    const list = resp && (resp.entries || resp.data || resp.leaderboard) || [];
    const rows = (Array.isArray(list) ? list : []).map(e => boardRow({ pos: e.position, name: e.nameOnPlatform || e.name || e.username || e.profileName || '', platform: e.platformType || null, rp: e.rankPoints, kd: e.kd, matches: e.matchesPlayed, wr: e.winRate != null ? e.winRate : null }));
    return { rows, updated: null, more: rows.length >= 100 };
  }

  // ---------- Match history (stats.cc) ----------
  function fromStatsCCMatches(list, cfg) {
    return (Array.isArray(list) ? list : []).map(m => {
      const ps = m.player_summary || {}, sess = m.ranked_solo_session || m.ranked_session || null;
      return { id: String(m.id || ''), map: statsccMapName(cfg, m.map), playlist: m.playlist || '', queue: /solo/.test(m.playlist || '') ? 'solo' : /rank/.test(m.playlist || '') ? 'flex' : 'other',
        endedAt: m.ended_at || m.started_at || null, outcome: /win|victory/i.test(ps.outcome || '') ? 'win' : /loss|defeat|lose/i.test(ps.outcome || '') ? 'loss' : /abandon/i.test(ps.outcome || '') ? 'left' : 'draw',
        kills: n0(ps.kills), deaths: n0(ps.deaths), assists: n0(ps.assists), rounds: n0(ps.rounds), roundWins: n0(ps.round_wins), roundLosses: n0(ps.round_losses),
        rpDelta: sess && sess.rank_points_delta != null ? n0(sess.rank_points_delta) : null, scores: Array.isArray(m.scores) ? m.scores.map(n0) : [] };
    }).filter(m => m.id);
  }
  // The 10 players of one match, split into your team and theirs. Hidden players keep only the name the game showed.
  function matchRoster(d, meId, cfg) {
    if (!d) return null;
    const profiles = {}; for (const p of (Array.isArray(d.profiles) ? d.profiles : [])) profiles[p.id] = p;
    const sums = Array.isArray(d.player_summaries) ? d.player_summaries : [];
    const me = sums.find(s => s.profile_id === meId);
    const myTeam = me ? me.team : null;
    const people = sums.map(s => {
      const p = profiles[s.profile_id] || {};
      // Streamer mode: the game showed a made-up name, so that is the only name Topfrag ever shows or looks up.
      const streamer = !!s.privacy_username, hidden = streamer || !!(s.hidden || p.hidden);
      return { id: streamer ? null : s.profile_id, name: streamer ? s.privacy_username : (p.username || 'Hidden player'), hidden, streamer, platform: streamer ? null : p.platform || null, team: s.team, me: s.profile_id === meId, kills: n0(s.kills), deaths: n0(s.deaths) };
    });
    const allies = people.filter(x => myTeam != null && x.team === myTeam), enemies = people.filter(x => myTeam == null || x.team !== myTeam);
    return { id: String(d.id || ''), map: statsccMapName(cfg, d.map), playlist: d.playlist || '', endedAt: d.ended_at || null, scores: Array.isArray(d.scores) ? d.scores.map(n0) : [], allies, enemies };
  }

  return { clamp, round, TIERS, rankFromRP, seasonYearFromId, sideOf, fold, ATTACKERS, DEFENDERS, DEFAULT_POOL, ALL_MAPS, mapKey, sameMap,
    latestSeason, seasonOrder, makeBoard, makeOp, makeMap, fromArenyze, fromStatsCC, arenyzeOps, statsccOps, statsccMaps, statsccMapName, statsccOpName, statsccRankName,
    summarize, pickQueued, bestWorstMaps, modeFor, threatOf, topOps, kdAdj, wrAdj, boardRow, fromStatsCCBoard, fromStatsCCMatches, matchRoster, NAME_RE, SUS, topBaseline, suspicionOf, rankHistory };
});
