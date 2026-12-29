from typing import Literal
Domain = Literal["mobility", "crowd", "lunch"]
TIPS = {
    "mobility": ("Add shuttle departures until nobody is left without a seat.", "Lägg till bussavgångar tills alla får plats."),
    "crowd": ("Pick an hour that is calmer than usual.", "Välj en timme med mindre folk än vanligt."),
    "lunch": ("Check which lifts are stopped before you decide on food and staff.", "Se vilka liftar som står still innan du bestämmer mat och personal."),
}
WORDS = {
    "lunch": ("lunch", "restaurant", "restaurang", "staff", "personal"),
    "crowd": ("crowd", "visitor", "besök", "trängsel", "flöde", "kö", "queue"),
}
def route(message: str) -> Domain:
    text = message.lower()
    return next((domain for domain, words in WORDS.items() if any(w in text for w in words)), "mobility")
def demo(domain: Domain, language: str) -> str:
    return TIPS[domain][language == "sv"]
