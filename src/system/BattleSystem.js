/**
 * BattleSystem - 挂机战斗结算（核心循环「自动打怪」）
 *
 * 口径来源（设计文档 v0.6 第 6 节）：
 * - 伤害流程骨架：闪避判定 → 破防 → 攻防计算 → 技能输出 → 暴击 → 浮动 → 减免。
 * - 攻防比 2:1；浮动 0.9~1.1；暴击/闪避上下限 0~0.4（来源参考框架，需原型校准）。
 * - 本版简化「破防/招架/追击/格挡」为常量系数，保留扩展挂载点。
 * - 纯函数式结算：随机数可注入，便于回归测试与期望验证。
 *
 * 所有系数为【待设计验证】骨架值。
 */

const { calcBaseStats } = require('../data/Professions');
const { calcMonsterStats } = require('../data/Monsters');
const { equipsPower } = require('../data/Equips');

const RULES = {
  ATK_DEF_RATIO: 2,        // 攻防比 2:1：伤害 = atk - def/RATIO 的近似
  FLUCT_MIN: 0.9,          // 浮动下限
  FLUCT_MAX: 1.1,          // 浮动上限
  CRIT_MAX: 0.4,           // 暴击率上限
  DODGE_MAX: 0.4,          // 闪避率上限
  CRIT_MULT: 1.5,          // 暴击倍率（骨架）
  BREAK_ARMOR: 1.0         // 破防系数（骨架，后续接职业/技能）
};

const DEFAULT_RANDOM = Math.random;

/**
 * 单体一次攻击结算
 * @param {object} attacker { atk, crit, dodge }（玩家侧属性）
 * @param {object} defender { def, dodge }
 * @param {function} random 可注入随机函数
 * @returns {{dodged:boolean, crit:boolean, damage:number}}
 */
function strike(attacker, defender, random) {
  const rnd = random || DEFAULT_RANDOM;
  const dodge = Math.min(RULES.DODGE_MAX, Math.max(0, defender.dodge || 0));
  if (rnd() < dodge) return { dodged: true, crit: false, damage: 0 };

  // 攻防：atk 对抗 def/RATIO，保底 1 点伤害
  const mitigated = Math.max(1, (attacker.atk || 0) - (defender.def || 0) / RULES.ATK_DEF_RATIO);
  const broken = mitigated * RULES.BREAK_ARMOR;
  const crit = rnd() < Math.min(RULES.CRIT_MAX, Math.max(0, attacker.crit || 0));
  const critMult = crit ? RULES.CRIT_MULT : 1;
  const fluct = RULES.FLUCT_MIN + rnd() * (RULES.FLUCT_MAX - RULES.FLUCT_MIN);
  const damage = Math.max(1, Math.floor(broken * fluct * critMult));
  return { dodged: false, crit: crit, damage: damage };
}

/**
 * 计算玩家战斗属性（基础属性 + 装备战力折算）
 * @param {object} profile 玩家档案
 * @returns {{atk, def, hp, power, crit, dodge}}
 */
function playerCombatStats(profile) {
  const prog = (profile && profile.progress) || {};
  const base = calcBaseStats(prog.profession || 'blade', prog.level || 1);
  const gear = equipsPower(profile && profile.equipped);
  // 装备战力按攻防比拆回属性（骨架近拟）
  const atk = base.atk + Math.floor(gear * 0.5);
  const def = base.def + Math.floor(gear * 0.25);
  const hp = base.hp + Math.floor(gear * 2.5);
  return {
    atk: atk, def: def, hp: hp,
    power: (prog.power || 0) + gear,
    crit: 0.05,  // 骨架：基础暴击 5%，待职业/装备修正（【待设计验证】）
    dodge: 0.03  // 骨架：基础闪避 3%
  };
}

/**
 * 一场挂机战斗（玩家攻击怪物，直到怪物死亡或超出最大回合）
 * @param {object} profile 玩家档案
 * @param {object} monsterCtx { monsterId, level }
 * @param {object} opts { maxRounds, random }
 * @returns {{win, rounds, damageLog, totalDamage, monsterHp}}
 */
function battle(profile, monsterCtx, opts) {
  const options = opts || {};
  const random = options.random || DEFAULT_RANDOM;
  const maxRounds = options.maxRounds || 30;
  const me = playerCombatStats(profile);
  const monStats = calcMonsterStats(monsterCtx.monsterId, monsterCtx.level);
  if (!monStats) return { win: false, rounds: 0, damageLog: [], totalDamage: 0, monsterHp: 0 };

  let hp = monStats.hp;
  let total = 0;
  const log = [];
  for (let i = 0; i < maxRounds; i++) {
    const r = strike(
      { atk: me.atk, crit: me.crit },
      { def: monStats.def, dodge: 0.02 },
      random
    );
    if (r.dodged) {
      log.push({ round: i + 1, dodged: true, damage: 0 });
      continue;
    }
    hp -= r.damage;
    total += r.damage;
    log.push({ round: i + 1, crit: r.crit, damage: r.damage });
    if (hp <= 0) return { win: true, rounds: i + 1, damageLog: log, totalDamage: total, monsterHp: 0 };
  }
  return { win: false, rounds: maxRounds, damageLog: log, totalDamage: total, monsterHp: Math.max(0, hp) };
}

module.exports = { RULES, strike, playerCombatStats, battle };
