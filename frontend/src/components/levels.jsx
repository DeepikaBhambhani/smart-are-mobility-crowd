import React from 'react';

// Crowd levels are marked like piste signs: green, blue, red.
export const levelName = (level, t) => ({
  low: t('Calm', 'Lugnt'), medium: t('Busy', 'Mycket folk'), high: t('Packed', 'Fullt'),
}[level]);

export const Piste = ({ level }) => <i className={`piste ${level}`} aria-hidden="true" />;
