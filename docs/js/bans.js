/* Topfrag website: round-by-round ban plan.
   Ranked bans one operator per team before every round. Bans stack until halftime and reset when sides swap.
   So the plan is a short tree per half: what to ban first, then what to ban after you win or lose each round.
   Scores follow the same idea as the overlay's ban advice: how much each enemy plays an operator, how well
   they do on it compared with their own K/D, and how dangerous that player is overall. */
(function () {
  'use strict';
  const TF = window.TF;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Operators whose loadout barely matters: banning them wastes the ban.
  const SKIP = new Set(['striker', 'sentry']);

  // Every operator the enemy team plays on one side, with two scores:
  //   use:    how much they lean on it and do well with it (what they switch to after losing a round)
  //   danger: how much damage they do with it, performance weighted above play rate
  // perf is how they do on it compared with their own K/D (1 = their normal).
  function pool(enemies, side) {
    const by = {};
    for (const p of enemies || []) {
      const ops = (p && p.ops || []).filter(o => o.side === side);
      const total = ops.reduce((a, o) => a + o.rounds, 0);
      if (!total) continue;
      const b = p.board && p.board.played ? p.board : null;
      // Their usual K/D: the ranked board, or for a player with no board, all of their operators together.
      const allK = (p.ops || []).reduce((a, o) => a + o.kills, 0), allD = (p.ops || []).reduce((a, o) => a + o.deaths, 0);
      const pkd = Math.max(0.5, b ? TF.kdAdj(b.kills, b.deaths) : allK + allD ? TF.kdAdj(allK, allD) : 1);
      const weight = 0.5 + (p.threat == null ? 40 : p.threat) / 100;
      for (const o of ops) {
        const key = TF.fold(o.name);
        const share = o.rounds / total;
        if (o.rounds < 10 || share < 0.04 || SKIP.has(key)) continue;
        const okd = (o.kills + 10 * pkd) / (o.deaths + 10);
        const perf = clamp(okd / pkd, 0.6, 1.6);
        const wf = o.winPct == null ? 1 : 0.8 + 0.4 * clamp(o.winPct / 100, 0, 1);
        const e = by[key] || (by[key] = { op: o.name, side, use: 0, danger: 0, w: 0, pw: 0, by: [] });
        e.use += share * perf * weight;
        e.danger += Math.sqrt(share) * Math.pow(perf, 1.5) * wf * weight;
        e.w += share; e.pw += share * perf;
        e.by.push({ player: p.name, share, kd: o.deaths ? o.kills / o.deaths : o.kills, usual: pkd, perf, rounds: o.rounds });
      }
    }
    return Object.values(by).map(e => { e.perf = e.w ? e.pw / e.w : 1; e.by.sort((a, b) => b.share - a.share); delete e.w; delete e.pw; return e; });
  }

  const strong = e => e.perf >= 0.97;
  // The facts behind a pick, and a short label for why it is the pick.
  function stat(e) {
    const top = e.by[0];
    const who = top ? `${top.player} plays it ${Math.round(top.share * 100)}% of ${e.side === 'atk' ? 'attack' : 'defense'} rounds with a ${top.kd.toFixed(2)} K/D (usual ${top.usual.toFixed(2)})` : '';
    const more = e.by.length > 1 ? `, and ${e.by.length - 1} more of them play it too` : '';
    return `${who}${more}.`;
  }
  function tag(e, mode) {
    if (!strong(e)) return 'Best left';
    return mode === 'win' ? 'Likely switch' : mode === 'loss' ? 'Most dangerous left' : 'Top threat';
  }
  // Prefer operators they do at least as well on as usual; fall back to the rest only when none are left.
  function pick(list, banned, key) {
    const open = list.filter(e => !banned.includes(e.op)).sort((a, b) => b[key] - a[key]);
    // Below this, banning it only moves them onto something they play better.
    return open.find(strong) || open.find(e => e.perf >= 0.85) || null;
  }
  const node = (e, mode) => e ? { op: e.op, side: e.side, tag: tag(e, mode), stat: stat(e), strong: strong(e), players: e.by.map(b => b.player) } : null;

  // One half (three rounds before the swap). side is the side the ENEMY plays: 'atk' when you defend.
  function half(enemies, side) {
    const list = pool(enemies, side);
    if (!list.length) return { side, empty: true };
    const r1 = pick(list, [], 'danger');
    const after = (banned, res) => pick(list, banned, res === 'win' ? 'use' : 'danger');
    const r2w = after([r1.op], 'win'), r2l = after([r1.op], 'loss');
    // Round 3: ra is how round 1 went, rb how round 2 went.
    const path = (ra, rb) => { const b2 = after([r1.op], ra); const banned = [r1.op].concat(b2 ? [b2.op] : []); return node(after(banned, rb), rb); };
    return {
      side,
      r1: node(r1, 'first'),
      r2: { win: node(r2w, 'win'), loss: node(r2l, 'loss') },
      r3: { ww: path('win', 'win'), wl: path('win', 'loss'), lw: path('loss', 'win'), ll: path('loss', 'loss') },
      known: list.length
    };
  }

  // enemies: [{ name, ops: [...], board, threat }]. first: the side YOU play first, 'def' or 'atk'.
  function plan(enemies, first) {
    const youDef = half(enemies, 'atk'), youAtk = half(enemies, 'def');
    return first === 'atk' ? [Object.assign(youAtk, { you: 'atk' }), Object.assign(youDef, { you: 'def' })] : [Object.assign(youDef, { you: 'def' }), Object.assign(youAtk, { you: 'atk' })];
  }

  window.TFBans = { plan, pool };
})();
