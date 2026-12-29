import React from 'react';

export function Choice({ label, options, value, onChange }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>
      ))}
    </div>
  );
}

export function Select({ label, options, value, onChange }) {
  return (
    <label className="field">{label}
      <select value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
  );
}

export function Range({ label, unit = '', max, step = 1, value, onChange }) {
  return (
    <label className="field">
      <span className="field-row">{label}<output>{value}{unit}</output></span>
      <input type="range" min="0" max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
    </label>
  );
}
