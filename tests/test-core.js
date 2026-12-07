/**
 * test-core - 架构骨架核心逻辑回归测试
 * 运行：node --test tests/test-*.js
 */
const test = require('node:test');
const assert = require('node:assert');

const GameConfig = require('../src/config/GameConfig');
const { PROFESSIONS, getProfession, calcBaseStats } = require('../src/data/Professions');
const { levelGapCoef, monsterExp } = require('../src/data/Formulas');
const { HEALTH_ADMONITION } = require('../src/data/ComplianceText');
const { USER_INFO_WHITELIST, createDefaultProfile, applyWxUserInfo } = require('../src/meta/PlayerProfile');
const { AccountManager, genGuestUid } = require('../src/meta/AccountManager');
const CloudClient = require('../src/net/CloudClient');
const ComplianceSystem = require('../src/system/ComplianceSystem');
const { Game, STATE } = require('../src/core/Game');

// ===== 配置 =====
test('适龄图标路径随等级切换', function () {
  GameConfig.AGE_RATING = '8+';
  assert.match(GameConfig.getAgeIconPath(), /cadpa_8_plus\.png/);
  GameConfig.AGE_RATING = '16+';
  assert.match(GameConfig.getAgeIconPath(), /cadpa_16_plus\.png/);
  GameConfig.AGE_RATING = '12+'; // 复位到定稿默认值
});

// ===== 职业 =====
test('四职业齐备且命名沿用刀剑轮伞', function () {
  assert.equal(PROFESSIONS.length, 4);
  assert.deepEqual(PROFESSIONS.map(function (p) { return p.name; }), ['刀', '剑', '轮', '伞']);
});

test('职业属性随等级成长', function () {
  const lv1 = calcBaseStats('blade', 1);
  const lv10 = calcBaseStats('blade', 10);
  assert.ok(lv10.atk > lv1.atk);
  assert.ok(lv10.hp > lv1.hp);
  assert.equal(calcBaseStats('unknown', 5), null);
});

// ===== 经验公式（v0.3 定稿口径）=====
test('等级差系数分档正确', function () {
  assert.equal(levelGapCoef(5), 1.2);      // ΔL>=5 鼓励越级
  assert.equal(levelGapCoef(0), 1.0);
  assert.equal(levelGapCoef(-10), 1.0);    // -10~0 不惩罚
  assert.equal(levelGapCoef(-20), 0.1);    // 下限截断
  assert.ok(levelGapCoef(-12) < 0.5);
});

test('怪物经验公式不含世界等级系数', function () {
  const exp = monsterExp({ baseExp: 100, monsterLevel: 5, playerLevel: 5, teamSize: 1, bonus: 0 });
  assert.equal(exp, 100); // 基准：1.0 × 1.0 × 1.0
});

test('组队系数采用分摊制', function () {
  const solo = monsterExp({ baseExp: 100, monsterLevel: 5, playerLevel: 5, teamSize: 1 });
  const duo = monsterExp({ baseExp: 100, monsterLevel: 5, playerLevel: 5, teamSize: 2 });
  assert.ok(duo < solo); // 2人分摊 0.6
});

// ===== B-1 合规 =====
test('健康游戏忠告全文逐字正确', function () {
  const expected = '抵制不良游戏，拒绝盗版游戏。\n注意自我保护，谨防受骗上当。\n适度游戏益脑，沉迷游戏伤身。\n合理安排时间，享受健康生活。';
  assert.equal(HEALTH_ADMONITION, expected);
});

test('合规系统首屏含忠告与适龄图标', function () {
  const cs = new ComplianceSystem();
  const launch = cs.getLaunchScreen();
  assert.ok(launch.admonition.includes('抵制不良游戏'));
  assert.ok(launch.iconPath.includes('cadpa_'));
  assert.equal(launch.needConfirm, true);
  cs.confirmAge();
  assert.equal(cs.getLaunchScreen().needConfirm, false);
});

test('前端时长提醒阈值 60 分钟', function () {
  const cs = new ComplianceSystem();
  cs.addPlayTime(59 * 60 * 1000);
  assert.equal(cs.shouldRemindRest(), false);
  cs.addPlayTime(2 * 60 * 1000);
  assert.equal(cs.shouldRemindRest(), true);
});

// ===== B-3 玩家档案 =====
test('默认档案含头像昵称字段与游客名降级', function () {
  const p = createDefaultProfile('u_test');
  assert.equal(p.userInfo.nickName, '道友');
  assert.ok(USER_INFO_WHITELIST.includes('nickName'));
  assert.ok(USER_INFO_WHITELIST.includes('avatarUrl'));
  assert.ok(!USER_INFO_WHITELIST.includes('openid'));
});

test('微信资料写入走白名单，微信用户假资料被拦截', function () {
  const p = createDefaultProfile('u_test');
  applyWxUserInfo(p, { nickName: '微信用户', avatarUrl: 'x' });
  assert.equal(p.userInfo.nickName, '道友'); // 假资料不覆盖
  applyWxUserInfo(p, { nickName: '姜子牙', avatarUrl: 'http://x', openid: 'secret', gender: 1 });
  assert.equal(p.userInfo.nickName, '姜子牙');
  assert.equal(p.userInfo.source, 'wx');
  assert.equal(p.userInfo.openid, undefined); // openid 不入库
});

// ===== 账号与云开关 =====
test('游客 uid 格式且云身份绑定保留 legacyUid', function () {
  const uid = genGuestUid();
  assert.match(uid, /^u_\d+_[a-z0-9]+$/);
  const am = new AccountManager(AccountManager.memoryStorage());
  const old = am.getUid();
  am.bindCloudIdentity('acc_openid123');
  assert.equal(am.getUid(), 'acc_openid123');
  assert.equal(am.account.legacyUid, old);
});

test('Node 环境云开关关闭且不报错', async function () {
  const cc = new CloudClient();
  assert.equal(cc.enabled, false);
  assert.equal(cc.ensureInit(), false);
  assert.equal(await cc.callFunction('login', {}), null);
});

// ===== 主循环 =====
test('主循环状态机：加载→合规→挂机', function () {
  const g = new Game(null);
  assert.equal(g.state, STATE.LOADING);
  g.confirmAndEnter();
  assert.equal(g.state, STATE.IDLE);
  g.handleTouch();
  assert.equal(g.state, STATE.PAUSED);
});

test('挂机心跳产生击杀与经验', function () {
  const g = new Game(null);
  g.confirmAndEnter();
  const now = Date.now();
  g.lastTick = 0;
  g.tick(now);
  assert.equal(g.kills, 1);
  assert.ok(g.totalExp > 0);
});

test('离线收益有上限', function () {
  const g = new Game(null);
  const capped = g.settleOffline(1000 * 60 * 60 * 100); // 100 小时
  assert.equal(capped, GameConfig.OFFLINE_MAX_HOURS * 60 * 60 * 1000);
});
