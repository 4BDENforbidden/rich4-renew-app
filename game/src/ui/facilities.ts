import { CHANGAN_MAP } from '../core/changan';
import { CQ_FAC_NAMES, CQ_MAP } from '../core/chongqing';
import { SECURITIES_CENTER } from '../core/facilities';
import type { Game } from '../core/game';
import { jqRules } from '../core/jiqing';
import { JQ_FAC_NAMES, JQ_FAC_RULES } from '../core/modules/jq-data';
import { SHOP_RULES } from '../core/modules/kb-data';
import { plotKind } from '../core/plots';
import { QINGMING_MAP } from '../core/qingming';

export const CENTER_ART = new URL('./securities-center.svg', import.meta.url).href;
export const FACILITY_NAMES = ['公園', '旅館', '購物中心', '加油站', '研究所', '牛牛館', '二十一點館', '百家樂館', '德州撲克館', '炸金花館', '居酒屋', '陪酒店', '泡泡浴', '情人酒店', '宣傳站', '證券中心'];

export function facilityName(g: Game, type: number): string {
  if (g.settings.mapId === CQ_MAP) return CQ_FAC_NAMES[type];
  if (jqRules(g)) return JQ_FAC_NAMES[type];
  return g.rules?.facilityNames?.[type] ?? FACILITY_NAMES[type];
}

export function facilityEffect(g: Game, type: number): string {
  const map = g.settings.mapId;
  if (type === SECURITIES_CENTER) return `每天向每位對手，收管理費 ${g.managementFee} 元，不能升級`;
  if (jqRules(g)) return JQ_FAC_RULES[type];
  if (map === CQ_MAP && type === 0) return '對手猜聽牌，答對租金減半，答錯付雙倍';
  if (map === CQ_MAP && type === 3) return '對手付火鍋錢，可能住院 1～3 天';
  if ((map === CHANGAN_MAP || map === QINGMING_MAP) && type === 0) return '對手押骰子大小，與地主結算輸贏';
  if (map === QINGMING_MAP && type === 3) return '對手付漕運費，開航後送往梁山，地主免費乘船';
  return plotKind(type)?.rule ?? SHOP_RULES[type];
}
