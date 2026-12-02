import React, { useEffect, useState } from 'react';
import { ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch } from '../api.js';

function label(value) { return value.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase()); }

export default function ModerationQueue({ token, onUnauthorized }) {
  const [flags, setFlags] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(null);
  const load = () => {
    setLoading(true);
    apiFetch('/api/moderation/flags', { token }).then(setFlags)
      .catch((err) => { if (err.status === 401) onUnauthorized(err.message); else setError(err.message || 'Unable to load reports.'); })
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  const remove = async (flag) => {
    if (!window.confirm(`Remove this flagged ${flag.contentType.toLowerCase()}? This cannot be undone.`)) return;
    setRemoving(flag.id); setError('');
    try {
      await apiFetch(`/api/moderation/flags/${flag.id}/content`, { method: 'DELETE', token });
      setFlags((all) => all.filter((item) => item.contentId !== flag.contentId || item.contentType !== flag.contentType));
    } catch (err) { if (err.status === 401) onUnauthorized(err.message); else setError(err.message || 'Unable to remove content.'); }
    finally { setRemoving(null); }
  };
  return <section className="moderation panel">
    <div className="moderation-heading"><div><h2>Moderation queue</h2><p>Review reports from verified barangay members.</p></div><ShieldAlert size={28} /></div>
    {error && <div className="alert alert-error">{error}</div>}
    {loading ? <p className="muted">Loading reports…</p> : flags.length === 0 ? <div className="empty">No flagged content needs review.</div> : (
      <div className="moderation-list">{flags.map((flag) => <article className="moderation-item" key={flag.id}>
        <div className="moderation-meta"><span className="badge badge-admin">{flag.contentType}</span><span>Flagged as <b>{label(flag.reason)}</b> by {flag.reporter}</span></div>
        <p>{flag.contentPreview}</p><small>Posted by {flag.contentAuthor}{flag.details ? ` · Note: ${flag.details}` : ''}</small>
        <button className="btn btn-danger btn-sm" disabled={removing === flag.id} onClick={() => remove(flag)}><Trash2 size={14} /> {removing === flag.id ? 'Removing…' : 'Remove content'}</button>
      </article>)}</div>
    )}
  </section>;
}
