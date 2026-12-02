import React, { useRef, useState } from 'react';
import {
  BadgeCheck, Heart, MessageCircle, Share2, MoreHorizontal, MapPin, Pin, Send, ImagePlus, Megaphone
} from 'lucide-react';
import { Avatar, ROLE_BADGE } from '../ui.jsx';
import { CATEGORIES, NOTICE_TYPES, CONCERN_STEPS, timeAgo } from '../feedData.js';
import { apiFetch } from '../api.js';
import ConcernMap from './ConcernMap.jsx';

const MODE = {
  all: {
    filter: () => true,
    placeholder: (b) => `What's happening in ${b}?`,
    categories: CATEGORIES,
    empty: 'No posts yet. Be the first to say hello to your neighbors.'
  },
  concerns: {
    filter: (p) => p.category === 'Concern',
    placeholder: () => 'Describe the problem and where it is…',
    categories: ['Concern'],
    empty: 'No concerns reported. That is a good sign.'
  },
  notices: {
    filter: (p) => p.author.role === 'OFFICIAL' && p.category === 'Announcement',
    placeholder: () => 'Write an official notice for all residents…',
    categories: NOTICE_TYPES,
    empty: 'No official notices yet.'
  }
};

function mapEmbedUrl(latitude, longitude) {
  const spread = 0.004;
  const bbox = [longitude - spread, latitude - spread, longitude + spread, latitude + spread].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude},${longitude}`;
}

function MapPreview({ latitude, longitude, label }) {
  const mapUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
  return (
    <div className="post-media map-preview">
      <iframe title="Pinned concern location" src={mapEmbedUrl(latitude, longitude)} loading="lazy" />
      <div className="map-caption"><MapPin size={13} /> {label || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`} <a href={mapUrl} target="_blank" rel="noreferrer">Open map</a></div>
    </div>
  );
}

function Composer({ user, mode, barangayName, onPost, onUnauthorized }) {
  const cfg = MODE[mode];
  // Only officials post announcements; residents start on "General".
  const categories = mode === 'all'
    ? ['General', 'Recommendation', 'Concern']
    : cfg.categories;
  const [text, setText] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState(null);
  const [photo, setPhoto] = useState(null);
  const photoInput = useRef(null);
  const [locationError, setLocationError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setSubmitError('');
    setSubmitting(true);
    try {
      await onPost({
        category: mode === 'notices' ? 'ANNOUNCEMENT' : category.toUpperCase(),
        body,
        ...(mode === 'notices' ? {
          title: title.trim(),
          announcementType: category.toUpperCase().replaceAll(' ', '_')
        } : {}),
        ...(isConcern ? {
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          locationLabel: location.trim()
        } : {}),
        photo
      });
      setText('');
      setTitle('');
      setLocation('');
      setCoordinates(null);
      setPhoto(null);
      if (photoInput.current) photoInput.current.value = '';
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else setSubmitError(err.message || 'Unable to create your post.');
    } finally {
      setSubmitting(false);
    }
  };

  const isConcern = mode === 'concerns' || (mode === 'all' && category === 'Concern');

  const pinCurrentLocation = () => {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('This browser does not support location services.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => setLocationError('Location permission is needed to place a concern pin.'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const choosePhoto = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setSubmitError('Only JPG, PNG, and WebP images are allowed.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError('Photo must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    setSubmitError('');
    setPhoto(file);
  };

  return (
    <form className="composer" onSubmit={submit}>
      {mode === 'notices' && (
        <input
          className="input"
          aria-label="Announcement title"
          placeholder="Announcement title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={150}
          style={{ marginBottom: 10 }}
        />
      )}
      <div className="composer-row">
        <Avatar name={user.name} />
        <textarea
          aria-label="Write a post"
          placeholder={cfg.placeholder(barangayName || 'your barangay')}
          value={text}
          rows={text.split('\n').length > 2 ? 4 : 2}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {isConcern && (
        <>
          <div className="composer-row" style={{ marginTop: 6 }}>
            <MapPin size={18} style={{ color: 'var(--ink-3)', margin: '9px 12px 0 12px' }} />
            <input
              className="input"
              placeholder="Street or landmark (optional)"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div className="pin-controls">
            <button className="btn btn-secondary btn-sm" type="button" onClick={pinCurrentLocation}>
              <MapPin size={14} /> {coordinates ? 'Update map pin' : 'Pin my current location'}
            </button>
            {coordinates && <span className="pin-status">Map pin added</span>}
          </div>
          {locationError && <div className="alert alert-error" style={{ marginTop: 8 }}>{locationError}</div>}
          {coordinates && <MapPreview latitude={coordinates.latitude} longitude={coordinates.longitude} label={location} />}
        </>
      )}
      <div className="composer-bar">
        <div className="chip-row" role="radiogroup" aria-label="Category">
          {categories.length > 1 && categories.map((c) => (
            <button
              key={c} type="button" role="radio" aria-checked={category === c}
              className={`chip${category === c ? ' on' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
          <input ref={photoInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
          <button type="button" className={`chip${photo ? ' on' : ''}`} onClick={() => photoInput.current?.click()}>
            <ImagePlus size={14} style={{ verticalAlign: '-2px' }} /> {photo ? 'Photo added' : 'Photo'}
          </button>
        </div>
        <button className="btn btn-primary btn-sm" type="submit" disabled={!text.trim() || (mode === 'notices' && !title.trim()) || (isConcern && (!coordinates || !photo)) || submitting}>
          {submitting ? 'Posting...' : mode === 'concerns' ? 'Report' : 'Post'}
        </button>
      </div>
      {photo && <div className="photo-selection"><span>{photo.name}</span><button type="button" className="link-btn" onClick={() => { setPhoto(null); photoInput.current.value = ''; }}>Remove</button></div>}
      {isConcern && !photo && <div className="hint" style={{ margin: '8px 16px 0' }}>A photo is required for a concern report.</div>}
      {submitError && <div className="alert alert-error" style={{ marginTop: 10 }}>{submitError}</div>}
    </form>
  );
}

function ConcernProgress({ status }) {
  const idx = CONCERN_STEPS.indexOf(status);
  return (
    <div className={`steps${status === 'RESOLVED' ? ' resolved' : ''}`} aria-label={`Status: ${status}`}>
      {CONCERN_STEPS.map((s, i) => <span key={s} className={i <= idx ? 'done' : ''} />)}
    </div>
  );
}

export function PostCard({ post, user, onUpdate, onEdit, onDelete, onComment, onUpdateConcernStatus, onFlag, onUnauthorized }) {
  const [showComments, setShowComments] = useState(false);
  const [draft, setDraft] = useState('');
  const [commentError, setCommentError] = useState('');
  const [statusError, setStatusError] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [remark, setRemark] = useState(post.remark || '');
  const [flagTarget, setFlagTarget] = useState(null);
  const [flagReason, setFlagReason] = useState('SPAM');
  const [flagError, setFlagError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState(post.body);
  const [editTitle, setEditTitle] = useState(post.title || '');
  const { author } = post;
  const isOfficial = author.role === 'OFFICIAL';
  const isVerifiedResident = author.verified;
  const isOfficialAnnouncement = isOfficial && post.category === 'Announcement';

  const toggleLike = () => onUpdate({ ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) });

  const addComment = async (e) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setCommentError('');
    try {
      await onComment(post.id, body);
      setDraft('');
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else setCommentError(err.message || 'Unable to add your comment.');
    }
  };

  const share = async () => {
    const text = `${post.title ? post.title + ' — ' : ''}${post.body}`;
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard blocked; ignore */ }
  };

  const updateConcernStatus = async (status) => {
    setStatusError('');
    setSavingStatus(true);
    try {
      await onUpdateConcernStatus(post.id, status, remark);
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else setStatusError(err.message || 'Unable to update the concern status.');
    } finally {
      setSavingStatus(false);
    }
  };
  const submitFlag = async (event) => {
    event.preventDefault(); setFlagError('');
    try { await onFlag(post.id, flagTarget, flagReason); setFlagTarget(null); }
    catch (err) { if (err.status === 401) onUnauthorized(err.message); else setFlagError(err.message || 'Unable to submit the flag.'); }
  };
  const saveEdit = async (event) => {
    event.preventDefault();
    try { await onEdit(post.id, { body: editBody, title: editTitle }); setEditing(false); }
    catch (err) { setFlagError(err.message || 'Unable to update post.'); }
  };
  const removeOwnPost = async () => {
    if (!window.confirm('Delete this post permanently?')) return;
    try { await onDelete(post.id); } catch (err) { setFlagError(err.message || 'Unable to delete post.'); }
  };

  return (
    <article className={`post${post.pinned ? ' pinned' : ''}${isOfficialAnnouncement ? ' official-announcement' : ''}`}>
      {post.pinned && <div className="post-pin"><Pin size={13} /> Pinned by the barangay</div>}
      {isOfficialAnnouncement && (
        <div className="official-announcement-banner">
          <Megaphone size={14} /> Official barangay announcement
        </div>
      )}
      <header className="post-head">
        <Avatar name={author.name} office={author.office} />
        <div className="post-meta">
          <div className="post-author">
            <b>{author.name}</b>
            {isVerifiedResident && <BadgeCheck size={16} className="verified" aria-label="Verified barangay resident" title="Verified barangay resident" />}
            {author.role !== 'RESIDENT' && (
              <span className={`badge ${ROLE_BADGE[author.role]}`} title={author.role === 'OFFICIAL' ? 'Verified barangay official' : 'System administrator'}>
                {author.role === 'OFFICIAL' ? 'Official' : 'Admin'}
              </span>
            )}
          </div>
          <div className="post-sub">
            <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
            {post.purok && <><span className="dot" /><span>{post.purok}</span></>}
            <span className="dot" />
            <span>{post.noticeType || post.category}</span>
          </div>
        </div>
        <div className="post-head-actions">
        {post.status
          ? user.role === 'OFFICIAL'
            ? <select className={`status status-select status-${post.status}`} aria-label="Update concern status"
                value={post.status} disabled={savingStatus} onChange={(e) => updateConcernStatus(e.target.value)}>
                {CONCERN_STEPS.map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}
              </select>
            : <span className={`status status-${post.status}`}>{post.status.replace('_', ' ')}</span>
          : null}
          {author.name === user.name
            ? <button className="icon-btn" aria-label="Manage post" title="Manage post" onClick={() => setEditing((value) => !value)}><MoreHorizontal size={18} /></button>
            : <button className="icon-btn" aria-label="Flag post" title="Flag post" onClick={() => setFlagTarget('post')}><MoreHorizontal size={18} /></button>}
        </div>
      </header>

      {flagTarget && <form className="flag-form" onSubmit={submitFlag}>
        <b>Flag this {flagTarget === 'post' ? 'post' : 'comment'}</b>
        <select value={flagReason} onChange={(e) => setFlagReason(e.target.value)} aria-label="Flag reason">
          <option value="SPAM">Spam</option><option value="HARASSMENT">Harassment</option><option value="MISINFORMATION">Misinformation</option><option value="INAPPROPRIATE">Inappropriate content</option><option value="OTHER">Other</option>
        </select>
        <button className="btn btn-primary btn-sm" type="submit">Submit flag</button><button className="link-btn" type="button" onClick={() => setFlagTarget(null)}>Cancel</button>
        {flagError && <div className="alert alert-error">{flagError}</div>}
      </form>}
      {editing && <form className="flag-form" onSubmit={saveEdit}>
        {post.category === 'Announcement' && <input className="input" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} placeholder="Announcement title" />}
        <textarea value={editBody} onChange={(event) => setEditBody(event.target.value)} aria-label="Edit post" />
        <button className="btn btn-primary btn-sm" type="submit" disabled={!editBody.trim()}>Save changes</button><button className="link-btn" type="button" onClick={removeOwnPost}>Delete post</button><button className="link-btn" type="button" onClick={() => setEditing(false)}>Cancel</button>
      </form>}

      <div className="post-body">
        {post.title && <h4>{post.title}</h4>}
        {post.body}
      </div>

      {post.status && <ConcernProgress status={post.status} />}

      {post.status && user.role === 'OFFICIAL' && (
        <div className="official-remark-editor">
          <input value={remark} onChange={(event) => setRemark(event.target.value)} maxLength={500}
            placeholder="Add an update for the resident (optional)" aria-label="Official concern update" />
          <span>Your remark is saved when you change the status above.</span>
        </div>
      )}

      {statusError && <div className="alert alert-error concern-status-error">{statusError}</div>}

      {post.latitude != null && post.longitude != null && <MapPreview latitude={post.latitude} longitude={post.longitude} label={post.location} />}

      {post.photoUrl && <img className="post-photo" src={post.photoUrl} alt="Uploaded with this post" loading="lazy" />}

      {post.remark && (
        <div className="official-remark"><b>Barangay update:</b> {post.remark}</div>
      )}

      {(post.likes > 0 || post.comments.length > 0) && (
        <div className="post-counts">
          <span>{post.likes > 0 && `${post.likes} ${post.likes === 1 ? 'like' : 'likes'}`}</span>
          <button className="link-btn" style={{ color: 'inherit', fontWeight: 400 }} onClick={() => setShowComments((v) => !v)}>
            {post.comments.length > 0 && `${post.comments.length} ${post.comments.length === 1 ? 'comment' : 'comments'}`}
          </button>
        </div>
      )}

      <div className="post-actions">
        <button className={post.liked ? 'liked' : ''} onClick={toggleLike} aria-pressed={!!post.liked}>
          <Heart size={18} /> Like
        </button>
        <button onClick={() => setShowComments((v) => !v)} aria-expanded={showComments}>
          <MessageCircle size={18} /> Comment
        </button>
        <button onClick={share} title="Copy post text">
          <Share2 size={18} /> Share
        </button>
      </div>

      {showComments && (
        <div className="comments">
          {post.comments.map((c) => (
            <div className="comment" key={c.id}>
              <Avatar name={c.author} size="sm" />
              <div className="comment-bubble"><b>{c.author}</b>{c.body}{c.author !== user.name && <button className="link-btn comment-flag" type="button" onClick={() => setFlagTarget(c.id)}>Flag</button>}</div>
            </div>
          ))}
          <form className="comment-form" onSubmit={addComment}>
            <Avatar name={user.name} size="sm" />
            <input placeholder="Write a comment…" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Write a comment" />
            <button className="icon-btn" type="submit" aria-label="Send comment" disabled={!draft.trim()}><Send size={17} /></button>
          </form>
          {commentError && <div className="alert alert-error" style={{ marginTop: 8 }}>{commentError}</div>}
        </div>
      )}
    </article>
  );
}

export default function Feed({ mode = 'all', user, token, onUnauthorized, barangayName, posts, setPosts }) {
  const cfg = MODE[mode];
  const [filter, setFilter] = useState('All');

  const canCompose = mode === 'notices' ? user.role === 'OFFICIAL' : user.role !== 'ADMIN';
  let visible = posts.filter(cfg.filter);
  if (mode === 'all' && filter !== 'All') visible = visible.filter((p) => p.category === filter);
  if (mode === 'concerns' && filter !== 'All') visible = visible.filter((p) => p.status === filter);
  // pinned first, then newest
  visible = [...visible].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || new Date(b.createdAt) - new Date(a.createdAt));

  const update = (next) => setPosts((all) => all.map((p) => (p.id === next.id ? next : p)));
  const add = async ({ photo, ...draft }) => {
    let created;
    if (draft.category === 'CONCERN') {
      const form = new FormData();
      form.append('post', new Blob([JSON.stringify(draft)], { type: 'application/json' }));
      form.append('photo', photo);
      created = await apiFetch('/api/posts/with-photo', { method: 'POST', token, body: form });
    } else {
      created = await apiFetch('/api/posts', { method: 'POST', token, body: draft });
    }
    if (photo && draft.category !== 'CONCERN') {
      const form = new FormData();
      form.append('photo', photo);
      try {
        created = await apiFetch(`/api/posts/${created.id}/photo`, { method: 'POST', token, body: form });
      } catch (error) {
        // Keep the successfully created text post visible if its separate image upload fails.
        setPosts((all) => [created, ...all]);
        throw error;
      }
    }
    setPosts((all) => [created, ...all]);
  };
  const addComment = async (postId, body) => {
    const comment = await apiFetch(`/api/posts/${postId}/comments`, {
      method: 'POST', token, body: { body }
    });
    setPosts((all) => all.map((post) => post.id === postId
      ? { ...post, comments: [...post.comments, comment] }
      : post));
  };
  const updateConcernStatus = async (postId, status, remark) => {
    const updated = await apiFetch(`/api/posts/${postId}/concern-status`, {
      method: 'PATCH', token, body: { status, remark }
    });
    setPosts((all) => all.map((post) => post.id === postId ? updated : post));
  };
  const flag = async (postId, target, reason) => {
    const path = target === 'post' ? `/api/posts/${postId}/flags` : `/api/posts/${postId}/comments/${target}/flags`;
    await apiFetch(path, { method: 'POST', token, body: { reason } });
  };
  const edit = async (postId, draft) => {
    const updated = await apiFetch(`/api/posts/${postId}`, { method: 'PATCH', token, body: draft });
    setPosts((all) => all.map((post) => post.id === postId ? updated : post));
  };
  const remove = async (postId) => {
    await apiFetch(`/api/posts/${postId}`, { method: 'DELETE', token });
    setPosts((all) => all.filter((post) => post.id !== postId));
  };

  const filters = mode === 'all' ? ['All', ...CATEGORIES] : mode === 'concerns' ? ['All', ...CONCERN_STEPS] : null;
  const mappableConcerns = posts.filter((post) => post.category === 'Concern' && post.latitude != null && post.longitude != null);

  return (
    <div className="feed">
      {canCompose && <Composer user={user} mode={mode} barangayName={barangayName} onPost={add} onUnauthorized={onUnauthorized} />}
      {mode === 'concerns' && <ConcernMap concerns={mappableConcerns} />}
      {mode === 'notices' && !canCompose && (
        <div className="alert alert-info"><Megaphone size={14} style={{ verticalAlign: '-2px' }} /> Only barangay officials can publish notices.</div>
      )}
      {filters && (
        <div className="filter-row" role="tablist" aria-label="Filter posts">
          {filters.map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={`chip${filter === f ? ' on' : ''}`} onClick={() => setFilter(f)}>
              {f === 'All' ? 'All' : f.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
            </button>
          ))}
        </div>
      )}
      {visible.length === 0
        ? <div className="panel empty">{cfg.empty}</div>
        : visible.map((p) => <PostCard key={p.id} post={p} user={user} onUpdate={update} onEdit={edit} onDelete={remove}
          onComment={addComment} onUpdateConcernStatus={updateConcernStatus} onFlag={flag} onUnauthorized={onUnauthorized} />)}
    </div>
  );
}
