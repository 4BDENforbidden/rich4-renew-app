import { BETS, HORSES, MAX_STAKE, nextRace, RACE_DAYS, RACE_RETURN } from '../../core/modules/club';
import { FINALE_CHIP } from '../../core/chips';
import { BET_NAMES, bjValue, cardText, RED, tableLine, type BlackjackResult } from '../../core/modules/casino';
import { audio } from '../audio';
import { chipMode, fmtMoney } from '../finale';
import { askScreens, fxScreens, type ScreenContext } from './registry';
import { esc, openScene, type Scene } from './place-scene';
import './club.css';

const games = { roulette: '輪盤賭', blackjack: '黑傑克', race: '賽馬' };
const quickStakes = [200, 500, 1000, 2000];
const colors = ['#ff7564', '#68d7ff', '#ffeede', '#c69aff', '#ffce43', '#63edba'];
const amount = (n: number) => fmtMoney(n, false);
const size = (portrait: boolean): [number, number] => portrait ? [500, 790] : [850, 510];
const panel = (s: Scene, html: string) => s.box('club', 0, 0, s.w, s.h, html);
const horse = (i: number) => `<strong style="color:${colors[i]}">♞</strong>${i + 1} 號 · ${HORSES[i]}`;
const betName = (i: number) => {
  const b = BETS[i];
  if (b.kind === 'number') return String(b.n);
  if (b.kind === 'dozen') return `${12 * b.n - 11}–${12 * b.n}`;
  return BET_NAMES[b.kind];
};

function cards(hand: number[], hidden = false) {
  return `<div class="club-cards">${hand.map(c => {
    const suit = cardText(c)[0];
    return `<b class="${'♥♦'.includes(suit) ? 'red' : ''}">${cardText(c).slice(1)}<i>${suit}</i></b>`;
  }).join('')}${hidden ? '<b class="back">◆</b>' : ''}<em>${bjValue(hand).total} 點</em></div>`;
}

function question(ctx: ScreenContext, draw: (s: Scene, answer: (v: unknown) => void) => void) {
  return new Promise(resolve => openScene(ctx, 'club-scene', size, s => draw(s, v => {
    audio.ui(v === -1 ? 'no' : 'yes');
    s.close();
    resolve(v);
  })));
}

askScreens['casino-menu'] = async (ctx, a) => {
  if (a.t !== 'casino-menu') return;
  const p = ctx.game.players[a.p], ticket = p.horseTicket;
  const raceDay = nextRace(a.day);
  const unit = chipMode() ? FINALE_CHIP : 1;
  const available = () => Math.floor(Math.min(p.cash, MAX_STAKE) / unit);
  let game: keyof typeof games = 'roulette', pick = 0;
  let entry = String(Math.min(quickStakes[0] / unit, available()));
  return question(ctx, (s, answer) => {
    const render = () => {
      const race = game === 'race', wheel = game === 'roulette';
      const closed = race && raceDay > ctx.game.ticketDeadline;
      const played = wheel ? p.rouletteDay === a.day : race ? closed || !!ticket : p.blackjackDay === a.day;
      const choices = wheel ? BETS.map((b, i) => {
        const color = b.kind === 'number' ? b.n === 0 ? 'zero' : RED.has(b.n) ? 'red' : 'black' : b.kind;
        return `<button class="${color}" data-pick="${i}" aria-pressed="${i === pick}">${betName(i)}</button>`;
      }) : [];
      const play = wheel ? `<div class="club-grid">${choices.slice(9).join('')}</div>
          <div class="club-out">${choices.slice(6, 9).join('')}${choices.slice(0, 6).join('')}</div>
          <p>紅黑、單雙、大小賠 1 倍，區間賠 2 倍，單號賠 35 倍。0 只中單號。</p>`
        : closed ? `<h2>本局賽馬已結束</h2><p>下一場在第 ${raceDay} 天，超過本局期限。</p>`
        : race ? `<h2>第 ${raceDay} 天結束時開賽 · 還有 ${raceDay - a.day} 天</h2>
          <div class="club-horses">${HORSES.map((_, i) => `<button data-pick="${i}" aria-pressed="${i === (ticket?.horse ?? pick)}"${ticket ? ' disabled' : ''}>${horse(i)}</button>`).join('')}</div>
          <p>每 ${RACE_DAYS} 天一場，每人限購一張。六匹馬勝率相同，猜中冠軍連本領回 ${RACE_RETURN} 倍。</p>`
        : `<div class="club-preview">${cards([25, 11])}</div><h2>比莊家更接近 21 點</h2>
          <p>超過 21 點就輸。莊家滿 17 點停牌，首兩張可加倍。<br>起手 21 點賠 1.5 倍，普通勝利賠 1 倍，平手退回本金。</p>`;
      const label = closed ? '已停售' : race && ticket ? `已購 · ${HORSES[ticket.horse]}` : played ? '今日已玩過'
        : race ? `買票 · ${HORSES[pick]}` : wheel ? `下注 · ${betName(pick)}` : '發牌';
      s.stage.replaceChildren();
      const box = panel(s, `<header><b>♣ 賭場</b><span>現金　${fmtMoney(p.cash)}</span><button data-exit>離開</button></header>
        <nav>${Object.entries(games).map(([id, name]) => `<button data-game="${id}" aria-pressed="${game === id}">${name}</button>`).join('')}</nav>
        <section>${play}</section>
        <footer><div>${quickStakes.map(n => `<button data-stake="${n}"${played || n > p.cash ? ' disabled' : ''}>${amount(n)}</button>`).join('')}
          <button data-max${played || !available() ? ' disabled' : ''}>最高</button></div>
          <label>金額<input data-amount inputmode="numeric" autocomplete="off" placeholder="輸入金額"${played ? ' disabled' : ''}></label>
          <button class="club-go" data-go></button></footer>
        <small>上限 ${amount(MAX_STAKE)} · ${race ? '購票即扣款，開賽自動派彩' : wheel ? '每日一局，只用現金' : '含加倍，每日一局'}</small>`);
      const input = box.querySelector<HTMLInputElement>('[data-amount]')!;
      const go = box.querySelector<HTMLButtonElement>('[data-go]')!;
      input.value = race && ticket ? String(ticket.stake / unit) : entry;
      const update = () => {
        const stake = /^\d+$/.test(input.value) ? Number(input.value) * unit : 0;
        const error = !Number.isSafeInteger(stake) || stake <= 0 ? '請輸入正整數' : stake > MAX_STAKE ? `上限 ${amount(MAX_STAKE)}` : stake > p.cash ? '現金不足' : '';
        go.disabled = played || !!error;
        go.textContent = played ? label : error || label;
        input.setAttribute('aria-invalid', String(!played && !!error));
        for (const b of box.querySelectorAll<HTMLButtonElement>('[data-stake]')) {
          b.setAttribute('aria-pressed', String(Number(b.dataset.stake) === stake));
        }
        return stake;
      };
      input.onfocus = () => input.select();
      input.oninput = () => { entry = input.value; update(); };
      update();
      box.onclick = e => {
        const btn = (e.target as Element).closest('button');
        if (!btn || btn.disabled) return;
        const d = btn.dataset;
        if ('exit' in d) return answer(-1);
        if ('go' in d) {
          const stake = update();
          if (!go.disabled) answer({ game, pick, stake });
          return;
        }
        if (d.game) { game = d.game as keyof typeof games; pick = 0; }
        if (d.pick) pick = Number(d.pick);
        if (d.stake || 'max' in d) entry = String(d.stake ? Number(d.stake) / unit : available());
        audio.ui('click');
        render();
      };
    };
    render();
  });
};

askScreens.blackjack = async (ctx, a) => {
  if (a.t !== 'blackjack') return;
  return question(ctx, (s, answer) => {
    const box = panel(s, `<header><b>♣ 黑傑克</b><span>下注　${fmtMoney(a.stake)}</span></header>
      <section><h2>莊家</h2>${cards([a.up], true)}<h2>你的手牌</h2>${cards(a.player)}</section>
      <nav><button data-move="hit">要牌</button><button data-move="stand">停牌</button>
        <button data-move="double"${a.canDouble ? '' : ' disabled'}>加倍</button></nav>`);
    box.onclick = e => {
      const move = (e.target as Element).closest('button')?.dataset.move;
      if (move) answer(move);
    };
  });
};

fxScreens['blackjack-result'] = async (ctx, fx) => {
  const r = fx.data!.result as BlackjackResult;
  const scene = openScene(ctx, 'club-scene', size, s => {
    panel(s, `<header><b>♣ 黑傑克</b><span>${esc(ctx.game.name(fx.p!))}　${r.net > 0 ? '+' : ''}${fmtMoney(r.net)}</span></header>
      <section><h2>莊家</h2>${cards(r.dealer)}<h2>玩家</h2>${cards(r.player)}</section>
      <h2>${tableLine(r)}</h2><small>點一下繼續</small>`);
  });
  await scene.wait(3500 / ctx.scale());
  scene.close();
};

fxScreens['horse-race'] = async (ctx, fx) => {
  const { day, winner, tickets } = fx.data as { day: number; winner: number; tickets: { p: number; horse: number; paid: number }[] };
  const scene = openScene(ctx, 'club-scene', size, s => {
    panel(s, `<header><b>♞ 賽馬</b><span>第 ${day} 天</span></header>
      <section class="club-race">${HORSES.map((name, i) => `<div><b>${i + 1} · ${name}</b>
        <span><i style="color:${colors[i]};--finish:${i === winner ? 100 : 91 - (i * 7 + day) % 20}%;--pace:${30 + (i * 13 + day) % 30}%">♞</i></span></div>`).join('')}</section>
      <div class="club-payout"><h2>${HORSES[winner]}奪冠！</h2>
      <p>${tickets.map(t => `${esc(ctx.game.name(t.p))}（${HORSES[t.horse]}）${t.paid ? '+' + fmtMoney(t.paid) : '未中'}`).join('　')}</p></div>`);
  });
  await scene.wait(5200 / ctx.scale());
  scene.close();
};
