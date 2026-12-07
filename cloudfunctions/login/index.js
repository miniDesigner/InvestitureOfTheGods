/**
 * login - 微信登录云函数（B-2 骨架，Stage C 激活）
 * 取 openid → accountId = acc_<openid> → 写/查 accounts → 返回结果。
 * openid 只在云函数侧使用，不作为实名认证，不写入客户端档案。
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async function () {
  const wxCtx = cloud.getWXContext();
  const openid = wxCtx.OPENID;
  if (!openid) return { ok: false, error: 'NO_OPENID' };

  const accountId = 'acc_' + openid;
  const accounts = db.collection('accounts');
  let doc = null;
  try {
    const res = await accounts.where({ _id: accountId }).get();
    doc = res.data && res.data[0];
  } catch (e) { doc = null; }

  if (!doc) {
    try {
      await accounts.add({
        data: {
          _id: accountId,
          uid: accountId,
          createdAt: Date.now(),
          nickname: ''
        }
      });
    } catch (e) { /* 并发写入已存在则忽略 */ }
  }

  return {
    ok: true,
    accountId: accountId,
    uid: accountId,
    nickname: doc ? (doc.nickname || '') : '',
    openid: openid,
    isNew: !doc
  };
};
