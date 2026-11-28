// 课程任务模块：任务的增删改查、完成切换、筛选与渲染。
(function (global) {
  var currentFilter = 'all';
  var currentCourse = 'all';
  var editingId = null;

  function getTasks() { return Store.getTasks(); }
  function saveTasks(tasks) { Store.saveTasks(tasks); }

  function matchesFilter(task) {
    if (currentCourse !== 'all' && task.course !== currentCourse) return false;
    switch (currentFilter) {
      case 'pending': return !task.completed;
      case 'completed': return task.completed;
      case 'overdue': return Utils.isOverdue(task);
      default: return true;
    }
  }

  function renderCourseFilter() {
    var select = document.getElementById('course-filter');
    if (!select) return;
    var tasks = getTasks();
    var courses = [];
    tasks.forEach(function (t) {
      if (t.course && courses.indexOf(t.course) === -1) courses.push(t.course);
    });
    courses.sort(function (a, b) { return a.localeCompare(b, 'zh-Hans-CN'); });

    // 若当前选中的课程已被删除，回退到「全部课程」
    if (currentCourse !== 'all' && courses.indexOf(currentCourse) === -1) {
      currentCourse = 'all';
    }

    var html = '<option value="all">全部课程</option>';
    courses.forEach(function (c) {
      html += '<option value="' + Utils.escapeHtml(c) + '"' + (c === currentCourse ? ' selected' : '') + '>' + Utils.escapeHtml(c) + '</option>';
    });
    select.innerHTML = html;
  }

  function render() {
    renderCourseFilter();
    var list = document.getElementById('task-list');
    var empty = document.getElementById('task-empty');
    var tasks = getTasks().filter(matchesFilter);

    // 排序：未完成在前、按截止日期从近到远（升序）；已完成在后
    tasks.sort(function (a, b) {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return (a.dueDate || '').localeCompare(b.dueDate || '');
    });

    list.innerHTML = '';
    empty.hidden = tasks.length !== 0;
    tasks.forEach(function (task) { list.appendChild(renderItem(task)); });

    // 任务数据变化会影响到概览统计
    if (global.OverviewModule) OverviewModule.render();
  }

  function renderItem(task) {
    var overdue = Utils.isOverdue(task);
    var el = document.createElement('div');
    el.className = 'task-item' + (task.completed ? ' done' : '');
    el.innerHTML =
      '<div class="task-main">' +
        '<label class="check">' +
          '<input type="checkbox"' + (task.completed ? ' checked' : '') + '>' +
          '<span class="task-name">' + Utils.escapeHtml(task.name) + '</span>' +
        '</label>' +
        '<div class="task-meta">' +
          '<span class="badge course">' + Utils.escapeHtml(task.course) + '</span>' +
          '<span class="badge prio prio-' + task.priority + '">' + Utils.prioLabel(task.priority) + '</span>' +
          (overdue ? '<span class="badge overdue">已逾期</span>' : '') +
          '<span class="due">' + Utils.formatDate(task.dueDate) + ' 截止</span>' +
        '</div>' +
        (task.notes ? '<p class="task-notes">' + Utils.escapeHtml(task.notes) + '</p>' : '') +
      '</div>' +
      '<div class="task-actions">' +
        '<button class="btn small" type="button" data-action="edit">编辑</button>' +
        '<button class="btn small danger" type="button" data-action="delete">删除</button>' +
      '</div>';

    el.querySelector('input[type=checkbox]').addEventListener('change', function () {
      toggleTask(task.id);
    });
    el.querySelector('[data-action=edit]').addEventListener('click', function () {
      openForm(task);
    });
    el.querySelector('[data-action=delete]').addEventListener('click', function () {
      removeTask(task.id);
    });
    return el;
  }

  function toggleTask(id) {
    var tasks = getTasks();
    var task = tasks.find(function (t) { return t.id === id; });
    if (!task) return;
    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    saveTasks(tasks);
    render();
  }

  function removeTask(id) {
    var tasks = getTasks();
    var task = tasks.find(function (t) { return t.id === id; });
    if (!task) return;
    if (!confirm('确定删除任务「' + task.name + '」吗？')) return;
    saveTasks(tasks.filter(function (t) { return t.id !== id; }));
    render();
  }

  function openForm(task) {
    editingId = task ? task.id : null;
    var form = document.getElementById('task-form');
    form.reset();
    document.getElementById('task-modal-title').textContent = task ? '编辑任务' : '新增任务';
    if (task) {
      form.elements.name.value = task.name || '';
      form.elements.course.value = task.course || '';
      form.elements.dueDate.value = task.dueDate || '';
      form.elements.priority.value = task.priority || 'medium';
      form.elements.notes.value = task.notes || '';
    } else {
      form.elements.priority.value = 'medium';
    }
    showModal('task-modal');
  }

  function onSubmit(e) {
    e.preventDefault();
    var form = e.target;
    var nameEl = form.elements.name;
    var courseEl = form.elements.course;
    var dueEl = form.elements.dueDate;
    var name = nameEl.value.trim();
    var course = courseEl.value.trim();
    var dueDate = dueEl.value;

    // 清除旧的错误标记
    [nameEl, courseEl, dueEl].forEach(function (el) { el.classList.remove('invalid'); });

    if (!name) { nameEl.classList.add('invalid'); nameEl.focus(); toast('请填写任务名称', 'error'); return; }
    if (!course) { courseEl.classList.add('invalid'); courseEl.focus(); toast('请填写所属课程', 'error'); return; }
    if (!dueDate) { dueEl.classList.add('invalid'); dueEl.focus(); toast('请选择截止日期', 'error'); return; }

    var data = {
      name: name,
      course: course,
      dueDate: dueDate,
      priority: form.elements.priority.value,
      notes: form.elements.notes.value.trim()
    };

    var wasEdit = editingId;
    var tasks = getTasks();
    if (wasEdit) {
      var task = tasks.find(function (t) { return t.id === wasEdit; });
      if (task) Object.assign(task, data);
    } else {
      tasks.push(Object.assign({}, data, {
        id: Utils.genId(),
        completed: false,
        completedAt: null,
        createdAt: new Date().toISOString()
      }));
    }
    saveTasks(tasks);
    hideModal('task-modal');
    editingId = null;
    render();
    toast(wasEdit ? '任务已更新' : '任务已添加', 'success');
  }

  function setFilter(filter) {
    currentFilter = filter;
    var bar = document.getElementById('task-filter');
    Array.prototype.forEach.call(bar.querySelectorAll('.chip'), function (chip) {
      chip.classList.toggle('active', chip.getAttribute('data-filter') === filter);
    });
    render();
  }

  function init() {
    document.getElementById('btn-add-task').addEventListener('click', function () { openForm(null); });
    document.getElementById('task-form').addEventListener('submit', onSubmit);
    document.getElementById('task-filter').addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (chip) setFilter(chip.getAttribute('data-filter'));
    });
    document.getElementById('course-filter').addEventListener('change', function (e) {
      currentCourse = e.target.value;
      render();
    });
    render();
  }

  global.TasksModule = { init: init, render: render, openForm: openForm };
})(window);
