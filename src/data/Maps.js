/**
 * Maps - 分层挂机地图（核心循环「挑战更高层」的载体）
 *
 * 口径来源（设计文档 v0.6 第 3/5 节）：
 * - 400 级 / 12 章 / 每 30 级一章 → 地图按每 30 级一档分层。
 * - 每张地图设「推荐等级」与「战力门槛」，达标才能挑战，形成更高效率挂机。
 * - 怪物等级、基础经验随层数递增，越高层挂机收益越高（对应循环回流）。
 *
 * 数值均为【待设计验证】骨架值，非参考框架原文，须用自家原型跑通后收敛。
 * 本版先铺 5 张（覆盖 1~150 级），后续按 12 章补齐到 400 级。
 */

/**
 * 地图表
 * @field id 地图 id（存档引用）
 * @field name 地图名（封神世界观原创）
 * @field chapter 所属章（每 30 级一章）
 * @field recLevel 推荐等级下限
 * @field maxLevel 推荐等级上限
 * @field powerGate 战力门槛（达到才能进入，0 表示无门槛）
 * @field monsterIds 该地图出没怪物 id 列表
 * @field baseExp 怪物基础经验（喂给 monsterExp 公式）
 * @field goldPerKill 每击杀基础金币
 */
const MAPS = [
  {
    id: 'map_01', name: '首阳山', chapter: 1,
    recLevel: 1, maxLevel: 30, powerGate: 0,
    monsterIds: ['shanxiao', 'yetang'],
    baseExp: 20, goldPerKill: 6
  },
  {
    id: 'map_02', name: '金光洞', chapter: 2,
    recLevel: 31, maxLevel: 60, powerGate: 220,
    monsterIds: ['yaohu', 'shanxiao'],
    baseExp: 45, goldPerKill: 14
  },
  {
    id: 'map_03', name: '九曲黄河阵', chapter: 3,
    recLevel: 61, maxLevel: 90, powerGate: 560,
    monsterIds: ['yuanshen', 'yaohu'],
    baseExp: 80, goldPerKill: 26
  },
  {
    id: 'map_04', name: '白骨岭', chapter: 4,
    recLevel: 91, maxLevel: 120, powerGate: 1050,
    monsterIds: ['baigujing', 'yuanshen'],
    baseExp: 130, goldPerKill: 44
  },
  {
    id: 'map_05', name: '汜水关', chapter: 5,
    recLevel: 121, maxLevel: 150, powerGate: 1800,
    monsterIds: ['mojiang', 'baigujing'],
    baseExp: 200, goldPerKill: 70
  }
];

/** 按 id 取地图 */
function getMap(id) {
  return MAPS.find(function (m) { return m.id === id; }) || null;
}

/** 按玩家等级推荐地图（取 recLevel <= level 的最高一张） */
function recommendMapByLevel(level) {
  let best = MAPS[0];
  for (const m of MAPS) {
    if (level >= m.recLevel) best = m;
  }
  return best;
}

/**
 * 判断玩家是否可挑战该地图（战力门槛）
 * @returns {{ok: boolean, reason: string}}
 */
function checkMapGate(mapId, power) {
  const map = getMap(mapId);
  if (!map) return { ok: false, reason: '地图不存在' };
  if ((power || 0) < map.powerGate) {
    return { ok: false, reason: '战力不足（需 ' + map.powerGate + '）' };
  }
  return { ok: true, reason: '' };
}

/** 取下一张地图（不存在返回 null） */
function nextMap(mapId) {
  const idx = MAPS.findIndex(function (m) { return m.id === mapId; });
  return idx >= 0 && idx + 1 < MAPS.length ? MAPS[idx + 1] : null;
}

module.exports = { MAPS, getMap, recommendMapByLevel, checkMapGate, nextMap };
