import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Plus, Square, X } from 'lucide-react';
import { useStore } from './store';
import { Btn, Card, CheckRow, ErrorNotice } from './ui';
import { AssistantMarkdown } from './markdown';
import { statusLabel } from './utils';
import type { ChatCard, ChoicePanel } from './types';

function TaskCardInline({ taskId }: { taskId: string }) {
  const { agent, open } = useStore();
  const task = agent.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  return (
    <Card style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="between"><div style={{ fontWeight: 600 }}>{task.title}</div><span className="chip">{statusLabel(task.status)}</span></div>
      <div className="muted">{task.result || task.prompt}</div>
      <Btn small onClick={() => open({ type: 'task', taskId })}>View task</Btn>
    </Card>
  );
}
function BrowserCardInline({ browserId }: { browserId: string }) {
  const { workspace, open } = useStore();
  const b = workspace.browsers.find((x) => x.id === browserId) || workspace.browsers[0];
  if (!b) return null;
  return (
    <div className="thread-card">
      <div className="row"><div className="link-icon" style={{ width: 36, height: 36, borderRadius: 9 }}><FileText size={18} /></div><div><div style={{ fontWeight: 600 }}>Browser</div><div className="small">{b.title}</div></div></div>
      <div style={{ background: '#fff', borderRadius: 12, padding: 24, textAlign: 'center', color: '#697176' }}>{b.url}</div>
      <Btn small onClick={() => open({ type: 'browser', browser: b })}>Take control</Btn>
    </div>
  );
}
function FileCardInline({ fileId }: { fileId: string }) {
  const { workspace, open } = useStore();
  const f = workspace.files.find((x) => x.id === fileId);
  if (!f) return null;
  return (
    <button className="card file-card" onClick={() => open({ type: 'file', file: f })}>
      <div className="file-preview"><div className="file-paper"><div className="row" style={{ gap: 5, marginBottom: 15 }}><FileText size={13} color="#1473c8" /><span style={{ fontSize: 7, color: '#1473c8' }}>DOCUMENT</span></div><div className="file-lines"><span style={{ width: '100%', background: '#a4bed0' }} /><span style={{ width: '75%' }} /><span style={{ width: '90%' }} /><span style={{ width: '95%' }} /><span style={{ width: '60%' }} /></div></div></div>
      <div style={{ padding: 21 }}><div style={{ fontWeight: 600 }}>{f.name}</div><div className="small">{f.pageCount} pages · PDF</div></div>
    </button>
  );
}
function ArtifactCardInline({ artifactId }: { artifactId: string }) {
  const { agent } = useStore();
  const a = agent.artifacts.find((x) => x.id === artifactId);
  if (!a) return null;
  const highlights = Array.isArray((a.data as any).highlights) ? ((a.data as any).highlights as string[]) : [];
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="between"><div style={{ fontWeight: 600 }}>{a.title}</div><span className="chip">{statusLabel(a.kind)}</span></div>
      <div className="muted">{a.summary}</div>
      {highlights.length > 0 && <ul style={{ margin: 0, paddingLeft: 18 }}>{highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>}
    </Card>
  );
}
function Choices({ panel, messageId }: { panel: ChoicePanel; messageId: string }) {
  const { chooseOption, threadId } = useStore();
  const disabled = !!panel.selectedId;
  return (
    <Card style={{ maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 13 }}>
      <div><div style={{ fontWeight: 600, fontSize: 16 }}>{panel.title}</div><div className="small">{panel.mode === 'sample' ? 'Sample · scripted decisions' : 'Live · model decisions'}</div>{panel.selectedId && <div className="small">Choice submitted</div>}</div>
      {panel.type === 'clarification' ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{panel.options.map((o) => <Btn key={o.id} small primary disabled={disabled} onClick={() => chooseOption(threadId, messageId, o.id)}>{o.label}</Btn>)}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {panel.options.map((o) => (
            <div key={o.id} style={{ background: '#f6f7f8', borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 600 }}>{o.label}</div>
              {o.details.length > 0 && <div className="muted">{o.details.map((d) => `• ${d}`).join('\n')}</div>}
              {o.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: '#1473c8' }}>{s.title}</a>)}
              <Btn small primary disabled={disabled} onClick={() => chooseOption(threadId, messageId, o.id)}>Choose this option</Btn>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
function CardView({ card, messageId }: { card: ChatCard; messageId: string }) {
  if (card.type === 'task') return <TaskCardInline taskId={card.taskId} />;
  if (card.type === 'browser') return <BrowserCardInline browserId={card.browserId} />;
  if (card.type === 'file') return <FileCardInline fileId={card.fileId} />;
  if (card.type === 'artifact') return <ArtifactCardInline artifactId={card.artifactId} />;
  if (card.type === 'choices') return <Choices panel={card.panel} messageId={messageId} />;
  return null;
}

export default function ChatScreen() {
  const { threads, threadId, sendMessage, workspace, navigate } = useStore();
  const thread = threads.find((t) => t.id === threadId) || threads[0];
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const [picking, setPicking] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [away, setAway] = useState(false);
  const [busy, setBusy] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const visible = thread.messages.filter((m) => m.role === 'user' || m.role === 'assistant');

  useEffect(() => { if (!away) logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [thread.messages.length, away]);
  const onScroll = () => { const el = logRef.current; if (!el) return; setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 100); };

  function submit() {
    const text = draft.trim();
    if (!text || busy) return;
    const files = workspace.files.filter((f) => attachments.includes(f.id));
    const full = text + (files.length ? `\n\nAttached documents: ${files.map((f) => `${f.name} (artifact ID: ${f.id})`).join(', ')}` : '');
    setDraft(''); setAttachments([]); setPicking(false); setBusy(true);
    sendMessage(full);
    setTimeout(() => setBusy(false), 500);
  }

  return (
    <div className="chat">
      <div className="chat-log" ref={logRef} onScroll={onScroll}>
        {!visible.length ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 15, padding: '34px 0' }}>
            <div style={{ fontSize: 28, letterSpacing: -1, textAlign: 'center', maxWidth: 350 }}>A little help. A lot more room for life.</div>
            <div className="muted" style={{ maxWidth: 320, textAlign: 'center' }}>Tell me what’s on your mind. I can make a plan, work with your apps, and use my computer to help.</div>
            <div style={{ width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
              {[['Find cool things on Hacker News', 'Check out Hacker News for cool stuff'], ['Summarize copilotkit.ai', 'Summarize copilotkit.ai']].map(([label, prompt]) => <Btn key={label} onClick={() => sendMessage(prompt)}>{label}</Btn>)}
              <Btn onClick={() => navigate('goals')}>Keep an eye on a website</Btn>
            </div>
          </div>
        ) : visible.map((m) => (
          <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: m.role === 'user' ? 'flex-end' : 'flex-start', gap: 8 }}>
            <div className={`msg ${m.role}`}>{m.role === 'assistant' ? <AssistantMarkdown text={m.text} /> : m.text}</div>
            {m.cards?.map((c, i) => <div key={i} style={{ maxWidth: '95%', width: c.type === 'choices' || c.type === 'task' || c.type === 'artifact' ? '100%' : undefined }}><CardView card={c} messageId={m.id} /></div>)}
          </div>
        ))}
        {busy && <div className="msg assistant" style={{ width: 74 }}><div className="row" style={{ gap: 7 }}><span style={{ width: 8, height: 8, borderRadius: 4, background: '#697176', opacity: .4 }} /><span style={{ width: 8, height: 8, borderRadius: 4, background: '#697176', opacity: .75 }} /><span style={{ width: 8, height: 8, borderRadius: 4, background: '#697176', opacity: .5 }} /></div></div>}
      </div>
      {away && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}><Btn small icon={ArrowDown} onClick={() => { setAway(false); logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }); }}>Latest messages</Btn></div>}
      {picking && <Card style={{ marginBottom: 12, padding: 15 }}><div style={{ fontWeight: 600, marginBottom: 8 }}>Add a document</div><div style={{ maxHeight: 230, overflow: 'auto' }}>{workspace.files.length ? workspace.files.map((f) => <CheckRow key={f.id} label={f.name} checked={attachments.includes(f.id)} onChange={() => setAttachments((a) => a.includes(f.id) ? a.filter((x) => x !== f.id) : [...a, f.id])} />) : <div className="muted">Import a PDF in Files to use it in a conversation.</div>}</div><div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}><Btn small onClick={() => setPicking(false)}>Done</Btn></div></Card>}
      <div className={`composer ${focused ? 'focus' : ''}`}>
        {attachments.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap', padding: 9 }}>{workspace.files.filter((f) => attachments.includes(f.id)).map((f) => <button key={f.id} className="row" onClick={() => setAttachments((ids) => ids.filter((id) => id !== f.id))} style={{ gap: 7, maxWidth: '100%', background: '#edf7fd', border: 0, borderRadius: 16, padding: '8px 11px' }}><FileText size={14} color="#1473c8" /><span style={{ fontSize: 12, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span><X size={13} color="#697176" /></button>)}</div>}
        <div className="composer-row">
          <button className="icon-btn" aria-label="Attach a document" onClick={() => setPicking(!picking)} style={{ background: picking ? '#edf7fd' : 'transparent' }}><Plus size={24} /></button>
          <textarea aria-label="Message Helm" value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder="Message…" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} />
          <button className={`send-btn ${draft.trim() ? 'ready' : ''}`} aria-label={busy ? 'Stop reply' : 'Send message'} disabled={!draft.trim() && !busy} onClick={() => (busy ? setBusy(false) : submit())}>{busy ? <Square size={18} fill="#11191c" strokeWidth={0} /> : <ArrowUp size={25} strokeWidth={1.8} />}</button>
        </div>
      </div>
    </div>
  );
}
