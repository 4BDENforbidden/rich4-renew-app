import type { Game } from '../core/game';
import { cardDef, cardName, handStacks } from '../core/modules/cards';
import type { OptionIcon } from '../core/types';
import type { SpriteBank } from './sprites';
import { audio } from './audio';
import './inventory.css';

type Kind = 'card' | 'tool';

export class Inventory {
  private readonly el = document.createElement('div');
  private key = '';
  private seat = -1;

  constructor(private shell: HTMLElement, private game: Game, private bank: SpriteBank, use: (kind: Kind, id: number) => void) {
    this.el.className = 'inventory';
    this.el.onclick = e => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!b || b.disabled) return;
      audio.ui('click');
      use(b.dataset.kind as Kind, Number(b.dataset.id));
    };
    this.el.onwheel = e => {
      const list = (e.target as Element).closest('.inv-list');
      if (list && Math.abs(e.deltaY) > Math.abs(e.deltaX)) list.scrollLeft += e.deltaY;
    };
    shell.append(this.el);
  }

  refresh(mine?: ReadonlySet<number>) {
    const g = this.game;
    // A network player always sees their own hand. In pass-and-play keep the last human's during AI turns.
    const local = g.players.filter(p => (mine ? mine.has(p.id) : p.human) && !g.isOut(p));
    const p = local.find(q => q.id === g.current) ?? local.find(q => q.id === this.seat) ?? local[0];
    this.shell.classList.toggle('with-hand', !!p);
    this.el.hidden = !p;
    if (!p) return;
    this.seat = p.id;
    const key = JSON.stringify([p.id, p.cards, p.tools, p.traffic, p.bankrupt]);
    if (key === this.key) return;
    this.key = key;
    const lane = (label: string) => {
      const section = document.createElement('section');
      section.innerHTML = `<strong>${label}</strong><div class="inv-list"></div>`;
      return section;
    };
    const cards = lane('卡片'), tools = lane('道具');
    const item = (kind: Kind, id: number, label: string, icon: OptionIcon, n: number, hint?: string, passive = false) => {
      const b = document.createElement('button');
      b.dataset.kind = kind;
      b.dataset.id = String(id);
      b.disabled = passive || p.bankrupt;
      b.title = [label, hint, passive ? '自動使用' : ''].filter(Boolean).join(' · ');
      const pic = this.bank.art(icon.archive, icon.id, icon.frame);
      b.innerHTML = `${pic ? `<img alt="" src="${pic.src}">` : ''}<span>${label}</span>${n > 1 ? `<b>×${n}</b>` : ''}${passive ? '<i>自動</i>' : ''}`;
      (kind === 'card' ? cards : tools).lastElementChild!.append(b);
    };
    for (const { id, n } of handStacks(p.cards, Infinity)) {
      const def = cardDef(id);
      item('card', id, cardName(id), { archive: 'Data', id: 570 + id }, n, g.rules?.cardText?.(g, p, id) ?? def?.text, def?.passive);
    }
    for (const o of g.tools.heldOptions(p)) item('tool', o.value, o.label, o.icon!, p.tools[o.value - 1], o.hint);
    this.el.replaceChildren(cards, tools);
  }
}
