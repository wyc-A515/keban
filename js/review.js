// 复习计划模块：计划与每日复习内容的增删改查、完成切换与渲染。
// 说明：本轮为手动添加每日内容。后续接入 DeepSeek 自动生成时，
// 只需在“提交计划后”增加一个服务端调用步骤，用返回结果填充 reviewItems，
// 数据结构和渲染逻辑无需大改；DeepSeek 密钥只存在于服务端。
(function (global) {
  var editingPlanId = null;
  var editingItemId = null;

  function getPlans() { return Store.getReviewPlans(); }
  function savePlans(plans) { Store.saveReviewPlans(plans); }
  function getItems() { return Store.getReviewItems(); }
  function saveItems(items) { Store.saveReviewItems(items); }

  function render() {
    var list = document.getElementById('plan-list');
    var empty = document.getElementById('plan-empty');
    var plans = getPlans();
    list.innerHTML = '';
    empty.hidden = plans.length !== 0;
    plans.forEach(function (plan) { list.appendChild(renderPlan(plan)); });
  }

  function renderPlan(plan) {
    var items = getItems()
      .filter(function (i) { return i.planId === plan.id; })
      .sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); });

    var doneCount = items.filter(function (i) { return i.completed; }).length;
    var total = items.length;
    var progress = total ? Math.round(doneCount / total * 100) : 0;

    var el = document.createElement('div');
    el.className = 'plan-card';
    el.innerHTML =
      '<div class="plan-head">' +
        '<div class="plan-title">' +
          '<h3>' + Utils.escapeHtml(plan.subject) + '</h3>' +
          '<p class="plan-goal">' + Utils.escapeHtml(plan.goal) + '</p>' +
        '</div>' +
        '<div class="plan-actions">' +
          '<button class="btn small" type="button" data-action="edit">修改计划</button>' +
          '<button class="btn small danger" type="button" data-action="delete">删除</button>' +
        '</div>' +
      '</div>' +
      '<div class="plan-meta">' +
        '<span>' + Utils.formatDate(plan.startDate) + ' ~ ' + Utils.formatDate(plan.endDate) + '</span>' +
        '<span>每天 ' + plan.dailyHours + ' 小时</span>' +
        '<span>完成 ' + doneCount + '/' + total + '</span>' +
      '</div>' +
      '<div class="progress"><div class="progress-bar" style="width:' + progress + '%"></div></div>' +
      '<div class="item-list"></div>' +
      '<button class="btn small primary" type="button" data-action="add-item">+ 添加每日内容</button>';

    var itemList = el.querySelector('.item-list');
    if (items.length === 0) {
      itemList.innerHTML = '<p class="empty-sub">还没有每日内容，点击下方「添加每日内容」。</p>';
    } else {
      items.forEach(function (it) { itemList.appendChild(renderItem(it)); });
    }

    el.querySelector('[data-action=edit]').addEventListener('click', function () { openPlanForm(plan); });
    el.querySelector('[data-action=delete]').addEventListener('click', function () { removePlan(plan.id); });
    el.querySelector('[data-action=add-item]').addEventListener('click', function () { openItemForm(plan.id, null); });

    itemList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit') openItemForm(plan.id, id);
      else if (btn.getAttribute('data-action') === 'delete') removeItem(id);
    });
    itemList.addEventListener('change', function (e) {
      var cb = e.target;
      if (cb.getAttribute('data-action') === 'toggle') toggleItem(cb.getAttribute('data-id'), cb.checked);
    });

    return el;
  }

  function renderItem(it) {
    var el = document.createElement('div');
    el.className = 'review-item' + (it.completed ? ' done' : '');
    el.innerHTML =
      '<input type="checkbox" data-action="toggle" data-id="' + it.id + '"' + (it.completed ? ' checked' : '') + '>' +
      '<div class="review-item-body">' +
        '<span class="review-date">' + Utils.formatDate(it.date) + '</span>' +
        '<span class="review-content">' + Utils.escapeHtml(it.content) + '</span>' +
      '</div>' +
      '<div class="review-item-actions">' +
        '<button class="btn tiny" type="button" data-action="edit" data-id="' + it.id + '">编辑</button>' +
        '<button class="btn tiny danger" type="button" data-action="delete" data-id="' + it.id + '">删除</button>' +
      '</div>';
    return el;
  }

  function toggleItem(id, checked) {
    var items = getItems();
    var it = items.find(function (x) { return x.id === id; });
    if (!it) return;
    it.completed = checked;
    saveItems(items);
    render();
  }

  function removeItem(id) {
    var items = getItems();
    var it = items.find(function (x) { return x.id === id; });
    if (!it) return;
    if (!confirm('确定删除 ' + Utils.formatDate(it.date) + ' 的复习内容吗？')) return;
    saveItems(items.filter(function (x) { return x.id !== id; }));
    render();
  }

  function removePlan(id) {
    var plans = getPlans();
    var plan = plans.find(function (p) { return p.id === id; });
    if (!plan) return;
    if (!confirm('确定删除复习计划「' + plan.subject + '」及其全部内容吗？')) return;
    savePlans(plans.filter(function (p) { return p.id !== id; }));
    saveItems(getItems().filter(function (i) { return i.planId !== id; }));
    render();
  }

  function openPlanForm(plan) {
    editingPlanId = plan ? plan.id : null;
    var form = document.getElementById('plan-form');
    form.reset();
    document.getElementById('plan-modal-title').textContent = plan ? '修改复习计划' : '新增复习计划';
    if (plan) {
      form.elements.subject.value = plan.subject || '';
      form.elements.goal.value = plan.goal || '';
      form.elements.startDate.value = plan.startDate || '';
      form.elements.endDate.value = plan.endDate || '';
      form.elements.dailyHours.value = plan.dailyHours || 2;
    } else {
      form.elements.dailyHours.value = 2;
    }
    showModal('plan-modal');
  }

  function onSubmitPlan(e) {
    e.preventDefault();
    var form = e.target;
    var subject = form.elements.subject.value.trim();
    var goal = form.elements.goal.value.trim();
    var startDate = form.elements.startDate.value;
    var endDate = form.elements.endDate.value;
    var dailyHours = parseFloat(form.elements.dailyHours.value);

    if (!subject) { toast('请填写复习科目', 'error'); return; }
    if (!goal) { toast('请填写学习目标', 'error'); return; }
    if (!startDate || !endDate) { toast('请选择开始和结束日期', 'error'); return; }
    if (endDate < startDate) { toast('结束日期不能早于开始日期', 'error'); return; }
    if (!dailyHours || dailyHours <= 0 || dailyHours > 24) { toast('每天可用时间需大于 0 且不超过 24 小时', 'error'); return; }

    var data = { subject: subject, goal: goal, startDate: startDate, endDate: endDate, dailyHours: dailyHours };
    var plans = getPlans();
    if (editingPlanId) {
      var plan = plans.find(function (p) { return p.id === editingPlanId; });
      if (plan) Object.assign(plan, data, { updatedAt: new Date().toISOString() });
    } else {
      plans.push(Object.assign({}, data, {
        id: Utils.genId(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }));
    }
    savePlans(plans);
    hideModal('plan-modal');
    var wasEdit = editingPlanId;
    editingPlanId = null;
    render();
    toast(wasEdit ? '复习计划已更新' : '复习计划已创建', 'success');
  }

  function openItemForm(planId, itemId) {
    editingItemId = itemId || null;
    var form = document.getElementById('item-form');
    form.reset();
    form.elements.planId.value = planId;
    document.getElementById('item-modal-title').textContent = itemId ? '编辑复习内容' : '添加复习内容';
    if (itemId) {
      var it = getItems().find(function (x) { return x.id === itemId; });
      if (it) {
        form.elements.date.value = it.date || '';
        form.elements.content.value = it.content || '';
      }
    }
    showModal('item-modal');
  }

  function onSubmitItem(e) {
    e.preventDefault();
    var form = e.target;
    var planId = form.elements.planId.value;
    var date = form.elements.date.value;
    var content = form.elements.content.value.trim();

    if (!date) { toast('请选择日期', 'error'); return; }
    if (!content) { toast('请填写复习内容', 'error'); return; }

    var plan = getPlans().find(function (p) { return p.id === planId; });
    if (plan && (date < plan.startDate || date > plan.endDate)) {
      toast('复习内容日期需在计划范围内（' + Utils.formatDate(plan.startDate) + ' ~ ' + Utils.formatDate(plan.endDate) + '）', 'error');
      return;
    }

    var items = getItems();
    if (editingItemId) {
      var it = items.find(function (x) { return x.id === editingItemId; });
      if (it) Object.assign(it, { date: date, content: content });
    } else {
      items.push({ id: Utils.genId(), planId: planId, date: date, content: content, completed: false });
    }
    saveItems(items);
    hideModal('item-modal');
    var wasEdit = editingItemId;
    editingItemId = null;
    render();
    toast(wasEdit ? '复习内容已更新' : '复习内容已添加', 'success');
  }

  function init() {
    document.getElementById('btn-add-plan').addEventListener('click', function () { openPlanForm(null); });
    document.getElementById('plan-form').addEventListener('submit', onSubmitPlan);
    document.getElementById('item-form').addEventListener('submit', onSubmitItem);
    render();
  }

  global.ReviewModule = { init: init, render: render };
})(window);
