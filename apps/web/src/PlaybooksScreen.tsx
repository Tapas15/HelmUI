// @ts-nocheck
import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { api, type PlaybookDto, type PlaybookStepDto } from './api';
import { Btn, Card, Empty, ErrorNotice, Field } from './ui';

const kinds: PlaybookStepDto['kind'][] = ['desktop','browser','api','script','file','condition','approval'];
const emptyStep = (n:number): PlaybookStepDto => ({ id: `step_${n}`, kind: 'desktop', title: '', inputs:{}, dependsOn:[], successCriteria:'', errorPolicy:'fail', requiresApproval:false, evidence:[] });

export default function PlaybooksScreen() {
  const [items, setItems] = useState<PlaybookDto[]>([]);
  const [name, setName] = useState(''); const [desc, setDesc] = useState('');
  const [steps, setSteps] = useState<PlaybookStepDto[]>([emptyStep(1)]);
  const [sel, setSel] = useState<PlaybookDto|null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  const load = async () => { try { const r = await api.get<{playbooks:PlaybookDto[]}>('/v1/playbooks'); setItems(r.playbooks||[]); } catch(e:any){ setErr(e?.message||'Failed to load playbooks'); } };
  useEffect(() => { void load(); }, []);

  const pick = async (p:PlaybookDto) => {
    try {
      setErr(''); setSel(p); setName(p.name); setDesc(p.description||'');
      const full = await api.get<{playbook:PlaybookDto}>(`/v1/playbooks/${p.id}`);
      const latest = full.playbook?.latest;
      setSel(full.playbook); setName(full.playbook.name); setDesc(full.playbook.description||'');
      setSteps(latest?.steps?.length ? latest.steps : [emptyStep(1)]);
    } catch(e:any){ setErr(e?.message||'Failed to load playbook'); }
  };

  const saveNew = async () => { if (!name.trim()) return; setBusy(true); setErr(''); try { const clean = steps.filter(s=>s.title.trim()).map((s,i)=>({ ...s, id:s.id||`step_${i+1}` })); await api.post('/v1/playbooks', { name:name.trim(), description:desc, steps:clean }); setName(''); setDesc(''); setSteps([emptyStep(1)]); setSel(null); await load(); } catch(e:any){ setErr(e?.message||'Save failed'); } finally { setBusy(false); } };

  const saveVersion = async () => { if (!sel || !name.trim()) return; setBusy(true); setErr(''); try { const clean = steps.filter(s=>s.title.trim()).map((s,i)=>({ ...s, id:s.id||`step_${i+1}` })); if (!clean.length) throw new Error('Add at least one step title'); await api.patch(`/v1/playbooks/${sel.id}`, { name:name.trim(), description:desc }); await api.post(`/v1/playbooks/${sel.id}/versions`, { name:name.trim(), description:desc, steps:clean }); await load(); await pick(sel); } catch(e:any){ setErr(e?.message||'Save failed'); } finally { setBusy(false); } };

  const remove = async (id:string) => { if (!window.confirm('Delete playbook?')) return; setBusy(true); setErr(''); try { await api.delete(`/v1/playbooks/${id}`); if (sel?.id===id) { setSel(null); setName(''); setDesc(''); setSteps([emptyStep(1)]); } await load(); } catch(e:any){ setErr(e?.message||'Delete failed'); } finally { setBusy(false); } };

  const setStep = (i:number, patch:Partial<PlaybookStepDto>) => setSteps(ss => ss.map((s,idx)=> idx===i ? { ...s, ...patch } : s));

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
            {sel && <div className="small muted">Editing {sel.name} (saving creates a new version)</div>}
          </div>
        </div>
      </div>
    </Card>
  </div>;
}
