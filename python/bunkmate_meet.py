"""Attendance Calculator (BunkMate) - CSC203B Complete OOP Engine."""
from datetime import date, datetime, timedelta
import json
import os
import secrets
import time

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


def _parse_date(val, label="date"):
    if isinstance(val, date) and not isinstance(val, datetime):
        return val
    if not isinstance(val, str):
        raise InvalidInput(f"{label} must be YYYY-MM-DD")
    try:
        return datetime.strptime(val.strip(), "%Y-%m-%d").date()
    except ValueError as exc:
        raise InvalidInput(f"Invalid {label}: {val}") from exc


def percentage(attended, conducted):
    """Calculate exact current attendance percentage without crashing at zero."""
    _check_int(attended, "attended")
    _check_int(conducted, "conducted")
    if attended > conducted:
        raise InvalidInput("attended cannot exceed conducted")
    if conducted == 0:
        return 100.0
    return round((attended / conducted) * 100, 2)


def safe_skips_now(attended, conducted):
    """Maximum upcoming classes a student can skip right now and stay >= 75%."""
    _check_int(attended, "attended")
    _check_int(conducted, "conducted")
    if attended > conducted:
        raise InvalidInput("attended cannot exceed conducted")
    if conducted == 0:
        return 0
    return max(0, (4 * attended) // 3 - conducted)


def safe_skips_semester(attended, conducted, remaining):
    """Exact safe skips remaining across the whole semester."""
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
    """Integer recovery class count carrying semester feasibility flag."""

    def __new__(cls, value, possible=True):
        obj = super().__new__(cls, value)
        obj.possible = bool(possible)
        return obj


def classes_to_recover(attended, conducted, remaining=None):
    """Consecutive classes required to restore 75% eligibility."""
    _check_int(attended, "attended")
    _check_int(conducted, "conducted")
    if attended > conducted:
        raise InvalidInput("attended cannot exceed conducted")
    req = max(0, (3 * conducted) - (4 * attended))
    if remaining is None:
        return RecoveryResult(req, possible=True)
    _check_int(remaining, "remaining")
    return RecoveryResult(req, possible=(req <= remaining))


class AnalysisReport:
    """Structured attendance analysis with human-readable status label."""

    def __init__(self, pct, skips_now, skips_sem, recover_res, status, warning=""):
        self.percentage = pct
        self.safe_skips_now = skips_now
        self.safe_skips_semester = skips_sem
        self.must_attend = int(recover_res)
        self.possible = recover_res.possible
        self.status = status
        self.warning = warning

    def label(self):
        base = f"safe skips left: {self.safe_skips_now} and must attend in a row: {self.must_attend}"
        return f"{base} | {self.warning}" if self.warning else base


def analyze(attended, conducted, remaining=0):
    """Compute complete attendance standing, safe buffers, and warning state."""
    pct = percentage(attended, conducted)
    raw_now = safe_skips_now(attended, conducted)
    skips_now = min(raw_now, remaining) if remaining > 0 else raw_now
    skips_sem = safe_skips_semester(attended, conducted, remaining)
    recover_res = classes_to_recover(attended, conducted, remaining)

    if conducted > 0 and pct < MIN_REQUIRED_PCT:
        if not recover_res.possible:
            status = "CRITICAL_UNREACHABLE"
            warn = (
                f"WARNING: Below 75% and mathematically impossible with "
                f"{remaining} remaining (need {int(recover_res)} in a row)"
            )
        else:
            status = "BELOW_75_RECOVERABLE"
            warn = f"WARNING: Below 75% - attend {int(recover_res)} consecutive classes"
    elif conducted > 0 and skips_now == 0:
        status, warn = "AT_EDGE", "WARNING: Safe skips left is 0 - next miss drops below 75%"
    else:
        status, warn = "SAFE", ""
    return AnalysisReport(pct, skips_now, skips_sem, recover_res, status, warn)


class TimetableSchedule:
    """Semester timetable supporting public holidays, teacher leaves, and cancellations."""

    def __init__(self, start_date, end_date, weekly_slots=None, exceptions=None):
        self.start_date = _parse_date(start_date, "start_date").isoformat()
        self.end_date = _parse_date(end_date, "end_date").isoformat()
        if self.start_date > self.end_date:
            raise InvalidInput("start_date cannot be after end_date")
        self.weekly_slots = {}
        for day, count in (weekly_slots or {}).items():
            if day not in WEEKDAYS:
                raise InvalidInput(f"Invalid weekday: {day}")
            self.weekly_slots[day] = _check_int(count, f"classes on {day}")
        self.exceptions = dict(exceptions or {})

    def add_exception(self, date_str, reason="Holiday"):
        iso = _parse_date(date_str, "exception date").isoformat()
        self.exceptions[iso] = reason.strip() or "Cancelled"

    def planned_classes(self, from_date=None, to_date=None):
        cur = _parse_date(from_date or self.start_date, "from_date")
        end = _parse_date(to_date or self.end_date, "to_date")
        total = 0
        while cur <= end:
            name = cur.strftime("%a")
            if name in self.weekly_slots and cur.isoformat() not in self.exceptions:
                total += self.weekly_slots[name]
            cur += timedelta(days=1)
        return total


class ShareLink:
    """Privacy-preserving invite token with View/Edit access, expiry, and revocation."""

    def __init__(self, permission="VIEW_ONLY", ttl_seconds=None, token=None):
        if permission not in ("VIEW_ONLY", "EDIT"):
            raise InvalidInput("permission must be VIEW_ONLY or EDIT")
        self.token = token or secrets.token_urlsafe(12)
        self.permission = permission
        self.expires_at = (time.time() + ttl_seconds) if ttl_seconds is not None else None
        self.revoked = False

    def is_valid(self):
        return (not self.revoked) and (self.expires_at is None or time.time() <= self.expires_at)

    def revoke(self):
        self.revoked = True

    def reset(self):
        self.token = secrets.token_urlsafe(12)
        self.revoked = False
        return self.token


class StudyGroup:
    """Shared peer group with optimistic locking and privacy-safe Group Bunk slots."""

    def __init__(self, group_name, creator_alias, permission="VIEW_ONLY", ttl_seconds=None):
        self.group_name = group_name.strip() or "Study Group"
        self.link = ShareLink(permission=permission, ttl_seconds=ttl_seconds)
        self.version = 1
        self.members = {}
        self.cancelled_slots = []
        self.join(self.link.token, creator_alias, 0, 0)

    def _require_token(self, token, need_edit=False):
        if token != self.link.token or not self.link.is_valid():
            raise InvalidInput("Invite link is invalid, expired, or revoked")
        if need_edit and self.link.permission != "EDIT":
            raise InvalidInput("Invite link has VIEW_ONLY permission")

    def join(self, token, alias, safe_skips, semester_buffer=0):
        self._require_token(token, need_edit=False)
        clean = alias.strip()
        if not clean:
            raise InvalidInput("Alias cannot be empty")
        self.members[clean] = {
            "safe_skips": _check_int(safe_skips, "safe_skips"),
            "semester_buffer": _check_int(semester_buffer, "semester_buffer"),
        }

    def report_cancelled_slot(self, token, date_str, slot_label, expected_version):
        self._require_token(token, need_edit=True)
        if expected_version != self.version:
            raise ConcurrencyError(
                f"Version mismatch: expected {expected_version}, current is {self.version}"
            )
        iso = _parse_date(date_str, "date").isoformat()
        self.cancelled_slots.append({"date": iso, "slot": slot_label.strip()})
        self.version += 1
        return self.version

    def public_view(self, token):
        self._require_token(token, need_edit=False)
        return {
            "group": self.group_name,
            "version": self.version,
            "margins": {k: dict(v) for k, v in self.members.items()},
            "cancelled_slots": list(self.cancelled_slots),
        }

    def common_safe_slots(self, token, candidate_slots):
        self._require_token(token, need_edit=False)
        if not self.members or any(m["safe_skips"] < 1 for m in self.members.values()):
            return []
        return list(candidate_slots)


class BunkMateSystem:
    """Controller coordinating schedules, attendance tracking, alerts, and persistence."""

    def __init__(self):
        self.records = {}
        self.alerts = []
        self.groups = {}

    def add_subject(self, subject, attended, conducted, schedule):
        key = subject.strip()
        if not key:
            raise InvalidInput("Subject name cannot be empty")
        _check_int(attended, "attended")
        _check_int(conducted, "conducted")
        if attended > conducted:
            raise InvalidInput("attended cannot exceed conducted")
        self.records[key] = {"attended": attended, "conducted": conducted, "schedule": schedule}
        return self.evaluate(key)

    def mark_session(self, subject, present, from_date=None):
        if subject not in self.records:
            raise InvalidInput(f"Unknown subject: {subject}")
        rec = self.records[subject]
        rec["conducted"] += 1
        if present:
            rec["attended"] += 1
        return self.evaluate(subject, from_date=from_date)

    def add_holiday(self, subject, date_str, reason="Holiday", from_date=None):
        if subject not in self.records:
            raise InvalidInput(f"Unknown subject: {subject}")
        self.records[subject]["schedule"].add_exception(date_str, reason)
        return self.evaluate(subject, from_date=from_date)

    def evaluate(self, subject, from_date=None):
        rec = self.records[subject]
        rem = rec["schedule"].planned_classes(from_date=from_date)
        rep = analyze(rec["attended"], rec["conducted"], rem)
        if rep.status in ("AT_EDGE", "BELOW_75_RECOVERABLE", "CRITICAL_UNREACHABLE"):
            ts = datetime.now().strftime("%d-%m-%Y %H:%M")
            for ch in ("Email", "SMS"):
                self.alerts.append(f"{ts} | {ch} | {subject} | {rep.warning}")
        return rep

    def create_group(self, group_name, creator_alias, subject, permission="VIEW_ONLY"):
        rep = self.evaluate(subject)
        grp = StudyGroup(group_name, creator_alias, permission=permission)
        grp.members[creator_alias] = {
            "safe_skips": rep.safe_skips_now,
            "semester_buffer": rep.safe_skips_semester,
        }
        self.groups[grp.link.token] = grp
        return grp

    def save(self, path=DATA_FILE):
        data = {
            "records": {
                k: {
                    "attended": v["attended"],
                    "conducted": v["conducted"],
                    "start": v["schedule"].start_date,
                    "end": v["schedule"].end_date,
                    "slots": v["schedule"].weekly_slots,
                    "exceptions": v["schedule"].exceptions,
                }
                for k, v in self.records.items()
            },
            "alerts": self.alerts,
        }
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2)

    def load(self, path=DATA_FILE):
        if not os.path.exists(path):
            raise InvalidInput("Saved data file not found")
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        self.records = {}
        for k, v in data["records"].items():
            sched = TimetableSchedule(v["start"], v["end"], v["slots"], v["exceptions"])
            self.records[k] = {
                "attended": v["attended"],
                "conducted": v["conducted"],
                "schedule": sched,
            }
        self.alerts = data.get("alerts", [])


def _read_int(prompt):
    raw = input(prompt).strip()
    try:
        val = int(raw)
    except ValueError as exc:
        raise InvalidInput(f"Expected a whole integer, got '{raw}'") from exc
    return _check_int(val, "value")


def main():
    """Interactive console entry point for BunkMate Tracker."""
    while True:
        print("\n===== BUNKMATE TRACKER =====")
        print("1. Check Current Attendance  2. Find Safe Skips  3. Find Recovery Classes")
        print("4. Timetable & Holiday Check 5. Subject Log & Alerts 6. Exit")
        option = input("Enter your option (1-6): ").strip()
        try:
            if option == "1":
                att = _read_int("Enter classes attended: ")
                cond = _read_int("Enter classes conducted: ")
                print("Current Attendance:", percentage(att, cond), "%")
            elif option == "2":
                att = _read_int("Enter classes attended: ")
                cond = _read_int("Enter classes conducted: ")
                rem = _read_int("Enter classes remaining: ")
                rep = analyze(att, cond, rem)
                print("Safe skips available now:", rep.safe_skips_now)
                print("Safe skips for semester:", rep.safe_skips_semester)
            elif option == "3":
                att = _read_int("Enter classes attended: ")
                cond = _read_int("Enter classes conducted: ")
                rem = _read_int("Enter classes remaining: ")
                rep = analyze(att, cond, rem)
                print("Classes to attend in a row:", rep.must_attend)
                print("Possible before semester ends:", rep.possible)
                if rep.warning:
                    print(rep.warning)
            elif option == "4":
                s_dt = input("Start date (YYYY-MM-DD): ").strip()
                e_dt = input("End date (YYYY-MM-DD): ").strip()
                mon_n = _read_int("Monday classes: ")
                wed_n = _read_int("Wednesday classes: ")
                hol = input("Holiday date (YYYY-MM-DD, Enter to skip): ").strip()
                sched = TimetableSchedule(s_dt, e_dt, {"Mon": mon_n, "Wed": wed_n})
                if hol:
                    sched.add_exception(hol, "Holiday")
                print("Planned classes:", sched.planned_classes())
            elif option == "5":
                subj = input("Subject name: ").strip()
                att, cond = _read_int("Attended: "), _read_int("Conducted: ")
                rem = _read_int("Remaining classes: ")
                rep = analyze(att, cond, rem)
                print(f"{subj} -> {rep.percentage}% | {rep.label()}")
                if rep.warning:
                    print("Alert dispatched via Email and SMS.")
            elif option == "6":
                print("Exiting BunkMate. Stay above 75%!")
                break
            else:
                print("Invalid option! Please enter 1 to 6.")
        except (InvalidInput, ConcurrencyError) as err:
            print("Error:", err)


if __name__ == "__main__":
    main()
