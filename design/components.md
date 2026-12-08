# Components

## Primitives (`apps/web/src/ui.tsx`)

| Component | Purpose | Key props / behavior |
|---|---|---|
| `Btn` | Primary action control | `primary`, `soft`, `ghost`, `small`, `danger`, `disabled`, optional icon/title; 44px min height, pill radius |
| `IconBtn` | Icon-only button | 44x44, aria-label/title required, optional children for badge dot |
| `Card` | Surface container | border, shadow-sm, radius-lg, 20px padding; `interactive` adds hover lift; `tint`/`muted-bg` variants in CSS |
| `Chip` | Small status/tag | surface-2 default; `tone="accent|success"` or custom `tint` |
| `Field` | Labeled input/textarea | label tied to generated id; uses `.input` styling |
| `Empty` | Empty state | icon in accent-soft square, title, detail, optional CTA children |
| `ErrorNotice` | Inline error alert | danger-soft background, role alert |
| `Sheet` | Modal/dialog/sheet | backdrop click + Escape closes, `role="dialog" aria-modal`, wide variant, scroll body |
| `SectionHeading` | Section title + action link | optional action button with ArrowUpRight |
| `LinkRow` | Clickable row with icon | icon tile, title/detail, chevron |
| `CheckRow` | Checkbox row | custom checkbox visual, hidden native input, checked state styling |
| `Mascot` | Capybara identity | `size`, `variant=sky|sand|lilac`, `busy` bob animation; uses `public/capybara.png` |

## Shell components (`App.tsx`)
- **Sidebar brand**: mascot, agent name, status; opens Activity.
- **Theme picker**: sidebar button + popover; topbar identity opens popover on mobile. Options: Sand, Muse White, Transparent, Midnight, Ocean, Rose, Graphite.
- **Side nav**: section buttons with icon, label, count badge.
- **Side chats**: collapsible panel above section header; open/new/archive/restore/rename in mobile menu sheet.
- **Topbar**: menu (mobile), identity, page/thread title, bell notifications, computer pill subrow.
- **Bottom nav**: labelled icon nav for non-desktop.
- **Toast**: fixed status with dismiss.
- **Menu sheet**: main chat, new side chat, side chat list, archive/restore, refresh workspace.

## Chat components (`Chat.tsx`)
- **Message groups**: user right-aligned accent bubble; assistant left-aligned surface card/bubble.
- **Assistant markdown**: markdown-it rendered, `.md` styles.
- **Inline cards**: task, browser, file, artifact, choices, review.
- **Choices card**: clarification buttons or comparison option cards with sources.
- **Review card**: approval summary, Approve/Review/Decline actions.
- **Typing indicator**: 3-dot blink.
- **Composer**: attachment picker, textarea auto-grow, send/stop button, AI mode line.
- **Starter suggestions**: shown for near-empty thread.

## Detail/Sheet components (`Details.tsx`)
- `ReviewSheet`: action details, decision error, approve/deny, audit trail.
- `MailSheet`: full mail message, attachment open, reply CTA.
- `EmailSheet`: compose/reply form, CC/BCC, attachment checkboxes, Review email / Save draft.
- `EventSheet`: create/edit event, review create/update/delete.
- `FileSheet`: preview placeholder, download/attach, PDF form fill/save filled copy.
- `BrowserSheet`: session preview placeholder, refresh/close.
- `ComputerSheet`: Browser/Terminal/Files tabs.
- `DelegateSheet`: title/prompt/kind, create task.

## Agent/Activity components
- `AgentStatus`: active task banner with pulse and View.
- `TaskCard`, `TaskDetail`: status, prompt/result/error/question, send input, cancel, plan, events, artifacts, evidence.
- `NotificationsSheet`: read/unread cards, open task.
- `IdeasScreen`: idea cards with evidence, Start/Dismiss, refresh.
- `GoalsScreen`: monitors/goals/milestones, create goal/monitor sheets.
- `MemoryScreen`: memory CRUD.
- `AppsScreen`: connected app rows, on-computer links, agent settings.

## Visual patterns
- Icon tile: 42x42, radius 13, accent-soft background.
- Avatar: 38x38 rounded 12, initials, rotating soft palette.
- List rows: padded, top border separators.
- Section cards: white/surface with line border and sm shadow.
- Tint cards: accent-soft, no border/shadow.
- Empty states: centered icon/title/detail/optional CTA.
- Status chips: accent/success/danger/violet-soft/neutral tints.

## Iconography
- Library: `lucide-react`.
- Common icons: MessagesSquare, LayoutDashboard, Lightbulb, Trophy, Book, Grid2x2Plus, Brain, Laptop, Bell, Plus, Menu, X, Check, ChevronRight, ArrowUpRight, ShieldCheck, Mail, CalendarDays, Globe2, FileText, Monitor, Search, Clock3 etc.
- Mascot asset: `/capybara.png`.
