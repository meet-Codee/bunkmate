import { useState } from 'react'
import {
  AlertOctagon,
  Ban,
  Check,
  Code2,
  Copy,
  Eye,
  GitCompare,
  Link2,
  Lock,
  PartyPopper,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import type { SquadConfig, SquadMember, Subject, TimetableSlot } from '../types/bunkmate'
import {
  decodeSquadShareHash,
  encodeSquadShareUrl,
  generateCryptoToken,
  getShareLinkState,
} from '../utils/attendanceMath'

interface SquadBunkProps {
  squad: SquadConfig
  subjects: Subject[]
  timetable: TimetableSlot[]
  onUpdateSquad: (updater: (prev: SquadConfig) => SquadConfig) => void
  onToast: (msg: string) => void
}

export function SquadBunk({
  squad,
  subjects,
  timetable,
  onUpdateSquad,
  onToast,
}: SquadBunkProps) {
  const [copied, setCopied] = useState(false)
  const [alias, setAlias] = useState('')
  const [safeNow, setSafeNow] = useState(2)
  const [semBuf, setSemBuf] = useState(5)
  const [vibeNote, setVibeNote] = useState('Down for group bunk ✨')
  const [pasteLink, setPasteLink] = useState('')
  const [guardError, setGuardError] = useState<string | null>(null)
  const [showPublicJson, setShowPublicJson] = useState(false)

  // Optimistic locking demo state
  const [cancelDate, setCancelDate] = useState('2026-12-19')
  const [cancelSlot, setCancelSlot] = useState('Mon 09:00 AM')
  const [clientExpectedVersion, setClientExpectedVersion] = useState<number>(squad.version)

  const linkState = getShareLinkState(squad)
  const shareUrl = encodeSquadShareUrl(squad)

  const requireValidLink = (needEdit: boolean): boolean => {
    if (linkState !== 'ACTIVE') {
      setGuardError(`InvalidInput: Invite link is ${linkState} — reset token to reactivate.`)
      return false
    }
    if (needEdit && squad.permission !== 'EDIT') {
      setGuardError('InvalidInput: Invite link has VIEW_ONLY permission (edit blocked by FR6 guard).')
      return false
    }
    setGuardError(null)
    return true
  }

  const copyLink = () => {
    navigator.clipboard?.writeText(shareUrl)
    setCopied(true)
    onToast('Shareable Squad Invite URL copied! Send it to your friend.')
    setTimeout(() => setCopied(false), 2000)
  }

  const handleResetToken = () => {
    const tok = generateCryptoToken()
    onUpdateSquad((prev) => {
      const nextV = prev.version + 1
      setClientExpectedVersion(nextV)
      return {
        ...prev,
        token: tok,
        revoked: false,
        createdAt: Date.now(),
        version: nextV,
      }
    })
    setGuardError(null)
    onToast('Old token invalidated — new cryptographic invite token issued!')
  }

  const handleRevokeLink = () => {
    onUpdateSquad((prev) => ({
      ...prev,
      revoked: true,
      version: prev.version + 1,
    }))
    onToast('Invite link REVOKED (State -> REVOKED)')
  }

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault()
    if (!alias.trim()) return
    if (!requireValidLink(false)) return
    const newMember: SquadMember = {
      id: 'sq-' + Date.now(),
      alias: alias.trim(),
      avatar: alias.trim().slice(0, 2).toUpperCase(),
      safeSkipsNow: Math.max(0, Math.floor(safeNow)),
      semesterBuffer: Math.max(0, Math.floor(semBuf)),
      attendancePct: safeNow > 0 ? 82 : 75,
      vibeNote: vibeNote.trim() || 'Squad member',
    }
    onUpdateSquad((prev) => {
      const nextV = prev.version + 1
      setClientExpectedVersion(nextV)
      return {
        ...prev,
        version: nextV,
        members: [...prev.members, newMember],
      }
    })
    setAlias('')
    onToast(`${newMember.alias} joined ${squad.groupName}!`)
  }

  const adjustMemberBuffer = (id: string, delta: number) => {
    if (!requireValidLink(true)) return
    onUpdateSquad((prev) => {
      const nextV = prev.version + 1
      setClientExpectedVersion(nextV)
      return {
        ...prev,
        version: nextV,
        members: prev.members.map((m) =>
          m.id === id ? { ...m, safeSkipsNow: Math.max(0, m.safeSkipsNow + delta) } : m
        ),
      }
    })
  }

  const removeMember = (id: string) => {
    if (!requireValidLink(true)) return
    onUpdateSquad((prev) => {
      const nextV = prev.version + 1
      setClientExpectedVersion(nextV)
      return {
        ...prev,
        version: nextV,
        members: prev.members.filter((m) => m.id !== id),
      }
    })
  }

  const handleReportCancelledSlot = (forceStale = false) => {
    if (!requireValidLink(true)) return
    const expectedVer = forceStale ? Math.max(1, squad.version - 1) : clientExpectedVersion
    if (expectedVer !== squad.version) {
      setGuardError(
        `ConcurrencyError (NFR5): Version mismatch — expected v${expectedVer}, current group is v${squad.version}. Sync latest version before writing!`
      )
      return
    }
    setGuardError(null)
    onUpdateSquad((prev) => {
      const nextV = prev.version + 1
      setClientExpectedVersion(nextV)
      return {
        ...prev,
        version: nextV,
        cancelledSlots: [
          {
            id: 'cs-' + Date.now(),
            date: cancelDate,
            slotLabel: cancelSlot,
            reportedBy: 'Class Rep',
            versionAtEdit: nextV,
          },
          ...prev.cancelledSlots,
        ],
      }
    })
    onToast(`Cancelled slot synced via optimistic lock (v${squad.version} -> v${squad.version + 1})`)
  }

  const handleImportFriendLink = (e: React.FormEvent) => {
    e.preventDefault()
    const decoded = decodeSquadShareHash(pasteLink)
    if (!decoded) {
      setGuardError('InvalidInput: Could not decode Squad Bunk link. Paste a valid #squad=... URL.')
      return
    }
    if (decoded.rev) {
      setGuardError('InvalidInput: That invite link was REVOKED by its creator.')
      return
    }
    if (decoded.exp && Date.now() > decoded.exp) {
      setGuardError('InvalidInput: That invite link has EXPIRED.')
      return
    }
    setGuardError(null)
    onUpdateSquad((prev) => {
      const nextV = Math.max(prev.version, decoded.v) + 1
      setClientExpectedVersion(nextV)
      return {
        ...prev,
        groupName: decoded.g,
        token: decoded.t,
        permission: decoded.p,
        revoked: false,
        version: nextV,
        members: decoded.m.map((item, idx) => ({
          id: 'imp-' + idx + '-' + Date.now(),
          alias: item.a,
          avatar: item.a.slice(0, 2).toUpperCase(),
          safeSkipsNow: item.s,
          semesterBuffer: item.b,
          attendancePct: item.s > 0 ? 82 : 75,
          vibeNote: 'Synced via invite link 🔗',
        })),
      }
    })
    setPasteLink('')
    onToast(`Synced squad "${decoded.g}" (${decoded.m.length} members)!`)
  }

  const minGroupSkips =
    squad.members.length > 0 ? Math.min(...squad.members.map((m) => m.safeSkipsNow)) : 0
  const blockers = squad.members.filter((m) => m.safeSkipsNow <= 0)

  const publicViewObject = {
    group: squad.groupName,
    token_state: linkState,
    permission: squad.permission,
    version: squad.version,
    margins: Object.fromEntries(
      squad.members.map((m) => [
        m.alias,
        { safe_skips: m.safeSkipsNow, semester_buffer: m.semesterBuffer },
      ])
    ),
    cancelled_slots: squad.cancelledSlots.map((c) => ({ date: c.date, slot: c.slotLabel })),
    privacy_proof: 'Zero roll numbers (regNo), zero emails, zero raw attendance logs exposed (NFR4)',
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25">
            <Users className="h-3 w-3" /> StudyGroup &amp; ShareLink · FR6, NFR4 &amp; NFR5
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-2 text-white">
            Squad Bunk · {squad.groupName}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Copy your live URL and send it to friends — opening the link lets them join your Squad Bunk room directly!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-xs font-mono-num font-bold px-3 py-1.5 rounded-xl border ${
              linkState === 'ACTIVE'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
            }`}
          >
            Link State: {linkState}
          </span>
          <span className="text-xs font-mono-num px-3 py-1.5 rounded-xl bg-white/6 border border-white/10 text-cyan-300">
            Optimistic Lock v{squad.version}
          </span>
          <span className="text-xs font-mono-num px-3 py-1.5 rounded-xl bg-white/6 border border-white/10 text-slate-300 flex items-center gap-1.5">
            <Lock className="h-3 w-3 text-emerald-400" /> {squad.token}
          </span>
        </div>
      </div>

      {/* Guard / Concurrency Error Alert */}
      {guardError && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 p-4 text-xs text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertOctagon className="h-5 w-5 text-rose-400 shrink-0" />
            <span className="font-mono-num">{guardError}</span>
          </div>
          <button
            onClick={() => {
              setGuardError(null)
              setClientExpectedVersion(squad.version)
            }}
            className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold whitespace-nowrap cursor-pointer"
          >
            Sync v{squad.version} &amp; Dismiss
          </button>
        </div>
      )}

      {/* Group Verdict + Invite Controls */}
      <div
        className={`glass-card rounded-3xl p-6 border ${
          minGroupSkips > 0 ? 'border-emerald-500/35' : 'border-amber-500/35'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className={`h-14 w-14 rounded-2xl flex items-center justify-center shrink-0 ${
                minGroupSkips > 0
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {minGroupSkips > 0 ? (
                <PartyPopper className="h-7 w-7" />
              ) : (
                <ShieldAlert className="h-7 w-7" />
              )}
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                common_safe_slots() Verdict
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
                {minGroupSkips > 0
                  ? `ALL SAFE! Entire squad can skip up to ${minGroupSkips} class(es) together 🎉`
                  : `Blocked — ${blockers.map((b) => b.alias).join(', ')} has 0 safe skips right now ⚡`}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Share the URL below with your friend — it works 24/7 with zero login or roll-number exposure.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                onUpdateSquad((p) => ({
                  ...p,
                  permission: p.permission === 'EDIT' ? 'VIEW_ONLY' : 'EDIT',
                  version: p.version + 1,
                }))
              }
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              {squad.permission === 'EDIT' ? (
                <>
                  <Pencil className="h-3.5 w-3.5 text-cyan-400" /> Perm: EDIT
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-amber-400" /> Perm: VIEW_ONLY
                </>
              )}
            </button>

            <select
              value={squad.expiresInHours}
              onChange={(e) =>
                onUpdateSquad((p) => ({
                  ...p,
                  expiresInHours: Number(e.target.value),
                  createdAt: Date.now(),
                  version: p.version + 1,
                }))
              }
              className="rounded-xl bg-[#0d101b] border border-white/12 px-3 py-2 text-xs text-slate-200 outline-none"
            >
              <option value={1}>TTL: 1 hr</option>
              <option value={24}>TTL: 24 hrs</option>
              <option value={168}>TTL: 7 days</option>
            </select>

            <button
              onClick={handleRevokeLink}
              title="revoke() — Immediately invalidate link"
              className="flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300 cursor-pointer"
            >
              <Ban className="h-3.5 w-3.5" /> Revoke
            </button>

            <button
              onClick={handleResetToken}
              title="reset() — Generate fresh token & reactivate"
              className="flex items-center gap-1 px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reset Token
            </button>

            <button
              onClick={copyLink}
              className="accent-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied URL!' : 'Copy Friend Invite URL'}
            </button>
          </div>
        </div>

        {/* Share URL Box & Privacy JSON Toggle */}
        <div className="mt-4 pt-4 border-t border-white/8 flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[240px] flex items-center gap-2 rounded-xl bg-black/40 border border-white/10 px-3 py-2">
            <Link2 className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="w-full bg-transparent text-[11px] font-mono-num text-slate-300 outline-none"
            />
          </div>
          <button
            onClick={() => setShowPublicJson((v) => !v)}
            className="px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Code2 className="h-3.5 w-3.5" />
            {showPublicJson ? 'Hide public_view() JSON' : 'Inspect public_view() Privacy (NFR4)'}
          </button>
        </div>

        {showPublicJson && (
          <pre className="mt-3 rounded-2xl bg-black/55 border border-white/10 p-3.5 text-[11px] font-mono-num text-emerald-300 overflow-x-auto">
            {JSON.stringify(publicViewObject, null, 2)}
          </pre>
        )}
      </div>

      {/* Paste a Friend's Squad Link Bar */}
      <form
        onSubmit={handleImportFriendLink}
        className="glass-card rounded-2xl p-4 flex flex-wrap items-center gap-3"
      >
        <span className="text-xs font-bold text-white whitespace-nowrap">
          Got a Friend&apos;s Invite Link?
        </span>
        <input
          type="text"
          placeholder="Paste friend's BunkMate #squad=... link here to sync their squad..."
          value={pasteLink}
          onChange={(e) => setPasteLink(e.target.value)}
          className="flex-1 min-w-[220px] rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs font-mono-num text-white outline-none"
        />
        <button type="submit" className="accent-btn px-4 py-2 rounded-xl text-xs cursor-pointer">
          Join / Sync Link
        </button>
      </form>

      {/* Main Two Columns: Squad Members + Optimistic Locking & Group Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">
              Squad Safe-Skip Margins ({squad.members.length})
            </h3>
            <input
              type="text"
              value={squad.groupName}
              onChange={(e) =>
                onUpdateSquad((p) => ({ ...p, groupName: e.target.value || 'Squad HQ' }))
              }
              className="rounded-xl bg-black/35 border border-white/10 px-3 py-1 text-xs text-slate-200 outline-none w-44 text-right"
              title="Rename Study Group"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {squad.members.map((m) => (
              <div
                key={m.id}
                className="glass-card glass-card-hover rounded-2xl p-4 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[var(--accent-1)] to-[var(--accent-2)] flex items-center justify-center text-xs font-extrabold text-slate-950">
                      {m.avatar}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">{m.alias}</div>
                      <div className="text-[11px] text-slate-400">{m.vibeNote}</div>
                    </div>
                  </div>
                  {m.id !== 'sq-1' && (
                    <button
                      onClick={() => removeMember(m.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/8 px-3 py-2.5">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      safe_skips
                    </div>
                    <div
                      className={`font-mono-num text-xl font-extrabold ${
                        m.safeSkipsNow > 0 ? 'text-emerald-300' : 'text-rose-400'
                      }`}
                    >
                      {m.safeSkipsNow}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      sem_buffer
                    </div>
                    <div className="font-mono-num text-sm font-semibold text-cyan-300">
                      {m.semesterBuffer}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => adjustMemberBuffer(m.id, -1)}
                      className="h-7 w-7 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      onClick={() => adjustMemberBuffer(m.id, 1)}
                      className="h-7 w-7 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Join / Add Friend Form */}
          <form onSubmit={handleAddMember} className="glass-card rounded-2xl p-4 space-y-3">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-[var(--accent-1)]" /> Add Friend to Squad (`join()`)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                placeholder="Friend Alias (e.g. Kabir)"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                className="col-span-2 rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-white outline-none"
              />
              <input
                type="number"
                min={0}
                placeholder="Safe skips"
                value={safeNow}
                onChange={(e) => setSafeNow(Number(e.target.value))}
                className="rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs font-mono-num text-white outline-none"
              />
              <input
                type="number"
                min={0}
                placeholder="Sem buffer"
                value={semBuf}
                onChange={(e) => setSemBuf(Number(e.target.value))}
                className="rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs font-mono-num text-white outline-none"
              />
            </div>
            <div className="flex gap-2.5">
              <input
                type="text"
                placeholder="Vibe note"
                value={vibeNote}
                onChange={(e) => setVibeNote(e.target.value)}
                className="flex-1 rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-white outline-none"
              />
              <button type="submit" className="accent-btn px-4 py-2 rounded-xl text-xs cursor-pointer">
                Join Squad
              </button>
            </div>
          </form>

          {/* Optimistic-Locking Concurrency Lab (NFR5 / TC22) */}
          <div className="glass-card rounded-2xl p-4 space-y-3 border border-cyan-500/20">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <GitCompare className="h-4 w-4 text-cyan-400" />
                Optimistic-Locking Schedule Sync (`report_cancelled_slot` · NFR5)
              </span>
              <span className="text-[11px] font-mono-num text-cyan-300">
                Server: v{squad.version} | Your expected_version: v{clientExpectedVersion}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="date"
                value={cancelDate}
                onChange={(e) => setCancelDate(e.target.value)}
                className="rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs font-mono-num text-white outline-none"
              />
              <input
                type="text"
                value={cancelSlot}
                onChange={(e) => setCancelSlot(e.target.value)}
                placeholder="Slot (e.g. Mon 09:00)"
                className="rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-white outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleReportCancelledSlot(false)}
                className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-bold text-emerald-300 cursor-pointer"
              >
                Report Cancelled Slot (v{clientExpectedVersion} → v{squad.version + 1})
              </button>
              <button
                type="button"
                onClick={() => handleReportCancelledSlot(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-bold text-amber-300 cursor-pointer"
              >
                Simulate Stale Concurrent Write (Trigger ConcurrencyError)
              </button>
            </div>
            {squad.cancelledSlots.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {squad.cancelledSlots.slice(0, 3).map((cs) => (
                  <div
                    key={cs.id}
                    className="text-[11px] font-mono-num text-slate-300 bg-black/35 rounded-lg px-2.5 py-1.5 flex justify-between"
                  >
                    <span>
                      {cs.date} · {cs.slotLabel} ({cs.reportedBy})
                    </span>
                    <span className="text-cyan-300">committed @ v{cs.versionAtEdit}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Common Safe Slots Matrix */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" /> Group Bunk Candidate Slots
            </h3>
            <span className="text-[11px] font-mono-num text-slate-400">
              Min squad skips = {minGroupSkips}
            </span>
          </div>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {timetable.map((slot) => {
              const sub = subjects.find((s) => s.id === slot.subjectId)
              const everyoneSafe = linkState === 'ACTIVE' && minGroupSkips >= slot.classesCount
              return (
                <div
                  key={slot.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl p-3 border ${
                    everyoneSafe
                      ? 'bg-emerald-500/10 border-emerald-500/25'
                      : 'bg-black/35 border-white/8'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">{slot.day}</span>
                      <span className="text-[11px] font-mono-num text-slate-400">
                        {slot.slotLabel}
                      </span>
                      <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-white/8 text-slate-300">
                        {slot.classesCount} hr
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      {sub ? `${sub.code} · ${sub.name}` : 'Scheduled Lecture'}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg whitespace-nowrap ${
                      everyoneSafe
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {everyoneSafe ? 'ALL SAFE 🎉' : 'HOLD UP ⚡'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
