// 通用纯函数工具：日期、逾期判断、ID、格式化等。
// 设计为不依赖 DOM，便于在 Node 中做逻辑测试。
(function (global) {
  function pad(n) {
    return String(n).padStart(2, '0');
  }

  // 本地时区的今天，返回 YYYY-MM-DD（不用 toISOString，避免 UTC 偏移导致日期错位）
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function isValidDate(str) {
    return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
  }

  // 逾期规则：未完成 且 截止日期早于今天；今天截止不算逾期，已完成不算逾期。
  function isOverdue(task, today) {
    const t = today || todayStr();
    return Boolean(task) && !task.completed && isValidDate(task.dueDate) && task.dueDate < t;
  }

  function genId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function formatDate(str) {
    if (!isValidDate(str)) return '';
    const parts = str.split('-');
    return parts[0] + '年' + Number(parts[1]) + '月' + Number(parts[2]) + '日';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function prioLabel(p) {
    if (p === 'high') return '高';
    if (p === 'low') return '低';
    return '中';
  }

  // 距离某日期（YYYY-MM-DD）还有多少天：负数=已过，0=今天
  function daysUntil(dateStr) {
    if (!isValidDate(dateStr)) return null;
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var target = new Date(dateStr + 'T00:00:00');
    return Math.round((target - today) / 86400000);
  }

  // 格式化 "YYYY-MM-DDTHH:mm" 为 "YYYY年M月D日 HH:mm"
  function formatDateTime(str) {
    if (!str) return '';
    var m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (!m) return String(str);
    return m[1] + '年' + Number(m[2]) + '月' + Number(m[3]) + '日 ' + m[4] + ':' + m[5];
  }

  const Utils = {
    todayStr: todayStr,
    isValidDate: isValidDate,
    isOverdue: isOverdue,
    genId: genId,
    formatDate: formatDate,
    escapeHtml: escapeHtml,
    prioLabel: prioLabel,
    daysUntil: daysUntil,
    formatDateTime: formatDateTime
  };

  global.Utils = Utils;

  // 便于在 Node 中做逻辑测试
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Utils;
  }
})(typeof window !== 'undefined' ? window : globalThis);
