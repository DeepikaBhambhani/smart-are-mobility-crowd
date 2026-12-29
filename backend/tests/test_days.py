from datetime import date, timedelta
from itertools import pairwise

from backend.peakpilot.days import HOLIDAYS, SPECIAL_DAYS, coming_holidays, describe
from backend.peakpilot.lifts.rules import SEASON_END, SEASON_START


def levels(*day):
    return describe(date(*day))["levels"]


def test_normal_days_have_the_same_level_everywhere():
    assert set(levels(2027, 1, 19).values()) == {80}  # Tuesday
    assert set(levels(2027, 1, 23).values()) == {100}  # Saturday
    assert describe(date(2027, 1, 19))["reason"]["en"] == "weekday"


def test_new_year_days_differ():
    eve, new_year = levels(2026, 12, 31), levels(2027, 1, 1)
    assert eve["village"] == 143 and eve["slopes"] == 117
    assert new_year["slopes"] < eve["slopes"]
    assert describe(date(2026, 12, 31))["special"] == {"en": "New Year's Eve", "sv": "Nyårsafton"}


def test_travel_days_move_people_from_the_slopes_to_the_station():
    sunday = describe(date(2027, 1, 3))
    assert sunday["travel"]
    assert sunday["levels"]["station"] > sunday["levels"]["village"] > sunday["levels"]["slopes"]


def test_smaller_holidays_count_less():
    northern, stockholm = levels(2027, 3, 9), levels(2027, 3, 2)
    assert 80 < northern["village"] < stockholm["village"] == 130


def test_epiphany_counts_as_a_weekend_day():
    assert describe(date(2027, 1, 6))["weekend"]


def test_holidays_are_in_order_without_overlap():
    for a, b in pairwise(HOLIDAYS):
        assert a.start <= a.end < b.start
    assert all(SEASON_START <= d <= SEASON_END for d in SPECIAL_DAYS)
    day = SEASON_START
    while day <= SEASON_END:
        assert min(describe(day)["levels"].values()) >= 60
        day += timedelta(days=1)


def test_coming_holidays_leave_out_days_that_have_passed():
    rows = coming_holidays(date(2027, 1, 1))
    new_year = rows[0]
    assert (new_year["start"], new_year["end"]) == ("2026-12-26", "2027-01-03")
    assert new_year["areas"]["village"] == {"low": 117, "high": 130, "busiest": "2027-01-02"}
    assert len(coming_holidays(date(2026, 12, 1))) == len(HOLIDAYS)
    assert coming_holidays(date(2027, 4, 10)) == []
