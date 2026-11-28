import { ArrowUpRight, Check, ChevronRight, X, type LucideIcon } from 'lucide-react';
import type { ReactNode, CSSProperties, ElementType } from 'react';
import { colors } from './utils';

export function Btn({ children, onClick, icon: Icon, primary, small, danger, disabled, style }: { children?: ReactNode; onClick?: () => void; icon?: LucideIcon | ElementType; primary?: boolean; small?: boolean; danger?: boolean; disabled?: boolean; style?: CSSProperties }) {
  return <button className={`btn ${primary ? 'primary' : ''} ${small ? 'small' : ''} ${danger ? 'danger' : ''}`} disabled={disabled} onClick={onClick} style={style}>{Icon && <Icon size={15} />}{children}</button>;
}
export function IconBtn({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick?: () => void }) {
  return <button className="icon-btn" aria-label={label} onClick={onClick}><Icon size={20} strokeWidth={1.8} /></button>;
}
export function Card({ children, style, className = '' }: { children: ReactNode; style?: CSSProperties; className?: string }) { return <div className={`card ${className}`} style={style}>{children}</div>; }
export function Chip({ children, tint }: { children: ReactNode; tint?: string }) { return <span className="chip" style={tint ? { background: tint } : undefined}>{children}</span>; }
export function Field({ label, textarea, ...props }: any) {
  const id = label.replace(/\s+/g, '-').toLowerCase();
  return <div className="field"><label htmlFor={id}>{label}</label>{textarea ? <textarea id={id} className="input" {...props} /> : <input id={id} className="input" {...props} />}</div>;
}
export function Empty({ icon: Icon, title, detail, children }: { icon: LucideIcon; title: string; detail: string; children?: ReactNode }) {
  return <div className="empty"><div className="empty-icon"><Icon size={24} /></div><div style={{ fontSize: 16, fontWeight: 600 }}>{title}</div><div className="muted" style={{ maxWidth: 360 }}>{detail}</div>{children}</div>;
}
export function ErrorNotice({ error }: { error?: string }) { return error ? <div className="error" role="alert">{error}</div> : null; }
export function Sheet({ title, subtitle, children, onClose, wide }: { title: string; subtitle?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="sheet-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-head"><div style={{ flex: 1 }}><h2 className="sheet-title">{title}</h2>{subtitle && <p className="muted" style={{ marginTop: 4 }}>{subtitle}</p>}</div><IconBtn icon={X} label="Close" onClick={onClose} /></div>
      <div className="sheet-body">{children}</div>
    </div>
  </div>;
}
export function SectionHeading({ title, action, onClick }: { title: string; action?: string; onClick?: () => void }) {
  return <div className="between" style={{ marginBottom: 19 }}><div style={{ fontSize: 16, fontWeight: 600, letterSpacing: -0.25 }}>{title}</div>{action && onClick && <button onClick={onClick} style={{ background: 'none', border: 0, color: colors.text, fontSize: 11, display: 'inline-flex', gap: 5, alignItems: 'center' }}>{action}<ArrowUpRight size={13} color={colors.muted} /></button>}</div>;
}
export function LinkRow({ title, detail, onClick, icon: Icon, tint }: { title: string; detail?: string; onClick: () => void; icon: LucideIcon; tint?: string }) {
  return <button className="link-row" onClick={onClick}><div className="link-icon" style={tint ? { background: tint } : undefined}><Icon size={19} color={colors.text} /></div><div style={{ flex: 1 }}><div className="link-title">{title}</div>{detail && <div className="small">{detail}</div>}</div><ChevronRight size={15} color={colors.muted} /></button>;
}
export function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <label className="check-row"><span className={`checkbox ${checked ? 'checked' : ''}`}>{checked && <Check size={13} />}</span><span style={{ fontSize: 15, color: colors.text }}>{label}</span><input type="checkbox" checked={checked} onChange={onChange} style={{ display: 'none' }} /></label>;
}
export function Mascot({ size = 42, variant = 'sky' }: { size?: number; variant?: 'sky' | 'sand' | 'lilac' }) {
  const palette = { sky: '#ecf5fa', sand: '#faf0df', lilac: '#f1ecf9' }[variant];
  return <div aria-label="Helm mascot" style={{ width: size, height: size, position: 'relative' }}>
    <div style={{ position: 'absolute', top: size * 0.15, left: size * 0.12, width: size * 0.76, height: size * 0.76, borderRadius: size, background: palette }} />
    <img src="/capybara.png" alt="" style={{ width: size, height: size, position: 'relative', objectFit: 'contain' }} />
  </div>;
}
