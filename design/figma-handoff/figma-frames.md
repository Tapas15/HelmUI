# Figma Frame Specs

Use semantic tokens from `design/tokens.json`. Sizes below are implementation-derived targets; verify visually against running app for pixel polish.

## Frame setup
| Frame | Width | Height | Layout |
|---|---:|---:|---|
| Desktop | 1440 | 1024 | Sidebar 248 + main content; content max 860 centered, padding 20 |
| Tablet | 834 | 1194 | Topbar + content + bottom nav; content padding 20; no sidebar |
| Mobile | 390 | 844 | Topbar + content + bottom nav; content padding 12 at small widths; safe areas |

Breakpoints from code: mobile `<768`, tablet `768-1199`, desktop `>=1200`. Additional CSS adjustments at `<=900` (sheets bottom, hero art hidden, 2-col->1-col) and `<=520` (tighter spacing).

## Global shell
### Desktop
- **Sidebar**: 248w, sticky/full height, surface bg, right border `--line`.
- Brand row: mascot 46, name 16/700, status 12.5 muted.
- Nav item: min 44h, 10/12 padding, radius sm, icon 19, label 15/600, active accent-soft/accent-strong.
- Bottom nav hidden.

### Tablet/Mobile
- **Topbar**: min 64h, top safe-area padding, blur bg. Menu icon, identity (mascot 40), bell, computer pill subrow on chat.
- **Bottom nav**: sticky above safe bottom, nav container max 440, radius xl, item min 54h, icon 22, label 11/700, active accent-soft.

### Sheets/overlays
- Desktop: centered modal, width 760 (wide 1040), max-height 92vh, radius xl.
- <=900/mobile: bottom drawer, full width, top radius xl, no bottom radius, max-height 94vh.
- Toast: above bottom nav mobile; bottom 28 left of sidebar desktop.

## Screen specs

### Chat
- **Desktop/Tablet/Mobile**: message log + sticky composer dock. Max content 860.
- User bubble: max 85%/620, accent bg, on-accent text, radius 20 BR 6.
- Assistant bubble: max 95%/660, surface bg, line border, radius 20 BL 6.
- Composer: surface, 1.5px line-strong border, radius 26, focus accent ring. Textarea min 44/max 160. Send 44x44 pill.
- Starters shown when few messages/no draft.
- Inline cards: task/browser/file/artifact/choices/review.

### Activity
- Header: page title/subtitle. Filter pills: All/Needs review/Tasks + Delegate CTA.
- Cards: Tasks list, Your actions (review filter), Workspace timeline.
- Row: icon tile 42, title/result/date, status chip, chevron.

### Ideas
- Top row: "Inspired by..." + Find ideas.
- Idea card: emoji, title 16/600, reason muted, evidence list, Start/Dismiss buttons.
- Empty state centered.

### Goals
- Sections: Tracking, Goals, Create a goal. Divider between.
- Monitor/Goal cards: title, status chip, details, action buttons.
- Create Goal/Track sheets.

### Library / Files
- Header action: Import PDF (primary).
- Grid: `repeat(auto-fit, minmax(240px,1fr))`, gap 16.
- File card: preview 165h, paper mock, name/pages/size/source/date.

### Apps
- Search field. Connected rows card. On your computer link rows. Personality & settings expandable.

### Memory
- Card with memory rows, source/date, Edit/Forget, add field/button.

### Computer / Browser
- URL input + Open session. Session list cards. Computer sheet tabs Browser/Terminal/Files.

### Mail
- Search + Compose. Tabs All/Unread/Drafts. Mail rows: avatar, sender, date, subject, snippet, unread dot.

### Calendar
- Month + week nav + New event. Week strip day buttons. Agenda rows: time, color bar, title, location/attendees, chevron.

### Detail sheets
- Review: action summary card, approve/deny, audit trail.
- Email: To/CC/BCC/Subject/Body, attachments, Review email/Save draft.
- Event: title/date/start/end/location/attendees/notes, review create/update/delete.
- File: preview placeholder, download/attach, form fields/save filled copy.
- Task: status/prompt/result/error, refresh/input/cancel, plan/events/artifacts/evidence.
- Browser: preview placeholder, refresh/close.
- Delegate: title/prompt/kind/create.
- Computer: tabs, browser sessions, terminal placeholder, files.
- Notifications: read/unread cards, open task/mark read.
