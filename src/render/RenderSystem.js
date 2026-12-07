/**
 * RenderSystem - Canvas 渲染系统（原生小游戏，非 WXML）
 *
 * 说明：
 * - 负责冷启动首屏（Loading + 健康忠告 + 适龄图标）与挂机主界面绘制。
 * - 只做渲染，不含业务逻辑；状态由 Game 主循环注入。
 * - 设计基准 750×1334（竖屏），运行时按实际画布等比缩放。
 */

const GameConfig = require('../config/GameConfig');

const DESIGN_W = 750;
const DESIGN_H = 1334;

class RenderSystem {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    this.scaleX = 1;
    this.scaleY = 1;
    this.ageIconImg = null;
    this.resize(canvas);
  }

  /** 按实际画布尺寸设置等比缩放 */
  resize(canvas) {
    if (!canvas) return;
    this.canvas = canvas;
    const w = canvas.width || DESIGN_W;
    const h = canvas.height || DESIGN_H;
    this.scaleX = w / DESIGN_W;
    this.scaleY = h / DESIGN_H;
  }

  /** 加载适龄图标（复用同一资源，首屏与确认弹窗共用） */
  loadAgeIcon(path) {
    if (!path || typeof wx === 'undefined' || !wx.createImage) return;
    const img = wx.createImage();
    img.onload = function () { /* 图片就绪，下一帧自动绘制 */ };
    img.src = path;
    this.ageIconImg = img;
  }

  _begin() {
    if (!this.ctx) return false;
    this.ctx.save();
    this.ctx.scale(this.scaleX, this.scaleY);
    return true;
  }

  _end() {
    if (this.ctx) this.ctx.restore();
  }

  /** 绘制冷启动首屏：Loading + 健康忠告全文 + 官方适龄图标（B-1） */
  drawLaunchScreen(launch, loadingText) {
    if (!this._begin()) return;
    const c = this.ctx;
    // 背景
    c.fillStyle = '#0e1020';
    c.fillRect(0, 0, DESIGN_W, DESIGN_H);

    // 标题
    c.fillStyle = '#e8c87a';
    c.font = 'bold 52px sans-serif';
    c.textAlign = 'center';
    c.fillText(GameConfig.GAME_NAME.split('').join(' '), DESIGN_W / 2, 300);

    c.fillStyle = '#9aa0b8';
    c.font = '26px sans-serif';
    c.fillText(loadingText || '正在开辟天地…', DESIGN_W / 2, 380);

    // 健康忠告全文（逐字，多行）
    c.fillStyle = '#c8ccd8';
    c.font = '24px sans-serif';
    const lines = (launch.admonition || '').split('\n');
    lines.forEach(function (line, i) {
      c.fillText(line, DESIGN_W / 2, 620 + i * 40);
    });

    // 官方适龄图标（靠近标题显著位置，边长 >= 屏幕最小边 1/10 = 75px @750宽）
    if (this.ageIconImg && this.ageIconImg.width) {
      const iconSize = 180;
      c.drawImage(this.ageIconImg, DESIGN_W / 2 - iconSize / 2, 760, iconSize, iconSize * 1.24);
    } else {
      // 图标未加载时给出占位框（仅开发预览，正式取证须真实图标）
      c.strokeStyle = '#e8c87a';
      c.lineWidth = 2;
      c.strokeRect(DESIGN_W / 2 - 90, 760, 180, 220);
      c.fillStyle = '#e8c87a';
      c.font = '22px sans-serif';
      c.fillText(launch.ageRating || '12+', DESIGN_W / 2, 890);
    }

    c.fillStyle = '#6b7085';
    c.font = '20px sans-serif';
    c.fillText('适龄提示 · ' + (launch.ageRating || '12+'), DESIGN_W / 2, 1040);
    c.fillText('点击进入 · 请合理安排游戏时间', DESIGN_W / 2, 1080);
    this._end();
  }

  /** 绘制适龄确认弹窗（复用同一图标资源） */
  drawConfirmDialog(launch) {
    if (!this._begin()) return;
    const c = this.ctx;
    c.fillStyle = 'rgba(0,0,0,0.72)';
    c.fillRect(0, 0, DESIGN_W, DESIGN_H);
    c.fillStyle = '#ffffff';
    c.font = '30px sans-serif';
    c.textAlign = 'center';
    c.fillText('适龄提示', DESIGN_W / 2, 480);

    c.fillStyle = '#d8dbe5';
    c.font = '24px sans-serif';
    c.fillText(launch.ageNotice || '', DESIGN_W / 2, 560);

    if (this.ageIconImg && this.ageIconImg.width) {
      const iconSize = 180;
      c.drawImage(this.ageIconImg, DESIGN_W / 2 - iconSize / 2, 660, iconSize, iconSize * 1.24);
    }

    c.fillStyle = '#e8c87a';
    c.font = 'bold 30px sans-serif';
    c.fillText('确认并进入游戏', DESIGN_W / 2, 1060);
    this._end();
  }

  /** 绘制挂机主界面（核心玩法骨架） */
  drawIdleScene(state) {
    if (!this._begin()) return;
    const c = this.ctx;
    c.fillStyle = '#12162a';
    c.fillRect(0, 0, DESIGN_W, DESIGN_H);

    c.fillStyle = '#e8c87a';
    c.font = 'bold 40px sans-serif';
    c.textAlign = 'center';
    c.fillText('挂机修炼', DESIGN_W / 2, 140);

    // 角色信息
    c.fillStyle = '#ffffff';
    c.font = '26px sans-serif';
    c.textAlign = 'left';
    c.fillText('道友：' + (state.nickName || '道友'), 60, 230);
    c.fillText('职业：' + (state.profName || '刀'), 60, 280);
    c.fillText('等级：Lv.' + (state.level || 1), 60, 330);

    // 挂机状态区
    c.fillStyle = '#9aa0b8';
    c.fillText('当前地图：' + (state.mapName || '首阳山'), 60, 420);
    c.fillText('累计击杀：' + (state.kills || 0), 60, 470);
    c.fillText('累计经验：' + (state.totalExp || 0), 60, 520);
    c.fillText('战力：' + (state.power || 0), 60, 570);

    c.fillStyle = '#5fd0a0';
    c.font = '24px sans-serif';
    c.fillText(state.idleActive ? '自动挂机中…' : '挂机已暂停', 60, 650);

    // 底部常驻健康忠告（合规）
    c.fillStyle = '#6b7085';
    c.font = '18px sans-serif';
    c.textAlign = 'center';
    c.fillText('适度游戏益脑，沉迷游戏伤身', DESIGN_W / 2, DESIGN_H - 60);
    this._end();
  }
}

module.exports = RenderSystem;
