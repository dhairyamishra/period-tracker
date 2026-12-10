# Dayfold

Dayfold is a free, file-based period tracker. It estimates the next period start and usual bleeding duration from the entries a person chooses to open on their own device.

## Try the prototype

Open [Dayfold on GitHub Pages](https://dhairyamishra.github.io/period-tracker/) or select **Download offline app** there to keep a standalone copy.

Download `index.html` and open it in a desktop browser. Select **Try an example** for an invented history, or **Log a period** to start a new one. Logging requires no internet connection.

After editing, save the numbered JSON file in a device-only folder. Once you can see the named file in that folder, select **I kept this copy**. If the browser blocked the download, **Download again** retries the same revision. Next time, select **Open my file** and choose your latest copy. Use **Add last day** when the latest period has ended. Clearing the session removes the active record from the page. Each file you saved remains yours to keep or delete.

Dayfold 2.0 opens existing version 1 record files directly. To update an offline copy, download the current HTML and open your existing JSON file in it. The [v2 review report](V2-REVIEW.md) covers the issues reproduced and the fixes.

Use the **Color theme** menu in the header to choose **Light mode**, **Dark mode** or **Device theme**. Each fresh session follows your device. Manual choices apply to the open tab and work offline.

For a local web preview, run `python preview.py` from this directory and open [the loopback preview](http://127.0.0.1:8765/). It serves only the app page. **Download offline app** on that page gives you a clean copy of the program, even with a record open.

## How it works

Four consecutive starts give the first timing estimate. Dayfold uses the median of up to six recent cycle lengths. The displayed range is the shortest to the longest observed interval. Marking a gap restarts the timing series. For bleeding duration, both the first and last days count. The estimate uses the latest six completed periods.

The app uses HTML, CSS and plain JavaScript. The optional preview server uses Python's standard library. No account, tracking, browser database or upload endpoint is involved. Record files are readable text. Device backups and cloud-synced folders may copy them. A web host can see visits to the site. Please use invented data for examples and bug reports.

## Checks and decisions

The optional development test uses Playwright and an installed Chrome browser. With Playwright available to Node.js, run `node tests/browser.cjs`. Set `DAYFOLD_PREVIEW` to the local preview URL to also test the clean app download, or `DAYFOLD_BROWSER=msedge` to use Edge. These tools are only needed to run the development checks.

See the [original plan](PLAN.md) and [build decisions, problems and verification](BUILD-NOTES.md).

## Releases

Pull requests targeting `main` run the hosted and offline browser tests with synthetic records. A push to `main` runs those tests again, publishes `index.html` through GitHub Pages, and verifies the SHA-256 digest of the public page. Each deployment's test results and public verification appear in the [Actions history](https://github.com/dhairyamishra/period-tracker/actions/workflows/pages.yml). To redeploy, run **Test and deploy Dayfold** on `main` from that page. To roll back an app change, revert its commit on `main` and let the same workflow test and deploy the revert.
