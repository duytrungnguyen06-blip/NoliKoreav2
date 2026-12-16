/**
 * NoliKorea V6 — Gamification Module (XP & Streak)
 * Quản lý điểm kinh nghiệm (XP) đơn giản, tăng động lực học tập mỗi ngày.
 */

import { $ } from './utils.js';

export class XPManager {
  constructor(store) {
    this.store = store;
  }

  /**
   * Lấy tổng XP hiện tại của người học
   * @returns {number}
   */
  getXP() {
    return this.store?.state?.db?.xp || (window.db && window.db.xp) || 0;
  }

  /**
   * Cộng điểm XP và hiển thị hiệu ứng
   * @param {number} amount - Số XP được thưởng
   * @param {string} reason - Lý do (VD: 'Hoàn thành bài học', 'Trả lời đúng')
   */
  addXP(amount, reason = '') {
    if (amount <= 0) return;
    const current = this.getXP();
    const next = current + amount;

    if (this.store?.state?.db) {
      this.store.state.db.xp = next;
      this.store.save();
    } else if (window.db) {
      window.db.xp = next;
      if (typeof window.save === 'function') window.save();
    }
    try {
      localStorage.setItem('kla_xp', String(next));
    } catch {}

    this.renderBadge();
    this.showFloatingXP(amount, reason);

    if (typeof window !== 'undefined' && window.NoliGamification?.checkAccessoryUnlocks) {
      window.NoliGamification.checkAccessoryUnlocks(current, next);
    }
  }

  /**
   * Cập nhật badge XP trên thanh header
   */
  renderBadge() {
    const badge = $('headerXPCount');
    if (badge) {
      badge.textContent = this.getXP().toLocaleString();
    }
  }

  /**
   * Hiển thị pop-up nhỏ khi nhận XP
   * @param {number} amount 
   * @param {string} reason 
   */
  showFloatingXP(amount, reason) {
    const el = document.createElement('div');
    el.className = 'xp-toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `⚡ <b>+${amount} XP</b> ${reason ? `<small>(${reason})</small>` : ''}`;
    document.body.appendChild(el);

    setTimeout(() => {
      el.classList.add('xp-toast-fade');
      setTimeout(() => el.remove(), 400);
    }, 2200);
  }
}

let xpInstance = null;
export function getXPManager(store) {
  if (!xpInstance) {
    xpInstance = new XPManager(store);
  }
  return xpInstance;
}

if (typeof window !== 'undefined') {
  window.NoliXP = {
    add: (amount, reason) => getXPManager().addXP(amount, reason),
    get: () => getXPManager().getXP(),
    render: () => getXPManager().renderBadge(),
  };
}
