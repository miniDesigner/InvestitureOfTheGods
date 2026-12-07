/**
 * PlayerProfile - 玩家档案数据模型（B-3 强制预埋）
 *
 * 说明：
 * - 架构第一版即预留头像昵称字段，Stage C 微信授权直接写入，无需再改数据结构。
 * - 字段白名单严格限定；不存 openid / unionId（据《申报内容总览》§3.4 实名口径）。
 * - 默认游客名可降级：微信授权拒绝时保持游客名，不阻断游戏。
 * - openid 只在云函数侧用于鉴权，客户端仅保留派生的 accountId。
 */

const GameConfig = require('../config/GameConfig');

// 头像昵称字段白名单（Stage C 写入时的唯一合法字段集合）
const USER_INFO_WHITELIST = [
  'nickName', 'avatarUrl', 'gender', 'language',
  'city', 'province', 'country', 'source', 'authorizedAt'
];

/** 创建默认玩家档案（骨架） */
function createDefaultProfile(uid) {
  return {
    version: GameConfig.SAVE_VERSION,
    uid: uid || null,
    userInfo: {
      nickName: GameConfig.DEFAULT_GUEST_NICKNAME,
      avatarUrl: '',
      gender: 0,
      language: '',
      city: '',
      province: '',
      country: '',
      source: 'guest',
      authorizedAt: 0
    },
    progress: {
      level: 1,
      exp: 0,
      profession: 'blade',
      map: 'map_01',
      power: 0
    },
    updatedAt: Date.now()
  };
}

/**
 * 用微信资料字段白名单归一化后写入档案（Stage C 调用）
 * 仅接受白名单字段；nickName 为「微信用户」时忽略，避免假资料覆盖。
 */
function applyWxUserInfo(profile, wxUserInfo) {
  if (!profile || !wxUserInfo) return profile;
  if (!profile.userInfo) profile.userInfo = createDefaultProfile().userInfo;

  // 假资料拦截：微信默认「微信用户」不写入
  if (wxUserInfo.nickName && wxUserInfo.nickName !== '微信用户') {
    for (const key of USER_INFO_WHITELIST) {
      if (Object.prototype.hasOwnProperty.call(wxUserInfo, key)) {
        profile.userInfo[key] = wxUserInfo[key];
      }
    }
    profile.userInfo.source = 'wx';
    profile.userInfo.authorizedAt = Date.now();
    profile.updatedAt = Date.now();
  }
  return profile;
}

module.exports = { USER_INFO_WHITELIST, createDefaultProfile, applyWxUserInfo };
