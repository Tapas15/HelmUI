import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CalendarDays, FileText, Globe2, Home, Lightbulb, Mail, MessageCircle, MessageSquarePlus, Moon, PanelsTopLeft, Search, Shapes, ShieldCheck, Sparkles, SquareCheck, type LucideIcon } from 'lucide-react';
import { useStore } from './store';
import type { ThemeChoice } from './theme';

type Item = { id: string; group: string; label: string; hint?: string; icon: LucideIcon; run: () => void; keywords?: string };

export function CommandPalette({ onClose, theme, cycleTheme }: { onClose: () => void; theme: ThemeChoice; cycleTheme: () => void }) {
  const { navigate, ask, newThread, open, workspace } = useStore();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const items = useMemo<Item[]>(() => {
    const go = (s: Parameters<typeof navigate>[0]) => () => navigate(s);
    const base: Item[] = [
      { id: 'today', group: 'Go to', label: 'Today', icon: Home, run: go('today'), keywords: 'home dashboard' },
      { id: 'chat', group: 'Go to', label: 'Chat', icon: MessageCircle, run: go('chat') },
      { id: 'activity', group: 'Go to', label: 'Activity', icon: PanelsTopLeft, run: go('activity'), keywords: 'history approvals' },
      { id: 'ideas', group: 'Go to', label: 'Ideas', icon: Lightbulb, run: go('ideas') },
      { id: 'goals', group: 'Go to', label: 'Goals & tracking', icon: SquareCheck, run: go('goals'), keywords: 'monitor watch' },
      { id: 'apps', group: 'Go to', label: 'Apps & memory', icon: Shapes, run: go('apps'), keywords: 'connections settings personality' },
      { id: 'mail', group: 'Go to', label: 'Mail', icon: Mail, run: go('mail'), keywords: 'inbox email' },
      { id: 'calendar', group: 'Go to', label: 'Calendar', icon: CalendarDays, run: go('calendar'), keywords: 'events schedule' },
      { id: 'files', group: 'Go to', label: 'Files', icon: FileText, run: go('files'), keywords: 'documents pdf' },
      { id: 'browser', group: 'Go to', label: 'Agent computer', icon: Globe2, run: go('browser'), keywords: 'browser' },
      { id: 'plan', group: 'Actions', label: 'Plan my day', icon: Sparkles, run: () => ask('Plan my day') },
      { id: 'new', group: 'Actions', label: 'New side chat', icon: MessageSquarePlus, run: () => newThread() },
      { id: 'notif', group: 'Actions', label: 'Open notifications', icon: Bell, run: () => open({ type: 'notifications' }) },
      { id: 'theme', group: 'Actions', label: 'Change theme', hint: `Now: ${theme}`, icon: Moon, run: cycleTheme, keywords: 'dark light mode appearance' },
      ...workspace.actions.filter(a => a.status === 'awaiting_review').map(a => ({ id: a.id, group: 'Needs review', label: a.title, icon: ShieldCheck, run: () => open({ type: 'review', action: a }), keywords: 'approve' })),
    ];
    const q = query.trim().toLowerCase();
    const matched = q ? base.filter(i => `${i.label} ${i.keywords || ''} ${i.group}`.toLowerCase().includes(q)) : base;
    if (q) matched.push({ id: 'ask', group: 'Ask Helm', label: `“${query.trim()}”`, hint: 'Send to chat', icon: Search, run: () => ask(query.trim()) });
    return matched;
  }, [query, theme, workspace.actions]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setIndex(0); }, [query]);
  const runAt = (i: number) => { const item = items[i]; if (!item) return; item.run(); if (item.id !== 'theme') onClose(); };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(i => Math.min(items.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => Math.max(0, i - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); runAt(index); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  let lastGroup = '';
  return <div className="palette-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onKeyDown={onKey}>
      <div className="palette-input"><Search size={18} color="var(--muted)" /><input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search, jump to a page, or ask Helm…" aria-label="Command" /><span className="kbd">esc</span></div>
      <div className="palette-list" role="listbox">
        {items.map((item, i) => {
          const header = item.group !== lastGroup ? <div className="palette-group">{item.group}</div> : null; lastGroup = item.group;
          return <div key={item.id}>{header}<button role="option" aria-selected={i === index} className={`palette-item ${i === index ? 'active' : ''}`} onMouseEnter={() => setIndex(i)} onClick={() => runAt(i)}>
            <span className="icon"><item.icon size={16} /></span><span className="truncate">{item.label}</span>{item.hint && <span className="hint">{item.hint}</span>}
          </button></div>;
        })}
      </div>
      <div className="palette-foot"><span>↑↓ navigate</span><span>↵ select</span><span>esc close</span></div>
    </div>
  </div>;
}
