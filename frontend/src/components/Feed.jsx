import React, { useState } from 'react';
import {
  BadgeCheck, Heart, MessageCircle, Share2, MoreHorizontal, MapPin, Pin, Send, ImagePlus, Megaphone
} from 'lucide-react';
import { Avatar, ROLE_BADGE } from '../ui.jsx';
import { CATEGORIES, NOTICE_TYPES, CONCERN_STEPS, timeAgo } from '../feedData.js';
import { apiFetch } from '../api.js';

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

function Composer({ user, mode, barangayName, onPost, onUnauthorized }) {
  const cfg = MODE[mode];
  // Only officials post announcements; residents start on "General".
  const categories = mode === 'all'
    ? (user.role === 'OFFICIAL' ? ['General', 'Announcement', 'Recommendation', 'Concern'] : ['General', 'Recommendation', 'Concern'])
    : cfg.categories;
  const [text, setText] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setSubmitError('');
    setSubmitting(true);
    try {
      await onPost({ category: mode === 'notices' ? 'ANNOUNCEMENT' : category.toUpperCase(), body });
      setText('');
      setLocation('');
    } catch (err) {
      if (err.status === 401) onUnauthorized(err.message);
      else setSubmitError(err.message || 'Unable to create your post.');
    } finally {
      setSubmitting(false);
    }
  };

  const isConcern = mode === 'concerns' || (mode === 'all' && category === 'Concern');

  return (
    <form className="composer" onSubmit={submit}>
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
        <div className="composer-row" style={{ marginTop: 6 }}>
          <MapPin size={18} style={{ color: 'var(--ink-3)', margin: '9px 12px 0 12px' }} />
          <input
            className="input"
            placeholder="Street or landmark (optional)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>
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
          <button type="button" className="chip" title="Photo uploads are coming soon" disabled>
            <ImagePlus size={14} style={{ verticalAlign: '-2px' }} /> Photo
          </button>
        </div>
        <button className="btn btn-primary btn-sm" type="submit" disabled={!text.trim() || submitting}>
          {submitting ? 'Posting...' : mode === 'concerns' ? 'Report' : 'Post'}
        </button>
      </div>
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

export function PostCard({ post, user, onUpdate }) {
  const [showComments, setShowComments] = useState(false);
  const [draft, setDraft] = useState('');
  const { author } = post;
  const isOfficial = author.role === 'OFFICIAL';

  const toggleLike = () => onUpdate({ ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) });

  const addComment = (e) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    onUpdate({ ...post, comments: [...post.comments, { id: `c-${Date.now()}`, author: user.name, body }] });
    setDraft('');
  };

  const share = async () => {
    const text = `${post.title ? post.title + ' — ' : ''}${post.body}`;
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard blocked; ignore */ }
  };

  return (
    <article className={`post${post.pinned ? ' pinned' : ''}`}>
      {post.pinned && <div className="post-pin"><Pin size={13} /> Pinned by the barangay</div>}
      <header className="post-head">
        <Avatar name={author.name} office={author.office} />
        <div className="post-meta">
          <div className="post-author">
            <b>{author.name}</b>
            {isOfficial && <BadgeCheck size={16} className="verified" aria-label="Verified official" />}
            {author.role !== 'RESIDENT' && (
              <span className={`badge ${ROLE_BADGE[author.role]}`}>{author.role === 'OFFICIAL' ? 'Official' : 'Admin'}</span>
            )}
          </div>
          <div className="post-sub">
            <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
            {post.purok && <><span className="dot" /><span>{post.purok}</span></>}
            <span className="dot" />
            <span>{post.noticeType || post.category}</span>
          </div>
        </div>
        {post.status
          ? <span className={`status status-${post.status}`}>{post.status.replace('_', ' ')}</span>
          : <button className="icon-btn" aria-label="More options"><MoreHorizontal size={18} /></button>}
      </header>

      <div className="post-body">
        {post.title && <h4>{post.title}</h4>}
        {post.body}
      </div>

      {post.status && <ConcernProgress status={post.status} />}

      {post.location && (
        <div className="post-media">
          <div className="map-thumb"><MapPin size={28} fill="currentColor" stroke="#fff" /></div>
          <div className="map-caption"><MapPin size={13} /> {post.location}</div>
        </div>
      )}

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
              <div className="comment-bubble"><b>{c.author}</b>{c.body}</div>
            </div>
          ))}
          <form className="comment-form" onSubmit={addComment}>
            <Avatar name={user.name} size="sm" />
            <input placeholder="Write a comment…" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Write a comment" />
            <button className="icon-btn" type="submit" aria-label="Send comment" disabled={!draft.trim()}><Send size={17} /></button>
          </form>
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
  const add = async (draft) => {
    const created = await apiFetch('/api/posts', { method: 'POST', token, body: draft });
    setPosts((all) => [created, ...all]);
  };

  const filters = mode === 'all' ? ['All', ...CATEGORIES] : mode === 'concerns' ? ['All', ...CONCERN_STEPS] : null;

  return (
    <div className="feed">
      {canCompose && <Composer user={user} mode={mode} barangayName={barangayName} onPost={add} onUnauthorized={onUnauthorized} />}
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
        : visible.map((p) => <PostCard key={p.id} post={p} user={user} onUpdate={update} />)}
    </div>
  );
}
