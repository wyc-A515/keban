// AI 学习计划模块：调用服务端 /api/generate-plan，由 DeepSeek 生成学习计划。
// 说明：
// 1. DeepSeek 密钥只存在于服务端，前端只发送任务与计划数据、接收结果。
// 2. 生成结果会连同「数据快照」一起保存；当任务/复习计划被删除、完成或已结束
//    导致快照变化时，打开本页会自动用剩余数据重新生成，保证计划与当前数据一致。
(function (global) {
  var generating = false;

  // 返回当前“生效数据”的快照字符串，用于判断已生成计划是否过期。
  // 生效数据 = 未完成且未逾期的任务 + 未结束的复习计划。
  function computeSnapshot() {
    var today = Utils.todayStr();
    var tasks = Store.getTasks()
      .filter(function (t) { return !t.completed && !Utils.isOverdue(t); })
      .map(function (t) {
        return [t.id, t.name, t.course, t.dueDate, t.priority].join('|');
      })
      .sort();

    var plans = Store.getReviewPlans()
      .filter(function (p) { return p.endDate >= today; })
      .map(function (p) {
        return [p.id, p.subject, p.goal, p.startDate, p.endDate, p.dailyHours].join('|');
      })
      .sort();

    return JSON.stringify({ tasks: tasks, plans: plans });
  }

  // 是否存在可生成计划的有效数据（未完成任务 或 进行中的复习计划）
  function hasActiveData() {
    var today = Utils.todayStr();
    var activeTask = Store.getTasks().some(function (t) { return !t.completed && !Utils.isOverdue(t); });
    var activePlan = Store.getReviewPlans().some(function (p) { return p.endDate >= today; });
    return activeTask || activePlan;
  }

  function render() {
    var box = document.getElementById('aiplan-result');
    if (!box || generating) return;

    var plan = Store.getAiPlan();
    if (!plan || !plan.text) {
      box.innerHTML = '<p class="empty">还没有生成学习计划，点击上方「生成学习计划」开始吧。</p>';
      return;
    }

    // 数据已变化：自动用剩余数据重新生成
    if (computeSnapshot() !== plan.snapshot) {
      Store.clearAiPlan();
      generate();
      return;
    }

    box.innerHTML = '<div class="plan-output">' + Utils.escapeHtml(plan.text) + '</div>';
  }

  function generate() {
    var btn = document.getElementById('btn-generate-plan');
    var box = document.getElementById('aiplan-result');
    if (!btn || !box || generating) return;

    if (!hasActiveData()) {
      box.innerHTML = '<p class="empty">当前没有未完成的任务，也没有进行中的复习计划，暂无可生成的学习计划。</p>';
      return;
    }

    var items = Store.getReviewItems();
    var payload = {
      tasks: Store.getTasks(),
      plans: Store.getReviewPlans().map(function (p) {
        return Object.assign({}, p, {
          items: items.filter(function (i) { return i.planId === p.id; })
        });
      })
    };

    // 生成前先记录本次计划所基于的数据快照
    var snapshot = computeSnapshot();

    generating = true;
    btn.disabled = true;
    box.innerHTML = '<p class="empty">正在生成学习计划，请稍候…</p>';

    fetch('/api/generate-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (resp) {
      return resp.json().then(function (data) {
        if (!resp.ok) throw new Error(data.error || ('请求失败（' + resp.status + '）'));
        return data;
      });
    }).then(function (data) {
      Store.saveAiPlan({
        text: data.plan || '',
        snapshot: snapshot,
        generatedAt: new Date().toISOString()
      });
      generating = false;
      btn.disabled = false;
      render();
    }).catch(function (err) {
      generating = false;
      btn.disabled = false;
      box.innerHTML = '<p class="empty error-text">' + Utils.escapeHtml(err.message) + '</p>';
    });
  }

  function init() {
    var btn = document.getElementById('btn-generate-plan');
    if (btn) btn.addEventListener('click', generate);
    render();
  }

  global.AiPlanModule = { init: init, render: render };
})(window);
