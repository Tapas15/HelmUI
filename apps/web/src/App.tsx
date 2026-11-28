import { Bell, Check, Home, Lightbulb, Menu, MessageCircle, Monitor, Moon, PanelsTopLeft, Plus, Search, Shapes, SquareCheck, Sun, SunMoon, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { useStore } from './store';
import { useDevice } from './device';
import { useTheme } from './theme';
import { Btn, Card, IconBtn, Mascot, Sheet } from './ui';
import ChatScreen from './Chat';
import { ActivityScreen, BrowserScreen, CalendarScreen, FilesScreen, MailScreen } from './Screens';
import { AgentStatus, AppsScreen, GoalsScreen, IdeasScreen } from './AgentScreens';
import { TodayScreen } from './Today';
import { Details } from './Details';
import { CommandPalette } from './CommandPalette';
import type { Section } from './types';

const nav: { id: Section; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'activity', label: 'Activity', icon: PanelsTopLeft },
  { id: 'ideas', label: 'Ideas', icon: Lightbulb },
  { id: 'goals', label: 'Goals', icon: SquareCheck },
  { id: 'apps', label: 'Apps', icon: Shapes },
];

const pages: Partial<Record<Section, { title: string; subtitle: string; Screen: ComponentType }>> = {
  activity: { title: 'Activity', subtitle: 'Plans, progress, decisions and results.', Screen: ActivityScreen },
  ideas: { title: 'Ideas', subtitle: 'Useful next steps, grounded in your world.', Screen: IdeasScreen },
  goals: { title: 'Goals', subtitle: 'Longer-term goals and things to keep an eye on.', Screen: GoalsScreen },
  apps: { title: 'Apps', subtitle: 'Connections, capabilities and what your agent remembers.', Screen: AppsScreen },
  mail: { title: 'Mail', subtitle: 'The conversations behind your work.', Screen: MailScreen },
  calendar: { title: 'Calendar', subtitle: 'Time for what matters.', Screen: CalendarScreen },
  browser: { title: 'Agent computer', subtitle: 'Your connected browsing sessions.', Screen: BrowserScreen },
  files: { title: 'Files', subtitle: 'Documents, forms and filled copies.', Screen: FilesScreen },
};

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export default function AppShell() {
  const { section, navigate, agent, workspace, open, detail, toast, notify, threads, threadId, setThreadId, newThread, renameThread, archiveThread } = useStore();
  const device = useDevice();
  const { theme, cycle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const pendingReviews = workspace.actions.filter(a => a.status === 'awaiting_review').length;
  const unreadNotes = agent.notifications.filter(n => !n.read).length;
  const newIdeas = agent.ideas.filter(i => i.status === 'new').length;
  const counts: Partial<Record<Section, number>> = { activity: pendingReviews, ideas: newIdeas };
  const activeTask = agent.tasks.find(t => t.status === 'waiting_approval' || t.status === 'waiting_input') || agent.tasks.find(t => t.status === 'running');
  const status = activeTask ? (activeTask.status === 'waiting_approval' ? `Ready to review · ${activeTask.title}` : activeTask.status === 'waiting_input' ? `Needs your input · ${activeTask.title}` : activeTask.title) : 'Here when you need me';
  const activeThreads = useMemo(() => threads.filter(t => !t.main && !t.archived), [threads]);
  const archived = useMemo(() => threads.filter(t => !t.main && t.archived), [threads]);
  const page = pages[section];
  const isActive = (id: Section) => section === id || (id === 'apps' && ['mail', 'calendar', 'browser', 'files'].includes(section));
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : SunMoon;

  // Global shortcuts: ⌘K / Ctrl+K opens the palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(o => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openThread = (id: string) => { setThreadId(id); navigate('chat'); setMenuOpen(false); };

  return <div className="app-shell">
    {/* ---------- Sidebar (desktop) ---------- */}
    <aside className="sidebar" aria-label="Main navigation">
      <button className="side-brand" onClick={() => navigate('activity')} aria-label={`${agent.identity.name} activity`}>
        <Mascot size={44} variant={agent.identity.avatar || 'sky'} busy={!!activeTask} />
        <div className="grow"><div className="agent-name">{agent.identity.name}</div><div className="agent-status">{status}</div></div>
      </button>
      <button className="side-search" onClick={() => setPaletteOpen(true)}><Search size={15} />Search or ask…<span className="kbd">{isMac ? '⌘K' : 'Ctrl K'}</span></button>
      <nav className="side-nav">{nav.map(item => <button key={item.id} className={`side-link ${isActive(item.id) ? 'active' : ''}`} aria-current={isActive(item.id) ? 'page' : undefined} onClick={() => { if (item.id === 'chat') setThreadId('main'); navigate(item.id); }}>
        <item.icon size={18} strokeWidth={1.9} />{item.label}{!!counts[item.id] && <span className="count">{counts[item.id]}</span>}
      </button>)}</nav>
      <div className="side-section">Side chats<button aria-label="New side chat" title="New side chat" onClick={() => newThread()}><Plus size={15} /></button></div>
      <div className="side-threads">
        {activeThreads.map(t => <button key={t.id} className={`side-link side-thread ${section === 'chat' && threadId === t.id ? 'active' : ''}`} onClick={() => openThread(t.id)}><MessageCircle size={14} /><span className="truncate">{t.name || 'Untitled'}</span></button>)}
        {!activeThreads.length && <div className="small" style={{ padding: '4px 11px' }}>Keep separate topics here.</div>}
      </div>
      <div className="side-foot">
        <IconBtn icon={ThemeIcon} label={`Theme: ${theme}`} onClick={cycle} />
        <div className="grow small">{workspace.profile.name}</div>
        <IconBtn icon={Bell} label={`Notifications, ${unreadNotes + pendingReviews} pending`} onClick={() => open({ type: 'notifications' })}>{unreadNotes + pendingReviews > 0 && <span className="badge-dot" />}</IconBtn>
      </div>
    </aside>

    {/* ---------- Main column ---------- */}
    <main className="main">
      <div className="main-inner">
        <header className="topbar">
          {!device.isDesktop && <IconBtn icon={Menu} label="Open conversations and menu" onClick={() => setMenuOpen(true)} />}
          <button className="topbar-identity" onClick={() => navigate('activity')} aria-label={`${agent.identity.name} activity and approvals`}>
            <Mascot size={38} variant={agent.identity.avatar || 'sky'} busy={!!activeTask} />
            <div className="text"><div className="agent-name">{agent.identity.name}</div><div className="agent-status">{status}</div></div>
          </button>
          <div className="topbar-title">{section === 'chat' ? (threads.find(t => t.id === threadId)?.name || 'Main chat') : section === 'today' ? '' : page?.title}</div>
          <div className="topbar-actions">
            {section === 'chat' && device.isDesktop && <button className="computer-pill" onClick={() => open({ type: 'computer' })}><Monitor size={13} />Computer · ready<span className="dot" /></button>}
            <IconBtn icon={Search} label="Search (Ctrl+K)" onClick={() => setPaletteOpen(true)} />
            {!device.isDesktop && <>
              <IconBtn icon={ThemeIcon} label={`Theme: ${theme}`} onClick={cycle} />
              <IconBtn icon={Bell} label={`Notifications, ${unreadNotes + pendingReviews} pending`} onClick={() => open({ type: 'notifications' })}>{unreadNotes + pendingReviews > 0 && <span className="badge-dot" />}</IconBtn>
            </>}
          </div>
        </header>

        <div className="content" data-device={device.kind}>
          {section === 'chat' && <ChatScreen />}
          {section === 'today' && <div className="page-scroll" key="today"><TodayScreen /></div>}
          {page && <div className="page-scroll" key={section}>
            <div className="page-head"><h1 className="page-title">{page.title}</h1><p className="page-subtitle">{page.subtitle}</p></div>
            <AgentStatus />
            <page.Screen />
          </div>}
        </div>
      </div>

      {/* ---------- Bottom nav (mobile / tablet) ---------- */}
      <div className="nav-wrap"><nav className="nav" aria-label="Main navigation">{nav.map(item => <button key={item.id} className={isActive(item.id) ? 'active' : ''} aria-label={item.label} aria-current={isActive(item.id) ? 'page' : undefined} onClick={() => navigate(item.id)}>
        <item.icon size={21} strokeWidth={1.9} /><span>{item.label}</span>{!!counts[item.id] && <span className="count-dot" />}
      </button>)}</nav></div>
    </main>

    {toast && <div className="toast" role="status"><div className="toast-inner"><Check size={16} /><div className="grow">{toast}</div><button onClick={() => notify('')} aria-label="Dismiss notification"><X size={16} /></button></div></div>}

    {menuOpen && <Sheet title={agent.identity.name} subtitle="Conversations" onClose={() => setMenuOpen(false)}>
      <div className="stack">
        <Card className="tint"><div className="strong" style={{ marginBottom: 4 }}>Main chat</div><div className="muted" style={{ marginBottom: 12 }}>Your ongoing conversation</div><Btn small primary onClick={() => openThread('main')}>Open main chat</Btn></Card>
        <Btn soft icon={Plus} onClick={() => { newThread(); setMenuOpen(false); }}>New side chat</Btn>
        <div className="h3">Side chats</div>
        {activeThreads.map(t => <Card key={t.id} style={{ padding: 14 }}><div className="stack tight">
          <button style={{ border: 0, background: 'none', textAlign: 'left', fontWeight: threadId === t.id ? 700 : 500, padding: 0 }} onClick={() => openThread(t.id)}>{t.name || 'Untitled conversation'}</button>
          {renaming === t.id
            ? <div className="row"><input className="input" value={renameValue} onChange={e => setRenameValue(e.target.value)} /><Btn small primary onClick={() => { renameThread(t.id, renameValue || t.name); setRenaming(null); }}>Save</Btn></div>
            : <div className="row"><Btn small onClick={() => { setRenaming(t.id); setRenameValue(t.name); }}>Rename</Btn><Btn small onClick={() => archiveThread(t.id, true)}>Archive</Btn></div>}
        </div></Card>)}
        {!activeThreads.length && <div className="muted">Keep a separate topic here. Your main chat is always available.</div>}
        {!!archived.length && <><div className="h3">Archived</div>{archived.map(t => <Card key={t.id} style={{ padding: 14 }}><div className="between"><div>{t.name}</div><Btn small onClick={() => archiveThread(t.id, false)}>Restore</Btn></div></Card>)}</>}
      </div>
    </Sheet>}

    {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} theme={theme} cycleTheme={cycle} />}
    {detail && <Details />}
  </div>;
}
