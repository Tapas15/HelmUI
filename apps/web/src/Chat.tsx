import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Check, FileText, Plus, ShieldCheck, Sparkles, Square, X } from 'lucide-react';
import { useStore } from './store';
import { Btn, Card, CheckRow, Chip, Mascot } from './ui';
import { ContextPanel } from './Today';
import { useDevice } from './device';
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
      <div style={{ background:'var(--surface)', borderRadius: 12, padding: 24, textAlign: 'center', color: 'var(--muted)' }}>{b.url}</div>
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
      <div className="file-preview"><div className="file-paper"><div className="row" style={{ gap: 5, marginBottom: 15 }}><FileText size={13} color="var(--accent)" /><span style={{ fontSize: 7, color: 'var(--accent)' }}>DOCUMENT</span></div><div className="file-lines"><span style={{ width: '100%', background: '#a4bed0' }} /><span style={{ width: '75%' }} /><span style={{ width: '90%' }} /><span style={{ width: '95%' }} /><span style={{ width: '60%' }} /></div></div></div>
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
            <div key={o.id} style={{ background: 'var(--surface-2)', borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 600 }}>{o.label}</div>
              {o.details.length > 0 && <div className="muted">{o.details.map((d) => `• ${d}`).join('\n')}</div>}
              {o.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: 'var(--accent)' }}>{s.title}</a>)}
              <Btn small primary disabled={disabled} onClick={() => chooseOption(threadId, messageId, o.id)}>Choose this option</Btn>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
function ReviewCardInline({ actionId }: { actionId: string }) {
  const { workspace, open, decideAction } = useStore();
  const a = workspace.actions.find((x) => x.id === actionId);
  if (!a) return null;
  const d = a.data as any;
  const pending = a.status === 'awaiting_review';
  const isMail = a.kind === 'email.send';
  return (
    <div className="card review-card">
      <div className="between"><div className="row" style={{ gap: 8 }}><ShieldCheck size={16} color="var(--accent)" /><span className="strong">{isMail ? 'Email draft' : 'Calendar event'}</span></div><Chip tone={pending ? 'accent' : a.status === 'succeeded' ? 'success' : undefined}>{pending ? 'Needs approval' : a.status === 'succeeded' ? (isMail ? 'Sent' : 'Added') : statusLabel(a.status)}</Chip></div>
      {isMail ? <div className="review-body"><div className="small">To {(d.to || []).join(', ')}</div><div className="strong">{d.subject}</div><div className="review-text">{d.body}</div></div>
        : <div className="review-body"><div className="strong">{d.title}</div><div className="small">{new Date(d.start).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} – {new Date(d.end).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}{d.location ? ` · ${d.location}` : ''}</div></div>}
      {a.result && <div className="small" style={{ color: 'var(--success)' }}>{a.result}</div>}
      {pending && <div className="row wrap"><Btn small primary icon={Check} onClick={() => decideAction(a.id, 'approve')}>Approve</Btn><Btn small ghost onClick={() => open({ type: 'review', action: a })}>Review</Btn><Btn small onClick={() => decideAction(a.id, 'deny')}>Decline</Btn></div>}
    </div>
  );
}
function CardView({ card, messageId }: { card: ChatCard; messageId: string }) {
  if (card.type === 'review') return <ReviewCardInline actionId={card.actionId} />;
  if (card.type === 'task') return <TaskCardInline taskId={card.taskId} />;
  if (card.type === 'browser') return <BrowserCardInline browserId={card.browserId} />;
  if (card.type === 'file') return <FileCardInline fileId={card.fileId} />;
  if (card.type === 'artifact') return <ArtifactCardInline artifactId={card.artifactId} />;
  if (card.type === 'choices') return <Choices panel={card.panel} messageId={messageId} />;
  return null;
}

const SLASH = [
  { cmd: '/plan', label: 'Plan my day', prompt: 'Plan my day' },
  { cmd: '/inbox', label: 'Catch me up on email', prompt: 'Summarize my unread email' },
  { cmd: '/trip', label: 'Prepare the aquarium trip', prompt: 'Help me prepare the aquarium trip' },
  { cmd: '/web', label: 'Browse Hacker News', prompt: 'Check out Hacker News for cool stuff' },
  { cmd: '/summarize', label: 'Summarize a website', prompt: 'Summarize copilotkit.ai' },
];
const SUGGESTIONS = ['Plan my day', 'Prepare the aquarium trip', 'Summarize copilotkit.ai', 'Find cool things on Hacker News'];

export default function ChatScreen() {
  const { threads, threadId, sendMessage, workspace, agent, aiMode, aiLabel, aiBusy, stopReply } = useStore();
  const { isDesktop } = useDevice();
  const thread = threads.find((t) => t.id === threadId) || threads[0];
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const [picking, setPicking] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const visible = thread.messages.filter((m) => m.role === 'user' || m.role === 'assistant');
  const lastMsg = visible[visible.length - 1];
  const thinking = (busy && aiMode !== 'claude' && aiMode !== 'openai') || (aiBusy && !!lastMsg && lastMsg.role === 'assistant' && !lastMsg.text && !lastMsg.cards?.length);
  const slashMatches = useMemo(() => draft.startsWith('/') && !draft.includes(' ') ? SLASH.filter(s => s.cmd.startsWith(draft.toLowerCase())) : [], [draft]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [thread.messages.length, thinking, threadId]);
  useEffect(() => { setSlashIndex(0); }, [draft]);
  // Auto-grow the composer
  useEffect(() => { const el = inputRef.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; }, [draft]);

  function send(text: string) {
    const files = workspace.files.filter((f) => attachments.includes(f.id));
    const full = text + (files.length ? `\n\nAttached documents: ${files.map((f) => `${f.name} (artifact ID: ${f.id})`).join(', ')}` : '');
    setDraft(''); setAttachments([]); setPicking(false); setBusy(true);
    sendMessage(full);
    setTimeout(() => setBusy(false), 700);
  }
  function submit() {
    if (slashMatches.length) { send(slashMatches[slashIndex].prompt); return; }
    const text = draft.trim();
    if (!text || busy || aiBusy) return;
    send(text);
  }

  return (
    <div className="chat-layout">
      <div className="chat">
        <div className="chat-log" aria-live="polite">
          {visible.length <= 1 && (
            <div className="chat-empty">
              <Mascot size={72} variant={agent.identity.avatar || 'sky'} />
              <h2>A little help. A lot more room for life.</h2>
              <p className="muted" style={{ maxWidth: 380 }}>Tell me what’s on your mind. I can make a plan, work with your apps, and use my computer — and I’ll always ask before acting for you.</p>
              <p className="small">Tip: type <span className="kbd">/</span> for shortcuts</p>
            </div>
          )}
          {visible.length > 1 && visible.filter((m) => m.text || m.cards?.length || m.role === 'user').map((m) => (
            <div key={m.id} className={`msg-group ${m.role}`}>
              {(m.text || m.role === 'user') && <div className={`msg ${m.role}`}>{m.role === 'assistant' ? <AssistantMarkdown text={m.text} /> : m.text}</div>}
              {m.cards?.map((c, i) => <div key={i} className="msg-card"><CardView card={c} messageId={m.id} /></div>)}
            </div>
          ))}
          {thinking && <div className="msg-group assistant"><div className="msg assistant typing" aria-label="Helm is typing"><span /><span /><span /></div></div>}
          <div ref={endRef} />
        </div>

        <div className="chat-dock">
          {visible.length <= 2 && !draft && <div className="suggestions">{SUGGESTIONS.map(s => <button key={s} className="suggestion" onClick={() => send(s)}>{s}</button>)}</div>}
          {picking && <Card style={{ marginBottom: 10, padding: 15 }}><div className="strong" style={{ marginBottom: 8 }}>Add a document</div><div style={{ maxHeight: 230, overflow: 'auto' }}>{workspace.files.length ? workspace.files.map((f) => <CheckRow key={f.id} label={f.name} checked={attachments.includes(f.id)} onChange={() => setAttachments((a) => a.includes(f.id) ? a.filter((x) => x !== f.id) : [...a, f.id])} />) : <div className="muted">Import a PDF in Files to use it in a conversation.</div>}</div><div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}><Btn small onClick={() => setPicking(false)}>Done</Btn></div></Card>}
          <div className={`composer ${focused ? 'focus' : ''}`}>
            {slashMatches.length > 0 && <div className="slash-menu" role="listbox">{slashMatches.map((s, i) => <button key={s.cmd} className={`slash-item ${i === slashIndex ? 'active' : ''}`} onMouseDown={(e) => { e.preventDefault(); send(s.prompt); }}><code>{s.cmd}</code>{s.label}</button>)}</div>}
            {attachments.length > 0 && <div className="row wrap" style={{ gap: 6, padding: 8 }}>{workspace.files.filter((f) => attachments.includes(f.id)).map((f) => <button key={f.id} className="chip accent" style={{ border: 0, padding: '7px 11px', fontSize: 12 }} onClick={() => setAttachments((ids) => ids.filter((id) => id !== f.id))}><FileText size={13} /><span className="truncate" style={{ maxWidth: 180 }}>{f.name}</span><X size={12} /></button>)}</div>}
            <div className="composer-row">
              <button className="icon-btn" aria-label="Attach a document" onClick={() => setPicking(!picking)} style={{ background: picking ? 'var(--accent-soft)' : undefined }}><Plus size={22} /></button>
              <textarea ref={inputRef} rows={1} aria-label="Message Helm" value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder={isDesktop ? "Message Helm, or type / for shortcuts" : "Message Helm…"}
                onKeyDown={(e) => {
                  if (slashMatches.length && e.key === 'ArrowDown') { e.preventDefault(); setSlashIndex(i => Math.min(slashMatches.length - 1, i + 1)); }
                  else if (slashMatches.length && e.key === 'ArrowUp') { e.preventDefault(); setSlashIndex(i => Math.max(0, i - 1)); }
                  else if (e.key === 'Escape' && slashMatches.length) setDraft('');
                  else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
                }} />
              <button className={`send-btn ${draft.trim() || aiBusy ? 'ready' : ''}`} aria-label={aiBusy ? 'Stop reply' : 'Send message'} disabled={!draft.trim() && !aiBusy} onClick={() => (aiBusy ? stopReply() : submit())}>{aiBusy ? <Square size={16} fill="currentColor" strokeWidth={0} /> : <ArrowUp size={22} strokeWidth={2} />}</button>
            </div>
          </div>
          <div className="ai-line"><Sparkles size={12} />{aiMode === 'detecting' ? 'Connecting…' : aiMode === 'scripted' ? 'Demo mode · scripted replies (add an AI key to enable real answers)' : `Answering with ${aiLabel} · emails and events always wait for your approval`}</div>
        </div>
      </div>
      <ContextPanel />
    </div>
  );
}
