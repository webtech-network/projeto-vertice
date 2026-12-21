'use client';

import { useId } from 'react';

export default function AppearanceOptions({ label, options, value, onChange, compact = false }) {
  const name = useId();

  return (
    <div className={`segmented appearance-options${compact ? ' topbar-theme-switch' : ''}`} role="group" aria-label={label}>
      {options.map(({ value: option, label: text, Icon }) => (
        <label className={`segmented-btn${value === option ? ' active' : ''}`} key={option} title={text}>
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {Icon && <Icon size={14} strokeWidth={1.8} aria-hidden="true" />}
          <span className={compact ? 'sr-only' : undefined}>{text}</span>
        </label>
      ))}
    </div>
  );
}
