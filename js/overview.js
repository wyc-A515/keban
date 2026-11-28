// 学习概览模块：统计卡片 + 近期待办任务。
(function (global) {
  function render() {
    var tasks = Store.getTasks();
    var total = tasks.length;
    var completed = tasks.filter(function (t) { return t.completed; }).length;
    var pending = total - completed;
    var overdue = tasks.filter(function (t) { return Utils.isOverdue(t); }).length;
    var progress = total ? Math.round(completed / total * 100) : 0;

    document.getElementById('overview-stats').innerHTML =
      '<div class="stat">' +
        '<div class="stat-num">' + total + '</div>' +
        '<div class="stat-label">任务总数</div>' +
      '</div>' +
      '<div class="stat">' +
        '<div class="stat-num">' + pending + '</div>' +
        '<div class="stat-label">待完成</div>' +
      '</div>' +
      '<div class="stat">' +
        '<div class="stat-num overdue-num">' + overdue + '</div>' +
        '<div class="stat-label">已逾期</div>' +
      '</div>' +
      '<div class="stat">' +
        '<div class="stat-num">' + progress + '%</div>' +
        '<div class="stat-label">完成进度</div>' +
      '</div>';

    var upcoming = tasks.filter(function (t) { return !t.completed && t.dueDate; })
      .sort(function (a, b) { return (a.dueDate || '').localeCompare(b.dueDate || ''); })
      .slice(0, 8);

    var box = document.getElementById('overview-upcoming');
    if (upcoming.length === 0) {
      box.innerHTML = '<p class="empty">暂无待办任务，去「课程任务」添加一个吧。</p>';
    } else {
      box.innerHTML = upcoming.map(function (t) {
        var ov = Utils.isOverdue(t);
        return '<div class="task-item compact' + (ov ? ' overdue-row' : '') + '">' +
          '<div class="task-main">' +
            '<span class="task-name">' + Utils.escapeHtml(t.name) + '</span>' +
            '<div class="task-meta">' +
              '<span class="badge course">' + Utils.escapeHtml(t.course) + '</span>' +
              '<span class="badge prio prio-' + t.priority + '">' + Utils.prioLabel(t.priority) + '</span>' +
              (ov ? '<span class="badge overdue">已逾期</span>' : '') +
              '<span class="due">' + Utils.formatDate(t.dueDate) + ' 截止</span>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    renderExams();
    renderPlans();
  }

  function renderExams() {
    var box = document.getElementById('overview-exams');
    if (!box) return;
    var today = Utils.todayStr();
    var exams = Store.getExams().filter(function (e) {
      return (e.examTime || '').slice(0, 10) >= today;
    }).sort(function (a, b) {
      return (a.examTime || '').localeCompare(b.examTime || '');
    }).slice(0, 3);

    if (exams.length === 0) {
      box.innerHTML = '<p class="empty">暂无近期考试，去「考试管理」添加一门吧。</p>';
      return;
    }

    box.innerHTML = exams.map(function (e) {
      var days = Utils.daysUntil((e.examTime || '').slice(0, 10));
      var daysLabel = days === 0 ? '今天考试' : '还有 ' + days + ' 天';
      var daysClass = days === 0 ? 'days-today' : 'days-future';
      return '<div class="exam-item">' +
        '<span class="badge course">' + Utils.escapeHtml(e.course) + '</span>' +
        '<span class="exam-time">' + Utils.formatDateTime(e.examTime) + '</span>' +
        '<span class="badge days-badge ' + daysClass + '">' + daysLabel + '</span>' +
        (e.location ? '<span class="exam-loc">' + Utils.escapeHtml(e.location) + '</span>' : '') +
      '</div>';
    }).join('');
  }

  function renderPlans() {
    var box = document.getElementById('overview-plans');
    if (!box) return;
    var plans = Store.getReviewPlans();
    var items = Store.getReviewItems();

    if (plans.length === 0) {
      box.innerHTML = '<p class="empty">暂无复习计划，去「复习计划」创建一个吧。</p>';
      return;
    }

    box.innerHTML = plans.map(function (p) {
      var pitems = items.filter(function (i) { return i.planId === p.id; });
      var done = pitems.filter(function (i) { return i.completed; }).length;
      var total = pitems.length;
      return '<div class="exam-item">' +
        '<span class="badge course">' + Utils.escapeHtml(p.subject) + '</span>' +
        '<span class="exam-time">' + Utils.formatDate(p.startDate) + ' ~ ' + Utils.formatDate(p.endDate) + '</span>' +
        '<span class="exam-loc">每天 ' + p.dailyHours + ' 小时 · 完成 ' + done + '/' + total + '</span>' +
      '</div>';
    }).join('');
  }

  global.OverviewModule = { render: render };
})(window);
