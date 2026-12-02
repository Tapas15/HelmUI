import { useEffect, useState } from 'react';
import { CalendarDays, Check, Download, Edit3, ExternalLink, FileText, Globe2, Mail, Monitor, Plus, RotateCw, Save, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import { useStore } from './store';
import { api, type ActionAuditDto } from './api';
import { Btn, Card, CheckRow, Chip, Empty, ErrorNotice, Field, LinkRow, SectionHeading, Sheet } from './ui';
import { TaskDetail, NotificationsSheet } from './AgentScreens';
import { fmtDate, fmtTime, statusLabel } from './utils';
import { DESKTOP_URL, DesktopConsole } from './DesktopConsole';

export function Details() {
  const { detail, close } = useStore();
  if (!detail) return null;
  if (detail.type === 'task') return <TaskDetail taskId={detail.taskId} />;
  if (detail.type === 'notifications') return <NotificationsSheet />;
  if (detail.type === 'computer') return <ComputerSheet />;
  if (detail.type === 'desktop') return <DesktopSheet />;
  if (detail.type === 'review') return <ReviewSheet />;
  if (detail.type === 'mail') return <MailSheet />;
  if (detail.type === 'email') return <EmailSheet />;
  if (detail.type === 'event') return <EventSheet />;
  if (detail.type === 'file') return <FileSheet />;
  if (detail.type === 'browser') return <BrowserSheet />;
  if (detail.type === 'delegate') return <DelegateSheet />;
  return null;
}

function ComputerSheet() {
  const { workspace, close, createBrowser, open, navigate } = useStore();
  const [url, setUrl] = useState(''); const [error, setError] = useState(''); const [tab, setTab] = useState<'Browser'|'Desktop'|'Terminal'|'Files'>('Browser');
  const openDesktop = () => { open({ type: 'desktop' }); };
  return <Sheet title="Agent computer" subtitle="Your agent works here. Step in whenever you need." onClose={close}>
    <div className="stack">
      <div className="row" style={{gap:8,flexWrap:'wrap'}}>{(['Browser','Desktop','Terminal','Files'] as const).map(t => <Btn key={t} small primary={tab===t} onClick={()=>setTab(t)}>{t}</Btn>)}</div>
      {tab==='Browser' && <><Card style={{background:'var(--accent-soft)'}}><div className="row" style={{gap:12}}><Monitor size={28} color="var(--accent)"/><div><div style={{fontWeight:600}}>Browser connected</div><div className="muted">Your agent’s browser and documents, in one place.</div></div></div></Card>
        <div><Field label="Website address" value={url} onChange={(e:any)=>setUrl(e.target.value)} placeholder="https://example.com" /><Btn primary icon={Plus} disabled={!url.trim()} onClick={()=>{ try { const b=createBrowser(url); setUrl(''); open({type:'browser',browser:b}); } catch(e:any){ setError(e.message); } }}>Open a browser session</Btn><ErrorNotice error={error} /></div>
        {workspace.browsers.map(b => <div key={b.id} className="thread-card"><div className="row"><div className="link-icon" style={{width:36,height:36,borderRadius:9}}><Globe2 size={20} color="var(--accent)"/></div><div style={{flex:1}}><div style={{fontWeight:600}}>{b.title}</div><div className="small">{b.status}</div></div></div><div style={{background:'var(--surface)',borderRadius:12,padding:24,color:'var(--muted)',textAlign:'center'}}>{b.url}</div><Btn small onClick={()=>open({type:'browser',browser:b})}>Take control</Btn></div>)}</>}
      {tab==='Desktop' && <Card><div className="row" style={{gap:12,alignItems:'flex-start'}}><Monitor size={28} color="var(--accent)"/><div style={{flex:1}}><div style={{fontWeight:600}}>Live desktop runtime</div><div className="muted" style={{marginTop:4}}>Open the live KDE desktop in an interactive popup, or in a separate window for full control.</div><div className="small" style={{marginTop:8,wordBreak:'break-all'}}>Desktop URL: {DESKTOP_URL}</div><div className="row" style={{gap:8,marginTop:12,flexWrap:'wrap'}}><Btn primary icon={Monitor} onClick={openDesktop}>Take control</Btn><Btn small icon={ExternalLink} onClick={()=>window.open(DESKTOP_URL,'_blank','noopener,noreferrer')}>Open window</Btn><Btn small onClick={()=>navigator.clipboard?.writeText(DESKTOP_URL).catch(()=>{})}>Copy URL</Btn></div></div></div></Card>}
      {tab==='Terminal' && <Card><div style={{fontWeight:600,marginBottom:8}}>Terminal</div><div className="muted">A Linux workspace is available in the full desktop runtime. In this web replica, terminal actions are represented as task results and activity.</div></Card>}
      {tab==='Files' && <><div style={{fontWeight:600}}>Documents</div><div className="small">PDFs saved from mail, browser downloads, and your uploads.</div>{workspace.files.map(f => <LinkRow key={f.id} icon={FileText} title={f.name} detail={`${f.pageCount} pages · PDF`} onClick={()=>open({type:'file',file:f})} />)}<Btn icon={Plus} onClick={()=>{ close(); navigate('files'); }}>Import a document</Btn></>}
    </div>
  </Sheet>;
}
function DesktopSheet() {
  const { close } = useStore();
  return <Sheet title="Live desktop" subtitle="Interactive KDE desktop. Take control here, or open in a new window if embedding is limited." onClose={close} wide>
    <DesktopConsole />
  </Sheet>;
}

function ReviewSheet() {
  const { detail, workspace, close, decideAction } = useStore();
  const [busy, setBusy] = useState<'approve'|'deny'|null>(null);
  const [audit, setAudit] = useState<ActionAuditDto[]>([]);
  const [auditError, setAuditError] = useState('');
  const [decisionError, setDecisionError] = useState('');
  if (detail?.type !== 'review') return null;
  const action = workspace.actions.find(a => a.id === detail.action.id) || detail.action;
  const pending = action.status === 'awaiting_review';
  useEffect(() => {
    let alive = true;
    setAuditError('');
    api.get<{ audit: ActionAuditDto[] }>(`/v1/actions/${action.id}/audit`)
      .then((r) => { if (alive) setAudit(r.audit || []); })
      .catch((e: any) => { if (alive) setAuditError(e?.message || 'Failed to load audit'); });
    return () => { alive = false; };
  }, [action.id, action.status]);
  const run = async (decision: 'approve'|'deny') => {
    setBusy(decision); setDecisionError('');
    try { await decideAction(action.id, decision); }
    catch (e: any) { setDecisionError(e?.message || `Failed to ${decision} action`); }
    finally { setBusy(null); }
  };
  return <Sheet title={pending ? 'One last look' : action.title} subtitle="Review this exact action before it changes your connected account." onClose={close}>
    <div className="stack">
      <div className="row" style={{gap:13}}><div className="link-icon" style={{background:'var(--violet-soft)'}}><ShieldCheck size={22}/></div><div style={{flex:1}}><div style={{fontWeight:600}}>{action.title}</div><div className="small">{action.kind.replace('.', ' · ')}</div></div><Chip tint={pending?'var(--violet-soft)':'var(--success-soft)'}>{statusLabel(action.status)}</Chip></div>
      <Card>{Object.entries(action.data).map(([k,v]) => <div key={k} style={{marginBottom:12}}><div className="label">{k}</div><div style={{whiteSpace:'pre-wrap'}}>{Array.isArray(v) ? v.join(', ') || 'None' : String(v ?? '') || 'None'}</div></div>)}</Card>
      {action.result && <Card style={{background:'var(--success-soft)'}}>{action.result}</Card>}
      <ErrorNotice error={decisionError} />
      {pending ? <div className="row" style={{flexWrap:'wrap'}}><Btn primary icon={Check} disabled={!!busy} onClick={()=>void run('approve')}>{busy==='approve'?'Approving…':'Approve'}</Btn><Btn icon={X} disabled={!!busy} onClick={()=>void run('deny')}>{busy==='deny'?'Declining…':'Don’t proceed'}</Btn></div> : <Btn onClick={close}>Done</Btn>}
      <Card><SectionHeading title="Audit trail" /><ErrorNotice error={auditError} />{audit.map(ev => <div key={ev.id} style={{padding:'10px 0',borderTop:'1px solid var(--line)'}}><div className="between"><div style={{fontWeight:500}}>{statusLabel(ev.event)}</div><div className="small">{fmtDate(ev.createdAt)} · {fmtTime(ev.createdAt)}</div></div>{ev.idempotencyKey && <div className="small">Idempotency: {ev.idempotencyKey}</div>}</div>)}{!audit.length && !auditError && <div className="muted">No audit events yet.</div>}</Card>
    </div>
  </Sheet>;
}

function MailSheet() {
  const { detail, close, open, importAttachment } = useStore();
  if (detail?.type !== 'mail') return null;
  const m = detail.mail;
  return <Sheet title={m.subject} subtitle={`1 message in this conversation`} onClose={close}>
    <div className="stack">
      <Card><div className="between"><div><div style={{fontWeight:600}}>{m.sender}</div><div className="small">{m.from}</div><div className="small">To: {m.to.join(', ')}</div></div><div className="small">{fmtDate(m.date)} · {fmtTime(m.date)}</div></div><div className="divider"/><div style={{whiteSpace:'pre-wrap',lineHeight:1.7}}>{m.body}</div>{m.attachments.map(a => <div key={a} style={{marginTop:12}}><Btn icon={FileText} onClick={()=>{ const f=importAttachment(m,a); open({type:'file',file:f}); }}>Open attachment</Btn></div>)}</Card>
      <Btn primary icon={Mail} onClick={()=>open({type:'email', draft:{ to:[m.from], subject: m.subject.startsWith('Re:')?m.subject:`Re: ${m.subject}`, body:'', cc:[], bcc:[], attachmentIds:[], threadId:m.threadId, replyToMessageId:m.id }})}>Write a reply</Btn>
    </div>
  </Sheet>;
}

function EmailSheet() {
  const { detail, workspace, close, createAction, open, saveDraft } = useStore();
  const d = detail?.type === 'email' ? detail.draft || {} : {};
  const [to, setTo] = useState((d.to||[]).join(', ')); const [cc, setCc] = useState((d.cc||[]).join(', ')); const [bcc, setBcc] = useState((d.bcc||[]).join(', ')); const [subject, setSubject] = useState(d.subject||''); const [body, setBody] = useState(d.body||''); const [attachments, setAttachments] = useState<string[]>(d.attachmentIds||[]); const [error, setError] = useState('');
  if (detail?.type !== 'email') return null;
  const list = (v: string) => v.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
  return <Sheet title={d.threadId ? 'Write a reply' : 'A new message'} subtitle={`From ${workspace.profile.email} · saved privately in Helm`} onClose={close}>
    <div className="stack">
      <Field label="To" value={to} onChange={(e:any)=>setTo(e.target.value)} /><div className="two-col"><Field label="Cc" value={cc} onChange={(e:any)=>setCc(e.target.value)} /><Field label="Bcc" value={bcc} onChange={(e:any)=>setBcc(e.target.value)} /></div>
      <Field label="Subject" value={subject} onChange={(e:any)=>setSubject(e.target.value)} /><Field label="Message" textarea value={body} onChange={(e:any)=>setBody(e.target.value)} style={{minHeight:210}} />
      {!!workspace.files.length && <Card style={{padding:16}}><div style={{fontWeight:600,marginBottom:8}}>Attachments</div>{workspace.files.map(f => <CheckRow key={f.id} label={`${f.name} · ${Math.max(1,Math.round(f.size/1024))} KB`} checked={attachments.includes(f.id)} onChange={()=>setAttachments(a=>a.includes(f.id)?a.filter(x=>x!==f.id):[...a,f.id])} />)}</Card>}
      <ErrorNotice error={error} />
      <div className="row" style={{flexWrap:'wrap'}}><Btn primary icon={ShieldCheck} onClick={async ()=>{ const tos=list(to); if(!tos.length||!subject.trim()||!body.trim()){ setError('To, subject, and message are required.'); return; } const action=await createAction('email.send',{ to:tos, cc:list(cc), bcc:list(bcc), subject, body, attachmentIds:attachments, threadId:d.threadId, replyToMessageId:d.replyToMessageId }, `Send email: ${subject}`); open({type:'review',action}); }}>Review email</Btn><Btn icon={Save} onClick={()=>{ saveDraft({ id:d.id, to:list(to), cc:list(cc), bcc:list(bcc), subject, body, attachmentIds:attachments, threadId:d.threadId, replyToMessageId:d.replyToMessageId }); close(); }}>Save draft</Btn></div>
    </div>
  </Sheet>;
}

function EventSheet() {
  const { detail, close, createAction, open } = useStore();
  if (detail?.type !== 'event') return null;
  const e = detail.event;
  const [title, setTitle] = useState(e?.title || ''); const [date, setDate] = useState((e?.start || new Date().toISOString()).slice(0,10)); const [start, setStart] = useState(e ? e.start.slice(11,16) : '09:00'); const [end, setEnd] = useState(e ? e.end.slice(11,16) : '10:00'); const [location, setLocation] = useState(e?.location || ''); const [desc, setDesc] = useState(e?.description || ''); const [attendees, setAttendees] = useState((e?.attendees||[]).join(', '));
  return <Sheet title={e ? 'Make a little time' : 'Something to look forward to'} subtitle={e ? 'Edit this event, then review your changes.' : 'Create an event in your calendar.'} onClose={close}>
    <div className="stack">
      <Field label="Event title" value={title} onChange={(ev:any)=>setTitle(ev.target.value)} /><Field label="Date" type="date" value={date} onChange={(ev:any)=>setDate(ev.target.value)} /><div className="two-col"><Field label="Start" type="time" value={start} onChange={(ev:any)=>setStart(ev.target.value)} /><Field label="End" type="time" value={end} onChange={(ev:any)=>setEnd(ev.target.value)} /></div>
      <Field label="Location or meeting link" value={location} onChange={(ev:any)=>setLocation(ev.target.value)} /><Field label="Attendees" value={attendees} onChange={(ev:any)=>setAttendees(ev.target.value)} placeholder="Email addresses, separated by commas" /><Field label="Notes" textarea value={desc} onChange={(ev:any)=>setDesc(ev.target.value)} />
      <div className="row" style={{flexWrap:'wrap'}}><Btn primary icon={ShieldCheck} onClick={async ()=>{ const startIso=new Date(`${date}T${start}:00`).toISOString(); const endIso=new Date(`${date}T${end}:00`).toISOString(); const data={ calendarId:e?.calendarId||'primary', title, start:startIso, end:endIso, allDay:false, timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone, location, description:desc, attendees: attendees.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean), ...(e?{eventId:e.id}:{}) }; const action=await createAction(e?'calendar.update':'calendar.create', data, e?`Update event: ${title}`:`Create event: ${title}`); open({type:'review',action}); }}>Review {e?'changes':'event'}</Btn>{e && <Btn danger icon={Trash2} onClick={async ()=>{ const action=await createAction('calendar.delete',{ calendarId:e.calendarId, eventId:e.id, title:e.title }, `Delete event: ${e.title}`); open({type:'review',action}); }}>Review deletion</Btn>}</div>
    </div>
  </Sheet>;
}

function FileSheet() {
  const { detail, close, open, fillFile } = useStore();
  if (detail?.type !== 'file') return null;
  const f = detail.file;
  const [values, setValues] = useState<Record<string, string | boolean>>(Object.fromEntries((f.fields||[]).filter(field=>field.type!=='unsupported').map(field => [field.name, field.type==='checkbox' ? field.value==='true' : field.value])));
  return <Sheet title={f.name} subtitle={`${f.pageCount} pages · ${Math.max(1,Math.round(f.size/1024))} KB · ${f.source}`} onClose={close} wide>
    <div className="stack">
      <Card style={{padding:0,overflow:'hidden'}}><div style={{height:420,background:'#e7e9e3',display:'flex',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:12}}><FileText size={42} color="var(--muted)"/><div className="muted">PDF preview placeholder in web replica</div><div className="small">{f.url}</div></div></Card>
      <div className="row" style={{flexWrap:'wrap'}}><Btn icon={Download} onClick={()=>window.open(f.url,'_blank')}>Open / download</Btn><Btn icon={Send} onClick={()=>open({type:'email',draft:{ attachmentIds:[f.id] }})}>Attach to email</Btn></div>
      {!!f.fields?.length && <Card><SectionHeading title="Fill this form" /><div className="muted" style={{marginBottom:18}}>Add your details below. Saving creates a new copy and keeps the original intact.</div>{f.fields.map(field => field.type==='checkbox' ? <CheckRow key={field.name} label={field.name.replace(/_/g,' ')} checked={!!values[field.name]} onChange={()=>setValues(v=>({...v,[field.name]:!v[field.name]}))} /> : field.type==='unsupported' ? <div key={field.name} className="muted">{field.name} · unsupported field</div> : <Field key={field.name} label={field.name.replace(/_/g,' ')} value={String(values[field.name]||'')} onChange={(e:any)=>setValues(v=>({...v,[field.name]:e.target.value}))} />)}<Btn primary icon={Save} onClick={()=>{ const copy=fillFile(f.id, values); open({type:'file',file:copy}); }}>Save filled copy</Btn></Card>}
    </div>
  </Sheet>;
}

function BrowserSheet() {
  const { detail, close, closeBrowser, open } = useStore();
  if (detail?.type !== 'browser') return null;
  const b = detail.browser;
  return <Sheet title={b.title} subtitle={`${b.status} · ${b.url}`} onClose={close} wide>
    <div className="stack">
      <Card style={{padding:0,overflow:'hidden'}}><div style={{height:220,background:'var(--surface-2)',display:'flex',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:12,padding:20,textAlign:'center'}}><Globe2 size={42} color="var(--muted)"/><div style={{fontWeight:600}}>{b.title}</div><div className="muted" style={{wordBreak:'break-all'}}>{b.url}</div><div className="small">Session metadata is local/stubbed. Use Take control to open the live KDE desktop where BrowserOS Neo runs.</div></div></Card>
      <div className="row" style={{flexWrap:'wrap'}}><Btn primary icon={Monitor} onClick={()=>open({ type: 'desktop' })}>Take control</Btn><Btn icon={ExternalLink} onClick={()=>window.open(DESKTOP_URL,'_blank','noopener,noreferrer')}>Open window</Btn><Btn icon={RotateCw} onClick={()=>open({ type: 'desktop' })}>Refresh connection</Btn>{b.status!=='closed' && <Btn danger icon={X} onClick={()=>{ closeBrowser(b.id); close(); }}>Close session</Btn>}</div>
      <DesktopConsole compact />
    </div>
  </Sheet>;
}

function DelegateSheet() {
  const { detail, close, delegateTask, open } = useStore();
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [kind, setKind] = useState<'plan'|'document'|'finance'|'agent'>('plan');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (detail?.type !== 'delegate') return null;
  const submit = async () => {
    const p = prompt.trim(); if (!p || busy) return;
    setBusy(true); setError('');
    try {
      const task = await delegateTask({ title: title.trim() || undefined, prompt: p, kind, goalId: detail.goalId, milestoneId: detail.milestoneId });
      open({ type: 'task', taskId: task.id });
    } catch (e: any) { setError(e?.message || 'Failed to delegate task'); }
    finally { setBusy(false); }
  };
  return <Sheet title="Delegate a task" subtitle="Create a backend task, track its status/events, and send input or cancel from task detail." onClose={close}>
    <div className="stack">
      <Card style={{display:'flex',flexDirection:'column',gap:10}}>
        <Field label="Task title (optional)" value={title} onChange={(e:any)=>setTitle(e.target.value)} placeholder="e.g. Prepare weekly plan" />
        <Field label="What should Helm do?" textarea value={prompt} onChange={(e:any)=>setPrompt(e.target.value)} placeholder="Describe the outcome you want…" style={{minHeight:140}} />
        <div><div className="label" style={{marginBottom:8}}>Task type</div><div className="row" style={{flexWrap:'wrap',gap:8}}>{(['plan','document','finance','agent'] as const).map(k => <Btn key={k} small primary={kind===k} onClick={()=>setKind(k)}>{k==='agent'?'General':statusLabel(k)}</Btn>)}</div></div>
        <ErrorNotice error={error} />
        <div className="row" style={{flexWrap:'wrap',gap:8}}>
          <Btn primary disabled={!prompt.trim() || busy} onClick={()=>void submit()}>{busy ? 'Creating…' : 'Create task'}</Btn>
          <Btn disabled={busy} onClick={close}>Cancel</Btn>
        </div>
      </Card>
      <div className="small muted">After creation, the task detail view shows plan, events, result/error, and lets you send input or cancel when allowed.</div>
    </div>
  </Sheet>;
}
