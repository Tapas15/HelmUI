import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ActionProposal, AgentArtifact, AgentTask, AgentWorkspace, Artifact, BrowserSession, CalendarEvent, ChatMessage, Detail, EmailDraft, Goal, Idea, Mail, Monitor, Section, Thread, Workspace } from './types';
import { initialAgent, initialThreads, initialWorkspace } from './mockData';
import { browserAddress, browserSite, nowIso, uid } from './utils';

type Ctx = {
  workspace: Workspace; agent: AgentWorkspace; threads: Thread[]; section: Section; detail?: Detail; threadId: string; toast: string;
  navigate: (s: Section) => void; open: (d?: Detail) => void;     close: () => void; notify: (msg: string) => void; ask: (text: string) => void;
  setThreadId: (id: string) => void; newThread: () => void; renameThread: (id: string, name: string) => void; archiveThread: (id: string, archived: boolean) => void;
  sendMessage: (text: string) => void; chooseOption: (threadId: string, messageId: string, optionId: string) => void;
  refresh: () => void; saveIdentity: (patch: Partial<AgentWorkspace['identity']>) => void; addMemory: (text: string) => void; updateMemory: (id: string, text: string) => void; forgetMemory: (id: string) => void;
  markNotificationRead: (id: string) => void; createGoal: (input: { title: string; description: string; category: string; milestones: string[] }) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void; setGoalStatus: (goalId: string, status: Goal['status']) => void;
  createMonitor: (input: Omit<Monitor, 'id' | 'taskId' | 'status' | 'nextCheckAt' | 'checks'>) => void; monitorAction: (id: string, action: 'pause' | 'resume' | 'stop' | 'check') => void;
  acceptIdea: (id: string) => void; dismissIdea: (id: string) => void; refreshIdeas: () => void;
  createAction: (kind: ActionProposal['kind'], data: Record<string, unknown>, title: string) => ActionProposal; decideAction: (id: string, decision: 'approve' | 'deny') => void;
  saveDraft: (draft: EmailDraft & { id?: string }) => void; importAttachment: (mail: Mail, attachmentId: string) => Artifact; fillFile: (fileId: string, values: Record<string, string | boolean>) => Artifact;
  createBrowser: (url: string) => BrowserSession; closeBrowser: (id: string) => void; delegateTask: (input: { title?: string; prompt: string; kind: AgentTask['kind']; goalId?: string; milestoneId?: string }) => AgentTask;
};

const Store = createContext<Ctx | null>(null);
const ls = <T,>(k: string, fallback: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

function withThreadUpdate(threads: Thread[], id: string, fn: (t: Thread) => Thread) { return threads.map(t => t.id === id ? fn(t) : t); }
function makeArtifact(taskId: string, kind: AgentArtifact['kind'], title: string, summary: string, data: Record<string, unknown>): AgentArtifact { return { id: uid('art'), taskId, kind, title, summary, data, createdAt: nowIso() }; }

export function Provider({ children }: { children: ReactNode }) {
  const [workspace, setWorkspace] = useState<Workspace>(() => ls('helm:workspace', initialWorkspace));
  const [agent, setAgent] = useState<AgentWorkspace>(() => ls('helm:agent', initialAgent));
  const [threads, setThreads] = useState<Thread[]>(() => ls('helm:threads', initialThreads));
  const [section, setSection] = useState<Section>('today');
  const [detail, setDetail] = useState<Detail | undefined>();
  const [threadId, setThreadId] = useState('main');
  const [toast, setToast] = useState('');
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  useEffect(() => save('helm:workspace', workspace), [workspace]);
  useEffect(() => save('helm:agent', agent), [agent]);
  useEffect(() => save('helm:threads', threads), [threads]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 4500); return () => clearTimeout(t); }, [toast]);

  const notify = (msg: string) => setToast(msg);
  const navigate = (s: Section) => { setSection(s === 'connections' ? 'apps' : s); if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); };
  const open = (d?: Detail) => setDetail(d);
  const ask = (text: string) => { setSection('chat'); setThreadId('main'); setPendingPrompt(text); };
  const close = () => setDetail(undefined);
  const refresh = () => notify('Workspace refreshed.');

  const appendMessage = (tid: string, msg: ChatMessage) => setThreads(ts => withThreadUpdate(ts, tid, t => ({ ...t, updatedAt: nowIso(), messages: [...t.messages, msg] })));
  const patchMessage = (tid: string, msgId: string, fn: (m: ChatMessage) => ChatMessage) => setThreads(ts => withThreadUpdate(ts, tid, t => ({ ...t, messages: t.messages.map(m => m.id === msgId ? fn(m) : m) })));

  function createTaskRecord(input: { title?: string; prompt: string; kind: AgentTask['kind']; goalId?: string; milestoneId?: string }) {
    const id = uid('task');
    const title = input.title || input.prompt.slice(0, 52) || 'Delegated task';
    const task: AgentTask = {
      id, title, prompt: input.prompt, kind: input.kind, status: 'running', goalId: input.goalId, milestoneId: input.milestoneId,
      plan: [{ id: uid('p'), title: 'Understand request', status: 'succeeded' }, { id: uid('p'), title: 'Prepare result', status: 'running' }],
      evidence: [], input: {}, state: {}, createdAt: nowIso(), updatedAt: nowIso(), artifactIds: [], suggestions: [],
    };
    const artifact = input.kind === 'finance'
      ? makeArtifact(id, 'finance', 'Finance summary', 'Spending summary from imported data.', { income: 4200, spending: 2310.4, saved: 1889.6, period: { from: '2026-11-01', to: '2026-11-28' }, categories: [{ name: 'Food', amount: 640.2 }, { name: 'Transport', amount: 220 }, { name: 'Subscriptions', amount: 89.99 }], transactions: [{ id: 'tx1', date: '2026-11-02', description: 'Groceries', category: 'Food', amount: 84.5 }] })
      : makeArtifact(id, input.kind === 'document' ? 'report' : 'plan', input.kind === 'document' ? 'Document draft' : 'Task plan', 'Prepared by Helm.', { presentation: 'I prepared a first pass you can review.', highlights: ['Captured the request', 'Prepared a reviewable output', 'Kept sensitive actions for approval'], sections: [{ title: 'Next steps', items: ['Review the result', 'Approve any external action'] }] });
    task.artifactIds = [artifact.id]; task.status = 'succeeded'; task.result = 'Ready for your review.'; task.plan[1].status = 'succeeded';
    setAgent(a => ({ ...a, tasks: [task, ...a.tasks], artifacts: [artifact, ...a.artifacts], notifications: [{ id: uid('n'), taskId: id, title: `${title} is ready`, body: task.result || 'Task completed.', createdAt: nowIso(), read: false }, ...a.notifications] }));
    setWorkspace(w => ({ ...w, activity: [{ id: uid('act'), title: `Completed: ${title}`, detail: task.result || '', date: nowIso(), status: 'completed' }, ...w.activity] }));
    return task;
  }

  function sendMessage(text: string) {
    const trimmed = text.trim(); if (!trimmed) return;
    const tid = threadId;
    const user: ChatMessage = { id: uid('u'), role: 'user', text: trimmed };
    appendMessage(tid, user);
    setTimeout(() => {
      const lower = trimmed.toLowerCase();
      if (lower.includes('aquarium')) {
        const msg: ChatMessage = { id: uid('a'), role: 'assistant', text: 'I found the permission slip email and reviewed exhibit options. What kind of experience do you want?', cards: [{ type: 'choices', panel: { id: uid('panel'), title: 'Complete permission slip', mode: 'sample', type: 'clarification', options: [{ id:'opt1', label:'Review trip details', details:['Date, location, and timing'], sources:[] }, { id:'opt2', label:'Explore exhibits', details:['Compare hands-on options'], sources:[] }, { id:'opt3', label:'Prepare reply', details:['Draft a response for review'], sources:[] }], selectedId: undefined } }] };
        appendMessage(tid, msg); return;
      }
      if (lower.includes('plan my day')) {
        const task = createTaskRecord({ title: 'Plan my day', prompt: trimmed, kind: 'plan' });
        appendMessage(tid, { id: uid('a'), role: 'assistant', text: 'I mapped your calendar, unread mail, and pending reviews into a practical plan.', cards: [{ type:'task', taskId: task.id }] }); return;
      }
      if (lower.includes('hacker news')) {
        appendMessage(tid, { id: uid('a'), role: 'assistant', text: 'I can browse Hacker News in your agent computer and summarize the most interesting stories. Open the computer to follow along.', cards: [{ type:'browser', browserId: workspace.browsers[0]?.id || 'b1' }] }); return;
      }
      if (lower.includes('summarize')) {
        const task = createTaskRecord({ title: 'Website summary', prompt: trimmed, kind: 'agent' });
        appendMessage(tid, { id: uid('a'), role: 'assistant', text: 'I reviewed the page and prepared a concise summary with key points.', cards: [{ type:'task', taskId: task.id }] }); return;
      }
      appendMessage(tid, { id: uid('a'), role: 'assistant', text: `I can help with that. I’ll keep actions that affect external accounts in review before taking them.\n\nRequest received: ${trimmed}` });
    }, 450);
  }

  useEffect(() => { if (!pendingPrompt) return; const text = pendingPrompt; setPendingPrompt(null); sendMessage(text); }, [pendingPrompt]); // eslint-disable-line react-hooks/exhaustive-deps

  function chooseOption(tid: string, messageId: string, optionId: string) {
    patchMessage(tid, messageId, m => ({ ...m, cards: m.cards?.map(c => c.type === 'choices' ? { ...c, panel: { ...c.panel, selectedId: optionId } } : c) }));
    const msg = threads.find(t => t.id === tid)?.messages.find(m => m.id === messageId);
    const panel = msg?.cards?.find(c => c.type === 'choices')?.panel;
    const opt = panel?.options.find(o => o.id === optionId);
    appendMessage(tid, { id: uid('u'), role: 'user', text: `Selected: ${opt?.label || optionId}` });
    setTimeout(() => {
      if (optionId === 'opt2') {
        appendMessage(tid, { id: uid('a'), role: 'assistant', text: 'Here are hands-on exhibit options based on official pages.', cards: [{ type:'choices', panel: { id: uid('panel'), title: 'Compare exhibits', mode:'sample', type:'comparison', options:[{id:'kelp',label:'Kelp Forest',details:['28-foot kelp exhibit','Sardines and leopard sharks'],sources:[{title:'Kelp Forest',url:'https://www.montereybayaquarium.org/visit/exhibits/kelp-forest/'}]},{id:'open-sea',label:'Open Sea',details:['Sea turtles, sardines, and tuna','90-foot viewing window'],sources:[{title:'Open Sea',url:'https://www.montereybayaquarium.org/visit/exhibits/open-sea/'}]},{id:'rocky',label:'Rocky Shore',details:['Bat-ray touch pool','Hands-on experiences'],sources:[{title:'Rocky Shore',url:'https://www.montereybayaquarium.org/visit/exhibits/rocky-shore'}]}], preferredId:'rocky' } }] });
      } else if (optionId === 'rocky' || optionId === 'kelp' || optionId === 'open-sea') {
        appendMessage(tid, { id: uid('a'), role: 'assistant', text: `Great choice. I’ll keep ${optionId === 'rocky' ? 'Rocky Shore' : optionId === 'kelp' ? 'Kelp Forest' : 'Open Sea'} in mind for the trip plan. Want me to prepare a reply for the permission slip?` });
      } else {
        appendMessage(tid, { id: uid('a'), role: 'assistant', text: 'I can handle that next. I’ll keep you in control before any external action.' });
      }
    }, 350);
  }

  const value = useMemo<Ctx>(() => ({
    workspace, agent, threads, section, detail, threadId, toast,
    navigate, open, close, notify, ask, setThreadId, refresh,
    newThread: () => { const id = uid('thread'); const t: Thread = { id, name: 'New side chat', updatedAt: nowIso(), messages: [{ id: uid('a'), role:'assistant', text:'This is a side chat. How can I help?' }] }; setThreads(ts => [t, ...ts]); setThreadId(id); setSection('chat'); },
    renameThread: (id, name) => setThreads(ts => withThreadUpdate(ts, id, t => ({ ...t, name }))),
    archiveThread: (id, archived) => setThreads(ts => withThreadUpdate(ts, id, t => ({ ...t, archived }))),
    sendMessage, chooseOption,
    saveIdentity: (patch) => setAgent(a => ({ ...a, identity: { ...a.identity, ...patch } })),
    addMemory: (text) => setAgent(a => ({ ...a, memories: [{ id: uid('mem'), text, source: 'User added in Apps', createdAt: nowIso() }, ...a.memories] })),
    updateMemory: (id, text) => setAgent(a => ({ ...a, memories: a.memories.map(m => m.id === id ? { ...m, text } : m) })),
    forgetMemory: (id) => setAgent(a => ({ ...a, memories: a.memories.filter(m => m.id !== id) })),
    markNotificationRead: (id) => setAgent(a => ({ ...a, notifications: a.notifications.map(n => n.id === id ? { ...n, read: true } : n) })),
    createGoal: (input) => setAgent(a => ({ ...a, goals: [{ id: uid('g'), title: input.title, description: input.description, category: input.category, status:'active', createdAt: nowIso(), milestones: input.milestones.filter(Boolean).map(m => ({ id: uid('gm'), title: m, done:false })) }, ...a.goals] })),
    toggleMilestone: (goalId, milestoneId) => setAgent(a => ({ ...a, goals: a.goals.map(g => g.id === goalId ? { ...g, milestones: g.milestones.map(m => m.id === milestoneId ? { ...m, done: !m.done } : m) } : g) })),
    setGoalStatus: (goalId, status) => setAgent(a => ({ ...a, goals: a.goals.map(g => g.id === goalId ? { ...g, status } : g) })),
    createMonitor: (input) => { const task = createTaskRecord({ title: `Monitor: ${input.title}`, prompt: `Watch ${input.url}`, kind: 'monitor' }); setAgent(a => ({ ...a, monitors: [{ id: uid('mon'), taskId: task.id, status: 'active', nextCheckAt: new Date(Date.now() + input.intervalMinutes * 60000).toISOString(), checks: 0, ...input }, ...a.monitors] })); },
    monitorAction: (id, action) => setAgent(a => ({ ...a, monitors: a.monitors.map(m => m.id !== id ? m : action==='pause' ? { ...m, status:'paused' } : action==='resume' ? { ...m, status:'active' } : action==='stop' ? { ...m, status:'stopped' } : { ...m, checks: m.checks+1, lastCheckedAt: nowIso(), lastValue: 'Checked successfully', nextCheckAt: new Date(Date.now()+m.intervalMinutes*60000).toISOString() }) })),
    acceptIdea: (id) => { const idea = agent.ideas.find(i=>i.id===id); if (!idea) return; const task = createTaskRecord({ title: idea.title, prompt: idea.prompt, kind: idea.kind }); setAgent(a => ({ ...a, ideas: a.ideas.map(i => i.id===id ? { ...i, status:'accepted', taskId: task.id } : i) })); setDetail({ type:'task', taskId: task.id }); },
    dismissIdea: (id) => setAgent(a => ({ ...a, ideas: a.ideas.map(i => i.id===id ? { ...i, status:'dismissed' } : i) })),
    refreshIdeas: () => notify('Looking for new ideas from your connected sources.'),
    createAction: (kind, data, title) => { const action: ActionProposal = { id: uid('action'), title, kind, data, status:'awaiting_review', hash: uid('hash'), createdAt: nowIso(), expiresAt: new Date(Date.now()+86400000).toISOString(), account: workspace.profile.email }; setWorkspace(w => ({ ...w, actions: [action, ...w.actions] })); return action; },
    decideAction: (id, decision) => setWorkspace(w => ({ ...w, actions: w.actions.map(a => a.id===id ? { ...a, status: decision==='approve' ? 'succeeded' : 'denied', result: decision==='approve' ? 'Approved in local workspace.' : undefined } : a), activity: [{ id: uid('act'), title: `${decision === 'approve' ? 'Approved' : 'Declined'}: ${w.actions.find(a => a.id === id)?.title || 'action'}`, detail: decision === 'approve' ? 'The action was approved locally.' : 'No changes were made.', date: nowIso(), status: decision === 'approve' ? 'completed' : 'cancelled' }, ...w.activity] })),
    saveDraft: (draft) => { setWorkspace(w => ({ ...w, activity: [{ id: uid('act'), title: 'Draft saved', detail: draft.subject || 'Untitled draft', date: nowIso(), status:'completed' }, ...w.activity] })); notify('Draft saved.'); },
    importAttachment: (mail, attachmentId) => { const name = attachmentId === 'f1' ? 'Permission-Slip.pdf' : `Attachment-${attachmentId}.pdf`; const existing = workspace.files.find(f => f.name === name); if (existing) { setDetail({ type: 'file', file: existing }); return existing; } const file: Artifact = { id: uid('file'), name, mimeType: 'application/pdf', size: 245760, pageCount: 2, url: '/sample-permission-slip.pdf', createdAt: nowIso(), source: 'Mail attachment', fields: attachmentId === 'f1' ? [{ name: 'student_name', value: '', type: 'text' }, { name: 'guardian_name', value: '', type: 'text' }, { name: 'emergency_phone', value: '', type: 'text' }, { name: 'can_attend', value: 'false', type: 'checkbox' }] : [] }; setWorkspace(w => ({ ...w, files: [file, ...w.files] })); return file; },
    fillFile: (fileId, values) => { const src = workspace.files.find(f => f.id === fileId); const copy: Artifact = { ...(src || { id: fileId, name: 'Filled.pdf', mimeType: 'application/pdf', size: 120000, pageCount: 1, url: '/sample-permission-slip.pdf', createdAt: nowIso(), source: 'Filled copy', fields: [] }), id: uid('file'), name: `${(src?.name || 'document').replace(/\.pdf$/i, '')}-filled.pdf`, createdAt: nowIso(), source: 'Filled copy', parentId: fileId, fields: Object.entries(values).map(([name, value]) => ({ name, value: String(value), type: typeof value === 'boolean' ? 'checkbox' : 'text' })) as any }; setWorkspace(w => ({ ...w, files: [copy, ...w.files], activity: [{ id: uid('act'), title: `Filled ${copy.name}`, detail: 'Saved a new copy.', date: nowIso(), status: 'completed' }, ...w.activity] })); return copy; },
    createBrowser: (url) => { const href = browserAddress(url); const b: BrowserSession = { id: uid('browser'), title: browserSite(href), url: href, status:'active', updatedAt: nowIso() }; setWorkspace(w => ({ ...w, browsers: [b, ...w.browsers] })); return b; },
    closeBrowser: (id) => setWorkspace(w => ({ ...w, browsers: w.browsers.map(b => b.id===id ? { ...b, status:'closed', updatedAt: nowIso() } : b) })),
    delegateTask: (input) => createTaskRecord(input),
  }), [workspace, agent, threads, section, detail, threadId, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  return createElement(Store.Provider, { value }, children);
}

export function useStore() { const ctx = useContext(Store); if (!ctx) throw new Error('Store unavailable'); return ctx; }
