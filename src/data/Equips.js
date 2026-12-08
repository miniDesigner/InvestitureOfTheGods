/**
 * Equips - 装备品质与属性（核心循环「养成 + 战力提升」的载体）
 *
 * 口径来源（设计文档 v0.6 第 4/8 节）：
 * - 装备 1~12 阶迭代是长期货币回收土壤（旧装材料化）；本版先做品质维，阶位后续接。
 * - 装备按部位分攻击/防御/生命，直接折算战力（战力换算系数需自家校准）。
 * - 品质 5 档，概率公示见 Drops.js（非付费无保底，v0.6 定稿）。
 *
 * 数值均为【待设计验证】骨架值。
 */

/** 品质定义：倍率作用于部位基础属性 */
const QUALITIES = [
  { id: 'white',  name: '凡品', color: '#c8ccd8', mult: 1.0, weight: 60 },
  { id: 'green',  name: '良品', color: '#5fd0a0', mult: 1.4, weight: 25 },
  { id: 'blue',   name: '珍品', color: '#5aa9e6', mult: 2.0, weight: 10 },
  { id: 'purple', name: '灵品', color: '#b07ce0', mult: 3.0, weight: 4 },
  { id: 'orange', name: '仙品', color: '#e8a13a', mult: 4.5, weight: 1 }
];

/** 部位定义：primary 为主属性及每级基础值 */
const SLOTS = [
  { id: 'weapon', name: '兵刃', stat: 'atk', base: 6 },
  { id: 'armor',  name: '护甲', stat: 'def', base: 3 },
  { id: 'charm',  name: '灵佩', stat: 'hp',  base: 40 }
];

function getQuality(id) {
  return QUALITIES.find(function (q) { return q.id === id; }) || null;
}

function getSlot(id) {
  return SLOTS.find(function (s) { return s.id === id; }) || null;
}

/**
 * 生成一件装备
 * @param {string} slotId 部位 id
 * @param {string} qualityId 品质 id
 * @param {number} level 物品等级（≈怪物等级）
 * @returns {{id, slot, slotName, quality, qualityName, color, stat, value, power, level}}
 */
function makeEquip(slotId, qualityId, level) {
  const slot = getSlot(slotId) || SLOTS[0];
  const quality = getQuality(qualityId) || QUALITIES[0];
  const value = Math.max(1, Math.round((slot.base + (level || 1) * slot.base * 0.3) * quality.mult));
  return {
    id: 'eq_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e5).toString(36),
    slot: slot.id,
    slotName: slot.name,
    quality: quality.id,
    qualityName: quality.name,
    color: quality.color,
    stat: slot.stat,
    value: value,
    // 战力换算：atk/def 权重同，hp 按 1/10 折算（骨架，待校准）
    power: slot.stat === 'hp' ? Math.floor(value / 10) : value,
    level: level || 1
  };
}

/**
 * 装备折算总战力
 * @param {object} equipped { weapon: equip, armor: equip, charm: equip }
 */
function equipsPower(equipped) {
  let sum = 0;
  if (!equipped) return 0;
  for (const slot of SLOTS) {
    const eq = equipped[slot.id];
    if (eq) sum += eq.power || 0;
  }
  return sum;
}

module.exports = { QUALITIES, SLOTS, getQuality, getSlot, makeEquip, equipsPower };
