(function () {
  var KEY = "pwa-ahdaf-kotah";
  var state = Domain.normalizeShort(UI.storeLoad(KEY)) || { goals: [] };

  function payload() {
    return { app: "ahdaf-kotah", version: 1, goals: state.goals };
  }
  function persist() { UI.storeSave(KEY, payload()); }

  UI.mount({
    filename: "ahdaf-kotah.json",
    getData: payload,
    setData: function (data) {
      var next = Domain.normalizeShort(data);
      if (!next) return false;
      state = next;
      persist();
      render();
      return true;
    }
  });

  document.getElementById("add-btn").addEventListener("click", function () { editGoal(null); });
  document.getElementById("main").addEventListener("click", function (e) {
    var step = e.target.closest("[data-step]");
    if (step) {
      var goal = find(step.getAttribute("data-goal"));
      if (!goal) return;
      var item = null;
      for (var i = 0; i < goal.steps.length; i++) if (goal.steps[i].id === step.getAttribute("data-step")) item = goal.steps[i];
      if (!item) return;
      item.done = !item.done;
      goal.progress = Domain.shortProgress(goal);
      persist();
      render();
      return;
    }
    var edit = e.target.closest("[data-edit]");
    if (edit) editGoal(find(edit.getAttribute("data-edit")));
  });

  function find(id) {
    for (var i = 0; i < state.goals.length; i++) if (state.goals[i].id === id) return state.goals[i];
    return null;
  }

  function editGoal(goal) {
    var steps = goal ? goal.steps.map(function (s) { return { id: s.id, title: s.title, done: s.done }; }) : [];
    UI.openSheet({
      title: goal ? "ویرایش هدف" : "هدف تازه",
      danger: goal ? "حذف" : "",
      html:
        '<label class="field"><span>عنوان</span><input id="title" class="input" maxlength="120" value="' + UI.esc(goal ? goal.title : "") + '" placeholder="مثلاً تمام کردن کتاب"></label>' +
        '<div class="field"><span>تاریخ هدف</span><button type="button" class="select-btn" id="date-btn"></button></div>' +
        '<label class="field"><span>یادداشت</span><textarea id="note" class="textarea" maxlength="400" placeholder="اختیاری">' + UI.esc(goal ? goal.note : "") + "</textarea></label>" +
        '<div class="field" id="slider-wrap"><span>درصد پیشرفت</span><div class="range-row"><input id="progress" type="range" min="0" max="100" value="' + (goal ? goal.progress : 0) + '"><b id="progress-label"></b></div></div>' +
        '<div class="field"><span>قدم‌ها</span><div class="mini-list" id="steps"></div>' +
        '<div class="btn-row"><input id="step-title" class="input" maxlength="80" placeholder="قدم تازه"><button type="button" class="btn" id="add-step">افزودن</button></div>' +
        '<p class="hint">اگر قدم داشته باشید، درصد از روی قدم‌های انجام‌شده حساب می‌شود.</p></div>',
      onMount: function (sheet) {
        sheet._getDate = UI.wireDate(sheet, "#date-btn", goal ? Jalali.parseKey(goal.target) : Jalali.today());
        var box = sheet.querySelector("#steps");
        var slider = sheet.querySelector("#slider-wrap");
        var label = sheet.querySelector("#progress-label");
        var range = sheet.querySelector("#progress");
        function paintProgress() { label.textContent = Jalali.faDigits(range.value) + "٪"; }
        paintProgress();
        range.addEventListener("input", paintProgress);
        function paintSteps() {
          slider.style.display = steps.length ? "none" : "";
          box.innerHTML = steps.map(function (s) {
            return '<div class="mini"><span class="grow">' + UI.esc(s.title) + '</span><button type="button" class="x" data-del="' + UI.esc(s.id) + '">حذف</button></div>';
          }).join("");
        }
        paintSteps();
        sheet.querySelector("#add-step").addEventListener("click", function () {
          var title = Domain.cleanText(sheet.querySelector("#step-title").value);
          if (!title) return;
          steps.push({ id: Domain.uid(), title: title, done: false });
          sheet.querySelector("#step-title").value = "";
          paintSteps();
        });
        box.addEventListener("click", function (e) {
          var del = e.target.closest("[data-del]");
          if (!del) return;
          steps = steps.filter(function (s) { return s.id !== del.getAttribute("data-del"); });
          paintSteps();
        });
      },
      onSave: function (sheet) {
        var title = Domain.cleanText(sheet.querySelector("#title").value);
        if (!title) { UI.toast("عنوان را بنویسید"); return false; }
        var date = sheet._getDate();
        if (!date) { UI.toast("تاریخ هدف را انتخاب کنید"); return false; }
        var manual = Number(sheet.querySelector("#progress").value);
        var row = {
          id: goal ? goal.id : Domain.uid(),
          title: title,
          target: Jalali.key(date),
          note: Domain.cleanText(sheet.querySelector("#note").value),
          steps: steps,
          progress: 0
        };
        row.progress = steps.length ? Domain.shortProgress(row) : Math.max(0, Math.min(100, Math.round(manual)));
        if (goal) {
          var idx = state.goals.indexOf(goal);
          state.goals[idx] = row;
        } else state.goals.push(row);
        persist();
        render();
        return true;
      }
    }).then(function (result) {
      if (result !== "deleted" || !goal) return;
      state.goals = state.goals.filter(function (g) { return g.id !== goal.id; });
      persist();
      render();
    });
  }

  function render() {
    var todayKey = Jalali.key(Jalali.today());
    var goals = state.goals.slice().sort(function (a, b) {
      var pa = Domain.shortProgress(a) >= 100 ? 1 : 0;
      var pb = Domain.shortProgress(b) >= 100 ? 1 : 0;
      if (pa !== pb) return pa - pb;
      return a.target < b.target ? -1 : a.target > b.target ? 1 : 0;
    });
    if (!goals.length) {
      document.getElementById("main").innerHTML = '<div class="empty"><strong>هدف نزدیکی ندارید</strong>چیزی که در چند روز یا چند هفته می‌خواهید تمام شود، با تاریخ شمسی و چند قدم کوچک.</div>';
      return;
    }
    var html = "";
    goals.forEach(function (goal) {
      var progress = Domain.shortProgress(goal);
      var late = progress < 100 && Jalali.compare(Jalali.parseKey(goal.target), Jalali.today()) < 0;
      html += '<article class="card"><div class="card-head"><h2>' + UI.esc(goal.title) + "</h2>" +
        '<button type="button" class="linkish" data-edit="' + UI.esc(goal.id) + '">ویرایش</button></div>' +
        '<div class="progress-row"><b>' + UI.num(Jalali.faDigits(progress) + "٪") + "</b><span class=\"" + (late ? "late-text" : "meta") + "\">" +
        UI.esc(Domain.daysLabel(goal.target, todayKey, progress)) + "</span></div>" +
        '<div class="bar"><span style="width:' + progress + '%"></span></div>' +
        '<p class="meta">تا ' + UI.esc(Jalali.formatLong(Jalali.parseKey(goal.target))) + "</p>";
      if (goal.note) html += '<p class="meta">' + UI.esc(goal.note) + "</p>";
      if (goal.steps.length) {
        html += '<div class="steps">';
        goal.steps.forEach(function (step) {
          html += '<div class="step' + (step.done ? " done" : "") + '">' +
            '<button type="button" class="check" data-step="' + UI.esc(step.id) + '" data-goal="' + UI.esc(goal.id) + '" aria-pressed="' + (step.done ? "true" : "false") + '" aria-label="قدم">' + UI.CHECK + "</button>" +
            "<span>" + UI.esc(step.title) + "</span></div>";
        });
        html += "</div>";
      }
      html += "</article>";
    });
    document.getElementById("main").innerHTML = html;
  }

  render();
})();
