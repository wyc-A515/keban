// 入口：导航切换、弹窗控制、提示（toast）与初始化。
(function () {
  function showModal(id) {
    var m = document.getElementById(id);
    if (m) m.hidden = false;
    document.body.classList.add('modal-open');
  }

  function hideModal(id) {
    var m = document.getElementById(id);
    if (m) m.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function closeAllModals() {
    Array.prototype.forEach.call(document.querySelectorAll('.modal-mask'), function (m) {
      m.hidden = true;
    });
    document.body.classList.remove('modal-open');
  }

  var toastTimer = null;
  function toast(message, type) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.className = 'toast show ' + (type || 'info');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function switchPage(page) {
    Array.prototype.forEach.call(document.querySelectorAll('.page'), function (p) {
      p.classList.toggle('active', p.id === 'page-' + page);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.classList.toggle('active', t.getAttribute('data-page') === page);
    });
    if (page === 'overview' && window.OverviewModule) OverviewModule.render();
    if (page === 'aiplan' && window.AiPlanModule) AiPlanModule.render();
    closeAllModals();
  }

  function init() {
    // 顶部导航
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.addEventListener('click', function () { switchPage(t.getAttribute('data-page')); });
    });

    // 弹窗关闭：取消按钮 与 点击遮罩
    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (btn) {
      btn.addEventListener('click', closeAllModals);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.modal-mask'), function (mask) {
      mask.addEventListener('click', function (e) { if (e.target === mask) closeAllModals(); });
    });

    TasksModule.init();
    ReviewModule.init();
    ExamsModule.init();
    AiPlanModule.init();
    OverviewModule.render();
  }

  // 暴露给业务模块使用
  window.showModal = showModal;
  window.hideModal = hideModal;
  window.closeAllModals = closeAllModals;
  window.toast = toast;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
