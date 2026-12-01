(function () {
  var KEY = "pwa-roozmareh";
  var state = Domain.normalizeDaily(UI.storeLoad(KEY)) || { tasks: [] };
  var view = "today";
  var selected = Jalali.key(Jalali.today());

  function payload() {
    return { app: "roozmareh", version: 1, tasks: state.tasks };
  }
  function persist() { UI.storeSave(KEY, payload()); }

  UI.mount({
    filename: "roozmareh.json",
    getData: payload,
    setData: function (data) {
      var next = Domain.normalizeDaily(data);
      if (!next) return false;
      state = next;
      persist();
      render();
      return true;
    }
  });

  document.getElementById("add-btn").addEventListener("click", function () {
    openEditor(null, view === "week" ? selected : Jalali.key(Jalali.today()));
  });

  document.getElementById("main").addEventListener("click", function (e) {
    var seg = e.target.closest("[data-view]");
    if (seg) {
      view = seg.getAttribute("data-view");
      if (view === "week") selected = Jalali.key(Jalali.today());
      render();
      return;
    }
    var dayBtn = e.target.closest("[data-day]");
    if (dayBtn) {
      selected = dayBtn.getAttribute("data-day");
      render();
      return;
    }
    var check = e.target.closest("[data-check]");
    if (check) {
      toggle(find(check.getAttribute("data-check")), check.getAttribute("data-for"));
      persist();
      render();
      return;
    }
    var row = e.target.closest("[data-edit]");
    if (row) openEditor(find(row.getAttribute("data-edit")));
  });

  function find(id) {
    for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i];
    return null;
  }

  function toggle(task, dayKey) {
    if (!task) return;
    if (task.repeat.length) {
      var i = task.doneOn.indexOf(dayKey);
      if (i === -1) task.doneOn.push(dayKey);
      else task.doneOn.splice(i, 1);
    } else {
      task.done = !task.done;
    }
  }

  function openEditor(task, defaultDate) {
    var initial = task ? Jalali.parseKey(task.date) : Jalali.parseKey(defaultDate || Jalali.key(Jalali.today()));
    var chips = Jalali.WEEKDAYS.map(function (name, i) {
      var on = task && task.repeat.indexOf(i) !== -1;
      return '<button type="button" class="chip" data-wd="' + i + '" aria-pressed="' + (on ? "true" : "false") + '">' + name + "</button>";
    }).join("");
    UI.openSheet({
      title: task ? "ویرایش کار" : "کار تازه",
      danger: task ? "حذف" : "",
      html:
        '<label class="field"><span>عنوان</span><input id="title" class="input" maxlength="120" value="' + UI.esc(task ? task.title : "") + '" placeholder="مثلاً ورزش صبح"></label>' +
        '<div class="field"><span>تاریخ</span><button type="button" class="select-btn" id="date-btn"></button></div>' +
        '<label class="field checkline"><input id="has-time" type="checkbox"' + (task && task.time ? " checked" : "") + '><span>ساعت دارد</span></label>' +
        '<div class="field" id="time-box">' + UI.timeFields(task && task.time ? task.time : "09:00") + "</div>" +
        '<div class="field"><span>تکرار در روزهای هفته</span><div class="chips" id="reps">' + chips + "</div></div>" +
        '<p class="hint">اگر روزی را روشن کنید، کار از این تاریخ به بعد در همان روزها نشان داده می‌شود.</p>',
      onMount: function (sheet) {
        sheet._getDate = UI.wireDate(sheet, "#date-btn", initial);
        var box = sheet.querySelector("#time-box");
        var cb = sheet.querySelector("#has-time");
        var sync = function () { box.style.display = cb.checked ? "" : "none"; };
        sync();
        cb.addEventListener("change", sync);
        sheet.querySelector("#reps").addEventListener("click", function (e) {
          var chip = e.target.closest("[data-wd]");
          if (!chip) return;
          chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") === "true" ? "false" : "true");
        });
      },
      onSave: function (sheet) {
        var title = Domain.cleanText(sheet.querySelector("#title").value);
        if (!title) { UI.toast("عنوان را بنویسید"); return false; }
        var date = sheet._getDate();
        if (!date) { UI.toast("تاریخ را انتخاب کنید"); return false; }
        var reps = [];
        sheet.querySelectorAll("#reps [data-wd][aria-pressed='true']").forEach(function (chip) {
          reps.push(Number(chip.getAttribute("data-wd")));
        });
        var row = {
          id: task ? task.id : Domain.uid(),
          title: title,
          date: Jalali.key(date),
          time: sheet.querySelector("#has-time").checked ? UI.readTime(sheet) : null,
          repeat: reps.sort(function (a, b) { return a - b; }),
          done: task ? !!task.done : false,
          doneOn: task ? task.doneOn.slice() : []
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

  function sorted(list, dayKey) {
    return list.slice().sort(function (a, b) {
      var da = Domain.taskIsDone(a, dayKey) ? 1 : 0;
      var db = Domain.taskIsDone(b, dayKey) ? 1 : 0;
      if (da !== db) return da - db;
      var ta = a.time || "99:99";
      var tb = b.time || "99:99";
      if (ta !== tb) return ta < tb ? -1 : 1;
      return a.title < b.title ? -1 : a.title > b.title ? 1 : 0;
    });
  }

  function taskHtml(task, dayKey, extra) {
    var done = Domain.taskIsDone(task, dayKey);
    var bits = [];
    if (extra) bits.push(UI.esc(extra));
    if (task.time) bits.push(UI.num(Jalali.faDigits(task.time)));
    var label = Domain.repeatLabel(task.repeat);
    if (label) bits.push(UI.esc(label));
    return '<div class="item' + (done ? " done" : "") + '">' +
      '<button type="button" class="check" data-check="' + UI.esc(task.id) + '" data-for="' + UI.esc(dayKey) + '" aria-pressed="' + (done ? "true" : "false") + '" aria-label="' + (done ? "انجام‌شده" : "انجام شد") + '">' + UI.CHECK + "</button>" +
      '<button type="button" class="grow" data-edit="' + UI.esc(task.id) + '"><h3>' + UI.esc(task.title) + "</h3>" +
      (bits.length ? '<div class="meta">' + bits.join(" · ") + "</div>" : "") +
      "</button></div>";
  }

  function render() {
    var today = Jalali.today();
    var todayKey = Jalali.key(today);
    var html = '<div class="seg">' +
      '<button type="button" data-view="today" aria-pressed="' + (view === "today" ? "true" : "false") + '">امروز</button>' +
      '<button type="button" data-view="week" aria-pressed="' + (view === "week" ? "true" : "false") + '">این هفته</button></div>';

    if (view === "today") {
      var items = sorted(state.tasks.filter(function (t) { return Domain.taskOccurs(t, todayKey); }), todayKey);
      var overdue = sorted(state.tasks.filter(function (t) { return Domain.isOverdue(t, todayKey); }), todayKey);
      if (!items.length && !overdue.length) {
        html += '<div class="empty"><strong>برای امروز کاری نیست</strong>یک کار با تاریخ شمسی اضافه کنید. می‌تواند هر هفته، در روزهایی که انتخاب می‌کنید، تکرار شود.</div>';
      } else {
        html += items.map(function (t) { return taskHtml(t, todayKey); }).join("");
        if (overdue.length) {
          html += '<h2 class="sec">عقب‌افتاده</h2>';
          html += overdue.map(function (t) {
            return taskHtml(t, t.date, Jalali.formatDayMonth(Jalali.parseKey(t.date)));
          }).join("");
        }
      }
    } else {
      var keys = Domain.weekKeys(todayKey);
      if (keys.indexOf(selected) === -1) selected = todayKey;
      html += '<div class="week">';
      keys.forEach(function (key) {
        var j = Jalali.parseKey(key);
        var open = state.tasks.some(function (t) { return Domain.taskOccurs(t, key) && !Domain.taskIsDone(t, key); });
        html += '<button type="button" data-day="' + key + '" class="' + (open ? "has-dot" : "") + '" aria-pressed="' + (key === selected ? "true" : "false") + '">' +
          '<span class="dow">' + Jalali.WEEKDAYS_SHORT[Jalali.weekdayIndex(j.jy, j.jm, j.jd)] + "</span>" +
          '<span class="dn">' + Jalali.faDigits(j.jd) + "</span></button>";
      });
      html += "</div>";
      var dayTasks = sorted(state.tasks.filter(function (t) { return Domain.taskOccurs(t, selected); }), selected);
      var label = Jalali.formatLong(Jalali.parseKey(selected));
      html += '<h2 class="sec">' + UI.esc(label) + "</h2>";
      html += dayTasks.length
        ? dayTasks.map(function (t) { return taskHtml(t, selected); }).join("")
        : '<div class="empty"><strong>این روز خالی است</strong>کاری برای این روز ثبت نشده.</div>';
    }
    document.getElementById("main").innerHTML = html;
  }

  render();
})();
