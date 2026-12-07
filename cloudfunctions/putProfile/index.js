/**
 * putProfile - 写入云存档（B-2 骨架）
 * version 乐观锁：仅当传入 version >= 云端版本时写入，避免竞态写空档。
 * 写前 ensureCollection：集合不存在时自动建（规避 -502005）。
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const COLLECTION = 'profiles';

async function ensureCollection() {
  try {
    await db.createCollection(COLLECTION);
  } catch (e) {
    const msg = (e && e.message) || '';
    if (!/ResourceExist|already exist|exist/i.test(msg)) throw e;
    // 已存在视为成功
  }
}

exports.main = async function (event) {
  const wxCtx = cloud.getWXContext();
  const openid = wxCtx.OPENID;
  if (!openid) return { ok: false, error: 'NO_OPENID' };
  const accountId = 'acc_' + openid;
  const profile = event.profile;
  if (!profile) return { ok: false, error: 'NO_PROFILE' };

  await ensureCollection();
  const version = event.version || 1;
  const col = db.collection(COLLECTION);

  try {
    const cur = await col.where({ _id: accountId }).get();
    const existing = cur.data && cur.data[0];
    if (existing && (existing.version || 0) > version) {
      return { ok: false, error: 'VERSION_CONFLICT', cloudProfile: existing.data || existing };
    }
    const payload = Object.assign({}, profile, { version: version, updatedAt: Date.now() });
    if (existing) {
      await col.doc(accountId).update({ data: payload });
    } else {
      await col.add({ data: Object.assign({ _id: accountId }, payload) });
    }
    return { ok: true, version: version };
  } catch (e) {
    return { ok: false, error: (e && e.message) || 'WRITE_FAILED' };
  }
};
