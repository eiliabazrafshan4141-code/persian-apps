(function () {
  var KEY = "pwa-ahdaf-boland";
  var state = Domain.normalizeLong(UI.storeLoad(KEY)) || { goals: [] };
  var year = Jalali.today().jy;

  function payload() {
    return { app: "ahdaf-boland", version: 1, goals: state.goals };
  }
  function persist() { UI.storeSave(KEY, payload()); }

  UI.mount({
    filename: "ahdaf-boland.json",
    getData: payload,
    setData: function (data) {
      var next = Domain.normalizeLong(data);
      if (!next) return false;
      state = next;
      persist();
      render();
      return true;
    }
  });

  document.getElementById("add-btn").addEventListener("click", function () { editGoal(null); });
  document.getElementById("main").addEventListener("click", function (e) {
    var yb = e.target.closest("[data-year]");
    if (yb) { year = Number(yb.getAttribute("data-year")); render(); return; }
    var ms = e.target.closest("[data-ms]");
    if (ms) {
      var goal = find(ms.getAttribute("data-goal"));
      if (!goal) return;
      for (var i = 0; i < goal.milestones.length; i++) {
        if (goal.milestones[i].id === ms.getAttribute("data-ms")) goal.milestones[i].done = !goal.milestones[i].done;
      }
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

  function horizon(targetKey) {
    var target = Jalali.parseKey(targetKey);
    var today = Jalali.today();
    var months = (target.jy - today.jy) * 12 + (target.jm - today.jm);
    if (months < 12) return Domain.daysLabel(targetKey, Jalali.key(today), 0);
    var years = Math.floor(months / 12);
    var rem = months % 12;
    var text = Jalali.faDigits(years) + " سال";
    if (rem) text += " و " + Jalali.faDigits(rem) + " ماه";
    return text + " تا موعد";
  }

  function editGoal(goal) {
    var milestones = goal ? goal.milestones.map(function (m) {
      return { id: m.id, title: m.title, date: m.date, done: m.done };
    }) : [];
    UI.openSheet({
      title: goal ? "ویرایش هدف" : "هدف بلند",
      danger: goal ? "حذف" : "",
      html:
        '<label class="field"><span>عنوان</span><input id="title" class="input" maxlength="120" value="' + UI.esc(goal ? goal.title : "") + '" placeholder="مثلاً یاد گرفتن طراحی"></label>' +
        '<div class="field"><span>تاریخ رسیدن</span><button type="button" class="select-btn" id="date-btn"></button></div>' +
        '<label class="field"><span>چرا این هدف</span><textarea id="note" class="textarea" maxlength="400" placeholder="اختیاری">' + UI.esc(goal ? goal.note : "") + "</textarea></label>" +
        '<div class="field"><span>مرحله‌ها</span><div class="mini-list" id="miles"></div>' +
        '<input id="ms-title" class="input" maxlength="80" placeholder="عنوان مرحله" style="margin-bottom:8px">' +
        '<button type="button" class="select-btn" id="ms-date" style="margin-bottom:8px"></button>' +
        '<button type="button" class="btn btn-ghost btn-block" id="add-ms">افزودن مرحله</button>' +
        '<p class="hint">پیشرفت از مرحله‌های انجام‌شده حساب می‌شود. در نمای سال، هدف در سال سررسید و سال مرحله‌هایش دیده می‌شود.</p></div>',
      onMount: function (sheet) {
        var target = goal ? Jalali.parseKey(goal.target) : { jy: Jalali.today().jy + 2, jm: 1, jd: 1 };
        sheet._getDate = UI.wireDate(sheet, "#date-btn", target);
        var msDate = Jalali.today();
        sheet._getMs = UI.wireDate(sheet, "#ms-date", msDate);
        var box = sheet.querySelector("#miles");
        function paint() {
          box.innerHTML = milestones.map(function (m) {
            return '<div class="mini"><span class="grow"><b>' + UI.esc(m.title) + "</b><br><span class=\"meta\">" +
              UI.esc(Jalali.formatDayMonth(Jalali.parseKey(m.date))) + " " + Jalali.faDigits(Jalali.parseKey(m.date).jy) +
              '</span></span><button type="button" class="x" data-del="' + UI.esc(m.id) + '">حذف</button></div>';
          }).join("");
        }
        paint();
        sheet.querySelector("#add-ms").addEventListener("click", function () {
          var title = Domain.cleanText(sheet.querySelector("#ms-title").value);
          var date = sheet._getMs();
          if (!title) { UI.toast("عنوان مرحله را بنویسید"); return; }
          if (!date) { UI.toast("تاریخ مرحله را انتخاب کنید"); return; }
          milestones.push({ id: Domain.uid(), title: title, date: Jalali.key(date), done: false });
          milestones.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
          sheet.querySelector("#ms-title").value = "";
          paint();
        });
        box.addEventListener("click", function (e) {
          var del = e.target.closest("[data-del]");
          if (!del) return;
          milestones = milestones.filter(function (m) { return m.id !== del.getAttribute("data-del"); });
          paint();
        });
      },
      onSave: function (sheet) {
        var title = Domain.cleanText(sheet.querySelector("#title").value);
        if (!title) { UI.toast("عنوان را بنویسید"); return false; }
        var date = sheet._getDate();
        if (!date) { UI.toast("تاریخ رسیدن را انتخاب کنید"); return false; }
        var row = {
          id: goal ? goal.id : Domain.uid(),
          title: title,
          target: Jalali.key(date),
          note: Domain.cleanText(sheet.querySelector("#note").value),
          milestones: milestones
        };
        if (goal) {
          var idx = state.goals.indexOf(goal);
          state.goals[idx] = row;
        } else state.goals.push(row);
        year = date.jy;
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
    var years = Domain.yearsOf(state.goals, todayKey);
    if (years.indexOf(year) === -1) year = years[years.length - 1];
    var html = '<div class="year-row">';
    years.forEach(function (y) {
      html += '<button type="button" data-year="' + y + '" aria-pressed="' + (y === year ? "true" : "false") + '">' + Jalali.faDigits(y) + "</button>";
    });
    html += "</div>";
    var visible = state.goals.filter(function (g) { return Domain.goalTouchesYear(g, year); })
      .sort(function (a, b) { return a.target < b.target ? -1 : 1; });
    html += '<h2 class="sec">نمای سال ' + Jalali.faDigits(year) + "</h2>";
    if (!state.goals.length) {
      html += '<div class="empty"><strong>افق دوری ثبت نشده</strong>هدفی که چند سال وقت می‌خواهد، با مرحله‌هایی در طول راه.</div>';
    } else if (!visible.length) {
      html += '<div class="empty"><strong>در این سال چیزی نیست</strong>سال دیگری را انتخاب کنید، یا مرحله‌ای در این سال بگذارید.</div>';
    } else {
      visible.forEach(function (goal) {
        var progress = Domain.longProgress(goal);
        var target = Jalali.parseKey(goal.target);
        html += '<article class="card"><div class="card-head"><h2>' + UI.esc(goal.title) + "</h2>" +
          '<button type="button" class="linkish" data-edit="' + UI.esc(goal.id) + '">ویرایش</button></div>' +
          '<div class="progress-row"><b>' + UI.num(Jalali.faDigits(progress) + "٪") + "</b><span class=\"meta\">" +
          UI.esc(horizon(goal.target)) + "</span></div>" +
          '<div class="bar"><span style="width:' + progress + '%"></span></div>' +
          '<p class="meta">رسیدن: ' + UI.esc(Jalali.formatLong(target)) + "</p>";
        if (goal.note) html += '<p class="meta">' + UI.esc(goal.note) + "</p>";
        if (!goal.milestones.length) {
          html += '<p class="meta">هنوز مرحله‌ای ندارد.</p>';
        } else {
          html += '<div class="steps">';
          goal.milestones.forEach(function (m) {
            var d = Jalali.parseKey(m.date);
            var here = d.jy === year;
            html += '<div class="step' + (m.done ? " done" : "") + '">' +
              '<button type="button" class="check" data-ms="' + UI.esc(m.id) + '" data-goal="' + UI.esc(goal.id) + '" aria-pressed="' + (m.done ? "true" : "false") + '" aria-label="مرحله">' + UI.CHECK + "</button>" +
              "<span><b>" + UI.esc(m.title) + "</b><br><span class=\"meta\">" +
              UI.esc(Jalali.formatDayMonth(d) + " " + Jalali.faDigits(d.jy)) + (here ? "" : " · سال دیگر") + "</span></span></div>";
          });
          html += "</div>";
        }
        html += "</article>";
      });
    }
    document.getElementById("main").innerHTML = html;
  }

  render();
})();
