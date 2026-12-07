/**
 * settle - 离线收益结算与对局记录（B-2 骨架）
 * 结算离线挂机收益，写入 match_records；settle 后同步版本。
 * 注意：集合已存在（ResourceExist）不能误判为不存在（框架已知坑）。
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async function (event) {
  const wxCtx = cloud.getWXContext();
  const openid = wxCtx.OPENID;
  if (!openid) return { ok: false, error: 'NO_OPENID' };
  const accountId = 'acc_' + openid;

  const offlineMs = event.offlineMs || 0;
  const reward = event.reward || { exp: 0, gold: 0 };

  // 写对局/结算记录（集合不存在时补建）
  try {
    await db.collection('match_records').add({
      data: {
        accountId: accountId,
        type: 'idle_settle',
        offlineMs: offlineMs,
        reward: reward,
        createdAt: Date.now()
      }
    });
  } catch (e) {
    const msg = (e && e.message) || '';
    if (/not exist|collection not exists|-502005/i.test(msg)) {
      try {
        await db.createCollection('match_records');
        await db.collection('match_records').add({
          data: {
            accountId: accountId,
            type: 'idle_settle',
            offlineMs: offlineMs,
            reward: reward,
            createdAt: Date.now()
          }
        });
      } catch (e2) { return { ok: false, error: (e2 && e2.message) || 'SETTLE_FAILED' }; }
    }
    // ResourceExist（已存在）不视为错误，流程继续
  }

  return { ok: true, accountId: accountId, reward: reward, version: event.version || 1 };
};
