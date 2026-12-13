/* Sample data for Topfrag. Made-up players, shaped exactly like the real stats answers,
   so the whole app works before an API key is added. Every sample answer is marked sample: true. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.TFSample = factory(root.TF);
})(typeof self !== 'undefined' ? self : this, function (TF) {
  'use strict';
  function seed(str) {
    let h = 2166136261;
    for (const c of String(str).toLowerCase()) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(s) {
    return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const SEASON = 44; // Y11S4

  function board(r, skill, matches, id) {
    const wins = Math.round(matches * Math.min(0.72, Math.max(0.3, 0.42 + skill * 0.18 + (r() - 0.5) * 0.1)));
    const abandons = Math.round(matches * r() * 0.02);
    const losses = Math.max(0, matches - wins - abandons);
    const deaths = Math.round(matches * (3.6 + r() * 1.4));
    const kills = Math.round(deaths * Math.max(0.55, 0.75 + skill * 0.55 + (r() - 0.5) * 0.25));
    const rp = matches ? Math.round(1200 + skill * 3300 + (r() - 0.5) * 500) : 0;
    const maxRp = matches ? rp + Math.round(r() * 220) : 0;
    return {
      board_id: id,
      full_profiles: [{
        season_id: SEASON,
        profile: { rank: 0, rank_points: rp, max_rank: 0, max_rank_points: maxRp, kills, deaths, wins, losses, abandon: abandons, update_time: new Date().toISOString() },
        season_statistics: { kills, deaths, match_outcomes: { wins, losses, abandons } }
      }]
    };
  }

  function profile(name, platform) {
    const r = rng(seed(name));
    const skill = Math.min(1, Math.max(0, r() * 0.9 + (/\.(bds|tsm|g2|faze|w7m)$/i.test(name) ? 0.35 : 0)));
    const soloM = r() < 0.12 ? 0 : Math.round(15 + r() * 110);
    const flexM = r() < 0.2 ? 0 : Math.round(10 + r() * 90);
    return {
      sample: true,
      player: { nameOnPlatform: name, platformType: platform || 'uplay', platformFamilies: 'pc' },
      stats: { platform_families_full_profiles: [{ profile_id: 'sample-' + seed(name), board_ids_full_profiles: [board(r, skill, flexM, 'ranked'), board(r, skill, soloM, 'ranked_solo')] }] },
      account: { level: Math.round(40 + r() * 360), xp: 0, profilePicture: null },
      banned: { isBanned: false, banAlerts: [] },
      seasons: null, history: null,
      meta: { included: ['stats', 'account', 'banned'], partial: false, errors: {} }
    };
  }

  function pickSome(r, list, n) {
    const a = list.slice(); const out = [];
    while (out.length < n && a.length) out.push(a.splice(Math.floor(r() * a.length), 1)[0]);
    return out;
  }
  function operators(name, platform, mode) {
    const r = rng(seed(name + '#ops'));
    const skill = Math.min(1, Math.max(0, rng(seed(name))() * 0.9));
    const out = [];
    for (const [side, pool] of [['Attacker', TF.ATTACKERS], ['Defender', TF.DEFENDERS]]) {
      const ops = pickSome(r, pool, 6 + Math.floor(r() * 4));
      let budget = 380 + Math.floor(r() * 500);
      if (mode === 'ranked-solo') budget = Math.floor(budget * 0.55);
      ops.forEach((op, i) => {
        const rounds = Math.max(3, Math.round(budget * Math.pow(0.55, i) * (0.6 + r() * 0.5)));
        const deaths = Math.round(rounds * (0.55 + r() * 0.2));
        const kills = Math.round(deaths * Math.max(0.45, 0.8 + skill * 0.6 + (r() - 0.5) * 0.6));
        const wins = Math.round(rounds * Math.min(0.75, Math.max(0.3, 0.45 + (r() - 0.5) * 0.25)));
        out.push({
          operator: op, side, roundsPlayed: rounds, kills, deaths, wins, losses: rounds - wins,
          kd: deaths ? +(kills / deaths).toFixed(2) : kills, winPercent: +(100 * wins / rounds).toFixed(1),
          headshotPercent: +(30 + r() * 30).toFixed(1), matchesPlayed: Math.round(rounds / 7),
          killsPerRound: +(kills / rounds).toFixed(2), firstBloods: Math.round(kills * 0.12), clutches: Math.round(rounds * 0.02)
        });
      });
    }
    return { sample: true, player: { nameOnPlatform: name, platformType: platform || 'uplay' }, filters: { seasonYear: 'Y11S4', modes: mode || 'ranked' }, operators: { seasonYear: 'Y11S4', seasonNumber: SEASON, platformType: platform || 'uplay', sessionType: mode || 'ranked', operators: out } };
  }

  function maps(name, mode) {
    const r = rng(seed(name + '#maps' + (mode || '')));
    const skill = Math.min(1, Math.max(0, rng(seed(name))() * 0.9));
    return TF.DEFAULT_POOL.map(map => {
      const matches = Math.floor(r() * 16) + (r() < 0.3 ? 8 : 0);
      const wr = Math.min(0.85, Math.max(0.15, 0.45 + skill * 0.12 + (r() - 0.5) * 0.45));
      const wins = Math.round(matches * wr), losses = matches - wins;
      const deaths = Math.round(matches * 4.2), kills = Math.round(deaths * (0.8 + skill * 0.5 + (r() - 0.5) * 0.3));
      return { map, wins, losses, matches, kills, deaths };
    }).filter(m => m.matches > 0);
  }
  // A whole made-up player, in the same shape the real sources produce.
  function player(name, platform) {
    const p = TF.fromArenyze(profile(name, platform), operators(name, platform, 'ranked'), operators(name, platform, 'ranked-solo'), { flex: maps(name, 'flex'), solo: maps(name, 'solo') });
    p.source = 'sample'; p.opsNote = {};
    return p;
  }

  // Made-up leaderboard: same names every time for a given queue and platform.
  const SYL = ['vex', 'kor', 'nyx', 'zed', 'lum', 'rax', 'ivo', 'tal', 'mira', 'quin', 'sol', 'dra', 'fen', 'ora', 'pike', 'juno', 'kai', 'rho', 'vale', 'ash'];
  const TAIL = ['', '.gg', '_', 'x', '.R6', '-', '7', '99', '_tv', 'z'];
  function fakeName(r) { const a = SYL[Math.floor(r() * SYL.length)], b = SYL[Math.floor(r() * SYL.length)]; const n = a[0].toUpperCase() + a.slice(1) + (r() < .5 ? b : b[0].toUpperCase() + b.slice(1)) + TAIL[Math.floor(r() * TAIL.length)]; return n.replace(/[_.\-]$/, ''); }
  function leaderboard(queue, platform, page) {
    page = Math.max(1, Math.min(10, page | 0 || 1));
    const r = rng(seed('lb' + queue + platform + page));
    const rows = [];
    for (let i = 0; i < 100; i++) {
      const pos = (page - 1) * 100 + i + 1;
      const rp = Math.round(7400 - pos * 9.5 - r() * 6);
      const matches = 60 + Math.floor(r() * 260), wr = 0.55 + r() * 0.2 - pos / 6000;
      rows.push(TF.boardRow({ pos, delta: r() < .25 ? Math.round((r() - .45) * 12) : null, name: fakeName(r) + (pos > 9 ? '' : ''), platform: platform === 'console' ? (r() < .5 ? 'psn' : 'xbl') : 'uplay', rp, kd: 1.05 + r() * 0.9 - pos / 2500, wr, matches }));
    }
    return { rows, updated: new Date().toISOString(), more: page < 10, sample: true };
  }
  // Made-up match history for any name.
  function history(name, n) {
    const r = rng(seed('hist' + name));
    const pool = TF.DEFAULT_POOL, out = [];
    let t = Date.now() - 40 * 60000;
    for (let i = 0; i < (n || 12); i++) {
      const win = r() < .54, rw = win ? 4 : Math.floor(r() * 4), rl = win ? Math.floor(r() * 4) : 4, rounds = rw + rl;
      const kills = Math.round(rounds * (0.4 + r())), deaths = Math.round(rounds * (0.3 + r() * 0.6));
      out.push({ id: 'sample-' + i, map: pool[Math.floor(r() * pool.length)], playlist: r() < .6 ? 'ranked-solo' : 'ranked', queue: null, endedAt: new Date(t).toISOString(), outcome: win ? 'win' : 'loss', kills, deaths, assists: Math.floor(r() * 4), rounds, roundWins: rw, roundLosses: rl, rpDelta: win ? 18 + Math.floor(r() * 10) : -(16 + Math.floor(r() * 10)), scores: [rw, rl] });
      t -= (28 + r() * 90) * 60000;
    }
    // Matches only in a queue the sample player has played, so the history agrees with their rank cards.
    let modes = null; try { modes = player(name, 'uplay').modes; } catch (e) { /* no player, keep both queues */ }
    const played = q => !modes || !modes[q] || modes[q].played !== false;
    out.forEach(m => { m.queue = /solo/.test(m.playlist) ? 'solo' : 'flex'; if (!played(m.queue)) { const o = m.queue === 'solo' ? 'flex' : 'solo'; if (played(o)) { m.queue = o; m.playlist = o === 'solo' ? 'ranked-solo' : 'ranked'; } } });
    return out;
  }
  function lastMatch(name) {
    const h = history(name, 1)[0];
    return { id: h.id, map: h.map, playlist: h.playlist, endedAt: h.endedAt, scores: h.scores,
      allies: [name].concat(LOBBY.allies.filter(x => x.toLowerCase() !== String(name).toLowerCase()).slice(0, 4)).map((n, i) => ({ name: n, hidden: false, me: i === 0 })),
      enemies: LOBBY.enemies.map(n => ({ name: n, hidden: false })).concat([]).slice(0, 4).concat([{ name: 'Player_2X8K', hidden: true, streamer: true }]) };
  }
  function encounters() {
    const now = Date.now(), h = 3600e3;
    return [{ name: 'RonaldRuss', count: 4, rpDelta: -31, rpMatches: 3, last: new Date(now - 26 * h).toISOString() },
      { name: 'Vexa.GG', count: 3, rpDelta: 44, rpMatches: 2, last: new Date(now - 72 * h).toISOString() }];
  }
  const LOBBY = { enemies: ['Vexa.GG', 'xX_Fr4g-Lord', 'Kestrel_007', 'RonaldRuss', 'SilentWire'], allies: ['vdk.r6', 'Mossy.Duo', 'Quill.SR', 'Ember.Clip', 'LowRP_Larry'] };
  return { profile, operators, maps, player, LOBBY, seed, leaderboard, history, lastMatch, encounters };
});
