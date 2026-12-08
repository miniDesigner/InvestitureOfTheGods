/**
 * Drops - 掉落表（核心循环「掉落:经验/装备/材料」载体）
 *
 * 合规口径（设计文档 v0.6 第 2/10 节，已定稿）：
 * - 全部概率公示，可验证；本表即公示数据源。
 * - 非付费游戏内概率无保底（坐骑进阶等同类）；装备掉落属游戏内概率，无保底。
 * - 付费抽取若未来接入，必须另设保底，不得复用本表。
 *
 * 数值均为【待设计验证】骨架值，须用自家数据校准。
 */

// 装备掉落基础概率（每次击杀，【待设计验证】）
const EQUIP_DROP_RATE = 0.18;

// 品质分布（权重即百分比，合计 100；见 Equips.QUALITIES.weight）
const QUALITY_WEIGHTS = [
  { id: 'white', weight: 60 },
  { id: 'green', weight: 25 },
  { id: 'blue', weight: 10 },
  { id: 'purple', weight: 4 },
  { id: 'orange', weight: 1 }
];

// 部位分布（等权）
const SLOT_IDS = ['weapon', 'armor', 'charm'];

/**
 * 按权重抽取品质（可注入 random 便于测试与公示验证）
 * @param {function} random 返回 [0,1) 的随机函数，默认 Math.random
 */
function rollQuality(random) {
  const rnd = (random || Math.random)();
  const total = QUALITY_WEIGHTS.reduce(function (s, q) { return s + q.weight; }, 0);
  let acc = 0;
  for (const q of QUALITY_WEIGHTS) {
    acc += q.weight / total;
    if (rnd < acc) return q.id;
  }
  return QUALITY_WEIGHTS[QUALITY_WEIGHTS.length - 1].id;
}

/** 按均匀分布抽取部位 */
function rollSlot(random) {
  const rnd = (random || Math.random)();
  return SLOT_IDS[Math.min(SLOT_IDS.length - 1, Math.floor(rnd * SLOT_IDS.length))];
}

/**
 * 单次击杀掉落判定
 * @param {object} ctx { gold, monsterLevel, random }
 * @returns {{gold:number, equip:object|null}} equip 为装备属性对象（待 makeEquip 实体化）
 */
function rollDrop(ctx) {
  const random = ctx.random || Math.random;
  const gold = Math.max(1, Math.floor(ctx.gold || 0));
  const equipDrop = random() < EQUIP_DROP_RATE;
  if (!equipDrop) return { gold: gold, equip: null };
  return {
    gold: gold,
    equip: {
      slot: rollSlot(random),
      quality: rollQuality(random),
      level: ctx.monsterLevel || 1
    }
  };
}

/** 公示用：返回完整概率表（供渲染层「概率公示」入口展示） */
function getPublicRates() {
  return {
    equipDropRate: EQUIP_DROP_RATE,
    qualityWeights: QUALITY_WEIGHTS.map(function (q) { return { id: q.id, percent: q.weight }; }),
    slots: SLOT_IDS.slice(),
    note: '游戏内概率玩法，无保底，概率公示可验证。付费抽取不适用本表。'
  };
}

module.exports = {
  EQUIP_DROP_RATE, QUALITY_WEIGHTS, SLOT_IDS,
  rollQuality, rollSlot, rollDrop, getPublicRates
};
