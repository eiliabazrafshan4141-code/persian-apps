(function () {
  var KEY = "pwa-roozmareh";
  var PHRASES = [
    "انجامش دادم!",
    "تونستم!",
    "اینم شد!",
    "یکی دیگه تیک خورد!",
    "آفرین به خودم!",
    "قدم به قدم جلو میرم",
    "عالی بود!",
    "همین‌طور ادامه بده!",
    "یک قدم نزدیک‌تر!",
    "به به، تمام شد!",
    "دمت گرم!",
    "امروز بهتر از دیروز!",
    "کار کوچک، پیشرفت بزرگ!",
    "خودتو دست کم نگیر!",
    "این یکی هم رفت!",
    "آره، همین‌قدر قوی!",
    "یه تیک دیگه، یه لبخند دیگه!",
    "راه همین است!",
    "قشنگ پیش رفتی!",
    "بزن قدش!"
  ];
  var state = loadState();
  var view = "today";
  var selected = Jalali.key(Jalali.today());
  var cheerTimer = 0;

  function payload() {
    return { app: "roozmareh", version: 1, tasks: state.tasks, completed: state.completed };
  }
  function persist() { UI.storeSave(KEY, payload()); }

  UI.mount({
    filename: "roozmareh.json",
    getData: payload,
    setData: function (data) {
      var next = normalizeState(data);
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
    var undoBtn = e.target.closest("[data-undo]");
    if (undoBtn) {
      undoCompletion(undoBtn.getAttribute("data-undo"));
      persist();
      render();
      return;
    }
    var delBtn = e.target.closest("[data-del]");
    if (delBtn) {
      deleteCompletion(delBtn.getAttribute("data-del"));
      persist();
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
      var becameDone = toggle(find(check.getAttribute("data-check")), check.getAttribute("data-for"));
      persist();
      render();
      if (becameDone) celebrate();
      return;
    }
    var row = e.target.closest("[data-edit]");
    if (row) openEditor(find(row.getAttribute("data-edit")));
  });

  function find(id) {
    for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i];
    return null;
  }

  function findCompletion(id) {
    for (var i = 0; i < state.completed.length; i++) if (state.completed[i].id === id) return state.completed[i];
    return null;
  }

  function toggle(task, dayKey) {
    if (!task) return false;
    var was = Domain.taskIsDone(task, dayKey);
    if (task.repeat.length) {
      var i = task.doneOn.indexOf(dayKey);
      if (i === -1) task.doneOn.push(dayKey);
      else task.doneOn.splice(i, 1);
    } else {
      task.done = !task.done;
    }
    var nowDone = Domain.taskIsDone(task, dayKey);
    if (!was && nowDone) {
      state.completed.push(makeCompletion(task, dayKey));
      return true;
    }
    if (was && !nowDone) dropCompletion(task.id, dayKey);
    return false;
  }

  function makeCompletion(task, dayKey) {
    return {
      id: Domain.uid(),
      taskId: task.id,
      title: task.title,
      date: dayKey,
      time: task.time || null,
      repeat: task.repeat.slice(),
      completedAt: new Date().toISOString()
    };
  }

  function dropCompletion(taskId, dayKey) {
    state.completed = state.completed.filter(function (c) {
      return !(c.taskId === taskId && c.date === dayKey);
    });
  }

  function undoCompletion(id) {
    var comp = findCompletion(id);
    if (!comp) return;
    var task = find(comp.taskId);
    if (task) {
      if (task.repeat.length) {
        task.doneOn = task.doneOn.filter(function (d) { return d !== comp.date; });
      } else {
        task.done = false;
        if (!task.date) task.date = comp.date;
      }
    } else {
      state.tasks.push({
        id: comp.taskId || Domain.uid(),
        title: comp.title,
        date: comp.date,
        time: comp.time || null,
        repeat: (comp.repeat || []).slice(),
        done: false,
        doneOn: []
      });
    }
    state.completed = state.completed.filter(function (c) { return c.id !== id; });
  }

  function deleteCompletion(id) {
    var comp = findCompletion(id);
    if (!comp) return;
    state.completed = state.completed.filter(function (c) { return c.id !== id; });
    if (!comp.repeat || !comp.repeat.length) {
      state.tasks = state.tasks.filter(function (t) { return t.id !== comp.taskId; });
    }
  }

  function celebrate() {
    var el = document.getElementById("cheer");
    var phrase = PHRASES[Math.floor(Math.random() * PHRASES.length)];
    document.getElementById("cheer-text").textContent = phrase;
    var burst = el.querySelector(".cheer-burst");
    burst.innerHTML = "";
    var colors = ["#0f766e", "#e11d48", "#d97706", "#4f46e5", "#15803d", "#f59e0b"];
    for (var i = 0; i < 14; i++) {
      var piece = document.createElement("span");
      piece.className = "cheer-piece";
      var angle = (Math.PI * 2 * i) / 14;
      var dist = 70 + (i % 3) * 18;
      piece.style.setProperty("--dx", Math.round(Math.cos(angle) * dist) + "px");
      piece.style.setProperty("--dy", Math.round(Math.sin(angle) * dist - 20) + "px");
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = (i % 4) * 0.03 + "s";
      burst.appendChild(piece);
    }
    el.hidden = false;
    el.classList.remove("show");
    void el.offsetWidth;
    el.classList.add("show");
    clearTimeout(cheerTimer);
    cheerTimer = setTimeout(function () {
      el.classList.remove("show");
      el.hidden = true;
    }, 2000);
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
          state.completed.forEach(function (c) {
            if (c.taskId === row.id) c.title = row.title;
          });
        } else state.tasks.push(row);
        persist();
        render();
        return true;
      }
    }).then(function (result) {
      if (result !== "deleted" || !task) return;
      state.tasks = state.tasks.filter(function (t) { return t.id !== task.id; });
      state.completed = state.completed.filter(function (c) { return c.taskId !== task.id; });
      persist();
      render();
    });
  }

  function sorted(list, dayKey) {
    return list.slice().sort(function (a, b) {
      var ta = a.time || "99:99";
      var tb = b.time || "99:99";
      if (ta !== tb) return ta < tb ? -1 : 1;
      return a.title < b.title ? -1 : a.title > b.title ? 1 : 0;
    });
  }

  function activeOn(dayKey) {
    return state.tasks.filter(function (t) {
      return Domain.taskOccurs(t, dayKey) && !Domain.taskIsDone(t, dayKey);
    });
  }

  function taskHtml(task, dayKey, extra) {
    var bits = [];
    if (extra) bits.push(UI.esc(extra));
    if (task.time) bits.push(UI.num(Jalali.faDigits(task.time)));
    var label = Domain.repeatLabel(task.repeat);
    if (label) bits.push(UI.esc(label));
    return '<div class="item">' +
      '<button type="button" class="check" data-check="' + UI.esc(task.id) + '" data-for="' + UI.esc(dayKey) + '" aria-pressed="false" aria-label="انجام شد">' + UI.CHECK + "</button>" +
      '<button type="button" class="grow" data-edit="' + UI.esc(task.id) + '"><h3>' + UI.esc(task.title) + "</h3>" +
      (bits.length ? '<div class="meta">' + bits.join(" · ") + "</div>" : "") +
      "</button></div>";
  }

  function completionStamp(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) d = new Date();
    var j = Jalali.fromDate(d);
    return {
      day: Jalali.key(j),
      label: Jalali.formatLong(j),
      html: UI.esc(Jalali.formatLong(j)) + " – " + UI.num(Jalali.formatTime(d.getHours(), d.getMinutes())),
      at: d.getTime()
    };
  }

  function renderDone() {
    if (!state.completed.length) {
      return '<div class="empty"><strong>هنوز کار انجام‌شده‌ای نیست</strong>هر تیکی که بزنی، با تاریخ و ساعت شمسی این‌جا می‌ماند.</div>';
    }
    var groups = {};
    state.completed.forEach(function (c) {
      var stamp = completionStamp(c.completedAt);
      if (!groups[stamp.day]) groups[stamp.day] = { label: stamp.label, items: [] };
      groups[stamp.day].items.push({ comp: c, stamp: stamp });
    });
    var days = Object.keys(groups).sort().reverse();
    var html = "";
    days.forEach(function (day) {
      var group = groups[day];
      group.items.sort(function (a, b) { return b.stamp.at - a.stamp.at; });
      html += '<h2 class="sec">' + UI.esc(group.label) + "</h2>";
      group.items.forEach(function (item) {
        html += '<div class="item"><div class="grow"><h3>' + UI.esc(item.comp.title) + "</h3>" +
          '<div class="meta">' + item.stamp.html + "</div></div>" +
          '<button type="button" class="linkish" data-undo="' + UI.esc(item.comp.id) + '">برگرداندن</button>' +
          '<button type="button" class="linkish" data-del="' + UI.esc(item.comp.id) + '" style="color:var(--bad)">حذف</button></div>';
      });
    });
    return html;
  }

  function render() {
    var today = Jalali.today();
    var todayKey = Jalali.key(today);
    var html = '<div class="seg">' +
      '<button type="button" data-view="today" aria-pressed="' + (view === "today" ? "true" : "false") + '">امروز</button>' +
      '<button type="button" data-view="week" aria-pressed="' + (view === "week" ? "true" : "false") + '">این هفته</button>' +
      '<button type="button" data-view="done" aria-pressed="' + (view === "done" ? "true" : "false") + '">کارهای انجام‌شده</button></div>';

    if (view === "done") {
      html += renderDone();
    } else if (view === "today") {
      var occurred = state.tasks.filter(function (t) { return Domain.taskOccurs(t, todayKey); });
      var items = sorted(activeOn(todayKey), todayKey);
      var overdue = sorted(state.tasks.filter(function (t) { return Domain.isOverdue(t, todayKey); }), todayKey);
      if (!items.length && !overdue.length) {
        html += occurred.length
          ? '<div class="empty"><strong>همهٔ کارهای امروز انجام شد</strong>از برگهٔ کارهای انجام‌شده می‌توانی برشان گردانی.</div>'
          : '<div class="empty"><strong>برای امروز کاری نیست</strong>یک کار با تاریخ شمسی اضافه کنید. می‌تواند هر هفته، در روزهایی که انتخاب می‌کنید، تکرار شود.</div>';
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
        var open = activeOn(key).length > 0;
        html += '<button type="button" data-day="' + key + '" class="' + (open ? "has-dot" : "") + '" aria-pressed="' + (key === selected ? "true" : "false") + '">' +
          '<span class="dow">' + Jalali.WEEKDAYS_SHORT[Jalali.weekdayIndex(j.jy, j.jm, j.jd)] + "</span>" +
          '<span class="dn">' + Jalali.faDigits(j.jd) + "</span></button>";
      });
      html += "</div>";
      var dayTasks = sorted(activeOn(selected), selected);
      html += '<h2 class="sec">' + UI.esc(Jalali.formatLong(Jalali.parseKey(selected))) + "</h2>";
      html += dayTasks.length
        ? dayTasks.map(function (t) { return taskHtml(t, selected); }).join("")
        : '<div class="empty"><strong>این روز خالی است</strong>کاری برای این روز نمانده.</div>';
    }
    document.getElementById("main").innerHTML = html;
    var dock = document.querySelector(".dock");
    if (dock) dock.hidden = view === "done";
    document.querySelector(".app").classList.toggle("no-dock", view === "done");
  }

  render();

  function loadState() {
    var raw = UI.storeLoad(KEY);
    var next = normalizeState(raw) || { tasks: [], completed: [] };
    state = next;
    if (raw && JSON.stringify(payload()) !== JSON.stringify({
      app: "roozmareh",
      version: raw.version || 1,
      tasks: raw.tasks,
      completed: raw.completed || []
    })) persist();
    return state;
  }

  function normalizeState(data) {
    var base = Domain.normalizeDaily(data);
    if (!base) return null;
    var completed = [];
    var seen = {};
    function add(entry) {
      if (!entry || !entry.title || !Jalali.parseKey(entry.date)) return;
      var key = entry.taskId + "|" + entry.date;
      if (seen[key]) return;
      seen[key] = true;
      var at = entry.completedAt ? new Date(entry.completedAt) : null;
      completed.push({
        id: entry.id ? String(entry.id) : Domain.uid(),
        taskId: entry.taskId ? String(entry.taskId) : Domain.uid(),
        title: Domain.cleanText(entry.title),
        date: entry.date,
        time: entry.time && /^\d{2}:\d{2}$/.test(entry.time) ? entry.time : null,
        repeat: Array.isArray(entry.repeat) ? entry.repeat.map(Number).filter(function (n) { return n >= 0 && n <= 6; }) : [],
        completedAt: at && !isNaN(at.getTime()) ? at.toISOString() : new Date().toISOString()
      });
    }
    if (Array.isArray(data.completed)) data.completed.forEach(add);
    base.tasks.forEach(function (t) {
      if (!t.repeat.length && t.done) {
        add({ taskId: t.id, title: t.title, date: t.date, time: t.time, repeat: t.repeat, completedAt: t.completedAt });
      }
      (t.doneOn || []).forEach(function (day) {
        add({ taskId: t.id, title: t.title, date: day, time: t.time, repeat: t.repeat, completedAt: t.completedAt });
      });
    });
    completed.forEach(function (c) {
      var task = null;
      for (var i = 0; i < base.tasks.length; i++) if (base.tasks[i].id === c.taskId) task = base.tasks[i];
      if (!task) return;
      if (task.repeat.length) {
        if (task.doneOn.indexOf(c.date) === -1) task.doneOn.push(c.date);
      } else if (task.date === c.date) {
        task.done = true;
      }
    });
    return { tasks: base.tasks, completed: completed };
  }
})();
