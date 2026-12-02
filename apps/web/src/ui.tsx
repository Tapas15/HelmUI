// @ts-nocheck
import { ArrowUpRight, Check, ChevronRight, X, type LucideIcon } from 'lucide-react';
import type { ReactNode, CSSProperties, ElementType } from 'react';

type BtnProps = {
  children?: ReactNode; onClick?: () => void; icon?: LucideIcon | ElementType;
  primary?: boolean; soft?: boolean; ghost?: boolean; small?: boolean; danger?: boolean; disabled?: boolean;
  style?: CSSProperties; title?: string;
};
export function Btn({ children, onClick, icon: Icon, primary, soft, ghost, small, danger, disabled, style, title }: BtnProps) {
  const cls = ['btn', primary && 'primary', soft && 'soft', ghost && 'ghost', small && 'small', danger && 'danger'].filter(Boolean).join(' ');
  return <button className={cls} disabled={disabled} onClick={onClick} style={style} title={title}>{Icon && <Icon size={small ? 14 : 16} />}{children}</button>;
}

export function IconBtn({ icon: Icon, label, onClick, children }: { icon: LucideIcon; label: string; onClick?: () => void; children?: ReactNode }) {
  return <button className="icon-btn" aria-label={label} title={label} onClick={onClick}><Icon size={20} strokeWidth={1.8} />{children}</button>;
}

export function Card({ children, style, className = '', onClick }: { children: ReactNode; style?: CSSProperties; className?: string; onClick?: () => void }) {
  return <div className={`card ${onClick ? 'interactive' : ''} ${className}`} style={style} onClick={onClick}>{children}</div>;
}

export function Chip({ children, tint, tone }: { children: ReactNode; tint?: string; tone?: 'accent' | 'success' }) {
  return <span className={`chip ${tone || ''}`} style={tint ? { background: tint } : undefined}>{children}</span>;
}

export function Field({ label, textarea, ...props }: any) {
  const id = label.replace(/\s+/g, '-').toLowerCase();
  return <div className="field"><label htmlFor={id}>{label}</label>{textarea ? <textarea id={id} className="input" {...props} /> : <input id={id} className="input" {...props} />}</div>;
}

export function Empty({ icon: Icon, title, detail, children }: { icon: LucideIcon; title: string; detail: string; children?: ReactNode }) {
  return <div className="empty"><div className="empty-icon"><Icon size={24} /></div><div className="h3">{title}</div><div className="muted" style={{ maxWidth: 360 }}>{detail}</div>{children}</div>;
}

export function ErrorNotice({ error }: { error?: string }) { return error ? <div className="error" role="alert">{error}</div> : null; }

export function Sheet({ title, subtitle, children, onClose, wide }: { title: string; subtitle?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="sheet-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
    <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-head"><div className="grow"><h2 className="sheet-title">{title}</h2>{subtitle && <p className="muted" style={{ marginTop: 4 }}>{subtitle}</p>}</div><IconBtn icon={X} label="Close" onClick={onClose} /></div>
      <div className="sheet-body">{children}</div>
    </div>
  </div>;
}

export function SectionHeading({ title, action, onClick }: { title: string; action?: string; onClick?: () => void }) {
  return <div className="section-head"><div className="h3">{title}</div>{action && onClick && <button className="link" onClick={onClick}>{action}<ArrowUpRight size={14} /></button>}</div>;
}

export function LinkRow({ title, detail, onClick, icon: Icon, tint }: { title: string; detail?: string; onClick: () => void; icon: LucideIcon; tint?: string }) {
  return <button className="link-row" onClick={onClick}><div className="link-icon" style={tint ? { background: tint } : undefined}><Icon size={19} /></div><div className="grow"><div className="link-title">{title}</div>{detail && <div className="small">{detail}</div>}</div><ChevronRight size={16} color="var(--faint)" /></button>;
}

export function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <label className="check-row"><span className={`checkbox ${checked ? 'checked' : ''}`}>{checked && <Check size={13} strokeWidth={3} />}</span><span style={{ fontSize: 15, textDecoration: checked ? 'line-through' : undefined, color: checked ? 'var(--muted)' : 'var(--text)' }}>{label}</span><input type="checkbox" checked={checked} onChange={onChange} style={{ display: 'none' }} /></label>;
}

const halos = { sky: 'var(--accent-soft)', sand: 'var(--warm-soft)', lilac: 'var(--violet-soft)' } as const;
export function Mascot({ size = 42, variant = 'sky', busy }: { size?: number; variant?: keyof typeof halos; busy?: boolean }) {
  return <div className={`mascot ${busy ? 'busy' : ''}`} aria-hidden="true" style={{ width: size, height: size }}>
    <div className="halo" style={{ top: size * 0.14, left: size * 0.12, width: size * 0.76, height: size * 0.76, background: halos[variant] }} />
    <img src={`${(import.meta as any).env?.BASE_URL || "/"}capybara.png`} alt="" style={{ width: size, height: size }} />
  </div>;
}



