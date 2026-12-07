/**
 * initCollections - 云集合初始化（B-2）
 * 建立 profiles / accounts / match_records 三个集合。
 * 幂等：已存在的集合（ResourceExist）视为成功，不误判为失败。
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const COLLECTIONS = ['profiles', 'accounts', 'match_records'];

exports.main = async function () {
  const results = [];
  for (const name of COLLECTIONS) {
    try {
      await cloud.database().createCollection(name);
      results.push({ name, ok: true });
    } catch (err) {
      // 集合已存在 = 成功；其他错误才上抛
      const msg = (err && err.message) || '';
      if (/ResourceExist|already exist|exist/i.test(msg)) {
        results.push({ name, ok: true, existed: true });
      } else {
        results.push({ name, ok: false, error: msg });
      }
    }
  }
  return { results };
};
