/**
 * RenderSystem - Canvas 渲染系统（原生小游戏，非 WXML）
 *
 * 说明：
 * - 负责冷启动首屏（Loading + 健康忠告 + 适龄图标）与挂机主界面绘制。
 * - 只做渲染，不含业务逻辑；状态由 Game 主循环注入。
 * - 挂机界面按设计文档 v0.6 第 3 节反馈节点呈现：伤害飘字、经验跳动、
 *   掉落日志、战力跃动、解锁提示，硬约束 0.1 秒内可见。
 * - 设计基准 750×1334（竖屏），运行时按实际画布等比缩放。
 */

const GameConfig = require('../config/GameConfig');

const DESIGN_W = 750;
const DESIGN_H = 1334;

// 触摸命中区域（设计坐标系，750×1334），与绘制按钮共用
const HIT_AREAS = [
  { action: 'toggle',         x: 40,  y: 620,  w: 330, h: 90 },
  { action: 'map_next',       x: 390, y: 620,  w: 320, h: 90 },
  { action: 'auto_equip',     x: 40,  y: 1120, w: 330, h: 80 },
  { action: 'auto_challenge', x: 390, y: 1120, w: 320, h: 80 }
];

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

  /**
   * 触摸命中判定：把屏幕坐标换算到设计坐标后匹配按钮区域
   * @returns {string|null} action 名
   */
  hitTest(screenX, screenY) {
    const x = screenX / (this.scaleX || 1);
    const y = screenY / (this.scaleY || 1);
    for (const area of HIT_AREAS) {
      if (x >= area.x && x <= area.x + area.w && y >= area.y && y <= area.y + area.h) {
        return area.action;
      }
    }
    return null;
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
    c.fillStyle = '#0e1020';
    c.fillRect(0, 0, DESIGN_W, DESIGN_H);

    c.fillStyle = '#e8c87a';
    c.font = 'bold 52px sans-serif';
    c.textAlign = 'center';
    c.fillText(GameConfig.GAME_NAME.split('').join(' '), DESIGN_W / 2, 300);

    c.fillStyle = '#9aa0b8';
    c.font = '26px sans-serif';
    c.fillText(loadingText || '正在开辟天地…', DESIGN_W / 2, 380);

    c.fillStyle = '#c8ccd8';
    c.font = '24px sans-serif';
    const lines = (launch.admonition || '').split('\n');
    lines.forEach(function (line, i) {
      c.fillText(line, DESIGN_W / 2, 620 + i * 40);
    });

    if (this.ageIconImg && this.ageIconImg.width) {
      const iconSize = 180;
      c.drawImage(this.ageIconImg, DESIGN_W / 2 - iconSize / 2, 760, iconSize, iconSize * 1.24);
    } else {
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

  /** 绘制按钮（坐标与 HIT_AREAS 一致） */
  _button(c, area, label, active, color) {
    c.fillStyle = active ? (color || '#2e6b52') : '#22263a';
    c.fillRect(area.x, area.y, area.w, area.h);
    c.strokeStyle = active ? (color || '#5fd0a0') : '#3a3f58';
    c.lineWidth = 2;
    c.strokeRect(area.x, area.y, area.w, area.h);
    c.fillStyle = active ? '#ffffff' : '#8a90a8';
    c.font = '26px sans-serif';
    c.textAlign = 'center';
    c.fillText(label, area.x + area.w / 2, area.y + 56);
  }

  /**
   * 绘制挂机主界面（核心循环 + 反馈）
   * @param {object} state Game.render 注入的视图状态
   */
  drawIdleScene(state) {
    if (!this._begin()) return;
    const c = this.ctx;
    const s = state || {};
    const now = s.at || 0;

    c.fillStyle = '#12162a';
    c.fillRect(0, 0, DESIGN_W, DESIGN_H);

    // 标题 + 地图
    c.fillStyle = '#e8c87a';
    c.font = 'bold 40px sans-serif';
    c.textAlign = 'center';
    c.fillText('挂机修炼', DESIGN_W / 2, 100);
    c.fillStyle = '#9aa0b8';
    c.font = '24px sans-serif';
    c.fillText('第' + (s.mapChapter || 1) + '章 · ' + (s.mapName || '首阳山') + '（推荐 Lv.' + (s.recLevel || '1~30') + '）', DESIGN_W / 2, 150);

    // 角色信息
    c.fillStyle = '#ffffff';
    c.font = '26px sans-serif';
    c.textAlign = 'left';
    c.fillText('道友：' + (s.nickName || '道友'), 60, 220);
    c.fillText('职业：' + (s.profName || '刀') + '　Lv.' + (s.level || 1), 60, 265);
    c.fillText('战力：' + (s.power || 0), 60, 310);
    c.fillText('金币：' + (s.gold || 0), 60, 355);
    c.fillText('攻/防：' + (s.atk || 0) + ' / ' + (s.def || 0), 60, 400);

    // 经验条（跳动反馈）
    const exp = s.exp || 0;
    const need = s.needExp || 100;
    const ratio = Math.min(1, exp / need);
    c.fillStyle = '#22263a';
    c.fillRect(60, 430, 630, 18);
    c.fillStyle = '#5aa9e6';
    c.fillRect(60, 430, 630 * ratio, 18);
    c.fillStyle = '#8a90a8';
    c.font = '20px sans-serif';
    c.fillText('经验 ' + exp + ' / ' + need, 60, 470);

    // 装备栏
    const slots = [
      { key: 'weapon', label: '兵刃' },
      { key: 'armor',  label: '护甲' },
      { key: 'charm',  label: '灵佩' }
    ];
    c.font = '20px sans-serif';
    slots.forEach(function (slot, i) {
      const eq = s.equipped && s.equipped[slot.key];
      c.fillStyle = eq ? (eq.color || '#ffffff') : '#5a5f78';
      c.fillText(slot.label + '：' + (eq ? eq.qualityName + ' +' + eq.power : '空'), 60, 520 + i * 34);
    });

    // 击杀统计
    c.fillStyle = '#9aa0b8';
    c.font = '22px sans-serif';
    c.fillText('累计击杀：' + (s.kills || 0) + '　累计经验：' + (s.totalExp || 0), 60, 650);

    // 反馈：伤害飘字（0.1 秒内可见，硬约束）
    const fb = s.feedback || {};
    if (fb.damage) {
      const age = Math.max(0, now - (fb.at || now));
      const floatY = 300 - Math.min(60, age / 12);
      c.fillStyle = fb.crit ? '#e8a13a' : '#ff6b6b';
      c.font = 'bold ' + (fb.crit ? 48 : 38) + 'px sans-serif';
      c.textAlign = 'center';
      c.fillText((fb.crit ? '暴击 -' : '-') + fb.damage, DESIGN_W / 2, floatY);
    }
    if (fb.exp || fb.gold) {
      c.fillStyle = '#5fd0a0';
      c.font = '24px sans-serif';
      c.textAlign = 'center';
      c.fillText('+' + (fb.exp || 0) + ' 经验  +' + (fb.gold || 0) + ' 金币', DESIGN_W / 2, 700);
    }

    // 操作按钮（命中区域与 HIT_AREAS 一致）
    const areas = HIT_AREAS;
    this._button(c, areas[0], s.idleActive ? '暂停挂机' : '继续挂机', s.idleActive, '#2e6b52');
    this._button(c, areas[1], '挑战更高层', true, '#6b4e2e');
    c.fillStyle = '#6b7085';
    c.font = '20px sans-serif';
    c.textAlign = 'center';
    c.fillText('挂机开关', areas[0].x + areas[0].w / 2, areas[0].y + 118);
    c.fillText('战力达标即可挑战', areas[1].x + areas[1].w / 2, areas[1].y + 118);

    // 掉落日志（最近 5 条）
    const logs = s.dropLog || [];
    if (logs.length) {
      c.textAlign = 'left';
      c.font = '20px sans-serif';
      logs.slice(0, 5).forEach(function (item, i) {
        c.fillStyle = item.color || '#c8ccd8';
        c.fillText('获得 ' + item.text, 60, 780 + i * 30);
      });
    }

    // 解锁提示（新系统入口亮起）
    const flash = s.unlockFlash;
    if (flash && now - (flash.at || 0) < 3000) {
      c.fillStyle = '#e8c87a';
      c.font = 'bold 30px sans-serif';
      c.textAlign = 'center';
      c.fillText(flash.text, DESIGN_W / 2, 980);
    }

    // 策略开关
    const st = s.strategy || {};
    this._button(c, areas[2], '自动穿戴：' + (st.autoEquip ? '开' : '关'), !!st.autoEquip);
    this._button(c, areas[3], '自动挑战：' + (st.autoChallenge ? '开' : '关'), !!st.autoChallenge);

    // 底部常驻健康忠告（合规）
    c.fillStyle = '#6b7085';
    c.font = '18px sans-serif';
    c.textAlign = 'center';
    c.fillText('适度游戏益脑，沉迷游戏伤身', DESIGN_W / 2, DESIGN_H - 60);
    this._end();
  }
}

module.exports = RenderSystem;
