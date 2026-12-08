# Screens

## Global shell
| Area | Desktop | Mobile/Tablet | Notes |
|---|---|---|---|
| Navigation | Left sidebar with labels+counts | Bottom nav with labels+count dots; top menu sheet | Sections: Chat, Activity, Ideas, Goals, Library, Apps, Memory, Computer |
| Identity | Sidebar brand | Topbar identity button | Mascot, agent name, status |
| Notifications | Bell in sidebar foot | Bell in topbar | Badge dot/count from unread notifications + awaiting approvals |
| Appearance | Sidebar Appearance button/popover | Topbar identity opens popover | 7 theme presets |
| Computer | Pill under brand / topbar subrow on chat | Topbar subrow on chat | Opens Computer sheet |
| Side chats | Sidebar section with collapsible list + new | Menu sheet | Main chat always available; side chats rename/archive/restore |

## 1. Chat (`section=chat`, default)
- **Purpose:** Main conversation with Helm; can send prompts, attach files, view inline cards.
- **Layout:** chat log + sticky dock. Starter suggestions for near-empty thread.
- **Elements:** user/assistant message groups, markdown assistant rendering, typing indicator, attachments chips, composer (+, textarea, send/stop), AI mode footer.
- **Inline cards:** task, browser, file, artifact, choices (clarification/comparison), review/approval.
- **States:** empty/new thread, active conversation, AI detecting/scripted/connected, thinking, busy send, attachment picker open, stop reply.
- **Responsive:** dock moves above bottom nav on non-desktop; message width 85/90% max; composer full width.

## 2. Activity (`ActivityScreen`)
- **Purpose:** Review actions, tasks, workspace timeline.
- **Filters:** All activity, Needs review count, Tasks count.
- **Primary CTA:** Delegate task.
- **Blocks:** Tasks list (status chip, result/prompt, date); Your actions (awaiting review first); Workspace timeline.
- **Empty states:** no tasks, no pending review, empty timeline.
- **Detail openings:** task detail, review sheet, delegate sheet.

## 3. Ideas (`IdeasScreen`)
- **Purpose:** Evidence-grounded suggestions.
- **Controls:** Find ideas/refresh.
- **Card:** emoji/lightbulb, title, reason, evidence list, Start this, Dismiss.
- **Empty:** "Room for a good idea".

## 4. Goals (`GoalsScreen`)
- **Purpose:** Track monitors and goals/milestones.
- **Blocks:** Tracking monitors with pause/resume/check/stop; Goals with milestone checkrows, pause/resume/complete; Create goal shortcuts.
- **Sheets:** Create a goal; Track something (URL, condition change/contains/price_below, interval).
- **Empty:** no monitors/goals helper text.

## 5. Library (`FilesScreen`, also nav id `library`; section aliases `files`)
- **Purpose:** Documents/PDFs/forms.
- **Layout:** header text + Import PDF button (placeholder action in current UI), file grid cards.
- **File card:** preview paper, PDF chip, name, pages/size, source, date.
- **Empty:** "Your documents live here".
- **Detail:** FileSheet with preview placeholder, open/download, attach to email, fill form fields/save filled copy.

## 6. Apps (`AppsScreen`; aliases `connections`)
- **Purpose:** Connected apps/capabilities and agent settings.
- **Blocks:** search apps, Connected list (Gmail, Google Calendar, Agent computer), On your computer links (Mail, Calendar, Agent computer, Files), Personality & settings.
- **Settings:** avatar picker (sky/sand/lilac capybara), name, tone warm/concise/thoughtful, show background updates toggle, save.
- **Linked screens:** Mail, Calendar, Browser/Computer, Files.

## 7. Memory (`MemoryScreen`)
- **Purpose:** Inspect/correct/forget remembered context.
- **Elements:** memory list with source/date, Edit/Forget, add memory field/button.
- **State:** simple CRUD.

## 8. Computer (`BrowserScreen` exposed as computer/browser; also ComputerSheet)
- **Purpose:** Agent browser/workspace sessions.
- **Page:** create browser session URL input, session list with status.
- **Computer sheet:** tabs Browser/Terminal/Files; browser sessions/open/take control; terminal informational placeholder; files quick access/import.
- **Browser detail sheet:** preview placeholder, refresh connection, close session.

## 9. Mail (`MailScreen`, opened from Apps/Today)
- **Purpose:** Inbox view and compose.
- **Controls:** search, Compose, tabs All/Unread/Drafts.
- **List:** avatar, sender, date, subject, snippet, unread dot.
- **Empty:** drafts empty, no messages/no matches, connect Google hint.
- **Details:** MailSheet, EmailSheet compose/reply/review.

## 10. Calendar (`CalendarScreen`)
- **Purpose:** Week strip + day agenda.
- **Controls:** month label, prev/next week, New event, 7-day picker.
- **Agenda:** time, color bar, title, location/attendees.
- **Empty:** open space + Add event CTA.
- **Detail:** EventSheet create/edit/delete review.

## 11. Today (`TodayScreen`, legacy; section `today` redirects to chat in store)
- **Purpose:** Original dashboard; still implemented in code.
- **Blocks:** hero plan CTA, stats (unread emails/on calendar/waiting for you), on-your-calendar, from inbox, suggestions, ready for review/recent activity.
- **Note:** not in main nav; useful reference for future dashboard design.

## Detail/overlay surfaces
| Detail type | Component | Used by |
|---|---|---|
| `task` | TaskDetail | Activity, chat cards, notifications |
| `notifications` | NotificationsSheet | Bell |
| `computer` | ComputerSheet | Computer pill, Apps |
| `review` | ReviewSheet | Activity/actions, chat review card |
| `mail` | MailSheet | Mail/Today/Inbox |
| `email` | EmailSheet | Compose/reply/attach |
| `event` | EventSheet | Calendar/Today |
| `file` | FileSheet | Files/mail attachment/chat card |
| `browser` | BrowserSheet | Browser/computer/chat card |
| `delegate` | DelegateSheet | Activity/Goals CTA |

## Key data/status visuals
- Task statuses: queued, running, waiting_approval, waiting_input, scheduled, paused, succeeded, failed, cancelled.
- Action statuses: awaiting_review, executing, succeeded, failed, denied, cancelled, expired, outcome_unknown.
- Connection statuses: connected, disconnected, sample, unconfigured, unavailable.
- Monitor statuses: active, paused, stopped.
