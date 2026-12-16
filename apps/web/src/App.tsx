// @ts-nocheck
import { Bell, Book, BookHeart, Brain, BriefcaseBusiness, Building2, CalendarCheck2, ChartColumnIncreasing, Check, CheckSquare, ClipboardList, FileStack, Grid2x2Plus, Handshake, Laptop, LayoutDashboard, Lightbulb, Megaphone, Menu, MessagesSquare, Monitor, Orbit, Palette, Plus, Trophy, Users, Workflow, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { useStore } from './store';
import { useDevice } from './device';
import { Btn, Card, IconBtn, Mascot, Sheet } from './ui';
import ChatScreen from './Chat';
import { ActivityScreen, CalendarScreen, ComputerScreen, FilesScreen, MailScreen } from './Screens';
import { AgentStatus, AppsScreen, GoalsScreen, IdeasScreen, MemoryScreen, TasksScreen } from './AgentScreens';
import PlaybooksScreen from './PlaybooksScreen';
import { Details } from './Details';
import type { Section } from './types';

const nav: { id: Section; label: string; icon: typeof MessagesSquare }[] = [
  { id: 'chat', label: 'Chat', icon: MessagesSquare },
  { id: 'activity', label: 'Activity', icon: LayoutDashboard },
  { id: 'workflow', label: 'Workflow', icon: Workflow },
  { id: 'onesphere', label: 'OneSphere', icon: Orbit },
  { id: 'apps', label: 'Apps / Connectors', icon: Grid2x2Plus },
  { id: 'computer', label: 'Computer', icon: Laptop },
];

function WorkflowScreen() {
  return <PlaybooksScreen />;
}

const personalTabs: { id: Section; label: string; icon: typeof Lightbulb }[] = [
  { id: 'ideas', label: 'Ideas', icon: Lightbulb },
  { id: 'goals', label: 'Goals', icon: Trophy },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'library', label: 'Library', icon: Book },
  { id: 'memory', label: 'Identity', icon: Brain },
];

const professionalTabs: { id: Section; label: string; icon: typeof Lightbulb }[] = [
  { id: 're-overview', label: 'Overview', icon: LayoutDashboard },
  { id: 're-leads', label: 'Leads & Clients', icon: Users },
  { id: 're-properties', label: 'Properties', icon: Building2 },
  { id: 're-deals', label: 'Deals & Sales', icon: Handshake },
  { id: 're-marketing', label: 'Marketing', icon: Megaphone },
  { id: 're-workflows', label: 'Workflows', icon: Workflow },
  { id: 're-calendar', label: 'Calendar & Visits', icon: CalendarCheck2 },
  { id: 're-team', label: 'Team & Partners', icon: BriefcaseBusiness },
  { id: 're-documents', label: 'Documents', icon: FileStack },
  { id: 're-reports', label: 'Reports & Finance', icon: ChartColumnIncreasing },
  { id: 'memory', label: 'Identity', icon: Brain },
];

const personalSectionIds = new Set<Section>(['ideas', 'goals', 'tasks', 'library', 'memory']);
const professionalSectionIds = new Set<Section>(['re-overview', 're-leads', 're-properties', 're-deals', 're-marketing', 're-workflows', 're-calendar', 're-team', 're-documents', 're-reports']);
const onesphereSectionIds = new Set<Section>(['onesphere', ...personalSectionIds, ...professionalSectionIds]);

function SectionPanel({ title, body, items }: { title: string; body: string; items: string[] }) {
  return <div className="re-proto">
    <div className="re-card section-card re-section-panel">
      <div className="re-panel-head">
        <div>
          <div className="eyebrow">Workspace section</div>
          <h2 className="re-panel-title">{title}</h2>
          <p className="re-panel-body">{body}</p>
        </div>
        <div className="small" style={{ padding: '6px 10px', borderRadius: 999, background: 'var(--warm-soft)', color: 'var(--attention)', fontWeight: 800, whiteSpace: 'nowrap' }}>In progress</div>
      </div>
      <div className="re-panel-grid">
        {items.map(item => <div key={item} className="re-panel-item"><span className="re-panel-dot" /><div>{item}</div></div>)}
      </div>
    </div>
  </div>;
}

function ReOverviewScreen({ onTab, onOpenActivity }: { onTab: (s: Section) => void; onOpenActivity: () => void }) {
  return <div className="re-proto">
    <div className="grid stats">
      <div className="re-card stat"><div className="stat-top"><span className="stat-label">Active properties</span><span className="stat-icon">⌂</span></div><div className="stat-value">24</div><div className="stat-foot"><span className="up">↗ 8.2%</span> from last month</div></div>
      <div className="re-card stat"><div className="stat-top"><span className="stat-label">Active leads</span><span className="stat-icon">♙</span></div><div className="stat-value">86</div><div className="stat-foot"><span className="up">↗ 12.4%</span> from last month</div></div>
      <div className="re-card stat"><div className="stat-top"><span className="stat-label">Deals in progress</span><span className="stat-icon">◇</span></div><div className="stat-value">12</div><div className="stat-foot">4 require follow-up</div></div>
      <div className="re-card stat"><div className="stat-top"><span className="stat-label">Visits scheduled</span><span className="stat-icon">▣</span></div><div className="stat-value">9</div><div className="stat-foot">Next visit today, 2:30 PM</div></div>
    </div>
    <div className="grid columns">
      <div className="grid" style={{gap:16}}>
        <div className="hero-card"><div className="hero-image" /><div className="hero-copy"><div className="eyebrow">Your real-estate workspace</div><h2>Make every property move count.</h2><p>Bring listings, clients, visits and day-to-day operations into one considered workspace.</p><button onClick={() => onTab('re-properties')}>Explore properties&nbsp; →</button></div></div>
        <div className="re-card section-card"><div className="section-head"><h3>Properties to keep an eye on</h3><button className="subtle-link" onClick={() => onTab('re-properties')}>View all properties →</button></div>
          <div className="grid property-grid">
            <article className="re-card property"><div className="property-photo"><img src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=700&q=80" alt="" /><span className="photo-tag">For sale</span><button className="photo-heart" aria-label="Save property">♡</button></div><div className="property-body"><div className="property-price">₹1.85 Cr</div><div className="property-address">Whitefield · Bengaluru</div><div className="property-meta"><span>⌂ 3 beds</span><span>▱ 2 baths</span><span>▧ 2,140 sq.ft.</span></div><div className="property-foot"><span className="pill green">Active listing</span><span className="subtle-link">Details →</span></div></div></article>
            <article className="re-card property"><div className="property-photo"><img src="https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=700&q=80" alt="" /><span className="photo-tag">For rent</span><button className="photo-heart" aria-label="Save property">♡</button></div><div className="property-body"><div className="property-price">₹65,000/mo</div><div className="property-address">Indiranagar · Bengaluru</div><div className="property-meta"><span>⌂ 2 beds</span><span>▱ 2 baths</span><span>▧ 1,420 sq.ft.</span></div><div className="property-foot"><span className="pill green">Available</span><span className="subtle-link">Details →</span></div></div></article>
            <article className="re-card property"><div className="property-photo"><img src="https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=700&q=80" alt="" /><span className="photo-tag">New</span><button className="photo-heart" aria-label="Save property">♡</button></div><div className="property-body"><div className="property-price">₹2.4 Cr</div><div className="property-address">Sarjapur Road · Bengaluru</div><div className="property-meta"><span>⌂ 4 beds</span><span>▱ 3 baths</span><span>▧ 2,680 sq.ft.</span></div><div className="property-foot"><span className="pill violet">Needs review</span><span className="subtle-link">Details →</span></div></div></article>
          </div>
        </div>
        <div className="re-card section-card"><div className="section-head"><h3>Recent leads & clients</h3><button className="subtle-link" onClick={() => onTab('re-leads')}>Open lead list →</button></div>
          <table className="lead-table"><thead><tr><th>Client</th><th>Interested in</th><th>Stage</th><th>Last activity</th></tr></thead><tbody>
            <tr><td><div className="lead-person"><div className="mini-avatar">AR</div><strong>Ananya Rao</strong></div></td><td>3 BHK · Whitefield</td><td><span className="pill green">Qualified</span></td><td>Today</td></tr>
            <tr><td><div className="lead-person"><div className="mini-avatar" style={{background:'#e3e9f3',color:'#52617c'}}>SM</div><strong>Siddharth Mehta</strong></div></td><td>Villa · Sarjapur</td><td><span className="pill amber">Follow-up</span></td><td>Yesterday</td></tr>
            <tr><td><div className="lead-person"><div className="mini-avatar" style={{background:'#f2e3e7',color:'#8b5364'}}>PK</div><strong>Priya Kapoor</strong></div></td><td>2 BHK · Indiranagar</td><td><span className="pill violet">Viewing</span></td><td>12 Dec</td></tr>
          </tbody></table>
        </div>
      </div>
      <div className="grid" style={{alignContent:'start',gap:16}}>
        <div className="re-card section-card"><div className="section-head"><h3>Today at a glance</h3><span className="pill">Tuesday</span></div>
          <div className="activity-list">
            <div className="activity-row"><div className="activity-icon">▣</div><div><strong>Property visit · Ananya Rao</strong><p>Whitefield residence · 2:30 PM</p><time>Upcoming</time></div></div>
            <div className="activity-row"><div className="activity-icon">✉</div><div><strong>Follow up with Siddharth</strong><p>Send the updated property shortlist</p><time>11:00 AM · Due</time></div></div>
            <div className="activity-row"><div className="activity-icon">◇</div><div><strong>Review offer · Sarjapur villa</strong><p>Offer documents are ready for review</p><time>Waiting for review</time></div></div>
          </div>
        </div>
        <div className="re-card section-card"><div className="section-head"><h3>Agent activity</h3><button className="subtle-link" onClick={onOpenActivity}>Activity →</button></div>
          <div className="activity-list">
            <div className="activity-row"><div className="activity-icon">✳</div><div><strong>Listing summary prepared</strong><p>Property research assistant</p><span className="pill green">Completed</span></div></div>
            <div className="activity-row"><div className="activity-icon">⌁</div><div><strong>Client email drafted</strong><p>Waiting for your approval</p><span className="pill amber">Needs review</span></div></div>
            <div className="activity-row"><div className="activity-icon">⌘</div><div><strong>Market comparison running</strong><p>Comparable properties · Whitefield</p><span className="pill violet">In progress</span></div></div>
          </div>
        </div>
        <div className="re-card section-card follow-card"><div className="eyebrow" style={{color:'#80639a'}}>A thoughtful next step</div><h3>Keep good work moving.</h3><p>Three items are ready for your attention. Review them before moving on.</p><button className="primary-btn" style={{background:'#75598c'}} onClick={onOpenActivity}>Review activity →</button></div>
      </div>
    </div>
  </div>;
}
function ReLeadsScreen() {
  const { leads, leadStats, refreshLeads, createLead, updateLead, archiveLead, notify } = useStore() as any;
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name:'', phone:'', email:'', source:'manual', status:'new', notes:'', followUpAt:'' });
  const [editing, setEditing] = useState<any>(null);
  useEffect(() => { void refreshLeads({ q: q || undefined, status: status || undefined }); }, [q, status]);
  const saveNew = async () => {
    if (!form.name.trim()) return notify('Lead name is required.');
    setBusy(true);
    try { await createLead({ ...form, name: form.name.trim(), phone: form.phone || null, email: form.email || null, notes: form.notes || null, followUpAt: form.followUpAt ? new Date(form.followUpAt).toISOString() : null }); setForm({ name:'', phone:'', email:'', source:'manual', status:'new', notes:'', followUpAt:'' }); notify('Lead created.'); }
    catch (e:any) { notify(e?.message || 'Failed to create lead.'); }
    finally { setBusy(false); }
  };
  const saveEdit = async () => {
    if (!editing?.id) return;
    setBusy(true);
    try { await updateLead(editing.id, { name: editing.name, phone: editing.phone || null, email: editing.email || null, source: editing.source, status: editing.status, notes: editing.notes ?? null, followUpAt: editing.followUpAt ? new Date(editing.followUpAt).toISOString() : null }); setEditing(null); notify('Lead updated.'); }
    catch (e:any) { notify(e?.message || 'Failed to update lead.'); }
    finally { setBusy(false); }
  };
  const statuses = ['new','contacted','qualified','viewing','offer','won','lost'];
  const fmtDate = (v?: string|null) => { if (!v) return '—'; const d=new Date(v); return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString(); };
  return <div className="re-page">
    <div className="re-page-head"><div><p className="page-kicker">Lead workspace</p><h1>Leads & Clients</h1><p className="page-sub">Manage buyers, sellers and prospects in one place.</p></div><div className="re-chip-row"><span className="re-live-chip"><span className="re-dot"/>Backend connected</span></div></div>
    <div className="re-stats">
      <div className="re-card stat"><div className="stat-top"><span className="stat-label">Total leads</span></div><div className="stat-value">{leadStats?.total ?? 0}</div></div>
      <div className="re-card stat"><div className="stat-top"><span className="stat-label">New</span></div><div className="stat-value">{leadStats?.byStatus?.new ?? 0}</div></div>
      <div className="re-card stat"><div className="stat-top"><span className="stat-label">Qualified</span></div><div className="stat-value">{leadStats?.byStatus?.qualified ?? 0}</div></div>
      <div className="re-card stat"><div className="stat-top"><span className="stat-label">Follow-ups due</span></div><div className="stat-value">{leadStats?.dueFollowUp ?? 0}</div></div>
    </div>
    <div className="re-grid-main">
      <div className="re-card section-card">
        <div className="section-head"><div><h3>All leads</h3><p>Search, filter, update status, notes, and follow-ups.</p></div><div className="row" style={{gap:8}}><input className="field" placeholder="Search name/email/phone" value={q} onChange={e=>setQ(e.target.value)} style={{minWidth:220}}/><select className="field" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select><button className="subtle-link" onClick={()=>void refreshLeads({ q:q||undefined, status:status||undefined })}>Refresh</button></div></div>
        <div style={{overflowX:'auto'}}>
          <table className="data-table" style={{width:'100%'}}>
            <thead><tr><th>Name</th><th>Contact</th><th>Source</th><th>Status</th><th>Follow-up</th><th>Notes</th><th>Actions</th></tr></thead>
            <tbody>
              {leads.length ? leads.map((l:any) => <tr key={l.id}>
                <td><strong>{l.name}</strong></td>
                <td><div>{l.email || '—'}</div><div className="muted">{l.phone || ''}</div></td>
                <td>{l.source || 'manual'}</td>
                <td><select className="field" value={l.status} onChange={e=>void updateLead(l.id,{status:e.target.value}).catch((err:any)=>notify(err?.message||'Update failed'))}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select></td>
                <td className="muted">{fmtDate(l.followUpAt)}</td>
                <td className="muted" style={{maxWidth:220,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{l.notes || '—'}</td>
                <td><div className="row" style={{gap:6}}><button className="subtle-link" onClick={()=>setEditing({ ...l, followUpAt: l.followUpAt ? String(l.followUpAt).slice(0,16) : '' })}>Edit</button><button className="subtle-link danger" onClick={()=>{ if(confirm('Archive this lead?')) void archiveLead(l.id).then(()=>notify('Lead archived.')).catch((e:any)=>notify(e?.message||'Archive failed')); }}>Archive</button></div></td>
              </tr>) : <tr><td colSpan={7} className="muted" style={{padding:20}}>No leads yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <div className="re-card section-card">
        <div className="section-head"><div><h3>{editing ? 'Edit lead' : 'Add lead'}</h3><p>{editing ? 'Update contact, status, notes, or follow-up.' : 'Capture a new buyer/seller/prospect.'}</p></div></div>
        {editing ? <div className="stack" style={{gap:10}}>
          <label className="stack"><span>Name</span><input className="field" value={editing.name||''} onChange={e=>setEditing({...editing,name:e.target.value})}/></label>
          <label className="stack"><span>Phone</span><input className="field" value={editing.phone||''} onChange={e=>setEditing({...editing,phone:e.target.value})}/></label>
          <label className="stack"><span>Email</span><input className="field" value={editing.email||''} onChange={e=>setEditing({...editing,email:e.target.value})}/></label>
          <label className="stack"><span>Source</span><input className="field" value={editing.source||''} onChange={e=>setEditing({...editing,source:e.target.value})}/></label>
          <label className="stack"><span>Status</span><select className="field" value={editing.status||'new'} onChange={e=>setEditing({...editing,status:e.target.value})}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
          <label className="stack"><span>Follow-up</span><input className="field" type="datetime-local" value={editing.followUpAt||''} onChange={e=>setEditing({...editing,followUpAt:e.target.value})}/></label>
          <label className="stack"><span>Notes</span><textarea className="field" rows={4} value={editing.notes||''} onChange={e=>setEditing({...editing,notes:e.target.value})}/></label>
          <div className="row" style={{gap:8}}><button className="proto-primary" disabled={busy} onClick={()=>void saveEdit()}>{busy?'Saving…':'Save changes'}</button><button className="subtle-link" onClick={()=>setEditing(null)}>Cancel</button></div>
        </div> : <div className="stack" style={{gap:10}}>
          <label className="stack"><span>Name *</span><input className="field" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Lead name"/></label>
          <label className="stack"><span>Phone</span><input className="field" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+971…"/></label>
          <label className="stack"><span>Email</span><input className="field" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="name@example.com"/></label>
          <label className="stack"><span>Source</span><input className="field" value={form.source} onChange={e=>setForm({...form,source:e.target.value})} placeholder="manual / portal / referral"/></label>
          <label className="stack"><span>Status</span><select className="field" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
          <label className="stack"><span>Follow-up</span><input className="field" type="datetime-local" value={form.followUpAt} onChange={e=>setForm({...form,followUpAt:e.target.value})}/></label>
          <label className="stack"><span>Notes</span><textarea className="field" rows={4} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Budget, preferences, context…"/></label>
          <button className="proto-primary" disabled={busy} onClick={()=>void saveNew()}>{busy?'Saving…':'Add lead'}</button>
        </div>}
      </div>
    </div>
  </div>;
}
function RePropertiesScreen() {
  return <SectionPanel title="Properties" body="Track listings and inventory with the context your team needs." items={[
    'Property inventory and listings',
    'Location, pricing, size and amenities',
    'Owner and agent information',
    'Property photographs and documents',
    'Availability and listing status',
    'Buyer-property matching',
  ]} />;
}
function ReDealsScreen() {
  return <SectionPanel title="Deals & Sales" body="Track opportunities from negotiation to close." items={[
    'Deal pipeline',
    'Buyer and seller negotiations',
    'Offer preparation',
    'Deal status tracking',
    'Commission calculations',
    'Transaction follow-ups',
  ]} />;
}
function ReMarketingScreen() {
  return <SectionPanel title="Marketing" body="Create and manage property marketing with approval before publishing." items={[
    'Property listing descriptions',
    'Social media content',
    'Marketing campaigns',
    'Email and WhatsApp message drafts',
    'Lead-generation campaigns',
    'Campaign performance',
  ]} />;
}
function ReWorkflowsScreen() {
  const { navigate } = useStore();
  return <SectionPanel title="Workflows" body="Reusable AI workflows that execute real work with approvals and control." items={[
    'New lead handling — capture, qualify and organize leads',
    'Buyer-property matching — find suitable properties',
    'Property listing — prepare content and publish after approval',
    'Follow-up automation — prepare and schedule follow-ups',
    'Property visit — coordinate availability and appointments',
    'Market research — collect and summarize market information',
    'Deal documentation — prepare document checklists and drafts',
    'Weekly business report — compile activity and sales performance',
  ]}>
    <div className="row" style={{gap:10, flexWrap:'wrap'}}>
      <button className="proto-primary" onClick={() => navigate('workflow')}>Open Workflow workspace →</button>
      <button className="subtle-link" onClick={() => navigate('tasks')}>View tasks</button>
    </div>
  </SectionPanel>;
}
function ReCalendarScreen() {
  const { workspace, open } = useStore();
  const events = (workspace.events || []).slice().sort((a:any,b:any)=>String(a.start||'').localeCompare(String(b.start||''))).slice(0, 8);
  const fmt = (d?: string) => { if (!d) return ''; const dt = new Date(d); return Number.isNaN(dt.getTime()) ? d : dt.toLocaleString([], { weekday:'short', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }); };
  return <SectionPanel title="Calendar & Visits" body="Coordinate meetings and property visits." items={[
    'Property viewing appointments',
    'Client meetings',
    'Follow-up reminders',
    'Agent availability',
    'Appointment confirmations',
  ]}>
    <div className="re-card" style={{padding:0, overflow:'hidden'}}>
      <div className="section-head" style={{padding:'16px 20px', margin:0, borderBottom:'1px solid var(--line)'}}><h3 style={{margin:0,fontSize:14,fontWeight:800}}>Upcoming from calendar</h3><span className="pill">{events.length} items</span></div>
      {events.length ? <div className="activity-list" style={{padding:'0 20px'}}>
        {events.map((e:any) => <button key={e.id} className="activity-row" onClick={() => open({type:'event', event:e})} style={{width:'100%',textAlign:'left',background:'none',border:0,borderBottom:'1px solid var(--line)',cursor:'pointer'}}><div className="activity-icon">▣</div><div style={{flex:1}}><strong>{e.title || 'Untitled event'}</strong><p>{e.location || e.description || 'Calendar event'}</p><time>{fmt(e.start)}</time></div></button>)}
      </div> : <div className="muted" style={{padding:20}}>No calendar events synced yet.</div>}
    </div>
  </SectionPanel>;
}
function ReTeamScreen() {
  return <SectionPanel title="Team & Partners" body="Manage people, responsibilities and collaboration." items={[
    'Agents and employees',
    'Property owners',
    'Developers and brokers',
    'Assigned responsibilities',
    'Collaboration and approvals',
    'Role-based access',
  ]} />;
}
function ReDocumentsScreen() {
  const { workspace, open, navigate } = useStore();
  const files = (workspace.files || []).slice(0, 8);
  return <SectionPanel title="Documents" body="Keep property and transaction documents organized and reviewable." items={[
    'Property documents',
    'Agreements and contracts',
    'Client documents',
    'Marketing assets',
    'Document extraction and summaries',
    'Expiry and missing-document alerts',
  ]}>
    <div className="re-card" style={{padding:0, overflow:'hidden'}}>
      <div className="section-head" style={{padding:'16px 20px', margin:0, borderBottom:'1px solid var(--line)'}}><h3 style={{margin:0,fontSize:14,fontWeight:800}}>Recent files</h3><button className="subtle-link" onClick={() => navigate('library')}>Open Library →</button></div>
      {files.length ? <div style={{padding:'0 20px'}}>
        {files.map((f:any) => <button key={f.id} className="activity-row" onClick={() => open({type:'file', file:f})} style={{width:'100%',textAlign:'left',background:'none',border:0,borderBottom:'1px solid var(--line)',cursor:'pointer'}}><div className="activity-icon">▤</div><div style={{flex:1,minWidth:0}}><strong style={{display:'block'}}>{f.name}</strong><p>{f.source || f.mimeType || 'Document'}{f.size ? ` · ${Math.max(1, Math.round(f.size/1024))} KB` : ''}</p></div><span className="pill">{String(f.processing?.status || 'ready').replace(/_/g,' ')}</span></button>)}
      </div> : <div className="muted" style={{padding:20}}>No files yet. Upload from Library to see them here.</div>}
    </div>
  </SectionPanel>;
}
function ReReportsScreen() {
  return <SectionPanel title="Reports & Finance" body="Understand performance across sales, marketing and operations." items={[
    'Lead conversion',
    'Sales pipeline',
    'Revenue and commission',
    'Marketing expenditure',
    'Agent performance',
    'Business expenses',
  ]} />;
}

function OneSphereScreen({ tab, onTab, onOpenActivity }: { tab: Section; onTab: (s: Section) => void; onOpenActivity: () => void }) {
  const mode: 'personal' | 'professional' = professionalSectionIds.has(tab) ? 'professional' : 'personal';
  const active = (onesphereSectionIds.has(tab) && tab !== 'onesphere') ? tab : 'ideas';
  const tabs = mode === 'professional' ? professionalTabs : personalTabs;
  const proLabels: Partial<Record<Section, string>> = { 're-overview': 'Overview', 're-leads': 'Leads & Clients', 're-properties': 'Properties', 're-deals': 'Deals & Sales', 're-marketing': 'Marketing', 're-workflows': 'Workflows', 're-calendar': 'Calendar & Visits', 're-team': 'Team & Partners', 're-documents': 'Documents', 're-reports': 'Reports & Finance' };
  const activeLabel = proLabels[active as Section];
  return <div className="re-shell">
    <div className="re-mode-row">
      {([{ id: 'personal', label: 'Personal' }, { id: 'professional', label: 'Professional · Real Estate' }] as const).map(m => {
        const selected = mode === m.id;
        return <button key={m.id} className={`re-mode ${selected ? 'active' : ''}`} onClick={() => onTab(m.id === 'personal' ? 'ideas' : 're-overview')} aria-pressed={selected}>{m.label}</button>;
      })}
    </div>
    {mode === 'professional' ? <>
      <div className="re-pagehead">
        <div>
          <div className="kicker">Professional workspace</div>
          <h1 className="re-h1">{active === 're-overview' ? 'A clearer view of your business.' : `${activeLabel}.`}</h1>
          <div className="re-subtitle">{active === 're-overview' ? 'Your real-estate activity, properties and client work in one place.' : (pages[active as Section]?.subtitle || '')}</div>
        </div>
        <div className="re-datepill">⌑ &nbsp; Last 30 days &nbsp;⌄</div>
      </div>
      <div className="re-tabs" aria-label="Real estate sections">
        {tabs.filter(t => t.id !== 'memory').map(t => <button key={t.id} className={`re-tab ${active === t.id ? 'active' : ''}`} onClick={() => onTab(t.id)} aria-pressed={active === t.id}>{t.label}</button>)}
      </div>
    </> : <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
      {tabs.map(t => { const Icon = t.icon; const selected = active === t.id; return <button key={t.id} className={`chip ${selected ? 'active' : ''}`} onClick={() => onTab(t.id)} aria-pressed={selected} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 999, border: `1px solid ${selected ? 'var(--accent)' : 'var(--line)'}`, background: selected ? 'var(--accent-soft)' : 'var(--surface)', color: selected ? 'var(--accent)' : 'var(--text)', cursor: 'pointer', fontWeight: 600 }}><Icon size={15} />{t.label}</button>; })}
    </div>}
    {active === 'ideas' && <IdeasScreen />}
    {active === 'goals' && <GoalsScreen />}
    {active === 'tasks' && <TasksScreen />}
    {active === 'library' && <FilesScreen />}
    {active === 'memory' && <MemoryScreen />}
    {active === 're-overview' && <ReOverviewScreen onTab={onTab} onOpenActivity={onOpenActivity} />}
    {active === 're-leads' && <ReLeadsScreen />}
    {active === 're-properties' && <RePropertiesScreen />}
    {active === 're-deals' && <ReDealsScreen />}
    {active === 're-marketing' && <ReMarketingScreen />}
    {active === 're-workflows' && <ReWorkflowsScreen />}
    {active === 're-calendar' && <ReCalendarScreen />}
    {active === 're-team' && <ReTeamScreen />}
    {active === 're-documents' && <ReDocumentsScreen />}
    {active === 're-reports' && <ReReportsScreen />}
  </div>;
}

// Titles and subtitles are the original app's wording.
const pages: Partial<Record<Section, { title: string; subtitle: string; Screen: ComponentType }>> = {
  activity: { title: 'Activity', subtitle: 'Plans, progress, decisions and results.', Screen: ActivityScreen },
  workflow: { title: 'Playbooks', subtitle: 'Repeat good work. Reusable workflows with visible versions, runs and execution evidence.', Screen: WorkflowScreen },
  onesphere: { title: 'OneSphere', subtitle: 'Personal and real estate work in one place.', Screen: () => null },
  ideas: { title: 'Ideas', subtitle: 'Useful next steps, grounded in your world.', Screen: IdeasScreen },
  goals: { title: 'Goals', subtitle: 'Longer-term goals and things to keep an eye on.', Screen: GoalsScreen },
  tasks: { title: 'Tasks', subtitle: 'Tasks, progress, and related work.', Screen: TasksScreen },
  library: { title: 'Library', subtitle: 'Documents, files and saved artifacts.', Screen: FilesScreen },
  memory: { title: 'Identity', subtitle: 'Identity, personality and what your agent remembers.', Screen: MemoryScreen },
  're-overview': { title: 'Overview', subtitle: 'Business overview and priorities.', Screen: ReOverviewScreen },
  're-leads': { title: 'Leads & Clients', subtitle: 'Buyers, sellers and prospects.', Screen: ReLeadsScreen },
  're-properties': { title: 'Properties', subtitle: 'Listings and inventory.', Screen: RePropertiesScreen },
  're-deals': { title: 'Deals & Sales', subtitle: 'Opportunities and transactions.', Screen: ReDealsScreen },
  're-marketing': { title: 'Marketing', subtitle: 'Campaigns and lead generation.', Screen: ReMarketingScreen },
  're-workflows': { title: 'Workflows', subtitle: 'Automated business processes with approvals.', Screen: ReWorkflowsScreen },
  're-calendar': { title: 'Calendar & Visits', subtitle: 'Meetings and property visits.', Screen: ReCalendarScreen },
  're-team': { title: 'Team & Partners', subtitle: 'Agents, owners and collaborators.', Screen: ReTeamScreen },
  're-documents': { title: 'Documents', subtitle: 'Contracts and property files.', Screen: ReDocumentsScreen },
  're-reports': { title: 'Reports & Finance', subtitle: 'Revenue, pipeline and performance.', Screen: ReReportsScreen },
  apps: { title: 'Apps', subtitle: 'Connections, capabilities and what your agent remembers.', Screen: AppsScreen },
  computer: { title: 'Computer', subtitle: 'Live desktop and session history.', Screen: ComputerScreen },
  mail: { title: 'Mail', subtitle: 'The conversations behind your work.', Screen: MailScreen },
  calendar: { title: 'Calendar', subtitle: 'Time for what matters.', Screen: CalendarScreen },
  files: { title: 'Files', subtitle: 'Documents, forms and filled copies.', Screen: FilesScreen },
};

function SignInScreen() {
  const { toast } = useStore() as any;
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  useEffect(() => {
    let dead = false;
    (async () => {
      const dev = await api.post<any>('/v1/auth/dev-session', {}).catch(() => null);
      if (!dead && dev?.ok) window.location.replace(window.location.pathname + window.location.search + window.location.hash);
    })();
    return () => { dead = true; };
  }, []);
  return (
    <div style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:24,position:'relative',overflow:'hidden',background:'#efe7db'}}>
      <img src="/login-bg.jpg" alt="" aria-hidden style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',filter:'saturate(0.85) contrast(0.96) brightness(0.92)'}} />
      <div style={{position:'absolute',inset:0,background:'linear-gradient(180deg, rgba(24,20,16,.18), rgba(24,20,16,.38))'}} />
      <div style={{position:'relative',width:'min(460px, 100%)',padding:'28px 28px 24px',borderRadius:28,background:'rgba(255,250,242,.88)',backdropFilter:'blur(18px)',boxShadow:'0 24px 80px rgba(20,16,12,.22)',border:'1px solid rgba(255,255,255,.45)'}}>
        <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:18}}>
          <Mascot size={56} variant="bunny" />
          <div>
            <div style={{fontSize:28,lineHeight:'32px',fontWeight:700,color:'#2b241d',letterSpacing:'-0.02em'}}>Helm</div>
            <div style={{fontSize:14,color:'#6b6258',marginTop:4}}>Your calm workspace for work that matters.</div>
          </div>
        </div>
        <div style={{fontSize:14,lineHeight:'22px',color:'#5f564d',marginBottom:22}}>Sign in to access your chats, tasks, mail, calendar, files, and connected tools.</div>
        {toast && <div style={{marginBottom:14,padding:'10px 12px',borderRadius:12,background:'rgba(180,35,24,.08)',color:'#8a2d24',fontSize:13,lineHeight:'18px',border:'1px solid rgba(180,35,24,.12)'}}>{toast}</div>}
        <button onClick={() => { window.location.href = '/v1/auth/google/start?next=' + next; }} style={{width:'100%',display:'flex',alignItems:'center',justifyContent:'center',gap:12,padding:'14px 18px',borderRadius:16,border:'1px solid #d8d1c7',background:'#fffdf9',color:'#2b241d',fontSize:15,fontWeight:600,cursor:'pointer',boxShadow:'0 2px 8px rgba(20,16,12,.06)'}}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62Z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18Z"/><path fill="#FBBC05" d="M3.97 10.71A5.41 5.41 0 0 1 3.69 9c0-.59.1-1.16.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3.01-2.33Z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3.01 2.33c.71-2.13 2.69-3.71 5.03-3.71Z"/></svg>
          Continue with Google
        </button>
        <div style={{marginTop:16,fontSize:12,lineHeight:'18px',color:'#7a7268',textAlign:'center'}}>Local dev auto-login: set ALLOW_DEV_SESSION=true (non-prod) and restart API.</div>
      </div>
    </div>
  );
}

export default function AppShell() {
  const { section, navigate, agent, workspace, open, detail, toast, notify, threads, threadId, setThreadId, newThread, renameThread, archiveThread, deleteThread, theme, setTheme, setComputerTab, computeMode, setComputeMode, authRequired, shellReady, desktopWarmed, warmDesktop } = useStore();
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
    { id: 'paper', name: 'White paper', accent: '#111113', bg: '#ffffff' },
    { id: 'sand', name: 'Sand', accent: '#0f7a6c', bg: '#f7f5f0' },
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
    onesphere: ideasCount,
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
    if (id === 'onesphere') { navigate('ideas'); return; }
    navigate(id);
  };
  const activeTask = agent.tasks.find(t => t.status === 'waiting_approval' || t.status === 'waiting_input') || agent.tasks.find(t => t.status === 'running');
  const status = activeTask ? (activeTask.status === 'waiting_approval' ? `Ready to review - ${activeTask.title}` : activeTask.status === 'waiting_input' ? `Needs your input - ${activeTask.title}` : activeTask.title) : 'Here when you need me';
  const activeThreads = useMemo(() => threads.filter(t => !t.main && !t.archived), [threads]);
  const desktopConnected = workspace.browsers.some((b: any) => b.mode === 'desktop' && b.status !== 'closed' && b.status !== 'error');
  const browserConnected = workspace.browsers.some((b: any) => b.mode !== 'desktop' && b.status !== 'closed' && b.status !== 'error');
  const modeReady = computeMode === 'desktop' ? true : browserConnected;
  const modeLabel = computeMode === 'desktop' ? 'Computer ready' : 'Browser ready';
  const archived = useMemo(() => threads.filter(t => !t.main && t.archived), [threads]);
  const onesphereActive = onesphereSectionIds.has(section);
  const page = onesphereActive ? pages.onesphere : pages[section];
  const isActive = (id: Section) => section === id
    || (id === 'apps' && ['mail', 'calendar', 'connections'].includes(section))
    || (id === 'library' && section === 'files')
    || (id === 'onesphere' && onesphereActive);
  const openThread = (id: string) => { setThreadId(id); navigate('chat'); setMenuOpen(false); };
  const threadName = threadId === 'main' ? 'Main chat' : threads.find(t => t.id === threadId)?.name || 'Side chat';

  const bell = <IconBtn icon={Bell} label={`Notifications, ${pending} unread or pending`} onClick={() => open({ type: 'notifications' })}>{pending > 0 && <span className="badge-dot" />}</IconBtn>;
  const computeControls = <div className="compute-controls" style={{display:'flex',flexDirection:'column',gap:8,alignItems:'center',justifyContent:'center',width:'100%'}}>
    <button className="computer-pill" style={{justifyContent:'center',minHeight:34,padding:'6px 14px'}} onPointerDown={warmDesktop} onMouseEnter={warmDesktop} onFocus={warmDesktop} onClick={() => { warmDesktop(); setComputerTab('Desktop'); navigate('computer'); open({ type:'computer' }); }}><span className="row" style={{gap:8}}><Monitor size={14} />{modeLabel}</span><span className={`dot ${modeReady ? '' : 'off'}`} /></button>
    <div className="compute-switch" role="group" aria-label="Compute mode" style={{display:'inline-flex',gap:4,padding:3,borderRadius:999,background:'var(--surface-2)',border:'1px solid var(--line)'}}>
      <button type="button" className={`compute-switch-btn ${computeMode === 'desktop' ? 'active' : ''}`} style={{minHeight:28,padding:'4px 12px',border:0,borderRadius:999,background: computeMode === 'desktop' ? 'var(--surface)' : 'transparent',color: computeMode === 'desktop' ? 'var(--text)' : 'var(--muted)',fontSize:11,fontWeight:700,cursor:'pointer',boxShadow: computeMode === 'desktop' ? 'var(--shadow-sm, 0 1px 2px rgba(0,0,0,.08))' : 'none'}} onPointerDown={warmDesktop} onMouseEnter={warmDesktop} onFocus={warmDesktop} onClick={() => { warmDesktop(); setComputeMode('desktop'); }}>Computer</button>
      <button type="button" className={`compute-switch-btn ${computeMode === 'browser' ? 'active' : ''}`} style={{minHeight:28,padding:'4px 12px',border:0,borderRadius:999,background: computeMode === 'browser' ? 'var(--surface)' : 'transparent',color: computeMode === 'browser' ? 'var(--text)' : 'var(--muted)',fontSize:11,fontWeight:700,cursor:'pointer',boxShadow: computeMode === 'browser' ? 'var(--shadow-sm, 0 1px 2px rgba(0,0,0,.08))' : 'none'}} onClick={() => setComputeMode('browser')}>Browser</button>
    </div>
  </div>;

  if (authRequired && shellReady) return <SignInScreen />;

  return <div className="app-shell">
    {/* Sidebar on wide screens: the same destinations and side chats as the original menu */}
    <aside className="sidebar proto-sidebar" aria-label="Main navigation">
      <div className="proto-brand"><div className="proto-brandmark">h</div><div className="proto-brandname">helm<span>ui</span></div></div>
      <button className="proto-workspace-switch" onClick={() => navigate('re-overview')}>
        <div className="proto-ws-left"><div className="proto-ws-icon">⌂</div><div><div className="proto-eyebrow">Workspace</div><div className="proto-ws-title">Professional · Real Estate</div></div></div><span style={{color:'var(--muted)'}}>⌄</span>
      </button>

      <div className="proto-navgroup">
        <div className="proto-navlabel">Main workspace</div>
        {[
          { id: 'chat' as Section, label: 'Chat', icon: '◉', count: 0 },
          { id: 'activity' as Section, label: 'Activity', icon: '◷', count: activityCount },
          { id: 'workflow' as Section, label: 'Workflow', icon: '⌘', count: 0 },
          { id: 'onesphere' as Section, label: 'OneSphere', icon: '⌂', count: 0 },
          { id: 'apps' as Section, label: 'Apps / Connectors', icon: '▢', count: 0 },
          { id: 'computer' as Section, label: 'Computer', icon: '▣', count: 0 },
        ].map(item => {
          const active = isActive(item.id) || (item.id === 'onesphere' && onesphereActive);
          return <button key={item.id} className={`proto-navitem ${active ? 'active' : ''}`} data-page={item.id} onClick={() => handleNav(item.id)}>
            <span className="proto-navicon">{item.icon}</span>{item.label}{item.count > 0 && <span className="proto-navcount">{item.count}</span>}
          </button>;
        })}
        <button className={`proto-navitem ${sideChatsOpen ? 'active' : ''}`} onClick={() => setSideChatsOpen(o => !o)} aria-expanded={sideChatsOpen} style={{marginTop:2}}>
          <span className="proto-navicon">◎</span>Side chats{activeThreads.length > 0 && <span className="proto-navcount">{activeThreads.length}</span>}
        </button>
        {sideChatsOpen && <div style={{padding:'4px 0 2px 10px', display:'flex', flexDirection:'column', gap:2}}>
          <button className="proto-navitem" onClick={() => { void newThread(); }} style={{fontSize:12,padding:'7px 10px'}}><span className="proto-navicon">＋</span>New side chat</button>
          {activeThreads.slice(0,6).map(t => <button key={t.id} className={`proto-navitem ${section==='chat' && threadId===t.id ? 'active' : ''}`} onClick={() => openThread(t.id)} style={{fontSize:12,padding:'7px 10px'}}><span className="proto-navicon">·</span><span className="truncate" style={{textAlign:'left'}}>{t.name || 'Untitled'}</span></button>)}
        </div>}
      </div>

      <div className="proto-navgroup">
        <div className="proto-navlabel">Professional · Real Estate</div>
        {[
          { id: 're-overview' as Section, label: 'Overview', icon: '▦' },
          { id: 're-leads' as Section, label: 'Leads & Clients', icon: '♙' },
          { id: 're-properties' as Section, label: 'Properties', icon: '⌂' },
          { id: 're-deals' as Section, label: 'Deals & Sales', icon: '◇' },
          { id: 're-marketing' as Section, label: 'Marketing', icon: '✳' },
          { id: 're-workflows' as Section, label: 'Workflows', icon: '⌘' },
          { id: 're-calendar' as Section, label: 'Calendar & Visits', icon: '▣' },
          { id: 're-team' as Section, label: 'Team & Partners', icon: '♧' },
          { id: 're-documents' as Section, label: 'Documents', icon: '▤' },
          { id: 're-reports' as Section, label: 'Reports & Finance', icon: '▥' },
        ].map(item => {
          const active = section === item.id;
          return <button key={item.id} className={`proto-navitem sub ${active ? 'active' : ''}`} data-tab={item.label} onClick={() => navigate(item.id)}>
            <span className="proto-navicon">{item.icon}</span>{item.label}
          </button>;
        })}
      </div>

      <div className="proto-sidebar-bottom">
        <div className="proto-compute">
          <div><strong>Computer mode</strong><small>{computeMode === 'desktop' ? 'Desktop' : 'Browser'} · {modeReady ? 'Ready' : 'Offline'}</small></div>
          <button className={`proto-toggle ${modeReady ? 'on' : ''}`} aria-label="Toggle compute mode" onClick={() => { warmDesktop(); setComputeMode(computeMode === 'desktop' ? 'browser' : 'desktop'); }}><span className="proto-toggle-knob" /></button>
        </div>
        <button className="proto-profile" onClick={() => navigate('memory')} aria-label="Open settings and identity">
          <div className="proto-avatar">{(workspace.profile.name || 'T K').split(/\s+/).filter(Boolean).slice(0,2).map(p=>p[0]).join('').toUpperCase()}</div>
          <div className="proto-profile-copy"><strong>Personal workspace</strong><small>Settings & identity</small></div>
          <span style={{marginLeft:'auto',color:'#9ba19c'}}>•••</span>
        </button>
      </div>
    </aside>

    <main className="main">
      <div className="main-inner">
        <header className="topbar">
          {!device.isDesktop && <button className="proto-iconbutton" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={16} /></button>}
          <div className="topbar-crumb">
            <span>{onesphereActive && professionalSectionIds.has(section) ? 'OneSphere' : (section === 'chat' ? 'Helm' : 'Workspace')}</span>
            <span className="topbar-crumb-sep">›</span>
            <strong>{onesphereActive && professionalSectionIds.has(section) ? `Real Estate · ${pages[section]?.title || 'Overview'}` : (section === 'chat' ? threadName : page?.title)}</strong>
          </div>
          <div className="topbar-actions">
            <span className="topbar-datepill">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <button className="proto-iconbutton" title="Notifications" aria-label={`Notifications, ${pending} unread or pending`} onClick={() => open({ type: 'notifications' })}><Bell size={16} />{pending > 0 && <span className="badge-dot" />}</button>
            <button className="proto-iconbutton" title="Theme" aria-label="Appearance" aria-expanded={themeOpen && themeAnchor === 'topbar'} onClick={() => openTheme('topbar')}><Palette size={16} /></button>
            <button className="proto-primary" onClick={() => open({ type: 'delegate' })}>＋ New task</button>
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
          {page && <div className={`page-scroll ${onesphereActive && professionalSectionIds.has(section) ? 'page-scroll-re' : ''}`} key={onesphereActive ? 'onesphere' : section}>
            {! (onesphereActive && professionalSectionIds.has(section)) && !['workflow'].includes(section) && <div className="page-head"><h1 className="page-title">{page.title}</h1><p className="page-subtitle">{page.subtitle}</p></div>}
            <AgentStatus />
            {onesphereActive ? <OneSphereScreen tab={section} onTab={navigate} onOpenActivity={() => navigate('activity')} /> : (page.Screen ? <page.Screen /> : null)}
          </div>}
        </div>
      </div>

      <nav className="proto-mobilebar" aria-label="Main navigation">
        {[
          { id: 'chat' as Section, icon: '◉', label: 'Chat' },
          { id: 'activity' as Section, icon: '◷', label: 'Activity' },
          { id: 'workflow' as Section, icon: '⌘', label: 'Workflow' },
          { id: 'onesphere' as Section, icon: '⌂', label: 'Workspace' },
        ].map(item => <button key={item.id} data-mobile={item.id} className={isActive(item.id) || (item.id === 'onesphere' && onesphereActive) ? 'active' : ''} aria-current={isActive(item.id) ? 'page' : undefined} onClick={() => handleNav(item.id)}>
          <span>{item.icon}</span>{item.label}
        </button>)}
      </nav>
    </main>

    {toast && <div className="toast" role="status"><div className="toast-inner"><Check size={16} /><div className="grow">{toast}</div><button onClick={() => notify('')} aria-label="Dismiss notification"><X size={16} /></button></div></div>}

    {menuOpen && <Sheet title={agent.identity.name} subtitle={workspace.mode === 'sample' ? 'Your workspace' : workspace.profile.name} onClose={() => setMenuOpen(false)}>
      <div className="stack">
        <Card className="tint"><div className="strong" style={{ marginBottom: 4 }}>Main chat</div><div className="muted" style={{ marginBottom: 12 }}>Your ongoing conversation</div><Btn small primary onClick={() => openThread('main')}>Open main chat</Btn></Card>
        <div className="row" style={{gap:8, flexWrap:'wrap'}}>
          <Btn small ghost onClick={() => { navigate('apps'); setMenuOpen(false); }}>Apps</Btn>
          <Btn small ghost onClick={() => { navigate('computer'); setMenuOpen(false); }}>Computer</Btn>
          <Btn small ghost onClick={() => { navigate('library'); setMenuOpen(false); }}>Library</Btn>
          <Btn small ghost onClick={() => { navigate('memory'); setMenuOpen(false); }}>Identity</Btn>
        </div>
        <div className="h3">Real Estate</div>
        <div className="row" style={{gap:8, flexWrap:'wrap'}}>
          {professionalTabs.filter(t => t.id !== 'memory').map(t => <Btn key={t.id} small ghost onClick={() => { navigate(t.id); setMenuOpen(false); }}>{t.label}</Btn>)}
        </div>
        <Btn soft icon={Plus} onClick={() => { void newThread(); setMenuOpen(false); }}>New side chat</Btn>
        <div className="h3">Side chats</div>
        {activeThreads.map(t => <Card key={t.id} style={{ padding: 14 }}><div className="stack tight">
          <button style={{ border: 0, background: 'none', textAlign: 'left', fontWeight: threadId === t.id ? 700 : 500, padding: 0 }} onClick={() => openThread(t.id)}>{t.name || 'Untitled conversation'}</button>
          {renaming === t.id
            ? <div className="row"><input className="input" value={renameValue} onChange={e => setRenameValue(e.target.value)} /><Btn small primary onClick={() => { renameThread(t.id, renameValue || t.name); setRenaming(null); }}>Save</Btn></div>
            : <div className="row" style={{gap:6,flexWrap:'wrap'}}><Btn small onClick={() => { setRenaming(t.id); setRenameValue(t.name); }}>Rename</Btn><Btn small onClick={() => archiveThread(t.id, true)}>Archive</Btn><Btn small danger onClick={() => { if (confirm('Remove this conversation permanently?')) void deleteThread(t.id); }}>Remove</Btn></div>}
        </div></Card>)}
        {!activeThreads.length && <div className="muted">Keep a separate topic here. Your main chat is always available.</div>}
        {!!archived.length && <><div className="h3">Archived</div>{archived.slice(0, 30).map(t => <Card key={t.id} style={{ padding: 14 }}><div className="between" style={{gap:8}}><div className="truncate" style={{minWidth:0}}>{t.name || 'Untitled conversation'}</div><div className="row" style={{gap:6,flexWrap:'nowrap'}}><Btn small onClick={() => archiveThread(t.id, false)}>Restore</Btn><Btn small danger onClick={() => { if (confirm('Delete this chat permanently?')) void deleteThread(t.id); }}>Delete</Btn></div></div></Card>)}{archived.length > 30 && <div className="small muted">Showing 30 of {archived.length} archived chats.</div>}</>}
        <div className="divider" />
        <Btn small onClick={() => notify('Workspace refreshed.')}>Refresh workspace</Btn>
      </div>
    </Sheet>}

    {detail && <Details />}
  </div>;
}


