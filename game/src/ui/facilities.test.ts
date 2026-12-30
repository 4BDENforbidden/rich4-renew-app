import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBoard, SAIL_BAY } from '../core/board';
import { pack } from '../core/date';
import { SECURITIES_CENTER } from '../core/facilities';
import { Game } from '../core/game';
import { loadGame, saveGame } from '../core/save';
import { DAY_LIMITS, DEFAULT_PRICE_INTERVAL_INDEX, PRICE_INTERVALS, type Answer, type Step } from '../core/types';
import { facilityEffect, facilityName } from './facilities';
import { describe as info } from './map-info';

const board = parseBoard(JSON.parse(readFileSync(new URL('./maps/sail-bay.json', import.meta.url), 'utf8')));
function game(coop = false, priceIntervalIndex?: number) {
  const g = new Game({
    mapId: SAIL_BAY, players: [0, 1, 2].map(character => ({ character, human: !coop || character < 2 })),
    party: true, priceIntervalIndex, coop: coop || undefined, fundIndex: 1, traffic: 0, landLimitIndex: 0, daysLimitIndex: DAY_LIMITS.indexOf(60),
    victoryIndex: 0, startDate: pack(2026, 1, 1), seed: 42,
  }, board);
  for (const p of g.players) p.whoPlays = p.human ? 1 : 2;
  g.board.facilities[0].owner = 1;
  return g;
}

function choose(flow: Generator<Step, unknown, Answer>, type: number) {
  const steps: Step[] = [];
  for (let r = flow.next(); !r.done; r = flow.next(r.value.t === 'facility-type' ? type : undefined)) steps.push(r.value);
  expect(steps.some(s => s.t === 'facility-type')).toBe(true);
}

describe('scheduled price index', () => {
  it('settles each ten-day period at its own rate, including day 60', () => {
    const g = game(false, DEFAULT_PRICE_INTERVAL_INDEX);
    const f = g.board.facilities[0];
    choose(g.buildEmptyPlot(g.players[0], f), SECURITIES_CENTER);
    for (const p of g.players) p.bank = 1_000_000;
    for (let day = 1; day <= 60; day++) {
      const index = Math.ceil(day / 10);
      expect(g.priceIndex).toBe(index);
      expect(facilityEffect(g, f.type)).toContain(`${100 * index} 元`);
      const fees = [...g.dailySettlement()].filter(s => s.t === 'pay' && s.reason === '證券中心管理費');
      expect(fees.map(s => s.t === 'pay' && s.amount)).toEqual([100 * index, 100 * index]);
    }
    expect(g.over).toBeTruthy();
    expect(g.priceIndex).toBe(6);
  });

  it('scales prices, construction, rent and management fees but keeps lottery tickets fixed after loading', () => {
    const initial = game(false, PRICE_INTERVALS.indexOf(3));
    for (let i = 0; i < 3; i++) [...initial.dailySettlement()];
    const g = loadGame(saveGame(initial)), p = g.players[1], l = g.board.lands[0], f = g.board.facilities[1];
    expect([g.priceInterval, g.priceIndex, g.managementFee]).toEqual([3, 2, 200]);
    g.current = 1;
    const lottery = g.places.lotteryStop(p), cash = p.cash;
    expect(lottery.next().value).toMatchObject({ t: 'lottery', price: 1000 });
    lottery.next(1);
    expect(p.cash).toBe(cash - 1000);
    expect(g.landOnFacility(p, f).next().value).toMatchObject({ kind: 'buy-facility', price: f.price * 2 });
    f.owner = 2;
    expect(g.landOnFacility(p, f).next().value).toMatchObject({ t: 'facility-type', price: f.price * 2 });
    const purchase = g.landOnLot(p, l);
    expect(purchase.next().value).toMatchObject({ kind: 'buy-land', price: l.price * 2 });
    expect(info(g, l, () => undefined)!.lines).toContain(`$${l.price * 2}`);
    purchase.next(true);
    expect(p.cash).toBe(cash - 1000 - l.price * 2);
    const build = g.landOnLot(p, l);
    expect(build.next().value).toMatchObject({ price: l.perLevel * 2 });
    build.next(true);
    expect(p.cash).toBe(cash - 1000 - (l.price + l.perLevel) * 2);
    Object.assign(l, { owner: 1, level: 1 });
    expect([...g.landOnLot(p, l)]).toContainEqual(expect.objectContaining({ t: 'pay', from: 1, to: 0, amount: l.tolls[1] * 2 }));
    expect(info(g, l, () => undefined)!.lines).toContain(`$${l.tolls[1] * 2}`);
    l.chain = true;
    expect(g.calcToll(1, null)).toBe(4000);
    for (let i = 0; i < 3; i++) [...g.dailySettlement()];
    expect(g.calcToll(1, null)).toBe(6000);
  });
});

describe('2×2 facilities', () => {
  it('shows the same effects at construction and on the board, and distinguishes empty owned plots', () => {
    const g = game(), f = g.board.facilities[0];
    const lines = () => info(g, f, () => undefined)!.lines.join('');
    expect(lines()).toContain('空  地');
    expect(g.facilityChoices).toEqual([0, 1, 2, 3, 4, SECURITIES_CENTER]);
    for (const type of g.facilityChoices) {
      Object.assign(f, { type, level: 1 });
      expect(lines()).toContain(facilityName(g, type));
      expect(lines()).toContain(facilityEffect(g, type).replaceAll('，', ''));
    }
    expect(lines()).toContain('100 元');
  });

  it('charges only once per opponent at day end, including on the final day after a save', () => {
    const g = game(), f = g.board.facilities[0], [owner, guest] = g.players;
    const cash = owner.cash, bank = owner.bank;
    choose(g.landOnFacility(owner, f), SECURITIES_CENTER);
    expect(owner.cash).toBe(cash - f.price);
    expect(g.freeUpgrade(4001)).toBe(-1);
    expect([...g.landOnFacility(guest, f)]).toEqual([]);
    const fees = [...g.dailySettlement()].filter(s => s.t === 'pay');
    expect(fees.map(s => [s.from, s.to, s.amount, s.quiet])).toEqual([[1, 0, 100, true], [2, 0, 100, true]]);
    expect(owner.bank).toBe(bank + 200);
    const restored = loadGame(saveGame(g));
    restored.daysElapsed = 59;
    expect([...restored.dailySettlement()].filter(s => s.t === 'pay')).toHaveLength(2);
    expect(restored.players[0].bank).toBe(bank + 400);
    expect(restored.over?.winner).toBe(owner.id);
  });

  it('stacks active centers, skips sealed or demolished ones and never forces a sale', () => {
    const g = game(), [owner, poor, rich] = g.players;
    for (const f of g.board.facilities) Object.assign(f, { type: SECURITIES_CENTER, owner: 1, level: 1 });
    g.board.facilities[2].tmpState = 0x11;
    g.board.facilities[3].level = 0;
    g.priceIndex = 3;
    Object.assign(poor, { cash: 30, bank: 15 });
    g.stocks.holding(1, 0).shares = 500;
    const bank = owner.bank, cash = rich.cash;
    const events = [...g.dailySettlement()];
    expect(events.some(s => 'ask' in s)).toBe(false);
    expect(owner.bank).toBe(bank + 245);
    expect(rich.cash).toBe(cash - 200);
    expect([poor.cash, poor.bank, poor.bankrupt, g.stocks.holding(1, 0).shares]).toEqual([0, 0, false, 500]);
  });

  it('honors the new owner, team membership and elimination', () => {
    const g = game(true), f = g.board.facilities[0];
    choose(g.buildEmptyPlot(g.players[0], f), SECURITIES_CENTER);
    const payments = () => [...g.dailySettlement()].filter(s => s.t === 'pay').map(s => [s.from, s.to]);
    expect(payments()).toEqual([[2, 0]]);
    f.owner = 3;
    g.players[1].bankrupt = true;
    expect(payments()).toEqual([[0, 2]]);
    f.owner = 0;
    expect(payments()).toEqual([]);
  });

  it('allows remodeling into a one-level center but rejects a reserved hall ID', () => {
    const g = game(), p = g.players[0], f = g.board.facilities[0];
    p.node = 6;
    p.cards = [7];
    Object.assign(f, { type: 2, level: 5 });
    choose(g.cards.humanUse(p, 7), 5);
    expect([f.type, f.level, p.cards.length]).toEqual([2, 5, 1]);
    choose(g.cards.humanUse(p, 7), SECURITIES_CENTER);
    expect([f.type, f.level, p.cards.length]).toEqual([SECURITIES_CENTER, 1, 0]);
  });
});
