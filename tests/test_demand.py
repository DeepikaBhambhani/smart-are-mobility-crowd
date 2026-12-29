import unittest
from datetime import date

from peakpilot import demand, scenario

WEEKDAY = date(2027, 3, 16)  # Tuesday in a regular week, high zone open


def venues(result: dict) -> dict:
    return {v["venue_id"]: v for v in result["venues"]}


class ScenarioTest(unittest.TestCase):
    def test_no_disruption_means_no_change(self):
        result = scenario.build_scenario(WEEKDAY, gust_ms=5)
        self.assertEqual({v["action"] for v in result["venues"]}, {"steady"})
        self.assertEqual(result["totals"]["value_sek"], 0)

    def test_closed_lift_moves_guests_from_slope_to_village(self):
        v = venues(scenario.build_scenario(WEEKDAY, 5, closed=("Å22",)))  # one of three chairlifts
        mid = v["midmountain"]
        self.assertEqual((mid["normal_covers"], mid["predicted_covers"], mid["action"]), (200, 133, "reduce"))
        self.assertGreater(v["village"]["predicted_covers"], v["village"]["normal_covers"])
        self.assertEqual(v["bjornen"]["action"], "steady")

    def test_village_demand_is_capped_at_capacity(self):
        village = venues(scenario.build_scenario(WEEKDAY, gust_ms=30))["village"]
        self.assertEqual((village["predicted_covers"], village["unserved_covers"]), (210, 16))
        self.assertEqual(village["action"], "increase")

    def test_out_of_season_lifts_are_not_a_disruption(self):
        result = scenario.build_scenario(date(2027, 1, 12), gust_ms=5)  # before the high zone opens
        summit = venues(result)["summit"]
        self.assertEqual((summit["lifts_expected"], summit["action"]), (1, "steady"))
        self.assertEqual(venues(result)["village"]["action"], "steady")

    def test_holiday_week_raises_the_baseline(self):
        result = scenario.build_scenario(date(2027, 2, 16), gust_ms=5)  # Sportlov week 7
        self.assertEqual(result["day"]["kind"], "peak")
        self.assertEqual(venues(result)["bjornen"]["normal_covers"], 189)

    def test_assumptions_can_be_overridden_and_bad_input_is_rejected(self):
        no_uplift = scenario.parse_assumptions({"village_uplift": "0"})
        village = venues(scenario.build_scenario(WEEKDAY, 30, assumptions=no_uplift))["village"]
        self.assertEqual(village["predicted_covers"], village["normal_covers"])
        for bad in ({"food_cost_share": "2"}, {"avg_spend_sek": "x"}):
            with self.assertRaises(ValueError):
                scenario.parse_assumptions(bad)
        with self.assertRaises(ValueError):
            scenario.build_scenario(date(2027, 7, 1), 5)  # outside the winter season


if __name__ == "__main__":
    unittest.main()
