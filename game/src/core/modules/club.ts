/** The casino square plays against the house. Only decisions travel over the network. */
import { ask, type Flow } from '../flow';
import type { Game } from '../game';
import { FINALE_CHIP } from '../chips';
import { daySeed, Rng } from '../rng';
import type { Player } from '../types';
import * as C from './casino';

export const MAX_STAKE = 10000;
export const HORSES = ['赤焰', '追風', '飛雪', '夜星', '金閃', '青雲'];
export const RACE_DAYS = 10;
export const RACE_RETURN = 5;
export const nextRace = (day: number) => day + RACE_DAYS - day % RACE_DAYS;
export const BETS: C.RouletteBet[] = [
  { kind: 'red' }, { kind: 'black' }, { kind: 'odd' }, { kind: 'even' }, { kind: 'low' }, { kind: 'high' },
  ...[1, 2, 3].map(n => ({ kind: 'dozen' as const, n })),
  ...Array.from({ length: 37 }, (_, n) => ({ kind: 'number' as const, n })),
];

export function* casinoMenu(g: Game, p: Player): Flow {
  if (p.bankrupt) { yield* g.say(p.id, '東山再起後才能進入賭場'); return; }
  const day = g.daysElapsed;
  const a = yield ask({ t: 'casino-menu', p: p.id, day });
  if (!a || typeof a !== 'object' || !('game' in a)) return;
  const { stake, pick } = a;
  // An open table can cross midnight or lose cash to another player in real time.
  if (day !== g.daysElapsed) { yield* g.say(p.id, '已經換日，請重新下注'); return; }
  if (!Number.isSafeInteger(stake) || stake <= 0 || stake > MAX_STAKE || !Number.isInteger(pick) || p.bankrupt) return;
  if (g.rules?.chipsOnly && stake % FINALE_CHIP) return;
  if (stake > p.cash) { yield* g.say(p.id, '現金不足'); return; }
  if (a.game === 'race') {
    const raceDay = nextRace(day);
    if (p.horseTicket || !HORSES[pick] || raceDay > g.ticketDeadline) return;
    p.horseTicket = { day: raceDay, horse: pick, stake };
    p.cash -= stake;
    yield* g.say(p.id, `買了 ${stake} 的馬票・${pick + 1} 號${HORSES[pick]}，第 ${raceDay} 天結束時開賽`);
    return;
  }
  // Separate streams keep bets independent of the dice, the order of play and one another.
  const seed = daySeed(g.settings.seed, day);
  if (a.game === 'roulette' && p.rouletteDay !== day && BETS[pick]) {
    p.rouletteDay = day;
    const result = C.playRoulette(new Rng(daySeed(seed, 2 * p.id)), stake, BETS[pick]);
    p.cash += result.net;
    yield { t: 'fx', kind: 'croulette-result', p: p.id, data: { result, stake, got: stake + result.net, pool: -1,
      text: `${g.name(p.id)}・輪盤 ${C.tableLine(result)}（${result.net > 0 ? '+' : ''}${result.net}）` } };
  } else if (a.game === 'blackjack' && p.blackjackDay !== day) {
    p.blackjackDay = day;
    p.cash -= stake;
    const table = C.bjDeal(new Rng(daySeed(seed, 2 * p.id + 1)));
    const moves: C.BjMove[] = [];
    while (!table.done) {
      const canDouble = table.player.length === 2 && stake * 2 <= MAX_STAKE && p.cash >= stake;
      const answer = yield ask({ t: 'blackjack', p: p.id, stake, player: [...table.player], up: table.dealer[0], canDouble });
      const move = answer === 'double' && canDouble && p.cash >= stake ? 'double' : answer === 'hit' ? 'hit' : 'stand';
      if (move === 'double') p.cash -= stake;
      moves.push(move);
      C.bjMove(table, move);
    }
    const result = C.bjSettle(table, stake, moves);
    p.cash += stake * (table.doubled ? 2 : 1) + result.net;
    yield { t: 'fx', kind: 'blackjack-result', p: p.id, data: { result,
      text: `${g.name(p.id)}・黑傑克 ${C.tableLine(result)}（${result.net > 0 ? '+' : ''}${result.net}）` } };
  }
}

/** Called once for the whole board (or world), before the day's victory check. */
export function* horseRace(g: Game): Flow {
  const day = g.daysElapsed;
  if (day % RACE_DAYS) return;
  const entrants = g.players.filter(p => p.horseTicket?.day === day);
  if (!entrants.length) return;
  const rng = new Rng(daySeed(g.settings.seed ^ 0x52414345, day));
  const winner = rng.below(HORSES.length);
  const tickets = entrants.map(p => {
    const { horse, stake } = p.horseTicket!;
    delete p.horseTicket;
    const paid = !p.bankrupt && horse === winner ? stake * RACE_RETURN : 0;
    p.cash += paid;
    return { p: p.id, horse, paid };
  });
  const text = [`第 ${day} 天賽馬・${winner + 1} 號${HORSES[winner]}奪冠`,
    ...tickets.map(t => `${g.name(t.p)} ${t.paid ? `領取 ${t.paid}` : '未獲獎'}`)].join('\n');
  yield { t: 'fx', kind: 'horse-race', data: { day, winner, tickets, text } };
}
