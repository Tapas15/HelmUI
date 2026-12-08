# Figma Component Checklist

Build components with semantic variables from `design/tokens.json`. No hardcoded theme colors.

## Foundations
- [ ] Color variables/modes: sand, muse, transparent, midnight, ocean, rose, graphite.
- [ ] Radius variables: xs/sm/md/lg/xl/pill.
- [ ] Shadow styles/effects: sm/md/lg per theme.
- [ ] Typography styles: page title, sheet title, h3, body, muted, small, label, button, chip, nav label.
- [ ] Spacing primitives: 4/8/12/16/20/24/32.
- [ ] Icon set: Lucide icons used in app.

## Primitives
| Component | Variants | States |
|---|---|---|
| Button | primary/soft/ghost/default, small/default, danger, icon+label | default, hover, active, focus, disabled, loading |
| IconButton | default | default, hover, focus, disabled, with badge dot |
| Card | default/tint/muted-bg/interactive | default, hover (interactive), selected if needed |
| Chip | neutral/accent/success/custom tint | default |
| Field | input/textarea/select/search | default, focus, filled, error, disabled |
| CheckRow | checked/unchecked | default, hover, focus, disabled |
| LinkRow | with icon/detail | default, hover, focus |
| Avatar | color variants | default |
| Mascot | sky/sand/lilac, idle/busy, sizes | default, busy |
| EmptyState | with/without CTA | default |
| ErrorNotice | inline alert | default |
| Toast | status | visible, dismissed |
| Sheet | default/wide, desktop modal/mobile drawer | open, closed |
| SectionHeading | with/without action | default |
| Tabs/Pills | active/inactive | default, hover, focus |

## Navigation/Shell
| Component | Variants | States |
|---|---|---|
| Sidebar nav item | default/active, with count | default, hover, active, focus |
| Bottom nav item | default/active, with count dot | default, active, focus |
| Topbar | chat/page/mobile/desktop | default |
| Sidebar | expanded, side chats collapsed/expanded | default |
| Theme option | default/active | default, hover, active |
| Computer pill | ready/offline | default, hover |

## Chat
| Component | Variants | States |
|---|---|---|
| Message bubble | user/assistant | default |
| Typing indicator | assistant | animating |
| Composer | default/focused/with attachments | default, focus, disabled, busy |
| Starter suggestion | pill | default, hover |
| Inline task card | status variants | default |
| Inline browser card | status | default |
| Inline file card | PDF/file | default |
| Inline artifact card | kind | default |
| Choice card | clarification/comparison, selected/unselected | default, disabled selected |
| Review card | awaiting/succeeded/failed/denied | default, busy |

## Domain screens/cards
| Component | Notes |
|---|---|
| Activity task row | status icon tint, chip, chevron |
| Activity action row | awaiting/succeeded/failed styling |
| Timeline row | icon, title, detail, date, status |
| Idea card | evidence list, start/dismiss |
| Goal card | milestones, status actions |
| Monitor card | condition/url/interval/checks/actions |
| Memory row | edit/forget |
| Mail row | avatar, unread dot, snippet |
| Agenda row | time, bar, title, location, chevron |
| File grid card | preview, metadata |
| Browser session row/card | status, url, take control/close |
| Notification card | read/unread |

## States to cover globally
- [ ] Loading / skeleton / pending.
- [ ] Empty.
- [ ] Inline error / toast error.
- [ ] Busy action labels.
- [ ] Disabled.
- [ ] Focus-visible.
- [ ] Selected/active nav/filter.
- [ ] Read/unread.
- [ ] Awaiting approval / success / failed / cancelled.
- [ ] Reduced motion equivalent (no essential info in animation only).
