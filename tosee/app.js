(function () {
  var KEY = "pwa-tosee";
  var state = Domain.normalizeDev(UI.storeLoad(KEY)) || { projects: [], tasks: [] };
  var filter = "all";
  var STATUS = { idea: "ایده", doing: "در حال انجام", done: "انجام شد" };
  var NEXT = { idea: "doing", doing: "done", done: "idea" };

  function payload() {
    return { app: "tosee", version: 1, projects: state.projects, tasks: state.tasks };
  }
  function persist() { UI.storeSave(KEY, payload()); }

  UI.mount({
    filename: "tosee.json",
    getData: payload,
    setData: function (data) {
      var next = Domain.normalizeDev(data);
      if (!next) return false;
      state = next;
      persist();
      render();
      return true;
    }
  });

  document.getElementById("add-btn").addEventListener("click", function () { editProject(null); });
  document.getElementById("main").addEventListener("click", function (e) {
    var seg = e.target.closest("[data-filter]");
    if (seg) { filter = seg.getAttribute("data-filter"); render(); return; }
    var status = e.target.closest("[data-status]");
    if (status) {
      var task = findTask(status.getAttribute("data-status"));
      if (!task) return;
      task.status = NEXT[task.status] || "idea";
      persist();
      render();
      return;
    }
    var act = e.target.closest("[data-act]");
    if (!act) return;
    var kind = act.getAttribute("data-act");
    var id = act.getAttribute("data-id");
    if (kind === "add-task") editTask(null, id);
    else if (kind === "edit-task") editTask(findTask(id));
    else if (kind === "edit-project") editProject(findProject(id));
  });

  function findProject(id) {
    for (var i = 0; i < state.projects.length; i++) if (state.projects[i].id === id) return state.projects[i];
    return null;
  }
  function findTask(id) {
    for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i];
    return null;
  }

  function editProject(project) {
    UI.openSheet({
      title: project ? "ویرایش پروژه" : "پروژهٔ تازه",
      danger: project ? "حذف پروژه" : "",
      html: '<label class="field"><span>نام پروژه</span><input id="name" class="input" maxlength="80" value="' + UI.esc(project ? project.name : "") + '" placeholder="مثلاً وب‌سایت شخصی"></label>' +
        (project ? '<p class="hint">با حذف پروژه، کارها و ایده‌های زیرش هم پاک می‌شوند.</p>' : ""),
      onSave: function (sheet) {
        var name = Domain.cleanText(sheet.querySelector("#name").value);
        if (!name) { UI.toast("نام پروژه را بنویسید"); return false; }
        if (project) project.name = name;
        else state.projects.push({ id: Domain.uid(), name: name });
        persist();
        render();
        return true;
      }
    }).then(function (result) {
      if (result !== "deleted" || !project) return;
      state.projects = state.projects.filter(function (p) { return p.id !== project.id; });
      state.tasks = state.tasks.filter(function (t) { return t.projectId !== project.id; });
      persist();
      render();
    });
  }

  function editTask(task, projectId) {
    var pid = task ? task.projectId : projectId;
    var options = state.projects.map(function (p) {
      return '<option value="' + UI.esc(p.id) + '"' + (p.id === pid ? " selected" : "") + ">" + UI.esc(p.name) + "</option>";
    }).join("");
    UI.openSheet({
      title: task ? "ویرایش کار" : "کار یا ایده",
      danger: task ? "حذف" : "",
      html:
        '<label class="field"><span>عنوان</span><input id="title" class="input" maxlength="140" value="' + UI.esc(task ? task.title : "") + '" placeholder="مثلاً صفحهٔ درباره"></label>' +
        '<label class="field"><span>پروژه</span><select id="project" class="select">' + options + "</select></label>" +
        '<label class="field"><span>وضعیت</span><select id="status" class="select">' +
        ["idea", "doing", "done"].map(function (id) {
          return '<option value="' + id + '"' + (task && task.status === id ? " selected" : "") + ">" + STATUS[id] + "</option>";
        }).join("") + "</select></label>" +
        '<div class="field"><span>سررسید (اختیاری)</span><button type="button" class="select-btn" id="date-btn"></button></div>',
      onMount: function (sheet) {
        sheet._getDate = UI.wireDate(sheet, "#date-btn", task && task.due ? Jalali.parseKey(task.due) : null, {
          allowClear: true,
          placeholder: "بدون سررسید"
        });
      },
      onSave: function (sheet) {
        var title = Domain.cleanText(sheet.querySelector("#title").value);
        if (!title) { UI.toast("عنوان را بنویسید"); return false; }
        var due = sheet._getDate();
        var row = {
          id: task ? task.id : Domain.uid(),
          projectId: sheet.querySelector("#project").value,
          title: title,
          status: sheet.querySelector("#status").value,
          due: due ? Jalali.key(due) : null
        };
        if (task) {
          var idx = state.tasks.indexOf(task);
          state.tasks[idx] = row;
        } else state.tasks.push(row);
        persist();
        render();
        return true;
      }
    }).then(function (result) {
      if (result !== "deleted" || !task) return;
      state.tasks = state.tasks.filter(function (t) { return t.id !== task.id; });
      persist();
      render();
    });
  }

  function taskRow(task) {
    var due = task.due ? Jalali.formatDayMonth(Jalali.parseKey(task.due)) : "";
    return '<div class="item' + (task.status === "done" ? " done" : "") + '">' +
      '<button type="button" class="grow" data-act="edit-task" data-id="' + UI.esc(task.id) + '"><h3>' + UI.esc(task.title) + "</h3>" +
      (due ? '<div class="meta">تا ' + UI.esc(due) + "</div>" : "") +
      '</button><button type="button" class="badge ' + task.status + '" data-status="' + UI.esc(task.id) + '">' + STATUS[task.status] + "</button></div>";
  }

  function render() {
    var html = '<div class="seg">';
    [["all", "همه"], ["idea", "ایده"], ["doing", "در حال انجام"], ["done", "انجام شد"]].forEach(function (pair) {
      html += '<button type="button" data-filter="' + pair[0] + '" aria-pressed="' + (filter === pair[0] ? "true" : "false") + '">' + pair[1] + "</button>";
    });
    html += "</div>";
    if (!state.projects.length) {
      html += '<div class="empty"><strong>هنوز پروژه‌ای نیست</strong>اول یک پروژه بسازید، بعد ایده‌ها و کارها را زیر همان پروژه بنویسید.</div>';
      document.getElementById("main").innerHTML = html;
      return;
    }
    var rank = { doing: 0, idea: 1, done: 2 };
    state.projects.forEach(function (project) {
      var tasks = state.tasks.filter(function (t) {
        return t.projectId === project.id && (filter === "all" || t.status === filter);
      }).sort(function (a, b) {
        if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
        var da = a.due || "9999-99-99";
        var db = b.due || "9999-99-99";
        if (da !== db) return da < db ? -1 : 1;
        return a.title < b.title ? -1 : 1;
      });
      html += '<section class="card"><div class="card-head"><h2>' + UI.esc(project.name) + "</h2>" +
        '<button type="button" class="linkish" data-act="edit-project" data-id="' + UI.esc(project.id) + '">ویرایش</button></div>';
      html += tasks.length ? tasks.map(taskRow).join("") : '<p class="meta">در این وضعیت کاری نیست.</p>';
      html += '<button type="button" class="linkish" data-act="add-task" data-id="' + UI.esc(project.id) + '">افزودن کار</button></section>';
    });
    document.getElementById("main").innerHTML = html;
  }

  render();
})();
