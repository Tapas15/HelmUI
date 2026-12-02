// @ts-nocheck
import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowRight, Bell, CalendarDays, CheckCheck, ChevronRight, CircleDollarSign, FileText, Globe2, Heart, Lightbulb, Mail, Monitor, Plus, RefreshCw, Settings2, ShieldCheck, Square, Target, Trash2, Users, X } from 'lucide-react';
import { useStore } from './store';
import { api, type TaskDto, type TaskEventDto } from './api';
import { Btn, Card, CheckRow, Chip, Empty, ErrorNotice, Field, LinkRow, SectionHeading, Sheet } from './ui';
import { fmtDate, fmtTime, relativeDate, statusLabel } from './utils';
import type { AgentTask, Goal, Idea, Monitor as MonitorType } from './types';

export function AgentStatus() {
  const { agent, open } = useStore();
  const task = agent.tasks.find(t => t.status === 'waiting_approval' || t.status === 'waiting_input') || agent.tasks.find(t => t.status === 'running');
  if (!task) return null;
  return <div className="agent-banner"><span className="pulse" /><div className="grow"><div className="strong truncate">{task.title}</div><div className="small truncate">{statusLabel(task.status)}{task.question ? ` Â· ${task.question}` : ''}</div></div><Btn small ghost onClick={()=>open({type:'task',taskId:task.id})}>View</Btn></div>;
}

function TaskCard({ task, compact, onOpen }: { task: AgentTask; compact?: boolean; onOpen?: () => void }) {
  const { open } = useStore();
  return <Card style={{padding:16, display:'flex', flexDirection:'column', gap:8}}><div className="between"><div style={{fontWeight:600}}>{task.title}</div><Chip tint={task.status==='succeeded'?'var(--success-soft)':task.status==='failed'?'var(--danger-soft)':'var(--accent-soft)'}>{statusLabel(task.status)}</Chip></div><div className="muted">{task.result || task.prompt}</div><Btn small icon={ArrowRight} onClick={()=>{ onOpen?.(); open({type:'task',taskId:task.id}); }}>View task</Btn></Card>;
}

function EvidenceList({ items }: { items: { id: string; kind: string; title: string; excerpt: string; url?: string }[] }) {
  return <div style={{display:'flex',flexDirection:'column',gap:10}}>{items.map(e => <div key={e.id} style={{padding:12,borderRadius:12,background:'var(--bg)'}}><div className="small">{statusLabel(e.kind)}</div><div style={{fontWeight:500}}>{e.title}</div><div className="muted">{e.excerpt}</div>{e.url && <a href={e.url} target="_blank" rel="noreferrer" style={{fontSize:12,color:'var(--accent)'}}>{e.url}</a>}</div>)}</div>;
}

export function TaskDetail({ taskId }: { taskId: string }) {
  const { agent, close } = useStore();
  const local = agent.tasks.find(t => t.id === taskId);
  const [task, setTask] = useState<AgentTask | undefined>(local);
  const [events, setEvents] = useState<TaskEventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inputText, setInputText] = useState('');
  const [busy, setBusy] = useState<'input'|'cancel'|null>(null);
  const [actionError, setActionError] = useState('');

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [tRes, eRes] = await Promise.all([
        api.get<{ task: TaskDto }>(`/v1/tasks/${taskId}`),
        api.get<{ events: TaskEventDto[] }>(`/v1/tasks/${taskId}/events`).catch(() => ({ events: [] as TaskEventDto[] })),
      ]);
      const dto = tRes.task;
      setTask({
        id: dto.id, title: dto.title, prompt: dto.prompt, kind: dto.kind as any, status: dto.status as any,
        goalId: dto.goalId, milestoneId: dto.milestoneId, plan: (dto.plan || []) as any, evidence: (dto.evidence || []) as any,
        input: dto.input || {}, state: dto.state || {}, createdAt: dto.createdAt, updatedAt: dto.updatedAt, nextRunAt: dto.nextRunAt,
        actionId: dto.actionId, result: dto.result, error: dto.error, question: dto.question, suggestions: dto.suggestions || [], artifactIds: dto.artifactIds || [],
      } as any);
      setEvents(eRes.events || []);
    } catch (e: any) { setError(e?.message || 'Failed to load task'); }
    finally { if (!silent) setLoading(false); }
  };

  useEffect(() => { void load(); }, [taskId]);

  const current = task || local;
  if (!current && loading) return <Sheet title="Loading taskâ€¦" onClose={close}><div className="muted">Loading task detailsâ€¦</div></Sheet>;
  if (!current) return <Sheet title="Task unavailable" onClose={close}><div className="muted">This task is no longer available.</div><ErrorNotice error={error} /></Sheet>;
  const artifacts = agent.artifacts.filter(a => a.taskId === current.id);
  const terminal = ['succeeded','failed','cancelled'].includes(String(current.status));
  const canInput = !terminal;
  const canCancel = !['succeeded','failed','cancelled'].includes(String(current.status));

  const submitInput = async () => {
    const value = inputText.trim(); if (!value) return;
    setBusy('input'); setActionError('');
    try {
      await api.post(`/v1/tasks/${taskId}/input`, { input: { message: value } });
      setInputText('');
      await load(true);
    } catch (e: any) { setActionError(e?.message || 'Failed to send input'); }
    finally { setBusy(null); }
  };
  const cancelTask = async () => {
    setBusy('cancel'); setActionError('');
    try { await api.post(`/v1/tasks/${taskId}/cancel`, {}); await load(true); }
    catch (e: any) { setActionError(e?.message || 'Failed to cancel task'); }
    finally { setBusy(null); }
  };

  return <Sheet title={current.title} subtitle={statusLabel(current.status)} onClose={close} wide>
    <div className="stack">
      <ErrorNotice error={error} />
      <ErrorNotice error={actionError} />
      <Card style={{display:'flex',flexDirection:'column',gap:10}}>
        <div className="between" style={{gap:10,flexWrap:'wrap'}}>
          <div className="row" style={{gap:8,flexWrap:'wrap'}}><Chip tint={terminal ? (current.status==='succeeded'?'var(--success-soft)':'var(--danger-soft)') : 'var(--accent-soft)'}>{statusLabel(current.status)}</Chip><div className="small">Updated {fmtDate(current.updatedAt || current.createdAt)} Â· {fmtTime(current.updatedAt || current.createdAt)}</div></div>
          <div className="row" style={{gap:8,flexWrap:'wrap'}}><Btn small onClick={()=>void load(true)} disabled={loading || !!busy}>Refresh</Btn>{canCancel && <Btn small danger onClick={()=>void cancelTask()} disabled={busy==='cancel'}>{busy==='cancel'?'Cancellingâ€¦':'Cancel task'}</Btn>}</div>
        </div>
        <div><div className="small">Prompt</div><div style={{marginTop:6}}>{current.prompt}</div></div>
        {current.result && <div><div className="small">Result</div><div style={{marginTop:6}}>{current.result}</div></div>}
        {current.error && <div><div className="small">Error</div><div style={{marginTop:6,color:'var(--danger)'}}>{String(current.error)}</div></div>}
        {current.question && <div><div className="small">Question</div><div style={{marginTop:6}}>{current.question}</div></div>}
      </Card>

      {(canInput || !!current.question) && <Card style={{display:'flex',flexDirection:'column',gap:10}}>
        <SectionHeading title="Send input" />
        <div className="muted">Send guidance or an answer. Input is saved to the task and recorded in events.</div>
        <Field label="Input" textarea value={inputText} onChange={(e:any)=>setInputText(e.target.value)} placeholder={current.question || 'Provide input for this taskâ€¦'} />
        <div className="row" style={{gap:8,flexWrap:'wrap'}}><Btn primary small disabled={!inputText.trim() || busy==='input' || !canInput} onClick={()=>void submitInput()}>{busy==='input'?'Sendingâ€¦':'Send input'}</Btn>{terminal && <div className="small">Task is {statusLabel(current.status)} and cannot accept input.</div>}</div>
      </Card>}

      <Card><SectionHeading title="Plan" />{(current.plan || []).map((s: any) => <div key={s.id} className="between" style={{padding:'10px 0',borderTop:'1px solid var(--line)'}}><div><div>{s.title}</div>{s.detail && <div className="small">{s.detail}</div>}</div><Chip>{statusLabel(s.status)}</Chip></div>)}{!(current.plan || []).length && <div className="muted">No plan steps recorded.</div>}</Card>
      <Card><SectionHeading title="Events" />{events.map(ev => <div key={ev.id} style={{padding:'10px 0',borderTop:'1px solid var(--line)'}}><div className="between"><div style={{fontWeight:500}}>{ev.title}</div><Chip>{statusLabel(ev.kind)}</Chip></div>{ev.detail && <div className="muted">{ev.detail}</div>}<div className="small">{fmtDate(ev.date)} Â· {fmtTime(ev.date)}</div></div>)}{!events.length && <div className="muted">{loading ? 'Loading eventsâ€¦' : 'No events recorded.'}</div>}</Card>
      {!!artifacts.length && <Card><SectionHeading title="Artifacts" />{artifacts.map(a => <div key={a.id} style={{padding:'12px 0',borderTop:'1px solid var(--line)'}}><div style={{fontWeight:600}}>{a.title}</div><div className="muted">{a.summary}</div></div>)}</Card>}
      {!!current.evidence?.length && <Card><SectionHeading title="Sources" /><EvidenceList items={current.evidence} /></Card>}
    </div>
  </Sheet>;
}

export function NotificationsSheet() {
  const { agent, close, markNotificationRead, open } = useStore();
  return <Sheet title="Notifications" subtitle="Results and decisions that need your attention." onClose={close}>
    <div className="stack">{agent.notifications.map(n => <Card key={n.id} style={{background:n.read?'var(--surface)':'var(--accent-soft)', display:'flex', flexDirection:'column', gap:8}}><div className="between"><div style={{fontWeight:600}}>{n.title}</div>{!n.read && <Chip>New</Chip>}</div><div className="muted">{n.body}</div><div className="small">{fmtDate(n.createdAt)} Â· {fmtTime(n.createdAt)}</div><Btn small onClick={()=>{ markNotificationRead(n.id); if(n.taskId) open({type:'task',taskId:n.taskId}); }}>{n.taskId ? 'View task' : n.read ? 'Read' : 'Mark read'}</Btn></Card>)}
    {!agent.notifications.length && <Empty icon={Bell} title="You're all caught up" detail="Results, meaningful changes and requests for your input will appear here." />}</div>
  </Sheet>;
}

export function IdeasScreen() {
  const { agent, refreshIdeas, acceptIdea, dismissIdea } = useStore();
  const ideas = agent.ideas.filter(i => i.status === 'new');
  return <div className="stack"><div className="between"><div className="small">Inspired by your connected apps</div><Btn small icon={RefreshCw} onClick={refreshIdeas}>Find ideas</Btn></div>
    {ideas.map(idea => <Card key={idea.id} style={{display:'flex',flexDirection:'column',gap:12}}><div style={{fontSize:27}}>ðŸ’¡</div><div style={{fontWeight:600,fontSize:16}}>{idea.title}</div><div className="muted">{idea.reason}</div><EvidenceList items={idea.evidence} /><div className="row" style={{flexWrap:'wrap'}}><Btn primary small onClick={()=>acceptIdea(idea.id)}>Start this</Btn><Btn small onClick={()=>dismissIdea(idea.id)}>Dismiss</Btn></div></Card>)}
    {!ideas.length && <Empty icon={Lightbulb} title="Room for a good idea" detail="Find ideas from the sources you have granted access to. Each suggestion includes its evidence." />}
  </div>;
}

export function GoalsScreen() {
  const { agent, open, createGoal, toggleMilestone, setGoalStatus, createMonitor, monitorAction } = useStore();
  const [goalOpen, setGoalOpen] = useState(false);
  const [monitorOpen, setMonitorOpen] = useState(false);
  const [title, setTitle] = useState(''); const [desc, setDesc] = useState(''); const [milestones, setMilestones] = useState(''); const [cat, setCat] = useState('Personal');
  const [mTitle, setMTitle] = useState(''); const [mUrl, setMUrl] = useState(''); const [mCond, setMCond] = useState<MonitorType['condition']>('change'); const [mVal, setMVal] = useState(''); const [mInterval, setMInterval] = useState('15');
  return <div className="stack">
    <div><div className="between" style={{marginBottom:8}}><div className="row" style={{gap:10}}><div style={{width:16,height:16,borderRadius:8,border:'5px solid var(--success-soft)',background:'var(--success)'}}/><div style={{fontWeight:600,color:'var(--success)'}}>Tracking</div></div><Btn small icon={Plus} onClick={()=>setMonitorOpen(true)}>Track</Btn></div>
      {agent.monitors.map(m => <Card key={m.id} style={{marginBottom:8,display:'flex',flexDirection:'column',gap:8}}><div className="between"><div style={{fontWeight:600}}>{m.title}</div><Chip>{statusLabel(m.status)}</Chip></div><div className="muted">{m.url}</div><div className="small">Every {m.intervalMinutes} min Â· {m.checks} checks Â· Next {fmtDate(m.nextCheckAt)} {fmtTime(m.nextCheckAt)}</div><div className="row" style={{flexWrap:'wrap'}}><Btn small onClick={()=>monitorAction(m.id, m.status==='active'?'pause':'resume')}>{m.status==='active'?'Pause':'Resume'}</Btn><Btn small onClick={()=>monitorAction(m.id,'check')}>Check now</Btn><Btn small danger onClick={()=>monitorAction(m.id,'stop')}>Stop</Btn></div></Card>)}
      {!agent.monitors.length && <div className="muted">Ticket prices, a reservation, a page youâ€™re watching.</div>}
    </div>
    <div className="divider" />
    <div><div className="row" style={{gap:10,marginBottom:8}}><div style={{width:16,height:16,borderRadius:8,border:'5px solid var(--accent-tint)',background:'var(--accent)'}}/><div style={{fontWeight:600,color:'var(--accent)'}}>Goals</div></div>
      {agent.goals.map(g => <Card key={g.id} style={{marginBottom:8,display:'flex',flexDirection:'column',gap:10}}><div className="between"><div style={{fontWeight:600}}>{g.title}</div><Chip tint={g.status==='completed'?'var(--success-soft)':'var(--accent-soft)'}>{statusLabel(g.status)}</Chip></div><div className="muted">{g.description}</div>{g.milestones.map(m => <CheckRow key={m.id} label={m.title} checked={m.done} onChange={()=>toggleMilestone(g.id,m.id)} />)}<div className="row" style={{flexWrap:'wrap'}}><Btn small onClick={()=>setGoalStatus(g.id, g.status==='active'?'paused':'active')}>{g.status==='active'?'Pause':'Resume'}</Btn>{g.status!=='completed' && <Btn small onClick={()=>setGoalStatus(g.id,'completed')}>Complete</Btn>}</div></Card>)}
      {!agent.goals.length && <div className="muted">Big plans start with one small step.</div>}
    </div>
    <div className="divider" />
    <div style={{fontWeight:600}}>Create a goal</div>
    {[{name:'Health',icon:Heart},{name:'Relationships',icon:Users},{name:'Finances',icon:CircleDollarSign},{name:'Something else',icon:Target}].map(item => <button key={item.name} className="row" style={{width:'100%',padding:'8px 0',border:0,background:'none',textAlign:'left'}} onClick={()=>{ setCat(item.name); setGoalOpen(true); }}><item.icon size={23} color="var(--muted)"/><span style={{flex:1,color:'var(--muted)'}}>{item.name}</span><Plus size={18} color="var(--muted)"/></button>)}

    {goalOpen && <Sheet title="Create a goal" onClose={()=>setGoalOpen(false)}><Field label="Your goal" value={title} onChange={(e:any)=>setTitle(e.target.value)} placeholder="Build a three-month emergency fund" /><Field label="What does success look like?" textarea value={desc} onChange={(e:any)=>setDesc(e.target.value)} /><Field label="Milestones (one per line)" textarea value={milestones} onChange={(e:any)=>setMilestones(e.target.value)} /><Btn primary disabled={!title.trim()} onClick={()=>{ createGoal({ title, description:desc, category:cat, milestones: milestones.split('\n').map(s=>s.trim()).filter(Boolean) }); setTitle(''); setDesc(''); setMilestones(''); setGoalOpen(false); }}>Create goal</Btn></Sheet>}
    {monitorOpen && <Sheet title="Track something" onClose={()=>setMonitorOpen(false)}><Field label="What are you watching?" value={mTitle} onChange={(e:any)=>setMTitle(e.target.value)} /><Field label="Public page URL" value={mUrl} onChange={(e:any)=>setMUrl(e.target.value)} placeholder="https://example.com" /><div className="row" style={{gap:8,flexWrap:'wrap',marginBottom:16}}>{(['change','contains','price_below'] as const).map(c => <Btn key={c} small primary={mCond===c} onClick={()=>setMCond(c)}>{c==='change'?'Page changes':c==='contains'?'Text appears':'Price drops below'}</Btn>)}</div>{mCond!=='change' && <Field label={mCond==='contains'?'Text to look for':'Target price'} value={mVal} onChange={(e:any)=>setMVal(e.target.value)} />}<Field label="Check every (minutes)" value={mInterval} onChange={(e:any)=>setMInterval(e.target.value)} /><Btn primary disabled={!mTitle.trim() || !mUrl.trim()} onClick={()=>{ createMonitor({ title:mTitle, url:mUrl, condition:mCond, value:mVal, intervalMinutes:Number(mInterval)||15 }); setMTitle(''); setMUrl(''); setMVal(''); setMInterval('15'); setMonitorOpen(false); }}>Start tracking</Btn></Sheet>}
  </div>;
}

export function MemoryScreen() {
  const { agent, addMemory, updateMemory, forgetMemory } = useStore();
  const [memory, setMemory] = useState('');
  return <div className="stack">
    <Card style={{display:'flex',flexDirection:'column',gap:12}}>
      <SectionHeading title="Memory" />
      <div className="muted">Context you can inspect, correct or forget.</div>
      {agent.memories.map(m => <div key={m.id} style={{paddingBottom:16,borderBottom:'1px solid var(--line)'}}><div>{m.text}</div><div className="small">{m.source} Â· {fmtDate(m.createdAt)}</div><div className="row" style={{marginTop:8}}><Btn small onClick={()=>{ const t=prompt('Edit memory', m.text); if(t) updateMemory(m.id,t); }}>Edit</Btn><Btn small danger onClick={()=>forgetMemory(m.id)}>Forget</Btn></div></div>)}
      <Field label="Remember something about me" value={memory} onChange={(e:any)=>setMemory(e.target.value)} placeholder="I prefer morning meetings" />
      <Btn disabled={!memory.trim()} onClick={()=>{ addMemory(memory.trim()); setMemory(''); }}>Remember</Btn>
    </Card>
  </div>;
}

export function AppsScreen() {
  const { workspace, agent, navigate, open, saveIdentity } = useStore();
  const [query, setQuery] = useState(''); const [settings, setSettings] = useState(false);
  const [name, setName] = useState(agent.identity.name); const [tone, setTone] = useState(agent.identity.tone); const [avatar, setAvatar] = useState(agent.identity.avatar || 'sky'); const [showChatUpdates, setShowChatUpdates] = useState(agent.identity.showChatUpdates !== false);
  const rows = [{id:'gmail',name:'Gmail',icon:Mail,color:'#ea5b4d',connected:true},{id:'calendar',name:'Google Calendar',icon:CalendarDays,color:'#4285f4',connected:true},{id:'browser',name:'Agent computer',icon:Globe2,color:'#1987cf',connected:true}].filter(r => r.name.toLowerCase().includes(query.toLowerCase()));
  return <div className="stack">
    <Field label="Search apps" value={query} onChange={(e:any)=>setQuery(e.target.value)} placeholder="Search connectors" />
    <div style={{display:'flex',flexDirection:'column',gap:8}}><div className="small" style={{marginLeft:12}}>Connected</div><div style={{padding:'0 16px',borderRadius:23,background:'var(--surface-2)'}}>{rows.map((r,i)=><button key={r.id} onClick={()=> r.id==='browser' ? open({type:'computer'}) : undefined} style={{width:'100%',display:'flex',alignItems:'center',gap:14,minHeight:61,border:0,borderBottom:i<rows.length-1?'1px solid var(--line)':'none',background:'none',textAlign:'left'}}><div style={{width:29,height:29,borderRadius:7,background:'var(--surface)',display:'flex',alignItems:'center',justifyContent:'center'}}><r.icon size={20} color={r.color}/></div><div style={{flex:1}}>{r.name}</div><ChevronRight size={18} color="var(--faint)"/></button>)}</div></div>
    <div style={{fontWeight:600}}>On your computer</div>
    <Card style={{padding:'3px 20px', background:'var(--surface-2)'}}><LinkRow icon={Mail} title="Mail" detail="Read messages and prepare replies" onClick={()=>navigate('mail')} /><LinkRow icon={CalendarDays} title="Calendar" detail="Events and reviewed invitations" onClick={()=>navigate('calendar')} /><LinkRow icon={Globe2} title="Agent computer" detail="Persistent browser sessions" onClick={()=>open({type:'computer'})} /><LinkRow icon={FileText} title="Files" detail="PDFs, forms and filled copies" onClick={()=>navigate('files')} /></Card>
    <Btn onClick={()=>setSettings(!settings)}>{settings ? 'Close agent settings' : 'Personality & settings'}</Btn>
    {settings && <Card style={{display:'flex',flexDirection:'column',gap:10}}><SectionHeading title="Your agent" /><div className="row" style={{justifyContent:'center',gap:16}}>{(['sky','sand','lilac'] as const).map(v => <button key={v} onClick={()=>setAvatar(v)} style={{padding:7,borderRadius:24,border:0,background:avatar===v?'var(--accent-soft)':'var(--bg)'}}><img src={`${import.meta.env.BASE_URL}capybara.png`} alt={v} style={{width:62,height:62,objectFit:'contain'}}/></button>)}</div><Field label="Name" value={name} onChange={(e:any)=>setName(e.target.value)} /><div className="row">{(['warm','concise','thoughtful'] as const).map(t => <Btn key={t} small primary={tone===t} onClick={()=>setTone(t)}>{statusLabel(t)}</Btn>)}</div><CheckRow label="Show background updates in chat" checked={showChatUpdates} onChange={()=>setShowChatUpdates(!showChatUpdates)} /><Btn onClick={()=>saveIdentity({ name, tone, avatar, showChatUpdates })}>Save preferences</Btn></Card>}
  </div>;
}

