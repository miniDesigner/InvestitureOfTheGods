/**
 * getProfile - 拉取云存档（B-2 骨架）
 * 按 accountId = acc_<openid> 检索 profiles，返回整档。
 * 清本地数据后按 openid 找回同一份存档（Stage C 验收主线 1）。
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async function () {
  const wxCtx = cloud.getWXContext();
  const openid = wxCtx.OPENID;
  if (!openid) return { ok: false, error: 'NO_OPENID' };
  const accountId = 'acc_' + openid;

  try {
    const res = await db.collection('profiles').where({ _id: accountId }).get();
    const doc = res.data && res.data[0];
    return { ok: true, profile: doc ? doc.data || doc : null, version: doc ? doc.version : 0 };
  } catch (e) {
    return { ok: true, profile: null, version: 0 };
  }
};
