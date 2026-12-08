/**
 * GrowthSystem - 养成系统（核心循环「养成 + 战力提升」）
 *
 * 口径来源（设计文档 v0.6 第 4/8 节）：
 * - 装备穿戴直接折战力；战力达标解锁更高层地图（阶梯开放的最小闭环）。
 * - 旧装进背包，可材料化（本版先留背包，回收端「兑换/合成 + 装备迭代淘汰」留后续）。
 * - 背包有上限，超限自动淘汰最低战力装备（避免无限累积，初版回收雏形）。
 *
 * 数值均为【待设计验证】骨架值。
 */

const { equipsPower, SLOTS } = require('../data/Equips');
const { calcBaseStats } = require('../data/Professions');
const { MAPS, getMap } = require('../data/Maps');

const INVENTORY_MAX = 50; // 背包容量（骨架，【待设计验证】）

/** 重算并写回玩家战力（基础属性折算 + 装备） */
function recalcPower(profile) {
  const prog = profile.progress;
  const base = calcBaseStats(prog.profession || 'blade', prog.level || 1);
  // 基础战力：攻防比 2:1 + 生命 1/10 折算（骨架）
  const basePower = base.atk + Math.floor(base.def / 2) + Math.floor(base.hp / 10);
  const gearPower = equipsPower(profile.equipped);
  prog.power = basePower + gearPower;
  return prog.power;
}

/**
 * 穿戴装备：同部位取战力更高者，旧装退回背包
 * @returns {{equipped:boolean, replaced:object|null}}
 */
function equipItem(profile, equip) {
  if (!equip || !SLOTS.some(function (s) { return s.id === equip.slot; })) {
    return { equipped: false, replaced: null };
  }
  const old = profile.equipped[equip.slot] || null;
  if (old && (old.power || 0) >= (equip.power || 0)) {
    // 新装不如旧装：直接入背包（可材料化）
    addToInventory(profile, equip);
    return { equipped: false, replaced: null };
  }
  profile.equipped[equip.slot] = equip;
  if (old) addToInventory(profile, old);
  recalcPower(profile);
  return { equipped: true, replaced: old };
}

/** 加入背包，超容量淘汰最低战力（回收雏形） */
function addToInventory(profile, equip) {
  profile.inventory = profile.inventory || [];
  profile.inventory.push(equip);
  if (profile.inventory.length > INVENTORY_MAX) {
    profile.inventory.sort(function (a, b) { return (b.power || 0) - (a.power || 0); });
    profile.inventory.length = INVENTORY_MAX;
  }
}

/**
 * 检查并推进地图解锁：战力达标时解锁下一张
 * @returns {{unlocked:object|null, mapName:string}}
 */
function tryUnlockNextMap(profile) {
  const curId = profile.progress.maxUnlockedMap || 'map_01';
  const idx = MAPS.findIndex(function (m) { return m.id === curId; });
  const next = idx >= 0 && idx + 1 < MAPS.length ? MAPS[idx + 1] : null;
  if (!next) return { unlocked: null, mapName: getMap(curId).name };
  const power = profile.progress.power || recalcPower(profile);
  if (power >= next.powerGate) {
    profile.progress.maxUnlockedMap = next.id;
    return { unlocked: next, mapName: next.name };
  }
  return { unlocked: null, mapName: getMap(curId).name };
}

/** 自动穿戴：遍历背包可提升的部位，取每个部位战力最高者穿戴 */
function autoEquipBest(profile) {
  const changed = [];
  for (const slot of SLOTS) {
    let best = profile.equipped[slot.id] || null;
    for (const item of profile.inventory) {
      if (item.slot === slot.id && (!best || (item.power || 0) > (best.power || 0))) best = item;
    }
    if (best && profile.equipped[slot.id] !== best) {
      const result = equipItem(profile, best);
      if (result.equipped) changed.push(slot.id);
    }
  }
  recalcPower(profile);
  return changed;
}

module.exports = { INVENTORY_MAX, recalcPower, equipItem, addToInventory, tryUnlockNextMap, autoEquipBest };
