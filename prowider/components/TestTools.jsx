'use client';
import { useEffect, useState } from 'react';
export default function TestTools({ authenticated }) {
  const [signedIn, setSignedIn] = useState(authenticated), [passcode, setPasscode] = useState('');
  const [providers, setProviders] = useState([]), [providerId, setProviderId] = useState('');
  const [event, setEvent] = useState(null), [output, setOutput] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (signedIn) fetch('/api/providers', { cache: 'no-store' }).then(r => r.json()).then(d => {
      if (d.providers) { setProviders(d.providers); setProviderId(d.providers[0]?.id || ''); }
    }).catch(e => setOutput(e.message));
  }, [signedIn]);
  async function call(path, data) {
    setBusy(true); setOutput('');
    try {
      const response = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setOutput(JSON.stringify(body, null, 2));
      return body;
    } catch (e) { setOutput(e.message); return null; } finally { setBusy(false); }
  }
  async function login(e) {
    e.preventDefault(); const result = await call('/api/tools/login', { passcode });
    if (result) { setSignedIn(true); setPasscode(''); setOutput(''); }
  }
  async function action(type) {
    const result = await call('/api/tools/action', { action: type, providerId, event });
    if (result?.event) setEvent(result.event);
  }
  return <div className="form-wrap panel">
    {!signedIn ? <><h2>Unlock test tools</h2><p className="muted">Enter the workspace passcode to continue.</p><form className="form-grid" onSubmit={login}><label className="full">Passcode<input type="password" required value={passcode} onChange={e => setPasscode(e.target.value)}/></label><div><button className="button primary" disabled={busy}>Unlock</button></div></form></>
    : <><div className="section-heading"><h2>Simulation controls</h2><button disabled={busy} onClick={async () => { if (await call('/api/tools/logout', {})) { setSignedIn(false); setEvent(null); } }}>Sign out</button></div>
      <p className="muted">These actions write to the connected database. A batch creates 20 real leads.</p>
      <div className="tool-row"><button className="button primary" disabled={busy} onClick={() => action('batch')}>Generate 20 leads</button></div>
      <label className="tool-select">Payment provider<select value={providerId} onChange={e => setProviderId(e.target.value)}>{providers.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
      <div className="tool-row"><button disabled={busy || !providerId} onClick={() => action('success')}>Simulate successful payment</button><button disabled={busy || !event} onClick={() => action('replay')}>Replay duplicate webhook</button><button disabled={busy} onClick={() => action('bad-signature')}>Send bad signature</button></div></>}
    {output && <pre className="output" role="status">{output}</pre>}
  </div>;
}
