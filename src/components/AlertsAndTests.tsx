import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Code2,
  Download,
  FlaskConical,
  Mail,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Terminal,
  Upload,
} from 'lucide-react'
import { PYTHON_SOURCE_CODE } from '../data/defaults'
import type { AlertLog, AppState, Subject } from '../types/bunkmate'
import { analyzeAttendance, runBuiltInTestSuite } from '../utils/attendanceMath'

interface AlertsAndTestsProps {
  state: AppState
  getRemaining: (s: Subject) => number
  onDispatchAlert: (log: Omit<AlertLog, 'id'>) => void
  onImportState: (newState: AppState) => void
  onResetDemo: () => void
}

const CLI_PRESETS: { id: string; title: string; output: string }[] = [
  {
    id: 'fig1',
    title: 'Fig. 1: Safe Skips (24/28, 12 left)',
    output: `$ python3 bunkmate_meet.py
===== BUNKMATE TRACKER =====
1. Check Current Attendance  2. Find Safe Skips  3. Find Recovery Classes
4. Timetable & Holiday Check 5. Subject Log & Alerts 6. Exit
Enter your option (1-6): 1
Enter classes attended: 24
Enter classes conducted: 28
Current Attendance: 85.71 %

Enter your option (1-6): 2
Enter classes attended: 24 | conducted: 28 | remaining: 12
Safe skips available now: 4
Safe skips for semester: 6`,
  },
  {
    id: 'fig2',
    title: 'Fig. 2–3: Catch-Up & Unreachable Warning',
    output: `$ python3 bunkmate_meet.py
Enter your option (1-6): 3
Enter classes attended: 18 | conducted: 26 | remaining: 14
Classes to attend in a row: 6
Possible before semester ends: True
WARNING: Below 75% - attend 6 consecutive classes

Enter your option (1-6): 3
Enter classes attended: 5 | conducted: 20 | remaining: 3
Classes to attend in a row: 40
Possible before semester ends: False
WARNING: Below 75% and mathematically impossible with 3 remaining (need 40 in a row)`,
  },
  {
    id: 'fig4',
    title: 'Fig. 4: Holiday Recalculation (6 -> 4)',
    output: `$ python3 bunkmate_meet.py
Enter your option (1-6): 4
Start date: 2026-01-05 | End date: 2026-01-18
Monday classes: 2 | Wednesday classes: 1
Holiday date (Enter to skip): [None]
Planned classes: 6

Holiday date: 2026-01-05 (Monday Holiday)
Planned classes: 4  <-- Automatically recalculated (NFR3)!`,
  },
  {
    id: 'fig6',
    title: 'Fig. 6–8: Privacy Link & Optimistic Lock',
    output: `>>> grp = StudyGroup('AI-ML Squad', 'Meet', permission='VIEW_ONLY')
Invite token : afpvEctIBKmChAQ  |  Valid: True
>>> grp.public_view(grp.link.token)
{'group': 'AI-ML Squad', 'version': 1, 'margins': {'Meet': {'safe_skips': 4, 'semester_buffer': 6}}}
# Privacy check (NFR4): roll numbers & raw histories omitted!

>>> edit_grp.report_cancelled_slot(tok, '2026-01-12', 'Mon 09:00', expected_version=1)
ConcurrencyError: Version mismatch: expected 1, current is 2`,
  },
  {
    id: 'fig10',
    title: 'Fig. 10: Run 23 Python Unittests (44 assertions)',
    output: `$ python3 -m unittest -v test_bunkmate_meet.py
test_tc01_percentage_normal ... ok
test_tc02_zero_conducted_safe ... ok
test_tc03_safe_skips_at_75_boundary ... ok
...
test_tc21_share_link_permissions_privacy_and_group_bunk ... ok
test_tc22_optimistic_locking_concurrency ... ok
test_tc23_response_time_under_100ms ... ok
----------------------------------------------------------------------
Ran 23 tests in 0.017s

OK (44 assertions passed)`,
  },
]

export function AlertsAndTests({
  state,
  getRemaining,
  onDispatchAlert,
  onImportState,
  onResetDemo,
}: AlertsAndTestsProps) {
  const [testRunCount, setTestRunCount] = useState(0)
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const [activeCli, setActiveCli] = useState(CLI_PRESETS[0])
  const [showPySource, setShowPySource] = useState(false)

  const suite = useMemo(() => {
    void testRunCount
    return runBuiltInTestSuite()
  }, [testRunCount])

  const activeWarnings = state.subjects
    .map((s) => ({
      subject: s,
      analysis: analyzeAttendance(s.attended, s.conducted, getRemaining(s), s.targetPct),
    }))
    .filter((item) => item.analysis.warningText !== null)

  const sendTestAlert = (channel: 'Email' | 'SMS') => {
    const first = activeWarnings[0]
    onDispatchAlert({
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      channel,
      severity: first ? (first.analysis.isEligible ? 'warning' : 'critical') : 'info',
      subjectName: first ? `${first.subject.name} (${first.subject.code})` : 'All Subjects',
      stateCode: first ? first.analysis.standingState : 'SAFE',
      message: first
        ? `Dispatched ${channel} to ${channel === 'Email' ? state.profile.email : state.profile.phone}: ${first.analysis.warningText}`
        : `All subjects are SAFE (≥ 75%)! Sent status digest via ${channel}.`,
    })
  }

  const downloadPythonFile = () => {
    const blob = new Blob([PYTHON_SOURCE_CODE], { type: 'text/x-python' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'bunkmate_meet.py'
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bunkmate-backup-${state.profile.regNo}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportCsv = () => {
    const rows = [
      ['Code', 'Subject', 'Attended', 'Conducted', 'Remaining', 'Percentage', 'State', 'SafeSkipsNow', 'SafeSkipsSem', 'RecoveryNeeded'],
      ...state.subjects.map((s) => {
        const rem = getRemaining(s)
        const a = analyzeAttendance(s.attended, s.conducted, rem, s.targetPct)
        return [
          s.code,
          `"${s.name}"`,
          s.attended,
          s.conducted,
          rem,
          a.percentage,
          a.standingState,
          a.safeSkipsNow,
          a.safeSkipsSemester,
          a.classesToRecover,
        ]
      }),
    ]
    const csv = rows.map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bunkmate-report-${state.profile.regNo}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState
        if (parsed.subjects && parsed.profile) {
          onImportState(parsed)
          setImportMsg('Backup restored successfully!')
        } else {
          setImportMsg('Invalid BunkMate JSON file.')
        }
      } catch {
        setImportMsg('Could not parse JSON file.')
      }
      setTimeout(() => setImportMsg(null), 3000)
    }
    reader.readAsText(file)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/25">
            <Bell className="h-3 w-3" /> Lab 10 CLI Console · FR5 Alerts · 23 Automated Tests
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-2 text-white">
            CLI Playground, Auto-Alerts &amp; 23-Test Verification
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Interactive console walkthroughs (Fig. 1–10), Email/SMS warning logs, and all 23 unit tests (44 assertions) verified live in browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadPythonFile}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-amber-300 cursor-pointer"
          >
            <Code2 className="h-3.5 w-3.5" /> Download .py
          </button>
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" /> CSV
          </button>
          <button
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" /> JSON
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer">
            <Upload className="h-3.5 w-3.5 text-violet-400" /> Restore
            <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
          </label>
          <button
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/25 text-xs font-semibold text-rose-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </div>

      {importMsg && (
        <div className="rounded-xl bg-cyan-500/15 border border-cyan-500/30 px-4 py-2.5 text-xs text-cyan-200 font-semibold">
          {importMsg}
        </div>
      )}

      {/* Interactive Lab 10 Terminal Console */}
      <div className="glass-card rounded-3xl p-5 space-y-3 border border-white/12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <h2 className="font-display text-base font-bold text-white">
              Lab 10 Interactive Console Simulator (`bunkmate_meet.py`)
            </h2>
          </div>
          <button
            onClick={() => setShowPySource((v) => !v)}
            className="text-xs font-semibold text-cyan-300 hover:underline cursor-pointer"
          >
            {showPySource ? 'Show Terminal Output' : 'Inspect Python OOP Source'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CLI_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => {
                setShowPySource(false)
                setActiveCli(preset)
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 ${
                !showPySource && activeCli.id === preset.id
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              <Play className="h-3 w-3" /> {preset.title}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-[#090b12] border border-white/10 p-4 overflow-x-auto">
          <div className="flex items-center gap-1.5 mb-2.5 pb-2 border-b border-white/8">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            <span className="ml-2 text-[11px] font-mono-num text-slate-400">
              {showPySource ? 'bunkmate_meet.py (Python 3.14 Standard Library)' : activeCli.title}
            </span>
          </div>
          <pre className="font-mono-num text-xs text-emerald-300 leading-relaxed whitespace-pre-wrap">
            {showPySource ? PYTHON_SOURCE_CODE : activeCli.output}
          </pre>
        </div>
      </div>

      {/* Active Warnings & Dispatch Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400" /> Active Auto-Warnings ({activeWarnings.length})
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => sendTestAlert('Email')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-200 text-[11px] font-semibold cursor-pointer"
              >
                <Mail className="h-3 w-3" /> Dispatch Email
              </button>
              <button
                onClick={() => sendTestAlert('SMS')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-[11px] font-semibold cursor-pointer"
              >
                <MessageSquare className="h-3 w-3" /> Dispatch SMS
              </button>
            </div>
          </div>

          {activeWarnings.length === 0 ? (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-4 text-xs text-emerald-200 flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
              Zero warnings! All tracked subjects are in SAFE state with positive buffer.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeWarnings.map(({ subject, analysis }) => (
                <div
                  key={subject.id}
                  className={`rounded-2xl p-3.5 border text-xs ${
                    analysis.isEligible
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      : 'bg-rose-500/12 border-rose-500/35 text-rose-200'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      {subject.code} · {subject.name} ({analysis.standingState})
                    </span>
                    <span className="font-mono-num">{analysis.percentage.toFixed(2)}%</span>
                  </div>
                  <p className="mt-1 opacity-90">{analysis.warningText}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 glass-card rounded-3xl p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Send className="h-4 w-4 text-cyan-400" /> Email &amp; SMS Alert Log (D4 Store)
          </h2>
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {state.alertLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-2xl bg-black/35 border border-white/8 p-3 text-xs flex items-start justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-white/8 text-[10px] font-mono-num text-cyan-300 font-semibold">
                      {log.channel}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/6 text-[10px] font-mono-num text-amber-300">
                      {log.stateCode}
                    </span>
                    <span className="font-semibold text-white">{log.subjectName}</span>
                  </div>
                  <p className="text-slate-300 mt-1">{log.message}</p>
                </div>
                <span className="text-[10px] font-mono-num text-slate-400 whitespace-nowrap">
                  {log.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* FULL 23-TEST VERIFICATION SUITE (TC01-TC23) */}
      <div className="glass-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-emerald-400" />
              Complete Automated Test Suite (TC01–TC23 · {suite.assertionsCount} Assertions)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Executed all 23 tests in{' '}
              <span className="font-mono-num text-emerald-300 font-bold">{suite.durationMs} ms</span>{' '}
              · 1,000× <code className="font-mono-num">analyze()</code> benchmark:{' '}
              <span className="font-mono-num text-cyan-300 font-bold">{suite.benchmark1000Ms} ms</span>{' '}
              (NFR2 limit: &lt; 100 ms)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono-num font-bold">
              {suite.results.filter((r) => r.passed).length}/{suite.results.length} PASSED
            </span>
            <button
              onClick={() => setTestRunCount((c) => c + 1)}
              className="accent-btn px-3.5 py-1.5 rounded-xl text-xs cursor-pointer"
            >
              Re-Run All 23 Tests
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">FR/NFR</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Test Data</th>
                <th className="py-2.5 px-3">Expected</th>
                <th className="py-2.5 px-3">Actual</th>
                <th className="py-2.5 px-3 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {suite.results.map((r) => (
                <tr key={r.id} className="hover:bg-white/[0.03]">
                  <td className="py-2 px-3 font-mono-num font-bold text-white">{r.id}</td>
                  <td className="py-2 px-3 font-mono-num text-cyan-300 whitespace-nowrap">{r.req}</td>
                  <td className="py-2 px-3 font-medium text-white">{r.description}</td>
                  <td className="py-2 px-3 font-mono-num text-slate-400">{r.testData}</td>
                  <td className="py-2 px-3 font-mono-num text-slate-300">{r.expected}</td>
                  <td className="py-2 px-3 font-mono-num text-emerald-300">{r.actual}</td>
                  <td className="py-2 px-3 text-right">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md font-mono-num font-bold text-[10px] ${
                        r.passed
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {r.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
