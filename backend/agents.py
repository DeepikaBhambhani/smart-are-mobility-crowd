from typing import Literal
Domain = Literal["mobility", "crowd"]
LANG = {
    "mobility": ("Use the mobility dashboard to compare fictional journey options and model hourly transit seat demand. Add simulated shuttle departures and check the remaining capacity gap; verify actual services with operators.", "Jämför fiktiva resealternativ och efterfrågan på sittplatser per timme. Lägg till simulerade pendelbussavgångar och kontrollera kapacitetsgapet; verifiera verkliga tjänster med operatörerna."),
    "crowd": ("Compare simulated hourly visitor flows against the illustrative planning threshold. Explore alternative time windows and demand scenarios. These are not verified capacity limits or safety predictions.", "Jämför simulerade besöksflöden per timme med den illustrativa planeringsgränsen. Undersök alternativa tidsfönster och scenarier. Detta är inte verifierade kapacitetsgränser eller säkerhetsprognoser.")
}
def route(message: str) -> Domain:
    return "crowd" if any(word in message.lower() for word in ("crowd","visitor","besök","trängsel","flöde","kö","queue")) else "mobility"
def demo(domain: Domain, language: str) -> str:
    return LANG[domain][language == "sv"]
