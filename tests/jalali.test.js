/**
 * Jalali conversion and the date rules the apps rely on.
 * Run: node tests/jalali.test.js
 */
var assert = require("assert");
var Jalali = require("../shared/jalali.js");
var Domain = require("../shared/domain.js");

var passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log("ok  " + name);
}

check("2026-12-01 is 10 Azar 1405, Tuesday", function () {
  var j = Jalali.toJalaali(2026, 12, 1);
  assert.deepStrictEqual(j, { jy: 1405, jm: 9, jd: 10 });
  assert.strictEqual(Jalali.weekdayName(1405, 9, 10), "سه‌شنبه");
  assert.strictEqual(Jalali.weekdayIndex(1405, 9, 10), 3);
  assert.strictEqual(new Date(2026, 11, 1, 12).getDay(), 2);
  assert.strictEqual(Jalali.formatLong(j), "سه‌شنبه ۱۰ آذر ۱۴۰۵");
  assert.deepStrictEqual(Jalali.toGregorian(1405, 9, 10), { gy: 2026, gm: 12, gd: 1 });
});

check("upstream jalaali-js vectors", function () {
  assert.deepStrictEqual(Jalali.toJalaali(1981, 8, 17), { jy: 1360, jm: 5, jd: 26 });
  assert.deepStrictEqual(Jalali.toJalaali(2013, 1, 10), { jy: 1391, jm: 10, jd: 21 });
  assert.deepStrictEqual(Jalali.toJalaali(2014, 8, 4), { jy: 1393, jm: 5, jd: 13 });
  assert.deepStrictEqual(Jalali.toGregorian(1360, 5, 26), { gy: 1981, gm: 8, gd: 17 });
  assert.deepStrictEqual(Jalali.toGregorian(1391, 10, 21), { gy: 2013, gm: 1, gd: 10 });
  assert.deepStrictEqual(Jalali.toGregorian(1393, 5, 13), { gy: 2014, gm: 8, gd: 4 });
  assert.strictEqual(Jalali.isLeap(1395), true);
  assert.strictEqual(Jalali.isLeap(1393), false);
  assert.strictEqual(Jalali.isLeap(1394), false);
  assert.strictEqual(Jalali.monthLength(1395, 12), 30);
  assert.strictEqual(Jalali.monthLength(1394, 12), 29);
  assert.strictEqual(Jalali.monthLength(1393, 1), 31);
  assert.strictEqual(Jalali.monthLength(1393, 7), 30);
  assert.strictEqual(Jalali.isValid(1395, 12, 30), true);
  assert.strictEqual(Jalali.isValid(1394, 12, 30), false);
  assert.strictEqual(Jalali.isValid(1393, 12, 29), true);
});

check("round-trip every day from 2016 through 2036", function () {
  var cursor = new Date(2016, 0, 1, 12);
  var end = new Date(2036, 11, 31, 12).getTime();
  var n = 0;
  while (cursor.getTime() <= end) {
    var gy = cursor.getFullYear();
    var gm = cursor.getMonth() + 1;
    var gd = cursor.getDate();
    var j = Jalali.toJalaali(gy, gm, gd);
    var back = Jalali.toGregorian(j.jy, j.jm, j.jd);
    assert.deepStrictEqual(back, { gy: gy, gm: gm, gd: gd });
    assert.strictEqual(Jalali.isValid(j.jy, j.jm, j.jd), true);
    var js = cursor.getDay();
    assert.strictEqual(Jalali.weekdayIndex(j.jy, j.jm, j.jd), (js + 1) % 7);
    cursor.setDate(cursor.getDate() + 1);
    n += 1;
  }
  assert.ok(n > 7000);
});

check("week starts Saturday and contains Tuesday 10 Azar", function () {
  var today = { jy: 1405, jm: 9, jd: 10 };
  var start = Jalali.weekStart(today);
  assert.deepStrictEqual(start, { jy: 1405, jm: 9, jd: 7 });
  assert.strictEqual(Jalali.weekdayName(start.jy, start.jm, start.jd), "شنبه");
  var keys = Domain.weekKeys("1405-09-10");
  assert.deepStrictEqual(keys, [
    "1405-09-07", "1405-09-08", "1405-09-09", "1405-09-10",
    "1405-09-11", "1405-09-12", "1405-09-13"
  ]);
  assert.strictEqual(Jalali.weekdayName(1405, 9, 13), "جمعه");
});

check("month and year boundaries", function () {
  assert.deepStrictEqual(Jalali.addDays({ jy: 1395, jm: 12, jd: 30 }, 1), { jy: 1396, jm: 1, jd: 1 });
  assert.deepStrictEqual(Jalali.addDays({ jy: 1394, jm: 12, jd: 29 }, 1), { jy: 1395, jm: 1, jd: 1 });
  assert.strictEqual(Jalali.diffDays({ jy: 1405, jm: 9, jd: 10 }, { jy: 1405, jm: 9, jd: 12 }), 2);
  assert.strictEqual(Jalali.parseKey("1394-12-30"), null);
  assert.deepStrictEqual(Jalali.parseKey("1405-09-10"), { jy: 1405, jm: 9, jd: 10 });
  assert.strictEqual(Jalali.clampDay(1394, 12, 31), 29);
  assert.strictEqual(Jalali.clampDay(1395, 12, 31), 30);
  assert.strictEqual(Jalali.clampDay(1405, 9, 10), 10);
});

check("persian digits, time, and toman grouping", function () {
  assert.strictEqual(Jalali.faDigits(1405), "۱۴۰۵");
  assert.strictEqual(Jalali.formatTime(6, 5), "۰۶:۰۵");
  assert.strictEqual(Jalali.formatTime(23, 45), "۲۳:۴۵");
  assert.strictEqual(Jalali.formatAmount(15000000), "۱۵٬۰۰۰٬۰۰۰");
  assert.strictEqual(Jalali.formatAmount(450000), "۴۵۰٬۰۰۰");
  assert.strictEqual(Domain.parseAmount("۱۵٬۰۰۰٬۰۰۰"), 15000000);
  assert.strictEqual(Domain.parseAmount("450,000 تومان"), 450000);
  assert.strictEqual(Jalali.formatMonthYear(1405, 9), "آذر ۱۴۰۵");
});

check("daily tasks: repeat, one-off, overdue", function () {
  var sport = { title: "ورزش", date: "1405-09-01", repeat: [0, 1, 2, 3, 4], done: false, doneOn: [] };
  assert.strictEqual(Domain.taskOccurs(sport, "1405-09-10"), true);
  assert.strictEqual(Domain.taskOccurs(sport, "1405-09-13"), false);
  assert.strictEqual(Domain.taskOccurs(sport, "1405-08-30"), false);
  var bread = { title: "نان", date: "1405-09-10", repeat: [], done: false, doneOn: [] };
  assert.strictEqual(Domain.taskOccurs(bread, "1405-09-10"), true);
  assert.strictEqual(Domain.taskOccurs(bread, "1405-09-11"), false);
  var old = { title: "قبض", date: "1405-09-08", repeat: [], done: false };
  assert.strictEqual(Domain.isOverdue(old, "1405-09-10"), true);
  assert.strictEqual(Domain.isOverdue(sport, "1405-09-10"), false);
  old.done = true;
  assert.strictEqual(Domain.isOverdue(old, "1405-09-10"), false);
  assert.strictEqual(Domain.repeatLabel([0, 2, 4]), "شنبه، دوشنبه، چهارشنبه");
  assert.strictEqual(Domain.repeatLabel([0, 1, 2, 3, 4, 5, 6]), "هر روز");
});

check("wake streak does not break before today is logged", function () {
  var dates = ["1405-09-07", "1405-09-08", "1405-09-09"];
  assert.strictEqual(Domain.streak(dates, "1405-09-10"), 3);
  dates.push("1405-09-10");
  assert.strictEqual(Domain.streak(dates, "1405-09-10"), 4);
  assert.strictEqual(Domain.streak(["1405-09-08"], "1405-09-10"), 0);
});

check("fixed expenses clamp the due day in short months", function () {
  assert.strictEqual(Domain.dueDay({ day: 31 }, 1394, 12), 29);
  assert.strictEqual(Domain.dueDay({ day: 31 }, 1395, 12), 30);
  assert.strictEqual(Domain.dueDay({ day: 15 }, 1405, 9), 15);
});

check("goal progress, labels, and year membership", function () {
  var manual = { progress: 70, steps: [] };
  assert.strictEqual(Domain.shortProgress(manual), 70);
  var stepped = { progress: 10, steps: [{ done: true }, { done: false }, { done: true }, { done: false }] };
  assert.strictEqual(Domain.shortProgress(stepped), 50);
  var long = { milestones: [{ done: true }, { done: false }, { done: false }] };
  assert.strictEqual(Domain.longProgress(long), 33);
  assert.strictEqual(Domain.longProgress({ milestones: [] }), 0);
  assert.strictEqual(Domain.daysLabel("1405-09-10", "1405-09-10", 40), "موعد: امروز");
  assert.strictEqual(Domain.daysLabel("1405-09-22", "1405-09-10", 0), "۱۲ روز مانده");
  assert.strictEqual(Domain.daysLabel("1405-09-08", "1405-09-10", 20), "۲ روز از موعد گذشته");
  var goal = {
    target: "1408-12-29",
    milestones: [{ date: "1405-12-01", done: false }, { date: "1406-06-01", done: false }]
  };
  assert.deepStrictEqual(Domain.yearsOf([goal], "1405-09-10"), [1405, 1406, 1408]);
  assert.strictEqual(Domain.goalTouchesYear(goal, 1405), true);
  assert.strictEqual(Domain.goalTouchesYear(goal, 1407), false);
});

check("backup normalizers keep the right app and drop junk", function () {
  var daily = Domain.normalizeDaily({
    app: "roozmareh",
    tasks: [
      { id: "a", title: "  ورزش  ", date: "1405-09-10", time: "07:05", repeat: [6, 6, 9, 0], done: 1 },
      { title: "", date: "1405-09-10" },
      { title: "بد", date: "1394-12-30" }
    ]
  });
  assert.strictEqual(daily.tasks.length, 1);
  assert.strictEqual(daily.tasks[0].title, "ورزش");
  assert.deepStrictEqual(daily.tasks[0].repeat, [0, 6]);
  assert.strictEqual(daily.tasks[0].time, "07:05");
  assert.strictEqual(Domain.normalizeDaily({ app: "hazineh", tasks: [] }), null);

  var money = Domain.normalizeExpenses({
    app: "hazineh",
    items: [
      { id: "rent", title: "اجاره", amount: "۲۵٬۰۰۰٬۰۰۰", day: 31 },
      { id: "nope", title: "صفر", amount: 0, day: 1 }
    ],
    paid: { "1405-09": ["rent", "ghost"], "bad": ["rent"] }
  });
  assert.strictEqual(money.items.length, 1);
  assert.strictEqual(money.items[0].amount, 25000000);
  assert.deepStrictEqual(money.paid["1405-09"], ["rent"]);
  assert.strictEqual(money.paid.bad, undefined);

  var wake = Domain.normalizeWake({
    app: "bidari",
    schedule: { "0": "06:30", "6": null, "3": "25:99" },
    logs: [{ date: "1405-09-09", time: "06:41" }, { date: "1405-09-09", time: "06:50" }, { date: "nope", time: "06:00" }]
  });
  assert.strictEqual(wake.schedule["0"], "06:30");
  assert.strictEqual(wake.schedule["6"], null);
  assert.strictEqual(wake.schedule["3"], "06:30");
  assert.strictEqual(wake.logs.length, 1);
  assert.strictEqual(wake.logs[0].time, "06:50");
});

console.log("\n" + passed + " checks passed");
