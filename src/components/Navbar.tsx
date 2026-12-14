import {
  Activity,
  Bell,
  CalendarDays,
  Check,
  Command,
  Flame,
  GitBranch,
  LayoutDashboard,
  Palette,
  Share2,
  Sliders,
  Terminal,
  Undo2,
  UserCog,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import type { StudentProfile, VibeTheme } from '../types/bunkmate'

export type NavTab =
  | 'dashboard'
  | 'simulator'
  | 'timetable'
  | 'squad'
  | 'architecture'
  | 'alerts'

interface NavbarProps {
  activeTab: NavTab
  setActiveTab: (tab: NavTab) => void
  vibe: VibeTheme
  setVibe: (v: VibeTheme) => void
  alertCount: number
  profile: StudentProfile
  canUndo: boolean
  onUndo: () => void
  onOpenPalette: () => void
  onOpenProfileModal: () => void
}

const TABS: { id: NavTab; label: string; shortKey: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Command', shortKey: '1', icon: LayoutDashboard },
  { id: 'simulator', label: 'What-If Lab', shortKey: '2', icon: Sliders },
  { id: 'timetable', label: 'Timetable', shortKey: '3', icon: CalendarDays },
  { id: 'squad', label: 'Squad Bunk', shortKey: '4', icon: Users },
  { id: 'architecture', label: 'UML & SRS', shortKey: '5', icon: GitBranch },
  { id: 'alerts', label: 'CLI & 23 Tests', shortKey: '6', icon: Terminal },
]

const VIBES: { id: VibeTheme; name: string; swatch: string }[] = [
  { id: 'cyber', name: 'Cyber Violet', swatch: 'from-violet-500 to-cyan-400' },
  { id: 'acid', name: 'Acid Mint', swatch: 'from-lime-400 to-cyan-300' },
  { id: 'sunset', name: 'Sunset Flare', swatch: 'from-rose-500 to-amber-400' },
  { id: 'frost', name: 'Daylight Frost', swatch: 'from-indigo-500 to-sky-400' },
]

export function Navbar({
  activeTab,
  setActiveTab,
  vibe,
  setVibe,
  alertCount,
  profile,
  canUndo,
  onUndo,
  onOpenPalette,
  onOpenProfileModal,
}: NavbarProps) {
  const [sharedCopied, setSharedCopied] = useState(false)

  const nextVibe = () => {
    const idx = VIBES.findIndex((v) => v.id === vibe)
    setVibe(VIBES[(idx + 1) % VIBES.length].id)
  }

  const currentVibeObj = VIBES.find((v) => v.id === vibe) || VIBES[0]

  const handleShareSite = () => {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`
    navigator.clipboard?.writeText(cleanUrl)
    setSharedCopied(true)
    setTimeout(() => setSharedCopied(false), 2000)
  }

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3 pb-2">
      <div className="mx-auto max-w-[1400px] glass-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <button
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-3 group cursor-pointer text-left"
        >
          <div className="relative h-10 w-10 rounded-xl bg-gradient-to-br from-[var(--accent-1)] to-[var(--accent-2)] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
            <Activity className="h-5 w-5 text-slate-950 stroke-[2.7]" />
            <span className="pulse-dot absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#05060b]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-white">
                BunkMate
              </span>
              <span className="text-[10px] font-mono-num font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-white/8 text-cyan-300 border border-white/10">
                4K ULTRA
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-none mt-0.5">
              Zero-Debarment Attendance &amp; Squad OS
            </p>
          </div>
        </button>

        {/* Center Navigation Pills */}
        <nav className="flex items-center gap-1 bg-black/35 p-1 rounded-xl border border-white/8 overflow-x-auto max-w-full">
          {TABS.map((t) => {
            const Icon = t.icon
            const isActive = activeTab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-[var(--accent-1)]/25 to-[var(--accent-2)]/20 text-white shadow-inner border border-white/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/6 border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                {t.id === 'alerts' && alertCount > 0 && (
                  <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {alertCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Right Controls: Command Palette, Undo, Share, Vibe, Profile */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenPalette}
            title="Quick Command Palette (Ctrl+K)"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 cursor-pointer transition"
          >
            <Command className="h-3.5 w-3.5 text-[var(--accent-2)]" />
            <span className="font-mono-num text-[10px] text-slate-400">Ctrl+K</span>
          </button>

          {canUndo && (
            <button
              onClick={onUndo}
              title="Undo Last Attendance Action"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-300 cursor-pointer transition"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Undo</span>
            </button>
          )}

          <button
            onClick={handleShareSite}
            title="Copy Shareable Website Link for Friends"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold text-emerald-300 cursor-pointer transition"
          >
            {sharedCopied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{sharedCopied ? 'Copied!' : 'Share'}</span>
          </button>

          <button
            onClick={nextVibe}
            title="Cycle 4K Vibe Theme (Dark & Daylight)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer"
          >
            <span className={`h-3 w-3 rounded-full bg-gradient-to-tr ${currentVibeObj.swatch}`} />
            <Palette className="h-3.5 w-3.5 text-slate-400" />
            <span className="hidden xl:inline">{currentVibeObj.name}</span>
          </button>

          <div className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold font-mono-num">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span>{profile.streakDays}d</span>
          </div>

          <button
            onClick={onOpenProfileModal}
            title="Edit Profile or Switch to Friend Mode"
            className="flex items-center gap-2 pl-2 border-l border-white/10 hover:opacity-90 cursor-pointer text-left group"
          >
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[var(--accent-1)] to-[var(--accent-2)] flex items-center justify-center text-xs font-extrabold text-slate-950">
              {profile.name
                .split(' ')
                .slice(0, 2)
                .map((s) => s[0] || '')
                .join('')
                .toUpperCase() || 'BM'}
            </div>
            <div className="hidden lg:block leading-tight">
              <div className="text-xs font-semibold text-white flex items-center gap-1">
                {profile.name.split(' ').slice(0, 2).join(' ')}
                <UserCog className="h-3 w-3 text-slate-400 group-hover:text-cyan-300 transition" />
              </div>
              <div className="text-[10px] font-mono-num text-slate-400">{profile.regNo}</div>
            </div>
          </button>
        </div>
      </div>

      {/* Active alert strip for mobile visibility */}
      {alertCount > 0 && activeTab !== 'alerts' && (
        <div className="mx-auto max-w-[1400px] mt-2">
          <div className="glass-card rounded-xl px-3.5 py-1.5 flex items-center justify-between gap-2 border border-rose-500/25 bg-rose-500/10 text-xs">
            <div className="flex items-center gap-2 text-rose-200 truncate">
              <Bell className="h-3.5 w-3.5 text-rose-400 shrink-0" />
              <span className="truncate">
                <strong>{alertCount} Subject Alert{alertCount > 1 ? 's' : ''}:</strong> Zero-buffer or &lt;75% standing detected (FR5 Auto-Monitor active)
              </span>
            </div>
            <button
              onClick={() => setActiveTab('alerts')}
              className="text-[11px] font-bold text-rose-300 hover:underline whitespace-nowrap cursor-pointer"
            >
              Inspect →
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
