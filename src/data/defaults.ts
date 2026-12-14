import type { AppState } from '../types/bunkmate'

export const BUNK_EXCUSES: { text: string; risk: 'Low Risk' | 'Bold' | 'Unhinged'; tag: string }[] = [
  { text: '“My bus got stuck behind a baraat near Mathikere circle, sir.”', risk: 'Low Risk', tag: 'Bengaluru Classic' },
  { text: '“Had to go to the registrar office to fix an ERP attendance glitch.”', risk: 'Low Risk', tag: 'Ironic' },
  { text: '“Food poisoning from the canteen samosa — fighting for my life rn.”', risk: 'Low Risk', tag: 'Believable' },
  { text: '“Hackathon mentor call clashed with the 9 AM lecture, working on the prototype.”', risk: 'Bold', tag: 'Tech Bro' },
  { text: '“My Wi-Fi router caught feelings and stopped working during the alarm sync.”', risk: 'Unhinged', tag: 'Gen Z' },
  { text: '“Attended the wrong classroom for 40 minutes and was too shy to leave.”', risk: 'Bold', tag: 'Honest' },
  { text: '“Doctor advised 2 hours of horizontal recovery for acute morning fatigue.”', risk: 'Unhinged', tag: 'Medical-ish' },
  { text: '“Helping my teammate debug a segmentation fault before the lab viva.”', risk: 'Low Risk', tag: 'CSE Approved' },
]

export const SRS_REQUIREMENTS = {
  functional: [
    {
      id: 'FR1',
      title: 'Timetable & Calendar Ingestion',
      dependsOn: [] as string[],
      owners: ['Students', 'Class Reps', 'Faculty', 'College Admin'],
      desc: 'Read class schedules, semester start/end dates, public holidays, and faculty leaves to compute real planned & remaining classes.',
      example: 'Jan 5–18, 2026 with Mon×2 & Wed×1 = 6 planned classes; marking Jan 5 as a holiday updates planned classes to 4.',
    },
    {
      id: 'FR2',
      title: 'Current Attendance Tracking',
      dependsOn: ['FR1'],
      owners: ['Students'],
      desc: 'Record classes attended vs classes conducted per subject with JSON/local persistence and division-by-zero protection.',
      example: 'CSC203B 18/20 = 90.0%; marking 1 absence -> 18/21 = 85.71%; 0/0 returns 100.0% safely.',
    },
    {
      id: 'FR3',
      title: 'Safe Bunk Calculator ("Can I Skip?")',
      dependsOn: ['FR1', 'FR2'],
      owners: ['Students', 'College Admin'],
      desc: 'Compute exact immediate whole-class skips and full-semester safe buffer without dropping below 75%.',
      example: '18/20 with 20 remaining -> safe_skips_now = 4, safe_skips_semester = 8 (finishes 30/40 = 75.0%).',
    },
    {
      id: 'FR4',
      title: 'Catch-Up & Feasibility ("Can I Fix It?")',
      dependsOn: ['FR1', 'FR2'],
      owners: ['Students', 'College Admin'],
      desc: 'Calculate consecutive classes needed to regain 75% and detect when recovery is mathematically impossible before finals.',
      example: '10/20 needs 20 consecutive classes: possible=True if rem=20, possible=False (CRITICAL_UNREACHABLE) if rem=5.',
    },
    {
      id: 'FR5',
      title: 'Automatic Zero-Buffer & <75% Warnings',
      dependsOn: ['FR2', 'FR3', 'FR4'],
      owners: ['Students'],
      desc: 'Detect AT_EDGE (safe skips = 0) and BELOW_75 drops immediately, dispatching timestamped Email & SMS notifications.',
      example: 'Hitting 15/20 logs AT_EDGE Email/SMS warnings; missing next lecture (15/21) logs BELOW_75 alert (attend 3 in a row).',
    },
    {
      id: 'FR6',
      title: 'Peer Collaboration & Group Bunk Links',
      dependsOn: ['FR1', 'FR3'],
      owners: ['Students', 'Study Group', 'Class Reps'],
      desc: 'Generate cryptographic invite links (VIEW_ONLY or EDIT) with expiry/revoke/reset controls and Group Bunk common safe-slot detection.',
      example: 'Squad link exposes only aliases & safe margins; finds slots where every member has safe_skips >= slot hours.',
    },
  ],
  nonFunctional: [
    { id: 'NFR1', title: '100% Integer Math Accuracy', desc: 'Whole-class results via integer floor arithmetic; verified across all 496 pairs up to 30 conducted; 0/0 never crashes.' },
    { id: 'NFR2', title: 'Sub-100 ms Latency', desc: '1,000 consecutive analyze() evaluations execute in ~1–6 ms (< 0.01 ms per call).' },
    { id: 'NFR3', title: 'Instant Holiday Recalculation', desc: 'Adding a holiday, strike, or faculty leave immediately recalculates remaining classes and safety buffers.' },
    { id: 'NFR4', title: 'Token Privacy & Zero PII Leak', desc: 'Shared links carry random tokens and safe-skip buffers only — never roll numbers, emails, or raw logs.' },
    { id: 'NFR5', title: 'Optimistic-Locking Concurrency', desc: 'Shared schedule edits validate expected_version against current version, raising ConcurrencyError on stale writes.' },
    { id: 'NFR6', title: 'Human-Readable Labels & Guards', desc: 'Clear outputs ("safe skips left: 4 and must attend in a row: 0") and explicit InvalidInput messages.' },
  ],
  stakeholders: [
    { role: 'Students', tag: 'Primary Actor', desc: 'Track attendance, run What-If simulations, receive alerts, and create Squad Bunk invite links.' },
    { role: 'Classmates / Study Group', tag: 'Peer Actor', desc: 'Join shared invite links, view common safe-margin buffers, and coordinate safe group skips.' },
    { role: 'Class Representatives', tag: 'Schedule Actor', desc: 'Report cancelled class slots and timetable shifts with optimistic-locking version sync.' },
    { role: 'Faculty Members', tag: 'Academic Actor', desc: 'Declare faculty leaves and extra sessions that dynamically update planned class totals.' },
    { role: 'College Administration', tag: 'Policy Actor', desc: 'Mandate the 75% examination eligibility rule and publish semester date boundaries & holidays.' },
    { role: 'Developer / Maintainer', tag: 'System Owner', desc: 'Maintain exact integer math engine, automated 23-test suite, and 24/7 web deployment.' },
  ],
}

export const PYTHON_SOURCE_CODE = `"""Attendance Calculator (BunkMate) - CSC203B Complete OOP Engine."""
from datetime import date, datetime, timedelta
import json, os, secrets, time

MIN_REQUIRED_PCT = 75
DATA_FILE = "bunkmate_data.json"
WEEKDAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat")

class InvalidInput(ValueError):
    """Raised when attendance, schedule, or link input violates validation rules."""

class ConcurrencyError(RuntimeError):
    """Raised when an optimistic-locking version check fails on a shared group."""

def _check_int(val, label):
    if isinstance(val, bool) or not isinstance(val, int):
        raise InvalidInput(f"{label} must be a whole integer")
    if val < 0:
        raise InvalidInput(f"{label} cannot be negative")
    return val

def percentage(attended, conducted):
    _check_int(attended, "attended")
    _check_int(conducted, "conducted")
    if attended > conducted:
        raise InvalidInput("attended cannot exceed conducted")
    if conducted == 0:
        return 100.0
    return round((attended / conducted) * 100, 2)

def safe_skips_now(attended, conducted):
    _check_int(attended, "attended")
    _check_int(conducted, "conducted")
    if attended > conducted:
        raise InvalidInput("attended cannot exceed conducted")
    if conducted == 0:
        return 0
    return max(0, (4 * attended) // 3 - conducted)

def safe_skips_semester(attended, conducted, remaining):
    _check_int(attended, "attended")
    _check_int(conducted, "conducted")
    _check_int(remaining, "remaining")
    if attended > conducted:
        raise InvalidInput("attended cannot exceed conducted")
    total = conducted + remaining
    if total == 0:
        return 0
    min_needed = (3 * total + 3) // 4
    buffer = (attended + remaining) - min_needed
    return max(0, min(remaining, buffer))

class RecoveryResult(int):
    def __new__(cls, value, possible=True):
        obj = super().__new__(cls, value)
        obj.possible = bool(possible)
        return obj

def classes_to_recover(attended, conducted, remaining=None):
    _check_int(attended, "attended")
    _check_int(conducted, "conducted")
    if attended > conducted:
        raise InvalidInput("attended cannot exceed conducted")
    req = max(0, (3 * conducted) - (4 * attended))
    if remaining is None:
        return RecoveryResult(req, possible=True)
    _check_int(remaining, "remaining")
    return RecoveryResult(req, possible=(req <= remaining))
`

export const DEFAULT_STATE: AppState = {
  profile: {
    name: 'Meet Amit Dharaiya',
    regNo: '25ETAI410081',
    university: 'M. S. Ramaiah University of Applied Sciences',
    semester: '3rd Sem · B.Tech AIML',
    semesterStart: '2026-08-17',
    semesterEnd: '2026-12-30',
    streakDays: 7,
    defaultTargetPct: 75,
    email: 'meetadharaiya@gmail.com',
    phone: '+91 98XXX XXXXX',
  },
  vibe: 'cyber',
  subjects: [
    {
      id: 'sub-sdf',
      code: 'CSC203B',
      name: 'Software Development Fundamentals',
      faculty: 'Dr. Sahana P Shankar',
      attended: 24,
      conducted: 28,
      manualRemaining: 12,
      targetPct: 75,
      color: '#8b5cf6',
      useTimetableRemaining: false,
    },
    {
      id: 'sub-dsa',
      code: 'CSC201B',
      name: 'Data Structures & Algorithms',
      faculty: 'Mr. Karthik D U',
      attended: 27,
      conducted: 30,
      manualRemaining: 10,
      targetPct: 75,
      color: '#06b6d4',
      useTimetableRemaining: false,
    },
    {
      id: 'sub-aiml',
      code: 'AIM204B',
      name: 'Machine Learning Foundations',
      faculty: 'Mrs. Sheethal Raj T G',
      attended: 18,
      conducted: 24,
      manualRemaining: 12,
      targetPct: 75,
      color: '#10b981',
      useTimetableRemaining: false,
    },
    {
      id: 'sub-dbms',
      code: 'CSC205B',
      name: 'Database Management Systems',
      faculty: 'Mrs. Vaishnavi Tevare',
      attended: 15,
      conducted: 22,
      manualRemaining: 11,
      targetPct: 75,
      color: '#f43f5e',
      useTimetableRemaining: false,
    },
    {
      id: 'sub-dm',
      code: 'MAT202B',
      name: 'Discrete Mathematics',
      faculty: 'Ms. Kavya R',
      attended: 19,
      conducted: 21,
      manualRemaining: 9,
      targetPct: 75,
      color: '#f59e0b',
      useTimetableRemaining: false,
    },
  ],
  timetable: [
    { id: 'tt-1', day: 'Mon', slotLabel: '09:00 AM', subjectId: 'sub-sdf', classesCount: 1 },
    { id: 'tt-2', day: 'Mon', slotLabel: '11:00 AM', subjectId: 'sub-dsa', classesCount: 1 },
    { id: 'tt-3', day: 'Tue', slotLabel: '09:00 AM', subjectId: 'sub-aiml', classesCount: 2 },
    { id: 'tt-4', day: 'Tue', slotLabel: '02:00 PM', subjectId: 'sub-dbms', classesCount: 1 },
    { id: 'tt-5', day: 'Wed', slotLabel: '10:00 AM', subjectId: 'sub-sdf', classesCount: 2 },
    { id: 'tt-6', day: 'Wed', slotLabel: '02:00 PM', subjectId: 'sub-dm', classesCount: 1 },
    { id: 'tt-7', day: 'Thu', slotLabel: '09:00 AM', subjectId: 'sub-dsa', classesCount: 2 },
    { id: 'tt-8', day: 'Thu', slotLabel: '11:30 AM', subjectId: 'sub-dbms', classesCount: 2 },
    { id: 'tt-9', day: 'Fri', slotLabel: '09:00 AM', subjectId: 'sub-aiml', classesCount: 1 },
    { id: 'tt-10', day: 'Fri', slotLabel: '11:00 AM', subjectId: 'sub-dm', classesCount: 2 },
    { id: 'tt-11', day: 'Sat', slotLabel: '10:00 AM', subjectId: 'sub-sdf', classesCount: 1 },
  ],
  exceptions: [
    {
      id: 'ex-1',
      date: '2026-12-18',
      type: 'holiday',
      reportedBy: 'College Admin',
      label: 'University Innovation Day Holiday',
    },
    {
      id: 'ex-2',
      date: '2026-12-21',
      type: 'teacher-leave',
      reportedBy: 'Faculty Member',
      label: 'Faculty Conference Leave (SDF)',
      subjectId: 'sub-sdf',
    },
  ],
  squad: {
    groupName: 'AI-ML Squad HQ',
    token: 'afpvEctIBKmChAQ',
    permission: 'EDIT',
    expiresInHours: 24,
    createdAt: Date.now(),
    revoked: false,
    version: 1,
    members: [
      {
        id: 'sq-1',
        alias: 'Meet (You)',
        avatar: 'MA',
        safeSkipsNow: 4,
        semesterBuffer: 6,
        attendancePct: 85.71,
        vibeNote: 'SAFE · 4 immediate skips ✨',
      },
      {
        id: 'sq-2',
        alias: 'Rohan',
        avatar: 'RK',
        safeSkipsNow: 2,
        semesterBuffer: 3,
        attendancePct: 80.0,
        vibeNote: 'Down for canteen run ☕',
      },
      {
        id: 'sq-3',
        alias: 'Ananya',
        avatar: 'AS',
        safeSkipsNow: 3,
        semesterBuffer: 5,
        attendancePct: 84.0,
        vibeNote: 'Topper buffer ready 👑',
      },
    ],
    cancelledSlots: [],
  },
  alertLogs: [
    {
      id: 'al-1',
      timestamp: 'Today, 09:15 AM',
      channel: 'Email',
      severity: 'critical',
      subjectName: 'Database Management Systems (CSC205B)',
      stateCode: 'BELOW_75_RECOVERABLE',
      message: 'WARNING: Below 75% - attend 6 consecutive classes (68.18%).',
    },
    {
      id: 'al-2',
      timestamp: 'Today, 09:15 AM',
      channel: 'SMS',
      severity: 'warning',
      subjectName: 'Machine Learning Foundations (AIM204B)',
      stateCode: 'AT_EDGE',
      message: 'WARNING: Safe skips left is 0 - next miss drops below 75% (75.00%).',
    },
  ],
}
