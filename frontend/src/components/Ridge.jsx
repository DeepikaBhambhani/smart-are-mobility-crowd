import React, { useState } from 'react';
import { smoothPath } from '../ridge.js';
import { Piste, levelName } from './levels.jsx';

// The day drawn as a mountain ridge. The summits are the busiest hours.
export default function Ridge({ t, fmt, forecast, limit }) {
  const [picked, setPicked] = useState(null);
  const { hours, peak } = forecast;
  const top = Math.max(peak.visitors, limit) * 1.12;
  const x = i => ((i + 0.5) / hours.length) * 100;
  const y = v => 100 - (v / top) * 100;
  const points = hours.map((h, i) => [x(i), y(h.visitors)]);
  const line = smoothPath([[0, points[0][1] + 6], ...points, [100, points.at(-1)[1] + 6]]);
  const now = hours.find(h => h.hour === (picked ?? peak.hour));
  return (
    <figure className="ridge">
      <figcaption>
        <strong>{now.hour}</strong>
        <span className="level"><Piste level={now.level} />{levelName(now.level, t)}</span>
        <span>{t(`${fmt(now.visitors)} visitors an hour`, `${fmt(now.visitors)} besökare per timme`)}</span>
      </figcaption>
      <div className="slope">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="ground" d={`${line}L100,100L0,100Z`} />
          <path className="line" d={line} />
        </svg>
        <div className="limit" style={{ top: `${y(limit)}%` }} />
        {hours.map((h, i) => (
          <button key={h.hour} type="button" className="stop" aria-pressed={h === now}
            style={{ left: `${(i / hours.length) * 100}%`, width: `${100 / hours.length}%` }}
            aria-label={`${h.hour}, ${levelName(h.level, t)}, ${fmt(h.visitors)}`} onClick={() => setPicked(h.hour)}>
            <span className="plot"><span className="pin" style={{ top: `${y(h.visitors)}%` }}><Piste level={h.level} /></span></span>
            <span className="tick">{h.hour.slice(0, 2)}</span>
          </button>
        ))}
      </div>
      <div className="legend">
        {['low', 'medium', 'high'].map(l => <span key={l}><Piste level={l} />{levelName(l, t)}</span>)}
        <span><i className="limit-key" />{t('Planning limit', 'Planeringsgräns')} {fmt(limit)}</span>
      </div>
    </figure>
  );
}
