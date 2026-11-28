import { useMemo, useState } from 'react';
import { ArrowUpRight, CalendarDays, Check, CheckCheck, ChevronLeft, ChevronRight, Clock3, FileText, Globe2, Inbox, Mail, Plus, Search, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { useStore } from './store';
import { Btn, Card, CheckRow, Chip, Empty, ErrorNotice, Field, LinkRow, SectionHeading } from './ui';
import { fmtDate, fmtTime, relativeDate, resultSummary, statusLabel } from './utils';
import type { CalendarEvent, Mail as MailType } from './types';

function Avatar({ name, i=0 }: { name: string; i?: number }) {
  const bg = ['var(--warm-soft)','var(--violet-soft)','var(--success-soft)','var(--accent-soft)'][i%4];
  const initials = name.split(' ').map(p=>p[0]).slice(0,2).join('');
  return <div className="avatar" style={{background:bg}}>{initials}</div>;
}

export function AgendaRow({ event: e, i=0 }: { event: CalendarEvent; i?: number }) {
  const { open } = useStore();
  return <button className="agenda-row" onClick={()=>open({type:'event', event:e})}><div className="agenda-time"><div style={{fontSize:11}}>{e.allDay ? 'All day' : fmtTime(e.start, e.timeZone)}</div>{!e.allDay && <div className="small" style={{fontSize:10}}>{fmtTime(e.end, e.timeZone)}</div>}</div><div className="agenda-bar" style={{background:['#bcdaeb','#c7d6ab','#d9cdea'][i%3]}}/><div style={{flex:1}}><div style={{fontSize:13,fontWeight:500}}>{e.title}</div><div className="small" style={{fontSize:11}}>{e.location || (e.attendees.length ? `${e.attendees.length} attendees` : 'Time for you')}</div></div><ChevronRight size={14} color="var(--muted)"/></button>;
}

export function MailScreen() {
  const { workspace: w, open } = useStore();
  const [query, setQuery] = useState(''); const [tab, setTab] = useState<'all'|'unread'|'drafts'>('all');
  const items = w.mail.filter(m => (tab!=='unread' || m.unread) && `${m.sender} ${m.subject} ${m.body}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="stack"><div className="between" style={{flexWrap:'wrap'}}><div className="search"><Search size={16} color="var(--muted)"/><input aria-label="Search mail" placeholder="Search your inbox" value={query} onChange={e=>setQuery(e.target.value)} /></div><Btn primary icon={Plus} onClick={()=>open({type:'email'})}>Compose</Btn></div>
    <Card><div className="pill-tabs"><Btn small primary={tab==='all'} onClick={()=>setTab('all')}>All messages</Btn><Btn small primary={tab==='unread'} onClick={()=>setTab('unread')}>Unread · {w.mail.filter(m=>m.unread).length}</Btn><Btn small primary={tab==='drafts'} onClick={()=>setTab('drafts')}>Drafts · 0</Btn></div>
      {tab==='drafts' ? <Empty icon={Mail} title="A fresh page" detail="Messages you save as drafts will be here when you’re ready." />
      : items.length ? items.map((m,i)=><button key={m.id} className="list-row" style={{width:'100%',textAlign:'left',background:'none',borderLeft:0,borderRight:0,borderBottom:0,cursor:'pointer',padding:'20px 0'}} onClick={()=>open({type:'mail',mail:m})}><Avatar name={m.sender} i={i}/><div style={{flex:1,minWidth:0}}><div className="between"><div style={{fontWeight:m.unread?600:400}}>{m.sender}</div><div className="small">{fmtDate(m.date)}</div></div><div style={{fontSize:13,fontWeight:500}}>{m.subject}</div><div className="muted" style={{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{m.body.replace(/\n/g,' ')}</div></div>{m.unread && <div style={{width:6,height:6,borderRadius:4,background:'#83b5d3'}}/>}</button>)
      : <Empty icon={Inbox} title={query ? 'No matching messages' : 'Nothing in your inbox'} detail={query ? 'Try a different name or subject.' : 'Connect Google in Apps to read your mail here.'} />}
    </Card></div>;
}

export function CalendarScreen() {
  const { workspace: w, open } = useStore();
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));
  const anchor = new Date(`${date}T12:00:00`);
  const dates = Array.from({length:7},(_,i)=>{ const d=new Date(anchor); d.setDate(anchor.getDate()-anchor.getDay()+i); return d; });
  const events = w.events.filter(e => e.start.slice(0,10)===date).sort((a,b)=>a.start.localeCompare(b.start));
  return <div className="stack"><div className="between" style={{flexWrap:'wrap'}}><div className="row" style={{gap:8}}><div style={{fontSize:23,fontWeight:600}}>{anchor.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</div><Btn small onClick={()=>{const d=new Date(anchor); d.setDate(d.getDate()-7); setDate(d.toISOString().slice(0,10));}}><ChevronLeft size={16}/></Btn><Btn small onClick={()=>{const d=new Date(anchor); d.setDate(d.getDate()+7); setDate(d.toISOString().slice(0,10));}}><ChevronRight size={16}/></Btn></div><Btn primary icon={Plus} onClick={()=>open({type:'event'})}>New event</Btn></div>
    <Card style={{padding:12}}><div style={{display:'flex',gap:5}}>{dates.map(day=>{ const key=day.toISOString().slice(0,10); const active=key===date; return <button key={key} onClick={()=>setDate(key)} style={{flex:1,border:0,borderRadius:14,padding:'17px 0',background:active?'var(--accent-soft)':'transparent',display:'flex',flexDirection:'column',alignItems:'center',gap:9}}><span className="small">{day.toLocaleDateString('en-US',{weekday:'short'})}</span><span style={{fontSize:22,fontWeight:600,color:active?'var(--accent)':'var(--text)'}}>{day.getDate()}</span><span style={{width:4,height:4,borderRadius:4,background:w.events.some(e=>e.start.slice(0,10)===key)?'#8db6ca':'transparent'}}/></button>; })}</div></Card>
    <Card><div style={{fontSize:16,fontWeight:600,marginBottom:13}}>{fmtDate(`${date}T12:00:00`, { weekday:'long', month:'long', day:'numeric' })}</div>
      {events.length ? events.map((e,i)=><div key={e.id}><AgendaRow event={e} i={i} /><div className="small" style={{marginLeft:84,marginBottom:8}}>{e.timeZone}</div></div>) : <Empty icon={CalendarDays} title="A little open space" detail="There’s nothing on the calendar for this day.">{<Btn icon={Plus} onClick={()=>open({type:'event'})}>Add an event</Btn>}</Empty>}
    </Card></div>;
}

export function BrowserScreen() {
  const { workspace: w, createBrowser, open } = useStore();
  const [url, setUrl] = useState(''); const [error, setError] = useState('');
  function create() { try { const b = createBrowser(url); setUrl(''); setError(''); open({ type:'browser', browser:b }); } catch(e:any){ setError(e.message||String(e)); } }
  return <div className="stack"><Card style={{background:'var(--accent-soft)'}}><div className="row" style={{gap:12,marginBottom:15}}><Globe2 size={22} color="var(--accent)"/><div><div style={{fontWeight:600}}>A place for your open tabs</div><div className="muted">Browse in a private, persistent workspace session.</div></div></div><div className="row" style={{gap:10}}><input className="input" aria-label="Website address" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://example.com" onKeyDown={e=>{if(e.key==='Enter')create();}} style={{flex:1}}/><Btn primary icon={Plus} disabled={!url.trim()} onClick={create}>Open session</Btn></div><ErrorNotice error={error} /></Card>
    <Card><SectionHeading title="Browser sessions" />{w.browsers.length ? w.browsers.map(b => <button key={b.id} onClick={()=>open({type:'browser',browser:b})} style={{width:'100%',textAlign:'left',padding:'20px 0',border:0,borderTop:'1px solid var(--line)',background:'none',display:'flex',gap:14,alignItems:'center'}}><div className="link-icon"><Globe2 size={20} color="var(--accent)"/></div><div style={{flex:1,minWidth:0}}><div style={{fontWeight:600}}>{b.title || 'Browser session'}</div><div className="muted" style={{whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{b.url}</div></div><Chip tint={b.status==='active'?'var(--success-soft)':'var(--bg)'}>{b.status}</Chip></button>) : <Empty icon={Globe2} title="Start with a website" detail="Open a session above to keep your browsing together." />}</Card></div>;
}

export function FilesScreen() {
  const { workspace: w, open } = useStore();
  return <div className="stack"><div className="between"><div className="muted" style={{flex:1,marginRight:15}}>Documents, with a little room to work.</div><Btn primary icon={Plus} onClick={()=>{}}>Import PDF</Btn></div>
    <div className="file-grid">{w.files.map(f => <button key={f.id} className="card file-card" onClick={()=>open({type:'file',file:f})}><div className="file-preview"><div className="file-paper"><div className="row" style={{gap:5,marginBottom:15}}><FileText size={13} color="var(--accent)"/><span style={{fontSize:7,color:'var(--accent)'}}>DOCUMENT</span></div><div className="file-lines"><span style={{width:'100%',background:'#a4bed0'}}/><span style={{width:'75%'}}/><span style={{width:'90%'}}/><span style={{width:'95%'}}/><span style={{width:'60%'}}/></div></div><div style={{position:'absolute',bottom:12,right:14}}><Chip>PDF</Chip></div></div><div style={{padding:21}}><div style={{fontWeight:600,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{f.name}</div><div className="small">{f.pageCount} pages · {Math.max(1,Math.round(f.size/1024))} KB</div><div className="between" style={{marginTop:9}}><Chip>{f.source}</Chip><span className="small">{fmtDate(f.createdAt)}</span></div></div></button>)}</div>
    {!w.files.length && <Card><Empty icon={FileText} title="Your documents live here" detail="Import a PDF or open a mail attachment to read, fill supported form fields, and share a copy." /></Card>}
  </div>;
}

export function ActivityScreen() {
  const { workspace: w, open } = useStore();
  const [filter, setFilter] = useState<'all'|'review'>('all');
  const pending = w.actions.filter(a => a.status==='awaiting_review');
  const actions = w.actions.filter(a => filter==='all' || a.status==='awaiting_review');
  return <div className="stack"><div className="row"><Btn small primary={filter==='all'} onClick={()=>setFilter('all')}>All activity</Btn><Btn small primary={filter==='review'} onClick={()=>setFilter('review')}>Needs review · {pending.length}</Btn></div>
    {actions.length>0 && <Card><SectionHeading title="Your actions" />{actions.map(a => <button key={a.id} onClick={()=>open({type:'review',action:a})} style={{width:'100%',display:'flex',gap:15,padding:'17px 0',border:0,borderTop:'1px solid var(--line)',background:'none',alignItems:'center',textAlign:'left'}}><div className="link-icon" style={{background:a.status==='awaiting_review'?'var(--violet-soft)':'var(--success-soft)'}}>{a.status==='awaiting_review'?<ShieldCheck size={18}/>:<CheckCheck size={18}/>}</div><div style={{flex:1}}><div>{a.title}</div><div className="small">{relativeDate(a.createdAt)}</div></div><Chip tint={a.status==='failed'?'var(--danger-soft)':a.status==='awaiting_review'?'var(--violet-soft)':'var(--bg)'}>{statusLabel(a.status)}</Chip><ChevronRight size={16} color="var(--muted)"/></button>)}</Card>}
    {filter==='all' && <Card><SectionHeading title="Workspace timeline" />{w.activity.length ? w.activity.map((a,i)=><div key={a.id} className="row" style={{alignItems:'flex-start',gap:17,padding:'18px 0',borderTop:i?'1px solid var(--line)':'none'}}><div className="link-icon" style={{width:34,height:34,background:'var(--bg)'}}><Clock3 size={16} color="var(--muted)"/></div><div style={{flex:1}}><div>{a.title}</div><div className="muted">{resultSummary(a.detail)}</div><div className="small">{fmtDate(a.date)} · {fmtTime(a.date)}</div></div><Chip>{a.status}</Chip></div>) : <Empty icon={Clock3} title="The beginning of something lighter" detail="Your actions and their results will be recorded here." />}</Card>}
    {filter==='review' && !actions.length && <Card><Empty icon={ShieldCheck} title="You’re all caught up" detail="When an email or calendar change needs your approval, it will appear here." /></Card>}
  </div>;
}
