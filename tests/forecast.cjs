const assert = require("node:assert/strict");

module.exports = async function checkForecast(browser, url) {
  const context = await browser.newContext({locale: "en-US", timezoneId: "UTC"});
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2026-04-27T12:00:00Z"));
    await page.goto(url);

    const replay = await page.evaluate(() => {
      function errorsFor(lengths) {
        let day = dayNumber("2024-01-01");
        const entries = [{start: textDate(day)}], errors = [];
        for (const length of lengths) {
          const prediction = estimate(entries);
          day += length;
          if (prediction.window) errors.push(Math.abs(day - dayNumber(prediction.window.center)));
          entries.push({start: textDate(day)});
        }
        return errors;
      }
      return [
        errorsFor([28, 28, 28, 28, 28, 28, 28, 28]),
        errorsFor([28, 28, 28, 42, 28, 28, 28, 28]),
        errorsFor([28, 28, 28, 34, 34, 34, 34, 34])
      ];
    });
    assert.deepEqual(replay, [[0, 0, 0, 0, 0], [14, 0, 0, 0, 0], [6, 6, 6, 3, 0]]);
    const scores = await page.evaluate(() => {
      let day = dayNumber("2024-02-01");
      const periods = [{start: textDate(day)}];
      for (const length of [28, 28, 28, 28, 29, 30, 31]) {
        day += length;
        periods.push({start: textDate(day)});
      }
      const result = {
        short: pastTimingAccuracy(periods.slice(0, 6)),
        scored: pastTimingAccuracy(periods),
        periods
      };
      const interrupted = periods.map((p, i) => i === 4 ? {...p, gapBefore: true} : p);
      result.afterGap = pastTimingAccuracy(interrupted);
      return result;
    });
    assert.equal(scores.short, null);
    assert.equal(scores.afterGap, null);
    assert.deepEqual(scores.scored, {count: 4, medianError: 1.5});

    const fixture = {
      version: 2, days: {"2026-04-27": false},
      periods: ["2026-01-01", "2026-01-29", "2026-02-28", "2026-03-29"].map(start => ({start}))
    };
    const importRecord = data => page.locator("#file").setInputFiles({
      name: "forecast-check.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data))
    });
    await importRecord(fixture);
    await page.waitForFunction(() => document.getElementById("history-list").children.length === 4);
    assert.equal(await page.locator("#forecast-title").innerText(), "Past the estimated date");
    const markers = page.locator("#days .expected-day");
    assert.equal(await markers.count(), 1);
    assert.match(await markers.innerText(), /^28/);
    assert.equal(await page.locator("#days .no-day.expected-day").count(), 0);

    await page.clock.setFixedTime(new Date("2026-04-29T12:00:00Z"));
    await page.reload();
    assert.equal(await page.locator("#forecast-label").textContent(), "Previous estimate");
    assert.match(await page.locator("#forecast-title").innerText(), /April 27/);
    assert.equal(await markers.count(), 0);

    const openPeriod = await page.evaluate(periods => {
      const start = dayNumber(periods.at(-1).start);
      const days = {};
      for (let i = 0; i <= 28; i++) days[textDate(start + i)] = true;
      const entries = periodsForDisplay({periods, days});
      const f = estimate(entries);
      return {through: entries.at(-1).bleedingThrough, window: f.window, duration: f.duration};
    }, fixture.periods);
    assert.deepEqual(openPeriod, {through: "2026-04-26", window: null, duration: null});
    await importRecord({version: 1, periods: scores.periods});
    await page.locator("#accept-confirm").click();
    await page.waitForFunction(() => document.getElementById("history-list").children.length === 8);
    await page.locator("#explain").click();
    assert.match(await page.locator("#method-body").textContent(), /last 4 scored starts.*1\.5 days/);
  } finally {
    await context.close();
  }
};
