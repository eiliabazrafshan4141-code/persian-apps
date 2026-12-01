/*!
 * Small UI kit: theme, sheets, Jalali date picker, backup, toasts.
 */
(function (root, factory) {
  var Jalali = (typeof require === "function" && typeof module === "object")
    ? require("./jalali.js")
    : root.Jalali;
  var api = factory(Jalali);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UI = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Jalali) {
  var SUN = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var MOON = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  var BACKUP = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10M8 10l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 18h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var PREV = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var NEXT = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l5 5L19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function num(text) {
    return '<span class="num">' + esc(text) + "</span>";
  }

  var toastTimer = 0;
  function toast(message) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.hidden = false;
    el.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2800);
  }

  function paintTheme(mode) {
    var rootEl = document.documentElement;
    rootEl.setAttribute("data-theme", mode);
    var meta = document.querySelector('meta[name="theme-color"]');
    var accent = rootEl.getAttribute("data-accent") || "#0f766e";
    if (meta) meta.setAttribute("content", mode === "dark" ? "#12110f" : accent);
    var btn = document.getElementById("theme-btn");
    if (btn) {
      var dark = mode === "dark";
      btn.innerHTML = dark ? SUN : MOON;
      btn.setAttribute("aria-label", dark ? "روشنا" : "تیره");
    }
  }

  function mountTheme() {
    var saved = null;
    try { saved = localStorage.getItem("pwa-theme"); } catch (e) { saved = null; }
    var mode = saved === "light" || saved === "dark"
      ? saved
      : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    paintTheme(mode);
    var btn = document.getElementById("theme-btn");
    if (btn) {
      btn.addEventListener("click", function () {
        var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        try { localStorage.setItem("pwa-theme", next); } catch (e) {}
        paintTheme(next);
      });
    }
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function (e) {
      var pinned = null;
      try { pinned = localStorage.getItem("pwa-theme"); } catch (err) { pinned = "x"; }
      if (pinned === "light" || pinned === "dark") return;
      paintTheme(e.matches ? "dark" : "light");
    });
  }

  function storeLoad(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function storeSave(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (e) {
      toast("ذخیره روی دستگاه انجام نشد");
      return false;
    }
  }

  function download(filename, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  }

  function mountBackup(opts) {
    var btn = document.getElementById("backup-btn");
    if (!btn) return;
    btn.innerHTML = BACKUP;
    btn.addEventListener("click", function () {
      openSheet({
        title: "پشتیبان",
        saveLabel: "بستن",
        hideCancel: true,
        html:
          '<p class="hint" style="margin-top:0">داده‌ها فقط روی همین دستگاه می‌مانند. خروجی را جایی امن نگه دارید. ورود، داده‌های فعلی این برنامه را جایگزین می‌کند.</p>' +
          '<div class="stack">' +
          '<button type="button" class="btn btn-primary" id="do-export">خروجی JSON</button>' +
          '<label class="btn btn-ghost file-btn">ورود JSON<input id="do-import" type="file" accept="application/json,.json" hidden></label>' +
          "</div>",
        onMount: function (sheet) {
          sheet.querySelector("#do-export").addEventListener("click", function () {
            var payload = opts.getData();
            payload.exportedAt = new Date().toISOString();
            var name = opts.filename.replace(/\.json$/, "") + "-" + Jalali.key(Jalali.today()) + ".json";
            download(name, payload);
            toast("پرونده آمادهٔ ذخیره شد");
          });
          sheet.querySelector("#do-import").addEventListener("change", function (e) {
            var file = e.target.files && e.target.files[0];
            if (!file) return;
            file.text().then(function (text) {
              var data;
              try { data = JSON.parse(text); }
              catch (err) { toast("این پرونده JSON نیست"); return; }
              var ok = opts.setData(data);
              if (ok === false) toast("این پرونده برای این برنامه نیست");
              else toast("داده‌ها وارد شد");
            }).catch(function () { toast("پرونده خوانده نشد"); });
          });
        }
      });
    });
  }

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("sw.js", { scope: "./", updateViaCache: "none" }).catch(function () {});
  }

  function mount(opts) {
    var label = document.getElementById("today-label");
    if (label) label.textContent = Jalali.formatLong(Jalali.today());
    mountTheme();
    mountBackup(opts);
    registerSW();
  }

  function openSheet(opts) {
    return new Promise(function (resolve) {
      var root = document.getElementById("sheet-root");
      var settled = false;
      function finish(value) {
        if (settled) return;
        settled = true;
        document.removeEventListener("keydown", onKey);
        document.body.classList.remove("sheet-open");
        root.onclick = null;
        root.innerHTML = "";
        resolve(value);
      }
      function onKey(e) {
        if (e.key === "Escape") finish(null);
      }
      document.addEventListener("keydown", onKey);
      document.body.classList.add("sheet-open");
      var cancel = opts.hideCancel ? "" : '<button type="button" class="btn btn-ghost" data-close>انصراف</button>';
      var danger = opts.danger ? '<button type="button" class="btn btn-danger" data-danger>' + esc(opts.danger) + "</button>" : "";
      root.innerHTML =
        '<div class="backdrop" data-close></div>' +
        '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(opts.title) + '">' +
        '<div class="sheet-handle"></div>' +
        "<h2>" + esc(opts.title) + "</h2>" +
        '<div class="sheet-body">' + opts.html + "</div>" +
        '<div class="sheet-actions">' + danger + cancel +
        '<button type="button" class="btn btn-primary" data-save>' + esc(opts.saveLabel || "ذخیره") + "</button>" +
        "</div></div>";
      if (opts.onMount) opts.onMount(root, finish);
      root.onclick = function (e) {
        if (e.target.closest("[data-close]")) finish(null);
        else if (e.target.closest("[data-danger]")) finish("deleted");
        else if (e.target.closest("[data-save]")) {
          var result = opts.onSave ? opts.onSave(root) : true;
          if (result === false) return;
          finish(result);
        }
      };
      var field = root.querySelector("input, textarea, select");
      if (field) setTimeout(function () { field.focus(); }, 40);
    });
  }

  function pickDate(initial, opts) {
    opts = opts || {};
    var todayJ = Jalali.today();
    var current = initial && initial.jy ? { jy: initial.jy, jm: initial.jm, jd: initial.jd } : null;
    var viewY = (current || todayJ).jy;
    var viewM = (current || todayJ).jm;
    var root = document.getElementById("picker-root");
    return new Promise(function (resolve) {
      var settled = false;
      function close(value) {
        if (settled) return;
        settled = true;
        document.removeEventListener("keydown", onKey, true);
        root.innerHTML = "";
        resolve(value);
      }
      function onKey(e) {
        if (e.key === "Escape") {
          e.stopPropagation();
          e.preventDefault();
          close(null);
        }
      }
      document.addEventListener("keydown", onKey, true);
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      function draw() {
        var len = Jalali.monthLength(viewY, viewM);
        var first = Jalali.weekdayIndex(viewY, viewM, 1);
        var cells = "";
        for (var i = 0; i < first; i++) cells += "<span></span>";
        for (var d = 1; d <= len; d++) {
          var sel = current && current.jy === viewY && current.jm === viewM && current.jd === d;
          var isToday = todayJ.jy === viewY && todayJ.jm === viewM && todayJ.jd === d;
          cells += '<button type="button" class="daynum' + (isToday ? " is-today" : "") + '" data-day="' + d + '" aria-pressed="' + (sel ? "true" : "false") + '">' + Jalali.faDigits(d) + "</button>";
        }
        var dows = Jalali.WEEKDAYS_SHORT.map(function (w) {
          return '<span class="cal-dow">' + w + "</span>";
        }).join("");
        var clearBtn = opts.allowClear ? '<button type="button" class="btn btn-ghost" data-act="clear">پاک کردن</button>' : "";
        root.innerHTML =
          '<div class="backdrop" data-act="cancel"></div>' +
          '<div class="sheet cal-sheet" role="dialog" aria-modal="true" aria-label="انتخاب تاریخ">' +
          '<div class="sheet-handle"></div>' +
          '<div class="cal-nav"><button type="button" class="icon-btn" data-act="prev" aria-label="ماه قبل">' + PREV + "</button><strong>" +
          esc(Jalali.formatMonthYear(viewY, viewM)) + "</strong><button type=\"button\" class=\"icon-btn\" data-act=\"next\" aria-label=\"ماه بعد\">" + NEXT + "</button></div>" +
          '<div class="cal-grid">' + dows + "</div>" +
          '<div class="cal-grid">' + cells + "</div>" +
          '<div class="sheet-actions">' + clearBtn +
          '<button type="button" class="btn btn-ghost" data-act="today">امروز</button>' +
          '<button type="button" class="btn btn-primary" data-act="ok">تأیید</button></div></div>';
      }
      root.onclick = function (e) {
        var dayBtn = e.target.closest("[data-day]");
        if (dayBtn) {
          current = { jy: viewY, jm: viewM, jd: Number(dayBtn.getAttribute("data-day")) };
          draw();
          return;
        }
        var actEl = e.target.closest("[data-act]");
        if (!actEl) return;
        var act = actEl.getAttribute("data-act");
        if (act === "cancel") close(null);
        else if (act === "clear") close({ cleared: true });
        else if (act === "today") {
          current = Jalali.today();
          viewY = current.jy;
          viewM = current.jm;
          draw();
        } else if (act === "prev") {
          viewM -= 1;
          if (viewM < 1) { viewM = 12; viewY -= 1; }
          draw();
        } else if (act === "next") {
          viewM += 1;
          if (viewM > 12) { viewM = 1; viewY += 1; }
          draw();
        } else if (act === "ok") {
          if (!current) current = { jy: todayJ.jy, jm: todayJ.jm, jd: todayJ.jd };
          close({ jy: current.jy, jm: current.jm, jd: current.jd });
        }
      };
      draw();
    });
  }

  function wireDate(sheet, selector, initial, opts) {
    var btn = sheet.querySelector(selector);
    var value = initial || null;
    function paint() {
      btn.textContent = value ? Jalali.formatLong(value) : ((opts && opts.placeholder) || "انتخاب تاریخ");
    }
    paint();
    btn.addEventListener("click", function () {
      pickDate(value, opts).then(function (picked) {
        if (!picked) return;
        value = picked.cleared ? null : picked;
        paint();
      });
    });
    return function () { return value; };
  }

  function timeFields(value) {
    var parts = (value || "06:30").split(":");
    var h = Number(parts[0]) || 0;
    var m = Number(parts[1]) || 0;
    var hours = "";
    var mins = "";
    for (var i = 0; i < 24; i++) {
      hours += '<option value="' + i + '"' + (i === h ? " selected" : "") + ">" + Jalali.faDigits(String(i).padStart(2, "0")) + "</option>";
    }
    for (var j = 0; j < 60; j++) {
      mins += '<option value="' + j + '"' + (j === m ? " selected" : "") + ">" + Jalali.faDigits(String(j).padStart(2, "0")) + "</option>";
    }
    return '<div class="time-row"><select id="hh" class="select" aria-label="ساعت">' + hours + '</select><span class="num">:</span><select id="mm" class="select" aria-label="دقیقه">' + mins + "</select></div>";
  }

  function readTime(sheet) {
    var h = String(sheet.querySelector("#hh").value).padStart(2, "0");
    var m = String(sheet.querySelector("#mm").value).padStart(2, "0");
    return h + ":" + m;
  }

  function checkButton(pressed, label) {
    return '<button type="button" class="check" aria-pressed="' + (pressed ? "true" : "false") + '" aria-label="' + esc(label || "انجام شد") + '">' + CHECK + "</button>";
  }

  return {
    esc: esc,
    num: num,
    toast: toast,
    mount: mount,
    openSheet: openSheet,
    pickDate: pickDate,
    wireDate: wireDate,
    timeFields: timeFields,
    readTime: readTime,
    checkButton: checkButton,
    storeLoad: storeLoad,
    storeSave: storeSave,
    PREV: PREV,
    NEXT: NEXT,
    CHECK: CHECK
  };
});
