import unittest
from datetime import date

from peakpilot import mobility, scenario

WEEKDAY = date(2027, 3, 16)  # Tuesday in a regular week, high zone open


def zone(zone_id: str) -> dict:
    return next(z for z in mobility.load_data()["zones"] if z["id"] == zone_id)


def zones(scenario: dict) -> dict:
    return {z["zone"]: z for z in scenario["mobility"]["zones"]}


class PortedPlannerTest(unittest.TestCase):
    """Expected values are those asserted by the original prototype's own tests."""

    def test_baseline_matches_original(self):
        r = mobility.plan_zone(zone("station"), "weekend", "normal", event=20, extra=1)
        self.assertEqual(len(r["hours"]), 10)
        self.assertEqual((r["peak"]["visitors"], r["peak"]["demand"], r["peak"]["seats"]), (480, 216, 225))
        self.assertEqual((r["crowd_hours"], r["max_gap"]), (2, 0))

    def test_seat_gap_and_extra_departures_match_original(self):
        r = mobility.plan_zone(zone("station"), "weekend", "normal", event=100, extra=0)
        self.assertEqual(r["extra_needed"], 4)

    def test_route_ranking_matches_original(self):
        self.assertEqual(mobility.plan([], "weekend", priority="time")["routes"][0]["id"], "taxi")
        self.assertEqual(mobility.plan([], "weekend", priority="carbon")["routes"][0]["id"], "walk")


class LiftLinkTest(unittest.TestCase):
    def test_no_disruption_leaves_flows_unchanged(self):
        for z in zones(scenario.build_scenario(WEEKDAY, gust_ms=5)).values():
            self.assertEqual(z["peak"]["visitors"], z["normal_peak_visitors"])

    def test_lift_closures_move_visitors_from_slopes_to_village(self):
        z = zones(scenario.build_scenario(WEEKDAY, gust_ms=30))
        self.assertEqual((z["slopes"]["normal_peak_visitors"], z["slopes"]["peak"]["visitors"]), (576, 188))
        self.assertEqual((z["village"]["normal_peak_visitors"], z["village"]["peak"]["visitors"]), (488, 734))
        self.assertEqual((z["village"]["max_gap"], z["village"]["extra_needed"]), (91, 3))
        self.assertEqual(z["station"]["peak"]["visitors"], z["station"]["normal_peak_visitors"])

    def test_calendar_sets_day_type_and_extra_departures_add_seats(self):
        sportlov = scenario.build_scenario(date(2027, 2, 16), 0, weather="snow", event=20, extra=2)
        self.assertEqual(sportlov["mobility"]["day"], "holiday")
        self.assertEqual(zones(sportlov)["station"]["seats"], 270)

    def test_lift_factors_match_the_zone_flows(self):
        from peakpilot.lifts import synthetic
        from datetime import datetime
        lifts = synthetic.simulate(list(scenario._catalog()), datetime.combine(WEEKDAY, scenario.LUNCH), 30, ()).lifts
        effect = mobility.lift_factors(lifts)
        self.assertEqual(effect["factors"]["station"], 1.0)
        self.assertLess(effect["factors"]["slopes"], 1)
        self.assertGreater(effect["factors"]["village"], 1)
        self.assertEqual(effect["factors"]["slopes"], effect["share"])


if __name__ == "__main__":
    unittest.main()
