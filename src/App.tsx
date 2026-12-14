import { useCallback, useEffect, useState } from 'react'
import { Command, PartyPopper, Search, UserCog, X } from 'lucide-react'
import { AlertsAndTests } from './components/AlertsAndTests'
import { ArchitectureStudio } from './components/ArchitectureStudio'
import { Dashboard } from './components/Dashboard'
import { Navbar, type NavTab } from './components/Navbar'
import { Simulator } from './components/Simulator'
import { SquadBunk } from './components/SquadBunk'
import { Timetable } from './components/Timetable'
import { DEFAULT_STATE } from './data/defaults'
import type {
  AlertLog,
  AppState,
  CalendarException,
  SharedSquadPayload,
  SquadConfig,
  StudentProfile,
  Subject,
  TimetableSlot,
  VibeTheme,
} from './types/bunkmate'
import {
  analyzeAttendance,
  countRemainingFromTimetable,
  decodeSquadShareHash,
  encodeSquadShareUrl,
} from './utils/attendanceMath'

const STORAGE_KEY = 'bunkmate_ultra_4k_v3_state'

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (parsed.subjects && parsed.profile && parsed.squad) {
        return {
          ...DEFAULT_STATE,
          ...parsed,
          profile: { ...DEFAULT_STATE.profile, ...parsed.profile },
          squad: {
            ...DEFAULT_STATE.squad,
            ...parsed.squad,
            cancelledSlots: parsed.squad.cancelledSlots || [],
          },
        }
      }
    }
  } catch {
    // fallback to default
  }
  return DEFAULT_STATE
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState)
  const [history, setHistory] = useState<AppState[]>([])
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')
  const [simSubjectId, setSimSubjectId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  // Modals: Ctrl+K Command Palette, Profile/Friend Mode, & Shared URL Squad Invite
  const [showPalette, setShowPalette] = useState(false)
  const [paletteQuery, setPaletteQuery] = useState('')
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [profileDraft, setProfileDraft] = useState<StudentProfile>(state.profile)
  const [incomingInvite, setIncomingInvite] = useState<SharedSquadPayload | null>(null)
  const [joinAlias, setJoinAlias] = useState('')
  const [joinSkips, setJoinSkips] = useState(3)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2800)
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state])

  useEffect(() => {
    document.documentElement.setAttribute('data-vibe', state.vibe)
  }, [state.vibe])

  // Detect real incoming #squad=... URL shared with a friend!
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash.startsWith('#squad=')) {
        const decoded = decodeSquadShareHash(window.location.hash)
        if (decoded) {
          setIncomingInvite(decoded)
          setActiveTab('squad')
        }
      }
    }
    checkHash()
    window.addEventListener('hashchange', checkHash)
    return () => window.removeEventListener('hashchange', checkHash)
  }, [])

  // Keyboard shortcuts: Ctrl/Cmd+K for Command Palette, 1-6 when not typing in input
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setShowPalette((v) => !v)
        return
      }
      if (e.key === 'Escape') {
        setShowPalette(false)
        setShowProfileModal(false)
        return
      }
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const map: Record<string, NavTab> = {
        '1': 'dashboard',
        '2': 'simulator',
        '3': 'timetable',
        '4': 'squad',
        '5': 'architecture',
        '6': 'alerts',
      }
      if (map[e.key]) setActiveTab(map[e.key])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const pushUndoSnapshot = (prev: AppState) => {
    setHistory((h) => [prev, ...h].slice(0, 15))
  }

  const handleUndo = () => {
    if (history.length === 0) return
    const [latest, ...rest] = history
    setState(latest)
    setHistory(rest)
    showToast('Undid last action ↺')
  }

  const todayIso = new Date().toISOString().slice(0, 10)

  const getRemaining = useCallback(
    (sub: Subject) => {
      if (!sub.useTimetableRemaining) return sub.manualRemaining
      const computed = countRemainingFromTimetable(
        sub.id,
        state.timetable,
        state.exceptions,
        todayIso,
        state.profile.semesterEnd
      )
      return computed > 0 ? computed : sub.manualRemaining
    },
    [state.timetable, state.exceptions, state.profile.semesterEnd, todayIso]
  )

  const syncSquadLeader = (subjects: Subject[], prevSquad: SquadConfig, leaderName: string): SquadConfig => {
    const totA = subjects.reduce((a, s) => a + s.attended, 0)
    const totC = subjects.reduce((a, s) => a + s.conducted, 0)
    const totR = subjects.reduce((a, s) => a + getRemaining(s), 0)
    const overall = analyzeAttendance(totA, totC, totR, 75)
    const firstName = leaderName.split(' ')[0] || 'You'
    return {
      ...prevSquad,
      members: prevSquad.members.map((m) =>
        m.id === 'sq-1'
          ? {
              ...m,
              alias: `${firstName} (You)`,
              avatar: leaderName
                .split(' ')
                .slice(0, 2)
                .map((x) => x[0] || '')
                .join('')
                .toUpperCase() || 'YO',
              safeSkipsNow: overall.safeSkipsNow,
              semesterBuffer: overall.safeSkipsSemester,
              attendancePct: overall.percentage,
              vibeNote: `${overall.standingState} · ${overall.safeSkipsNow} skips`,
            }
          : m
      ),
    }
  }

  const handleLogClass = (subjectId: string, action: 'attend' | 'bunk') => {
    setState((prev) => {
      pushUndoSnapshot(prev)
      const newAlerts: AlertLog[] = []
      const updatedSubjects = prev.subjects.map((s) => {
        if (s.id !== subjectId) return s
        const nextConducted = s.conducted + 1
        const nextAttended = action === 'attend' ? s.attended + 1 : s.attended
        const nextRem = Math.max(0, s.manualRemaining - 1)
        const analysis = analyzeAttendance(nextAttended, nextConducted, nextRem, s.targetPct)
        if (
          action === 'bunk' &&
          (analysis.standingState === 'AT_EDGE' ||
            analysis.standingState === 'BELOW_75_RECOVERABLE' ||
            analysis.standingState === 'CRITICAL_UNREACHABLE')
        ) {
          const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          for (const ch of ['Email', 'SMS'] as const) {
            newAlerts.push({
              id: `al-${ch}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              timestamp: ts,
              channel: ch,
              severity: analysis.isEligible ? 'warning' : 'critical',
              subjectName: `${s.name} (${s.code})`,
              stateCode: analysis.standingState,
              message: analysis.warningText || 'Attendance threshold alert triggered.',
            })
          }
        }
        return {
          ...s,
          attended: nextAttended,
          conducted: nextConducted,
          manualRemaining: nextRem,
        }
      })

      return {
        ...prev,
        profile: {
          ...prev.profile,
          streakDays: action === 'attend' ? prev.profile.streakDays + 1 : prev.profile.streakDays,
        },
        subjects: updatedSubjects,
        squad: syncSquadLeader(updatedSubjects, prev.squad, prev.profile.name),
        alertLogs: [...newAlerts, ...prev.alertLogs],
      }
    })

    showToast(
      action === 'attend'
        ? 'Logged +1 Present ✓ Buffers & streak updated!'
        : 'Logged +1 Bunk — recalculated buffers & FR5 alerts!'
    )
  }

  const handleUpdateSubject = (updated: Subject) => {
    setState((prev) => {
      pushUndoSnapshot(prev)
      const nextSubs = prev.subjects.map((s) => (s.id === updated.id ? updated : s))
      return {
        ...prev,
        subjects: nextSubs,
        squad: syncSquadLeader(nextSubs, prev.squad, prev.profile.name),
      }
    })
  }

  const handleAddSubject = (sub: Omit<Subject, 'id'>) => {
    setState((prev) => {
      pushUndoSnapshot(prev)
      const nextSubs = [...prev.subjects, { ...sub, id: 'sub-' + Date.now() }]
      return {
        ...prev,
        subjects: nextSubs,
        squad: syncSquadLeader(nextSubs, prev.squad, prev.profile.name),
      }
    })
    showToast(`Added ${sub.code} (${sub.name})`)
  }

  const handleDeleteSubject = (id: string) => {
    setState((prev) => {
      pushUndoSnapshot(prev)
      const nextSubs = prev.subjects.filter((s) => s.id !== id)
      return {
        ...prev,
        subjects: nextSubs,
        timetable: prev.timetable.filter((t) => t.subjectId !== id),
        squad: syncSquadLeader(nextSubs, prev.squad, prev.profile.name),
      }
    })
    showToast('Subject removed (click Undo to restore)')
  }

  const handleUpdateDates = (start: string, end: string) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, semesterStart: start, semesterEnd: end },
    }))
  }

  const handleAddSlot = (slot: Omit<TimetableSlot, 'id'>) => {
    setState((prev) => ({
      ...prev,
      timetable: [...prev.timetable, { ...slot, id: 'tt-' + Date.now() }],
    }))
    showToast(`Added ${slot.day} ${slot.slotLabel} slot`)
  }

  const handleDeleteSlot = (id: string) => {
    setState((prev) => ({
      ...prev,
      timetable: prev.timetable.filter((t) => t.id !== id),
    }))
  }

  const handleAddException = (ex: Omit<CalendarException, 'id'>) => {
    setState((prev) => ({
      ...prev,
      exceptions: [{ ...ex, id: 'ex-' + Date.now() }, ...prev.exceptions],
    }))
    showToast('Calendar exception logged — buffers recalculated!')
  }

  const handleDeleteException = (id: string) => {
    setState((prev) => ({
      ...prev,
      exceptions: prev.exceptions.filter((e) => e.id !== id),
    }))
  }

  const handleUpdateSquad = (updater: (prev: SquadConfig) => SquadConfig) => {
    setState((prev) => ({ ...prev, squad: updater(prev.squad) }))
  }

  const handleDispatchAlert = (log: Omit<AlertLog, 'id'>) => {
    setState((prev) => ({
      ...prev,
      alertLogs: [{ ...log, id: 'al-' + Date.now() }, ...prev.alertLogs],
    }))
    showToast(`Dispatched ${log.channel} notification ✓`)
  }

  const handleAcceptInvite = (e: React.FormEvent) => {
    e.preventDefault()
    if (!incomingInvite) return
    const importedMembers = incomingInvite.m.map((item, idx) => ({
      id: 'inv-' + idx + '-' + Date.now(),
      alias: item.a,
      avatar: item.a.slice(0, 2).toUpperCase(),
      safeSkipsNow: item.s,
      semesterBuffer: item.b,
      attendancePct: item.s > 0 ? 82 : 75,
      vibeNote: 'Synced via shared URL',
    }))
    if (joinAlias.trim()) {
      importedMembers.push({
        id: 'inv-self-' + Date.now(),
        alias: joinAlias.trim(),
        avatar: joinAlias.trim().slice(0, 2).toUpperCase(),
        safeSkipsNow: Math.max(0, Math.floor(joinSkips)),
        semesterBuffer: Math.max(0, Math.floor(joinSkips) + 2),
        attendancePct: joinSkips > 0 ? 82 : 75,
        vibeNote: 'Joined via friend link 🎉',
      })
    }
    setState((prev) => ({
      ...prev,
      squad: {
        ...prev.squad,
        groupName: incomingInvite.g,
        token: incomingInvite.t,
        permission: incomingInvite.p,
        revoked: incomingInvite.rev,
        version: incomingInvite.v + 1,
        members: importedMembers,
      },
    }))
    window.history.replaceState(null, '', window.location.pathname)
    setIncomingInvite(null)
    showToast(`Joined "${incomingInvite.g}"! Copy the updated invite link to share back.`)
  }

  const activeAlertCount = state.subjects.filter((s) => {
    const a = analyzeAttendance(s.attended, s.conducted, getRemaining(s), s.targetPct)
    return a.warningText !== null
  }).length

  const paletteActions = [
    { label: 'Go to Command Center (Dashboard)', hint: 'Key 1', run: () => setActiveTab('dashboard') },
    { label: 'Open What-If Trajectory Simulator', hint: 'Key 2', run: () => setActiveTab('simulator') },
    { label: 'Open Smart Timetable & Holiday Engine', hint: 'Key 3', run: () => setActiveTab('timetable') },
    { label: 'Open Squad Bunk & Friend Invite Links', hint: 'Key 4', run: () => setActiveTab('squad') },
    { label: 'Open Software Architecture & UML Studio (Labs 1–8)', hint: 'Key 5', run: () => setActiveTab('architecture') },
    { label: 'Open Lab 10 CLI Console & Run All 23 Tests', hint: 'Key 6', run: () => setActiveTab('alerts') },
    {
      label: 'Copy Squad Bunk Invite URL for Friend',
      hint: 'FR6',
      run: () => {
        navigator.clipboard?.writeText(encodeSquadShareUrl(state.squad))
        showToast('Copied Squad Bunk Invite Link!')
      },
    },
    {
      label: 'Edit Profile / Switch to Friend Mode',
      hint: 'Profile',
      run: () => {
        setProfileDraft(state.profile)
        setShowProfileModal(true)
      },
    },
    { label: 'Switch Theme: Cyber Violet (Dark)', hint: 'Vibe', run: () => setState((p) => ({ ...p, vibe: 'cyber' })) },
    { label: 'Switch Theme: Acid Mint (Neon)', hint: 'Vibe', run: () => setState((p) => ({ ...p, vibe: 'acid' })) },
    { label: 'Switch Theme: Sunset Flare (Warm)', hint: 'Vibe', run: () => setState((p) => ({ ...p, vibe: 'sunset' })) },
    { label: 'Switch Theme: Daylight Frost (Light)', hint: 'Vibe', run: () => setState((p) => ({ ...p, vibe: 'frost' })) },
    {
      label: 'Reset All Data to Meet Amit Dharaiya Demo Defaults',
      hint: 'Reset',
      run: () => {
        setState(DEFAULT_STATE)
        showToast('Reset to default demo data')
      },
    },
  ].filter((a) => !paletteQuery.trim() || a.label.toLowerCase().includes(paletteQuery.toLowerCase()))

  return (
    <div className="min-h-screen relative flex flex-col">
      <div className="ambient-bg" />
      <div className="grid-overlay" />

      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        vibe={state.vibe}
        setVibe={(v: VibeTheme) => setState((prev) => ({ ...prev, vibe: v }))}
        alertCount={activeAlertCount}
        profile={state.profile}
        canUndo={history.length > 0}
        onUndo={handleUndo}
        onOpenPalette={() => setShowPalette(true)}
        onOpenProfileModal={() => {
          setProfileDraft(state.profile)
          setShowProfileModal(true)
        }}
      />

      <main className="flex-1 mx-auto w-full max-w-[1400px] px-3 sm:px-5 py-5">
        {activeTab === 'dashboard' && (
          <Dashboard
            profile={state.profile}
            subjects={state.subjects}
            timetable={state.timetable}
            exceptions={state.exceptions}
            getRemaining={getRemaining}
            onLogClass={handleLogClass}
            onUpdateSubject={handleUpdateSubject}
            onAddSubject={handleAddSubject}
            onDeleteSubject={handleDeleteSubject}
            onOpenInSimulator={(id) => {
              setSimSubjectId(id)
              setActiveTab('simulator')
            }}
          />
        )}

        {activeTab === 'simulator' && (
          <Simulator
            subjects={state.subjects}
            selectedSubjectId={simSubjectId}
            getRemaining={getRemaining}
          />
        )}

        {activeTab === 'timetable' && (
          <Timetable
            profile={state.profile}
            subjects={state.subjects}
            timetable={state.timetable}
            exceptions={state.exceptions}
            getRemaining={getRemaining}
            onUpdateDates={handleUpdateDates}
            onAddSlot={handleAddSlot}
            onDeleteSlot={handleDeleteSlot}
            onAddException={handleAddException}
            onDeleteException={handleDeleteException}
          />
        )}

        {activeTab === 'squad' && (
          <SquadBunk
            squad={state.squad}
            subjects={state.subjects}
            timetable={state.timetable}
            onUpdateSquad={handleUpdateSquad}
            onToast={showToast}
          />
        )}

        {activeTab === 'architecture' && <ArchitectureStudio />}

        {activeTab === 'alerts' && (
          <AlertsAndTests
            state={state}
            getRemaining={getRemaining}
            onDispatchAlert={handleDispatchAlert}
            onImportState={(newState) => {
              setState(newState)
              showToast('Backup imported ✓')
            }}
            onResetDemo={() => {
              setState(DEFAULT_STATE)
              setHistory([])
              showToast('Reset to default demo data')
            }}
          />
        )}
      </main>

      <footer className="mx-auto w-full max-w-[1400px] px-4 py-5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div>
          <strong className="text-white">BunkMate 4K Ultra OS</strong> · Engineered by{' '}
          <span className="text-white font-semibold">{state.profile.name}</span> ({state.profile.regNo}) ·{' '}
          {state.profile.university} · CSC203B
        </div>
        <div className="font-mono-num">
          23/23 Unit Tests Verified · Exact Integer Arithmetic · Active 24/7
        </div>
      </footer>

      {/* CTRL+K COMMAND PALETTE MODAL */}
      {showPalette && (
        <div
          onClick={() => setShowPalette(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-start justify-center pt-20 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card rounded-3xl max-w-lg w-full overflow-hidden border border-white/15"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
              <Search className="h-4 w-4 text-cyan-400" />
              <input
                type="text"
                autoFocus
                placeholder="Type a command (e.g. Simulator, UML, Theme, Friend, Tests)..."
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                className="flex-1 bg-transparent text-sm text-white outline-none"
              />
              <button
                onClick={() => setShowPalette(false)}
                className="text-xs font-mono-num px-2 py-0.5 rounded bg-white/8 text-slate-400 cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {paletteActions.map((act) => (
                <button
                  key={act.label}
                  onClick={() => {
                    act.run()
                    setShowPalette(false)
                    setPaletteQuery('')
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-left text-xs font-medium text-slate-200 cursor-pointer transition"
                >
                  <span className="flex items-center gap-2">
                    <Command className="h-3.5 w-3.5 text-[var(--accent-1)]" />
                    {act.label}
                  </span>
                  <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-white/8 text-slate-400">
                    {act.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PROFILE / FRIEND SWITCHER MODAL */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl max-w-md w-full p-6 border border-white/15 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <UserCog className="h-5 w-5 text-cyan-400" /> Student Profile / Friend Mode
              </h3>
              <button
                onClick={() => setShowProfileModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Personalize BunkMate for yourself or switch to Friend Mode — everything saves locally in your own browser!
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-[11px] text-slate-400 font-semibold">Student Name</label>
                <input
                  type="text"
                  value={profileDraft.name}
                  onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Roll / Reg No.</label>
                  <input
                    type="text"
                    value={profileDraft.regNo}
                    onChange={(e) => setProfileDraft({ ...profileDraft, regNo: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm font-mono-num text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Semester / Branch</label>
                  <input
                    type="text"
                    value={profileDraft.semester}
                    onChange={(e) => setProfileDraft({ ...profileDraft, semester: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Alert Email</label>
                  <input
                    type="email"
                    value={profileDraft.email}
                    onChange={(e) => setProfileDraft({ ...profileDraft, email: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Alert SMS Phone</label>
                  <input
                    type="text"
                    value={profileDraft.phone}
                    onChange={(e) => setProfileDraft({ ...profileDraft, phone: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  setProfileDraft({
                    ...profileDraft,
                    name: 'Friend Guest',
                    regNo: 'FRIEND-MODE',
                    semester: '3rd Sem · Study Squad',
                  })
                }
                className="px-3 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Quick Friend Preset
              </button>
              <button
                type="button"
                onClick={() => {
                  setState((prev) => ({
                    ...prev,
                    profile: profileDraft,
                    squad: syncSquadLeader(prev.subjects, prev.squad, profileDraft.name),
                  }))
                  setShowProfileModal(false)
                  showToast(`Updated profile for ${profileDraft.name}!`)
                }}
                className="flex-1 accent-btn py-2.5 rounded-xl text-xs cursor-pointer"
              >
                Save Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INCOMING FRIEND SQUAD INVITE MODAL (#squad=...) */}
      {incomingInvite && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleAcceptInvite}
            className="glass-card rounded-3xl max-w-md w-full p-6 border border-emerald-500/40 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <PartyPopper className="h-6 w-6" />
              </div>
              <div>
                <div className="text-[11px] font-mono-num uppercase tracking-wider text-emerald-300">
                  Squad Bunk Invite Link
                </div>
                <h3 className="font-display text-lg font-bold text-white">
                  Join &ldquo;{incomingInvite.g}&rdquo;
                </h3>
              </div>
            </div>
            <p className="text-xs text-slate-300">
              {incomingInvite.m.length} squad members shared their privacy-safe skip margins (Permission:{' '}
              <strong className="font-mono-num text-cyan-300">{incomingInvite.p}</strong> · v
              {incomingInvite.v}). Enter your nickname &amp; current safe skips to join!
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Your Nickname"
                value={joinAlias}
                onChange={(e) => setJoinAlias(e.target.value)}
                className="col-span-2 rounded-xl bg-black/45 border border-white/15 px-3 py-2 text-xs text-white outline-none"
              />
              <input
                type="number"
                min={0}
                value={joinSkips}
                onChange={(e) => setJoinSkips(Number(e.target.value))}
                className="rounded-xl bg-black/45 border border-white/15 px-3 py-2 text-xs font-mono-num text-white outline-none"
                title="Your safe skips now"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  window.history.replaceState(null, '', window.location.pathname)
                  setIncomingInvite(null)
                }}
                className="px-4 py-2.5 rounded-xl bg-white/8 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="flex-1 accent-btn py-2.5 rounded-xl text-xs cursor-pointer">
                Accept &amp; Open Squad Bunk
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 glass-card rounded-2xl px-4 py-3 text-xs font-semibold text-white border border-white/20 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  )
}
