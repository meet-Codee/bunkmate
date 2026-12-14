# BunkMate 4K Ultra OS — Safe Attendance & Squad Bunk Platform

A flagship, 24/7 live web platform for **BunkMate**, engineered from the complete **CSC203B: Software Development Fundamentals** SRS, UML/DFD Blueprint, and 23-Test OOP Engine by **Meet Amit Dharaiya (`25ETAI410081`)** at **M. S. Ramaiah University of Applied Sciences**.

## Modules

1. **Command Center (`Dashboard`)**
   - Multi-ring holographic attendance gauge with real-time `SAFE`, `AT_EDGE`, `BELOW_75_RECOVERABLE`, and `CRITICAL_UNREACHABLE` lifecycle states.
   - Subject Standing vs 75% Cut-Off visual comparison bars, one-tap Today Check-In, inline tactile `+/-` steppers, full Subject Editor, Next-Class Forecast (`If Present` vs `If Bunk`), Undo stack, and Gen Z Bunk Excuse Engine.
2. **Can I Skip? & What-If Trajectory Lab (`Simulator`)**
   - 100% exact integer arithmetic (`(4 * attended) // 3 - conducted`), 1-click Lab Manual test scenario presets, policy cut-off presets (`75%`, `80%`, `85%`), interactive What-If sliders, and live SVG Attendance Trajectory curve.
3. **Smart Timetable & Holiday Engine (`TimetableSchedule`)**
   - Mon–Sat weekly schedule matrix, role-tagged exceptions (`College Admin`, `Faculty Member`, `Class Rep`), and live **Lab 2 / TC17 & TC19 Verifier** (`5–18 Jan 2026: 6 -> 4 classes`).
4. **Squad Bunk Live Room & Friend Invite URLs (`StudyGroup` & `ShareLink`)**
   - Real `#squad=<base64url>` shareable friend invite links (detects incoming URLs on open with a Join Squad modal!), `VIEW_ONLY` / `EDIT` permission guards, TTL expiry, `Revoke` / `Reset Token`, `public_view()` NFR4 privacy JSON inspector (zero `regNo` leak), and interactive **Optimistic-Locking Concurrency Simulator (`ConcurrencyError` on stale `expected_version`)**.
5. **Interactive Software Architecture & UML Studio (`Labs 1–8`)**
   - Interactive SRS Dependency Tracer (`FR1–FR6`, `NFR1–NFR6`, 6 Stakeholders), 5-Actor × 11-Use-Case interactive highlighter, OOP Class Diagram, clickable Live Finite-State Machines, Activity Pipeline, and Level 1 DFD (`Processes 1.0–6.0` & `Data Stores D1–D5`).
6. **Lab 10 CLI Console, Auto-Alerts & 23-Test Suite (`TC01–TC23`)**
   - Interactive terminal simulator (`Fig. 1–10`), downloadable `bunkmate_meet.py`, Email/SMS alert log, CSV/JSON export & restore, and **all 23 automated unit tests (44 assertions + live 1,000-call NFR2 benchmark)** verified live in the browser.
7. **Command Palette (`Ctrl+K`), 4 Vibe Themes (including Daylight Frost), & Friend Profile Switcher**.

## Run Locally

```bash
npm install
npm run dev
```

## Build for Production

```bash
npm run build
```
