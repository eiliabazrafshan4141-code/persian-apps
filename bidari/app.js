(function () {
  var KEY = "pwa-bidari";
  var state = Domain.normalizeWake(UI.storeLoad(KEY)) || Domain.defaultWake();
  var showAll = false;
  var alarmTimer = 0;

  function payload() {
    return { app: "bidari", version: 1, schedule: state.schedule, logs: state.logs, notify: state.notify };
  }
  function persist() { UI.storeSave(KEY, payload()); }

  UI.mount({
    filename: "bidari.json",
    getData: payload,
    setData: function (data) {
      var next = Domain.normalizeWake(data);
      if (!next) return false;
      state = next;
      persist();
      render();
      arm();
      return true;
    }
  });

  document.getElementById("main").addEventListener("click", function (e) {
    var act = e.target.closest("[data-act]");
    if (!act) return;
    var kind = act.getAttribute("data-act");
    if (kind === "wake") logNow();
    else if (kind === "notify") toggleNotify();
    else if (kind === "more") { showAll = true; render(); }
    else if (kind === "day") editDay(act.getAttribute("data-wd"));
  });

  function todayParts() {
    var today = Jalali.today();
    var wd = Jalali.weekdayIndex(today.jy, today.jm, today.jd);
    return { today: today, key: Jalali.key(today), wd: wd, time: state.schedule[String(wd)] };
  }

  function logNow() {
    var now = new Date();
    var time = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    var key = Jalali.key(Jalali.today());
    var existing = null;
    for (var i = 0; i < state.logs.length; i++) if (state.logs[i].date === key) existing = state.logs[i];
    if (existing) existing.time = time;
    else state.logs.unshift({ date: key, time: time });
    state.logs.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    persist();
    render();
    UI.toast("ساعت بیداری امروز ثبت شد");
  }

  function toggleNotify() {
    if (!state.notify) {
      if (typeof Notification === "undefined") {
        UI.toast("این مرورگر اعلان ندارد");
        return;
      }
      Notification.requestPermission().then(function (result) {
        state.notify = result === "granted";
        persist();
        render();
        arm();
        UI.toast(state.notify ? "اعلان روشن شد" : "اجازهٔ اعلان داده نشد");
      });
      return;
    }
    state.notify = false;
    persist();
    render();
    arm();
  }

  function editDay(wd) {
    var current = state.schedule[wd];
    UI.openSheet({
      title: Jalali.WEEKDAYS[Number(wd)],
      html:
        '<label class="field checkline"><input id="enabled" type="checkbox"' + (current ? " checked" : "") + '><span>این روز ساعت بیداری دارد</span></label>' +
        '<div class="field" id="time-box"><span>ساعت</span>' + UI.timeFields(current || "06:30") + "</div>",
      onMount: function (sheet) {
        var box = sheet.querySelector("#time-box");
        var cb = sheet.querySelector("#enabled");
        var sync = function () { box.style.display = cb.checked ? "" : "none"; };
        sync();
        cb.addEventListener("change", sync);
      },
      onSave: function (sheet) {
        state.schedule[wd] = sheet.querySelector("#enabled").checked ? UI.readTime(sheet) : null;
        persist();
        render();
        arm();
        return true;
      }
    });
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function countdown(now, time) {
    if (!time) return null;
    var parts = time.split(":");
    var target = new Date(now.getTime());
    target.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
    var diff = target.getTime() - now.getTime();
    var abs = Math.abs(diff);
    var h = Math.floor(abs / 3600000);
    var m = Math.floor((abs % 3600000) / 60000);
    var s = Math.floor((abs % 60000) / 1000);
    return {
      past: diff < 0,
      text: Jalali.faDigits(pad(h) + ":" + pad(m) + ":" + pad(s)),
      caption: diff >= 0 ? "مانده تا بیداری" : "از ساعت بیداری گذشته"
    };
  }

  function paintClock() {
    var nowEl = document.getElementById("now-clock");
    if (!nowEl) return;
    var now = new Date();
    nowEl.textContent = Jalali.formatTime(now.getHours(), now.getMinutes());
    var info = todayParts();
    var count = countdown(now, info.time);
    var line = document.getElementById("count-line");
    var cap = document.getElementById("count-caption");
    if (!line || !cap) return;
    if (!count) {
      line.textContent = "";
      cap.textContent = "امروز ساعتی تعیین نشده";
      return;
    }
    line.textContent = count.text;
    cap.textContent = count.caption;
  }

  function chime() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      function tone(freq, at, dur) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        osc.connect(gain);
        gain.connect(ctx.destination);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + at + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
        osc.start(ctx.currentTime + at);
        osc.stop(ctx.currentTime + at + dur + 0.05);
      }
      tone(523.25, 0, 0.28);
      tone(659.25, 0.3, 0.4);
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate([200, 90, 200]);
  }

  function ring() {
    var key = Jalali.key(Jalali.today());
    try { sessionStorage.setItem("bidari-rang", key); } catch (e) {}
    chime();
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification("ساعت بیداری", { body: "وقت بیدار شدن است", lang: "fa", icon: "icon-192.png" });
      } catch (e) {}
    }
    UI.toast("وقت بیدار شدن است");
  }

  function arm() {
    clearTimeout(alarmTimer);
    if (!state.notify) return;
    var info = todayParts();
    if (!info.time) return;
    var parts = info.time.split(":");
    var now = new Date();
    var target = new Date();
    target.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
    var delay = target.getTime() - now.getTime();
    var rang = "";
    try { rang = sessionStorage.getItem("bidari-rang") || ""; } catch (e) {}
    if (delay <= 0) {
      if (delay > -120000 && rang !== info.key) ring();
      return;
    }
    alarmTimer = setTimeout(ring, delay);
  }

  function render() {
    var info = todayParts();
    var logged = null;
    for (var i = 0; i < state.logs.length; i++) if (state.logs[i].date === info.key) logged = state.logs[i];
    var streak = Domain.streak(state.logs.map(function (l) { return l.date; }), info.key);
    var count = countdown(new Date(), info.time);
    var html = '<section class="hero">' +
      '<p class="kicker">الان · ' + UI.esc(Jalali.WEEKDAYS[info.wd]) + "</p>" +
      '<p class="big">' + UI.num(Jalali.formatTime(new Date().getHours(), new Date().getMinutes())).replace("<span", '<span id="now-clock"') + "</p>" +
      '<p class="kicker">بیداری امروز</p>' +
      '<p class="big">' + (info.time ? UI.num(Jalali.faDigits(info.time)) : "تعطیل") + "</p>";
    if (count) {
      html += '<p class="sub">' + UI.num(count.text).replace("<span", '<span id="count-line"') + " " +
        '<span id="count-caption">' + count.caption + "</span></p>";
    } else {
      html += '<p class="sub"><span id="count-line"></span> <span id="count-caption">امروز ساعتی تعیین نشده</span></p>';
    }
    html += '<div class="btn-row" style="margin-top:12px"><button type="button" class="btn btn-primary" data-act="wake">' +
      (logged ? "اصلاح ثبت امروز" : "بیدار شدم") + "</button></div>";
    if (logged) html += '<p class="meta" style="margin-top:8px">امروز ساعت ' + UI.num(Jalali.faDigits(logged.time)) + " ثبت شد</p>";
    html += '<div class="stats"><div class="stat"><b>' + UI.num(Jalali.faDigits(streak)) + ' روز</b><span>زنجیرهٔ بیداری</span></div>' +
      '<div class="stat"><b>' + UI.num(Jalali.faDigits(state.logs.length)) + '</b><span>روزهای ثبت‌شده</span></div></div></section>';

    html += '<p class="note">زنگ این صفحه جای ساعت گوشی را نمی‌گیرد. وقتی برنامه بسته است، مرورگر شما را بیدار نمی‌کند. اگر همین صفحه باز بماند و اعلان را اجازه دهید، سر ساعت یک اعلان و یک صدای کوتاه پخش می‌شود. در آیفون این اعلان اغلب فقط بعد از افزودن به صفحهٔ اصلی، و باز هم نامطمئن است.</p>';
    html += '<button type="button" class="btn btn-ghost btn-block" data-act="notify" style="margin-bottom:14px">' +
      (state.notify ? "خاموش کردن اعلان" : "روشن کردن اعلان") + "</button>";

    html += '<h2 class="sec">برنامهٔ هفته</h2>';
    for (var d = 0; d < 7; d++) {
      var t = state.schedule[String(d)];
      html += '<button type="button" class="item" data-act="day" data-wd="' + d + '"><span class="grow"><h3>' + Jalali.WEEKDAYS[d] +
        (d === info.wd ? " · امروز" : "") + "</h3></span><span class=\"num\">" + (t ? Jalali.faDigits(t) : "تعطیل") + "</span></button>";
    }

    html += '<h2 class="sec">تاریخچه</h2>';
    if (!state.logs.length) {
      html += '<div class="empty"><strong>هنوز بیداری‌ای ثبت نشده</strong>هر روز که بیدار شدید دکمه را بزنید تا زنجیره ساخته شود. اگر امروز را هنوز نزده‌اید، زنجیره تا دیروز حساب می‌شود.</div>';
    } else {
      var rows = showAll ? state.logs : state.logs.slice(0, 14);
      rows.forEach(function (log) {
        html += '<div class="item"><span class="grow"><h3>' + UI.esc(Jalali.formatLong(Jalali.parseKey(log.date))) + "</h3></span>" +
          UI.num(Jalali.faDigits(log.time)) + "</div>";
      });
      if (!showAll && state.logs.length > 14) {
        html += '<button type="button" class="btn btn-ghost btn-block" data-act="more">نمایش بقیه</button>';
      }
    }
    document.getElementById("main").innerHTML = html;
  }

  render();
  setInterval(paintClock, 1000);
  arm();
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") {
      render();
      arm();
    }
  });
})();
