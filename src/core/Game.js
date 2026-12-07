/**
 * Game - 主游戏类与状态机（架构骨架）
 *
 * 状态流：LOADING → COMPLIANCE（适龄确认）→ IDLE（挂机）→ PAUSED
 * 说明：
 * - 本类是架构阶段的可运行骨架：串起合规首屏、挂机心跳、存档。
 * - 云登录/头像昵称打通留到 Stage C；此处只预留挂载点与开关。
 * - 挂机战斗的具体 AI/技能/掉落为后续 Phase 填充，当前验证闭环与渲染。
 */

const GameConfig = require('../config/GameConfig');
const { getProfession, calcBaseStats } = require('../data/Professions');
const { monsterExp } = require('../data/Formulas');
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

    // 首屏合规数据
    this.launch = this.compliance.getLaunchScreen();
    this.renderer.loadAgeIcon(this.launch.iconPath);
  }

  /** 启动：显示首屏，加载完成后进入适龄确认 */
  start() {
    this.state = STATE.LOADING;
    const self = this;
    // 模拟资源加载进度（骨架；正式接资源加载管理器）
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
    this.account.saveProfile(this.account.getProfile());
  }

  /** 处理触摸/点击（骨架：首屏点击确认，主界面点击切挂机开关） */
  handleTouch() {
    if (this.state === STATE.COMPLIANCE) {
      this.confirmAndEnter();
    } else if (this.state === STATE.IDLE || this.state === STATE.PAUSED) {
      this.idleActive = !this.idleActive;
      this.state = this.idleActive ? STATE.IDLE : STATE.PAUSED;
    }
  }

  /**
   * 挂机心跳：击杀怪物、结算经验、升级（骨架逻辑）
   * 战斗细节后续接入战斗系统；此处验证经验公式与存档链路。
   */
  tick(now) {
    if (this.state !== STATE.IDLE) return;
    const dt = now - this.lastTick;
    if (dt < GameConfig.IDLE_TICK_MS) return;
    this.lastTick = now;

    this.compliance.addPlayTime(dt);

    const profile = this.account.getProfile();
    const prog = profile.progress;
    const prof = getProfession(prog.profession) || getProfession('blade');

    // 模拟击杀一只略高于自身等级的怪（ΔL=2，经验加成 0）
    const monsterLevel = prog.level + 2;
    const baseExp = 20 + monsterLevel * 6;
    const exp = monsterExp({
      baseExp: baseExp,
      monsterLevel: monsterLevel,
      playerLevel: prog.level,
      teamSize: 1,
      bonus: 0
    });

    this.kills += 1;
    this.totalExp += exp;
    prog.exp += exp;

    // 升级：需求经验 = 等级 × 100（骨架，待数值验证）
    const needExp = prog.level * 100;
    while (prog.exp >= needExp) {
      prog.exp -= needExp;
      prog.level += 1;
    }

    // 战力：基础属性派生（骨架）
    const stats = calcBaseStats(prof.id, prog.level);
    prog.power = stats.atk * 2 + stats.def * 2 + Math.floor(stats.hp / 10);

    this.account.saveProfile(profile);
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
    this.account.saveProfile(profile);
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
      this.renderer.drawIdleScene({
        nickName: profile.userInfo.nickName,
        profName: prof.name,
        level: prog.level,
        mapName: '首阳山',
        kills: this.kills,
        totalExp: this.totalExp,
        power: prog.power,
        idleActive: this.idleActive
      });
    }
  }
}

module.exports = { Game, STATE };
