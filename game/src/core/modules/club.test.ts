import { describe, expect, it } from 'vitest';
import { pack } from '../date';
import type { Flow } from '../flow';
import { Game } from '../game';
import { loadGame, saveGame } from '../save';
import { DAY_LIMITS, type Answer, type Step } from '../types';
import { casinoMenu, horseRace } from './club';

// A ring of empty road squares so these tests work without the local art and maps.
function game(seed = 1, days = 0) {
  const nodes = Array.from({ length: 24 }, (_, i) => ({
    id: i + 1, x: i * 10, y: 0, adjacent: [(i + 23) % 24 + 1, (i + 1) % 24 + 1, 0, 0],
    ref: 0, aux: 0, event: 0, oneWay: 0, noDrop: false,
  }));
  const g = new Game({
    mapId: 1, players: [0, 1, 2, 3, 4, 5].map(character => ({ character, human: true })),
    fundIndex: 1, traffic: 0, landLimitIndex: 0, daysLimitIndex: DAY_LIMITS.indexOf(days), victoryIndex: 0, startDate: pack(2026, 1, 1), seed,
  }, { name: '環道', mapId: 1, nodes, lands: [], facilities: [], companies: [], landscapes: [] });
  for (const p of g.players) { p.whoPlays = 1; p.placed = true; p.node = p.id + 2; p.lastNode = p.node - 1; }
  return g;
}

function run(flow: Flow, ...answers: Answer[]) {
  const steps: Step[] = [];
  for (let r = flow.next(); !r.done; r = flow.next('ask' in r.value ? answers.shift() : undefined)) steps.push(r.value);
  return steps;
}

describe('ticket sales near the end of a game', () => {
  it('does not charge for a day 100 race in a 91-day game, even after a reload', () => {
    const g = game(1, 91);
    g.daysElapsed = 90;
    const copy = loadGame(saveGame(g)), p = copy.players[0], cash = p.cash;
    run(casinoMenu(copy, p), { game: 'race', stake: 2000, pick: 0 });
    expect(p.cash).toBe(cash);
    expect(p.horseTicket).toBeUndefined();
  });

  it('runs a final-day race before choosing the winner', () => {
    const g = game(1, 60);
    g.daysElapsed = 59;
    for (const p of g.players) run(casinoMenu(g, p), { game: 'race', stake: 500, pick: p.id });
    const events = run(g.dailySettlement());
    expect(events.filter(s => s.t === 'fx' && s.kind === 'horse-race')).toHaveLength(1);
    expect(g.players[g.over!.winner].cash).toBe(102000);
    expect(g.players.every(p => !p.horseTicket)).toBe(true);
  });

  it('only sells lottery tickets for a draw before the victory check, including across a leap month', () => {
    const g = game(1, 60), p = g.players[0], cash = p.cash;
    g.date = pack(2028, 2, 29);
    g.daysElapsed = 45; // The 15th falls on the final settlement, after the game has finished.
    expect(run(g.places.lotteryStop(p), 1).some(s => s.t === 'lottery')).toBe(false);
    expect([p.cash, g.lotteryPool]).toEqual([cash, 0]);
    g.daysElapsed = 44;
    run(g.places.lotteryStop(p), 1);
    expect([p.cash, g.lotteryPool]).toEqual([cash - 1000, 1000]);
    for (let i = 0; i < 14; i++) run(g.dailySettlement());
    expect(run(g.dailySettlement()).some(s => s.t === 'fx' && s.kind === 'lottery-draw')).toBe(true);
  });

  it('observes a voted end date and keeps mixed-version rooms in sync', () => {
    const g = game(), p = g.players[0];
    g.settings.party = true;
    g.date = pack(2026, 1, 15);
    run(g.settleVoted('days'));
    expect(g.settleDay).toBe(10);
    run(g.places.lotteryStop(p), 1);
    expect(g.lotteryPool).toBe(0);
    g.settings.level = '1.9.0';
    run(g.places.lotteryStop(p), 1);
    expect(g.lotteryPool).toBe(1000);
  });
});

describe('casino square', () => {
  it('rejects unaffordable, malformed and stale bets without using the daily allowance', () => {
    const g = game(), p = g.players[0];
    p.cash = 200;
    const play = (a: Answer) => run(casinoMenu(g, p), a);
    play(-1);
    play({ game: 'race', pick: 6, stake: 200 });
    for (const stake of [-200, 0, 1.5, NaN, Infinity, 201]) play({ game: 'race', pick: 0, stake });
    play({ game: 'roulette', pick: 46, stake: 200 });
    play({ game: 'blackjack', pick: 0, stake: 500 });
    const f = casinoMenu(g, p);
    f.next();
    g.daysElapsed++;
    f.next({ game: 'race', pick: 0, stake: 200 });
    expect([p.cash, p.bank, p.horseTicket, p.rouletteDay, p.blackjackDay]).toEqual([200, 100000, undefined, undefined, undefined]);
  });

  it('accepts whole cash amounts from one through the full balance, without using the bank', () => {
    const g = game(), p = g.players[0];
    run(casinoMenu(g, p), { game: 'roulette', pick: 0, stake: 1 });
    expect(Math.abs(p.cash - 100000)).toBe(1);
    const cash = p.cash;
    const round = run(casinoMenu(g, p), { game: 'blackjack', pick: 0, stake: 4321 }, 'stand');
    expect(round[1]).toMatchObject({ t: 'blackjack', stake: 4321 });
    expect(round.at(-1)).toMatchObject({ data: { result: { net: p.cash - cash } } });
    p.cash = 7281;
    const stake = p.cash;
    run(casinoMenu(g, p), { game: 'race', pick: 3, stake });
    expect(p.horseTicket).toEqual({ day: 10, horse: 3, stake });
    expect([p.cash, p.bank]).toEqual([0, 100000]);
  });

  it('plays one round per table per day, identically on two clients, without consuming dice rolls', () => {
    const g = game(), other = loadGame(saveGame(g)), seed = g.rng.seed;
    const play = (x: Game) => {
      const p = x.players[0];
      const wheel = () => run(casinoMenu(x, p), { game: 'roulette', pick: 0, stake: 500 });
      const bj = () => run(casinoMenu(x, p), { game: 'blackjack', pick: 0, stake: 1000 }, 'double');
      const first = wheel();
      expect(Math.abs(p.cash - 100000)).toBe(500);
      const cash = p.cash, second = bj();
      expect(second[1]).toMatchObject({ t: 'blackjack', canDouble: true });
      expect(second.at(-1)).toMatchObject({ t: 'fx', kind: 'blackjack-result', data: { result: { doubled: true, net: p.cash - cash } } });
      expect(wheel()).toHaveLength(1);
      expect(bj()).toHaveLength(1);
      x.daysElapsed++;
      expect(wheel()).toHaveLength(2);
      expect(x.rng.seed).toBe(seed);
      return [first, second, p.cash];
    };
    expect(play(g)).toEqual(play(other));
  });

  it('accepts 10000 but refuses 10001 at every table, without spending cash or using the daily play', () => {
    for (const kind of ['roulette', 'blackjack', 'race'] as const) {
      const g = game(), p = g.players[0];
      const bet = (stake: number) => run(casinoMenu(g, p), { game: kind, pick: 0, stake }, 'stand');
      bet(10001);
      expect([p.cash, p.rouletteDay, p.blackjackDay, p.horseTicket]).toEqual([100000, undefined, undefined, undefined]);
      expect(bet(10000).length).toBeGreaterThan(1);
    }
  });

  it('counts a blackjack double toward the same 10000 ceiling', () => {
    for (const stake of [5000, 5001]) {
      const g = game(), p = g.players[0];
      const steps = run(casinoMenu(g, p), { game: 'blackjack', pick: 0, stake }, 'double');
      expect(steps[1]).toMatchObject({ t: 'blackjack', canDouble: stake === 5000 });
      expect(steps.at(-1)).toMatchObject({ data: { result: { moves: [stake === 5000 ? 'double' : 'stand'], net: p.cash - 100000 } } });
    }
  });

  it('only offers a human player a bet when stopping on a marked square', () => {
    for (const steps of [1, 2]) {
      const g = game(), p = g.players[0];
      for (const o of g.objects.slots) o.node = 0;
      g.board.specials = { 3: 'club' };
      g.tools.remoteDice = steps;
      const events = run(g.playerTurn(p), { dice: 1 }, { game: 'race', stake: 10000, pick: 2 });
      expect(events.some(s => s.t === 'casino-menu')).toBe(steps === 1);
      expect(p.cash).toBe(steps === 1 ? 90000 : 100000);
      p.node = 3;
      p.autopilot = true;
      expect(run(g.land(p)).some(s => s.t === 'casino-menu')).toBe(false);
    }
  });

  it('disallows doubling with no money left and stands on timeout', () => {
    for (const a of ['double', -1] as const) {
      const g = game(), p = g.players[0];
      p.cash = 200;
      const steps = run(casinoMenu(g, p), { game: 'blackjack', pick: 0, stake: 200 }, a);
      expect(steps[1]).toMatchObject({ t: 'blackjack', canDouble: false });
      expect(steps.at(-1)).toMatchObject({ data: { result: { moves: ['stand'], net: p.cash - 200 } } });
      expect(p.cash).toBeGreaterThanOrEqual(0);
    }
  });

  it('returns the stake and removes a later ticket when the time machine rewinds a purchase', () => {
    const g = game(), p = g.players[0];
    g.tools.storeState(p);
    run(casinoMenu(g, p), { game: 'race', pick: 2, stake: 500 });
    expect(p.cash).toBe(99500);
    g.tools.restoreState(p);
    expect(p.cash).toBe(100000);
    expect(p.horseTicket).toBeUndefined();
  });

  it('holds one ticket per player across saves, pays one winner on day 10 and opens day 20', () => {
    const g = game();
    for (const p of g.players) {
      run(casinoMenu(g, p), { game: 'race', stake: 500, pick: p.id });
      run(casinoMenu(g, p), { game: 'race', stake: 1000, pick: 0 });
      expect(p.cash).toBe(99500);
    }
    g.daysElapsed = 8;
    expect(run(g.dailySettlement()).some(s => s.t === 'fx' && s.kind === 'horse-race')).toBe(false);
    const copy = loadGame(saveGame(g));
    const race = (x: Game) => run(x.dailySettlement()).filter(s => s.t === 'fx' && s.kind === 'horse-race');
    const events = race(g);
    expect(events).toHaveLength(1);
    expect(race(copy)).toEqual(events);
    expect(g.players.map(p => p.cash).sort((a, b) => b - a)).toEqual([102000, 99500, 99500, 99500, 99500, 99500]);
    expect(g.players.every(p => !p.horseTicket)).toBe(true);
    expect(run(horseRace(g))).toEqual([]);
    run(casinoMenu(g, g.players[0]), { game: 'race', stake: 500, pick: 3 });
    expect(g.players[0].horseTicket).toEqual({ day: 20, horse: 3, stake: 500 });
  });
});

describe('one-tap inventory', () => {
  it('plays from the turn prompt, returning there after a cancelled target or a passive or missing card', () => {
    const g = game(), p = g.players[0];
    p.cards = [20, 14, 1, 1];
    const f = g.playerTurn(p);
    const question = (answer?: Answer) => {
      let r = f.next(answer);
      while (!r.done && !('ask' in r.value)) r = f.next();
      return r.value;
    };
    expect(question()).toMatchObject({ t: 'turn' });
    expect(question({ action: 'casino' } as unknown as Answer)).toMatchObject({ t: 'turn' });
    expect(question({ action: 'card', id: 14 })).toMatchObject({ t: 'pick-map' });
    expect(question(-1)).toMatchObject({ t: 'turn' });
    for (const id of [20, 5, 1]) expect(question({ action: 'card', id })).toMatchObject({ t: 'turn' });
    expect(p.cards).toEqual([20, 14, 1]);
    expect(question({ action: 'tool', id: 8 })).toMatchObject({ t: 'choose', screen: 'remote-dice' });
    expect(question(-1)).toMatchObject({ t: 'turn' });
    expect(p.tools[7]).toBe(1);
    expect(run(g.tools.humanUse(p, [8], 8))).toEqual([]);
    expect(run(g.tools.humanUse(p, [], 8), 4).at(-1)).toMatchObject({ t: 'fx', kind: 'remote-dice', data: { value: 4 } });
    expect(p.tools[7]).toBe(0);
  });
});
