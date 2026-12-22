'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icons';
const dateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export default function Dashboard({ initial }) {
  const [data, setData] = useState(initial);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [service, setService] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true, busy = false;
    const controller = new AbortController();
    async function refresh() {
      if (busy) return;
      busy = true;
      try {
        const params = new URLSearchParams({ search, status, serviceType: service, page: String(page) });
        const res = await fetch('/api/providers?' + params, { cache: 'no-store', signal: controller.signal });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || 'Could not refresh dashboard');
        if (live) { setData(body); setError(''); }
      } catch (e) { if (live) setError(e.message); }
      finally { busy = false; }
    }
    const start = setTimeout(refresh, 200);
    const timer = setInterval(refresh, 5000);
    return () => { live = false; controller.abort(); clearTimeout(start); clearInterval(timer); };
  }, [search, status, service, page]);
  return <>
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> MARKETPLACE OPERATIONS</div><h1>Dashboard</h1><p>Monitor incoming leads and provider capacity in real time.</p></div>
      <Link className="button primary" href="/request-service"><Icon name="plus" size={18}/> New request</Link></div>
    {error && <div className="alert" role="alert">{error}</div>}
    {!data ? <div className="panel empty">Database unavailable. Check the MongoDB configuration. Retrying automatically.</div> : <>
      <div className="metrics">
        {[
          ['Total leads', data.metrics.total, 'layers', 'violet', 'All requests'],
          ['Assigned', data.metrics.assigned, 'check', 'green', 'Distributed leads'],
          ['Pending', data.metrics.pending, 'clock', 'amber', 'Awaiting capacity'],
          ['Available slots', data.metrics.remaining, 'bolt', 'blue', 'Active provider capacity']
        ].map(([label, value, icon, color, sub]) => <div className="metric" key={label}>
          <div className={'metric-icon ' + color}><Icon name={icon}/></div>
          <div className="metric-label">{label}</div><div className="metric-value">{value}</div><small>{sub}</small>
        </div>)}
      </div>
      <section className="section"><div className="section-heading"><div><h2>Provider capacity</h2><p>Monthly allocation across your provider network.</p></div><span className="live-pill"><i/> Live updates</span></div>
        <div className="providers">{data.providers.map(p => <article className="provider" key={p.id}>
          <div className="provider-head"><span className="provider-icon"><Icon name="users" size={17}/></span><strong>{p.name}</strong><span className={'state-dot ' + (p.active ? '' : 'off')} title={p.active ? 'Active' : 'Inactive'}/></div>
          <div className="quota-line"><span>Leads this month</span><b>{p.leadsThisMonth} <em>/ {p.monthlyQuota}</em></b></div>
          <div className="progress"><span style={{ width: p.usagePercent + '%' }}/></div>
          <div className="remaining">{p.remainingQuota} remaining {!p.active && '· Inactive'}</div>
        </article>)}</div>
      </section>
      <section className="section"><div className="section-heading"><div><h2>Lead activity</h2><p>Search and review the latest service requests.</p></div></div>
        <div className="panel table-panel">
          <div className="filters"><label className="search-box"><Icon name="search" size={18}/><input aria-label="Search name or mobile" placeholder="Search name or mobile" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}/></label>
            <select aria-label="Filter by status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="assigned">Assigned</option><option value="pending">Pending</option><option value="duplicate">Duplicate</option></select>
            <select aria-label="Filter by service" value={service} onChange={e => { setService(e.target.value); setPage(1); }}><option value="">All services</option>{[1,2,3].map(n => <option key={n} value={n}>Service {n}</option>)}</select>
          </div>
          <div className="table-scroll"><table><thead><tr><th>Customer</th><th>Service</th><th>Providers</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>{data.leads.map(l => <tr key={l.id}><td><strong>{l.name}</strong><small>{l.mobile} · {l.city}</small></td><td>Service {l.serviceType}</td><td>{l.assignedProviders?.map(p => p?.name).filter(Boolean).join(', ') || l.reason || '—'}</td><td><span className={'status ' + l.status}>{l.status}</span></td><td>{dateFormat.format(new Date(l.createdAt))}</td></tr>)}</tbody></table>
            {!data.leads.length && <div className="empty">No leads found. New requests will appear here.</div>}</div>
          <div className="pagination"><span>{data.pagination.total} leads · Page {data.pagination.page} of {data.pagination.pages}</span><div><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button><button disabled={page >= data.pagination.pages} onClick={() => setPage(p => p + 1)}>Next</button></div></div>
        </div>
      </section>
    </>}
  </>;
}
