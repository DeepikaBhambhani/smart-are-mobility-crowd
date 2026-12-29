import unittest
from datetime import datetime
from pathlib import Path

from backend.peakpilot.lifts import skistar, synthetic
from backend.peakpilot.lifts.models import Reason, Snapshot, Status, area_availability, load_catalog

FIXTURES = Path(__file__).parent / "fixtures"
TS = "2026-12-28T12:00:00+01:00"


class SkistarParserTest(unittest.TestCase):
    """Fixtures are excerpts of Skistar's public Åre pages captured 2026-12-28."""

    def setUp(self):
        page = (FIXTURES / "duved_excerpt.html").read_text(encoding="utf-8")
        self.lifts = {s.lift_id: s for s in skistar.parse_lifts(page, "duved", TS)}

    def test_lifts_listed_once_and_pistes_excluded(self):
        # Gunnilliften and DR1 also appear under "Avvikelser"; the excerpt ends with a piste item.
        self.assertEqual(len(self.lifts), 12)
        self.assertEqual(sum(s.status is Status.OPEN for s in self.lifts.values()), 10)
        self.assertEqual(self.lifts["l-242"].lift_type, "t_bar")

    def test_closure_reason_and_code_fallback(self):
        carpet = self.lifts["l-438"]
        self.assertEqual((carpet.status, carpet.reason), (Status.CLOSED, Reason.TECHNICAL))
        self.assertEqual(carpet.code, "DR1")  # icon text is empty for this lift
        self.assertEqual(self.lifts["l-245"].reason, Reason.UNKNOWN)  # plain "Stängd"

    def test_split_opening_hours_and_queue(self):
        page = (FIXTURES / "areby_excerpt.html").read_text(encoding="utf-8")
        (vm8,) = skistar.parse_lifts(page, "areby", TS)
        self.assertEqual((vm8.code, vm8.name, vm8.lift_type), ("Å22", "VM8:an", "chairlift"))
        self.assertEqual(vm8.hours, (("08:00", "16:30"), ("18:00", "20:00")))
        self.assertEqual(vm8.queue, "Ingen kö")

    def test_snapshot_round_trip(self):
        snapshot = Snapshot("skistar-public", TS, list(self.lifts.values()))
        self.assertEqual(Snapshot.from_dict(snapshot.to_dict()).lifts, snapshot.lifts)


class SyntheticTest(unittest.TestCase):
    def setUp(self):
        self.catalog = load_catalog()
        self.by_code = {x.code: x for x in self.catalog}

    def test_high_zone_closed_until_its_season_start(self):
        snapshot = synthetic.simulate(self.catalog, datetime(2027, 1, 10, 12, 0), top_gust_ms=5)
        hogzon = {s.code: s for s in snapshot.lifts if s.area == "hogzon"}
        self.assertEqual(hogzon["Å29"].reason, Reason.NOT_IN_SEASON)
        self.assertIs(hogzon["H23"].status, Status.OPEN)
        # Planned closures must not count as disruption.
        self.assertEqual(area_availability(snapshot.lifts)["hogzon"]["open_share"], 1.0)

    def test_wind_closes_exposed_lifts_only(self):
        snapshot = synthetic.simulate(self.catalog, datetime(2027, 2, 20, 12, 0), top_gust_ms=16)
        closed = {s.code for s in snapshot.lifts if s.reason is Reason.WIND}
        self.assertEqual(closed, {"Å29", "H23"})

    def test_stopped_lift_needs_lower_wind_to_restart(self):
        a = synthetic.Assumptions()
        cable_car = self.by_code["Å29"]
        self.assertFalse(synthetic.wind_stops(cable_car, 14.0, a))
        self.assertTrue(synthetic.wind_stops(cable_car, 14.0, a, already_stopped=True))
        self.assertFalse(synthetic.wind_stops(cable_car, 12.0, a, already_stopped=True))

    def test_forced_closure_and_outside_hours(self):
        noon = synthetic.simulate(self.catalog, datetime(2027, 2, 20, 12, 0), 5, closed=("Å22",))
        self.assertEqual({s.code for s in noon.lifts if s.reason is Reason.OTHER}, {"Å22"})
        evening = synthetic.simulate(self.catalog, datetime(2027, 2, 20, 19, 0), 5)
        running = {s.code for s in evening.lifts if s.status is Status.OPEN}
        self.assertEqual(running, {"Å22", "Å21", "Å33"})

    def test_generate_follows_supplied_wind_series(self):
        day = datetime(2027, 2, 20)
        wind = {day.replace(hour=h): ((20.0, 26.0) if 11 <= h < 13 else (4.0, 6.0)) for h in range(24)}
        calm = synthetic.Assumptions(fault_prob_per_lift_day=0)
        result = synthetic.generate(self.catalog, day.date(), day.date(), assumptions=calm, wind=wind)
        hogzon = {r["timestamp"][11:16]: r for r in result["availability"] if r["area"] == "hogzon"}
        self.assertEqual(hogzon["10:30"]["lifts_open"], 7)
        self.assertEqual(hogzon["11:00"]["lifts_open"], 0)
        self.assertEqual(hogzon["13:00"]["lifts_open"], 7)
        wind_events = [e for e in result["events"] if e["reason"] == "wind"]
        self.assertEqual({e["timestamp"][11:16] for e in wind_events}, {"11:00"})


if __name__ == "__main__":
    unittest.main()
