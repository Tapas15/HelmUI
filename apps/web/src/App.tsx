// @ts-nocheck
import { Bell, Book, Brain, Check, Grid2x2Plus, Laptop, LayoutDashboard, Lightbulb, Menu, MessagesSquare, Monitor, Palette, Plus, Trophy, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { useStore } from './store';
import { useDevice } from './device';
import { Btn, Card, IconBtn, Mascot, Sheet } from './ui';
import ChatScreen from './Chat';
import { ActivityScreen, CalendarScreen, ComputerScreen, FilesScreen, MailScreen } from './Screens';
import { AgentStatus, AppsScreen, GoalsScreen, IdeasScreen, MemoryScreen } from './AgentScreens';
import { Details } from './Details';
import type { Section } from './types';

const nav: { id: Section; label: string; icon: typeof MessagesSquare }[] = [
  { id: 'chat', label: 'Chat', icon: MessagesSquare },
  { id: 'activity', label: 'Activity', icon: LayoutDashboard },
  { id: 'ideas', label: 'Ideas', icon: Lightbulb },
  { id: 'goals', label: 'Goals', icon: Trophy },
  { id: 'library', label: 'Library', icon: Book },
  { id: 'apps', label: 'Apps', icon: Grid2x2Plus },
  { id: 'memory', label: 'Memory', icon: Brain },
  { id: 'computer', label: 'Computer', icon: Laptop },
];

// Titles and subtitles are the original app's wording.
const pages: Partial<Record<Section, { title: string; subtitle: string; Screen: ComponentType }>> = {
  activity: { title: 'Activity', subtitle: 'Plans, progress, decisions and results.', Screen: ActivityScreen },
  ideas: { title: 'Ideas', subtitle: 'Useful next steps, grounded in your world.', Screen: IdeasScreen },
  goals: { title: 'Goals', subtitle: 'Longer-term goals and things to keep an eye on.', Screen: GoalsScreen },
  library: { title: 'Library', subtitle: 'Documents, files and saved artifacts.', Screen: FilesScreen },
  apps: { title: 'Apps', subtitle: 'Connections, capabilities and what your agent remembers.', Screen: AppsScreen },
  memory: { title: 'Memory', subtitle: 'Identity, personality and what your agent remembers.', Screen: MemoryScreen },
  computer: { title: 'Computer', subtitle: 'Live desktop and session history.', Screen: ComputerScreen },
  mail: { title: 'Mail', subtitle: 'The conversations behind your work.', Screen: MailScreen },
  calendar: { title: 'Calendar', subtitle: 'Time for what matters.', Screen: CalendarScreen },
  files: { title: 'Files', subtitle: 'Documents, forms and filled copies.', Screen: FilesScreen },
};

export default function AppShell() {
  const { section, navigate, agent, workspace, open, detail, toast, notify, threads, threadId, setThreadId, newThread, renameThread, archiveThread, theme, setTheme, setComputerTab, computeMode, setComputeMode } = useStore();
  const device = useDevice();
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [themeAnchor, setThemeAnchor] = useState<'sidebar' | 'topbar' | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [sideChatsOpen, setSideChatsOpen] = useState(true);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const prevCounts = useRef<{ activity: number; ideas: number }>({ activity: 0, ideas: 0 });

  const openTheme = (anchor: 'sidebar' | 'topbar') => {
    setThemeAnchor(current => (themeOpen && current === anchor ? (setThemeOpen(false), null) : (setThemeOpen(true), anchor)));
  };
  const closeTheme = () => { setThemeOpen(false); setThemeAnchor(null); };

  const themes = [
    { id: 'sand', name: 'Sand', accent: '#0f7a6c', bg: '#f7f5f0' },
    { id: 'muse', name: 'Muse White', accent: '#111113', bg: '#ffffff' },
    { id: 'transparent', name: 'Transparent', accent: '#0f7a6c', bg: 'rgba(255,255,255,0.45)' },
    { id: 'midnight', name: 'Midnight', accent: '#c9a55c', bg: '#121418' },
    { id: 'ocean', name: 'Ocean', accent: '#1f6feb', bg: '#f3f7fa' },
    { id: 'rose', name: 'Rose', accent: '#b45c5c', bg: '#fbf6f5' },
    { id: 'graphite', name: 'Graphite', accent: '#3d3d46', bg: '#f4f4f5' },
  ];

  const pending = agent.notifications.filter(n => !n.read).length + workspace.actions.filter(a => a.status === 'awaiting_review').length;
  const activityCount = workspace.actions.filter(a => a.status === 'awaiting_review').length;
  const ideasCount = agent.ideas.filter(i => i.status === 'new').length;
  const counts: Partial<Record<Section, number>> = {
    activity: activityCount,
    ideas: ideasCount,
  };

  useEffect(() => {
    if (!device.isDesktop) { prevCounts.current = { activity: activityCount, ideas: ideasCount }; return; }
    const prev = prevCounts.current;
    const next = activityCount > prev.activity ? 'activity' : ideasCount > prev.ideas ? 'ideas' : null;
    prevCounts.current = { activity: activityCount, ideas: ideasCount };
    if (next) {
      navigate(next);
      requestAnimationFrame(() => contentRef.current?.scrollTo({ top: contentRef.current.scrollHeight, behavior: 'smooth' }));
    }
  }, [activityCount, ideasCount, device.isDesktop, navigate]);

  const handleNav = (id: Section) => {
    if (id === 'chat') {
      setThreadId('main');
      navigate('chat');
      if (device.isDesktop) requestAnimationFrame(() => contentRef.current?.scrollTo({ top: contentRef.current.scrollHeight, behavior: 'smooth' }));
      return;
    }
    navigate(id);
  };
  const activeTask = agent.tasks.find(t => t.status === 'waiting_approval' || t.status === 'waiting_input') || agent.tasks.find(t => t.status === 'running');
  const status = activeTask ? (activeTask.status === 'waiting_approval' ? `Ready to review - ${activeTask.title}` : activeTask.status === 'waiting_input' ? `Needs your input - ${activeTask.title}` : activeTask.title) : 'Here when you need me';
  const activeThreads = useMemo(() => threads.filter(t => !t.main && !t.archived), [threads]);
  const desktopConnected = workspace.browsers.some((b: any) => b.mode === 'desktop' && b.status !== 'closed' && b.status !== 'error');
  const browserConnected = workspace.browsers.some((b: any) => b.mode !== 'desktop' && b.status !== 'closed' && b.status !== 'error');
  const modeReady = computeMode === 'desktop' ? desktopConnected : browserConnected;
  const modeLabel = computeMode === 'desktop' ? 'Computer ready' : 'Browser ready';
  const archived = useMemo(() => threads.filter(t => !t.main && t.archived), [threads]);
  const page = pages[section];
  const isActive = (id: Section) => section === id
    || (id === 'apps' && ['mail', 'calendar', 'connections'].includes(section))
    || (id === 'library' && section === 'files');
  const openThread = (id: string) => { setThreadId(id); navigate('chat'); setMenuOpen(false); };
  const threadName = threadId === 'main' ? 'Main chat' : threads.find(t => t.id === threadId)?.name || 'Side chat';

  const bell = <IconBtn icon={Bell} label={`Notifications, ${pending} unread or pending`} onClick={() => open({ type: 'notifications' })}>{pending > 0 && <span className="badge-dot" />}</IconBtn>;

  return <div className="app-shell">
    {/* Sidebar on wide screens: the same destinations and side chats as the original menu */}
    <aside className="sidebar" aria-label="Main navigation">
      <button className="side-brand" onClick={() => navigate('activity')} aria-label={`Open ${agent.identity.name} activity and approvals`}>
        <Mascot size={46} variant={agent.identity.avatar || 'sky'} busy={!!activeTask} />
        <div className="grow"><div className="agent-name">{agent.identity.name}</div><div className="agent-status">{status}</div></div>
      </button>
      <button className="side-link" onClick={() => openTheme('sidebar')} aria-expanded={themeOpen && themeAnchor === 'sidebar'} style={{margin:'0 0 8px'}}><Palette size={19} strokeWidth={2} /><span>Appearance</span><span className="small" style={{marginLeft:'auto', textTransform:'capitalize'}}>{theme}</span></button>
      {themeOpen && themeAnchor === 'sidebar' && <div className="theme-popover side" role="dialog" aria-label="Appearance">
        <div className="theme-popover-head"><span className="strong">Appearance</span><IconBtn icon={X} label="Close appearance" onClick={closeTheme} /></div>
        <div className="theme-grid">
          {themes.map(t => <button key={t.id} className={`theme-option ${theme===t.id ? 'active' : ''}`} onClick={() => { setTheme(t.id); notify(`${t.name} theme applied.`); }}>
            <span className="theme-swatch" style={{background:`linear-gradient(135deg, ${t.bg}, ${t.accent})`}}><span className="theme-dot" style={{background:t.accent}}/></span>
            <span className="theme-name">{t.name}</span>
            {theme===t.id && <Check size={14} />}
          </button>)}
        </div>
      </div>}
      <div className="row" style={{gap:6,padding:'0 8px 10px',flexDirection:'column',alignItems:'stretch'}}>
        <button className="computer-pill" style={{width:'100%',justifyContent:'space-between',minHeight:34,padding:'6px 12px'}} onClick={() => { setComputerTab('Desktop'); navigate('computer'); open({ type:'computer' }); }}><span className="row" style={{gap:8}}><Monitor size={14} />{modeLabel}</span><span className={`dot ${modeReady ? '' : 'off'}`} /></button>
        <div className="compute-switch" role="group" aria-label="Compute mode" style={{display:'flex',gap:4,padding:3,borderRadius:999,background:'var(--surface-2)',border:'1px solid var(--line)'}}>
          <button type="button" className={`compute-switch-btn ${computeMode === 'desktop' ? 'active' : ''}`} style={{flex:1,minHeight:26,padding:'4px 8px',border:0,borderRadius:999,background: computeMode === 'desktop' ? 'var(--surface)' : 'transparent',color: computeMode === 'desktop' ? 'var(--text)' : 'var(--muted)',fontSize:11,fontWeight:600,cursor:'pointer',boxShadow: computeMode === 'desktop' ? 'var(--shadow-sm, 0 1px 2px rgba(0,0,0,.08))' : 'none'}} onClick={() => setComputeMode('desktop')}>Computer</button>
          <button type="button" className={`compute-switch-btn ${computeMode === 'browser' ? 'active' : ''}`} style={{flex:1,minHeight:26,padding:'4px 8px',border:0,borderRadius:999,background: computeMode === 'browser' ? 'var(--surface)' : 'transparent',color: computeMode === 'browser' ? 'var(--text)' : 'var(--muted)',fontSize:11,fontWeight:600,cursor:'pointer',boxShadow: computeMode === 'browser' ? 'var(--shadow-sm, 0 1px 2px rgba(0,0,0,.08))' : 'none'}} onClick={() => setComputeMode('browser')}>Browser</button>
        </div>
      </div>
      <nav className="side-nav">{nav.map(item => {
        if (device.isDesktop && item.id === 'computer') {
          return <div key="sidechats" style={{ position: 'relative' }}>
            <button className={`side-link ${sideChatsOpen ? 'active' : ''}`} aria-expanded={sideChatsOpen} onClick={() => setSideChatsOpen(o => !o)}>
              <MessagesSquare size={19} strokeWidth={2} /><span>Side chats</span>{activeThreads.length > 0 && <span className="count">{activeThreads.length}</span>}
            </button>
            {sideChatsOpen && <div className="side-threads" style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, maxHeight: 320, overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 14, boxShadow: 'var(--shadow-md, 0 8px 24px rgba(0,0,0,.12))', padding: 8, zIndex: 30, flex: 'none', minHeight: 0 }}>
              <div className="row" style={{ justifyContent: 'space-between', padding: '2px 4px 8px' }}><span className="small strong">Side chats</span><button aria-label="New side chat" title="New side chat" onClick={() => { void newThread(); }} style={{background:'none',border:0,padding:2,color:'inherit',cursor:'pointer'}}><Plus size={16} /></button></div>
              {activeThreads.map(t => <div key={t.id} className={`side-link side-thread ${section === 'chat' && threadId === t.id ? 'active' : ''}`} style={{display:'flex',alignItems:'center',gap:8,padding:'8px 8px'}}>
                <MessagesSquare size={15} />
                {renaming === t.id
                  ? <input className="input" value={renameValue} onChange={e => setRenameValue(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'){ renameThread(t.id, renameValue || t.name); setRenaming(null); } if(e.key==='Escape') setRenaming(null); }} style={{flex:1,minWidth:0,padding:'4px 8px',height:30}} autoFocus />
                  : <button onClick={() => openThread(t.id)} style={{flex:1,minWidth:0,background:'none',border:0,padding:0,color:'inherit',textAlign:'left',cursor:'pointer'}}><span className="truncate" style={{display:'block'}}>{t.name || 'Untitled'}</span></button>}
                {renaming === t.id
                  ? <button aria-label="Save rename" title="Save" onClick={() => { renameThread(t.id, renameValue || t.name); setRenaming(null); }} style={{background:'none',border:0,padding:2,color:'inherit',cursor:'pointer'}}><Check size={14} /></button>
                  : <><button aria-label="Rename side chat" title="Rename" onClick={() => { setRenaming(t.id); setRenameValue(t.name); }} style={{background:'none',border:0,padding:2,color:'var(--muted)',cursor:'pointer',fontSize:11}}>Rename</button><button aria-label="Delete side chat" title="Delete" onClick={() => archiveThread(t.id, true)} style={{background:'none',border:0,padding:2,color:'var(--muted)',cursor:'pointer',fontSize:14,lineHeight:1}}>−</button></>}
              </div>)}
              {!activeThreads.length && <div className="small" style={{ padding: '8px 12px' }}>Keep a separate topic here.</div>}
            </div>}
          </div>;
        }
        return <button key={item.id} className={`side-link ${isActive(item.id) ? 'active' : ''}`} aria-current={isActive(item.id) ? 'page' : undefined} onClick={() => handleNav(item.id)}>
          <item.icon size={19} strokeWidth={2} /><span>{item.label}</span>{!!counts[item.id] && <span className="count">{counts[item.id]}</span>}
        </button>;
      })}</nav>
      {!device.isDesktop && <div style={{ position: 'relative' }}>
        {sideChatsOpen && <div className="side-threads" style={{ position: 'absolute', bottom: 'calc(100% + 6px)', left: 0, right: 0, maxHeight: 280, overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 14, boxShadow: 'var(--shadow-md, 0 8px 24px rgba(0,0,0,.12))', padding: 6, zIndex: 30, flex: 'none', minHeight: 0 }}>
          {activeThreads.map(t => <button key={t.id} className={`side-link side-thread ${section === 'chat' && threadId === t.id ? 'active' : ''}`} onClick={() => openThread(t.id)}><MessagesSquare size={15} /><span className="truncate">{t.name || 'Untitled'}</span></button>)}
          {!activeThreads.length && <div className="small" style={{ padding: '8px 12px' }}>Keep a separate topic here.</div>}
        </div>}
        <div className="side-section">
          <button className="side-section-toggle" aria-expanded={sideChatsOpen} onClick={() => setSideChatsOpen(o => !o)} style={{background:'none',border:0,padding:0,color:'inherit',font:'inherit',fontWeight:700,cursor:'pointer'}}>Side chats</button>
          <span className="row" style={{gap:4}}>
            <button aria-label={sideChatsOpen ? 'Hide side chats' : 'Show side chats'} title={sideChatsOpen ? 'Hide side chats' : 'Show side chats'} onClick={() => setSideChatsOpen(o => !o)} style={{background:'none',border:0,padding:2,color:'inherit',cursor:'pointer',fontSize:12}}>{sideChatsOpen ? '-' : '-'}</button>
            <button aria-label="New side chat" title="New side chat" onClick={() => { setSideChatsOpen(true); void newThread(); }}><Plus size={16} /></button>
          </span>
        </div>
      </div>}
      <div className="side-foot"><div className="grow small">{workspace.profile.name}</div><Btn small onClick={() => { window.location.href = '/v1/auth/google/start?next=' + encodeURIComponent(window.location.pathname + window.location.search); }}>Sign in with Google</Btn>{bell}</div>
    </aside>

    <main className="main">
      <div className="main-inner">
        <header className="topbar">
          {!device.isDesktop && <IconBtn icon={Menu} label="Open conversations and menu" onClick={() => setMenuOpen(true)} />}
          <button className="topbar-identity" onClick={() => openTheme('topbar')} aria-label={`Open appearance settings. Current theme: ${theme}`} aria-expanded={themeOpen && themeAnchor === 'topbar'}>
            <Mascot size={40} variant={agent.identity.avatar || 'sky'} busy={!!activeTask} />
            <div className="text"><div className="agent-name">{agent.identity.name}</div><div className="agent-status">{status}</div></div>
          </button>
          <div className="topbar-title">{section === 'chat' ? threadName : page?.title}</div>
          <div className="topbar-actions">
            <Btn small onClick={() => { window.location.href = '/v1/auth/google/start?next=' + encodeURIComponent(window.location.pathname + window.location.search); }}>Sign in with Google</Btn>
            {!device.isDesktop && bell}
          </div>
          {themeOpen && themeAnchor === 'topbar' && <div className="theme-popover" role="dialog" aria-label="Appearance">
            <div className="theme-popover-head"><div className="row" style={{gap:8}}><Palette size={16}/><span className="strong">Appearance</span></div><IconBtn icon={X} label="Close appearance" onClick={closeTheme} /></div>
            <div className="small muted" style={{marginBottom:12}}>Choose a premium color setting.</div>
            <div className="theme-grid">
              {themes.map(t => <button key={t.id} className={`theme-option ${theme===t.id ? 'active' : ''}`} onClick={() => { setTheme(t.id); notify(`${t.name} theme applied.`); }}>
                <span className="theme-swatch" style={{background:`linear-gradient(135deg, ${t.bg}, ${t.accent})`}}><span className="theme-dot" style={{background:t.accent}}/></span>
                <span className="theme-name">{t.name}</span>
                {theme===t.id && <Check size={14} />}
              </button>)}
            </div>
          </div>}
        </header>

        <div className="content" data-device={device.kind} ref={contentRef}>
          {section === 'chat' && <ChatScreen />}
          {page && <div className="page-scroll" key={section}>
            <div className="page-head"><h1 className="page-title">{page.title}</h1><p className="page-subtitle">{page.subtitle}</p></div>
            <AgentStatus />
            <page.Screen />
          </div>}
        </div>
      </div>

      <div className="nav-wrap"><nav className="nav" aria-label="Main navigation">{nav.map(item => <button key={item.id} className={isActive(item.id) ? 'active' : ''} aria-label={item.label} aria-current={isActive(item.id) ? 'page' : undefined} onClick={() => handleNav(item.id)}>
        <item.icon size={22} strokeWidth={2} /><span>{item.label}</span>{!!counts[item.id] && <span className="count-dot" />}
      </button>)}</nav></div>
    </main>

    {toast && <div className="toast" role="status"><div className="toast-inner"><Check size={16} /><div className="grow">{toast}</div><button onClick={() => notify('')} aria-label="Dismiss notification"><X size={16} /></button></div></div>}

    {menuOpen && <Sheet title={agent.identity.name} subtitle={workspace.mode === 'sample' ? 'Your workspace' : workspace.profile.name} onClose={() => setMenuOpen(false)}>
      <div className="stack">
        <Card className="tint"><div className="strong" style={{ marginBottom: 4 }}>Main chat</div><div className="muted" style={{ marginBottom: 12 }}>Your ongoing conversation</div><Btn small primary onClick={() => openThread('main')}>Open main chat</Btn></Card>
        <Btn soft icon={Plus} onClick={() => { void newThread(); setMenuOpen(false); }}>New side chat</Btn>
        <div className="h3">Side chats</div>
        {activeThreads.map(t => <Card key={t.id} style={{ padding: 14 }}><div className="stack tight">
          <button style={{ border: 0, background: 'none', textAlign: 'left', fontWeight: threadId === t.id ? 700 : 500, padding: 0 }} onClick={() => openThread(t.id)}>{t.name || 'Untitled conversation'}</button>
          {renaming === t.id
            ? <div className="row"><input className="input" value={renameValue} onChange={e => setRenameValue(e.target.value)} /><Btn small primary onClick={() => { renameThread(t.id, renameValue || t.name); setRenaming(null); }}>Save</Btn></div>
            : <div className="row"><Btn small onClick={() => { setRenaming(t.id); setRenameValue(t.name); }}>Rename</Btn><Btn small onClick={() => archiveThread(t.id, true)}>Archive</Btn></div>}
        </div></Card>)}
        {!activeThreads.length && <div className="muted">Keep a separate topic here. Your main chat is always available.</div>}
        {!!archived.length && <><div className="h3">Archived</div>{archived.map(t => <Card key={t.id} style={{ padding: 14 }}><div className="between"><div>{t.name}</div><Btn small onClick={() => archiveThread(t.id, false)}>Restore</Btn></div></Card>)}</>}
        <div className="divider" />
        <Btn small onClick={() => notify('Workspace refreshed.')}>Refresh workspace</Btn>
      </div>
    </Sheet>}

    {detail && <Details />}
  </div>;
}


