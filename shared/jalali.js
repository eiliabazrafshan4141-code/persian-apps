/*!
 * Persian (Solar Hijri) dates, weekdays, and digits on top of vendored jalaali-js.
 * Week starts Saturday. Indexes: 0 شنبه … 6 جمعه.
 */
(function (root, factory) {
  var lib = (typeof require === "function" && typeof module === "object")
    ? require("./vendor/jalaali.js")
    : root.jalaali;
  var api = factory(lib);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Jalali = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (jalaali) {
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  var WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  var WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
  var PERSIAN = "۰۱۲۳۴۵۶۷۸۹";

  function pad(n, w) {
    var s = String(n);
    while (s.length < (w || 2)) s = "0" + s;
    return s;
  }

  function faDigits(value) {
    return String(value).replace(/\d/g, function (d) { return PERSIAN[d]; });
  }

  function toJalaali(gy, gm, gd) {
    return jalaali.toJalaali(gy, gm, gd);
  }

  function toGregorian(jy, jm, jd) {
    return jalaali.toGregorian(jy, jm, jd);
  }

  function monthLength(jy, jm) {
    return jalaali.jalaaliMonthLength(jy, jm);
  }

  function isLeap(jy) {
    return jalaali.isLeapJalaaliYear(jy);
  }

  function isValid(jy, jm, jd) {
    return jalaali.isValidJalaaliDate(jy, jm, jd);
  }

  function parts(jy, jm, jd) {
    return { jy: jy, jm: jm, jd: jd };
  }

  function fromDate(date) {
    return toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  }

  function today() {
    return fromDate(new Date());
  }

  function toDate(j, hours, minutes) {
    return jalaali.jalaaliToDateObject(j.jy, j.jm, j.jd, hours || 12, minutes || 0, 0, 0);
  }

  function weekdayIndex(jy, jm, jd) {
    var js = toDate(parts(jy, jm, jd), 12, 0).getDay();
    return (js + 1) % 7;
  }

  function weekdayName(jy, jm, jd) {
    return WEEKDAYS[weekdayIndex(jy, jm, jd)];
  }

  function addDays(j, n) {
    return jalaali.d2j(jalaali.j2d(j.jy, j.jm, j.jd) + n);
  }

  function diffDays(from, to) {
    return jalaali.j2d(to.jy, to.jm, to.jd) - jalaali.j2d(from.jy, from.jm, from.jd);
  }

  function compare(a, b) {
    return jalaali.j2d(a.jy, a.jm, a.jd) - jalaali.j2d(b.jy, b.jm, b.jd);
  }

  function key(j) {
    return pad(j.jy, 4) + "-" + pad(j.jm) + "-" + pad(j.jd);
  }

  function parseKey(s) {
    if (typeof s !== "string") return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var jy = +m[1], jm = +m[2], jd = +m[3];
    if (!isValid(jy, jm, jd)) return null;
    return parts(jy, jm, jd);
  }

  function monthKey(j) {
    return pad(j.jy, 4) + "-" + pad(j.jm);
  }

  function parseMonthKey(s) {
    if (typeof s !== "string") return null;
    var m = /^(\d{4})-(\d{2})$/.exec(s);
    if (!m) return null;
    var jy = +m[1], jm = +m[2];
    if (jm < 1 || jm > 12) return null;
    return { jy: jy, jm: jm };
  }

  function shiftMonth(j, delta) {
    var jm = j.jm + delta;
    var jy = j.jy;
    while (jm < 1) { jm += 12; jy -= 1; }
    while (jm > 12) { jm -= 12; jy += 1; }
    return { jy: jy, jm: jm };
  }

  function weekStart(j) {
    return addDays(j, -weekdayIndex(j.jy, j.jm, j.jd));
  }

  function clampDay(jy, jm, day) {
    var n = Number(day);
    if (!isFinite(n)) n = 1;
    n = Math.round(n);
    if (n < 1) n = 1;
    var len = monthLength(jy, jm);
    if (n > len) n = len;
    return n;
  }

  function formatLong(j) {
    return weekdayName(j.jy, j.jm, j.jd) + " " + faDigits(j.jd) + " " + MONTHS[j.jm - 1] + " " + faDigits(j.jy);
  }

  function formatDayMonth(j) {
    return faDigits(j.jd) + " " + MONTHS[j.jm - 1];
  }

  function formatMonthYear(jy, jm) {
    return MONTHS[jm - 1] + " " + faDigits(jy);
  }

  function formatNumeric(j) {
    return faDigits(pad(j.jy, 4) + "/" + pad(j.jm) + "/" + pad(j.jd));
  }

  function formatTime(h, m) {
    return faDigits(pad(h) + ":" + pad(m));
  }

  function formatAmount(n) {
    var rounded = Math.round(Number(n) || 0);
    var sign = rounded < 0 ? "−" : "";
    var s = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
    return sign + faDigits(s);
  }

  return {
    MONTHS: MONTHS,
    WEEKDAYS: WEEKDAYS,
    WEEKDAYS_SHORT: WEEKDAYS_SHORT,
    faDigits: faDigits,
    toJalaali: toJalaali,
    toGregorian: toGregorian,
    monthLength: monthLength,
    isLeap: isLeap,
    isValid: isValid,
    fromDate: fromDate,
    today: today,
    toDate: toDate,
    weekdayIndex: weekdayIndex,
    weekdayName: weekdayName,
    addDays: addDays,
    diffDays: diffDays,
    compare: compare,
    key: key,
    parseKey: parseKey,
    monthKey: monthKey,
    parseMonthKey: parseMonthKey,
    shiftMonth: shiftMonth,
    weekStart: weekStart,
    clampDay: clampDay,
    formatLong: formatLong,
    formatDayMonth: formatDayMonth,
    formatMonthYear: formatMonthYear,
    formatNumeric: formatNumeric,
    formatTime: formatTime,
    formatAmount: formatAmount
  };
});
