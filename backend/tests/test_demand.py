import unittest
from datetime import date

from backend.peakpilot import scenario as scenario_model

WEEKDAY = date(2027, 3, 16)  # Tuesday in a regular week, high zone open


def venues(scenario: dict) -> dict:
    return {v["venue_id"]: v for v in scenario["venues"]}


class ScenarioTest(unittest.TestCase):
    def test_no_disruption_means_no_change(self):
        scenario = scenario_model.build_scenario(WEEKDAY, gust_ms=5)
        self.assertEqual({v["action"] for v in scenario["venues"]}, {"steady"})
        self.assertEqual(scenario["totals"]["value_sek"], 0)

    def test_closed_lift_moves_guests_from_slope_to_village(self):
        v = venues(scenario_model.build_scenario(WEEKDAY, 5, closed=("Å22",)))  # one of three chairlifts
        mid = v["midmountain"]
        self.assertEqual((mid["normal_covers"], mid["predicted_covers"], mid["action"]), (200, 133, "reduce"))
        self.assertGreater(v["village"]["predicted_covers"], v["village"]["normal_covers"])
        self.assertEqual(v["bjornen"]["action"], "steady")

    def test_village_demand_is_capped_at_capacity(self):
        village = venues(scenario_model.build_scenario(WEEKDAY, gust_ms=30))["village"]
        self.assertEqual((village["predicted_covers"], village["unserved_covers"]), (210, 16))
        self.assertEqual(village["action"], "increase")

    def test_events_and_weather_change_lunch_like_visitors(self):
        busy = venues(scenario_model.build_scenario(WEEKDAY, 5, event=20))["bjornen"]
        self.assertEqual(
            (busy["normal_covers"], busy["predicted_covers"], busy["action"]), (140, 168, "increase")
        )
        mild = venues(scenario_model.build_scenario(WEEKDAY, 5, weather="mild"))["bjornen"]
        self.assertEqual((mild["predicted_covers"], mild["action"]), (126, "reduce"))

    def test_every_guest_is_counted_in_a_storm(self):
        for day in (WEEKDAY, date(2026, 12, 30)):
            scenario = scenario_model.build_scenario(day, gust_ms=30)
            totals = scenario["totals"]
            expected = sum(v["expected_covers"] for v in scenario["venues"])
            self.assertEqual(totals["predicted_covers"] + totals["elsewhere_covers"], expected)
            self.assertGreater(totals["elsewhere_covers"], totals["unserved_covers"])

    def test_out_of_season_lifts_are_not_a_disruption(self):
        scenario = scenario_model.build_scenario(date(2027, 1, 12), gust_ms=5)  # before the high zone opens
        summit = venues(scenario)["summit"]
        self.assertEqual((summit["lifts_expected"], summit["action"]), (1, "steady"))
        self.assertEqual(venues(scenario)["village"]["action"], "steady")

    def test_holiday_week_raises_the_baseline(self):
        for day, covers in ((date(2027, 2, 16), 169), (date(2027, 2, 23), 189)):  # winter break weeks 7 and 8
            scenario = scenario_model.build_scenario(day, gust_ms=5)
            self.assertEqual(venues(scenario)["bjornen"]["normal_covers"], covers)

    def test_query_overrides_assumptions_and_rejects_bad_input(self):
        query = {"date": "2027-03-16", "gust": "30", "village_uplift": "0"}
        village = venues(scenario_model.scenario_from_query(query))["village"]
        self.assertEqual(village["predicted_covers"], village["normal_covers"])
        for bad in ({"gust": "99"}, {"date": "2027-07-01"}, {"food_cost_share": "2"}, {"gust": "x"}):
            with self.assertRaises(ValueError):
                scenario_model.scenario_from_query({**query, **bad})


if __name__ == "__main__":
    unittest.main()
