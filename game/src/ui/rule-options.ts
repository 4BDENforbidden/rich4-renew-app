/**
 * The game's rule options as the new-game screen shows them (main.ts newGame), shared with 派對模式's room (party.ts,
 * issue #31): the values index core/types.ts FUNDS, LAND_LIMIT_MONTHS, DAY_LIMITS and VICTORY_MULTIPLES.
 */
import { PRICE_INTERVALS } from '../core/types';

export const PRICE_HINT = '物價指數每期加 1，樂透票價不變';

export const RULE_ITEMS = {
  fundIndex: ['30萬', '20萬', '10萬', '5萬', '3萬', '1萬', '15萬'],
  traffic: ['步行', '機車', '汽車'],
  landLimitIndex: ['無限期', '二年', '一年', '六個月', '三個月', '一個月'],
  daysLimitIndex: ['無限', '二年', '一年', '六個月', '三個月', '一個月', '60 天'],
  priceIntervalIndex: PRICE_INTERVALS.map(n => `${n} 天`),
  victoryIndex: ['無限', '100倍', '50倍', '10倍', '5倍', '3倍'],
} as const;

export const RULE_LABELS: Record<keyof typeof RULE_ITEMS, string> = {
  fundIndex: '總資金', traffic: '行進方式', landLimitIndex: '土地權限', daysLimitIndex: '遊戲時間', priceIntervalIndex: '漲價間隔', victoryIndex: '勝利條件',
};

/** 三帆灣 defaults to 10萬, 60 days and fast pace. The host can edit every option. */
export const BAY_DEFAULTS = { fundIndex: 2, daysLimitIndex: 6, pace: 2, victoryIndex: 0, realtime: 0 } as const;
