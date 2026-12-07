/**
 * game.js - 小游戏入口桩（原生 Canvas 小游戏）
 *
 * 说明：
 * - 业务真相源在 src/，本文件只做入口：建画布、实例化 Game、绑定事件、驱动主循环。
 * - 云开关由 CloudClient 内部判定：仅真微信环境开启，浏览器预览 / Node 测试关闭。
 */

const { Game } = require('./src/core/Game');

// 微信小游戏入口：canvas 由平台注入
// eslint-disable-next-line no-undef
const canvas = (typeof wx !== 'undefined' && wx.createCanvas) ? wx.createCanvas() : null;

if (canvas) {
  const game = new Game(canvas);

  wx.onTouchStart(function () {
    game.handleTouch();
  });

  game.start();

  function loop(now) {
    game.tick(now);
    game.render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 切后台冲刷待写数据（存档骨架）
  wx.onHide(function () {
    const profile = game.account.getProfile();
    game.account.saveProfile(profile);
  });
}

module.exports = { Game };
