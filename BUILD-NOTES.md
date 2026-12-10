# Version 1 build notes

## Decisions made during implementation

- The app is a single HTML file. The hosted preview and the offline download use the same source. This lets someone keep using the tracker after the website is gone.
- A fresh session starts empty. **Try an example** opens invented dates relative to today, labels them as an example, and keeps them separate from any file the person opens.
- The record has an optional revision number separate from its format version. A record from the original plan, without a revision number, opens as revision zero. A newer download gets a neutral numbered filename.
- Downloaded examples carry an explicit example marker and an `example-` filename. Reopening one still shows the example label. Saving a real history uses `record-` filenames.
- The calendar distinguishes logged bleeding from the estimated start window using both shape and color. The forecast explanation lists the dates used, so someone can check the arithmetic.

## Problems encountered

- Browser downloads offer no reliable confirmation that the user kept the file. The app reports that a download was requested, keeps the record available, and asks before clearing or replacing edited history.
- In the first offline browser check, Chrome treated a link to the already-open local HTML file as navigation instead of downloading another copy. The local version now identifies itself as the offline app. Only the web version offers the app download.
- The local workspace started with only the plan. Ponytail is unavailable as an installed command in this chat. The design and implementation review use the official [planning](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md) and [review](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail-review/SKILL.md) instructions directly.
- Indenting a large imported JSON file could make its next export too large to reopen. Validation now checks the size of the normalized record before accepting an import or edit. Large records can export as compact JSON.
- The first loopback server ran inside the network sandbox and the desktop could not reach it. Running the same loopback-only preview outside that sandbox returned HTTP 200.

## Verification on December 9, 2026

| Check | Result |
| --- | --- |
| Offline Chrome and Edge | Used an offline browser context to add, edit, delete, download, reload an empty session, and reopen a saved file. History, forecast and revision survived the round trip. |
| Web to offline | Edge downloaded the HTML while a synthetic record was open. The download matched the original source byte for byte, opened offline and started empty. |
| Browser privacy | In the Edge preview, the only initial HTTP request was the app. Loading, editing and exporting an example made zero additional HTTP requests. The tested origin had zero cookies, local storage entries, session storage entries or IndexedDB databases. |
| Validation and data loss | Checked duplicate starts, overlaps, impossible dates, future logged dates, malformed JSON, unknown versions, canceled replacement, canceled deletion and a browser-blocked download. The current record survived. |
| Forecast arithmetic | The plan fixture returned April 27, a span of April 26–28, and five days of bleeding. Leap day, daylight-saving transitions, rounded medians, one-day periods, a six-interval limit and a marked gap passed. |
| Synthetic replay | For six successive invented starts, absolute errors were 1, 6, 0, 1, 1 and 1 days. Five of six landed inside the historical span. These numbers exercise the method and say nothing about accuracy for real people. |
| Layout and input | Checked 320, 390, 768 and 1280 CSS pixels for horizontal overflow. Opened the entry dialog with the keyboard, verified focus on its labeled first date, and dismissed it with Escape. |

Physical iPhone Safari and Android Chrome save-and-reopen tests, an actual screen-reader session and first-time-user observation remain open. Public mobile support and real-world predictive accuracy are unverified.

## GitHub Pages delivery

- Enabled GitHub Actions as the Pages source with HTTPS enforced. Only the self-contained HTML file goes in the release artifact. The planner, preview server, screenshots and test files remain in the source repository.
- Pull requests exercise the hosted-to-offline download and record round trip with invented dates. The test clock stays fixed so the fixture results do not depend on the runner's date. A successful run on `main` can deploy using GitHub's short-lived deployment credentials.
- A deployment checks the public HTML against the tested file's SHA-256 digest. The check retries briefly while GitHub's cache updates and fails the run if it continues serving different content.

## Version 2

The [v2 review report](V2-REVIEW.md) records the three independent reviews and the changes selected for release. The pull-request test and [first production deployment](https://github.com/dhairyamishra/period-tracker/actions/runs/48353428272) passed before v2 work began. The public page supplied a byte-identical offline app during a separate browser test.

The simplest reliable save flow across the tested browsers was to keep the unload warning active for edited records and let the person acknowledge finding the file. Retrying a download suggests the same filename. The app never inspects the Downloads folder. The first v2 changes moved the save action alongside its status and retained format 1 for manual period records.

### Daily check-ins and themes

- A person can record bleeding or its absence with one tap. An unanswered date stays unknown. A repeated tap on the same answer leaves the record unchanged. The user can undo an answer, edit an earlier check-in or enter a known period manually. A fresh session still needs the user's latest file to continue that history.
- Format 2 adds a `days` object keyed by calendar date. A boolean records the answer. Exports with no daily answers use format 1, including after the last check-in is removed. Older offline apps reject the new format. The existing file can be opened with the current HTML.
- The forecast derives periods from supported transitions and keeps manual dates authoritative. For a cycle interval involving an inferred start, days inside an explicitly recorded period count as covered. This avoids treating a known bleeding span as a gap simply because the person did not tap each day. An unrecorded date outside covered spans can still break the timing series.
- The theme follows the device on each fresh visit. Light and dark overrides apply to the open tab. The choice stays out of exported records and browser storage.
- Desktop Chromium checks with synthetic data cover both file formats, repeat answers, undo, corrections, a local midnight transition and an answer that conflicts with a manual period. Physical iPhone and Android file picking, downloads and reopening are still unverified. On a phone the OS can close a tab before an unload warning appears.

## Version 2.1 · On-device saving

- The owner found that downloading a numbered file after every check-in and opening it on the next visit made a daily tap too much work. The app now writes personal changes to `localStorage` as the user acts. Opening the site again in the same browser profile restores the record. The downloaded HTML uses the same mechanism when the browser supports storage for local files. An existing v1 or v2 JSON file can be imported once. Example sessions stay temporary.
- JSON exports still give the user a readable backup and a way to move between browsers or devices. A site-data reset, deletion of the browser profile or closure of a private session can remove the browser’s only copy. A failed browser save needs a visible way to keep the edit before closing.
- The record stays available to anyone using the same browser profile. A confirmed clear removes Dayfold’s saved record. Downloaded backups are under the user’s control. The clean offline HTML contains only the program.
- Closing the tab immediately exposed a race between a tap and the browser’s write lock. The tab now finishes a pending edit on close and checks its saved snapshot before replacing it. If a full browser store leaves an unsaved edit in one tab and another tab saves, the first tab can still download its edit. An unreadable stored record can be downloaded intact before clearing it.

### Local forecast checks

The timing estimate uses the rounded median of three to six recent start-to-start intervals after the last gap. Its range comes from the shortest and longest of those intervals. The calendar omits dates already answered and past dates. Continuous bleeding from a known start can pause a conflicting estimate before a last day is recorded. The forecast does not advance by an assumed number of missed cycles.

The method panel replays the start-date calculation on up to six recent known starts, using only intervals preceding each target. After three scored starts it displays the median absolute error in days. The actual dates and scores stay in the browser.

We checked the calculation on invented histories with known future starts. A steady 28-day cycle gave five errors of zero days. A single 42-day cycle among 28-day cycles gave a 14-day miss on that cycle and zero on the following four. A persistent shift from 28 to 34 days gave errors of 6, 6, 6, 3 and 0 days. These fixtures show how the estimator reacts to changes. They do not measure clinical accuracy.

The hosted and offline regression suite passed in desktop Chrome 158 and Edge 158 using temporary profiles and synthetic records. It covered immediate close and reopen, quick corrections, imported older records, a storage failure during a conflicting edit, intact export of an unreadable record, and the absence of requests carrying personal check-ins. Physical phone testing remains open.
