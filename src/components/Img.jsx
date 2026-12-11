import { useState } from 'react';

// Shows a photo if one is configured (and loads), otherwise an on-brand placeholder.
export default function Img({ src, label, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img src={src} alt={label || ''} className={`img ${className}`} loading="lazy" onError={() => setFailed(true)} />;
  }
  return (
    <div className={`img img--ph ${className}`} role="img" aria-label={label || 'Photo placeholder'}>
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path fill="currentColor" d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
      </svg>
      {label && <span>{label}</span>}
    </div>
  );
}
