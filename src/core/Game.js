/**
 * Game - 主游戏类与状态机（核心循环骨架）
 *
 * 状态流：LOADING → COMPLIANCE（适龄确认）→ IDLE（挂机）→ PAUSED
 *
 * 核心循环（设计文档 v0.6 第 3 节）六个节点在此闭环：
 *   ① 设置挂机策略（地图/自动穿戴/自动挑战）
 *   ② 自动打怪（BattleSystem 结算）
 *   ③ 掉落（经验/金币/装备，Drops 公示概率）
 *   ④ 养成 + 战力提升（GrowthSystem 自动穿戴）
 *   ⑤ 挑战更高层（战力门槛解锁，自动切图）
 *   ⑥ 更高效率挂机（高层 baseExp/gold 更高，回流②）
 *
 * 云登录/头像昵称打通留到 Stage C；此处只预留挂载点与开关。
 */

const GameConfig = require('../config/GameConfig');
const { getProfession, calcBaseStats } = require('../data/Professions');
const { monsterExp } = require('../data/Formulas');
const { MAPS, getMap, checkMapGate } = require('../data/Maps');
const { getMonster } = require('../data/Monsters');
const { makeEquip } = require('../data/Equips');
const { rollDrop } = require('../data/Drops');
const { battle, playerCombatStats } = require('../system/BattleSystem');
const GrowthSystem = require('../system/GrowthSystem');
const ComplianceSystem = require('../system/ComplianceSystem');
const RenderSystem = require('../render/RenderSystem');
const { AccountManager } = require('../meta/AccountManager');
const CloudClient = require('../net/CloudClient');
const { applyWxUserInfo } = require('../meta/PlayerProfile');

const STATE = {
  LOADING: 'loading',
  COMPLIANCE: 'compliance',
  IDLE: 'idle',
  PAUSED: 'paused'
};

class Game {
  constructor(canvas) {
    this.state = STATE.LOADING;
    this.renderer = new RenderSystem(canvas);
    this.compliance = new ComplianceSystem();
    this.account = new AccountManager();
    this.cloud = new CloudClient();

    this.idleActive = true;
    this.lastTick = 0;
    this.kills = 0;
    this.totalExp = 0;
    this.loadProgress = 0;

    // ① 挂机策略（玩家可改；默认自动穿戴 + 自动挑战更高层）
    this.strategy = {
      mapId: 'map_01',
      autoEquip: true,
      autoChallenge: true
    };

    // 循环反馈（第 3 节硬约束：操作后 0.1 秒内给反馈）
    this.feedback = { damage: 0, crit: false, exp: 0, gold: 0, equip: null, at: 0 };
    this.dropLog = [];        // 最近掉落日志（最多 6 条）
    this.unlockFlash = null;  // 新地图解锁提示（新系统入口亮起）

    // 首屏合规数据
    this.launch = this.compliance.getLaunchScreen();
    this.renderer.loadAgeIcon(this.launch.iconPath);

    // 用存档初始化策略与统计
    const profile = this.account.getProfile();
    const prog = profile.progress;
    this.strategy.mapId = prog.map || 'map_01';
    this.kills = profile.stats ? profile.stats.totalKills : 0;
    this.totalExp = profile.stats ? profile.stats.totalExp : 0;
    GrowthSystem.recalcPower(profile);
  }

  /** 启动：显示首屏，加载完成后进入适龄确认 */
  start() {
    this.state = STATE.LOADING;
    const self = this;
    const timer = setInterval(function () {
      self.loadProgress += 25;
      if (self.loadProgress >= 100) {
        clearInterval(timer);
        self.state = STATE.COMPLIANCE;
      }
    }, 200);
  }

  /** 玩家确认适龄提示后进入挂机主界面 */
  confirmAndEnter() {
    this.compliance.confirmAge();
    this.compliance.beginSession();
    this.state = STATE.IDLE;
    this._save();
  }

  /**
   * 处理触摸/点击
   * - 无参数：兼容旧调用，切换挂机开关（首屏点击 = 确认进入）
   * - 带坐标：按渲染层命中区域分发策略操作
   */
  handleTouch(x, y) {
    if (this.state === STATE.COMPLIANCE) {
      this.confirmAndEnter();
      return;
    }
    if (this.state !== STATE.IDLE && this.state !== STATE.PAUSED) return;
    if (x == null || y == null || !this.renderer.hitTest) {
      this.toggleIdle();
      return;
    }
    const action = this.renderer.hitTest(x, y);
    if (!action) return;
    if (action === 'toggle') {
      this.toggleIdle();
    } else if (action === 'map_next') {
      this.tryChallengeNext();
    } else if (action === 'auto_equip') {
      this.strategy.autoEquip = !this.strategy.autoEquip;
    } else if (action === 'auto_challenge') {
      this.strategy.autoChallenge = !this.strategy.autoChallenge;
    }
  }

  /** 切换挂机开关 */
  toggleIdle() {
    this.idleActive = !this.idleActive;
    this.state = this.idleActive ? STATE.IDLE : STATE.PAUSED;
  }

  /** 玩家手动选择挂机地图（需战力达标） */
  setMap(mapId) {
    const map = getMap(mapId);
    if (!map) return false;
    const gate = checkMapGate(mapId, this.account.getProfile().progress.power || 0);
    if (!gate.ok) {
      this.unlockFlash = { text: gate.reason, at: Date.now() };
      return false;
    }
    this.strategy.mapId = mapId;
    this.account.getProfile().progress.map = mapId;
    this._save();
    return true;
  }

  /**
   * 挑战下一层：战力达标则切换当前挂机地图（自动挑战的核心）
   * 已解锁最高图由 profile.progress.maxUnlockedMap 记录，GrowthSystem 推进。
   * @returns {boolean} 是否成功挑战
   */
  tryChallengeNext() {
    const profile = this.account.getProfile();
    const unlockedId = profile.progress.maxUnlockedMap || 'map_01';
    const idx = MAPS.findIndex(function (m) { return m.id === unlockedId; });
    const next = idx >= 0 && idx + 1 < MAPS.length ? MAPS[idx + 1] : null;
    if (!next) return false;
    const gate = checkMapGate(next.id, profile.progress.power || 0);
    if (!gate.ok) {
      this.unlockFlash = { text: gate.reason, at: Date.now() };
      return false;
    }
    profile.progress.maxUnlockedMap = next.id;
    return this.setMap(next.id);
  }

  /**
   * 挂机心跳：完整循环一圈
   * ②战斗 → ③掉落 → ④穿戴提战力 → ⑤解锁挑战 → ⑥更高效率挂机（下一 tick 生效）
   */
  tick(now) {
    if (this.state !== STATE.IDLE) return;
    const dt = now - this.lastTick;
    if (dt < GameConfig.IDLE_TICK_MS) return;
    this.lastTick = now;

    this.compliance.addPlayTime(dt);

    const profile = this.account.getProfile();
    const prog = profile.progress;

    // 校验当前地图门槛：战力不足则回退到已解锁最高图
    let map = getMap(this.strategy.mapId) || MAPS[0];
    const gate = checkMapGate(map.id, prog.power || 0);
    if (!gate.ok) {
      map = getMap(prog.maxUnlockedMap) || MAPS[0];
      this.strategy.mapId = map.id;
    }

    // ② 自动打怪：怪等级略高于玩家（ΔL=2，越级收益系数 1.0）
    const monsterId = map.monsterIds[Math.floor(Math.random() * map.monsterIds.length)];
    const monsterLevel = prog.level + 2;
    const result = battle(profile, { monsterId: monsterId, level: monsterLevel }, { maxRounds: 40 });
    const monster = getMonster(monsterId);
    const lastHit = result.damageLog.length ? result.damageLog[result.damageLog.length - 1] : { damage: 0, crit: false };

    // ③ 掉落结算
    let gainedExp = 0;
    let gainedGold = 0;
    let gotEquip = null;
    if (result.win) {
      gainedExp = monsterExp({
        baseExp: map.baseExp,
        monsterLevel: monsterLevel,
        playerLevel: prog.level,
        teamSize: 1,
        bonus: 0
      });
      const drop = rollDrop({ gold: map.goldPerKill, monsterLevel: monsterLevel });
      gainedGold = drop.gold;
      profile.wallet.gold = (profile.wallet.gold || 0) + gainedGold;

      prog.exp += gainedExp;
      this.totalExp += gainedExp;
      this.kills += 1;

      if (drop.equip) {
        gotEquip = makeEquip(drop.equip.slot, drop.equip.quality, drop.equip.level);
        GrowthSystem.addToInventory(profile, gotEquip);
        this.dropLog.unshift({
          text: gotEquip.qualityName + gotEquip.slotName + ' +' + gotEquip.power + '战力',
          color: gotEquip.color,
          at: now
        });
        if (this.dropLog.length > 6) this.dropLog.length = 6;
      }

      // ④ 养成：自动穿戴提升战力（或手动留背包）
      if (this.strategy.autoEquip) GrowthSystem.autoEquipBest(profile);
      else GrowthSystem.recalcPower(profile);

      // 升级：需求经验 = 等级 × 100（骨架，【待设计验证】）
      const needExp = prog.level * 100;
      while (prog.exp >= needExp) {
        prog.exp -= needExp;
        prog.level += 1;
      }
      GrowthSystem.recalcPower(profile);

      // ⑤ 挑战更高层：战力达标解锁并自动切图（⑥ 下一 tick 享更高收益）
      const unlock = GrowthSystem.tryUnlockNextMap(profile);
      if (unlock.unlocked) {
        this.unlockFlash = { text: '解锁新地图 · ' + unlock.mapName, at: now };
        if (this.strategy.autoChallenge) {
          this.strategy.mapId = unlock.unlocked.id;
          prog.map = unlock.unlocked.id;
        }
      }

      // 统计（循环验证指标）
      profile.stats.totalKills = this.kills;
      profile.stats.totalExp = this.totalExp;
      profile.stats.totalGold = (profile.stats.totalGold || 0) + gainedGold;
    }

    // 反馈（0.1 秒内）
    this.feedback = {
      damage: lastHit.damage || 0,
      crit: !!lastHit.crit,
      exp: gainedExp,
      gold: gainedGold,
      equip: gotEquip,
      monsterName: monster ? monster.name : '妖物',
      win: result.win,
      at: now
    };

    this._save();
  }

  /** 离线上限结算入口（骨架，Stage C 接云档时间戳） */
  settleOffline(offlineMs) {
    const maxMs = GameConfig.OFFLINE_MAX_HOURS * 60 * 60 * 1000;
    return Math.min(offlineMs || 0, maxMs);
  }

  /** Stage C 微信资料写入挂载点（本阶段不主动调用） */
  applyWxProfile(wxUserInfo) {
    const profile = this.account.getProfile();
    applyWxUserInfo(profile, wxUserInfo);
    this._save();
  }

  _save() {
    this.account.saveProfile(this.account.getProfile());
  }

  /** 每帧渲染入口 */
  render() {
    if (this.state === STATE.LOADING) {
      this.renderer.drawLaunchScreen(this.launch, '正在开辟天地… ' + this.loadProgress + '%');
    } else if (this.state === STATE.COMPLIANCE) {
      this.renderer.drawLaunchScreen(this.launch);
      this.renderer.drawConfirmDialog(this.launch);
    } else {
      const profile = this.account.getProfile();
      const prog = profile.progress;
      const prof = getProfession(prog.profession) || getProfession('blade');
      const map = getMap(this.strategy.mapId) || MAPS[0];
      const cs = playerCombatStats(profile);
      this.renderer.drawIdleScene({
        nickName: profile.userInfo.nickName,
        profName: prof.name,
        level: prog.level,
        exp: prog.exp,
        needExp: prog.level * 100,
        mapName: map.name,
        mapChapter: map.chapter,
        recLevel: map.recLevel + '~' + map.maxLevel,
        power: prog.power,
        gold: profile.wallet.gold,
        equipped: profile.equipped,
        kills: this.kills,
        totalExp: this.totalExp,
        idleActive: this.idleActive,
        feedback: this.feedback,
        dropLog: this.dropLog,
        unlockFlash: this.unlockFlash,
        strategy: this.strategy,
        atk: cs.atk,
        def: cs.def
      });
    }
  }
}

module.exports = { Game, STATE };
