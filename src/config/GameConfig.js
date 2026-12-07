/**
 * GameConfig - 全局配置（架构阶段唯一配置真相源）
 *
 * 说明：
 * - 所有可调参数集中于此，业务代码不散落魔法数字。
 * - 标注 STAGE_C_TODO 的字段留到 Stage C 微信接入时填写。
 * - 适龄等级定稿 12+，改 AGE_RATING 一行即可切换 8+/12+/16+ 官方图标。
 * - 中文正式名「封神世界」：备案/软著/版署三套材料须逐字一致，勿在此处之外另起名。
 */

const GameConfig = {
  // ===== 基础信息 =====
  GAME_NAME: '封神世界',
  GAME_VERSION: '0.1.0',

  // ===== B-1 合规配置 =====
  // 适龄等级：'8+' | '12+' | '16+'，对应 assets/icons/cadpa_*.png
  AGE_RATING: '12+',
  AGE_ICON_MAP: {
    '8+': 'assets/icons/cadpa_8_plus.png',
    '12+': 'assets/icons/cadpa_12_plus.png',
    '16+': 'assets/icons/cadpa_16_plus.png'
  },

  // ===== B-2 云开发配置 =====
  // STAGE_C_TODO: 微信云环境 ID，开通云开发后填入，三处需一致
  // （客户端 CloudClient / cloudbaserc.json / 云函数配置）
  CLOUD_ENV_ID: '',

  // ===== B-3 玩家档案默认值 =====
  DEFAULT_GUEST_NICKNAME: '道友',

  // ===== 挂机核心参数（初版骨架，数值待设计验证）=====
  IDLE_TICK_MS: 1000,          // 挂机心跳周期
  OFFLINE_MAX_HOURS: 12,       // 离线收益上限（小时）
  SAVE_VERSION: 1              // 存档结构版本（配合云存档乐观锁）
};

/** 取当前适龄等级对应的官方图标路径 */
GameConfig.getAgeIconPath = function () {
  return this.AGE_ICON_MAP[this.AGE_RATING] || this.AGE_ICON_MAP['8+'];
};

module.exports = GameConfig;
