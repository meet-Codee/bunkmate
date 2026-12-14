import { useState } from 'react'
import {
  Activity,
  BookOpen,
  Boxes,
  Database,
  GitBranch,
  Layers,
  Play,
  Users,
  Workflow,
} from 'lucide-react'
import { SRS_REQUIREMENTS } from '../data/defaults'
import type { ShareLinkState, StandingState } from '../types/bunkmate'

type ArchView = 'srs' | 'usecase' | 'class' | 'state' | 'flow'

export function ArchitectureStudio() {
  const [view, setView] = useState<ArchView>('srs')
  const [selectedFr, setSelectedFr] = useState<string>('FR3')
  const [selectedActor, setSelectedActor] = useState<string>('Student')

  // Interactive Lab 6 State Machine Simulators
  const [simStanding, setSimStanding] = useState<StandingState>('SAFE')
  const [simLink, setSimLink] = useState<ShareLinkState>('ACTIVE')
  const [simLinkVer, setSimLinkVer] = useState(1)
  const [simSession, setSimSession] = useState<'PLANNED' | 'CONDUCTED' | 'CANCELLED'>('PLANNED')

  const VIEWS: { id: ArchView; label: string; lab: string; icon: typeof BookOpen }[] = [
    { id: 'srs', label: 'SRS & Dependencies', lab: 'Labs 1–2', icon: BookOpen },
    { id: 'usecase', label: 'Use Case Model', lab: 'Lab 3', icon: Users },
    { id: 'class', label: 'OOP Class Diagram', lab: 'Lab 4', icon: Boxes },
    { id: 'state', label: 'Live State Machines', lab: 'Lab 6', icon: Activity },
    { id: 'flow', label: 'Activity & DFD', lab: 'Labs 7–8', icon: Workflow },
  ]

  const ACTORS: { id: string; role: string; useCases: string[] }[] = [
    {
      id: 'Student',
      role: 'Primary User',
      useCases: ['UC1', 'UC3', 'UC4', 'UC5', 'UC7', 'UC9', 'UC10'],
    },
    {
      id: 'Classmate / Study Group',
      role: 'Peer Collaborator',
      useCases: ['UC8', 'UC9'],
    },
    {
      id: 'Class Representative',
      role: 'Schedule Maintainer',
      useCases: ['UC2', 'UC8'],
    },
    {
      id: 'Faculty Member',
      role: 'Leave & Extra Sessions',
      useCases: ['UC2'],
    },
    {
      id: 'College Administration',
      role: '75% Eligibility Policy',
      useCases: ['UC11'],
    },
  ]

  const USE_CASES = [
    { id: 'UC1', title: 'Configure Timetable & Semester Dates', fr: 'FR1' },
    { id: 'UC2', title: 'Record Holidays & Faculty Leaves', fr: 'FR1, NFR3' },
    { id: 'UC3', title: 'Track Attended & Conducted Classes', fr: 'FR2', note: '<<extend>> UC6' },
    { id: 'UC4', title: 'Calculate Safe Skips ("Can I Skip?")', fr: 'FR3' },
    { id: 'UC5', title: 'Calculate Catch-Up ("Can I Fix It?")', fr: 'FR4' },
    { id: 'UC6', title: 'Dispatch Auto Email / SMS Warnings', fr: 'FR5', note: 'extends UC3/UC4' },
    { id: 'UC7', title: 'Generate Shareable Link (View / Edit)', fr: 'FR6, NFR4' },
    { id: 'UC8', title: 'Join Group & Sync Cancelled Classes', fr: 'FR6, NFR5' },
    { id: 'UC9', title: 'View Group Bunk Common Safe Slots', fr: 'FR6', note: '<<include>> UC4' },
    { id: 'UC10', title: 'Revoke / Reset / Expire Invite Link', fr: 'FR6' },
    { id: 'UC11', title: 'Set 75% Eligibility Policy', fr: 'FR3, FR4' },
  ]

  const activeActorObj = ACTORS.find((a) => a.id === selectedActor) || ACTORS[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
            <GitBranch className="h-3 w-3" /> CSC203B Engineering Blueprint · Labs 1 to 8
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-2 text-white">
            Interactive Software Architecture &amp; UML Studio
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Explore formal SRS requirements, interactive Use-Case actors, OOP Class decomposition, live State Machines, Activity flow &amp; DFDs.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-black/35 p-1.5 rounded-2xl border border-white/10">
          {VIEWS.map((v) => {
            const Icon = v.icon
            const active = view === v.id
            return (
              <button
                key={v.id}
                onClick={() => setView(v.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition ${
                  active
                    ? 'bg-gradient-to-r from-[var(--accent-1)]/30 to-[var(--accent-2)]/25 text-white border border-white/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/6 border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{v.label}</span>
                <span className="text-[10px] font-mono-num opacity-75">({v.lab})</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* VIEW 1: SRS & DEPENDENCIES (LABS 1-2) */}
      {view === 'srs' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="font-display text-base font-bold text-white">
                Functional Requirements &amp; Dependency Graph (Click any FR to trace)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SRS_REQUIREMENTS.functional.map((fr) => {
                  const isSelected = selectedFr === fr.id
                  const isDependency = SRS_REQUIREMENTS.functional
                    .find((f) => f.id === selectedFr)
                    ?.dependsOn.includes(fr.id)
                  const dependsOnSelected = fr.dependsOn.includes(selectedFr)

                  return (
                    <button
                      key={fr.id}
                      onClick={() => setSelectedFr(fr.id)}
                      className={`glass-card rounded-2xl p-4 text-left cursor-pointer transition border ${
                        isSelected
                          ? 'border-[var(--accent-1)] ring-1 ring-[var(--accent-1)]'
                          : isDependency
                          ? 'border-amber-400/50'
                          : dependsOnSelected
                          ? 'border-emerald-400/50'
                          : 'border-white/8'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-num text-xs font-extrabold px-2 py-0.5 rounded bg-white/10 text-cyan-300">
                          {fr.id}
                        </span>
                        <span className="text-[10px] font-mono-num text-slate-400">
                          {fr.dependsOn.length > 0
                            ? `Depends on: ${fr.dependsOn.join(', ')}`
                            : 'Root Requirement'}
                        </span>
                      </div>
                      <div className="font-display text-sm font-bold text-white mt-2">
                        {fr.title}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{fr.desc}</p>
                      <div className="mt-2.5 pt-2 border-t border-white/8 text-[11px] text-emerald-300/90 font-mono-num">
                        Ex: {fr.example}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-base font-bold text-white">
                Non-Functional Requirements (NFR1–NFR6)
              </h2>
              <div className="space-y-2.5">
                {SRS_REQUIREMENTS.nonFunctional.map((nfr) => (
                  <div key={nfr.id} className="glass-card rounded-2xl p-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-violet-500/20 text-violet-300">
                        {nfr.id}
                      </span>
                      <span className="text-xs font-bold text-white">{nfr.title}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{nfr.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 6 Stakeholders */}
          <div className="glass-card rounded-3xl p-5">
            <h3 className="font-display text-base font-bold text-white mb-3">
              Six System Stakeholders (Lab 1)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SRS_REQUIREMENTS.stakeholders.map((st) => (
                <div key={st.role} className="rounded-2xl bg-black/35 border border-white/8 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{st.role}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-semibold">
                      {st.tag}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5">{st.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: INTERACTIVE USE CASE MODEL (LAB 3) */}
      {view === 'usecase' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 glass-card rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-white">
              5 External Actors (Click to Highlight)
            </h2>
            {ACTORS.map((actor) => {
              const active = actor.id === selectedActor
              return (
                <button
                  key={actor.id}
                  onClick={() => setSelectedActor(actor.id)}
                  className={`w-full rounded-2xl p-3.5 text-left border cursor-pointer transition flex items-center justify-between ${
                    active
                      ? 'bg-[var(--accent-1)]/20 border-[var(--accent-1)] text-white'
                      : 'bg-black/35 border-white/8 text-slate-300 hover:bg-white/6'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold text-white">{actor.id}</div>
                    <div className="text-[11px] text-slate-400">{actor.role}</div>
                  </div>
                  <span className="font-mono-num text-xs px-2 py-0.5 rounded-lg bg-white/10 text-cyan-300">
                    {actor.useCases.length} UCs
                  </span>
                </button>
              )
            })}
          </div>

          <div className="lg:col-span-8 glass-card rounded-3xl p-6 border-2 border-cyan-500/25">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
              <div>
                <div className="text-[11px] font-mono-num uppercase tracking-widest text-cyan-300">
                  System Boundary
                </div>
                <h3 className="font-display text-lg font-bold text-white">
                  Attendance Calculator (BunkMate) System · 11 Use Cases
                </h3>
              </div>
              <span className="text-xs text-slate-400">
                Highlighting: <strong className="text-white">{selectedActor}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {USE_CASES.map((uc) => {
                const linked = activeActorObj.useCases.includes(uc.id)
                return (
                  <div
                    key={uc.id}
                    className={`rounded-full px-4 py-3 border transition flex items-center justify-between gap-2 ${
                      linked
                        ? 'bg-emerald-500/15 border-emerald-400/60 text-white shadow-lg'
                        : 'bg-black/30 border-white/8 text-slate-500 opacity-55'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        <span className="font-mono-num text-cyan-300 mr-1.5">{uc.id}</span>
                        {uc.title}
                      </div>
                      {uc.note && (
                        <div className="text-[10px] font-mono-num text-amber-300 mt-0.5">
                          {uc.note}
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-white/10 text-slate-200 shrink-0">
                      {uc.fr}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: OOP CLASS DIAGRAM (LAB 4) */}
      {view === 'class' && (
        <div className="space-y-5">
          <div className="glass-card rounded-3xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Layers className="h-4 w-4 text-violet-400" />
              <h2 className="font-display text-base font-bold text-white">
                UML Class Decomposition — Inheritance, Composition &amp; Controller (Lab 4)
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[
                {
                  name: 'User (Base Class)',
                  rel: 'Parent of Student, ClassRepresentative, FacultyMember',
                  attrs: ['userId: str', 'name: str', 'email: str', 'phone: str', 'role: str'],
                  methods: ['updateContact(email, phone)'],
                  accent: '#8b5cf6',
                },
                {
                  name: 'Student extends User',
                  rel: 'tracks 1..* AttendanceRecord',
                  attrs: ['regNo: str', 'targetPct: int = 75'],
                  methods: ['logClass(subject, present)', 'checkSafeSkips(subject)', 'checkRecovery(subject)', 'createShareLink(perm)'],
                  accent: '#06b6d4',
                },
                {
                  name: 'ClassRepresentative / FacultyMember',
                  rel: 'extends User · modifies TimetableSchedule',
                  attrs: ['section: str / department: str', 'leaveDates: list'],
                  methods: ['reportCancelledSlot(date, slot)', 'declareLeave(date, reason)'],
                  accent: '#3b82f6',
                },
                {
                  name: 'AttendanceRecord',
                  rel: '1-to-1 with TimetableSchedule',
                  attrs: ['subjectCode: str', 'attended: int', 'conducted: int', 'remaining: int'],
                  methods: ['percentage() -> float', 'safeSkipsNow() -> int', 'safeSkipsSemester() -> int', 'classesToRecover() -> int', 'analyze() -> AnalysisReport'],
                  accent: '#10b981',
                },
                {
                  name: 'TimetableSchedule',
                  rel: 'Managed by BunkMateSystem',
                  attrs: ['startDate: date', 'endDate: date', 'weeklySlots: dict', 'exceptions: dict'],
                  methods: ['addException(date, reason)', 'plannedClasses() -> int'],
                  accent: '#eab308',
                },
                {
                  name: 'StudyGroup ◆── ShareLink',
                  rel: '1-to-1 Composition (StudyGroup owns ShareLink)',
                  attrs: ['groupName: str', 'version: int (optimistic lock)', 'token: str', 'permission: VIEW_ONLY | EDIT', 'expiresAt: float | revoked: bool'],
                  methods: ['join(token, alias, skips)', 'reportCancelledSlot(tok, ver)', 'commonSafeSlots() -> list', 'isValid() / revoke() / reset()'],
                  accent: '#ec4899',
                },
                {
                  name: 'BunkMateSystem (Controller)',
                  rel: 'Aggregates schedules & groups · emits 0..* AlertNotification',
                  attrs: ['records: dict', 'alerts: list[AlertNotification]', 'groups: dict'],
                  methods: ['addSubject(name, att, cond, sched)', 'markSession(subject, present)', 'addHoliday(subject, date, reason)', 'evaluate(subject) -> AnalysisReport', 'save(path) / load(path)'],
                  accent: '#f43f5e',
                },
              ].map((cls) => (
                <div
                  key={cls.name}
                  className="rounded-2xl bg-black/40 border border-white/10 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div
                      className="px-4 py-2.5 border-b border-white/10"
                      style={{ backgroundColor: `${cls.accent}22` }}
                    >
                      <div className="font-mono-num text-xs font-extrabold text-white">
                        {cls.name}
                      </div>
                      <div className="text-[10px] text-slate-300 mt-0.5">{cls.rel}</div>
                    </div>
                    <div className="p-3.5 border-b border-white/8 space-y-1">
                      {cls.attrs.map((a) => (
                        <div key={a} className="font-mono-num text-[11px] text-slate-300">
                          + {a}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="p-3.5 bg-white/[0.02] space-y-1">
                    {cls.methods.map((m) => (
                      <div key={m} className="font-mono-num text-[11px] text-cyan-300">
                        ⚡ {m}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: LIVE INTERACTIVE STATE MACHINES (LAB 6) */}
      {view === 'state' && (
        <div className="space-y-5">
          {/* (a) Student Attendance Standing */}
          <div className="glass-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  (a) Student Attendance Standing Lifecycle
                </h3>
                <p className="text-xs text-slate-400">
                  Click transition triggers below to drive the finite-state machine live
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setSimStanding('SAFE')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer"
                >
                  init / attend [skips&gt;0]
                </button>
                <button
                  onClick={() => setSimStanding('AT_EDGE')}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-semibold cursor-pointer"
                >
                  miss [skips == 0]
                </button>
                <button
                  onClick={() => setSimStanding('BELOW_75_RECOVERABLE')}
                  className="px-2.5 py-1 rounded-lg bg-orange-500/15 text-orange-300 border border-orange-500/30 text-xs font-semibold cursor-pointer"
                >
                  miss [pct &lt; 75%, rec ≤ rem]
                </button>
                <button
                  onClick={() => setSimStanding('CRITICAL_UNREACHABLE')}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30 text-xs font-semibold cursor-pointer"
                >
                  holiday cuts rem [rec &gt; rem]
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {(
                [
                  { id: 'SAFE', guard: 'pct >= 75%, skips > 0', color: 'emerald' },
                  { id: 'AT_EDGE', guard: 'pct >= 75%, skips == 0', color: 'amber' },
                  { id: 'BELOW_75_RECOVERABLE', guard: 'pct < 75%, recover <= rem', color: 'orange' },
                  { id: 'CRITICAL_UNREACHABLE', guard: 'pct < 75%, recover > rem', color: 'rose' },
                ] as const
              ).map((st) => {
                const active = simStanding === st.id
                return (
                  <div
                    key={st.id}
                    className={`rounded-2xl p-4 border transition ${
                      active
                        ? 'bg-white/12 border-cyan-400 ring-2 ring-cyan-400/40 scale-[1.02]'
                        : 'bg-black/35 border-white/8 opacity-55'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-xs font-extrabold text-white">
                        {st.id}
                      </span>
                      {active && <Play className="h-3.5 w-3.5 text-cyan-300 fill-cyan-300" />}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-400 mt-1.5">
                      [{st.guard}]
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* (b) ShareLink & (c) Scheduled Class Session */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  (b) Shareable Group Invite Link (`v{simLinkVer}`)
                </h3>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setSimLink('ACTIVE')
                      setSimLinkVer((v) => v + 1)
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-semibold cursor-pointer"
                  >
                    edit [ver++] / reset()
                  </button>
                  <button
                    onClick={() => setSimLink('EXPIRED')}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-semibold cursor-pointer"
                  >
                    TTL elapsed
                  </button>
                  <button
                    onClick={() => setSimLink('REVOKED')}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-semibold cursor-pointer"
                  >
                    revoke()
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {(['ACTIVE', 'EXPIRED', 'REVOKED'] as const).map((s) => (
                  <div
                    key={s}
                    className={`rounded-2xl p-3.5 border text-center ${
                      simLink === s
                        ? 'bg-white/12 border-violet-400 ring-2 ring-violet-400/35'
                        : 'bg-black/35 border-white/8 opacity-55'
                    }`}
                  >
                    <div className="font-mono-num text-xs font-bold text-white">{s}</div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {s === 'ACTIVE' ? `ver = v${simLinkVer}` : s === 'EXPIRED' ? 'now > expiresAt' : 'creator revoked'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-white">
                  (c) Scheduled Class Session
                </h3>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setSimSession('PLANNED')}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 text-xs font-semibold cursor-pointer"
                  >
                    timetable slot
                  </button>
                  <button
                    onClick={() => setSimSession('CONDUCTED')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-semibold cursor-pointer"
                  >
                    class held
                  </button>
                  <button
                    onClick={() => setSimSession('CANCELLED')}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-semibold cursor-pointer"
                  >
                    exception added
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {(['PLANNED', 'CONDUCTED', 'CANCELLED'] as const).map((s) => (
                  <div
                    key={s}
                    className={`rounded-2xl p-3.5 border text-center ${
                      simSession === s
                        ? 'bg-white/12 border-emerald-400 ring-2 ring-emerald-400/35'
                        : 'bg-black/35 border-white/8 opacity-55'
                    }`}
                  >
                    <div className="font-mono-num text-xs font-bold text-white">{s}</div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {s === 'PLANNED' ? 'in remaining' : s === 'CONDUCTED' ? 'ATTENDED / MISSED' : 'holiday / CR'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 5: ACTIVITY PIPELINE & LEVEL 0/1 DFD (LABS 7-8) */}
      {view === 'flow' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 glass-card rounded-3xl p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-white">
              Activity Workflow Decision Pipeline (Lab 7)
            </h3>
            <div className="space-y-2.5 text-xs">
              {[
                { step: '1. Configure timetable, semester dates & holiday exceptions (FR1)', badge: 'Student / CR Input', color: 'border-sky-400/40' },
                { step: '2. Validate integer inputs (0 ≤ attended ≤ conducted, non-bool) (NFR1)', badge: 'Guard Diamond', color: 'border-amber-400/40' },
                { step: '3. Compute percentage, safe_skips_now, safe_skips_semester & recovery (FR3, FR4)', badge: 'Math Engine', color: 'border-violet-400/40' },
                { step: '4. Branch: Pct ≥ 75%? → Safe skips == 0? → Dispatch AT_EDGE or BELOW_75 Email/SMS (FR5)', badge: 'Alert Branch', color: 'border-rose-400/40' },
                { step: '5. Generate shareable View/Edit token + Optimistic-Locking Group Bunk common slots (FR6)', badge: 'Peer Sync', color: 'border-emerald-400/40' },
              ].map((item) => (
                <div
                  key={item.step}
                  className={`rounded-2xl bg-black/35 border-l-4 ${item.color} border border-white/8 p-3.5 flex items-center justify-between gap-2`}
                >
                  <span className="text-slate-200 font-medium">{item.step}</span>
                  <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-white/8 text-cyan-300 whitespace-nowrap">
                    {item.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 glass-card rounded-3xl p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Database className="h-4 w-4 text-emerald-400" />
              Level 1 Data Flow Diagram — Processes 1.0–6.0 &amp; Data Stores D1–D5 (Lab 8)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                '1.0 Manage Timetable & Holidays',
                '2.0 Track Attendance',
                '3.0 Compute Safe Skips',
                '4.0 Compute Catch-Up & Feasibility',
                '5.0 Dispatch Auto Warnings',
                '6.0 Share Links & Group Bunk',
              ].map((proc) => (
                <div
                  key={proc}
                  className="rounded-2xl bg-cyan-500/10 border border-cyan-500/25 p-3 text-xs font-semibold text-cyan-200 text-center"
                >
                  {proc}
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Five Persistent Data Stores (Privacy-Isolated D2 vs D3)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { id: 'D1', name: 'Timetables & Holidays', flow: 'Feeds 1.0 & 3.0' },
                  { id: 'D2', name: 'Attendance Records (Private)', flow: 'Isolated from D3 (NFR4)' },
                  { id: 'D3', name: 'Links & Study Groups', flow: 'Stores masked margins + v' },
                  { id: 'D4', name: 'Alert Log (Email / SMS)', flow: 'Written by Process 5.0' },
                  { id: 'D5', name: '75% Policy Rules', flow: 'Set by College Admin' },
                ].map((ds) => (
                  <div
                    key={ds.id}
                    className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-bold text-white">
                      <span className="font-mono-num text-emerald-300 mr-1.5">{ds.id}</span>
                      {ds.name}
                    </span>
                    <span className="text-[10px] text-slate-400">{ds.flow}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
