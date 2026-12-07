/**
 * ComplianceSystem - 合规系统（B-1 强制预埋）
 *
 * 说明：
 * - 冷启动首屏常驻《健康游戏忠告》全文 + 官方适龄提示图标。
 * - 适龄确认弹窗复用同一图标资源（取自项目资产 CADPA 官方原件）。
 * - 实名核验由腾讯健康系统/中宣系统平台侧统一托管，项目侧不自建、不收集证件号。
 * - 项目侧仅落地：适龄提示常驻 + 首次确认弹窗 + 前端时长管控。
 */

const GameConfig = require('../config/GameConfig');
const { HEALTH_ADMONITION, AGE_NOTICE_TEXT } = require('../data/ComplianceText');

class ComplianceSystem {
  constructor() {
    this.ageRating = GameConfig.AGE_RATING;
    this.iconPath = GameConfig.getAgeIconPath();
    this.admonition = HEALTH_ADMONITION;
    this.ageNotice = AGE_NOTICE_TEXT[this.ageRating] || AGE_NOTICE_TEXT['8+'];
    this.confirmed = false;              // 适龄提示是否已确认
    this.playMsToday = 0;                // 当日累计游戏时长（毫秒，前端计时）
    this.sessionStart = 0;
  }

  /** 首次进入：展示适龄确认，返回首屏需要渲染的合规数据 */
  getLaunchScreen() {
    return {
      admonition: this.admonition,
      ageRating: this.ageRating,
      iconPath: this.iconPath,
      ageNotice: this.ageNotice,
      needConfirm: !this.confirmed
    };
  }

  /** 玩家确认适龄提示 */
  confirmAge() {
    this.confirmed = true;
  }

  /** 开始一局计时 */
  beginSession(now) {
    this.sessionStart = now || Date.now();
  }

  /**
   * 前端时长提醒阈值（分钟）
   * 通用健康提示：每 60 分钟提醒休息一次；不做强制防沉迷拦截（平台侧托管）。
   */
  shouldRemindRest() {
    return this.playMsToday >= 60 * 60 * 1000;
  }

  /** 累计时长（毫秒） */
  addPlayTime(deltaMs) {
    this.playMsToday += Math.max(0, deltaMs || 0);
  }

  /** 跨天重置前端计时（由主循环按日期触发） */
  resetDaily() {
    this.playMsToday = 0;
  }
}

module.exports = ComplianceSystem;
