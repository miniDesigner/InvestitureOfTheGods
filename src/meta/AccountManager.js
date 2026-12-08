/**
 * AccountManager - 本地账号身份管理（B-2/B-3 支撑）
 *
 * 说明：
 * - 本地游客 uid 格式 u_<时间戳>_<随机>，不带 wx_ 前缀。
 * - Stage C 云绑定后：uid 取 accountId = acc_<openid>，旧游客 uid 留作 legacyUid。
 * - 本地存档 key 与云存档主键分离，避免清本地后串档。
 */

const GameConfig = require('../config/GameConfig');
const PlayerProfile = require('./PlayerProfile');

const STORAGE_KEY = 'iog_account';

function genGuestUid() {
  const ts = Date.now();
  const rand = Math.floor(Math.random() * 100000).toString(36);
  return 'u_' + ts + '_' + rand;
}

class AccountManager {
  constructor(storage) {
    // storage 可注入（Node 测试用内存实现），默认微信本地存储
    this.storage = storage || (typeof wx !== 'undefined' && wx.getStorageSync
      ? wx
      : AccountManager.memoryStorage());
    this.account = this._load();
  }

  static memoryStorage() {
    const mem = {};
    return {
      getStorageSync: function (k) { return mem[k]; },
      setStorageSync: function (k, v) { mem[k] = v; }
    };
  }

  _load() {
    let raw = null;
    try { raw = this.storage.getStorageSync(STORAGE_KEY); } catch (e) { raw = null; }
    if (raw && raw.uid) {
      // 旧存档缺核心循环字段（wallet/equipped/inventory）时自动补齐 profile
      // normalizeProfile 原地修改并返回同一对象，无需替换引用
      if (raw.profile) {
        PlayerProfile.normalizeProfile(raw.profile);
      } else {
        raw.profile = PlayerProfile.createDefaultProfile(raw.uid);
      }
      this._save(raw);
      return raw;
    }
    const uid = genGuestUid();
    const acc = { uid: uid, legacyUid: null, profile: PlayerProfile.createDefaultProfile(uid) };
    this._save(acc);
    return acc;
  }

  _save(acc) {
    try { this.storage.setStorageSync(STORAGE_KEY, acc); } catch (e) { /* 存储不可用时降级内存态 */ }
  }

  getUid() { return this.account.uid; }
  getProfile() { return this.account.profile; }

  saveProfile(profile) {
    this.account.profile = profile;
    this.account.profile.updatedAt = Date.now();
    this._save(this.account);
  }

  /**
   * Stage C 云身份绑定：uid 切为 accountId，旧游客 uid 留作 legacyUid。
   * accountId 由云函数 login 返回（acc_<openid>），本阶段不主动调用。
   */
  bindCloudIdentity(accountId) {
    if (!accountId) return;
    if (this.account.uid !== accountId) {
      this.account.legacyUid = this.account.uid;
      this.account.uid = accountId;
      if (this.account.profile) this.account.profile.uid = accountId;
      this._save(this.account);
    }
  }

  resetSession() {
    this.account.legacyUid = null;
    this._save(this.account);
  }
}

module.exports = { AccountManager, STORAGE_KEY, genGuestUid };
