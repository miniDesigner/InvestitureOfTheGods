/**
 * CloudClient - 云存档客户端骨架（B-2 强制预埋）
 *
 * 说明：
 * - 架构阶段只搭骨架与开关，微信账号绑定留到 Stage C。
 * - 云开关仅在真微信环境开启；浏览器预览 / Node 测试保持关闭，不报错。
 * - STAGE_C_TODO: 云环境 ID 三处对齐（本文件 / cloudbaserc.json / 云函数配置）。
 */

const GameConfig = require('../config/GameConfig');

class CloudClient {
  constructor() {
    // 真微信环境才启用云；浏览器 / Node 下 wx 不存在或接口不全则关闭
    this.enabled = false;
    if (typeof wx !== 'undefined' && wx.cloud && wx.cloud.callFunction && wx.cloud.init) {
      this.enabled = true;
    }
    this._inited = false;
    this.envId = GameConfig.CLOUD_ENV_ID;
  }

  /** 懒初始化云环境（Stage C 填入 envId 后生效） */
  ensureInit() {
    if (!this.enabled) return false;
    if (this._inited) return true;
    if (!this.envId) {
      // STAGE_C_TODO: 未配置环境 ID 时不初始化，静默跳过，避免浏览器预览报错
      return false;
    }
    wx.cloud.init({ env: this.envId, traceUser: true });
    this._inited = true;
    return true;
  }

  /** 调用云函数（骨架，Stage C 接入 login/getProfile/putProfile/settle） */
  callFunction(name, data) {
    if (!this.ensureInit()) return Promise.resolve(null);
    return wx.cloud.callFunction({ name, data: data || {} })
      .then(function (res) { return res && res.result; })
      .catch(function () { return null; });
  }
}

module.exports = CloudClient;
