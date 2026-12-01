/*!
 * Pure rules shared by the six apps: occurrence, streaks, money, progress.
 * No DOM. Safe to unit-test in Node.
 */
(function (root, factory) {
  var Jalali = (typeof require === "function" && typeof module === "object")
    ? require("./jalali.js")
    : root.Jalali;
  var api = factory(Jalali);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Domain = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Jalali) {
  var TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

  function uid() {
    return Math.random().toString(36).slice(2, 10);
  }

  function cleanText(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  function repeatOf(task) {
    if (!task || !Array.isArray(task.repeat)) return [];
    var seen = {};
    var out = [];
    task.repeat.forEach(function (n) {
      n = Number(n);
      if (n >= 0 && n <= 6 && !seen[n]) {
        seen[n] = true;
        out.push(n);
      }
    });
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  function taskOccurs(task, dayKey) {
    var day = Jalali.parseKey(dayKey);
    var start = task && Jalali.parseKey(task.date);
    if (!day || !start) return false;
    if (Jalali.compare(day, start) < 0) return false;
    var repeat = repeatOf(task);
    if (!repeat.length) return Jalali.key(day) === Jalali.key(start);
    return repeat.indexOf(Jalali.weekdayIndex(day.jy, day.jm, day.jd)) !== -1;
  }

  function taskIsDone(task, dayKey) {
    if (!task) return false;
    if (!repeatOf(task).length) return !!task.done;
    return Array.isArray(task.doneOn) && task.doneOn.indexOf(dayKey) !== -1;
  }

  function isOverdue(task, todayKey) {
    if (!task || repeatOf(task).length || task.done) return false;
    var start = Jalali.parseKey(task.date);
    var today = Jalali.parseKey(todayKey);
    if (!start || !today) return false;
    return Jalali.compare(start, today) < 0;
  }

  function weekKeys(todayKey) {
    var today = Jalali.parseKey(todayKey);
    if (!today) return [];
    var start = Jalali.weekStart(today);
    var keys = [];
    for (var i = 0; i < 7; i++) keys.push(Jalali.key(Jalali.addDays(start, i)));
    return keys;
  }

  function repeatLabel(repeat) {
    repeat = (repeat || []).slice().sort(function (a, b) { return a - b; });
    if (!repeat.length) return "";
    if (repeat.length === 7) return "هر روز";
    if (repeat.join(",") === "0,1,2,3,4") return "شنبه تا چهارشنبه";
    if (repeat.join(",") === "5,6") return "پنجشنبه و جمعه";
    return repeat.map(function (i) { return Jalali.WEEKDAYS[i]; }).join("، ");
  }

  function streak(dates, todayKey) {
    var set = {};
    (dates || []).forEach(function (d) {
      if (Jalali.parseKey(d)) set[d] = true;
    });
    var cursor = Jalali.parseKey(todayKey);
    if (!cursor) return 0;
    if (!set[todayKey]) cursor = Jalali.addDays(cursor, -1);
    var n = 0;
    while (cursor && set[Jalali.key(cursor)]) {
      n += 1;
      cursor = Jalali.addDays(cursor, -1);
      if (n > 5000) break;
    }
    return n;
  }

  function parseAmount(str) {
    if (str == null) return null;
    var map = {
      "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
      "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
      "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
      "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9"
    };
    var en = String(str).replace(/[۰-۹٠-٩]/g, function (d) { return map[d] || ""; }).replace(/[^\d]/g, "");
    if (!en) return null;
    var n = parseInt(en, 10);
    if (!isFinite(n)) return null;
    return n;
  }

  function dueDay(item, jy, jm) {
    return Jalali.clampDay(jy, jm, item && item.day);
  }

  function shortProgress(goal) {
    var steps = goal && Array.isArray(goal.steps) ? goal.steps : [];
    if (steps.length) {
      var done = steps.filter(function (s) { return s && s.done; }).length;
      return Math.round(done * 100 / steps.length);
    }
    var p = Number(goal && goal.progress);
    if (!isFinite(p)) return 0;
    return Math.max(0, Math.min(100, Math.round(p)));
  }

  function longProgress(goal) {
    var ms = goal && Array.isArray(goal.milestones) ? goal.milestones : [];
    if (!ms.length) return 0;
    var done = ms.filter(function (m) { return m && m.done; }).length;
    return Math.round(done * 100 / ms.length);
  }

  function daysLabel(targetKey, todayKey, progress) {
    var target = Jalali.parseKey(targetKey);
    var today = Jalali.parseKey(todayKey);
    if (!target || !today) return "";
    var d = Jalali.diffDays(today, target);
    if (d === 0) return progress >= 100 ? "امروز تمام شد" : "موعد: امروز";
    if (d > 0) return Jalali.faDigits(d) + " روز مانده";
    if (progress >= 100) return Jalali.faDigits(-d) + " روز پیش تمام شد";
    return Jalali.faDigits(-d) + " روز از موعد گذشته";
  }

  function normalizeTime(value) {
    if (value == null || value === "") return null;
    return TIME_RE.test(value) ? value : null;
  }

  function normalizeDaily(data) {
    if (!data || data.app !== "roozmareh" || !Array.isArray(data.tasks)) return null;
    var tasks = [];
    data.tasks.forEach(function (t) {
      if (!t) return;
      var title = cleanText(t.title);
      if (!title) return;
      var date = Jalali.parseKey(t.date) ? t.date : null;
      if (!date) return;
      var doneOn = [];
      if (Array.isArray(t.doneOn)) {
        t.doneOn.forEach(function (k) {
          if (Jalali.parseKey(k) && doneOn.indexOf(k) === -1) doneOn.push(k);
        });
      }
      tasks.push({
        id: t.id ? String(t.id) : uid(),
        title: title,
        date: date,
        time: normalizeTime(t.time),
        repeat: repeatOf(t),
        done: !!t.done,
        doneOn: doneOn
      });
    });
    return { tasks: tasks };
  }

  function normalizeDev(data) {
    if (!data || data.app !== "tosee" || !Array.isArray(data.projects) || !Array.isArray(data.tasks)) return null;
    var projects = [];
    var ids = {};
    data.projects.forEach(function (p) {
      if (!p) return;
      var name = cleanText(p.name);
      if (!name) return;
      var id = p.id ? String(p.id) : uid();
      if (ids[id]) return;
      ids[id] = true;
      projects.push({ id: id, name: name });
    });
    var tasks = [];
    data.tasks.forEach(function (t) {
      if (!t || !ids[String(t.projectId)]) return;
      var title = cleanText(t.title);
      if (!title) return;
      var status = t.status === "doing" || t.status === "done" ? t.status : "idea";
      tasks.push({
        id: t.id ? String(t.id) : uid(),
        projectId: String(t.projectId),
        title: title,
        status: status,
        due: Jalali.parseKey(t.due) ? t.due : null
      });
    });
    return { projects: projects, tasks: tasks };
  }

  function defaultWake() {
    var schedule = {};
    for (var i = 0; i < 7; i++) schedule[String(i)] = i === 6 ? "08:00" : "06:30";
    return { schedule: schedule, logs: [], notify: false };
  }

  function normalizeWake(data) {
    if (!data || data.app !== "bidari" || !data.schedule || typeof data.schedule !== "object") return null;
    var schedule = {};
    for (var i = 0; i < 7; i++) {
      var key = String(i);
      var has = Object.prototype.hasOwnProperty.call(data.schedule, key) || Object.prototype.hasOwnProperty.call(data.schedule, i);
      var raw = has ? (data.schedule[key] != null ? data.schedule[key] : data.schedule[i]) : undefined;
      if (!has) schedule[key] = "06:30";
      else if (raw === null || raw === "" || raw === false) schedule[key] = null;
      else if (typeof raw === "string" && TIME_RE.test(raw)) schedule[key] = raw;
      else schedule[key] = "06:30";
    }
    var byDate = {};
    if (Array.isArray(data.logs)) {
      data.logs.forEach(function (log) {
        if (!log || !Jalali.parseKey(log.date) || !TIME_RE.test(log.time || "")) return;
        byDate[log.date] = log.time;
      });
    }
    var logs = Object.keys(byDate).sort().reverse().map(function (date) {
      return { date: date, time: byDate[date] };
    });
    return { schedule: schedule, logs: logs, notify: !!data.notify };
  }

  function normalizeExpenses(data) {
    if (!data || data.app !== "hazineh" || !Array.isArray(data.items) || !data.paid || typeof data.paid !== "object") return null;
    var items = [];
    var ids = {};
    data.items.forEach(function (item) {
      if (!item) return;
      var title = cleanText(item.title);
      var amount = parseAmount(item.amount);
      var day = Number(item.day);
      if (!title || amount == null || amount <= 0 || !(day >= 1 && day <= 31)) return;
      var id = item.id ? String(item.id) : uid();
      if (ids[id]) return;
      ids[id] = true;
      items.push({ id: id, title: title, amount: amount, day: Math.round(day) });
    });
    var paid = {};
    Object.keys(data.paid).forEach(function (mk) {
      if (!Jalali.parseMonthKey(mk) || !Array.isArray(data.paid[mk])) return;
      paid[mk] = data.paid[mk].map(String).filter(function (id, idx, arr) {
        return ids[id] && arr.indexOf(id) === idx;
      });
    });
    return { items: items, paid: paid };
  }

  function normalizeShort(data) {
    if (!data || data.app !== "ahdaf-kotah" || !Array.isArray(data.goals)) return null;
    var goals = [];
    data.goals.forEach(function (g) {
      if (!g) return;
      var title = cleanText(g.title);
      if (!title || !Jalali.parseKey(g.target)) return;
      var steps = [];
      if (Array.isArray(g.steps)) {
        g.steps.forEach(function (s) {
          if (!s) return;
          var text = cleanText(s.title);
          if (!text) return;
          steps.push({ id: s.id ? String(s.id) : uid(), title: text, done: !!s.done });
        });
      }
      var progress = Number(g.progress);
      goals.push({
        id: g.id ? String(g.id) : uid(),
        title: title,
        target: g.target,
        progress: isFinite(progress) ? Math.max(0, Math.min(100, Math.round(progress))) : 0,
        steps: steps,
        note: cleanText(g.note || "")
      });
    });
    return { goals: goals };
  }

  function normalizeLong(data) {
    if (!data || data.app !== "ahdaf-boland" || !Array.isArray(data.goals)) return null;
    var goals = [];
    data.goals.forEach(function (g) {
      if (!g) return;
      var title = cleanText(g.title);
      if (!title || !Jalali.parseKey(g.target)) return;
      var milestones = [];
      if (Array.isArray(g.milestones)) {
        g.milestones.forEach(function (m) {
          if (!m) return;
          var text = cleanText(m.title);
          if (!text || !Jalali.parseKey(m.date)) return;
          milestones.push({
            id: m.id ? String(m.id) : uid(),
            title: text,
            date: m.date,
            done: !!m.done
          });
        });
      }
      milestones.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      goals.push({
        id: g.id ? String(g.id) : uid(),
        title: title,
        target: g.target,
        note: cleanText(g.note || ""),
        milestones: milestones
      });
    });
    return { goals: goals };
  }

  function yearsOf(goals, todayKey) {
    var today = Jalali.parseKey(todayKey);
    var set = {};
    if (today) set[today.jy] = true;
    (goals || []).forEach(function (g) {
      var t = Jalali.parseKey(g.target);
      if (t) set[t.jy] = true;
      (g.milestones || []).forEach(function (m) {
        var d = Jalali.parseKey(m.date);
        if (d) set[d.jy] = true;
      });
    });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }

  function goalTouchesYear(goal, year) {
    var t = Jalali.parseKey(goal.target);
    if (t && t.jy === year) return true;
    return (goal.milestones || []).some(function (m) {
      var d = Jalali.parseKey(m.date);
      return d && d.jy === year;
    });
  }

  return {
    uid: uid,
    cleanText: cleanText,
    repeatOf: repeatOf,
    taskOccurs: taskOccurs,
    taskIsDone: taskIsDone,
    isOverdue: isOverdue,
    weekKeys: weekKeys,
    repeatLabel: repeatLabel,
    streak: streak,
    parseAmount: parseAmount,
    dueDay: dueDay,
    shortProgress: shortProgress,
    longProgress: longProgress,
    daysLabel: daysLabel,
    normalizeDaily: normalizeDaily,
    normalizeDev: normalizeDev,
    defaultWake: defaultWake,
    normalizeWake: normalizeWake,
    normalizeExpenses: normalizeExpenses,
    normalizeShort: normalizeShort,
    normalizeLong: normalizeLong,
    yearsOf: yearsOf,
    goalTouchesYear: goalTouchesYear
  };
});
