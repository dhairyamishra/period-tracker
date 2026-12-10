# Dayfold v2 review

Three independent reviewers inspected v1 at `8130225` using the official [Ponytail review](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail-review/SKILL.md). They traced forecast and file logic, tested the first-time and returning-user experience, and checked privacy and release behavior. Reproductions used invented records in isolated desktop Chrome sessions. The expected workload is one person editing one local record.

| Priority | V1 finding and consequence | V2 decision |
| --- | --- | --- |
| High | Chrome denied a JSON download. Reload then discarded the edited record without a warning because a download request counted as a successful save. | Keep edits protected until the person checks the named file and selects **I kept this copy**. Offer a retry of the same revision. A browser or OS can still terminate a tab without warning. |
| High | At 390 × 680, focus moved to Save after an edit, but the button started 951 pixels down the page and the screen did not scroll. | Group the save button, status and suggested filename above the calendar. Bring the group into view after an edit. |
| Medium | Logging a personal date from the demo appended it to four invented entries. The export then labeled all five as examples. | Give the demo a primary **Start my own record** action. Explicitly label editing an example. A personal file starts empty. |
| Medium | Deleting the entry that marked a known gap turned a 112-day break in tracking into a cycle measurement. | Carry the gap to the next surviving entry when removing its marker or moving it across an adjacent entry. |
| Medium | A March 26 entry ending April 30 yielded an April 23 timing estimate during the recorded bleeding. | Withhold the timing estimate if its historical range overlaps the last recorded period. Keep the history and bleeding-duration information visible. |
| Medium | A delayed file read completed after an editor had opened. The imported record replaced the session and blanked the user's draft. | Opening an editor invalidates the pending import. A superseded read cannot replace the record or the draft. |
| Medium | After **Show earlier entries** revealed the last page, keyboard focus moved to the page body. The next Tab skipped the newly shown entries. | Focus the first newly revealed entry's edit action. |
| Low | Applying an unchanged entry marked a clean file as edited and prompted for another download. | Compare the dates and gap flag before changing the record. |

The returning user's most frequent unfinished task is adding a last bleeding day. V2 gives the latest entry with an unrecorded end a direct **Add last day** action that opens the existing editor on the relevant field. The user chooses the date.

The forecast's median, six-interval cap and inclusive duration arithmetic matched the plan. The release pipeline deployed only the tested HTML and verified its digest over HTTPS. V2 keeps the same version 1 JSON format, so existing files open directly.

## Verification after the fixes

All three reviewers rechecked the v2 implementation in isolated Chrome sessions and reported no remaining release blocker. At 390 × 680, Save moved from 951 pixels down the page to 207 pixels, with its status visible at 177 pixels. A genuinely canceled download triggered the browser's reload warning and the entry survived when the tester chose to stay. Canceling the transition from the demo kept the four example entries. Completing it produced a personal record with one entry.

Regression tests cover those interactions, both complete and incomplete record edits, keyboard history navigation, delayed imports, gap handling and timing conflicts. A final wording check found that an unchanged edit could announce “No changes to save” while other edits still needed saving. The message now reads “Entry unchanged.”

The first pull-request run on Linux pressed Enter before the asynchronous import had revealed **Show earlier entries**. The keyboard regression now waits for the button to become visible before pressing Enter, then checks the twelve rows and the focused edit action.

At the user's request, the release also includes light and dark appearances. A native keyboard-accessible menu lets people follow the device or override it for the current tab. The tests switch the device preference and both overrides, check calendar and editor colors, and verify the forecast and export fields stay intact.

Physical iPhone and Android file handling, actual screen-reader use, and accuracy for real people remain unverified. The phone layout results here are browser viewport tests.
