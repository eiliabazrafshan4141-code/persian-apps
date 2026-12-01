(function () {
  var KEY = "pwa-hazineh";
  var state = Domain.normalizeExpenses(UI.storeLoad(KEY)) || { items: [], paid: {} };
  var cursor = Jalali.today();

  function payload() {
    return { app: "hazineh", version: 1, items: state.items, paid: state.paid };
  }
  function persist() { UI.storeSave(KEY, payload()); }
  function month() { return { jy: cursor.jy, jm: cursor.jm }; }
  function mkey() { return Jalali.monthKey(month()); }

  UI.mount({
    filename: "hazineh.json",
    getData: payload,
    setData: function (data) {
      var next = Domain.normalizeExpenses(data);
      if (!next) return false;
      state = next;
      persist();
      render();
      return true;
    }
  });

  document.getElementById("add-btn").addEventListener("click", function () { editItem(null); });
  document.getElementById("main").addEventListener("click", function (e) {
    var act = e.target.closest("[data-act]");
    if (!act) return;
    var kind = act.getAttribute("data-act");
    if (kind === "prev") cursor = Jalali.shiftMonth(month(), -1);
    else if (kind === "next") cursor = Jalali.shiftMonth(month(), 1);
    else if (kind === "now") cursor = Jalali.today();
    else if (kind === "pay") togglePaid(act.getAttribute("data-id"));
    else if (kind === "edit") editItem(find(act.getAttribute("data-id")));
    if (kind === "prev" || kind === "next" || kind === "now") render();
  });

  function find(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }

  function isPaid(id) {
    return (state.paid[mkey()] || []).indexOf(id) !== -1;
  }

  function togglePaid(id) {
    var key = mkey();
    var list = (state.paid[key] || []).slice();
    var i = list.indexOf(id);
    if (i === -1) list.push(id);
    else list.splice(i, 1);
    if (list.length) state.paid[key] = list;
    else delete state.paid[key];
    persist();
    render();
  }

  function dayOptions(selected) {
    var html = "";
    for (var d = 1; d <= 31; d++) {
      html += '<option value="' + d + '"' + (d === selected ? " selected" : "") + ">" + Jalali.faDigits(d) + "</option>";
    }
    return html;
  }

  function editItem(item) {
    var today = Jalali.today();
    UI.openSheet({
      title: item ? "ویرایش هزینه" : "هزینهٔ تازه",
      danger: item ? "حذف" : "",
      html:
        '<label class="field"><span>عنوان</span><input id="title" class="input" maxlength="80" value="' + UI.esc(item ? item.title : "") + '" placeholder="مثلاً اجاره"></label>' +
        '<label class="field"><span>مبلغ به تومان</span><input id="amount" class="input" inputmode="numeric" value="' + (item ? UI.esc(Jalali.formatAmount(item.amount)) : "") + '" placeholder="مثلاً ۸۰۰۰۰۰"></label>' +
        '<label class="field"><span>روز سررسید در هر ماه</span><select id="day" class="select">' + dayOptions(item ? item.day : today.jd) + "</select></label>" +
        '<p class="hint">اگر ماه کوتاه‌تر از این روز باشد، سررسید آخرین روز همان ماه حساب می‌شود.</p>',
      onMount: function (sheet) {
        var input = sheet.querySelector("#amount");
        input.addEventListener("blur", function () {
          var n = Domain.parseAmount(input.value);
          if (n != null) input.value = Jalali.formatAmount(n);
        });
      },
      onSave: function (sheet) {
        var title = Domain.cleanText(sheet.querySelector("#title").value);
        var amount = Domain.parseAmount(sheet.querySelector("#amount").value);
        if (!title) { UI.toast("عنوان را بنویسید"); return false; }
        if (amount == null || amount <= 0) { UI.toast("مبلغ را به تومان بنویسید"); return false; }
        var row = {
          id: item ? item.id : Domain.uid(),
          title: title,
          amount: amount,
          day: Number(sheet.querySelector("#day").value)
        };
        if (item) {
          var idx = state.items.indexOf(item);
          state.items[idx] = row;
        } else state.items.push(row);
        persist();
        render();
        return true;
      }
    }).then(function (result) {
      if (result !== "deleted" || !item) return;
      state.items = state.items.filter(function (it) { return it.id !== item.id; });
      Object.keys(state.paid).forEach(function (key) {
        state.paid[key] = state.paid[key].filter(function (id) { return id !== item.id; });
        if (!state.paid[key].length) delete state.paid[key];
      });
      persist();
      render();
    });
  }

  function render() {
    var today = Jalali.today();
    var viewingNow = cursor.jy === today.jy && cursor.jm === today.jm;
    var mk = mkey();
    var rows = state.items.slice().sort(function (a, b) {
      var da = Domain.dueDay(a, cursor.jy, cursor.jm);
      var db = Domain.dueDay(b, cursor.jy, cursor.jm);
      if (da !== db) return da - db;
      return a.title < b.title ? -1 : 1;
    });
    var total = 0;
    var paidSum = 0;
    rows.forEach(function (item) {
      total += item.amount;
      if (isPaid(item.id)) paidSum += item.amount;
    });
    var html = '<div class="month-nav">' +
      '<button type="button" class="icon-btn" data-act="prev" aria-label="ماه قبل">' + UI.PREV + "</button>" +
      "<strong>" + UI.esc(Jalali.formatMonthYear(cursor.jy, cursor.jm)) + "</strong>" +
      '<button type="button" class="icon-btn" data-act="next" aria-label="ماه بعد">' + UI.NEXT + "</button></div>";
    if (!viewingNow) html += '<button type="button" class="linkish" data-act="now">برگشت به این ماه</button>';
    html += '<section class="hero"><p class="kicker">جمع این ماه</p><p class="big">' + UI.num(Jalali.formatAmount(total)) + '</p><p class="sub">تومان</p>' +
      '<div class="stats"><div class="stat"><b>' + UI.num(Jalali.formatAmount(paidSum)) + '</b><span>پرداخت‌شده</span></div>' +
      '<div class="stat"><b>' + UI.num(Jalali.formatAmount(total - paidSum)) + '</b><span>مانده</span></div></div></section>';
    if (!rows.length) {
      html += '<div class="empty"><strong>هزینهٔ ثابتی ثبت نشده</strong>اجاره، اینترنت، قسط و هر هزینه‌ای که هر ماه تکرار می‌شود.</div>';
    } else {
      rows.forEach(function (item) {
        var day = Domain.dueDay(item, cursor.jy, cursor.jm);
        var paid = isPaid(item.id);
        var badge = "مانده";
        var klass = "";
        if (paid) { badge = "پرداخت شد"; klass = "paid"; }
        else if (viewingNow && day < today.jd) { badge = "گذشته"; klass = "late"; }
        else if (viewingNow && day === today.jd) { badge = "امروز"; klass = "today"; }
        html += '<div class="item">' +
          '<div class="day-pill">' + Jalali.faDigits(day) + "</div>" +
          '<button type="button" class="grow" data-act="edit" data-id="' + UI.esc(item.id) + '"><h3>' + UI.esc(item.title) + "</h3>" +
          '<div class="meta">' + UI.num(Jalali.formatAmount(item.amount)) + " تومان</div></button>" +
          '<button type="button" class="badge ' + klass + '" data-act="pay" data-id="' + UI.esc(item.id) + '">' + badge + "</button></div>";
      });
    }
    document.getElementById("main").innerHTML = html;
  }

  render();
})();
