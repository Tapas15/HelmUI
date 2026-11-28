import { useState } from 'react';
import { ArrowRight, ArrowUp, CalendarDays, Eye, Lightbulb, Mail, Radar, ShieldCheck, Sparkles, SquareCheck } from 'lucide-react';
import { useStore } from './store';
import { Btn, Card, Chip, Mascot, SectionHeading } from './ui';
import { fmtTime, relativeDate } from './utils';
import type { CalendarEvent } from './types';

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();
function greeting() { const h = new Date().getHours(); return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }

export function useTodayData() {
  const { workspace: w, agent } = useStore();
  const pending = w.actions.filter(a => a.status === 'awaiting_review');
  const unread = w.mail.filter(m => m.unread);
  const events = w.events.filter(e => isToday(e.start)).sort((a, b) => a.start.localeCompare(b.start));
  const upcoming = w.events.filter(e => new Date(e.end).getTime() > Date.now()).sort((a, b) => a.start.localeCompare(b.start));
  const goals = agent.goals.filter(g => g.status === 'active');
  const ideas = agent.ideas.filter(i => i.status === 'new');
  const activeTask = agent.tasks.find(t => t.status === 'waiting_approval' || t.status === 'waiting_input') || agent.tasks.find(t => t.status === 'running');
  return { pending, unread, events, upcoming, goals, ideas, activeTask };
}

function TimelineItem({ event }: { event: CalendarEvent }) {
  const { open } = useStore();
  const past = new Date(event.end).getTime() < Date.now();
  return <button className={`tl-item ${past ? 'past' : ''}`} onClick={() => open({ type: 'event', event })}>
    <div className="tl-time">{event.allDay ? 'All day' : fmtTime(event.start)}</div>
    <div className="tl-bar" />
    <div className="grow"><div className="strong truncate">{event.title}</div><div className="small truncate">{event.location || 'No location'}{!isToday(event.start) ? ` · ${new Date(event.start).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}` : ''}</div></div>
  </button>;
}

function Approvals({ compact }: { compact?: boolean }) {
  const { open, decideAction, notify } = useStore();
  const { pending } = useTodayData();
  if (!pending.length) return <div className="muted">Nothing waiting on you. Helm will ask before it sends or changes anything.</div>;
  return <div>{pending.slice(0, compact ? 2 : 4).map(a => <div key={a.id} className="approval">
    <div className="link-icon" style={{ background: 'var(--surface)', width: 36, height: 36 }}><ShieldCheck size={17} /></div>
    <div className="grow"><div className="strong truncate" style={{ fontSize: 14 }}>{a.title}</div><div className="small">Prepared {relativeDate(a.createdAt)}</div></div>
    <Btn small ghost icon={Eye} onClick={() => open({ type: 'review', action: a })}>{compact ? '' : 'Review'}</Btn>
    {!compact && <Btn small primary onClick={() => { decideAction(a.id, 'approve'); notify(`Approved: ${a.title}`); }}>Approve</Btn>}
  </div>)}</div>;
}

export function TodayScreen() {
  const { workspace: w, agent, navigate, open, ask, acceptIdea } = useStore();
  const { pending, unread, events, upcoming, goals, ideas, activeTask } = useTodayData();
  const [q, setQ] = useState('');
  const name = w.profile.name.split(' ')[0];
  const schedule = events.length ? events : upcoming.slice(0, 3);
  const summary = [
    pending.length ? `${pending.length} ${pending.length === 1 ? 'thing needs' : 'things need'} your approval` : null,
    events.length ? `${events.length} ${events.length === 1 ? 'event' : 'events'} today` : 'a clear calendar',
    unread.length ? `${unread.length} unread ${unread.length === 1 ? 'email' : 'emails'}` : null,
  ].filter(Boolean).join(', ');
  const submit = () => { if (q.trim()) { ask(q.trim()); setQ(''); } };
  const stats = [
    { label: 'Needs review', value: pending.length, icon: ShieldCheck, tint: 'var(--violet-soft)', go: () => navigate('activity') },
    { label: 'Unread mail', value: unread.length, icon: Mail, tint: 'var(--accent-soft)', go: () => navigate('mail') },
    { label: 'Events today', value: events.length, icon: CalendarDays, tint: 'var(--success-soft)', go: () => navigate('calendar') },
    { label: 'Active goals', value: goals.length, icon: SquareCheck, tint: 'var(--warm-soft)', go: () => navigate('goals') },
  ];

  return <div className="stack">
    <section className="today-hero">
      <div className="hero-copy">
        <div className="row" style={{ gap: 7 }}><Sparkles size={14} color="var(--accent)" /><span className="label" style={{ color: 'var(--accent)' }}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>
        <h1>{greeting()}, {name}.</h1>
        <p className="muted" style={{ fontSize: 15 }}>You have {summary}.</p>
        <div className="hero-ask">
          <input aria-label="Ask Helm" placeholder="Ask Helm anything…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} />
          <button className={`send-btn ${q.trim() ? 'ready' : ''}`} style={{ width: 38, height: 38 }} aria-label="Ask" onClick={submit}><ArrowUp size={20} /></button>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          {['Plan my day', 'Catch me up on email', 'Prepare the aquarium trip'].map(p => <button key={p} className="suggestion" onClick={() => ask(p)}>{p}</button>)}
        </div>
      </div>
      <div className="hero-mascot"><Mascot size={112} variant={agent.identity.avatar || 'sky'} busy={!!activeTask} /></div>
    </section>

    <div className="stat-row">{stats.map(s => <button key={s.label} className="stat" onClick={s.go}>
      <div className="stat-icon" style={{ background: s.tint }}><s.icon size={16} /></div>
      <div className="value">{s.value}</div><div className="small">{s.label}</div>
    </button>)}</div>

    <div className="today-grid">
      <Card>
        <SectionHeading title="Needs you" action="Activity" onClick={() => navigate('activity')} />
        {activeTask && <div className="agent-banner" style={{ marginBottom: 10 }}><span className="pulse" /><div className="grow"><div className="strong truncate" style={{ fontSize: 14 }}>{activeTask.title}</div><div className="small truncate">{activeTask.question || 'Helm is working on this'}</div></div><Btn small ghost onClick={() => open({ type: 'task', taskId: activeTask.id })}>Open</Btn></div>}
        <Approvals />
      </Card>
      <Card>
        <SectionHeading title={events.length ? "Today's schedule" : 'Coming up'} action="Calendar" onClick={() => navigate('calendar')} />
        {schedule.length ? <div className="timeline">{schedule.map(e => <TimelineItem key={e.id} event={e} />)}</div> : <div className="muted">Nothing scheduled. Enjoy the room to breathe.</div>}
      </Card>
      <Card>
        <SectionHeading title="From your inbox" action="Mail" onClick={() => navigate('mail')} />
        {w.mail.slice(0, 3).map(m => <button key={m.id} className="tl-item" onClick={() => open({ type: 'mail', mail: m })}>
          <div className="avatar" style={{ background: m.unread ? 'var(--accent-soft)' : 'var(--surface-2)' }}>{m.sender.split(' ').map(p => p[0]).slice(0, 2).join('')}</div>
          <div className="grow"><div className="between"><span className="truncate" style={{ fontWeight: m.unread ? 650 : 500, fontSize: 14 }}>{m.sender}</span><span className="small">{relativeDate(m.date)}</span></div><div className="small truncate">{m.subject}</div></div>
        </button>)}
      </Card>
      <Card>
        <SectionHeading title="Ideas for you" action="All ideas" onClick={() => navigate('ideas')} />
        {ideas.length ? ideas.slice(0, 2).map(i => <div key={i.id} className="tl-item" style={{ cursor: 'default' }}>
          <div className="link-icon" style={{ background: 'var(--warm-soft)', width: 36, height: 36 }}><Lightbulb size={17} /></div>
          <div className="grow"><div className="strong" style={{ fontSize: 14 }}>{i.title}</div><div className="small">{i.reason}</div></div>
          <Btn small soft icon={ArrowRight} onClick={() => acceptIdea(i.id)}>Start</Btn>
        </div>) : <div className="muted">No new ideas right now.</div>}
      </Card>
    </div>
  </div>;
}

/** Compact "at a glance" column shown beside the chat on wide screens. */
export function ContextPanel() {
  const { agent, navigate, ask, open } = useStore();
  const { upcoming, activeTask } = useTodayData();
  return <aside className="context-panel" aria-label="At a glance">
    {activeTask && <Card className="tint" style={{ padding: 16 }}>
      <div className="row" style={{ marginBottom: 6 }}><span className="pulse" /><span className="label" style={{ color: 'var(--accent)' }}>In progress</span></div>
      <div className="strong">{activeTask.title}</div>
      {activeTask.question && <div className="small" style={{ marginTop: 2 }}>{activeTask.question}</div>}
      <div style={{ marginTop: 10 }}><Btn small onClick={() => open({ type: 'task', taskId: activeTask.id })}>View task</Btn></div>
    </Card>}
    <Card style={{ padding: 16 }}><SectionHeading title="Needs you" /><Approvals compact /></Card>
    <Card style={{ padding: 16 }}>
      <SectionHeading title="Up next" action="Calendar" onClick={() => navigate('calendar')} />
      {upcoming.length ? <div className="timeline">{upcoming.slice(0, 3).map(e => <TimelineItem key={e.id} event={e} />)}</div> : <div className="muted">Nothing coming up.</div>}
    </Card>
    {agent.monitors.some(m => m.status === 'active') && <Card style={{ padding: 16 }}>
      <SectionHeading title="Watching" action="Goals" onClick={() => navigate('goals')} />
      {agent.monitors.filter(m => m.status === 'active').slice(0, 2).map(m => <div key={m.id} className="row" style={{ padding: '6px 0' }}><Radar size={16} color="var(--success)" /><div className="grow"><div className="truncate" style={{ fontSize: 14 }}>{m.title}</div><div className="small">Every {m.intervalMinutes} min · {m.checks} checks</div></div><Chip tone="success">Live</Chip></div>)}
    </Card>}
    <Card className="muted-bg" style={{ padding: 16 }}>
      <div className="h3" style={{ marginBottom: 8 }}>Quick asks</div>
      <div className="stack tight">{['What needs my attention today?', 'Summarize my unread email', 'Draft a reply to Maya'].map(p => <button key={p} className="suggestion" style={{ textAlign: 'left' }} onClick={() => ask(p)}>{p}</button>)}</div>
    </Card>
  </aside>;
}
