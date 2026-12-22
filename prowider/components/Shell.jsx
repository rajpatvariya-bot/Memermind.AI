'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './Icons';
const links = [
  ['/dashboard', 'Dashboard', 'grid'], ['/request-service', 'Request service', 'plus'],
  ['/test-tools', 'Test tools', 'flask'], ['/docs/schema', 'Documentation', 'book']
];
export default function Shell({ children }) {
  const path = usePathname();
  const current = links.find(([url]) => path === url || (url.startsWith('/docs') && path.startsWith('/docs')));
  return <div className="app-shell">
    <aside className="sidebar">
      <Link href="/dashboard" className="brand"><span className="brand-mark"><svg viewBox="0 0 32 32" fill="none"><path d="M8 24V8h10a6 6 0 0 1 0 12h-4v-5h4a1.5 1.5 0 0 0 0-3h-5v12z" fill="white"/></svg></span><span>Prowider<span className="brand-dot">.</span></span></Link>
      <div className="nav-caption">WORKSPACE</div>
      <nav>{links.map(([url, label, icon]) => <Link key={url} href={url} className={'nav-link ' + (current?.[0] === url ? 'selected' : '')}><Icon name={icon} size={19}/><span>{label}</span></Link>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-symbol"><Icon name="layers" size={22}/></div><div><strong>Prowider workspace</strong><small>Marketplace operations</small></div></div>
    </aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{current?.[1] || 'Documentation'}</strong></div><div className="top-badge"><span className="top-avatar">P</span> Prowider</div></header><div className="content">{children}</div></main>
  </div>;
}
