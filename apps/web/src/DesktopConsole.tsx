// @ts-nocheck
import { useState } from 'react';
import { Copy, ExternalLink, Maximize2, Minimize2, Monitor, RefreshCw } from 'lucide-react';
import { Btn, ErrorNotice } from './ui';

export const DESKTOP_URL = ((import.meta.env.VITE_DESKTOP_URL as string | undefined) || 'http://localhost:3000').replace(/\/$/, '');

export function DesktopConsole({ compact = false }: { compact?: boolean }) {
  const [frameKey, setFrameKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  const openExternal = () => window.open(DESKTOP_URL, '_blank', 'noopener,noreferrer');
  const copyUrl = async () => {
    try {
      await navigator.clipboard?.writeText(DESKTOP_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
  };
  const reload = () => { setLoaded(false); setFrameKey((k) => k + 1); };

  return <div className={`desktop-console ${fullscreen ? 'fullscreen' : ''} ${compact ? 'compact' : ''}`}>
    <div className="desktop-console-head">
      <div className="row" style={{ gap: 10, minWidth: 0 }}>
        <div className="link-icon" style={{ width: 34, height: 34, background: 'var(--accent-soft)' }}><Monitor size={18} color="var(--accent)" /></div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>Live desktop</div>
          <div className="small" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{DESKTOP_URL}</div>
        </div>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Btn small icon={RefreshCw} onClick={reload}>Refresh</Btn>
        <Btn small icon={Copy} onClick={() => void copyUrl()}>{copied ? 'Copied' : 'Copy URL'}</Btn>
        <Btn small icon={fullscreen ? Minimize2 : Maximize2} onClick={() => setFullscreen((v) => !v)}>{fullscreen ? 'Exit full' : 'Fullscreen'}</Btn>
        <Btn small primary icon={ExternalLink} onClick={openExternal}>Open window</Btn>
      </div>
    </div>
    <div className="desktop-console-body">
      {!loaded && <div className="desktop-console-loading" role="status">
        <Monitor size={28} color="var(--muted)" />
        <div style={{ fontWeight: 600 }}>Connecting to live desktopâ€¦</div>
        <div className="muted">If it doesnâ€™t load, the desktop container may be stopped or embedding may be blocked.</div>
      </div>}
      <iframe
        key={frameKey}
        title="Helm live desktop"
        src={DESKTOP_URL}
        className="desktop-console-frame"
        allow="clipboard-read; clipboard-write; fullscreen"
        onLoad={() => setLoaded(true)}
      />
    </div>
    <div className="desktop-console-foot">
      <ErrorNotice error={!loaded ? undefined : undefined} />
      <div className="small muted">Interactive KDE desktop (Selkies). If keyboard/mouse capture feels limited in the popup, use â€œOpen windowâ€.</div>
    </div>
  </div>;
}

