import { useEffect, useState } from 'react';
import { request } from './api.js';

// The server asks SkiStar at most every 10 minutes.
const LIVE_EVERY = 10 * 60 * 1000;
const START = { weather: 'normal', event: 0, estimates: {} };

// Loads everything the pages show, and loads the scenario again when a choice changes.
export function useScenario() {
  const [config, setConfig] = useState(null);
  const [inputs, setInputs] = useState(START);
  const [scenario, setScenario] = useState(null);
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [week, setWeek] = useState(null);
  // Wind for a "what if", or null to follow SkiStar and SMHI.
  const [whatIf, setWhatIf] = useState(null);
  // Lifts stopped by hand for a "what if", as lift ids.
  const [stops, setStops] = useState([]);

  useEffect(() => {
    request('/api/config')
      .then(c => {
        setConfig(c);
        setInputs(i => ({ ...i, date: c.default_date }));
      })
      .catch(() => setFailed(true));
    request('/api/forecast')
      .then(setForecast)
      .catch(() => setForecast({ days: [] }));
    // SkiStar decides which lifts run, so today's status always comes from them.
    const loadLive = () =>
      request('/api/live?refresh=true')
        .then(setLive)
        .catch(() => setLive(last => last ?? {}));
    loadLive();
    const timer = setInterval(loadLive, LIVE_EVERY);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    request('/api/week')
      .then(w => setWeek(w.days))
      .catch(() => {});
  }, [live]);

  const isToday = !!config && inputs.date === config.today;
  const liveDay = isToday && live?.date === inputs.date && whatIf === null;
  const trying = whatIf !== null || stops.length > 0;
  const real = liveDay && !trying;
  const forecastDay = forecast?.days.find(d => d.date === inputs.date);
  const gust = whatIf ?? (liveDay ? live.gust_ms : (forecastDay?.summit_gust_ms ?? 0));
  // Stopping a lift by hand today keeps what SkiStar already reports as stopped.
  const closed = [...(liveDay ? live.closed : []), ...stops].join(',');

  useEffect(() => {
    if (!inputs.date) return undefined;
    let current = true;
    // A short wait keeps a slider drag from sending a request per step.
    const timer = setTimeout(() => {
      const { estimates, ...rest } = inputs;
      request(`/api/scenario?${new URLSearchParams({ ...rest, gust, closed, ...estimates })}`)
        .then(s => {
          if (current) {
            setScenario(s);
            setFailed(false);
          }
        })
        .catch(() => {
          if (current) setFailed(true);
        });
    }, 60);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [inputs, gust, closed]);

  const change = (name, value) => {
    if (name === 'date') {
      setWhatIf(null);
      setStops([]);
    }
    setInputs(i => ({ ...i, [name]: value }));
  };
  const reset = () => {
    setWhatIf(null);
    setStops([]);
    setInputs({ ...START, date: config.default_date });
  };
  const toggleStop = id => setStops(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));

  return {
    config,
    inputs,
    change,
    reset,
    scenario,
    failed,
    live,
    real,
    isToday,
    forecast,
    forecastDay,
    gust,
    week,
    whatIf,
    setWhatIf,
    stops,
    toggleStop,
    trying,
  };
}
