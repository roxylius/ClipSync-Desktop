import React from 'react';
import './css/offline.css';

const Offline = ({ onRetry }) => (
  <aside className="offline" aria-live="polite">
    <div>
      <span className="cs-dot cs-dot--offline" />
      <div>
        <h2>Offline mode</h2>
        <p>Network dropped. Local controls stay visible while ClipSync waits to reconnect.</p>
      </div>
    </div>
    {onRetry ? (
      <button type="button" onClick={onRetry}>
        Retry status
      </button>
    ) : null}
  </aside>
);

export default Offline;
