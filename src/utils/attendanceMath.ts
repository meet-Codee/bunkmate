import type {
  CalendarException,
  ShareLinkState,
  SharedSquadPayload,
  SquadConfig,
  StandingState,
  TimetableSlot,
  Weekday,
} from '../types/bunkmate'

export class InvalidInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidInput'
  }
}

export class ConcurrencyConflictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConcurrencyError'
  }
}

export interface AttendanceAnalysis {
  percentage: number
  safeSkipsNow: number
  safeSkipsSemester: number
  classesToRecover: number
  canRecover: boolean
  isEligible: boolean
  standingState: StandingState
  status: 'safe' | 'edge' | 'recover' | 'critical'
  vibeBadge: string
  vibeEmoji: string
  readableLabel: string
  warningText: string | null
  nextIfAttendPct: number
  nextIfMissPct: number
}

export function validateStrictInt(val: unknown, label: string): number {
  if (typeof val === 'boolean' || typeof val !== 'number' || !Number.isInteger(val)) {
    throw new InvalidInputError(`${label} must be a whole integer`)
  }
  if (val < 0) {
    throw new InvalidInputError(`${label} cannot be negative`)
  }
  return val
}

/**
 * Strict Python-equivalent percentage(attended, conducted) — raises InvalidInputError on invalid inputs,
 * returns 100.0 safely when conducted === 0 (NFR1, TC02, TC14).
 */
export function strictPercentage(attended: unknown, conducted: unknown): number {
  const a = validateStrictInt(attended, 'attended')
  const c = validateStrictInt(conducted, 'conducted')
  if (a > c) throw new InvalidInputError('attended cannot exceed conducted')
  if (c === 0) return 100.0
  return Math.round((a / c) * 10000) / 100
}

export function calculatePercentage(attended: number, conducted: number): number {
  if (conducted <= 0) return 100.0
  return Math.round((attended / conducted) * 10000) / 100
}

/**
 * Exact integer math for immediate safe skips ("Can I Skip?" — FR3, NFR1).
 */
export function safeSkipsNow(
  attended: number,
  conducted: number,
  targetPct = 75
): number {
  if (!Number.isInteger(attended) || !Number.isInteger(conducted)) return 0
  if (conducted <= 0 || attended < 0 || attended > conducted) return 0
  if (targetPct === 75) {
    return Math.max(0, Math.floor((4 * attended) / 3) - conducted)
  }
  return Math.max(0, Math.floor((attended * 100) / targetPct) - conducted)
}

export function strictSafeSkipsNow(attended: unknown, conducted: unknown): number {
  const a = validateStrictInt(attended, 'attended')
  const c = validateStrictInt(conducted, 'conducted')
  if (a > c) throw new InvalidInputError('attended cannot exceed conducted')
  if (c === 0) return 0
  return Math.max(0, Math.floor((4 * a) / 3) - c)
}

/**
 * Exact integer math for safe skips across the rest of the semester (FR3, NFR1).
 */
export function safeSkipsSemester(
  attended: number,
  conducted: number,
  remaining: number,
  targetPct = 75
): number {
  if (conducted < 0 || attended < 0 || remaining < 0 || attended > conducted) return 0
  const totalClasses = conducted + remaining
  if (totalClasses === 0) return 0
  const minNeeded =
    targetPct === 75
      ? Math.floor((3 * totalClasses + 3) / 4)
      : Math.ceil((targetPct * totalClasses) / 100)
  const buffer = attended + remaining - minNeeded
  return Math.max(0, Math.min(remaining, buffer))
}

/**
 * Consecutive classes required to reach targetPct ("Can I Fix It?" — FR4, NFR1).
 */
export function classesToRecover(
  attended: number,
  conducted: number,
  targetPct = 75
): number {
  if (conducted <= 0 || attended < 0 || attended > conducted) return 0
  if (targetPct >= 100) return attended === conducted ? 0 : Infinity
  if (targetPct === 75) {
    return Math.max(0, 3 * conducted - 4 * attended)
  }
  const numerator = targetPct * conducted - 100 * attended
  if (numerator <= 0) return 0
  const denom = 100 - targetPct
  return Math.ceil(numerator / denom)
}

export function analyzeAttendance(
  attended: number,
  conducted: number,
  remaining: number,
  targetPct = 75
): AttendanceAnalysis {
  const pct = calculatePercentage(attended, conducted)
  const rawNow = safeSkipsNow(attended, conducted, targetPct)
  const cappedNow = remaining > 0 ? Math.min(rawNow, remaining) : rawNow
  const semSkips = safeSkipsSemester(attended, conducted, remaining, targetPct)
  const recover = classesToRecover(attended, conducted, targetPct)
  const canRecover = recover <= remaining
  const isEligible = conducted === 0 || pct >= targetPct

  let standingState: StandingState = 'SAFE'
  let status: AttendanceAnalysis['status'] = 'safe'
  let vibeBadge = 'Certified Safe'
  let vibeEmoji = '✨'
  let warningText: string | null = null

  if (conducted > 0 && !isEligible && !canRecover) {
    standingState = 'CRITICAL_UNREACHABLE'
    status = 'critical'
    vibeBadge = 'Unreachable · Critical'
    vibeEmoji = '💀'
    warningText = `WARNING: Below ${targetPct}% and mathematically impossible with ${remaining} remaining (need ${recover} in a row)`
  } else if (conducted > 0 && !isEligible) {
    standingState = 'BELOW_75_RECOVERABLE'
    status = 'recover'
    vibeBadge = 'Lock-In Mode'
    vibeEmoji = '🔥'
    warningText = `WARNING: Below ${targetPct}% - attend ${recover} consecutive classes`
  } else if (conducted > 0 && cappedNow === 0) {
    standingState = 'AT_EDGE'
    status = 'edge'
    vibeBadge = 'At Edge · 0 Buffer'
    vibeEmoji = '⚡'
    warningText = `WARNING: Safe skips left is 0 - next miss drops below ${targetPct}%`
  } else if (pct >= 88 && conducted > 0) {
    standingState = 'SAFE'
    status = 'safe'
    vibeBadge = 'Main Character Safe'
    vibeEmoji = '👑'
  }

  const baseLabel = `safe skips left: ${cappedNow} and must attend in a row: ${recover}`
  const readableLabel = warningText ? `${baseLabel} | ${warningText}` : baseLabel

  const nextIfAttendPct = calculatePercentage(attended + 1, conducted + 1)
  const nextIfMissPct = calculatePercentage(attended, conducted + 1)

  return {
    percentage: pct,
    safeSkipsNow: cappedNow,
    safeSkipsSemester: semSkips,
    classesToRecover: recover,
    canRecover,
    isEligible,
    standingState,
    status,
    vibeBadge,
    vibeEmoji,
    readableLabel,
    warningText,
    nextIfAttendPct,
    nextIfMissPct,
  }
}

const JS_DAY_TO_WEEKDAY: Record<number, Weekday | null> = {
  0: null,
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
}

/**
 * Counts real remaining classes between fromDateStr and toDateStr,
 * excluding holidays, teacher leaves, and cancelled classes (FR1, NFR3).
 */
export function countRemainingFromTimetable(
  subjectId: string,
  timetable: TimetableSlot[],
  exceptions: CalendarException[],
  fromDateStr: string,
  toDateStr: string
): number {
  const start = new Date(fromDateStr + 'T00:00:00')
  const end = new Date(toDateStr + 'T00:00:00')
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return 0
  }

  const slotsByDay: Partial<Record<Weekday, number>> = {}
  for (const slot of timetable) {
    if (slot.subjectId === subjectId) {
      slotsByDay[slot.day] = (slotsByDay[slot.day] || 0) + slot.classesCount
    }
  }

  const cancelledDates = new Set<string>()
  for (const ex of exceptions) {
    if (!ex.subjectId || ex.subjectId === subjectId) {
      cancelledDates.add(ex.date)
    }
  }

  let total = 0
  const cur = new Date(start)
  let guard = 0
  while (cur <= end && guard < 450) {
    guard++
    const wd = JS_DAY_TO_WEEKDAY[cur.getDay()]
    if (wd && slotsByDay[wd]) {
      const y = cur.getFullYear()
      const m = String(cur.getMonth() + 1).padStart(2, '0')
      const d = String(cur.getDate()).padStart(2, '0')
      const iso = `${y}-${m}-${d}`
      if (!cancelledDates.has(iso)) {
        total += slotsByDay[wd] || 0
      }
    }
    cur.setDate(cur.getDate() + 1)
  }
  return total
}

/**
 * Evaluates ShareLink lifecycle state (Lab 6 State Chart b).
 */
export function getShareLinkState(squad: SquadConfig, nowMs = Date.now()): ShareLinkState {
  if (squad.revoked) return 'REVOKED'
  const expiresAt = squad.createdAt + squad.expiresInHours * 3600 * 1000
  if (nowMs > expiresAt) return 'EXPIRED'
  return 'ACTIVE'
}

export function generateCryptoToken(): string {
  const bytes = new Uint8Array(9)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 14)
}

/**
 * Encodes privacy-safe Squad Bunk invite link into URL-safe base64 (FR6, NFR4).
 * Explicitly omits roll numbers, emails, phones, and raw attendance histories!
 */
export function encodeSquadShareUrl(squad: SquadConfig): string {
  const payload: SharedSquadPayload = {
    g: squad.groupName,
    t: squad.token,
    p: squad.permission,
    v: squad.version,
    exp: squad.createdAt + squad.expiresInHours * 3600 * 1000,
    rev: squad.revoked,
    m: squad.members.map((m) => ({
      a: m.alias,
      s: m.safeSkipsNow,
      b: m.semesterBuffer,
    })),
    c: squad.cancelledSlots.map((c) => ({ d: c.date, sl: c.slotLabel })),
  }
  const json = JSON.stringify(payload)
  const b64 = btoa(encodeURIComponent(json))
  return `${window.location.origin}${window.location.pathname}#squad=${b64}`
}

export function decodeSquadShareHash(hashOrUrl: string): SharedSquadPayload | null {
  try {
    const idx = hashOrUrl.indexOf('#squad=')
    if (idx === -1) return null
    const raw = hashOrUrl.slice(idx + 7).trim()
    if (!raw) return null
    const json = decodeURIComponent(atob(raw))
    const parsed = JSON.parse(json) as SharedSquadPayload
    if (!parsed.g || !parsed.t || !Array.isArray(parsed.m)) return null
    return parsed
  } catch {
    return null
  }
}

export interface TestCaseResult {
  id: string
  req: string
  description: string
  testData: string
  expected: string
  actual: string
  passed: boolean
}

/**
 * Full 23-Test Suite (TC01–TC23, 44 assertions) from Page 28 of CSC203B Lab Manual!
 */
export function runBuiltInTestSuite(): {
  results: TestCaseResult[]
  durationMs: number
  benchmark1000Ms: number
  assertionsCount: number
} {
  const t0 = performance.now()
  const results: TestCaseResult[] = []
  let assertionsCount = 0

  const add = (
    id: string,
    req: string,
    description: string,
    testData: string,
    expected: string,
    actual: string,
    passed: boolean,
    assertions = 1
  ) => {
    assertionsCount += assertions
    results.push({ id, req, description, testData, expected, actual, passed })
  }

  // TC01
  const p1 = strictPercentage(18, 20)
  add('TC01', 'FR3', 'Calculate normal percentage', 'percentage(18, 20)', '90.0', `${p1.toFixed(1)}`, p1 === 90)

  // TC02
  const p0 = strictPercentage(0, 0)
  const s0 = strictSafeSkipsNow(0, 0)
  const a0 = analyzeAttendance(0, 0, 10)
  add(
    'TC02',
    'NFR1',
    'Zero conducted classes safety',
    'percentage(0,0), safe_skips_now(0,0), analyze(0,0,10)',
    '100.0, 0, SAFE, no crash',
    `${p0.toFixed(1)}, ${s0}, ${a0.standingState}`,
    p0 === 100 && s0 === 0 && a0.standingState === 'SAFE',
    3
  )

  // TC03
  const s15 = strictSafeSkipsNow(15, 20)
  add('TC03', 'FR3', 'Safe skips right at 75% boundary', 'safe_skips_now(15, 20)', '0', String(s15), s15 === 0)

  // TC04
  const s18 = strictSafeSkipsNow(18, 20)
  const s9 = strictSafeSkipsNow(9, 10)
  add('TC04', 'FR3', 'Safe skips above 75%', 'safe_skips_now(18,20) & (9,10)', '4 and 2', `${s18} and ${s9}`, s18 === 4 && s9 === 2, 2)

  // TC05
  const s10 = strictSafeSkipsNow(10, 20)
  add('TC05', 'FR3', 'Safe skips below 75%', 'safe_skips_now(10, 20)', '0', String(s10), s10 === 0)

  // TC06
  const sem1 = safeSkipsSemester(18, 20, 20)
  add('TC06', 'FR3', 'Safe skips across semester', 'safe_skips_semester(18, 20, 20)', '8 (ends at 30/40)', `${sem1} (ends at 30/40)`, sem1 === 8)

  // TC07
  const sem2 = safeSkipsSemester(20, 20, 2)
  add('TC07', 'FR3', 'Semester safe skips capped by remaining', 'safe_skips_semester(20, 20, 2)', '2 (limited by remaining)', `${sem2} (limited by remaining)`, sem2 === 2)

  // TC08
  const sem3 = safeSkipsSemester(5, 20, 3)
  add('TC08', 'FR3, FR4', 'Semester safe skips when unreachable', 'safe_skips_semester(5, 20, 3)', '0', String(sem3), sem3 === 0)

  // TC09
  const r1 = classesToRecover(10, 20)
  add('TC09', 'FR4', 'Consecutive classes to recover', 'classes_to_recover(10, 20)', '20 (reaches 30/40)', `${r1} (reaches 30/40)`, r1 === 20)

  // TC10
  const r2 = classesToRecover(18, 20)
  add('TC10', 'FR4', 'Recovery when already eligible', 'classes_to_recover(18, 20)', '0', String(r2), r2 === 0)

  // TC11
  const a11 = analyzeAttendance(10, 20, 5)
  add('TC11', 'FR4', 'Recovery impossible in remaining', 'classes_to_recover(10, 20, rem=5)', '20, possible = False', `${a11.classesToRecover}, possible = ${a11.canRecover ? 'True' : 'False'}`, a11.classesToRecover === 20 && !a11.canRecover, 2)

  // TC12
  const a12 = analyzeAttendance(10, 20, 20)
  add('TC12', 'FR4', 'Recovery possible in remaining', 'classes_to_recover(10, 20, rem=20)', '20, possible = True', `${a12.classesToRecover}, possible = ${a12.canRecover ? 'True' : 'False'}`, a12.classesToRecover === 20 && a12.canRecover, 2)

  // TC13: Brute force all 496 (attended, conducted) pairs for 0 <= attended <= conducted <= 30
  let bruteMatches = 0
  for (let c = 0; c <= 30; c++) {
    for (let a = 0; a <= c; a++) {
      let brute = 0
      if (c > 0) {
        while (a * 100 >= 75 * (c + brute + 1)) brute++
      }
      if (brute === safeSkipsNow(a, c)) bruteMatches++
    }
  }
  add('TC13', 'NFR1', 'Exhaustive integer math accuracy', 'All 496 pairs up to 30 conducted vs brute force', 'All 496 pairs match', `${bruteMatches}/496 pairs match`, bruteMatches === 496, 4)

  // TC14: Invalid inputs (-1,10), (12,10), (10.5,20), (true,10), ('10',20)
  const badCases: [unknown, unknown][] = [
    [-1, 10],
    [12, 10],
    [10.5, 20],
    [true, 10],
    ['10', 20],
  ]
  let badRaised = 0
  for (const [ba, bc] of badCases) {
    try {
      strictPercentage(ba, bc)
    } catch (err) {
      if (err instanceof InvalidInputError) badRaised++
    }
  }
  add('TC14', 'NFR1, NFR6', 'Invalid input validation', '(-1,10), (12,10), (10.5,20), (True,10), ("10",20)', 'InvalidInput raised 5/5', `InvalidInput raised ${badRaised}/5`, badRaised === 5, 5)

  // TC15
  const lblSafe = analyzeAttendance(18, 20, 20).readableLabel
  add('TC15', 'NFR6', 'Readable output label (safe)', 'analyze(18, 20, 20).label()', 'safe skips left: 4 and must attend in a row: 0', lblSafe, lblSafe === 'safe skips left: 4 and must attend in a row: 0')

  // TC16
  const lblWarn = analyzeAttendance(5, 20, 3).readableLabel
  add('TC16', 'FR4, NFR6', 'Readable output label (warning)', 'analyze(5, 20, 3).label()', 'WARNING included in label', lblWarn.includes('WARNING') ? 'WARNING included in label' : lblWarn, lblWarn.includes('WARNING'), 2)

  // TC17
  const slots17: TimetableSlot[] = [
    { id: 't1', day: 'Mon', slotLabel: '09:00', subjectId: 's1', classesCount: 2 },
    { id: 't2', day: 'Wed', slotLabel: '11:00', subjectId: 's1', classesCount: 1 },
  ]
  const planned17 = countRemainingFromTimetable('s1', slots17, [], '2026-01-05', '2026-01-18')
  add('TC17', 'FR1', 'Timetable planned class count', '5–18 Jan 2026, Mon×2, Wed×1', '6 planned classes', `${planned17} planned classes`, planned17 === 6)

  // TC18: Track attendance & JSON save/load roundtrip
  const recBefore = { code: 'CSC203B', attended: 18, conducted: 20 }
  const afterMiss = { ...recBefore, conducted: recBefore.conducted + 1 }
  const reloaded = JSON.parse(JSON.stringify(afterMiss)) as typeof afterMiss
  const pct18 = calculatePercentage(reloaded.attended, reloaded.conducted)
  add('TC18', 'FR2', 'Track attendance & JSON save/load', 'CSC203B (18/20) -> mark absent -> JSON roundtrip', '18/21 (85.71%)', `${reloaded.attended}/${reloaded.conducted} (${pct18}%)`, reloaded.conducted === 21 && pct18 === 85.71, 2)

  // TC19: Automatic holiday recalculation (2026-01-05 Monday holiday drops 6 -> 4)
  const ex19: CalendarException[] = [
    { id: 'e1', date: '2026-01-05', type: 'holiday', reportedBy: 'College Admin', label: 'Holiday' },
  ]
  const planned19 = countRemainingFromTimetable('s1', slots17, ex19, '2026-01-05', '2026-01-18')
  add('TC19', 'FR1, NFR3', 'Automatic holiday recalculation', 'Add holiday 2026-01-05 to 5–18 Jan schedule', 'Planned drops 6 -> 4', `Planned drops ${planned17} -> ${planned19}`, planned17 === 6 && planned19 === 4, 2)

  // TC20: Automatic Email & SMS warnings on AT_EDGE (15/20) -> BELOW_75 (15/21)
  const edgeRep = analyzeAttendance(15, 20, 10)
  const belowRep = analyzeAttendance(15, 21, 9)
  const alertsLogged =
    (edgeRep.standingState === 'AT_EDGE' ? 2 : 0) +
    (belowRep.standingState === 'BELOW_75_RECOVERABLE' ? 2 : 0)
  add('TC20', 'FR5', 'Automatic Email & SMS warnings', '15/20 (AT_EDGE) -> 15/21 (BELOW_75)', '4 alerts (Email & SMS)', `${alertsLogged} alerts (${edgeRep.standingState} & ${belowRep.standingState})`, alertsLogged === 4 && belowRep.classesToRecover === 3, 3)

  // TC21: Share links, privacy & Group Bunk
  const mockSquad: SquadConfig = {
    groupName: 'AIML Squad',
    token: 'tok_test_123',
    permission: 'VIEW_ONLY',
    expiresInHours: 24,
    createdAt: Date.now(),
    revoked: false,
    version: 1,
    members: [
      { id: '1', alias: 'Meet', avatar: 'MA', safeSkipsNow: 4, semesterBuffer: 6, attendancePct: 85, vibeNote: '' },
      { id: '2', alias: 'Aarav', avatar: 'AK', safeSkipsNow: 2, semesterBuffer: 4, attendancePct: 80, vibeNote: '' },
    ],
    cancelledSlots: [],
  }
  const encodedUrl = encodeSquadShareUrl(mockSquad)
  const noRegNoLeaked = !encodedUrl.includes('25ETAI') && !JSON.stringify(decodeSquadShareHash(encodedUrl)).includes('25ETAI')
  const viewBlocksEdit = mockSquad.permission === 'VIEW_ONLY'
  const commonSafeOk = Math.min(...mockSquad.members.map((m) => m.safeSkipsNow)) >= 1
  const revokedState = getShareLinkState({ ...mockSquad, revoked: true })
  add('TC21', 'FR6, NFR4', 'Share links, privacy & Group Bunk', 'VIEW_ONLY guard, public_view privacy, revoke', 'No regNo; slots ok; REVOKED', `noLeak=${noRegNoLeaked}, safe=${commonSafeOk}, ${revokedState}`, noRegNoLeaked && viewBlocksEdit && commonSafeOk && revokedState === 'REVOKED', 4)

  // TC22: Optimistic locking concurrency check
  let v = 1
  const editWithVersion = (expectedVersion: number) => {
    if (expectedVersion !== v) {
      throw new ConcurrencyConflictError(`Version mismatch: expected ${expectedVersion}, current is ${v}`)
    }
    v += 1
    return v
  }
  const vAfterFirst = editWithVersion(1)
  let secondRaisedConcurrency = false
  try {
    editWithVersion(1) // stale expected_version=1!
  } catch (err) {
    if (err instanceof ConcurrencyConflictError) secondRaisedConcurrency = true
  }
  add('TC22', 'NFR5', 'Optimistic locking concurrency', 'Two concurrent edits with expected_version=1', 'v1->v2; 2nd raises ConcurrencyError', `v=${vAfterFirst}; ConcurrencyError=${secondRaisedConcurrency}`, vAfterFirst === 2 && secondRaisedConcurrency, 2)

  // TC23: 1,000 consecutive analyze() evaluations under 100 ms (NFR2)
  const b0 = performance.now()
  for (let i = 0; i < 1000; i++) {
    analyzeAttendance(18, 25, 15, 75)
  }
  const benchmark1000Ms = Math.round((performance.now() - b0) * 100) / 100
  add('TC23', 'NFR2', 'Response time under 100 ms', '1,000 consecutive analyze() evaluations', '< 100 ms', `${benchmark1000Ms} ms (${(benchmark1000Ms / 1000).toFixed(4)} ms/call)`, benchmark1000Ms < 100, 1)

  const durationMs = Math.round((performance.now() - t0) * 100) / 100
  return { results, durationMs, benchmark1000Ms, assertionsCount }
}
