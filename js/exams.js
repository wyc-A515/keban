// 考试管理模块：记录考试（课程/时间/地点/范围），按考试时间从近到远排列，显示剩余天数。
(function (global) {
  var editingId = null;

  function getExams() { return Store.getExams(); }
  function saveExams(list) { Store.saveExams(list); }

  function examDatePart(examTime) { return (examTime || '').slice(0, 10); }

  function render() {
    var list = document.getElementById('exam-list');
    var empty = document.getElementById('exam-empty');
    var exams = getExams().slice().sort(function (a, b) {
      return (a.examTime || '').localeCompare(b.examTime || '');
    });
    list.innerHTML = '';
    empty.hidden = exams.length !== 0;
    exams.forEach(function (e) { list.appendChild(renderItem(e)); });
  }

  function renderItem(e) {
    var days = Utils.daysUntil(examDatePart(e.examTime));
    var daysLabel = '';
    var daysClass = '';
    if (days !== null) {
      if (days < 0) { daysLabel = '已结束'; daysClass = 'days-past'; }
      else if (days === 0) { daysLabel = '今天考试'; daysClass = 'days-today'; }
      else { daysLabel = '还有 ' + days + ' 天'; daysClass = 'days-future'; }
    }

    var el = document.createElement('div');
    el.className = 'exam-card' + (days !== null && days < 0 ? ' past' : '');
    var html = '';
    html += '<div class="exam-head">';
    html += '<span class="badge course">' + Utils.escapeHtml(e.course) + '</span>';
    if (daysLabel) html += '<span class="badge days-badge ' + daysClass + '">' + daysLabel + '</span>';
    html += '<div class="exam-actions">';
    html += '<button class="btn small" type="button" data-action="edit">编辑</button>';
    html += '<button class="btn small danger" type="button" data-action="delete">删除</button>';
    html += '</div>';
    html += '</div>';
    html += '<div class="exam-field"><span class="exam-label">考试时间</span><p>' + Utils.formatDateTime(e.examTime) + '</p></div>';
    if (e.location) html += '<div class="exam-field"><span class="exam-label">地点</span><p>' + Utils.escapeHtml(e.location) + '</p></div>';
    if (e.scope) html += '<div class="exam-field"><span class="exam-label">考试范围</span><p>' + Utils.escapeHtml(e.scope) + '</p></div>';
    el.innerHTML = html;

    el.querySelector('[data-action=edit]').addEventListener('click', function () { openForm(e); });
    el.querySelector('[data-action=delete]').addEventListener('click', function () { removeExam(e.id); });
    return el;
  }

  function removeExam(id) {
    var list = getExams();
    var e = list.find(function (x) { return x.id === id; });
    if (!e) return;
    if (!confirm('确定删除这门考试吗？')) return;
    saveExams(list.filter(function (x) { return x.id !== id; }));
    render();
    if (global.OverviewModule) OverviewModule.render();
  }

  function openForm(e) {
    editingId = e ? e.id : null;
    var form = document.getElementById('exam-form');
    form.reset();
    document.getElementById('exam-modal-title').textContent = e ? '编辑考试' : '新增考试';
    if (e) {
      form.elements.course.value = e.course || '';
      form.elements.examTime.value = e.examTime || '';
      form.elements.location.value = e.location || '';
      form.elements.scope.value = e.scope || '';
    }
    showModal('exam-modal');
  }

  function onSubmit(ev) {
    ev.preventDefault();
    var form = ev.target;
    var courseEl = form.elements.course;
    var timeEl = form.elements.examTime;
    var course = courseEl.value.trim();
    var examTime = timeEl.value;

    [courseEl, timeEl].forEach(function (el) { el.classList.remove('invalid'); });

    if (!course) { courseEl.classList.add('invalid'); courseEl.focus(); toast('请填写课程', 'error'); return; }
    if (!examTime) { timeEl.classList.add('invalid'); timeEl.focus(); toast('请选择考试时间', 'error'); return; }

    var data = {
      course: course,
      examTime: examTime,
      location: form.elements.location.value.trim(),
      scope: form.elements.scope.value.trim()
    };

    var wasEdit = editingId;
    var list = getExams();
    if (wasEdit) {
      var e = list.find(function (x) { return x.id === wasEdit; });
      if (e) Object.assign(e, data, { updatedAt: new Date().toISOString() });
    } else {
      list.push(Object.assign({}, data, {
        id: Utils.genId(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }));
    }
    saveExams(list);
    hideModal('exam-modal');
    editingId = null;
    render();
    if (global.OverviewModule) OverviewModule.render();
    toast(wasEdit ? '考试已更新' : '考试已添加', 'success');
  }

  function init() {
    document.getElementById('btn-add-exam').addEventListener('click', function () { openForm(null); });
    document.getElementById('exam-form').addEventListener('submit', onSubmit);
    render();
  }

  global.ExamsModule = { init: init, render: render };
})(window);
