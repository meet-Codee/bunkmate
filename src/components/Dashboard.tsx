import { useState } from 'react'
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
  Zap,
} from 'lucide-react'
import { BUNK_EXCUSES } from '../data/defaults'
import type {
  CalendarException,
  StudentProfile,
  Subject,
  TimetableSlot,
  Weekday,
} from '../types/bunkmate'
import { analyzeAttendance, calculatePercentage } from '../utils/attendanceMath'

interface DashboardProps {
  profile: StudentProfile
  subjects: Subject[]
  timetable: TimetableSlot[]
  exceptions: CalendarException[]
  getRemaining: (s: Subject) => number
  onLogClass: (subjectId: string, action: 'attend' | 'bunk') => void
  onUpdateSubject: (sub: Subject) => void
  onAddSubject: (sub: Omit<Subject, 'id'>) => void
  onDeleteSubject: (id: string) => void
  onOpenInSimulator: (subjectId: string) => void
}

const COLOR_SWATCHES = ['#8b5cf6', '#06b6d4', '#10b981', '#f43f5e', '#f59e0b', '#ec4899', '#3b82f6']

export function Dashboard({
  profile,
  subjects,
  timetable,
  getRemaining,
  onLogClass,
  onUpdateSubject,
  onAddSubject,
  onDeleteSubject,
  onOpenInSimulator,
}: DashboardProps) {
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null)
  const [filterMode, setFilterMode] = useState<'all' | 'safe' | 'risk'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [excuseIdx, setExcuseIdx] = useState(0)
  const [copiedExcuse, setCopiedExcuse] = useState(false)
  const [form, setForm] = useState({
    code: '',
    name: '',
    faculty: '',
    attended: 18,
    conducted: 20,
    manualRemaining: 10,
    targetPct: 75,
    color: '#8b5cf6',
    useTimetableRemaining: false,
  })

  // Aggregate overall stats
  const totalAttended = subjects.reduce((a, s) => a + s.attended, 0)
  const totalConducted = subjects.reduce((a, s) => a + s.conducted, 0)
  const totalRemaining = subjects.reduce((a, s) => a + getRemaining(s), 0)
  const overallPct = calculatePercentage(totalAttended, totalConducted)
  const overallAnalysis = analyzeAttendance(
    totalAttended,
    totalConducted,
    totalRemaining,
    profile.defaultTargetPct || 75
  )

  const subjectsAtRisk = subjects.filter((s) => {
    const a = analyzeAttendance(s.attended, s.conducted, getRemaining(s), s.targetPct)
    return !a.isEligible || a.safeSkipsNow === 0
  })

  const filteredSubjects = subjects.filter((s) => {
    const a = analyzeAttendance(s.attended, s.conducted, getRemaining(s), s.targetPct)
    const matchesSearch =
      !searchQuery.trim() ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.faculty.toLowerCase().includes(searchQuery.toLowerCase())
    if (!matchesSearch) return false
    if (filterMode === 'safe') return a.isEligible && a.safeSkipsNow > 0
    if (filterMode === 'risk') return !a.isEligible || a.safeSkipsNow === 0
    return true
  })

  const daysLeft = Math.max(
    0,
    Math.ceil(
      (new Date(profile.semesterEnd + 'T00:00:00').getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    )
  )

  const dayNames: (Weekday | null)[] = [null, 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const todayWd = dayNames[new Date().getDay()] || 'Mon'
  const todaySlots = timetable.filter((t) => t.day === todayWd)

  const radius = 66
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (Math.min(100, overallPct) / 100) * circumference

  const handleCopyExcuse = () => {
    navigator.clipboard?.writeText(BUNK_EXCUSES[excuseIdx].text)
    setCopiedExcuse(true)
    setTimeout(() => setCopiedExcuse(false), 1800)
  }

  const adjustSubjectCounts = (
    sub: Subject,
    field: 'attended' | 'conducted' | 'manualRemaining',
    delta: number
  ) => {
    if (field === 'attended') {
      const nextA = Math.max(0, sub.attended + delta)
      const nextC = Math.max(nextA, sub.conducted)
      onUpdateSubject({ ...sub, attended: nextA, conducted: nextC })
    } else if (field === 'conducted') {
      const nextC = Math.max(0, sub.conducted + delta)
      const nextA = Math.min(sub.attended, nextC)
      onUpdateSubject({ ...sub, attended: nextA, conducted: nextC })
    } else {
      onUpdateSubject({
        ...sub,
        useTimetableRemaining: false,
        manualRemaining: Math.max(0, sub.manualRemaining + delta),
      })
    }
  }

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return
    const cond = Math.max(0, Math.floor(Number(form.conducted) || 0))
    const att = Math.min(cond, Math.max(0, Math.floor(Number(form.attended) || 0)))
    onAddSubject({
      code: form.code.trim().toUpperCase() || 'SUB101',
      name: form.name.trim(),
      faculty: form.faculty.trim() || 'Faculty TBA',
      attended: att,
      conducted: cond,
      manualRemaining: Math.max(0, Math.floor(Number(form.manualRemaining) || 0)),
      targetPct: Math.min(99, Math.max(50, Math.floor(Number(form.targetPct) || 75))),
      color: form.color,
      useTimetableRemaining: form.useTimetableRemaining,
    })
    setForm({
      code: '',
      name: '',
      faculty: '',
      attended: 18,
      conducted: 20,
      manualRemaining: 10,
      targetPct: 75,
      color: COLOR_SWATCHES[(subjects.length + 1) % COLOR_SWATCHES.length],
      useTimetableRemaining: false,
    })
    setShowAddModal(false)
  }

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSubject) return
    const cond = Math.max(0, Math.floor(Number(editingSubject.conducted) || 0))
    const att = Math.min(cond, Math.max(0, Math.floor(Number(editingSubject.attended) || 0)))
    onUpdateSubject({
      ...editingSubject,
      attended: att,
      conducted: cond,
      manualRemaining: Math.max(0, Math.floor(Number(editingSubject.manualRemaining) || 0)),
    })
    setEditingSubject(null)
  }

  return (
    <div className="space-y-6">
      {/* HERO BENTO ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: 4K Holographic Attendance Ring & Standing Card */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[var(--accent-1)]/20 blur-3xl pointer-events-none" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-white/6 border border-white/10 text-slate-300">
                <Sparkles className="h-3 w-3 text-[var(--accent-2)]" />
                {profile.semester}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-3 leading-tight text-white">
                Hey {profile.name.split(' ')[0]},{' '}
                <span className="accent-gradient-text">bunk smart, stay safe.</span>
              </h1>
            </div>
            <div className="text-right">
              <div
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                  overallAnalysis.status === 'safe'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : overallAnalysis.status === 'edge'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                }`}
              >
                {overallAnalysis.vibeEmoji} {overallAnalysis.vibeBadge}
              </div>
              <div className="text-[10px] font-mono-num text-slate-400 mt-1">
                State: {overallAnalysis.standingState}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row items-center gap-6">
            {/* Multi-Ring SVG Gauge */}
            <div className="relative h-44 w-44 shrink-0 flex items-center justify-center">
              <svg className="h-44 w-44 -rotate-90" viewBox="0 0 168 168">
                <defs>
                  <linearGradient id="ringGrad4k" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="var(--accent-1)" />
                    <stop offset="55%" stopColor="var(--accent-2)" />
                    <stop offset="100%" stopColor="var(--accent-3)" />
                  </linearGradient>
                </defs>
                <circle
                  cx="84"
                  cy="84"
                  r="76"
                  fill="none"
                  stroke="rgba(148,163,184,0.08)"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <circle
                  cx="84"
                  cy="84"
                  r={radius}
                  fill="none"
                  stroke="rgba(148,163,184,0.12)"
                  strokeWidth="13"
                />
                <circle
                  cx="84"
                  cy="84"
                  r={radius}
                  fill="none"
                  stroke="url(#ringGrad4k)"
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono-num text-3xl font-extrabold text-white">
                  {overallPct.toFixed(1)}%
                </span>
                <span className="text-[11px] text-slate-400 font-mono-num mt-0.5">
                  {totalAttended}/{totalConducted} held
                </span>
                <span className="text-[10px] text-cyan-300 font-mono-num mt-0.5">
                  {totalRemaining} left
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-3 w-full">
              <div className="rounded-2xl bg-black/35 border border-white/8 p-3.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Real-Time Verdict
                </div>
                <div className="mt-1 text-sm font-semibold text-white leading-snug">
                  {overallAnalysis.isEligible
                    ? overallAnalysis.safeSkipsNow > 0
                      ? `Safe to skip up to ${overallAnalysis.safeSkipsNow} class(es) immediately across aggregate.`
                      : `AT_EDGE: 0 immediate skips — attend next lecture to stay ≥ 75%.`
                    : `Lock-In Required: Attend ${overallAnalysis.classesToRecover} consecutive classes.`}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 text-emerald-300 font-mono-num">
                  If +1 Present: <strong>{overallAnalysis.nextIfAttendPct}%</strong>
                </div>
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 text-rose-300 font-mono-num">
                  If +1 Bunk: <strong>{overallAnalysis.nextIfMissPct}%</strong>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span>Policy Cut-off: 75.0%</span>
                <span className="font-mono-num text-slate-200 font-semibold">
                  {daysLeft}d to exams
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 4 Distinct KPI Bento Tiles */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="glass-card glass-card-hover rounded-3xl p-5 flex flex-col justify-between border-t-2 border-t-emerald-400/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Immediate Safe Skips
              </span>
              <div className="h-9 w-9 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="font-mono-num text-4xl font-extrabold text-emerald-300">
                {overallAnalysis.safeSkipsNow}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Exact integer floor formula <code className="font-mono-num">(4×att)//3 - cond</code>
              </p>
            </div>
          </div>

          <div className="glass-card glass-card-hover rounded-3xl p-5 flex flex-col justify-between border-t-2 border-t-cyan-400/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Full-Semester Buffer
              </span>
              <div className="h-9 w-9 rounded-xl bg-cyan-500/15 flex items-center justify-center text-cyan-400">
                <CalendarClock className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="font-mono-num text-4xl font-extrabold text-cyan-300">
                {overallAnalysis.safeSkipsSemester}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Total skips available across {totalRemaining} remaining scheduled classes
              </p>
            </div>
          </div>

          <div className="glass-card glass-card-hover rounded-3xl p-5 flex flex-col justify-between border-t-2 border-t-rose-400/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Risk Radar Watchlist
              </span>
              <div className="h-9 w-9 rounded-xl bg-rose-500/15 flex items-center justify-center text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="font-mono-num text-4xl font-extrabold text-rose-300">
                {subjectsAtRisk.length}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {subjectsAtRisk.length === 0
                  ? 'Every subject is SAFE with buffer ≥ 1 ✨'
                  : `${subjectsAtRisk.map((s) => s.code).join(', ')} at AT_EDGE or <75%`}
              </p>
            </div>
          </div>

          <div className="glass-card glass-card-hover rounded-3xl p-5 flex flex-col justify-between border-t-2 border-t-violet-400/70">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-violet-400" />
                Bunk Excuse Engine
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 font-semibold">
                {BUNK_EXCUSES[excuseIdx].tag}
              </span>
            </div>
            <p className="text-xs text-slate-200 italic mt-2 line-clamp-2">
              {BUNK_EXCUSES[excuseIdx].text}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={() => setExcuseIdx((i) => (i + 1) % BUNK_EXCUSES.length)}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white/6 hover:bg-white/12 text-xs font-semibold text-slate-200 cursor-pointer transition"
              >
                <RefreshCw className="h-3 w-3" /> Spin
              </button>
              <button
                onClick={handleCopyExcuse}
                className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-xs font-semibold text-violet-200 cursor-pointer transition"
              >
                {copiedExcuse ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedExcuse ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SUBJECT COMPARISON RADAR & TODAY'S CHECK-IN ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Visual Comparison Chart */}
        <div className="lg:col-span-7 glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[var(--accent-2)]" />
              <h2 className="font-display text-base font-bold text-white">
                Subject Standing vs 75% Cut-Off
              </h2>
            </div>
            <span className="text-[11px] font-mono-num text-slate-400">Dashed line = 75%</span>
          </div>
          <div className="space-y-2.5">
            {subjects.map((sub) => {
              const rem = getRemaining(sub)
              const a = analyzeAttendance(sub.attended, sub.conducted, rem, sub.targetPct)
              return (
                <div key={sub.id} className="flex items-center gap-3">
                  <span className="w-16 text-xs font-mono-num font-bold text-slate-200 shrink-0">
                    {sub.code}
                  </span>
                  <div className="relative flex-1 h-4 rounded-full bg-black/40 border border-white/8 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, a.percentage)}%`,
                        backgroundColor: a.isEligible ? sub.color : '#f43f5e',
                      }}
                    />
                    <div
                      className="absolute top-0 bottom-0 border-r-2 border-dashed border-white/80"
                      style={{ left: `${sub.targetPct}%` }}
                    />
                  </div>
                  <span
                    className={`w-16 text-right text-xs font-mono-num font-bold ${
                      a.isEligible ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {a.percentage.toFixed(1)}%
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Today's Quick Check-In */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[var(--accent-1)]" />
                <h2 className="font-display text-base font-bold text-white">
                  Today&apos;s Check-In ({todayWd})
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">1-tap instant log</span>
            </div>

            {todaySlots.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No classes scheduled for {todayWd} — recharge day!
              </p>
            ) : (
              <div className="space-y-2.5">
                {todaySlots.map((slot) => {
                  const sub = subjects.find((s) => s.id === slot.subjectId)
                  if (!sub) return null
                  return (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-black/35 border border-white/8 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: sub.color }}
                          />
                          <span className="text-[11px] font-mono-num text-slate-400">
                            {slot.slotLabel}
                          </span>
                          <span className="text-[10px] px-1.5 rounded bg-white/8 text-slate-300 font-mono-num">
                            ×{slot.classesCount}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white truncate mt-0.5">
                          {sub.code} · {sub.name}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onLogClass(sub.id, 'attend')}
                          title="Mark Present"
                          className="p-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/25 cursor-pointer transition"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => onLogClass(sub.id, 'bunk')}
                          title="Mark Bunked"
                          className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/25 cursor-pointer transition"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SUBJECT CONTROL DECK */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Subject Control Deck ({filteredSubjects.length})
            </h2>
            <p className="text-xs text-slate-400">
              Direct +/- tactile steppers, edit controls, live next-class forecast, and exact integer safe buffers
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search input */}
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter subjects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs text-white outline-none focus:border-[var(--accent-1)] w-40 sm:w-48"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex items-center bg-black/35 p-1 rounded-xl border border-white/8 text-xs">
              {(['all', 'safe', 'risk'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setFilterMode(m)}
                  className={`px-2.5 py-1 rounded-lg font-semibold capitalize cursor-pointer transition ${
                    filterMode === m
                      ? 'bg-white/12 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m === 'risk' ? `At Risk (${subjectsAtRisk.length})` : m}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowAddModal(true)}
              className="accent-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Add Subject
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredSubjects.map((sub) => {
            const remaining = getRemaining(sub)
            const a = analyzeAttendance(sub.attended, sub.conducted, remaining, sub.targetPct)
            const statusStyle =
              a.status === 'safe'
                ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30'
                : a.status === 'edge'
                ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                : 'text-rose-300 bg-rose-500/15 border-rose-500/30'

            return (
              <div
                key={sub.id}
                className="glass-card glass-card-hover rounded-3xl p-5 flex flex-col justify-between relative overflow-hidden"
              >
                <div
                  className="absolute top-0 left-0 right-0 h-1.5"
                  style={{ backgroundColor: sub.color }}
                />

                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="text-[11px] font-mono-num font-bold px-2 py-0.5 rounded-md border"
                          style={{
                            color: sub.color,
                            borderColor: `${sub.color}50`,
                            backgroundColor: `${sub.color}18`,
                          }}
                        >
                          {sub.code}
                        </span>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${statusStyle}`}>
                          {a.vibeEmoji} {a.standingState}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-white mt-2 leading-snug">
                        {sub.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">{sub.faculty}</p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditingSubject(sub)}
                        title="Edit Subject Details & Numbers"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-white/8 cursor-pointer transition"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteSubject(sub.id)}
                        title="Remove Subject"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Percentage & Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono-num text-2xl font-extrabold text-white">
                        {a.percentage.toFixed(2)}%
                      </span>
                      <span className="text-[11px] font-mono-num text-slate-400">
                        Target ≥ {sub.targetPct}%
                      </span>
                    </div>
                    <div className="relative h-2.5 rounded-full bg-black/40 border border-white/8 mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, a.percentage)}%`,
                          backgroundColor: a.isEligible ? sub.color : '#f43f5e',
                        }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white"
                        style={{ left: `${sub.targetPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Interactive Inline Tactile Steppers */}
                  <div className="grid grid-cols-3 gap-2 mt-3.5">
                    <div className="rounded-xl bg-black/35 border border-white/8 p-2 text-center">
                      <div className="text-[10px] text-slate-400">Attended</div>
                      <div className="flex items-center justify-between mt-1">
                        <button
                          onClick={() => adjustSubjectCounts(sub, 'attended', -1)}
                          className="h-5 w-5 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-num text-xs font-bold text-white">
                          {sub.attended}
                        </span>
                        <button
                          onClick={() => adjustSubjectCounts(sub, 'attended', 1)}
                          className="h-5 w-5 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl bg-black/35 border border-white/8 p-2 text-center">
                      <div className="text-[10px] text-slate-400">Conducted</div>
                      <div className="flex items-center justify-between mt-1">
                        <button
                          onClick={() => adjustSubjectCounts(sub, 'conducted', -1)}
                          className="h-5 w-5 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-num text-xs font-bold text-white">
                          {sub.conducted}
                        </span>
                        <button
                          onClick={() => adjustSubjectCounts(sub, 'conducted', 1)}
                          className="h-5 w-5 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl bg-black/35 border border-white/8 p-2 text-center">
                      <div className="text-[10px] text-slate-400">Remaining</div>
                      <div className="flex items-center justify-between mt-1">
                        <button
                          onClick={() => adjustSubjectCounts(sub, 'manualRemaining', -1)}
                          className="h-5 w-5 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono-num text-xs font-bold text-cyan-300">
                          {remaining}
                        </span>
                        <button
                          onClick={() => adjustSubjectCounts(sub, 'manualRemaining', 1)}
                          className="h-5 w-5 rounded bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Safe Skips & Catch-Up Readout */}
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <div className="rounded-xl bg-black/35 border border-white/8 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        Can I Skip?
                      </div>
                      <div className="font-mono-num text-sm font-bold text-emerald-300 mt-0.5">
                        {a.safeSkipsNow} now · {a.safeSkipsSemester} sem
                      </div>
                    </div>
                    <div className="rounded-xl bg-black/35 border border-white/8 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        Can I Fix It?
                      </div>
                      <div
                        className={`font-mono-num text-sm font-bold mt-0.5 ${
                          a.classesToRecover === 0
                            ? 'text-cyan-300'
                            : a.canRecover
                            ? 'text-amber-300'
                            : 'text-rose-400'
                        }`}
                      >
                        {a.classesToRecover === 0
                          ? 'Eligible ✓'
                          : a.canRecover
                          ? `Attend ${a.classesToRecover} in a row`
                          : `Unreachable (${a.classesToRecover})`}
                      </div>
                    </div>
                  </div>

                  {/* Next Class Forecast */}
                  <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono-num text-slate-400 px-1">
                    <span>Next Present → {a.nextIfAttendPct}%</span>
                    <span>Next Bunk → {a.nextIfMissPct}%</span>
                  </div>
                </div>

                {/* Primary Action Bar */}
                <div className="mt-3.5 pt-3 border-t border-white/8 flex items-center gap-2">
                  <button
                    onClick={() => onLogClass(sub.id, 'attend')}
                    className="flex-1 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/25 text-xs font-bold cursor-pointer transition"
                  >
                    +1 Present
                  </button>
                  <button
                    onClick={() => onLogClass(sub.id, 'bunk')}
                    className="flex-1 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/25 text-xs font-bold cursor-pointer transition"
                  >
                    +1 Bunk
                  </button>
                  <button
                    onClick={() => onOpenInSimulator(sub.id)}
                    className="px-3 py-2 rounded-xl bg-white/6 hover:bg-white/14 text-slate-200 border border-white/10 text-xs font-semibold cursor-pointer transition"
                  >
                    What-If →
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ADD SUBJECT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl max-w-md w-full p-6 border border-white/15">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-white">Add New Subject</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Code</label>
                  <input
                    type="text"
                    placeholder="CSC208B"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[11px] text-slate-400 font-semibold">Subject Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Operating Systems"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 font-semibold">Faculty</label>
                <input
                  type="text"
                  placeholder="Prof. Name"
                  value={form.faculty}
                  onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Attended</label>
                  <input
                    type="number"
                    min={0}
                    value={form.attended}
                    onChange={(e) => setForm({ ...form, attended: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm font-mono-num text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Conducted</label>
                  <input
                    type="number"
                    min={0}
                    value={form.conducted}
                    onChange={(e) => setForm({ ...form, conducted: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm font-mono-num text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Remaining</label>
                  <input
                    type="number"
                    min={0}
                    value={form.manualRemaining}
                    onChange={(e) => setForm({ ...form, manualRemaining: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm font-mono-num text-white outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-slate-400 font-semibold">Accent Color</label>
                <div className="flex items-center gap-2">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setForm({ ...form, color: c })}
                      className={`h-6 w-6 rounded-full cursor-pointer transition-transform ${
                        form.color === c ? 'scale-125 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <button type="submit" className="accent-btn w-full py-2.5 rounded-xl text-sm mt-2 cursor-pointer">
                Add Subject to Control Deck
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EDIT SUBJECT MODAL */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl max-w-md w-full p-6 border border-white/15">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-white">
                Edit {editingSubject.code}
              </h3>
              <button
                onClick={() => setEditingSubject(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Code</label>
                  <input
                    type="text"
                    value={editingSubject.code}
                    onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[11px] text-slate-400 font-semibold">Subject Name</label>
                  <input
                    type="text"
                    required
                    value={editingSubject.name}
                    onChange={(e) => setEditingSubject({ ...editingSubject, name: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Faculty</label>
                  <input
                    type="text"
                    value={editingSubject.faculty}
                    onChange={(e) =>
                      setEditingSubject({ ...editingSubject, faculty: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Target %</label>
                  <input
                    type="number"
                    min={50}
                    max={99}
                    value={editingSubject.targetPct}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        targetPct: Math.min(99, Math.max(50, Number(e.target.value) || 75)),
                      })
                    }
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm font-mono-num text-white outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Attended</label>
                  <input
                    type="number"
                    min={0}
                    value={editingSubject.attended}
                    onChange={(e) =>
                      setEditingSubject({ ...editingSubject, attended: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm font-mono-num text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Conducted</label>
                  <input
                    type="number"
                    min={0}
                    value={editingSubject.conducted}
                    onChange={(e) =>
                      setEditingSubject({ ...editingSubject, conducted: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm font-mono-num text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-semibold">Remaining</label>
                  <input
                    type="number"
                    min={0}
                    value={editingSubject.manualRemaining}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        useTimetableRemaining: false,
                        manualRemaining: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-sm font-mono-num text-white outline-none"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editingSubject.useTimetableRemaining}
                  onChange={(e) =>
                    setEditingSubject({
                      ...editingSubject,
                      useTimetableRemaining: e.target.checked,
                    })
                  }
                  className="rounded accent-violet-500"
                />
                Auto-sync remaining classes from Timetable &amp; Holiday Engine
              </label>
              <button type="submit" className="accent-btn w-full py-2.5 rounded-xl text-sm mt-2 cursor-pointer">
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
