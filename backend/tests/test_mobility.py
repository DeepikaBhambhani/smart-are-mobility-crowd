import unittest
from datetime import date

from backend.peakpilot import mobility
from backend.peakpilot import scenario as scenario_model

WEEKDAY = date(2027, 3, 16)  # Tuesday in a regular week, high zone open


def zone(zone_id: str) -> dict:
    return next(z for z in mobility.load_data()["zones"] if z["id"] == zone_id)


def zones(scenario: dict) -> dict:
    return {z["zone"]: z for z in scenario["mobility"]["zones"]}


NORMAL_WEEKEND = {"station": 100, "village": 100, "slopes": 100}


class BusyIndexTest(unittest.TestCase):
    def test_event_adds_visitors(self):
        r = mobility.plan_zone(zone("station"), 100, "normal", event=20)
        self.assertEqual((len(r["hours"]), r["peak"]["visitors"]), (10, 480))

    def test_100_is_the_busiest_hour_of_a_normal_weekend_day(self):
        for z in mobility.plan([], NORMAL_WEEKEND)["zones"]:
            self.assertEqual(max(h["index"] for h in z["hours"]), 100)
            self.assertTrue(all(h["index"] == h["normal_index"] for h in z["hours"]))

    def test_each_area_follows_its_own_level(self):
        zones = mobility.plan([], {"station": 150, "village": 130, "slopes": 110})["zones"]
        self.assertEqual([max(h["index"] for h in z["hours"]) for z in zones], [150, 130, 110])


class LiftLinkTest(unittest.TestCase):
    def test_no_disruption_leaves_flows_unchanged(self):
        for z in zones(scenario_model.build_scenario(WEEKDAY, gust_ms=5)).values():
            self.assertEqual(z["peak"]["visitors"], z["normal_peak_visitors"])

    def test_lift_closures_move_visitors_from_slopes_to_village(self):
        z = zones(scenario_model.build_scenario(WEEKDAY, gust_ms=30))
        self.assertEqual((z["slopes"]["normal_peak_visitors"], z["slopes"]["peak"]["visitors"]), (576, 188))
        self.assertEqual((z["village"]["normal_peak_visitors"], z["village"]["peak"]["visitors"]), (488, 734))
        self.assertEqual(z["station"]["peak"]["visitors"], z["station"]["normal_peak_visitors"])

    def test_calendar_sets_the_level_and_query_is_validated(self):
        sportlov = scenario_model.scenario_from_query(
            {"date": "2027-02-23", "weather": "snow", "event": "20"}
        )
        self.assertEqual(sportlov["day"]["reason"]["en"], "winter break in southern Sweden and Trøndelag")
        self.assertEqual(max(h["index"] for h in zones(sportlov)["station"]["hours"]), 180)
        for bad in ({"weather": "hot"}, {"event": "101"}, {"event": "1.5"}):
            with self.assertRaises(ValueError):
                scenario_model.scenario_from_query({"date": "2027-03-16", **bad})


if __name__ == "__main__":
    unittest.main()
