# Dayfold

Dayfold is a free period tracker. It saves your check-ins in your browser on this device and uses them to estimate your next period and usual bleeding duration. [Open Dayfold](https://dhairyamishra.github.io/period-tracker/)

## Check in today

Tap **Period today** or **No period today**. Once Dayfold confirms the save, you can close the tab. Your check-in and history will be there the next time you open the same site in the same browser profile.

If you kept a JSON file from an earlier version of Dayfold, use **Import backup** to open your latest copy once. The browser then remembers it. **Try an example** lets you explore an invented history separately.

**Undo** reverses the last check-in. Select a calendar date or **Edit a check-in** to correct an earlier answer. **Mark today as the first day** records a known start. Use **Log other dates** for a previous period or **Add last day** to finish a manual entry.

## Keep or clear a local record

Anyone who opens Dayfold in the same browser profile can see the saved history. To erase it, select **Clear saved data** and confirm. Downloaded backups can be deleted separately from the folder where you kept them.

Clearing site data also erases the browser copy. Private browsing can discard it when the private session ends. For a backup or a move to another browser or device, select **Download backup** and keep the numbered JSON file. Choose a device-only folder if you want it to stay there. Anyone with the file can read it, and cloud-backed folders may sync it. If Dayfold reports that the browser could not save your edit, download a backup before closing the tab. The publisher has no copy to recover.

## Record files and app updates

The current app opens **format 1** files with manually logged periods and **format 2** files with daily check-ins. A saved file with at least one daily answer uses format 2. Removing the final daily answer returns the next export to format 1 and preserves its manual entries. The revision number in the filename tracks successive copies of the record independently of its format.

Select **Download offline app** for a standalone tracker that works without a connection. The download contains the app code. To move your history into it, export a JSON backup from the site and import it into the offline app. Some browsers allow autosave for a local HTML file. Reopen the same file in the same browser and keep a backup before moving or renaming the HTML. Older offline apps that support only format 1 reject a format 2 record.

Use the **Color theme** menu in the header to choose **Light mode**, **Dark mode** or **Device theme**. Each fresh session follows your device. Manual choices apply to the open tab and work offline.

For a local web preview, run `python preview.py` from this directory and open [the loopback preview](http://127.0.0.1:8765/). It serves only the app page. **Download offline app** on that page gives you a clean copy of the program, even with a record open.

## How it works

Four consecutive starts give the first timing estimate. Dayfold uses the median of up to six recent cycle lengths. The displayed range is the shortest to the longest observed interval. Marking a gap restarts the timing series. For bleeding duration, both the first and last days count. The estimate uses the latest six completed periods.

Open **How this is estimated** to see the intervals used. When there is enough history, the panel also shows how far earlier estimates were from your recorded starts. It checks up to six starts using only information from before each one, and reports the median absolute error once at least three can be scored. A change in your cycle can make the next estimate less accurate.

A **No period** day followed immediately by a **Period** day identifies a start. An isolated **Period** answer only records bleeding on that date. A continuous run of **Period** answers from a known start, followed by **No period**, identifies the last bleeding day. A manually logged start and end cover the dates between them. Missing days outside known coverage remain unknown.

The app uses HTML, CSS and plain JavaScript. Check-ins, history and forecasts are processed on your device. The app has no account, analytics or upload endpoint. GitHub Pages serves the public HTML and can see a visit to the site. Browser storage belongs to the origin, so project sites on the same `dhairyamishra.github.io` host share that storage boundary. The optional local preview uses Python's standard library. Please use invented data for examples and bug reports.

## Checks and decisions

Desktop browser tests exercise daily check-ins, file downloads and reopening, including layouts at phone widths. Saving and reopening a file on a physical iPhone or Android phone still needs verification.

The optional development test uses Playwright and an installed Chrome browser. With Playwright available to Node.js, run `node tests/browser.cjs`. Set `DAYFOLD_PREVIEW` to the local preview URL to also test the clean app download, or `DAYFOLD_BROWSER=msedge` to use Edge. These tools are only needed to run the development checks.

See the [original plan](PLAN.md), [v2 review report](V2-REVIEW.md) and [build decisions, problems and verification](BUILD-NOTES.md).

## Releases

Pull requests targeting `main` run the hosted and offline browser tests with synthetic records. A push to `main` runs those tests again, publishes `index.html` through GitHub Pages, and verifies the SHA-256 digest of the public page. Each deployment's test results and public verification appear in the [Actions history](https://github.com/dhairyamishra/period-tracker/actions/workflows/pages.yml). To redeploy, run **Test and deploy Dayfold** on `main` from that page. To roll back an app change, revert its commit on `main` and let the same workflow test and deploy the revert.
