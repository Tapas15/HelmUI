// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import { Play, Plus, RefreshCw, Save, Square, Trash2 } from 'lucide-react';
import { api, type PlaybookDto, type PlaybookStepDto, type WorkflowRunDto } from './api';
import { Btn, Card, Empty, ErrorNotice, Field } from './ui';

const kinds: PlaybookStepDto['kind'][] = ['desktop','browser','api','script','file','condition','approval'];
const emptyStep = (n:number): PlaybookStepDto => ({ id: `step_${n}`, kind: 'desktop', title: '', inputs:{}, dependsOn:[], successCriteria:'', errorPolicy:'fail', requiresApproval:false, evidence:[] });
const pill = (tone: string, text: string) => {
  const color = tone === 'good' ? '#16a34a' : tone === 'bad' ? '#dc2626' : tone === 'warn' ? '#ca8a04' : '#6b7280';
  return <span style={{fontSize:'11px',fontWeight:600,color:'#fff',background:color,borderRadius:'999px',padding:'2px 8px'}}>{text}</span>;
};

export default function PlaybooksScreen() {
  const [items, setItems] = useState<PlaybookDto[]>([]);
  const [name, setName] = useState(''); const [desc, setDesc] = useState('');
  const [steps, setSteps] = useState<PlaybookStepDto[]>([emptyStep(1)]);
  const [sel, setSel] = useState<PlaybookDto|null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState<WorkflowRunDto[]>([]);
  const [activeRun, setActiveRun] = useState<WorkflowRunDto|null>(null);
  const [runEvents, setRunEvents] = useState<any[]>([]);
  const esRef = useRef<EventSource|null>(null);

  const load = async () => { try { const r = await api.get<{playbooks:PlaybookDto[]}>('/v1/playbooks'); setItems(r.playbooks||[]); } catch(e:any){ setErr(e?.message||'Failed to load playbooks'); } };
  useEffect(() => { void load(); }, []);

  const loadRuns = async (playbookId: string) => {
    try { const r = await api.get<{runs:WorkflowRunDto[]}>(`/v1/playbooks/${playbookId}/runs`); setRuns(r.runs || []); } catch(e:any){ setErr(e?.message||'Failed to load runs'); }
  };
  const loadRun = async (id: string) => {
    try { const r = await api.get<{run:WorkflowRunDto}>(`/v1/workflow-runs/${id}`); setActiveRun(r.run); } catch(e:any){ setErr(e?.message||'Failed to load run'); }
  };
  useEffect(() => () => { try { esRef.current?.close(); } catch {} }, []);
  const watchRun = (id: string) => {
    try { esRef.current?.close(); } catch {}
    setRunEvents([]);
    const es = new EventSource(`/v1/workflow-runs/${id}/events`);
    esRef.current = es;
    es.onmessage = (ev) => { try { const data = JSON.parse(ev.data); setRunEvents((prev) => [...prev.slice(-99), data]); } catch {} };
    es.addEventListener('done', () => { void loadRun(id); if (sel?.id) void loadRuns(sel.id); });
    es.onerror = () => { /* browser retries; keep */ };
  };

  const pick = async (p:PlaybookDto) => {
    try {
      setErr(''); setSel(p); setName(p.name); setDesc(p.description||'');
      const full = await api.get<{playbook:PlaybookDto}>(`/v1/playbooks/${p.id}`);
      const latest = full.playbook?.latest;
      setSel(full.playbook); setName(full.playbook.name); setDesc(full.playbook.description||'');
      setSteps(latest?.steps?.length ? latest.steps : [emptyStep(1)]);
      setActiveRun(null); setRunEvents([]);
      await loadRuns(p.id);
    } catch(e:any){ setErr(e?.message||'Failed to load playbook'); }
  };

  const saveNew = async () => { if (!name.trim()) return; setBusy(true); setErr(''); try { const clean = steps.filter(s=>s.title.trim()).map((s,i)=>({ ...s, id:s.id||`step_${i+1}` })); await api.post('/v1/playbooks', { name:name.trim(), description:desc, steps:clean }); setName(''); setDesc(''); setSteps([emptyStep(1)]); setSel(null); await load(); } catch(e:any){ setErr(e?.message||'Save failed'); } finally { setBusy(false); } };

  const saveVersion = async () => { if (!sel || !name.trim()) return; setBusy(true); setErr(''); try { const clean = steps.filter(s=>s.title.trim()).map((s,i)=>({ ...s, id:s.id||`step_${i+1}` })); if (!clean.length) throw new Error('Add at least one step title'); await api.patch(`/v1/playbooks/${sel.id}`, { name:name.trim(), description:desc }); await api.post(`/v1/playbooks/${sel.id}/versions`, { name:name.trim(), description:desc, steps:clean }); await load(); await pick(sel); } catch(e:any){ setErr(e?.message||'Save failed'); } finally { setBusy(false); } };

  const remove = async (id:string) => { if (!window.confirm('Delete playbook?')) return; setBusy(true); setErr(''); try { await api.delete(`/v1/playbooks/${id}`); if (sel?.id===id) { setSel(null); setName(''); setDesc(''); setSteps([emptyStep(1)]); setRuns([]); setActiveRun(null); setRunEvents([]); try { esRef.current?.close(); } catch {} } await load(); } catch(e:any){ setErr(e?.message||'Delete failed'); } finally { setBusy(false); } };

  const setStep = (i:number, patch:Partial<PlaybookStepDto>) => setSteps(ss => ss.map((s,idx)=> idx===i ? { ...s, ...patch } : s));

  const runPlaybook = async () => {
    if (!sel) return; setBusy(true); setErr('');
    try {
      const r = await api.post<{run:WorkflowRunDto}>(`/v1/playbooks/${sel.id}/runs`, { input: { source: 'web-ui' } });
      setActiveRun(r.run); watchRun(r.run.id); await loadRuns(sel.id);
    } catch(e:any){ setErr(e?.message||'Run failed'); } finally { setBusy(false); }
  };
  const cancelRun = async () => {
    if (!activeRun) return; setBusy(true); setErr('');
    try { const r = await api.post<{run:WorkflowRunDto}>(`/v1/workflow-runs/${activeRun.id}/cancel`, {}); setActiveRun(r.run); if (sel?.id) await loadRuns(sel.id); } catch(e:any){ setErr(e?.message||'Cancel failed'); } finally { setBusy(false); }
  };

  return <div className="stack">
    <Card style={{padding:20,display:'flex',flexDirection:'column',gap:12}}>
      <div className="between" style={{gap:12,flexWrap:'wrap'}}><div><div style={{fontWeight:700,fontSize:16}}>Playbooks</div><div className="muted">One playbook for visual (desktop/browser) and non-visual (api/script/file/condition/approval) steps.</div></div><Btn small onClick={()=>{ setSel(null); setName(''); setDesc(''); setSteps([emptyStep(1)]); }}>New</Btn></div>
      <ErrorNotice error={err} />
      <div className="two-col" style={{alignItems:'start'}}>
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          <div className="label">Saved playbooks</div>
          {items.length ? items.map(p => <div key={p.id} className="list-row" role="button" tabIndex={0} style={{width:'100%',textAlign:'left',background:sel?.id===p.id?'var(--accent-soft)':'transparent',border:'1px solid var(--line)',borderRadius:12,padding:12,cursor:'pointer',display:'flex',gap:8,alignItems:'center'}} onClick={()=>void pick(p)} onKeyDown={(e)=>{ if(e.key==='Enter'||e.key===' ') { e.preventDefault(); void pick(p); } }}><div style={{flex:1,minWidth:0}}><div style={{fontWeight:600}}>{p.name}</div><div className="small">{p.latestVersion ? `v${p.latestVersion}` : 'no version'} · {(p.latest?.steps||[]).length || 0} steps</div></div><Btn small ghost icon={Trash2} onClick={(e:any)=>{ e.stopPropagation(); void remove(p.id); }}>Delete</Btn></div>) : <Empty icon={Plus} title="No playbooks yet" detail="Create a playbook with visual and backend steps." />}
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          <Field label="Name" value={name} onChange={(e:any)=>setName(e.target.value)} placeholder="e.g. Open app and report" />
          <Field label="Description" value={desc} onChange={(e:any)=>setDesc(e.target.value)} placeholder="What this playbook does" />
          <div className="between"><div className="label">Steps</div><Btn small icon={Plus} onClick={()=>setSteps(ss=>[...ss, emptyStep(ss.length+1)])}>Add step</Btn></div>
          {steps.map((s,i)=><div key={i} style={{border:'1px solid var(--line)',borderRadius:12,padding:10,display:'flex',flexDirection:'column',gap:8}}>
            <div className="row" style={{gap:8}}>
              <select className="input" aria-label="Step kind" value={s.kind} onChange={e=>setStep(i,{kind:e.target.value as any})} style={{maxWidth:160}}>{kinds.map(k=><option key={k} value={k}>{k}</option>)}</select>
              <input className="input" aria-label="Step title" value={s.title} onChange={e=>setStep(i,{title:e.target.value})} placeholder="Step title" style={{flex:1}} />
              <Btn small ghost icon={Trash2} onClick={()=>setSteps(ss=>ss.filter((_,idx)=>idx!==i))}> </Btn>
            </div>
            <div className="small muted">{s.kind==='desktop'||s.kind==='browser' ? 'Visual step (uses desktop/browser session evidence).' : 'Non-visual/backend step (no fake desktop).'}</div>
          </div>)}
          <div className="row" style={{gap:8,flexWrap:'wrap'}}>
            {sel ? <Btn primary icon={Save} disabled={busy} onClick={()=>void saveVersion()}>Save version</Btn> : <Btn primary icon={Save} disabled={busy} onClick={()=>void saveNew()}>Create playbook</Btn>}
            {sel && <Btn icon={Play} disabled={busy || !sel.latestVersion} onClick={()=>void runPlaybook()}>Run</Btn>}
            {sel && <Btn ghost icon={RefreshCw} disabled={busy} onClick={()=>void loadRuns(sel.id)}>Refresh runs</Btn>}
            {sel && <div className="small muted">Editing {sel.name} (saving creates a new version)</div>}
          </div>
          {sel && <div style={{display:'flex',flexDirection:'column',gap:8,marginTop:8}}>
            <div className="label">Run history</div>
            {runs.length ? runs.map(r => <div key={r.id} className="list-row" role="button" tabIndex={0} style={{padding:10,border:'1px solid var(--line)',borderRadius:10,cursor:'pointer',background:activeRun?.id===r.id?'var(--accent-soft)':'transparent'}} onClick={()=>{ void loadRun(r.id); watchRun(r.id); }} onKeyDown={(e)=>{ if(e.key==='Enter'||e.key===' ') { e.preventDefault(); void loadRun(r.id); watchRun(r.id); } }}>
              <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center'}}><div style={{fontWeight:600}}>{r.id}</div>{pill(r.status==='succeeded'?'good':r.status==='failed'?'bad':r.status==='waiting_approval'?'warn':'neutral', r.status)}</div>
              <div className="small muted">v{r.playbookVersion} · {new Date(r.createdAt).toLocaleString()}</div>
            </div>) : <div className="small muted">No runs yet.</div>}
            {activeRun && <div style={{border:'1px solid var(--line)',borderRadius:12,padding:12,display:'flex',flexDirection:'column',gap:8}}>
              <div className="between" style={{gap:8}}><div style={{fontWeight:600}}>Run timeline</div><div className="row" style={{gap:8}}>{pill(activeRun.status==='succeeded'?'good':activeRun.status==='failed'?'bad':activeRun.status==='waiting_approval'?'warn':'neutral', activeRun.status)}{(activeRun.status==='running'||activeRun.status==='queued'||activeRun.status==='waiting_approval') && <Btn small ghost icon={Square} disabled={busy} onClick={()=>void cancelRun()}>Cancel</Btn>}</div></div>
              <div className="small muted">Run: {activeRun.id}{activeRun.error ? ` · ${activeRun.error}` : ''}</div>
              {(activeRun.stepStates||[]).map((s:any)=><div key={s.id} style={{padding:'8px 0',borderTop:'1px solid var(--line)'}}>
                <div style={{display:'flex',justifyContent:'space-between',gap:8}}><div><span style={{fontWeight:600}}>{s.title}</span> <span className="small muted">({s.kind})</span></div>{pill(s.status==='succeeded'?'good':s.status==='failed'?'bad':s.status==='waiting_approval'?'warn':'neutral', s.status)}</div>
                {s.error && <div className="small" style={{color:'var(--danger)'}}>{s.error}</div>}
                {s.output && <pre className="small muted" style={{margin:'6px 0 0',whiteSpace:'pre-wrap'}}>{JSON.stringify(s.output).slice(0,400)}</pre>}
              </div>)}
              {runEvents.length > 0 && <details><summary className="small muted">Live events ({runEvents.length})</summary><pre className="small muted" style={{margin:'6px 0 0',whiteSpace:'pre-wrap',maxHeight:180,overflow:'auto'}}>{runEvents.map(e=>`${e.seq} ${e.event}${e.stepId?` [${e.stepId}]`:''}`).join('\n')}</pre></details>}
            </div>}
          </div>}
        </div>
      </div>
    </Card>
  </div>;
}





