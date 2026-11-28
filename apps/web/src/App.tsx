import { Bell, Check, Menu, MessageCircle, PanelsTopLeft, Lightbulb, SquareCheck, Shapes, X, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStore } from './store';
import { useDevice } from './device';
import { Btn, Card, ErrorNotice, IconBtn, Mascot, Sheet } from './ui';
import ChatScreen from './Chat';
import { ActivityScreen, BrowserScreen, CalendarScreen, FilesScreen, MailScreen, TodayScreen } from './Screens';
import { AgentStatus, AppsScreen, GoalsScreen, IdeasScreen } from './AgentScreens';
import { Details } from './Details';
import { statusLabel } from './utils';
import type { Section } from './types';

const nav: { id: Section; label: string; icon: any }[] = [
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'activity', label: 'Activity', icon: PanelsTopLeft },
  { id: 'ideas', label: 'Ideas', icon: Lightbulb },
  { id: 'goals', label: 'Goals', icon: SquareCheck },
  { id: 'apps', label: 'Apps', icon: Shapes },
];

export default function App() {
  return <AppShell />;
}

function AppShell() {
  const { section, navigate, agent, workspace, open, detail, toast, notify, threads, threadId, setThreadId, newThread, renameThread, archiveThread } = useStore();
  const device = useDevice();
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const pending = agent.notifications.filter(n => !n.read).length + workspace.actions.filter(a => a.status === 'awaiting_review').length;
  const activeTask = agent.tasks.find(t => t.status === 'waiting_approval' || t.status === 'waiting_input') || agent.tasks.find(t => t.status === 'running');
  const status = activeTask ? (activeTask.status === 'waiting_approval' ? `Ready to review · ${activeTask.title}` : activeTask.status === 'waiting_input' ? `Needs your input · ${activeTask.title}` : activeTask.title) : 'Here when you need me';
  const titles: Partial<Record<Section,{title:string;subtitle:string}>> = { activity:{title:'Activity',subtitle:'Plans, progress, decisions and results.'}, ideas:{title:'Ideas',subtitle:'Useful next steps, grounded in your world.'}, goals:{title:'Goals',subtitle:'Longer-term goals and things to keep an eye on.'}, apps:{title:'Apps',subtitle:'Connections, capabilities and what your agent remembers.'}, mail:{title:'Mail',subtitle:'The conversations behind your work.'}, calendar:{title:'Calendar',subtitle:'Time for what matters.'}, browser:{title:'Browser',subtitle:'Your connected browsing sessions.'}, files:{title:'Files',subtitle:'Documents, forms and filled copies.'} };
  const Screen = section === 'chat' ? null : section === 'mail' ? MailScreen : section === 'calendar' ? CalendarScreen : section === 'browser' ? BrowserScreen : section === 'files' ? FilesScreen : section === 'activity' ? ActivityScreen : section === 'ideas' ? IdeasScreen : section === 'goals' ? GoalsScreen : section === 'apps' ? AppsScreen : TodayScreen;
  const title = titles[section] || titles.apps;
  const archived = useMemo(() => threads.filter(t => !t.main && t.archived), [threads]);
  const activeThreads = useMemo(() => threads.filter(t => !t.main && !t.archived), [threads]);

  return <div className="app-shell"><div className="app-frame">
    <div className="topbar">
      <div className="top-left"><IconBtn icon={Menu} label="Open conversations and menu" onClick={()=>setMenuOpen(true)} /></div>
      <div className="top-center">
        <button onClick={()=>navigate('activity')} aria-label={`Open ${agent.identity.name} activity and approvals`} style={{border:0,background:'none',display:'flex',flexDirection:'column',alignItems:'center',gap:1,maxWidth:'70%'}}>
          <Mascot size={58} variant={agent.identity.avatar || 'sky'} />
          <div className="agent-name">{agent.identity.name}</div>
          <div className="agent-status">{status}</div>
        </button>
        {section === 'chat' && <button className="computer-pill" onClick={()=>open({type:'computer'})}><MonitorIcon />Computer · ready<span className="dot"/></button>}
      </div>
      <div className="top-right"><div style={{position:'relative'}}><IconBtn icon={Bell} label={`Notifications, ${pending} unread or pending`} onClick={()=>open({type:'notifications'})} />{pending>0 && <span className="badge-dot" />}</div></div>
    </div>

    <div className="content" data-device={device.kind}>
      {section !== 'chat' && <div className="page-scroll"><div className="page-title">{title?.title}</div><AgentStatus />{Screen && <Screen />}</div>}
      {section === 'chat' && <ChatScreen />}
    </div>

    <div className="nav-wrap"><div className="nav">{nav.map(item => { const active = section === item.id || (item.id === 'apps' && ['mail','calendar','browser','files'].includes(section)); const Icon = item.icon; return <button key={item.id} className={active?'active':''} aria-label={item.label} aria-pressed={active} onClick={()=>navigate(item.id)}><Icon size={23} strokeWidth={1.8} /></button>; })}</div></div>

    {toast && <div className="toast"><div className="toast-inner"><Check size={16} color="#c8e7ff"/><div style={{flex:1}}>{toast}</div><button onClick={()=>notify('')} style={{border:0,background:'none',color:'#fff'}} aria-label="Dismiss notification"><X size={16}/></button></div></div>}

    {menuOpen && <Sheet title="Helm" subtitle={workspace.mode==='sample' ? 'Your workspace' : workspace.profile.name} onClose={()=>setMenuOpen(false)}>
      <div className="stack">
        <Card style={{padding:16}}><div style={{fontWeight:600,marginBottom:8}}>Main chat</div><div className="muted" style={{marginBottom:12}}>Your ongoing conversation</div><Btn small onClick={()=>{ setThreadId('main'); navigate('chat'); setMenuOpen(false); }}>Open main chat</Btn></Card>
        <Btn primary icon={PlusIcon} onClick={()=>{ newThread(); setMenuOpen(false); }}>New side chat</Btn>
        <div style={{fontWeight:600}}>Side chats</div>
        {activeThreads.map(t => <Card key={t.id} style={{padding:14, display:'flex', flexDirection:'column', gap:10}}><button style={{border:0,background:'none',textAlign:'left',fontWeight:threadId===t.id?700:500}} onClick={()=>{ setThreadId(t.id); navigate('chat'); setMenuOpen(false); }}>{t.name || 'Untitled conversation'}</button>{renaming===t.id ? <div className="row"><input className="input" value={renameValue} onChange={e=>setRenameValue(e.target.value)} /><Btn small onClick={()=>{ renameThread(t.id, renameValue || t.name); setRenaming(null); }}>Save</Btn></div> : <div className="row"><Btn small onClick={()=>{ setRenaming(t.id); setRenameValue(t.name); }}>Rename</Btn><Btn small onClick={()=>archiveThread(t.id,true)}>Archive</Btn></div>}</Card>)}
        {!activeThreads.length && <div className="muted">Keep a separate topic here. Your main chat is always available.</div>}
        {!!archived.length && <><div style={{fontWeight:600}}>Archived</div>{archived.map(t => <Card key={t.id} style={{padding:14}}><div className="between"><div>{t.name}</div><Btn small onClick={()=>archiveThread(t.id,false)}>Restore</Btn></div></Card>)}</>}
        <div className="divider" />
        <Btn small icon={RefreshCw} onClick={()=>notify('Workspace refreshed.')}>Refresh workspace</Btn>
      </div>
    </Sheet>}

    {detail && <Details />}
  </div></div>;
}

function MonitorIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#697176" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>; }
function PlusIcon(props:any){ return <PlusSquareIcon {...props}/>; }
function PlusSquareIcon(props:any){ return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>; }
