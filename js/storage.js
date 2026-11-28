// 数据保存层：统一封装 localStorage 的读写，供各业务模块调用。
// 结构上把“存储”与“业务逻辑”分离，后续若要改为服务端/数据库，只需替换本文件。
(function (global) {
  const KEYS = {
    tasks: 'keban.tasks',
    reviewPlans: 'keban.reviewPlans',
    reviewItems: 'keban.reviewItems',
    exams: 'keban.exams',
    aiPlan: 'keban.aiPlan'
  };

  function read(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      console.error('读取数据失败：' + key, e);
      return fallback;
    }
  }

  function write(key, value) {
    global.localStorage.setItem(key, JSON.stringify(value));
  }

  const Store = {
    getTasks: function () { return read(KEYS.tasks, []); },
    saveTasks: function (tasks) { write(KEYS.tasks, tasks); },

    getReviewPlans: function () { return read(KEYS.reviewPlans, []); },
    saveReviewPlans: function (plans) { write(KEYS.reviewPlans, plans); },

    getReviewItems: function () { return read(KEYS.reviewItems, []); },
    saveReviewItems: function (items) { write(KEYS.reviewItems, items); },

    getExams: function () { return read(KEYS.exams, []); },
    saveExams: function (exams) { write(KEYS.exams, exams); },

    getAiPlan: function () { return read(KEYS.aiPlan, null); },
    saveAiPlan: function (plan) { write(KEYS.aiPlan, plan); },
    clearAiPlan: function () { global.localStorage.removeItem(KEYS.aiPlan); }
  };

  global.Store = Store;
})(window);
