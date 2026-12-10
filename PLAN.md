# A period tracker that lives in a file

**Proof-of-concept plan for review · December 9, 2026**

This document records the original file-based plan. After using the prototype, the owner requested a one-tap check-in that survives closing the app. The current workflow saves directly in the browser on this device and offers JSON backups. See the [current instructions](README.md) and [decision history](BUILD-NOTES.md).

Give someone two answers when they open the tracker: roughly when their next period may start and how many days it may last. They should be able to get those answers for free, on a phone, without an account. If the website disappears tomorrow, their saved history and a downloaded copy of the tracker should still work together.

## What a month of use looks like

1. **When a period starts**, open the tracker and choose **Start a record** or **Open my file**. Select **Period started today**, with the option to enter an earlier date. Save a copy to a local folder on the device.
2. **When bleeding ends**, open that file, add the last day of bleeding and save the updated copy. The history list also lets the user correct or delete an entry.
3. **On the next visit**, open the latest copy. The first thing on screen is the next estimated start and usual duration, with a short explanation. A new user can enter previous periods or start logging today. Each estimate appears as soon as there is enough history for that particular calculation.

An example with invented dates: **“Your next period may start around April 27. Your recent cycles suggest April 26–28. Bleeding usually lasted about 5 days.”** The person can see which entries produced each number. Opening the file or editing an entry refreshes the estimate.

## Where the history lives

| Idea | What the user gets | Decision for the first version |
| --- | --- | --- |
| A small text file | Opens in a text editor, survives cleared browser storage and can move to another device. | **Use this.** A versioned JSON file preserves exact dates without asking users to follow a particular note-writing style. |
| A calendar event | A reminder in a tool the person already uses. Shared calendars, cloud sync and lock-screen previews can reveal the event. | Offer later if people want reminders while the tracker is closed. Export one optional, neutrally titled all-day `.ics` file with no attendees, invitation email or subscription. Show the sync implications before export. |
| Browser storage | Fast repeat visits on the same browser profile. Site-data cleanup can erase the only copy, and another person using the profile could open it. | Keep the active record in memory. Durable storage belongs to the file the user saves. |

The first file format needs a schema version, a list of period starts, an optional inclusive end date and an optional flag for a gap in logging. All dates are calendar dates. Here is an entire usable record with invented data.

```json
{
  "version": 1,
  "periods": [
    { "start": "2026-01-01", "end": "2026-01-05" },
    { "start": "2026-01-29", "end": "2026-02-01" },
    { "start": "2026-02-28", "end": "2026-03-04" },
    { "start": "2026-03-29" }
  ]
}
```

**Saving is the main usability risk.** Use the browser’s file chooser to open a record and a download to save an updated copy. Suggest a neutral name with a revision number, such as `record-003.json`, so the newest copy is recognizable without revealing a period date in the filename. Show edits as **Unsaved** and label the download **Save updated copy**. The browser can start a download without confirming the user kept it. Say “Open your latest copy next time” and keep edits available for retry. If an import fails or the user cancels the chooser, preserve the current session. An older copy is a snapshot and cannot know that a newer one exists. [Browser file selection](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications)

## How to estimate timing and duration

Count cycle length from the first day of one period to the first day of the next. Count bleeding duration inclusively, so a period starting and ending on the same day lasts one day. Cycle length can vary from month to month. The following rules are proposed product choices for a personal calendar estimate. [U.S. Office on Women’s Health](https://womenshealth.gov/menstrual-cycle/your-menstrual-cycle)

| What the user has logged | What the tracker shows |
| --- | --- |
| Fewer than three complete start-to-start intervals | History and progress, such as “Log one more start for a timing estimate.” Four consecutive starts give three intervals. There is no assumed 28-day cycle. |
| Three or more intervals | Use up to the last six consecutive intervals. Add the median to the latest start for the central estimate, rounding half days up. Add the shortest and longest to show the span seen in that history. If all intervals match, show “around” one date. |
| A known gap or a wide spread | Let the user mark “I missed an entry before this period” (`gapBefore: true`). Start a new timing series there. Preserve genuinely long or short cycles. A wide observed span stays visible, and an elapsed estimate stays labeled as past until the user logs a start. |
| Two or more periods with end dates | Show the median bleeding duration from up to the last six completed entries, rounded to the nearest whole day with halves rounded up. With one completed entry, report its actual length. An unknown end date contributes nothing to this estimate. |

For the sample above, the intervals are 28, 30 and 29 days. Adding 29 days to March 29 gives April 27. The completed periods lasted 5, 4 and 5 days. The next period can fall outside the displayed span. The tracker makes no fertility, contraception or diagnostic claims.

## The privacy promise we can keep

**“The tracker calculates on your device. We never receive your period dates or predictions.”** The user’s browser reads the file they select. The publisher provides the app. There is no account, backend, analytics, error reporting, external font or calendar connection. Entries and filenames stay out of URLs, network requests, logs and persistent browser storage.

**Free web access.** A public GitHub repository can serve the static app through GitHub Pages at no charge. GitHub says it logs visitor IP addresses for security. A hosted visit therefore leaves a record even though the host never receives period entries. Put that distinction where users choose how to open the tracker. [GitHub Pages hosting and data collection](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

**Offline use.** Distribute the same clean app as a downloadable HTML file with its CSS and JavaScript included. After obtaining it, a user can disconnect before opening any personal record. Keep the app download separate from the personal record export. The record is readable by anyone with access to the file. The save instructions should identify a device-only folder and explain that cloud-backed folders can sync it. Clearing the screen should drop the active record from the app. Users control deletion of saved copies and backups, and the publisher cannot recover them.

## Build order and acceptance

| Stage | Work | Evidence needed to move on |
| --- | --- | --- |
| 1. Local prototype | A single mobile-friendly HTML page, CSS and vanilla JavaScript. Use native date and file inputs. Python’s standard library can serve local previews on loopback. | With networking disabled, open the downloaded app on a supported device, log a start and end, edit, save, close, reopen the file and get the same history and forecast. |
| 2. Review with synthetic records | Check date arithmetic, file handling, accessibility and privacy using the actual interface. Apply Ponytail review to the code and the flows it touches. | Verify the worked example, leap day, daylight-saving changes, missed entries, incomplete periods and edits. Reject impossible or future actual dates, overlaps, duplicates, malformed files and unknown versions without losing existing edits. |
| 3. Verify access and publish the GitHub POC | Exercise the hosted flow on iPhone Safari, Android Chrome and a desktop browser. Check offline-file support separately and publish only verified combinations. Then release the tested static app, plan and synthetic examples on GitHub. | A first-time user can find yesterday’s saved record and update it. Keyboard and screen-reader users can label, edit and save dates. In a clean profile, the network inspector shows only static assets on initial load and zero requests while working with a record. A fresh session starts empty. |

For an accuracy check, replay artificial histories in order, hide each next start and compare the forecast with that held-out date. Record the absolute error in days and how often the date fell inside the displayed span. This verifies the method and exposes weak cases. It cannot establish real-world accuracy. Keep personal records out of GitHub issues, fixtures and test reports.

## Ponytail design review

- **The easiest way to lose a month is to close the tab after an edit.** Make the save action visible alongside the changed entry. Test cancellation, retries and reopening yesterday’s copy before spending time on calendar reminders.
- **The easiest way to mislead someone is to label a historical range as a guarantee.** Label the range with its sample size, distinguish observed dates from estimates, and use the worked example as a regression check.
- **The smallest release that answers the question is one page and one record file.** File selection, date inputs and downloads already exist in browsers. Keep notifications and calendar permissions out of the first build. If the phone save-and-reopen test fails, revise that interaction before publishing.

This design review uses the official Ponytail planning and review skills directly. The implementation review and browser checks belong to the next phase. [Ponytail planning skill](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md) · [Ponytail review skill](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail-review/SKILL.md)
