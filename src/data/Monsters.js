/**
 * Monsters - 封神怪物表（核心循环「自动打怪」的对象）
 *
 * 口径来源（设计文档 v0.6 第 4/5/6 节）：
 * - 怪物名在封神世界观下原创，不照搬参考框架既有怪物。
 * - 属性按「攻防比 2:1」骨架（atk:def ≈ 2:1，来源参考框架，需原型校准）。
 * - 怪物等级由地图决定（略高于推荐等级下限），喂给等级差系数。
 *
 * 数值均为【待设计验证】骨架值。
 */

/**
 * 怪物表
 * @field id 怪物 id
 * @field name 名称（封神原创）
 * @field atkBase 1 级攻击
 * @field defBase 1 级防御
 * @field hpBase 1 级生命
 * @field atkGrow 每级攻击成长
 * @field defGrow 每级防御成长
 * @field hpGrow 每级生命成长
 * @field tag 标签（用于掉落倾向）
 */
const MONSTERS = [
  { id: 'shanxiao', name: '山魈', atkBase: 8,  defBase: 4,  hpBase: 60,  atkGrow: 1.6, defGrow: 0.8, hpGrow: 12, tag: 'wild' },
  { id: 'yetang',   name: '野獍', atkBase: 10, defBase: 5,  hpBase: 55,  atkGrow: 1.8, defGrow: 0.9, hpGrow: 11, tag: 'wild' },
  { id: 'yaohu',    name: '妖狐', atkBase: 14, defBase: 7,  hpBase: 90,  atkGrow: 2.1, defGrow: 1.0, hpGrow: 16, tag: 'demon' },
  { id: 'yuanshen', name: '怨神', atkBase: 18, defBase: 9,  hpBase: 120, atkGrow: 2.5, defGrow: 1.2, hpGrow: 20, tag: 'ghost' },
  { id: 'baigujing',name: '白骨将',atkBase: 24, defBase: 12, hpBase: 160, atkGrow: 3.0, defGrow: 1.4, hpGrow: 26, tag: 'ghost' },
  { id: 'mojiang',  name: '魔将', atkBase: 32, defBase: 16, hpBase: 210, atkGrow: 3.6, defGrow: 1.7, hpGrow: 34, tag: 'demon' }
];

/** 按 id 取怪物 */
function getMonster(id) {
  return MONSTERS.find(function (m) { return m.id === id; }) || null;
}

/** 计算怪物在指定等级的属性 */
function calcMonsterStats(id, level) {
  const m = getMonster(id);
  if (!m) return null;
  const lv = Math.max(1, level || 1);
  return {
    atk: Math.round(m.atkBase + m.atkGrow * (lv - 1)),
    def: Math.round(m.defBase + m.defGrow * (lv - 1)),
    hp: Math.round(m.hpBase + m.hpGrow * (lv - 1))
  };
}

module.exports = { MONSTERS, getMonster, calcMonsterStats };
