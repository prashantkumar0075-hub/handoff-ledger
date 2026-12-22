import copy, json, unittest
from pathlib import Path
from ledger import compile_ledger,stamp
class LedgerTests(unittest.TestCase):
    def setUp(self):
        self.data=json.loads(Path(__file__).with_name("fixture.json").read_text())
        self.now=stamp("2026-12-21T08:20:00+05:30")
    def run_rows(self): return compile_ledger(self.data,self.now)["queue"]
    def test_reproducible_order(self): self.assertEqual([r["id"] for r in self.run_rows()],["HO-104","HO-102","HO-101","HO-103"])
    def test_completed_skipped(self): self.assertNotIn("HO-105",[r["id"] for r in self.run_rows()])
    def test_missing_evidence(self): self.assertIn(("HOLD","Bharat Mehta"),[(r["decision"],r["assignee"]) for r in self.run_rows()])
    def test_unstaffed(self): self.assertEqual(self.run_rows()[1]["reason"],"no team coverage before deadline")
    def test_review_not_authorize(self): self.assertEqual(self.run_rows()[-1]["decision"],"REVIEW")
    def test_duplicate_rejected(self):
        self.data["tasks"].append(copy.copy(self.data["tasks"][0]))
        with self.assertRaises(ValueError): self.run_rows()
    def test_same_offset_normalization(self): self.assertEqual(self.now,stamp("2026-12-21T02:50:00+00:00"))
    def test_naive_time_rejected(self):
        with self.assertRaises(ValueError): stamp("2026-12-21T08:20:00")
    def test_shift_start_at_cutoff_not_coverage(self):
        self.data["roster"][2]["starts"]="2026-12-21T09:00:00+05:30"
        self.assertIsNone(self.run_rows()[1]["assignee"])
    def test_deadline_instant(self):
        self.data["tasks"][3]["due"]="2026-12-21T08:20:00+05:30"
        self.assertTrue(any(r["id"]=="HO-104" and r["reason"]=="deadline reached" for r in self.run_rows()))
if __name__ == "__main__": unittest.main()
