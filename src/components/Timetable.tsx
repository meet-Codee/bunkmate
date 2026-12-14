import { useState } from 'react'
import {
  AlertOctagon,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  FlaskConical,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react'
import type {
  CalendarException,
  StudentProfile,
  Subject,
  TimetableSlot,
  Weekday,
} from '../types/bunkmate'
import { countRemainingFromTimetable } from '../utils/attendanceMath'

interface TimetableProps {
  profile: StudentProfile
  subjects: Subject[]
  timetable: TimetableSlot[]
  exceptions: CalendarException[]
  getRemaining: (s: Subject) => number
  onUpdateDates: (start: string, end: string) => void
  onAddSlot: (slot: Omit<TimetableSlot, 'id'>) => void
  onDeleteSlot: (id: string) => void
  onAddException: (ex: Omit<CalendarException, 'id'>) => void
  onDeleteException: (id: string) => void
}

const WEEKDAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function Timetable({
  profile,
  subjects,
  timetable,
  exceptions,
  getRemaining,
  onUpdateDates,
  onAddSlot,
  onDeleteSlot,
  onAddException,
  onDeleteException,
}: TimetableProps) {
  const [slotDay, setSlotDay] = useState<Weekday>('Mon')
  const [slotTime, setSlotTime] = useState('10:00 AM')
  const [slotSubject, setSlotSubject] = useState(subjects[0]?.id || '')
  const [slotCount, setSlotCount] = useState(1)

  const [exDate, setExDate] = useState('2026-12-22')
  const [exType, setExType] = useState<CalendarException['type']>('holiday')
  const [exReporter, setExReporter] = useState<CalendarException['reportedBy']>('College Admin')
  const [exLabel, setExLabel] = useState('')
  const [exSubject, setExSubject] = useState<string>('')

  // Interactive Lab 2 / TC17 & TC19 sandbox demo
  const [demoHolidayOn, setDemoHolidayOn] = useState(false)
  const demoSlots: TimetableSlot[] = [
    { id: 'd1', day: 'Mon', slotLabel: '09:00 AM', subjectId: 'demo', classesCount: 2 },
    { id: 'd2', day: 'Wed', slotLabel: '11:00 AM', subjectId: 'demo', classesCount: 1 },
  ]
  const demoEx: CalendarException[] = demoHolidayOn
    ? [{ id: 'de1', date: '2026-01-05', type: 'holiday', reportedBy: 'College Admin', label: 'Jan 5 Holiday' }]
    : []
  const demoPlanned = countRemainingFromTimetable('demo', demoSlots, demoEx, '2026-01-05', '2026-01-18')

  const dateOrderInvalid = profile.semesterStart > profile.semesterEnd

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault()
    if (!slotSubject) return
    onAddSlot({
      day: slotDay,
      slotLabel: slotTime || '10:00 AM',
      subjectId: slotSubject,
      classesCount: Math.max(1, slotCount),
    })
  }

  const handleAddEx = (e: React.FormEvent) => {
    e.preventDefault()
    if (!exDate || !exLabel.trim()) return
    onAddException({
      date: exDate,
      type: exType,
      reportedBy: exReporter,
      label: exLabel.trim(),
      subjectId: exSubject || undefined,
    })
    setExLabel('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
            <CalendarDays className="h-3 w-3" /> TimetableSchedule Engine · FR1 &amp; NFR3
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-2 text-white">
            Smart Timetable &amp; Holiday Recalculation
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Admin holidays, Faculty leaves, and Class Rep cancellations recalculate planned &amp; remaining classes automatically.
          </p>
        </div>

        <div className="glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-slate-400">
              start_date
            </label>
            <input
              type="date"
              value={profile.semesterStart}
              onChange={(e) => onUpdateDates(e.target.value, profile.semesterEnd)}
              className="bg-transparent text-xs font-mono-num text-white outline-none mt-0.5"
            />
          </div>
          <span className="text-slate-500">→</span>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-slate-400">
              end_date
            </label>
            <input
              type="date"
              value={profile.semesterEnd}
              onChange={(e) => onUpdateDates(profile.semesterStart, e.target.value)}
              className="bg-transparent text-xs font-mono-num text-white outline-none mt-0.5"
            />
          </div>
        </div>
      </div>

      {dateOrderInvalid && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 p-3.5 text-xs text-rose-200 flex items-center gap-2">
          <AlertOctagon className="h-4 w-4 text-rose-400 shrink-0" />
          <span>
            <strong>InvalidInput:</strong> start_date ({profile.semesterStart}) cannot be after end_date ({profile.semesterEnd}).
          </span>
        </div>
      )}

      {/* Interactive Lab 2 / TC17 & TC19 Verifier Banner */}
      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border border-cyan-500/25">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-cyan-500/15 text-cyan-300 flex items-center justify-center shrink-0">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              SRS Lab 2 / TC17 &amp; TC19 Live Verifier (5–18 Jan 2026 · Mon×2, Wed×1)
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono-num text-[11px]">
                Planned = {demoPlanned} classes
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {demoHolidayOn
                ? '2026-01-05 (Monday) marked as Holiday → Planned classes automatically dropped from 6 to 4!'
                : 'Base schedule computes 6 planned classes across 2 weeks. Toggle Jan 5 holiday to verify NFR3.'}
            </p>
          </div>
        </div>
        <button
          onClick={() => setDemoHolidayOn((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/35 text-xs font-bold text-cyan-200 cursor-pointer transition flex items-center gap-1.5"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {demoHolidayOn ? 'Remove 2026-01-05 Holiday (→ 6)' : 'Mark 2026-01-05 Holiday (6 → 4)'}
        </button>
      </div>

      {/* Live Remaining Strip */}
      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 text-amber-400" /> Active Remaining Classes:
        </span>
        {subjects.map((s) => (
          <span
            key={s.id}
            className="text-xs font-mono-num px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-slate-200 flex items-center gap-1.5"
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
            {s.code}: <strong>{getRemaining(s)}</strong>
          </span>
        ))}
      </div>

      {/* Weekly Mon-Sat Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {WEEKDAYS.map((day) => {
          const daySlots = timetable.filter((t) => t.day === day)
          return (
            <div key={day} className="glass-card rounded-3xl p-4">
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/8">
                <span className="font-display text-base font-bold text-white">{day}</span>
                <span className="text-[11px] font-mono-num text-slate-400">
                  {daySlots.reduce((a, b) => a + b.classesCount, 0)} class hrs
                </span>
              </div>
              <div className="space-y-2">
                {daySlots.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">No classes</div>
                ) : (
                  daySlots.map((slot) => {
                    const sub = subjects.find((s) => s.id === slot.subjectId)
                    return (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/8 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: sub?.color || '#8b5cf6' }}
                            />
                            <span className="text-[11px] font-mono-num text-slate-400">
                              {slot.slotLabel}
                            </span>
                            <span className="text-[10px] px-1.5 rounded bg-white/8 text-slate-300 font-mono-num">
                              ×{slot.classesCount}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-white truncate mt-0.5">
                            {sub ? `${sub.code} · ${sub.name}` : 'Unknown'}
                          </div>
                        </div>
                        <button
                          onClick={() => onDeleteSlot(slot.id)}
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Add Slot & Add Holiday/Leave Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleAddSlot} className="glass-card rounded-3xl p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Plus className="h-4 w-4 text-[var(--accent-1)]" /> Add Weekly Timetable Slot
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-slate-400 font-semibold">Weekday</label>
              <select
                value={slotDay}
                onChange={(e) => setSlotDay(e.target.value as Weekday)}
                className="mt-1 w-full rounded-xl bg-[#0d101b] border border-white/12 px-3 py-2 text-xs text-white outline-none"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400 font-semibold">Time Label</label>
              <input
                type="text"
                value={slotTime}
                onChange={(e) => setSlotTime(e.target.value)}
                className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-white outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 font-semibold">Subject</label>
              <select
                value={slotSubject}
                onChange={(e) => setSlotSubject(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[#0d101b] border border-white/12 px-3 py-2 text-xs text-white outline-none"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400 font-semibold">Classes / Hours</label>
              <input
                type="number"
                min={1}
                max={4}
                value={slotCount}
                onChange={(e) => setSlotCount(Number(e.target.value))}
                className="mt-1 w-full rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs font-mono-num text-white outline-none"
              />
            </div>
          </div>
          <button type="submit" className="accent-btn w-full py-2.5 rounded-xl text-xs cursor-pointer">
            Add Slot to Schedule
          </button>
        </form>

        <div className="glass-card rounded-3xl p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <CalendarOff className="h-4 w-4 text-rose-400" /> Holidays, Faculty Leaves &amp; CR Cancellations
          </h3>

          <form onSubmit={handleAddEx} className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={exDate}
              onChange={(e) => setExDate(e.target.value)}
              className="rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs font-mono-num text-white outline-none"
            />
            <select
              value={exReporter}
              onChange={(e) => {
                const r = e.target.value as CalendarException['reportedBy']
                setExReporter(r)
                setExType(
                  r === 'College Admin'
                    ? 'holiday'
                    : r === 'Faculty Member'
                    ? 'teacher-leave'
                    : 'cancelled'
                )
              }}
              className="rounded-xl bg-[#0d101b] border border-white/12 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="College Admin">College Admin (Holiday)</option>
              <option value="Faculty Member">Faculty Member (Leave)</option>
              <option value="Class Rep">Class Rep (Cancelled)</option>
            </select>
            <input
              type="text"
              required
              placeholder="Reason (e.g. Festival / Faculty Leave)"
              value={exLabel}
              onChange={(e) => setExLabel(e.target.value)}
              className="rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-white outline-none"
            />
            <select
              value={exSubject}
              onChange={(e) => setExSubject(e.target.value)}
              className="rounded-xl bg-[#0d101b] border border-white/12 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="">All Subjects (Full Day)</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  Only {s.code}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="col-span-2 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/30 text-xs font-bold cursor-pointer transition"
            >
              + Record Exception &amp; Recalculate Buffers
            </button>
          </form>

          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {exceptions.map((ex) => {
              const sub = subjects.find((s) => s.id === ex.subjectId)
              return (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/8 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono-num text-rose-300 font-semibold">{ex.date}</span>
                    <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-cyan-300">
                      {ex.reportedBy}
                    </span>
                    <span className="mx-1.5 text-slate-500">·</span>
                    <span className="text-white font-medium">{ex.label}</span>
                    {sub && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-slate-300">
                        {sub.code}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => onDeleteException(ex.id)}
                    className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
