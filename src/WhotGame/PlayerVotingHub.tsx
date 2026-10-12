import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy,
} from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../auth/AuthContext'
import './whot.css'
import './roadmap.css'

const SEED_PROPOSALS = [
  {
    id: "seed-jackpot",
    title: "Jackpot Variant (Teams)",
    description: "4/6/8 player team Whot. Partner with opposite seats, pass cards to stack matching shapes, signal your teammate, and play for the jackpot pot.",
    tag: "Gameplay",
    votes: 0,
  },
  {
    id: 'seed-0',
    title: 'Spectator Mode',
    description: 'Watch live matches without affecting matchmaking or rankings.',
    tag: 'Gameplay',
    votes: 0,
  },
  {
    id: 'seed-1',
    title: 'Friend System',
    description: 'Add friends, see when they are online, and invite them to private rooms.',
    tag: 'Social',
    votes: 0,
  },
  {
    id: 'seed-2',
    title: 'Custom House Rules',
    description: 'Toggle optional rules per lobby: Stacking, Last-card penalty, Carry-over Whot.',
    tag: 'Gameplay',
    votes: 0,
  },
  {
    id: 'seed-3',
    title: '2v2 Teams',
    description: 'Partner up. Two teams of two share victory and Elo deltas.',
    tag: 'Gameplay',
    votes: 0,
  },
  {
    id: 'seed-4',
    title: 'Live Tournaments',
    description: 'Bracket-style elimination events with prize Elo and exclusive badges.',
    tag: 'Competitive',
    votes: 0,
  },
  {
    id: 'seed-5',
    title: 'Mobile Haptics',
    description: 'Vibration feedback for card plays, penalties, and wins on mobile.',
    tag: 'Mobile',
    votes: 0,
  },
]

interface Proposal {
  id: string
  title: string
  description: string
  tag: string
  votes: number
  createdAt?: unknown
}

const TAG_BG: Record<string, string> = {
  Gameplay: 'rgba(82,205,176,0.18)',
  Social: 'rgba(212,175,55,0.15)',
  Competitive: 'rgba(212,134,58,0.18)',
  Mobile: 'rgba(148,163,184,0.15)',
  Experience: 'rgba(45,212,191,0.12)',
  Spectator: 'rgba(148,163,184,0.15)',
}

const TAG_FG: Record<string, string> = {
  Gameplay: '#52cdb0',
  Social: '#D4AF37',
  Competitive: '#d4863a',
  Mobile: '#94a3b8',
  Experience: '#2dd4bf',
  Spectator: '#94a3b8',
}

const COLL = 'votingProposals'
const VOTER_COLL = 'votingRecords'

async function seedIfEmpty() {
  const snap = await getDocs(collection(db, COLL))
  if (!snap.empty) return
  await Promise.all(
    SEED_PROPOSALS.map((p, i) =>
      setDoc(doc(db, COLL, `seed-${i}`), {
        title: p.title,
        description: p.description,
        tag: p.tag,
        votes: 0,
        createdAt: serverTimestamp(),
      })
    )
  )
}

function IconBack() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  )
}
function IconUp() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="18 15 12 9 6 15" />
    </svg>
  )
}
function IconCheck() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}
function IconTrash() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
    </svg>
  )
}
function IconPlus() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}
function IconMap() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
      <line x1="9" y1="3" x2="9" y2="18" />
      <line x1="15" y1="6" x2="15" y2="21" />
    </svg>
  )
}

export default function PlayerVotingHub() {
  const { currentUser, isAdmin } = useAuth()
  const uid = currentUser?.uid || null

  const [proposals, setProposals] = useState<Proposal[]>([])
  const [votedIds, setVotedIds] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [seeded, setSeeded] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [formTitle, setFormTitle] = useState('')
  const [formDesc, setFormDesc] = useState('')
  const [formTag, setFormTag] = useState('Gameplay')
  const [formErr, setFormErr] = useState('')

  // Always show something: Firestore data if loaded, otherwise local seed fallback
  const displayProposals = useMemo<Proposal[]>(() => {
    if (Array.isArray(proposals) && proposals.length > 0) return proposals
    return SEED_PROPOSALS.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      tag: p.tag,
      votes: p.votes,
    }))
  }, [proposals])

  useEffect(() => {
    if (seeded) return
    seedIfEmpty()
      .then(() => setSeeded(true))
      .catch(() => setSeeded(true))
  }, [seeded])

  useEffect(() => {
    if (!seeded) return
    const q = query(collection(db, COLL), orderBy('votes', 'desc'))
    return onSnapshot(
      q,
      (snap) => {
        setProposals(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Proposal, 'id'>),
          }))
        )
      },
      () => {
        // Keep seed fallback if listener fails
      }
    )
  }, [seeded])

  useEffect(() => {
    if (!uid) return
    return onSnapshot(doc(db, VOTER_COLL, uid), (snap) => {
      const data = snap.data() as { votedIds?: string[] } | undefined
      setVotedIds(data?.votedIds || [])
    })
  }, [uid])

  const vote = useCallback(
    async (proposalId: string) => {
      if (!uid) {
        alert("Please sign in to vote on roadmap proposals!");
        return
      }
      if (busy) return
      // Don't allow votes on pure local fallback IDs before seed exists in Firestore
      

      const alreadyVoted = votedIds.includes(proposalId)
      setBusy(proposalId)
      try {
        const proposalRef = doc(db, COLL, proposalId)
        const voterRef = doc(db, VOTER_COLL, uid)
        await runTransaction(db, async (tx) => {
          const pSnap = await tx.get(proposalRef)
          if (!pSnap.exists()) {
            const fallback = SEED_PROPOSALS.find((s) => s.id === proposalId)
            tx.set(proposalRef, {
              title: fallback?.title || "Community Proposal",
              description: fallback?.description || "",
              tag: fallback?.tag || "Gameplay",
              votes: 1,
              createdAt: serverTimestamp(),
            })
            tx.set(voterRef, { votedIds: [...votedIds, proposalId] }, { merge: true })
            return
          }
          const current = (pSnap.data().votes as number) || 0
          if (alreadyVoted) {
            tx.update(proposalRef, { votes: Math.max(0, current - 1) })
            tx.set(voterRef, { votedIds: votedIds.filter((id) => id !== proposalId) }, { merge: true })
          } else {
            tx.update(proposalRef, { votes: current + 1 })
            tx.set(voterRef, { votedIds: [...votedIds, proposalId] }, { merge: true })
          }
        })
      } catch {
        /* snapshot reverts optimistically */
      } finally {
        setBusy(null)
      }
    },
    [uid, busy, votedIds, proposals.length]
  )

  const deleteProposal = useCallback(
    async (id: string) => {
      if (!isAdmin || busy) return
      setBusy(id)
      try {
        await deleteDoc(doc(db, COLL, id))
      } finally {
        setBusy(null)
      }
    },
    [isAdmin, busy]
  )

  const addProposal = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      setFormErr('')
      if (!formTitle.trim()) {
        setFormErr('Title is required.')
        return
      }
      setBusy('new')
      try {
        await setDoc(doc(collection(db, COLL)), {
          title: formTitle.trim(),
          description: formDesc.trim(),
          tag: formTag,
          votes: 0,
          createdAt: serverTimestamp(),
        })
        setFormTitle('')
        setFormDesc('')
        setShowForm(false)
      } catch (err) {
        setFormErr(err instanceof Error ? err.message : 'Failed to add proposal.')
      } finally {
        setBusy(null)
      }
    },
    [formTitle, formDesc, formTag]
  )

  return (
    <div className="roadmap-root">
      <header className="roadmap-header">
        <Link to="/whot/menu" className="roadmap-back" aria-label="Back to menu">
          <IconBack /> Menu
        </Link>
        <div className="roadmap-title-row">
          <span className="roadmap-icon">
            <IconMap />
          </span>
          <div>
            <h1 className="roadmap-h1">Player Voting Hub</h1>
            <p className="roadmap-sub">Vote on features you want built. One vote per proposal.</p>
          </div>
        </div>
        {isAdmin && (
          <button type="button" className="roadmap-add-btn" onClick={() => setShowForm((v) => !v)}>
            <IconPlus /> Add Proposal
          </button>
        )}
      </header>

      {isAdmin && showForm && (
        <form className="roadmap-form glass-panel" onSubmit={addProposal}>
          <h2 className="roadmap-form-title">New Proposal</h2>
          <label className="roadmap-label">
            Title
            <input
              className="roadmap-input"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              maxLength={80}
              required
              placeholder="Feature name"
            />
          </label>
          <label className="roadmap-label">
            Description
            <textarea
              className="roadmap-input roadmap-textarea"
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              maxLength={280}
              placeholder="Short description (optional)"
            />
          </label>
          <label className="roadmap-label">
            Tag
            <select className="roadmap-input" value={formTag} onChange={(e) => setFormTag(e.target.value)}>
              {Object.keys(TAG_BG).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {formErr && <p className="roadmap-form-err">{formErr}</p>}
          <div className="roadmap-form-actions">
            <button type="submit" className="roadmap-submit-btn" disabled={!!busy}>
              {busy === 'new' ? 'Adding…' : 'Add'}
            </button>
            <button type="button" className="roadmap-cancel-btn" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {!uid && (
        <p className="roadmap-login-notice">
          <Link to="/login" className="roadmap-login-link">
            Sign in
          </Link>{' '}
          to vote on proposals.
        </p>
      )}

      <section className="roadmap-grid" aria-label="Feature proposals">
        {displayProposals.length === 0 && <p className="roadmap-empty">No proposals yet.</p>}
        {displayProposals.map((p: Proposal) => {
          const voted = votedIds.includes(p.id)
          const isBusy = busy === p.id
          return (
            <article
              key={p.id}
              className={`roadmap-card glass-panel${voted ? ' is-voted' : ''}`}
              aria-label={`${p.title} — ${p.votes} votes`}
            >
              <span
                className="roadmap-tag"
                style={{
                  background: TAG_BG[p.tag] || 'rgba(148,163,184,0.15)',
                  color: TAG_FG[p.tag] || '#94a3b8',
                }}
              >
                {p.tag}
              </span>
              <h2 className="roadmap-card-title">{p.title}</h2>
              {p.description && <p className="roadmap-card-desc">{p.description}</p>}
              <div className="roadmap-vote-row">
                <button
                  type="button"
                  className={`roadmap-vote-btn${voted ? ' is-voted' : ''}`}
                  onClick={() => void vote(p.id)}
                  disabled={!uid || isBusy}
                  aria-pressed={voted}
                  aria-label={voted ? `Unvote ${p.title}` : `Vote for ${p.title}`}
                >
                  {voted ? <IconCheck /> : <IconUp />}
                  <span className="roadmap-vote-count">{p.votes}</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    className="roadmap-delete-btn"
                    onClick={() => void deleteProposal(p.id)}
                    disabled={isBusy}
                    aria-label={`Delete proposal: ${p.title}`}
                    title="Delete proposal"
                  >
                    <IconTrash />
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}