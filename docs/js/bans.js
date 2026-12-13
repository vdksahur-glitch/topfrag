/* Topfrag website: round-by-round ban plan.
   Ranked bans one operator per team before every round. Bans stack until halftime and reset when sides swap.
   So the plan is a short tree per half: what to ban first, then what to ban after you win or lose each round.
   Scores follow the same idea as the overlay's ban advice: how much each enemy plays an operator, how well
   they do on it compared with their own K/D, and how dangerous that player is overall. */
(function () {
  'use strict';
  const TF = window.TF;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Every operator the enemy team plays on one side, with two scores:
  //   use:    how much they lean on it (they fall back to it after losing a round)
  //   danger: how much damage they do with it (ban this when it is beating you)
  function pool(enemies, allies, side) {
    const by = {};
    for (const p of enemies || []) {
      const ops = (p && p.ops || []).filter(o => o.side === side);
      const total = ops.reduce((a, o) => a + o.rounds, 0);
      if (!total) continue;
      const b = p.board && p.board.played ? p.board : null;
      const pkd = b ? Math.max(0.5, TF.kdAdj(b.kills, b.deaths)) : 1;
      const weight = 0.5 + (p.threat == null ? 40 : p.threat) / 100;
      for (const o of ops) {
        if (o.rounds < 5) continue;
        const share = o.rounds / total;
        const okd = (o.kills + 10 * pkd) / (o.deaths + 10);
        const perf = clamp(okd / pkd, 0.6, 1.6);
        const wf = o.winPct == null ? 1 : 0.8 + 0.4 * clamp(o.winPct / 100, 0, 1);
        const key = TF.fold(o.name);
        const e = by[key] || (by[key] = { op: o.name, side, use: 0, danger: 0, by: [] });
        e.use += share * weight;
        e.danger += Math.pow(share, 0.8) * perf * wf * weight;
        e.by.push({ player: p.name, share, kd: okd, rounds: o.rounds });
      }
    }
    // Operators your own team plays a lot cost you too when banned, so they rank a little lower.
    const ally = {};
    for (const p of allies || []) {
      const ops = (p && p.ops || []).filter(o => o.side === side), total = ops.reduce((a, o) => a + o.rounds, 0);
      if (total) for (const o of ops) { const k = TF.fold(o.name); ally[k] = (ally[k] || 0) + o.rounds / total; }
    }
    return Object.entries(by).map(([k, e]) => {
      const pen = 1 - Math.min(0.6, 0.5 * (ally[k] || 0));
      e.use *= pen; e.danger *= pen; e.allyUse = ally[k] || 0;
      e.by.sort((a, b) => b.share - a.share);
      return e;
    });
  }

  function why(e, mode) {
    const top = e.by[0];
    const who = top ? `${top.player} plays it ${Math.round(top.share * 100)}% of ${e.side === 'atk' ? 'attack' : 'defense'} rounds with a ${top.kd.toFixed(2)} K/D` : '';
    const more = e.by.length > 1 ? `, and ${e.by.length - 1} more of them play it too` : '';
    const lead = mode === 'win' ? 'Their next most-played pick, so it takes away what they switch to'
      : mode === 'loss' ? 'Their most dangerous pick still open'
      : 'Their biggest threat on this side';
    return `${lead}. ${who}${more}.` + (e.allyUse >= 0.25 ? ' Your team plays it as well.' : '');
  }
  const pick = (list, banned, key) => list.filter(e => !banned.includes(e.op)).sort((a, b) => b[key] - a[key])[0] || null;
  const node = (e, mode) => e ? { op: e.op, side: e.side, why: why(e, mode), players: e.by.map(b => b.player) } : null;

  // One half (three rounds before the swap). side is the side the ENEMY plays: 'atk' when you defend.
  function half(enemies, allies, side) {
    const list = pool(enemies, allies, side);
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

  // enemies/allies: [{ name, ops: [...], board, threat }]. first: the side YOU play first, 'def' or 'atk'.
  function plan(enemies, allies, first) {
    const youDef = half(enemies, allies, 'atk'), youAtk = half(enemies, allies, 'def');
    return first === 'atk' ? [Object.assign(youAtk, { you: 'atk' }), Object.assign(youDef, { you: 'def' })] : [Object.assign(youDef, { you: 'def' }), Object.assign(youAtk, { you: 'atk' })];
  }

  window.TFBans = { plan, pool };
})();
