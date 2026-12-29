const state = {
  date: "", gust: 0, closed: new Set(), reported: new Set(), assumptions: {},
  weather: "normal", event: 0, extra: 0, priority: "time",
};
let config = null;
let requestId = 0;
let debounce = null;

const $ = (id) => document.getElementById(id);
const number = new Intl.NumberFormat("en-US");
const LIFT_TYPES = {
  chairlift: "chairlift", t_bar: "T-bar", button: "button lift", funicular: "funicular",
  magic_carpet: "magic carpet", cable_car: "cable car", gondola: "gondola",
};
const LIFT_STATES = {
  open: ["open", "Running"],
  other: ["forced", "Closed by you"],
  wind: ["wind", "Wind"],
  technical: ["technical", "Fault"],
  not_in_season: ["planned", "Not in season"],
  outside_hours: ["planned", "Outside hours"],
};

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, "");
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child != null));
  return node;
}

async function api(path) {
  const response = await fetch(path);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

function showError(message) {
  $("error").hidden = !message;
  $("error").textContent = message || "";
}

async function refresh() {
  const id = ++requestId;
  const params = new URLSearchParams({
    date: state.date, gust: state.gust, closed: [...state.closed].join(","),
    weather: state.weather, event: state.event, extra: state.extra, priority: state.priority,
    ...state.assumptions,
  });
  try {
    const scenario = await api(`/api/scenario?${params}`);
    if (id !== requestId) return;
    showError(null);
    render(scenario);
  } catch (error) {
    if (id === requestId) showError(error.message);
  }
}

function syncControls() {
  $("date").value = state.date;
  $("gust").value = state.gust;
  $("gust-value").textContent = `${state.gust} m/s`;
}

function render(scenario) {
  $("day-label").textContent =
    scenario.day.factor === 1
      ? scenario.day.label
      : `${scenario.day.label} (demand ×${scenario.day.factor})`;
  renderSummary(scenario);
  $("venues").replaceChildren(...scenario.venues.map(venueCard));
  renderFlow(scenario.mobility);
  $("lifts").replaceChildren(...scenario.areas.map(areaColumn));
}

function renderFlow(m) {
  const { day_pct: dayPct, weather_pct: weatherPct } = config.mobility;
  $("flow-note").textContent =
    `Day type from the date: ${m.day} (flow ×${dayPct[m.day] / 100}). ` +
    `Weather factor ×${weatherPct[m.weather] / 100}. ` +
    "The lift status at lunch is applied to every hour. Zone numbers are fictional.";
  $("zones").replaceChildren(...m.zones.map(zoneCard));
  $("routes").replaceChildren(...m.routes.map((r) => el("tr", {},
    el("td", {}, r.en), el("td", {}, String(r.minutes)), el("td", {}, String(r.sek)), el("td", {}, String(r.co2)))));
}

function zoneCard(z) {
  const peak = z.peak;
  const change = z.normal_peak_visitors ? (peak.visitors / z.normal_peak_visitors - 1) * 100 : 0;
  const direction = change < -0.05 ? "down" : change > 0.05 ? "up" : "flat";
  const badge = direction === "flat"
    ? "No lift effect"
    : `${direction === "down" ? "▼" : "▲"} ${Math.abs(change).toFixed(1)}%`;
  const scale = Math.max(z.capacity, ...z.hours.map((h) => h.visitors));
  const chart = el("div", {
    class: "chart", role: "img",
    "aria-label":
      `Visitors per hour in ${z.name}: peak ${peak.visitors} at ${peak.hour}, planning threshold ${z.capacity}`,
  },
    el("div", { class: "chart__limit", style: `bottom:${(z.capacity / scale) * 100}%` }),
    ...z.hours.map((h) => el("div", {
      class: `chart__bar${h.visitors >= z.capacity ? " chart__bar--over" : ""}`,
      style: `height:${(h.visitors / scale) * 100}%`,
      title: `${h.hour}: ${h.visitors} visitors, ${h.demand} seats needed`,
    })));
  const seatAdvice = z.max_gap
    ? `Short by up to ${number.format(z.max_gap)} seats per hour: ${z.extra_needed} more ` +
      `${config.mobility.seats_per_departure}-seat departures per hour would cover it.`
    : "Shuttle seats cover the modelled demand.";
  return el("article", { class: `venue${z.max_gap || z.crowd_hours ? " venue--alert" : ""}` },
    el("h3", {}, z.name),
    el("div", { class: "venue__numbers" },
      el("span", { class: "venue__covers" }, number.format(peak.visitors)),
      el("span", { class: `badge badge--${direction}` }, badge),
      el("span", { class: "venue__normal" },
        `visitors per hour at the ${peak.hour} peak, ${number.format(z.normal_peak_visitors)} without lift effects`)),
    chart,
    el("div", { class: "chart__axis", "aria-hidden": "true" },
      ...z.hours.map((h) => el("span", {}, h.hour.slice(0, 2)))),
    el("p", { class: "chart__legend" },
      `Dashed line: planning threshold of ${number.format(z.capacity)} per hour. ` +
      `${z.crowd_hours} of ${z.hours.length} hours at or above it.`),
    el("p", { class: "venue__headline" }, seatAdvice),
    el("p", {},
      `${number.format(peak.demand)} shuttle seats needed at the peak, ${number.format(z.seats)} available per hour.`),
    el("p", { class: "venue__why" }, z.lift_link));
}

function tile(label, value, sub) {
  return el("div", { class: "tile" },
    el("p", { class: "tile__label" }, label),
    el("p", { class: "tile__value" }, value),
    el("p", { class: "tile__sub" }, sub));
}

function renderSummary({ all, totals }) {
  $("summary").replaceChildren(
    tile("Lifts running at lunch", `${all.lifts_open} of ${all.lifts_expected}`,
      "of the lifts scheduled for this date"),
    tile("Lunch covers, all venues", number.format(totals.predicted_covers),
      `${number.format(totals.normal_covers)} on a day without disruption`),
    tile("Guests displaced", `−${number.format(totals.covers_lost)} / +${number.format(totals.covers_gained)}`,
      "lost at slope venues / gained in the villages"),
    tile("Estimated value of acting", `${number.format(totals.value_sek)} SEK`,
      "less waste and staffing, more sales; from the assumptions below"),
  );
}

function venueCard(v) {
  const direction = v.change_pct < 0 ? "down" : v.change_pct > 0 ? "up" : "flat";
  const change =
    v.action === "seasonal" ? "No forecast"
      : direction === "flat" ? "No change"
        : `${direction === "down" ? "▼" : "▲"} ${Math.abs(v.change_pct)}%`;
  const tone = { close: "down", reduce: "down", increase: "up" }[v.action] || "flat";
  return el("article", { class: `venue venue--${tone}` },
    el("div", {},
      el("h3", {}, v.name),
      el("p", { class: "venue__location" },
        `${v.kind === "slope" ? "Slope-side" : "Village"} · ${v.location}`)),
    el("div", { class: "venue__numbers" },
      el("span", { class: "venue__covers" }, number.format(v.predicted_covers)),
      el("span", { class: `badge badge--${direction}` }, change),
      el("span", { class: "venue__normal" }, `covers expected, normally ${number.format(v.normal_covers)}`)),
    el("p", { class: "venue__headline" }, v.headline),
    el("ul", {}, ...v.advice.map((line) => el("li", {}, line))),
    el("p", { class: "venue__why" }, v.why),
    v.value_sek
      ? el("p", { class: "venue__value" }, `Estimated value of adjusting: ${number.format(v.value_sek)} SEK`)
      : null);
}

function areaColumn(area) {
  const count = area.lifts_expected
    ? `${area.lifts_open} of ${area.lifts_expected} scheduled lifts running`
    : "No lifts scheduled on this date";
  return el("div", { class: "area" },
    el("h3", {}, area.name),
    el("p", { class: "area__count" }, count),
    el("ul", {}, ...area.lifts.map((lift) => el("li", {}, liftButton(lift)))));
}

function liftButton(lift) {
  const forced = state.closed.has(lift.lift_id);
  let [kind, label] = LIFT_STATES[lift.status === "open" ? "open" : lift.reason] || ["forced", "Closed"];
  if (kind === "forced" && state.reported.has(lift.lift_id)) label = "Closed per Skistar";
  return el("button", {
    type: "button",
    class: `lift lift--${kind}`,
    "aria-pressed": String(forced),
    "aria-label": `${lift.code} ${lift.name}, ${LIFT_TYPES[lift.lift_type]}: ${label}`,
    disabled: kind === "planned",
    onclick: () => {
      state.reported.delete(lift.lift_id);
      if (forced) state.closed.delete(lift.lift_id);
      else state.closed.add(lift.lift_id);
      refresh();
    },
  },
    el("span", { class: "lift__code" }, lift.code),
    el("span", { class: "lift__name" }, lift.name),
    el("span", { class: "lift__state" }, label));
}

function renderAssumptions() {
  $("assumptions").replaceChildren(...config.assumptions.map((a) => {
    const input = el("input", {
      type: "number", id: `a-${a.name}`, min: a.min, max: a.max, step: a.step,
      value: state.assumptions[a.name] ?? a.value,
      onchange: () => {
        if (input.value === "" || !input.checkValidity()) {
          input.reportValidity();
          return;
        }
        state.assumptions[a.name] = input.value;
        refresh();
      },
    });
    return el("div", { class: "assumption" },
      el("label", { for: `a-${a.name}` }, a.label), input, el("span", {}, a.unit));
  }));
  const stops = Object.entries(config.wind_stop_ms)
    .map(([type, limit]) => `${LIFT_TYPES[type]} ${limit == null ? "not affected" : `${limit} m/s`}`)
    .join(", ");
  const exposure = Object.entries(config.wind_exposure)
    .map(([area, share]) => `${area} ${Math.round(share * 100)}%`)
    .join(", ");
  $("wind-assumptions").textContent =
    `A lift stops when the gust reaching it passes its limit: ${stops}. ` +
    `Share of the summit gust assumed to reach each area: ${exposure}.`;
  const m = config.mobility;
  $("flow-assumptions").textContent =
    "Ported from the Smart Åre Mobility & Crowd prototype. Zone baselines, hourly profile, planning " +
    "thresholds, seats and journey options are fictional. " +
    `${m.transit_share_pct}% of visitors are assumed to need a shuttle seat, and each extra departure ` +
    `adds ${m.seats_per_departure} seats per hour. The thresholds are not safety or capacity limits. ` +
    "Linking zones to lift status is an addition here: the ski access area follows running lift " +
    "capacity in Åre By and Högzon, and the village centre gains visitors by the village demand " +
    "gain above.";
}

async function loadLive() {
  const button = $("live");
  button.disabled = true;
  try {
    const live = await api("/api/live?refresh=1");
    state.date = live.date;
    state.gust = live.gust_ms;
    state.closed = new Set(live.closed);
    state.reported = new Set(live.closed);
    syncControls();
    const when = live.fetched_at.slice(0, 16).replace("T", " ");
    let note =
      `Skistar reported ${live.summary.open_lifts} of ${live.summary.total_lifts} lifts open at ${when}. ` +
      "Lifts outside their season are not counted as disruptions.";
    if (live.observed_gust_ms != null) {
      note += ` Summit gusts were ${live.observed_gust_ms} m/s.`;
    }
    if (live.wind_conflicts.length) {
      note +=
        ` The wind slider is left at 0: the wind estimates would have stopped ` +
        `${live.wind_conflicts.join(", ")}, which Skistar reported as running.`;
    }
    $("live-note").textContent = note;
    $("live-note").hidden = false;
    await refresh();
  } catch (error) {
    showError(error.message);
  } finally {
    button.disabled = false;
  }
}

async function init() {
  try {
    config = await api("/api/config");
  } catch (error) {
    showError(error.message);
    return;
  }
  state.date = config.default_date;
  $("date").min = config.season.start;
  $("date").max = config.season.end;
  syncControls();
  renderAssumptions();

  $("date").addEventListener("change", (event) => {
    if (!event.target.value) return;
    state.date = event.target.value;
    refresh();
  });
  $("gust").addEventListener("input", (event) => {
    state.gust = Number(event.target.value);
    $("gust-value").textContent = `${state.gust} m/s`;
    clearTimeout(debounce);
    debounce = setTimeout(refresh, 80);
  });
  for (const preset of document.querySelectorAll("[data-gust]")) {
    preset.addEventListener("click", () => {
      state.gust = Number(preset.dataset.gust);
      syncControls();
      refresh();
    });
  }
  for (const name of ["weather", "priority"]) {
    $(name).addEventListener("change", (event) => {
      state[name] = event.target.value;
      refresh();
    });
  }
  $("event").max = config.mobility.max_event_pct;
  $("event").addEventListener("input", (event) => {
    state.event = Number(event.target.value);
    $("event-value").textContent = `${state.event}%`;
    clearTimeout(debounce);
    debounce = setTimeout(refresh, 80);
  });
  $("extra").max = config.mobility.max_extra_departures;
  $("extra").addEventListener("change", (event) => {
    if (event.target.value === "" || !event.target.checkValidity()) {
      event.target.reportValidity();
      return;
    }
    state.extra = Number(event.target.value);
    refresh();
  });
  $("live").addEventListener("click", loadLive);
  $("reopen").addEventListener("click", () => {
    state.closed.clear();
    state.reported.clear();
    refresh();
  });
  $("reset-assumptions").addEventListener("click", () => {
    state.assumptions = {};
    renderAssumptions();
    refresh();
  });
  refresh();
}

init();
