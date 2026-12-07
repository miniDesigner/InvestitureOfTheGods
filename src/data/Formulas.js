/**
 * Formulas - 挂机核心数值公式（骨架）
 *
 * 口径来源：
 * - 怪物经验公式结构来自参考框架；世界等级系数已按用户 v0.3 移除。
 * - 等级差系数按用户 v0.3「正常判断」定默认分档，均【待设计验证】。
 * - 组队系数保留框架分摊制数值（2人0.6/3人0.46/4人0.4，来源参考框架，需校准）。
 *
 * 公式：怪物经验 = 基础经验 × 组队系数 × 等级差系数 × (1 + 经验加成)
 */

// 组队系数（框架分摊制，需校准；单人=1.0）
const TEAM_COEF = { 1: 1.0, 2: 0.6, 3: 0.46, 4: 0.4 };

/**
 * 等级差系数（默认分档，【待设计验证】）
 * @param {number} deltaL 怪物等级 - 玩家等级
 * @returns {number} 系数
 *
 * 分档：
 *   ΔL >= 5      → 1.2   鼓励越级
 *   0 <= ΔL < 5  → 1.0   基准
 *   -10 <= ΔL < 0 → 1.0  正常挂机不惩罚
 *   ΔL < -10     → 从 0.5 起每低 1 级 -0.05，下限 0.1（抑制刷低级怪）
 */
function levelGapCoef(deltaL) {
  const d = Math.round(deltaL || 0);
  if (d >= 5) return 1.2;
  if (d >= -10) return 1.0;
  const reduced = 0.5 - (Math.abs(d) - 10) * 0.05;
  return Math.max(0.1, Math.round(reduced * 100) / 100);
}

/**
 * 怪物经验结算
 * @param {object} p 参数
 * @param {number} p.baseExp 基础经验
 * @param {number} p.monsterLevel 怪物等级
 * @param {number} p.playerLevel 玩家等级
 * @param {number} [p.teamSize=1] 组队人数
 * @param {number} [p.bonus=0] 经验加成（如 0.2 表示 +20%）
 */
function monsterExp(p) {
  const teamSize = Math.max(1, Math.min(4, p.teamSize || 1));
  const teamCoef = TEAM_COEF[teamSize];
  const gapCoef = levelGapCoef(p.monsterLevel - p.playerLevel);
  const exp = p.baseExp * teamCoef * gapCoef * (1 + (p.bonus || 0));
  return Math.max(1, Math.floor(exp));
}

module.exports = { TEAM_COEF, levelGapCoef, monsterExp };
