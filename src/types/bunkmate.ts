export type VibeTheme = 'cyber' | 'acid' | 'sunset' | 'frost'

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'

export type StandingState =
  | 'SAFE'
  | 'AT_EDGE'
  | 'BELOW_75_RECOVERABLE'
  | 'CRITICAL_UNREACHABLE'

export type ShareLinkState = 'ACTIVE' | 'EXPIRED' | 'REVOKED'

export interface Subject {
  id: string
  code: string
  name: string
  faculty: string
  attended: number
  conducted: number
  manualRemaining: number
  targetPct: number
  color: string
  useTimetableRemaining: boolean
}

export interface TimetableSlot {
  id: string
  day: Weekday
  slotLabel: string // e.g., "09:00 AM"
  subjectId: string
  classesCount: number
}

export interface CalendarException {
  id: string
  date: string // YYYY-MM-DD
  type: 'holiday' | 'teacher-leave' | 'cancelled'
  reportedBy: 'College Admin' | 'Faculty Member' | 'Class Rep'
  label: string
  subjectId?: string // undefined = affects all subjects on that date
}

export interface SquadMember {
  id: string
  alias: string
  avatar: string
  safeSkipsNow: number
  semesterBuffer: number
  attendancePct: number
  vibeNote: string
}

export interface CancelledGroupSlot {
  id: string
  date: string
  slotLabel: string
  reportedBy: string
  versionAtEdit: number
}

export interface SquadConfig {
  groupName: string
  token: string
  permission: 'VIEW_ONLY' | 'EDIT'
  expiresInHours: number
  createdAt: number
  revoked: boolean
  version: number // optimistic locking (NFR5)
  members: SquadMember[]
  cancelledSlots: CancelledGroupSlot[]
}

export interface SharedSquadPayload {
  g: string // groupName
  t: string // token
  p: 'VIEW_ONLY' | 'EDIT'
  v: number // version
  exp: number | null // expiry epoch ms
  rev: boolean
  m: { a: string; s: number; b: number }[] // alias, safeSkipsNow, semesterBuffer (NO regNo!)
  c?: { d: string; sl: string }[] // cancelled slots
}

export interface AlertLog {
  id: string
  timestamp: string
  channel: 'In-App' | 'Email' | 'SMS'
  severity: 'critical' | 'warning' | 'info'
  subjectName: string
  stateCode: StandingState
  message: string
}

export interface StudentProfile {
  name: string
  regNo: string
  university: string
  semester: string
  semesterStart: string // YYYY-MM-DD
  semesterEnd: string // YYYY-MM-DD
  streakDays: number
  defaultTargetPct: number
  email: string
  phone: string
}

export interface AppState {
  profile: StudentProfile
  vibe: VibeTheme
  subjects: Subject[]
  timetable: TimetableSlot[]
  exceptions: CalendarException[]
  squad: SquadConfig
  alertLogs: AlertLog[]
}
