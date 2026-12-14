import { useEffect, useState } from 'react'
import {
  AlertOctagon,
  Calculator,
  CheckCircle2,
  RotateCcw,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import type { Subject } from '../types/bunkmate'
import { analyzeAttendance, calculatePercentage } from '../utils/attendanceMath'

interface SimulatorProps {
  subjects: Subject[]
  selectedSubjectId: string | null
  getRemaining: (s: Subject) => number
}

export function Simulator({ subjects, selectedSubjectId, getRemaining }: SimulatorProps) {
  const [attended, setAttended] = useState(24)
  const [conducted, setConducted] = useState(28)
  const [remaining, setRemaining] = useState(12)
  const [targetPct, setTargetPct] = useState(75)

  const [simSkip, setSimSkip] = useState(0)
  const [simAttend, setSimAttend] = useState(0)

  useEffect(() => {
    if (!selectedSubjectId) return
    const sub = subjects.find((s) => s.id === selectedSubjectId)
    if (sub) {
      setAttended(sub.attended)
      setConducted(sub.conducted)
      setRemaining(getRemaining(sub))
      setTargetPct(sub.targetPct)
      setSimSkip(0)
      setSimAttend(0)
    }
  }, [selectedSubjectId, subjects, getRemaining])

  const invalid =
    !Number.isInteger(attended) ||
    !Number.isInteger(conducted) ||
    !Number.isInteger(remaining) ||
    attended < 0 ||
    conducted < 0 ||
    remaining < 0 ||
    attended > conducted

  const base = analyzeAttendance(
    invalid ? 0 : attended,
    invalid ? 0 : conducted,
    invalid ? 0 : remaining,
    targetPct
  )

  const simConducted = conducted + simSkip + simAttend
  const simAttended = attended + simAttend
  const simRemaining = Math.max(0, remaining - simSkip - simAttend)
  const projected = analyzeAttendance(
    invalid ? 0 : simAttended,
    invalid ? 0 : simConducted,
    invalid ? 0 : simRemaining,
    targetPct
  )

  // Build 12-step SVG Trajectory points (first simSkip bunks, then attending remaining)
  const totalSteps = Math.max(8, Math.min(16, simSkip + simAttend || Math.max(8, remaining)))
  const trajPoints: { step: number; pct: number }[] = []
  if (!invalid) {
    let curA = attended
    let curC = conducted
    trajPoints.push({ step: 0, pct: calculatePercentage(curA, curC) })
    for (let i = 1; i <= totalSteps; i++) {
      curC += 1
      if (i > simSkip) {
        curA += 1
      }
      trajPoints.push({ step: i, pct: calculatePercentage(curA, curC) })
    }
  }

  const chartW = 540
  const chartH = 140
  const padX = 28
  const padY = 16
  const toX = (step: number) =>
    padX + (step / Math.max(1, totalSteps)) * (chartW - padX * 2)
  const toY = (pct: number) =>
    chartH - padY - (Math.max(30, Math.min(100, pct) - 30) / 70) * (chartH - padY * 2)

  const polyline = trajPoints.map((pt) => `${toX(pt.step).toFixed(1)},${toY(pt.pct).toFixed(1)}`).join(' ')
  const cutY = toY(targetPct)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/25">
            <Sliders className="h-3 w-3" /> Exact Integer Engine · FR3, FR4, NFR1 &amp; NFR6
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-2 text-white">
            Can I Skip? &amp; What-If Trajectory Lab
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Load any subject or test custom values — drag sliders to simulate consecutive skips &amp; recovery paths in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subjects.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setAttended(s.attended)
                setConducted(s.conducted)
                setRemaining(getRemaining(s))
                setTargetPct(s.targetPct)
                setSimSkip(0)
                setSimAttend(0)
              }}
              className="px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer transition flex items-center gap-1.5"
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.code}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Tactile Input & Slider Controls */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[var(--accent-1)]" /> Exact Parameters
            </h2>
            <button
              onClick={() => {
                setSimSkip(0)
                setSimAttend(0)
              }}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" /> Reset Sliders
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-400">Classes Attended</label>
              <input
                type="number"
                min={0}
                value={attended}
                onChange={(e) => setAttended(Math.floor(Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl bg-black/45 border border-white/12 px-3.5 py-2.5 text-lg font-mono-num font-bold text-white focus:border-[var(--accent-1)] outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">Classes Conducted</label>
              <input
                type="number"
                min={0}
                value={conducted}
                onChange={(e) => setConducted(Math.floor(Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl bg-black/45 border border-white/12 px-3.5 py-2.5 text-lg font-mono-num font-bold text-white focus:border-[var(--accent-1)] outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">Classes Remaining</label>
              <input
                type="number"
                min={0}
                value={remaining}
                onChange={(e) => setRemaining(Math.floor(Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl bg-black/45 border border-white/12 px-3.5 py-2.5 text-lg font-mono-num font-bold text-white focus:border-[var(--accent-1)] outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400">Policy Cut-Off %</label>
              <div className="mt-1 flex items-center gap-1">
                {[75, 80, 85].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetPct(preset)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-mono-num font-bold border cursor-pointer transition ${
                      targetPct === preset
                        ? 'bg-[var(--accent-1)]/25 border-[var(--accent-1)] text-white'
                        : 'bg-black/40 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Scenario Presets from Lab Manual */}
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1.5">
              1-Click Lab Manual Test Scenarios
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Safe (24/28, 12 left)', a: 24, c: 28, r: 12 },
                { label: 'At 75% Edge (15/20)', a: 15, c: 20, r: 10 },
                { label: 'Recoverable (18/26)', a: 18, c: 26, r: 14 },
                { label: 'Unreachable (5/20, 3 left)', a: 5, c: 20, r: 3 },
                { label: 'Zero Held (0/0)', a: 0, c: 0, r: 15 },
              ].map((sc) => (
                <button
                  key={sc.label}
                  onClick={() => {
                    setAttended(sc.a)
                    setConducted(sc.c)
                    setRemaining(sc.r)
                    setSimSkip(0)
                    setSimAttend(0)
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-[11px] text-slate-300 cursor-pointer transition"
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {invalid && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 p-3.5 text-xs text-rose-200 flex items-start gap-2.5">
              <AlertOctagon className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>
                <strong>InvalidInput:</strong> attended cannot exceed conducted, and all counts must be non-negative whole integers.
              </span>
            </div>
          )}

          {/* Sliders */}
          <div className="pt-3 border-t border-white/10 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-2)]" />
              Interactive What-If Sliders
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-rose-300 font-semibold">Bunk next X classes:</span>
                <span className="font-mono-num font-bold text-white">+{simSkip} skipped</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(15, remaining)}
                value={simSkip}
                onChange={(e) => setSimSkip(Number(e.target.value))}
                className="w-full cyber-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-emerald-300 font-semibold">Attend next Y classes:</span>
                <span className="font-mono-num font-bold text-white">+{simAttend} attended</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(20, remaining)}
                value={simAttend}
                onChange={(e) => setSimAttend(Number(e.target.value))}
                className="w-full cyber-slider"
              />
            </div>
          </div>
        </div>

        {/* Right: Projected Output & Trajectory Graph */}
        <div className="lg:col-span-7 space-y-5">
          <div
            className={`glass-card rounded-3xl p-6 border ${
              projected.status === 'safe'
                ? 'border-emerald-500/35'
                : projected.status === 'edge'
                ? 'border-amber-500/35'
                : 'border-rose-500/45'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {simSkip > 0 || simAttend > 0 ? 'Projected Future Standing' : 'Exact Standing'}
                </div>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="font-mono-num text-5xl font-extrabold text-white">
                    {invalid ? '—' : `${projected.percentage.toFixed(2)}%`}
                  </span>
                  {(simSkip > 0 || simAttend > 0) && !invalid && (
                    <span
                      className={`font-mono-num text-sm font-bold ${
                        projected.percentage >= base.percentage ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      ({projected.percentage >= base.percentage ? '+' : ''}
                      {(projected.percentage - base.percentage).toFixed(2)}%)
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-3.5 py-1.5 rounded-2xl bg-white/8 border border-white/12 text-xs font-mono-num font-bold text-white">
                  {projected.vibeEmoji} {projected.standingState}
                </span>
                <div className="text-xs font-mono-num text-slate-400 mt-1.5">
                  {simAttended} / {simConducted} held · {simRemaining} remaining
                </div>
              </div>
            </div>

            {/* SVG Trajectory Curve */}
            {!invalid && (
              <div className="mt-5 rounded-2xl bg-black/35 border border-white/8 p-3">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span className="flex items-center gap-1 font-semibold text-slate-300">
                    <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />
                    Attendance Trajectory ({simSkip} skip → recovery curve)
                  </span>
                  <span className="font-mono-num text-rose-300">--- {targetPct}% threshold</span>
                </div>
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-32 overflow-visible">
                  <line
                    x1={padX}
                    y1={cutY}
                    x2={chartW - padX}
                    y2={cutY}
                    stroke="#f43f5e"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                  <polyline
                    fill="none"
                    stroke="var(--accent-2)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polyline}
                  />
                  {trajPoints.map((pt) => (
                    <circle
                      key={pt.step}
                      cx={toX(pt.step)}
                      cy={toY(pt.pct)}
                      r={pt.step === simSkip ? 4.5 : 3}
                      fill={pt.pct >= targetPct ? '#10b981' : '#f43f5e'}
                    />
                  ))}
                </svg>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-card rounded-2xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                safe_skips_now
              </div>
              <div className="font-mono-num text-3xl font-extrabold text-emerald-300 mt-1.5">
                {invalid ? '—' : projected.safeSkipsNow}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Immediate whole skips</div>
            </div>

            <div className="glass-card rounded-2xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                safe_skips_semester
              </div>
              <div className="font-mono-num text-3xl font-extrabold text-cyan-300 mt-1.5">
                {invalid ? '—' : projected.safeSkipsSemester}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Total semester buffer</div>
            </div>

            <div className="glass-card rounded-2xl p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                classes_to_recover
              </div>
              <div className="font-mono-num text-3xl font-extrabold text-amber-300 mt-1.5">
                {invalid ? '—' : projected.classesToRecover}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                possible = {invalid ? '—' : projected.canRecover ? 'True ✓' : 'False ✗'}
              </div>
            </div>
          </div>

          {/* AnalysisReport.label() Output (NFR6) */}
          <div className="glass-card rounded-2xl p-4 flex items-start gap-3">
            {projected.warningText || invalid ? (
              <AlertOctagon className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                AnalysisReport.label() Output (NFR6)
              </div>
              <code className="block font-mono-num text-xs text-slate-200 mt-1 break-words">
                {invalid ? 'InvalidInput: attended cannot exceed conducted / negative input' : projected.readableLabel}
              </code>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
