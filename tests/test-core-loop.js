/**
 * test-core-loop - 核心循环六节点回归测试（设计文档 v0.6 第 3 节）
 * 运行：node --test tests/test-*.js
 */
const test = require('node:test');
const assert = require('node:assert');

const Maps = require('../src/data/Maps');
const Monsters = require('../src/data/Monsters');
const Equips = require('../src/data/Equips');
const Drops = require('../src/data/Drops');
const Battle = require('../src/system/BattleSystem');
const Growth = require('../src/system/GrowthSystem');
const P = require('../src/meta/PlayerProfile');
const { Game, STATE } = require('../src/core/Game');

// ===== 节点①：挂机策略 / 地图门槛 =====
test('地图按每30级分层，推荐与门槛可查', function () {
  assert.equal(Maps.MAPS.length >= 5, true);
  assert.equal(Maps.recommendMapByLevel(70).id, 'map_03');
  assert.equal(Maps.checkMapGate('map_01', 0).ok, true);
  assert.equal(Maps.checkMapGate('map_02', 100).ok, false);
  assert.equal(Maps.checkMapGate('map_02', 300).ok, true);
});

// ===== 节点②：战斗结算 =====
test('战斗按攻防结算，可注入随机数验证暴击/闪避', function () {
  // 闪避命中（0.1 < dodge 0.4）
  const dodge = Battle.strike({ atk: 20, crit: 0 }, { def: 5, dodge: 0.4 }, () => 0.1);
  assert.equal(dodge.dodged, true);
  assert.equal(dodge.damage, 0);
  // 暴击命中：先过闪避(0.9)，再暴击(0.1<0.4)，浮动(0.5)
  const crit = Battle.strike({ atk: 20, crit: 0.4 }, { def: 5, dodge: 0.02 }, (() => {
    const seq = [0.9, 0.1, 0.5]; let i = 0; return () => seq[i++ % 3];
  })());
  assert.equal(crit.crit, true);
  assert.ok(crit.damage > 0);
});

test('战斗有最大回合上限，弱角色打强怪会失败', function () {
  const p = P.createDefaultProfile('u_weak');
  p.progress.level = 1;
  const r = Battle.battle(p, { monsterId: 'mojiang', level: 60 }, { maxRounds: 5, random: () => 0.9 });
  assert.equal(r.win, false);
  assert.equal(r.rounds, 5);
});

// ===== 节点③：掉落概率公示与分档 =====
test('品质概率分档正确且合计100%', function () {
  assert.equal(Drops.rollQuality(() => 0.05), 'white');   // 0~60
  assert.equal(Drops.rollQuality(() => 0.7), 'green');    // 60~85
  assert.equal(Drops.rollQuality(() => 0.9), 'blue');     // 85~95
  assert.equal(Drops.rollQuality(() => 0.97), 'purple');  // 95~99
  assert.equal(Drops.rollQuality(() => 0.995), 'orange'); // 99~100
  const pub = Drops.getPublicRates();
  assert.equal(pub.qualityWeights.reduce((s, q) => s + q.percent, 0), 100);
});

test('掉落判定：不触发时只给金币，触发时带装备', function () {
  const no = Drops.rollDrop({ gold: 10, monsterLevel: 5, random: () => 0.99 });
  assert.equal(no.gold, 10);
  assert.equal(no.equip, null);
  const yes = Drops.rollDrop({ gold: 10, monsterLevel: 5, random: () => 0.01 });
  assert.ok(yes.equip);
  assert.ok(yes.equip.slot && yes.equip.quality);
});

// ===== 节点④：装备养成与战力 =====
test('穿戴高品质装备提升战力，低品质退回背包', function () {
  const p = P.createDefaultProfile('u_eq');
  const before = Growth.recalcPower(p);
  const good = Equips.makeEquip('weapon', 'orange', 10);
  const r1 = Growth.equipItem(p, good);
  assert.equal(r1.equipped, true);
  assert.ok(p.progress.power > before);
  const bad = Equips.makeEquip('weapon', 'white', 1);
  const r2 = Growth.equipItem(p, bad);
  assert.equal(r2.equipped, false);
  assert.ok(p.inventory.some(function (e) { return e.id === bad.id; }));
});

test('自动穿戴取每部位最高战力', function () {
  const p = P.createDefaultProfile('u_auto');
  Growth.addToInventory(p, Equips.makeEquip('weapon', 'green', 5));
  Growth.addToInventory(p, Equips.makeEquip('weapon', 'blue', 10));
  Growth.addToInventory(p, Equips.makeEquip('armor', 'purple', 8));
  Growth.autoEquipBest(p);
  assert.equal(p.equipped.weapon.quality, 'blue');
  assert.equal(p.equipped.armor.quality, 'purple');
});

// ===== 节点⑤：挑战更高层 =====
test('战力达标推进解锁，未达标不解锁', function () {
  const weak = P.createDefaultProfile('u_weak2');
  weak.progress.power = 30;
  assert.equal(Growth.tryUnlockNextMap(weak).unlocked, null);
  const strong = P.createDefaultProfile('u_strong');
  strong.progress.power = 300;
  const u = Growth.tryUnlockNextMap(strong);
  assert.equal(u.unlocked.id, 'map_02');
  assert.equal(strong.progress.maxUnlockedMap, 'map_02');
});

// ===== 节点⑥：完整闭环（游戏主循环一圈） =====
test('挂机心跳完成一圈：击杀→掉落→经验→战力→反馈', function () {
  const g = new Game(null);
  g.confirmAndEnter();
  const beforeKills = g.kills;
  const beforeExp = g.totalExp;
  g.lastTick = 0;
  g.tick(Date.now());
  const p = g.account.getProfile();
  assert.ok(g.kills >= beforeKills);
  assert.ok(g.totalExp >= beforeExp);
  assert.ok(p.wallet.gold >= 0);
  assert.ok(p.progress.power > 0);
  assert.ok(g.feedback.win === true || g.feedback.win === false);
  assert.ok(Array.isArray(g.dropLog));
});

test('手动挑战受战力门槛限制，达标后可切换地图', function () {
  const g = new Game(null);
  g.confirmAndEnter();
  assert.equal(g.setMap('map_05'), false); // 战力不足
  const p = g.account.getProfile();
  p.progress.power = 9999;
  p.progress.maxUnlockedMap = 'map_04';
  assert.equal(g.tryChallengeNext(), true);
  assert.equal(g.strategy.mapId, 'map_05');
});

// ===== 兼容与交互 =====
test('旧存档缺核心循环字段时自动补齐', function () {
  const old = { uid: 'u_old', legacyUid: null, profile: {
    version: 1, userInfo: { nickName: '旧玩家' },
    progress: { level: 5, exp: 0, profession: 'blade', map: 'map_01', power: 10 },
    updatedAt: 0
  } };
  const { AccountManager } = require('../src/meta/AccountManager');
  const am = new AccountManager(AccountManager.memoryStorage());
  am.storage.setStorageSync('iog_account', old);
  const am2 = new AccountManager(am.storage);
  const p = am2.getProfile();
  assert.ok(p.wallet && typeof p.wallet.gold === 'number');
  assert.ok(p.equipped && p.inventory && p.stats);
  assert.equal(p.userInfo.nickName, '旧玩家');
});

test('触摸命中区域分发策略操作', function () {
  const g = new Game(null);
  g.confirmAndEnter();
  g.handleTouch(100, 660);        // toggle → 暂停
  assert.equal(g.state, STATE.PAUSED);
  g.handleTouch(100, 660);        // toggle → 继续
  assert.equal(g.state, STATE.IDLE);
  const before = g.strategy.autoEquip;
  g.handleTouch(100, 1160);       // auto_equip
  assert.equal(g.strategy.autoEquip, !before);
});
