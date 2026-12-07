/**
 * Professions - 四职业定义（封神题材，沿用刀剑轮伞命名）
 *
 * 说明：
 * - 职业名沿用参考框架通用武器名（用户 v0.3 确认「沿用先」）。
 * - 技能名在封神世界观下原创，不照搬框架既有技能名（用户 v0.5 确认）。
 * - 本版只定义职业定位与基础属性倾向，具体技能表待数值骨架阶段补齐。
 * - 属性字段为挂机战斗最小集：攻击 / 防御 / 生命 / 攻速。
 */

const PROFESSIONS = [
  {
    id: 'blade',
    name: '刀',
    role: '近战爆发',
    desc: '以刀入道，近身斩击，爆发见长。',
    baseStats: { atk: 14, def: 8, hp: 120, spd: 1.0 },
    growth: { atk: 2.2, def: 1.2, hp: 18, spd: 0.01 },
    skillPrefix: '斩'   // 封神原创技能命名方向，具体技能名后续定
  },
  {
    id: 'sword',
    name: '剑',
    role: '近战均衡',
    desc: '御剑而行，攻守兼备，成长平稳。',
    baseStats: { atk: 12, def: 12, hp: 130, spd: 1.05 },
    growth: { atk: 1.9, def: 1.7, hp: 20, spd: 0.01 },
    skillPrefix: '御'
  },
  {
    id: 'wheel',
    name: '轮',
    role: '远程范围',
    desc: '掷轮御敌，范围清怪，挂机效率高。',
    baseStats: { atk: 11, def: 7, hp: 105, spd: 1.15 },
    growth: { atk: 2.0, def: 1.0, hp: 15, spd: 0.015 },
    skillPrefix: '旋'
  },
  {
    id: 'umbrella',
    name: '伞',
    role: '远程辅助',
    desc: '撑伞御守，续航持久，越级容错高。',
    baseStats: { atk: 9, def: 14, hp: 145, spd: 0.95 },
    growth: { atk: 1.6, def: 2.0, hp: 24, spd: 0.008 },
    skillPrefix: '障'
  }
];

/** 按 id 取职业定义 */
function getProfession(id) {
  return PROFESSIONS.find(function (p) { return p.id === id; }) || null;
}

/** 计算某职业在指定等级的基础属性（骨架公式，待数值验证） */
function calcBaseStats(profId, level) {
  const p = getProfession(profId);
  if (!p) return null;
  const lv = Math.max(1, level || 1);
  return {
    atk: Math.round(p.baseStats.atk + p.growth.atk * (lv - 1)),
    def: Math.round(p.baseStats.def + p.growth.def * (lv - 1)),
    hp: Math.round(p.baseStats.hp + p.growth.hp * (lv - 1)),
    spd: Math.round((p.baseStats.spd + p.growth.spd * (lv - 1)) * 100) / 100
  };
}

module.exports = { PROFESSIONS, getProfession, calcBaseStats };
