"""Automated 23-Test Suite (44 Assertions) for BunkMate - CSC203B."""
import os
import tempfile
import time
import unittest

from bunkmate_meet import (
    BunkMateSystem,
    ConcurrencyError,
    InvalidInput,
    StudyGroup,
    TimetableSchedule,
    analyze,
    classes_to_recover,
    percentage,
    safe_skips_now,
    safe_skips_semester,
)


class TestBunkMate(unittest.TestCase):
    def test_tc01_percentage_normal(self):
        self.assertEqual(percentage(18, 20), 90.0)

    def test_tc02_zero_conducted_safe(self):
        self.assertEqual(percentage(0, 0), 100.0)
        self.assertEqual(safe_skips_now(0, 0), 0)
        self.assertEqual(analyze(0, 0, 10).status, "SAFE")

    def test_tc03_safe_skips_at_75_boundary(self):
        self.assertEqual(safe_skips_now(15, 20), 0)

    def test_tc04_safe_skips_above_75(self):
        self.assertEqual(safe_skips_now(18, 20), 4)
        self.assertEqual(safe_skips_now(9, 10), 2)

    def test_tc05_safe_skips_below_75(self):
        self.assertEqual(safe_skips_now(10, 20), 0)

    def test_tc06_safe_skips_semester_normal(self):
        self.assertEqual(safe_skips_semester(18, 20, 20), 8)

    def test_tc07_safe_skips_semester_capped_by_remaining(self):
        self.assertEqual(safe_skips_semester(20, 20, 2), 2)

    def test_tc08_safe_skips_semester_unreachable(self):
        self.assertEqual(safe_skips_semester(5, 20, 3), 0)

    def test_tc09_classes_to_recover_needed(self):
        self.assertEqual(int(classes_to_recover(10, 20)), 20)

    def test_tc10_classes_to_recover_already_eligible(self):
        self.assertEqual(int(classes_to_recover(18, 20)), 0)

    def test_tc11_recovery_impossible_with_remaining(self):
        res = classes_to_recover(10, 20, remaining=5)
        self.assertEqual(int(res), 20)
        self.assertFalse(res.possible)

    def test_tc12_recovery_possible_with_remaining(self):
        res = classes_to_recover(10, 20, remaining=20)
        self.assertEqual(int(res), 20)
        self.assertTrue(res.possible)

    def test_tc13_bruteforce_496_pairs_exact_match(self):
        pairs = 0
        for cond in range(0, 31):
            for att in range(0, cond + 1):
                pairs += 1
                brute = 0
                if cond > 0:
                    while att * 100 >= 75 * (cond + brute + 1):
                        brute += 1
                self.assertEqual(safe_skips_now(att, cond), brute)
        self.assertEqual(pairs, 496)

    def test_tc14_invalid_inputs_rejected(self):
        for bad in [(-1, 10), (12, 10), (10.5, 20), (True, 10), ("10", 20)]:
            with self.assertRaises(InvalidInput):
                percentage(*bad)

    def test_tc15_readable_label_safe(self):
        self.assertEqual(
            analyze(18, 20, 20).label(),
            "safe skips left: 4 and must attend in a row: 0",
        )

    def test_tc16_readable_label_warning(self):
        lbl = analyze(5, 20, 3).label()
        self.assertIn("WARNING", lbl)
        self.assertIn("impossible", lbl)

    def test_tc17_timetable_planned_classes(self):
        sched = TimetableSchedule("2026-01-05", "2026-01-18", {"Mon": 2, "Wed": 1})
        self.assertEqual(sched.planned_classes(), 6)

    def test_tc18_track_attendance_and_persistence(self):
        sys_bm = BunkMateSystem()
        sched = TimetableSchedule("2026-01-05", "2026-01-18", {"Mon": 2, "Wed": 1})
        sys_bm.add_subject("CSC203B", 18, 20, sched)
        rep = sys_bm.mark_session("CSC203B", present=False, from_date="2026-01-05")
        self.assertEqual(rep.percentage, 85.71)
        with tempfile.NamedTemporaryFile(delete=False, suffix=".json") as tmp:
            tmp_path = tmp.name
        try:
            sys_bm.save(tmp_path)
            reloaded = BunkMateSystem()
            reloaded.load(tmp_path)
            self.assertEqual(reloaded.records["CSC203B"]["conducted"], 21)
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_tc19_holiday_recalculation(self):
        sched = TimetableSchedule("2026-01-05", "2026-01-18", {"Mon": 2, "Wed": 1})
        self.assertEqual(sched.planned_classes(), 6)
        sched.add_exception("2026-01-05", "College Holiday")
        self.assertEqual(sched.planned_classes(), 4)

    def test_tc20_automatic_email_sms_warnings(self):
        sys_bm = BunkMateSystem()
        sched = TimetableSchedule("2026-01-05", "2026-01-18", {"Mon": 2, "Wed": 1})
        rep1 = sys_bm.add_subject("AIM204B", 15, 20, sched)
        self.assertEqual(rep1.status, "AT_EDGE")
        rep2 = sys_bm.mark_session("AIM204B", present=False, from_date="2026-01-05")
        self.assertEqual(rep2.status, "BELOW_75_RECOVERABLE")
        self.assertEqual(len(sys_bm.alerts), 4)

    def test_tc21_share_link_permissions_privacy_and_group_bunk(self):
        grp = StudyGroup("AI-ML Squad", "Meet", permission="VIEW_ONLY")
        tok = grp.link.token
        grp.join(tok, "Rohan", safe_skips=2, semester_buffer=4)
        grp.join(tok, "Meet", safe_skips=4, semester_buffer=6)
        with self.assertRaises(InvalidInput):
            grp.report_cancelled_slot(tok, "2026-01-12", "Mon 09:00", expected_version=1)
        pub = grp.public_view(tok)
        self.assertNotIn("25ETAI", str(pub))
        slots = grp.common_safe_slots(tok, ["Mon 09:00", "Wed 10:00"])
        self.assertEqual(len(slots), 2)
        grp.link.revoke()
        with self.assertRaises(InvalidInput):
            grp.public_view(tok)

    def test_tc22_optimistic_locking_concurrency(self):
        grp = StudyGroup("Edit Squad", "Meet", permission="EDIT")
        tok = grp.link.token
        v2 = grp.report_cancelled_slot(tok, "2026-01-12", "Mon 09:00", expected_version=1)
        self.assertEqual(v2, 2)
        with self.assertRaises(ConcurrencyError):
            grp.report_cancelled_slot(tok, "2026-01-14", "Wed 10:00", expected_version=1)

    def test_tc23_response_time_under_100ms(self):
        t0 = time.perf_counter()
        for _ in range(1000):
            analyze(18, 25, 15)
        elapsed_ms = (time.perf_counter() - t0) * 1000
        self.assertLess(elapsed_ms, 100.0)


if __name__ == "__main__":
    unittest.main()
