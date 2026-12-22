'use client';
import { useState } from 'react';
import { Icon } from './Icons';
export default function RequestForm() {
  const [result, setResult] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); const form = e.currentTarget; const input = Object.fromEntries(new FormData(form));
    setBusy(true); setError(''); setResult(null);
    try {
      const res = await fetch('/api/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) });
      const body = await res.json(); if (!res.ok) throw new Error(body.error);
      setResult(body); form.reset();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <div className="form-wrap panel"><h2>Request details</h2><p className="muted">All fields are required.</p>
    <form onSubmit={submit} className="form-grid">
      <label>Full name<input name="name" required minLength={2} maxLength={100} placeholder="Your name"/></label>
      <label>Mobile number<input name="mobile" type="tel" required placeholder="Include country code"/></label>
      <label>City<input name="city" required minLength={2} placeholder="Your city"/></label>
      <label>Service type<select name="serviceType" required defaultValue=""><option value="" disabled>Select a service</option>{[1,2,3].map(n => <option value={n} key={n}>Service {n}</option>)}</select></label>
      <label className="full">Description<textarea name="description" required minLength={5} maxLength={2000} rows={5} placeholder="Describe the work you need"/></label>
      <div className="full"><button className="button primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit request'} <Icon name="arrow" size={18}/></button></div>
    </form>
    {error && <div className="alert" role="alert">{error}</div>}
    {result && <div className="success" role="status"><strong>{result.status === 'assigned' ? 'Request assigned' : 'Request pending'}</strong><div>{result.reason || result.assignedProviders.map(p => p.name).join(', ')}</div></div>}
  </div>;
}
