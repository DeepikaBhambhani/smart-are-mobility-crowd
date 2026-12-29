import json
from pathlib import Path
from typing import Literal
from pydantic import BaseModel, Field
DATA = json.loads((Path(__file__).resolve().parents[1] / "data/demo.json").read_text(encoding="utf-8"))

class Scenario(BaseModel):
    zone: Literal["station","village","slopes"] = "station"
    day: Literal["weekday","weekend","holiday"] = "weekend"
    weather: Literal["normal","snow","mild"] = "normal"
    event: int = Field(default=20, ge=0, le=100, strict=True)
    extra: int = Field(default=1, ge=0, le=10, strict=True)
    priority: Literal["time","cost","carbon"] = "time"

def round_positive(n, denominator=1):
    return (n*2+denominator)//(2*denominator)

def plan(s: Scenario):
    zone = next(z for z in DATA["zones"] if z["id"] == s.zone)
    day = {"weekday":80,"weekend":100,"holiday":130}[s.day]
    weather = {"normal":100,"snow":115,"mild":90}[s.weather]
    seats = zone["seats"]+s.extra*45
    hours = []
    for hour, profile in zip(DATA["hours"], DATA["profile"]):
        visitors = round_positive(zone["base"]*profile*day*weather*(100+s.event),100000000)
        demand = (visitors*45+99)//100
        hours.append(dict(hour=hour,visitors=visitors,demand=demand,seats=seats,gap=max(0,demand-seats),utilization=round_positive(visitors*100,zone["capacity"])))
    peak = max(hours,key=lambda h:h["visitors"])
    gap = max(h["gap"] for h in hours)
    return dict(zone=zone["id"],capacity=zone["capacity"],peak=peak,hours=hours,
                routes=sorted(DATA["routes"],key=lambda r:r[{"time":"minutes","cost":"sek","carbon":"co2"}[s.priority]]),
                max_gap=gap,extra_needed=(gap+44)//45,crowd_hours=sum(h["visitors"]>=zone["capacity"] for h in hours))
