# Dayfold

Dayfold is a free, file-based period tracker. It estimates the next period start and usual bleeding duration from the entries a person chooses to open on their own device.

## Check in today

Open Dayfold on the web, or select **Download offline app** and open the downloaded HTML in a browser that supports local files. Select **Try an example** to explore an invented history. [Open Dayfold](https://dhairyamishra.github.io/period-tracker/)

1. **Returning?** Select **Open my file** and choose your latest numbered JSON copy before answering. Each fresh session starts empty. On your first visit, you can check in immediately.
2. Select **Period today** or **No period today**. If you know today is the first day, use **Mark today as the first day** when offered. **Undo** reverses the last check-in. To correct an earlier answer, select its calendar date or **Edit a check-in**.
3. Select **Save first copy** or **Save updated copy**. Keep it in a device-only folder, check that it arrived, then select **I kept this copy**. **Download again** retries the same revision. Open the copy you kept on your next visit.

You can also choose **Log other dates** to enter known period dates. **Add last day** helps finish the most recent eligible manual entry. Clearing the session removes the open record from the page. Copies already saved remain on your device.

## Record files and app updates

The current app opens **format 1** files with manually logged periods and **format 2** files with daily check-ins. A saved file with at least one daily answer uses format 2. Removing the final daily answer returns the next export to format 1 and preserves its manual entries. The revision number in the filename tracks successive copies of the record independently of its format.

Older offline apps that support only format 1 reject a format 2 record. Download the current offline HTML and open the same JSON file there. The [v2 review report](V2-REVIEW.md) explains the release decisions.

Use the **Color theme** menu in the header to choose **Light mode**, **Dark mode** or **Device theme**. Each fresh session follows your device. Manual choices apply to the open tab and work offline.

For a local web preview, run `python preview.py` from this directory and open [the loopback preview](http://127.0.0.1:8765/). It serves only the app page. **Download offline app** on that page gives you a clean copy of the program, even with a record open.

## How it works

Four consecutive starts give the first timing estimate. Dayfold uses the median of up to six recent cycle lengths. The displayed range is the shortest to the longest observed interval. Marking a gap restarts the timing series. For bleeding duration, both the first and last days count. The estimate uses the latest six completed periods.

A **No period** day followed immediately by a **Period** day identifies a start. An isolated **Period** answer only records bleeding on that date. A continuous run of **Period** answers from a known start, followed by **No period**, identifies the last bleeding day. A manually logged start and end cover the dates between them. Missing days outside known coverage remain unknown.

The app uses HTML, CSS and plain JavaScript. The optional preview server uses Python's standard library. No account, tracking, browser database or upload endpoint is involved. Record files are readable text. Device backups and cloud-synced folders may copy them. A web host can see visits to the site. Please use invented data for examples and bug reports.

## Checks and decisions

Desktop browser tests exercise daily check-ins, file downloads and reopening, including layouts at phone widths. Saving and reopening a file on a physical iPhone or Android phone still needs verification.

The optional development test uses Playwright and an installed Chrome browser. With Playwright available to Node.js, run `node tests/browser.cjs`. Set `DAYFOLD_PREVIEW` to the local preview URL to also test the clean app download, or `DAYFOLD_BROWSER=msedge` to use Edge. These tools are only needed to run the development checks.

See the [original plan](PLAN.md) and [build decisions, problems and verification](BUILD-NOTES.md).

## Releases

Pull requests targeting `main` run the hosted and offline browser tests with synthetic records. A push to `main` runs those tests again, publishes `index.html` through GitHub Pages, and verifies the SHA-256 digest of the public page. Each deployment's test results and public verification appear in the [Actions history](https://github.com/dhairyamishra/period-tracker/actions/workflows/pages.yml). To redeploy, run **Test and deploy Dayfold** on `main` from that page. To roll back an app change, revert its commit on `main` and let the same workflow test and deploy the revert.
