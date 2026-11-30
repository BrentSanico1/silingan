import React from 'react';

// Labeled input with an inline error message.
export default function Field({ label, error, hint, as = 'input', children, ...inputProps }) {
  const Tag = as;
  const id = inputProps.id || inputProps.name;
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      {children || (
        <Tag
          id={id}
          className={`input${error ? ' invalid' : ''}`}
          aria-invalid={!!error}
          {...inputProps}
        />
      )}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}
