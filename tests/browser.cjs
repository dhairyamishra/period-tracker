// Optional development check. The tracker itself has no package dependencies.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");

const appPath = path.resolve(__dirname, "../index.html");
const appUrl = pathToFileURL(appPath).href;
const deviceKey = "dayfold.period-tracker.record.v1";
const fixtureTime = new Date("2026-12-09T17:00:00Z");
const fromPlan = {version: 1, periods: [
  {start: "2026-01-01", end: "2026-01-05"}, {start: "2026-01-29", end: "2026-02-01"},
  {start: "2026-02-28", end: "2026-03-04"}, {start: "2026-03-29"}
]};

async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dayfold-test-"));
  const browser = await chromium.launch({channel: process.env.DAYFOLD_BROWSER || "chrome", downloadsPath: dir});
  try {
    const context = await browser.newContext({locale: "en-US", timezoneId: "America/New_York", viewport: {width: 1200, height: 880}});
    context.setDefaultTimeout(6500);
    const errors = [], requests = [];
    const page = await context.newPage();
    await page.clock.setFixedTime(fixtureTime);
    page.on("pageerror", error => errors.push(error.message));
    context.on("request", request => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    const servedUrl = process.env.DAYFOLD_PREVIEW;
    await checkDeviceRecord(browser, servedUrl || appUrl);
    await checkBlockedStorage(browser, servedUrl || appUrl);
    await page.goto(servedUrl || appUrl);
    assert.equal(await page.locator("#empty").isVisible(), true);
    assert.deepEqual(requests, servedUrl ? [servedUrl] : []);
    requests.length = 0;
    const download = async selector => {
      const [file] = await Promise.all([page.waitForEvent("download"), page.locator(selector).click()]);
      const dest = path.join(dir, file.suggestedFilename());
      await file.saveAs(dest);
      return dest;
    };
    const importFile = async data => {
      await page.locator("#file").setInputFiles({name: "fixture.json", mimeType: "application/json", buffer: Buffer.from(typeof data === "string" ? data : JSON.stringify(data))});
    };
    const notice = text => page.locator("#notice").filter({hasText: text}).waitFor();
    await page.locator("#example").click();
    assert.match(await page.locator("#forecast-label").textContent(), /Example record/);
    assert.equal(await page.locator("#history-list li").count(), 4);
    await checkThemes(page);
    const example = await download("#save");
    assert.equal(path.basename(example), "example-001.json");
    assert.deepEqual(Object.keys(JSON.parse(await fs.readFile(example, "utf8"))).sort(), ["example", "periods", "revision", "version"]);
    await page.locator("#file").setInputFiles(example);
    await notice("Record opened");
    assert.match(await page.locator("#forecast-label").textContent(), /Example/);
    await page.locator("#add").focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.getByLabel("First day of bleeding").evaluate(input => document.activeElement === input), true);
    await page.keyboard.press("Escape");
    await page.locator("#history-list button").first().click();
    await page.locator("#gap-options summary").click();
    await page.locator("#gap").check();
    await clickAndSettle(page.locator("#apply"));
    assert.match(await page.locator("#forecast-title").textContent(), /3 more starts/);
    const securityState = await page.evaluate(async () => ({
      databases: (await indexedDB.databases()).length, local: localStorage.length,
      session: sessionStorage.length, cookies: document.cookie
    }));
    assert.deepEqual(securityState, {databases: 0, local: 0, session: 0, cookies: ""});
    assert.deepEqual(requests, []);
    const htmlCopy = servedUrl ? await download("#offline") : appPath;
    assert.equal(await fs.readFile(htmlCopy, "utf8"), await fs.readFile(appPath, "utf8"));
    await download("#save");
    await page.locator("#kept").click();
    await context.setOffline(true);
    await page.goto(pathToFileURL(htmlCopy).href);
    assert.equal(await page.locator("#offline-mode").isVisible(), true);
    assert.equal(await page.locator("#example").isVisible(), true);
    assert.equal(await page.getByRole("combobox", {name: "Color theme"}).inputValue(), "system");
    await page.locator("#theme").selectOption("dark");
    requests.length = 0;
    await importFile(fromPlan);
    await notice("Record opened");
    assert.match(await page.locator("#forecast-title").textContent(), /April 27/);
    assert.match(await page.locator("#forecast-summary").textContent(), /Apr 26, 2026.*Apr 28, 2026/);
    assert.match(await page.locator("#duration").textContent(), /5 days/);
    await page.locator("#explain").click();
    assert.equal(await page.locator("#method li").count(), 6);
    await page.keyboard.press("Escape");

    await page.getByRole("button", {name: "Add last day", exact: true}).click();
    assert.equal(await page.locator("#end").evaluate(input => input === document.activeElement), true);
    await clickAndSettle(page.locator("#apply"));
    await notice("Entry unchanged");
    assert.match(await page.locator("#day-status").textContent(), /Saved in this browser/i);
    await page.locator("#finish").click();
    await page.locator("#end").fill("2026-04-02");
    await clickAndSettle(page.locator("#apply"));
    await notice("Entry updated");
    assert.equal((await readDevice(page)).periods.at(-1).end, "2026-04-02");
    await page.locator("#add").click();
    await page.locator("#start").fill("2026-04-01");
    await clickAndSettle(page.locator("#apply"));
    assert.match(await page.locator("#entry-error").textContent(), /overlap/);
    await page.locator("#start").fill("2026-03-29");
    await clickAndSettle(page.locator("#apply"));
    assert.match(await page.locator("#entry-error").textContent(), /already/);
    await page.locator("#start").fill("2026-04-27");
    await page.locator("#end").fill("2026-04-27");
    await clickAndSettle(page.locator("#apply"));
    assert.equal(await page.locator("#history-list li").count(), 5);

    for (const invalid of ["{broken", {version: 2, periods: []}, {version: 1, periods: [{start: "2026-02-30"}]}, {version: 1, periods: [{start: "2999-01-01"}]}]) {
      await importFile(invalid);
      await notice("File could not be opened");
      assert.equal(await page.locator("#history-list li").count(), 5);
    }
    await importFile(fromPlan);
    await page.locator("#cancel-confirm").click();
    assert.equal(await page.locator("#history-list li").count(), 5);
    await page.locator("#history-list button").first().click();
    await page.locator("#remove").click();
    await page.locator("#cancel-confirm").click();
    assert.equal(await page.locator("#editor").isVisible(), true);
    await page.locator("#remove").click();
    await page.locator("#accept-confirm").click();
    await notice("Entry deleted");
    assert.equal(await page.locator("#history-list li").count(), 4);

    const savedFile = await download("#save");
    assert.equal(path.basename(savedFile), "record-001.json");
    const saved = JSON.parse(await fs.readFile(savedFile, "utf8"));
    assert.equal(saved.periods.at(-1).end, "2026-04-02");
    assert.equal(path.basename(await download("#save")), "record-001.json");
    assert.equal(await page.locator("#kept").isVisible(), false, "Automatic saving needs no download confirmation.");
    const forecast = await page.locator("#forecast-title").textContent();
    await page.reload();
    assert.equal(await page.locator("#forecast-title").textContent(), forecast);
    assert.equal(await page.locator("#history-list li").count(), 4);
    await page.locator("#history-list button").first().click();
    await page.locator("#gap-options summary").click();
    await page.locator("#gap").check();
    await clickAndSettle(page.locator("#apply"));
    assert.match(await page.locator("#forecast-title").textContent(), /3 more starts/);
    assert.equal(path.basename(await download("#save")), "record-002.json");
    await page.locator("#clear").click();
    await page.locator("#accept-confirm").click();
    await notice("Saved data cleared");
    assert.equal(await page.locator("#history-list li").count(), 0);
    assert.deepEqual(requests, []);
    assert.deepEqual(await context.cookies(), []);

    const checks = await page.evaluate(() => {
      const leap = dayNumber("2024-03-01") - dayNumber("2024-02-28");
      const dst = dayNumber("2026-03-09") - dayNumber("2026-03-07");
      const lengths = [28, 29, 30, 28, 35, 29, 28, 30, 31];
      let day = dayNumber("2025-01-01");
      const history = [{start: textDate(day)}];
      const errors = [], inside = [];
      for (const length of lengths) {
        const f = estimate(history);
        day += length;
        const actual = textDate(day);
        if (f.window) {
          errors.push(Math.abs(dayNumber(f.window.center) - day));
          inside.push(f.window.first <= actual && actual <= f.window.last);
        }
        history.push({start: actual});
      }
      return {leap, dst, cap: estimate(history).intervals.length, rounding: middle([28, 29]), single: bleedingDays({start: "2024-02-29", end: "2024-02-29"}), errors, inside, local: localStorage.length, session: sessionStorage.length};
    });
    assert.deepEqual([checks.leap, checks.dst, checks.cap, checks.rounding, checks.single, checks.local, checks.session], [2, 2, 6, 29, 1, 0, 0]);
    assert.deepEqual(checks.errors, [1, 6, 0, 1, 1, 1]);
    assert.deepEqual(checks.inside, [true, false, true, true, true, true]);
    await checkCorrections(page, importFile, notice);
    await checkDailyTracking(page, importFile, download, notice);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({width, height: 850});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "Horizontal overflow at " + width);
    }
    await page.locator("#example").click();
    const screenshot = process.env.DAYFOLD_SCREENSHOT;
    if (screenshot) await page.screenshot({path: screenshot, fullPage: true});
    await page.setViewportSize({width: 390, height: 680});
    await page.getByRole("button", {name: "Start my own record"}).click();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#history-list li").count(), 4, "Cancel leaves the example untouched.");
    await page.evaluate(() => {
      Storage.prototype.setItem = () => { throw new DOMException("Storage is full", "QuotaExceededError"); };
    });
    await page.locator("#add").click();
    await clickAndSettle(page.locator("#apply"));
    assert.equal(await page.locator("#history-list li").count(), 1);
    assert.equal(await page.locator("#forecast-label").textContent(), "Next period");
    assert.equal(await page.locator("#file-actions").evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return bounds.top >= 0 && bounds.bottom <= innerHeight;
    }), true, "The fallback backup action must be visible after a phone edit fails to save.");
    const protocol = await context.newCDPSession(page);
    await protocol.send("Page.setDownloadBehavior", {behavior: "deny"});
    const [blockedCopy] = await Promise.all([page.waitForEvent("download"), page.locator("#save").click()]);
    assert.ok(await blockedCopy.failure(), "The browser must actually block this download.");
    assert.equal(blockedCopy.suggestedFilename(), "record-001.json");
    assert.match(await page.locator("#file-status").textContent(), /Download requested/);
    const warning = page.waitForEvent("dialog");
    await page.evaluate(() => setTimeout(() => location.reload(), 0));
    const unload = await warning;
    assert.equal(unload.type(), "beforeunload");
    await unload.dismiss();
    assert.equal(await page.locator("#history-list li").count(), 1);
    assert.deepEqual(errors, []);
    await require("./forecast.cjs")(browser, servedUrl || appUrl);
    console.log("Passed in " + browser.browserType().name() + " " + browser.version() + ". Check-in, close and reopen, backups, storage recovery, forecasts, offline use and privacy checked.");
    console.log("Synthetic replay · absolute errors " + checks.errors.join(", ") + " days · 5 of 6 starts inside the displayed span.");
  } finally {
    await browser.close();
    for (const file of await fs.readdir(dir)) await fs.unlink(path.join(dir, file));
    await fs.rmdir(dir);
  }
}

async function clickAndSettle(control) {
  await control.click();
  await control.page().waitForFunction(() => pendingEdits.size === 0);
}

function readDevice(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), deviceKey);
}

async function closeWithoutPrompt(page) {
  let prompted = false;
  page.once("dialog", async dialog => { prompted = true; await dialog.accept(); });
  await Promise.all([page.waitForEvent("close"), page.close({runBeforeUnload: true})]);
  assert.equal(prompted, false, "An automatically saved check-in must allow immediate close.");
}

async function checkDeviceRecord(browser, url) {
  const context = await browser.newContext({timezoneId: "America/New_York"});
  context.setDefaultTimeout(6500);
  const requests = [];
  context.on("request", request => {
    if (/^(https?|file):/.test(request.url())) requests.push([request.method(), request.url(), request.resourceType(), request.postData()]);
  });
  async function openPage(date = fixtureTime) {
    const page = await context.newPage();
    await page.clock.setFixedTime(date);
    await page.goto(url);
    return page;
  }
  let page = await openPage();
  await page.locator("#example").click();
  await closeWithoutPrompt(page);
  page = await openPage();
  assert.equal(await page.locator("#example").isVisible(), true, "An example is temporary.");
  await page.locator("#yes-today").click();
  await closeWithoutPrompt(page);
  page = await openPage();
  assert.equal(await page.locator("#yes-today").getAttribute("aria-pressed"), "true");
  await page.locator("#no-today").click();
  await closeWithoutPrompt(page);
  page = await openPage();
  assert.equal(await page.locator("#no-today").getAttribute("aria-pressed"), "true");
  assert.deepEqual((await readDevice(page)).days, {"2026-12-09": false});
  await page.evaluate(() => {
    document.getElementById("yes-today").click();
    document.getElementById("no-today").click();
  });
  await page.waitForFunction(() => pendingEdits.size === 0);
  assert.deepEqual((await readDevice(page)).days, {"2026-12-09": false}, "Keep the latest answer when a tap is corrected immediately.");
  await closeWithoutPrompt(page);
  const tomorrow = new Date("2026-12-10T17:00:00Z");
  page = await openPage(tomorrow);
  assert.equal(await page.locator("#no-today").getAttribute("aria-pressed"), "false");
  await clickAndSettle(page.locator("#yes-today"));
  assert.equal(await page.locator("#history-list li").count(), 1, "Yesterday's No and today's Yes produce a known start across visits.");
  assert.deepEqual((await readDevice(page)).days, {"2026-12-09": false, "2026-12-10": true});
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), [deviceKey]);
  assert.deepEqual(await context.cookies(), []);

  const otherProfile = await browser.newContext();
  const otherPage = await otherProfile.newPage();
  await otherPage.goto(url);
  assert.equal(await readDevice(otherPage), null, "An independent browser profile starts empty.");
  await otherProfile.close();

  const importFixture = data => page.locator("#file").setInputFiles({
    name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data))
  });
  await importFixture(fromPlan);
  await page.locator("#cancel-confirm").click();
  assert.equal(await page.locator("#yes-today").getAttribute("aria-pressed"), "true");
  await importFixture(fromPlan);
  await page.locator("#accept-confirm").click();
  await page.locator("#notice").filter({hasText: "Record opened"}).waitFor();
  await closeWithoutPrompt(page);
  page = await openPage(tomorrow);
  assert.equal(await page.locator("#history-list li").count(), 4, "An imported version 1 backup should only be needed once.");
  const secondTab = await openPage(tomorrow);
  const unsavedTab = await openPage(tomorrow);
  await unsavedTab.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Storage is full", "QuotaExceededError"); };
  });
  await clickAndSettle(unsavedTab.locator("#yes-today"));
  await secondTab.locator("#no-today").click();
  await page.locator('#no-today[aria-pressed="true"]').waitFor();
  await unsavedTab.locator("#day-status").filter({hasText: "Another tab saved"}).waitFor();
  assert.equal(await unsavedTab.locator("#yes-today").getAttribute("aria-pressed"), "true");
  const [unsavedBackup] = await Promise.all([unsavedTab.waitForEvent("download"), unsavedTab.locator("#save").click()]);
  assert.equal(JSON.parse(await fs.readFile(await unsavedBackup.path(), "utf8")).days["2026-12-10"], true);
  await unsavedTab.locator("#kept").click();
  await closeWithoutPrompt(unsavedTab);
  const current = await readDevice(page);
  await importFixture({...fromPlan, example: true});
  await page.locator("#notice").filter({hasText: /example/i}).waitFor();
  assert.deepEqual(await readDevice(page), current, "A sample file cannot overwrite personal data.");
  await page.evaluate(() => localStorage.setItem("unrelated-site-item", "untouched"));
  await page.locator("#clear").click();
  await page.locator("#cancel-confirm").click();
  assert.deepEqual(await readDevice(page), current);
  await page.locator("#clear").click();
  await page.locator("#accept-confirm").click();
  await page.locator("#notice").filter({hasText: "Saved data cleared"}).waitFor();
  await secondTab.locator("#example").waitFor();
  assert.equal(await secondTab.locator("#history-list li").count(), 0, "Clearing one tab clears other open views.");
  await closeWithoutPrompt(secondTab);
  await closeWithoutPrompt(page);
  page = await openPage(tomorrow);
  assert.equal(await readDevice(page), null);
  assert.equal(await page.locator("#history-list li").count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem("unrelated-site-item")), "untouched");
  const damaged = '{"version":1,"periods":[BROKEN';
  await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [deviceKey, damaged]);
  await page.reload();
  await page.locator("#day-status").filter({hasText: /could not be opened/i}).waitFor();
  const original = page.getByRole("button", {name: "Download original"});
  const [download] = await Promise.all([page.waitForEvent("download"), original.click()]);
  assert.equal(await fs.readFile(await download.path(), "utf8"), damaged);
  await clickAndSettle(page.locator("#yes-today"));
  assert.equal(await page.evaluate(key => localStorage.getItem(key), deviceKey), damaged, "A check-in must not overwrite a damaged record.");
  for (const request of requests) {
    assert.deepEqual(request, ["GET", url, "document", null], "Only the static document may be requested during personal tracking.");
  }
  await context.close();
}

async function checkBlockedStorage(browser, url) {
  const context = await browser.newContext({timezoneId: "America/New_York"});
  context.setDefaultTimeout(6500);
  await context.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() { throw new DOMException("Browser storage disabled", "SecurityError"); }
    });
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(fixtureTime);
  await page.goto(url);
  await clickAndSettle(page.locator("#no-today"));
  assert.equal(await page.locator("#no-today").getAttribute("aria-pressed"), "true");
  assert.doesNotMatch(await page.locator("#day-status").innerText(), /Saved in this browser/i);
  const [backup] = await Promise.all([page.waitForEvent("download"), page.locator("#save").click()]);
  assert.equal(await backup.failure(), null);
  const record = JSON.parse(await fs.readFile(await backup.path(), "utf8"));
  assert.deepEqual(record.days, {"2026-12-09": false}, "A denied storage permission must still allow a complete backup.");
  await page.locator("#kept").click();
  await closeWithoutPrompt(page);
  await context.close();
}

async function checkDailyTracking(page, importFile, download, notice) {
  const yes = page.getByRole("button", {name: "Period today", exact: true});
  const no = page.getByRole("button", {name: "No period today", exact: true});
  await page.setViewportSize({width: 390, height: 680});
  await page.locator("#example").click();
  await clickAndSettle(no);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.equal(await no.getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("#history-list li").count(), 0);
  await clickAndSettle(no);
  await clickAndSettle(page.locator("#undo-day"));
  assert.equal(await no.getAttribute("aria-pressed"), "false", "A repeated answer adds no second change.");
  await clickAndSettle(yes);
  assert.equal(await page.locator("#history-list li").count(), 0, "An isolated Yes does not imply day one.");
  const single = JSON.parse(await fs.readFile(await download("#save"), "utf8"));
  assert.deepEqual(single.days, {"2026-12-09": true});
  assert.equal(single.example, undefined);
  assert.equal(single.version, 2);
  await page.reload();
  assert.equal(await yes.getAttribute("aria-pressed"), "true");
  await clickAndSettle(no);
  await clickAndSettle(page.locator("#undo-day"));
  assert.equal(await yes.getAttribute("aria-pressed"), "true");
  await clickAndSettle(page.locator("#mark-start"));
  assert.equal(await page.locator("#history-list li").count(), 1);
  await clickAndSettle(no);
  await notice("Adjust the period dates");
  assert.equal(await yes.getAttribute("aria-pressed"), "true", "A contradictory check-in must preserve the manual entry.");
  await clickAndSettle(page.locator("#undo-day"));
  assert.equal(await page.locator("#history-list li").count(), 0);
  assert.equal(await yes.getAttribute("aria-pressed"), "true", "Undoing the boundary keeps the daily observation.");
  await clickAndSettle(no);
  assert.equal(await no.getAttribute("aria-pressed"), "true");

  const days = {"2026-04-01": false, "2026-04-02": true, "2026-04-03": true, "2026-04-04": true, "2026-04-05": false};
  await importFile({version: 2, periods: [], days});
  await page.locator("#accept-confirm").click();
  await notice("Record opened");
  assert.match(await page.locator("#history-list li").innerText(), /3 days.*From check-ins/s);
  await page.locator("#edit-day").click();
  await page.locator("#day-date").fill("2026-04-03");
  await clickAndSettle(page.locator("#remove-day"));
  assert.match(await page.locator("#history-list li").innerText(), /Last day unrecorded/);
  await clickAndSettle(page.locator("#undo-day"));
  assert.match(await page.locator("#history-list li").innerText(), /3 days/);
  await page.locator("#edit-day").click();
  await page.locator("#day-date").fill("2026-04-03");
  await clickAndSettle(page.locator("#edit-no"));
  assert.equal(await page.locator("#history-list li").count(), 2);
  await clickAndSettle(page.locator("#undo-day"));
  assert.equal(await page.locator("#history-list li").count(), 1);
  const derived = await page.evaluate(days => {
    const display = periodsForDisplay({periods: [{start: "2026-04-02"}], days});
    const mixed = periodsForDisplay({periods: [{start: "2026-03-02"}], days});
    return [display, mixed];
  }, days);
  assert.deepEqual(derived[0], [{start: "2026-04-02", end: "2026-04-04", endFromDays: true}]);
  assert.equal(derived[1].at(-1).gapBefore, true, "A missing span between inferred cycles is unknown.");
  const crossoverGaps = await page.evaluate(() => {
    const periods = [{start: "2026-04-01", end: "2026-04-03"}];
    const lastGap = days => Boolean(periodsForDisplay({periods, days}).at(-1).gapBefore);
    return [lastGap({"2026-04-04": false, "2026-04-05": true}), lastGap({"2026-04-05": false, "2026-04-06": true})];
  });
  assert.deepEqual(crossoverGaps, [false, true], "A manual period covers its recorded span, but not unlogged days after its end.");
  for (const invalid of [
    {version: 2, periods: [], days: {"2026-04-03": "yes"}},
    {version: 2, periods: [{start: "2026-04-03"}], days: {"2026-04-03": false}},
    {version: 1, periods: [], days},
    {version: 2, periods: [], days: {"2999-01-01": true}}
  ]) {
    await importFile(invalid);
    await notice("File could not be opened");
    assert.equal(await page.locator("#history-list li").count(), 1);
  }
  await page.clock.setFixedTime(new Date("2026-12-10T05:01:00Z"));
  await clickAndSettle(yes);
  const crossed = JSON.parse(await fs.readFile(await download("#save"), "utf8"));
  assert.equal(crossed.days["2026-12-10"], true);
  await page.clock.setFixedTime(new Date("2026-12-09T17:00:00Z"));
  await page.locator("#clear").click();
  await page.locator("#accept-confirm").click();
  await notice("Saved data cleared");
}
async function checkThemes(page) {
  const theme = page.getByRole("combobox", {name: "Color theme"});
  const colors = () => page.evaluate(() => ["html", ".calendar", "dialog", "#start"].map(selector => getComputedStyle(document.querySelector(selector)).backgroundColor));
  const forecast = await page.locator("#forecast-title").textContent();
  assert.equal(await theme.inputValue(), "system");
  await page.emulateMedia({colorScheme: "light"});
  const light = await colors();
  await page.emulateMedia({colorScheme: "dark"});
  const dark = await colors();
  assert.ok(dark.every((color, i) => color !== light[i]), "Device preference recolors the page, calendar, dialog and input.");
  await theme.selectOption("light");
  assert.deepEqual(await colors(), light);
  await theme.selectOption("dark");
  await page.emulateMedia({colorScheme: "light"});
  assert.deepEqual(await colors(), dark);
  await theme.selectOption("system");
  assert.deepEqual(await colors(), light);
  assert.equal(await page.locator("#forecast-title").textContent(), forecast);
}
async function checkCorrections(page, importFile, notice) {
  const periods = ["01-01", "01-29", "02-26", "05-21", "06-18", "07-16"].map(date => ({start: "2026-" + date}));
  periods[3].gapBefore = true;
  await importFile({version: 1, periods});
  await notice("Record opened");
  await page.getByRole("button", {name: "Edit period starting May 21, 2026"}).click();
  await page.locator("#remove").click();
  await page.locator("#accept-confirm").click();
  await notice("Entry deleted");
  assert.match(await page.locator("#history-list li").nth(1).innerText(), /Jun 18.*Gap before/s);
  assert.match(await page.locator("#forecast-title").innerText(), /2 more starts/);
  const moved = await page.evaluate(() => changedPeriods(
    [{start: "2026-01-01"}, {start: "2026-03-01", gapBefore: true}, {start: "2026-04-01"}],
    "2026-03-01", {start: "2026-04-28", gapBefore: true}
  ));
  assert.equal(moved.find(p => p.start === "2026-04-01").gapBefore, true);

  const overlap = structuredClone(fromPlan);
  overlap.periods.at(-1).end = "2026-04-27";
  await importFile(overlap);
  await page.locator("#accept-confirm").click();
  await notice("Record opened");
  assert.match(await page.locator("#forecast-title").innerText(), /Timing estimate paused/);
  for (let i = 0; i < 8; i++) await page.locator("#prev").click();
  assert.match(await page.locator("#month-title").innerText(), /April 2026/);
  assert.equal(await page.locator("#days .expected-day").count(), 0);
  assert.match(await page.locator("#duration").innerText(), /days/);

  const year = {version: 1, periods: Array.from({length: 12}, (_, i) => ({start: "2025-" + String(i + 1).padStart(2, "0") + "-01"}))};
  await importFile(year);
  await page.locator("#accept-confirm").click();
  const more = page.getByRole("button", {name: "Show earlier entries"});
  await more.waitFor({state: "visible"});
  await more.press("Enter");
  await page.locator("#history-list li").nth(11).waitFor();
  assert.equal(await page.locator("#history-list li").count(), 12);
  assert.equal(await page.locator("#history-list button").nth(8).evaluate(el => el === document.activeElement), true);

  // Simulate a slow device file provider, then start an edit while it is still reading.
  await page.evaluate(() => {
    const read = File.prototype.text;
    File.prototype.text = async function () {
      File.prototype.text = read;
      const text = await read.call(this);
      await new Promise(resolve => { window.finishTestRead = resolve; });
      return text;
    };
  });
  await importFile(fromPlan);
  await page.waitForFunction(() => typeof window.finishTestRead === "function");
  await page.locator("#add").click();
  await page.locator("#start").fill("2026-10-08");
  await page.evaluate(() => window.finishTestRead());
  await clickAndSettle(page.locator("#apply"));
  assert.equal(await page.locator("#history-list li").count(), 13);
  assert.match(await page.locator("#history-list li").first().innerText(), /Oct 8, 2026/);
  await page.locator("#clear").click();
  await page.locator("#accept-confirm").click();
  await notice("Saved data cleared");
}
run().catch(error => { console.error(error); process.exitCode = 1; });
