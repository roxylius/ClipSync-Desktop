import React from 'react';
import useAuthSession from '../hooks/useAuthSession';
import useClipboardSync from '../hooks/useClipboardSync';
import useServerStatus from '../hooks/useServerStatus';

import MobileIcon from './assets/img/smartphone.png';
import LaptopIcon from './assets/img/laptop.png';
import './css/clipboard.css';
import Navbar from './navbar';
import Offline from './offline';

const ClipB = () => {
  const { user, loading } = useAuthSession({ redirectTo: '/' });
  const {
    devices,
    isRunning,
    startSync,
    stopSync,
    syncError,
    syncStatus,
    syncStatusLabel,
  } = useClipboardSync(user);
  const { serverOnline, isOnline, isCheckingServer, checkServer } = useServerStatus();

  const handleService = () => {
    if (isRunning) {
      stopSync();
    } else {
      startSync();
    }
  };

  if (loading) {
    return (
      <div className="cs-dashboard-page">
        <Navbar />
        <main className="cs-dashboard-main">
          <section className="cs-empty-panel">
            <p className="cs-label">Loading</p>
            <h1>Preparing your clipboard.</h1>
          </section>
        </main>
      </div>
    );
  }

  const statusLabel =
    serverOnline === null ? 'Unknown' : serverOnline ? 'Online' : 'Offline';
  const statusClass =
    serverOnline === null ? 'unknown' : serverOnline ? 'online' : 'offline';
  const shouldShowCheckStatus = serverOnline === null || isCheckingServer;
  const syncStatusClass =
    syncStatus === 'connected'
      ? 'online'
      : syncStatus === 'disconnected' || syncStatus === 'error'
        ? 'offline'
        : 'unknown';
  const visibleDevices = devices.map((device) => {
    const id = device.device_id || device.deviceId || device.id;
    const deviceType = String(device.deviceType || device.platform || '').toLowerCase();
    const isMobile =
      Boolean(device.isMobile) ||
      deviceType.includes('android') ||
      deviceType.includes('mobile') ||
      deviceType.includes('tablet') ||
      deviceType.includes('phone');
    const label = device.deviceName || device.device_name || (isMobile ? 'Android device' : 'Desktop');
    const src = isMobile ? MobileIcon : LaptopIcon;
    const role = isMobile ? 'Phone or tablet' : 'Computer';

    return { id, isMobile, label, src, role };
  });

  return (
    <div className="cs-dashboard-page" data-testid="clipboard-dashboard">
      <Navbar />

      <main className="cs-dashboard-main">
        <section className="cs-dashboard-hero">
          <div>
            <p className="cs-label">Shared clipboard</p>
            <h1>{isRunning ? 'Clipboard sync is on.' : 'Turn on clipboard sync.'}</h1>
            <p>
              Copy on one device and paste on another. ClipSync keeps your signed-in
              computer and Android device ready to share text.
            </p>
          </div>
          <button type="button" className="btns cs-service-action" onClick={handleService}>
            {isRunning ? 'Stop Service' : 'Start Service'}
          </button>
        </section>

        <section className="cs-status-grid" aria-label="Runtime status">
          <article className="cs-status-card">
            <span className={`cs-dot cs-dot--${isRunning ? 'online' : 'unknown'}`} />
            <div>
              <p>Service status</p>
              <strong>{isRunning ? 'Running' : 'Stopped'}</strong>
            </div>
          </article>
          <article className="cs-status-card">
            <span className={`cs-dot cs-dot--${syncStatusClass}`} />
            <div>
              <p>Sync status</p>
              <strong>{syncStatusLabel}</strong>
              {syncError ? <small className="cs-sync-error">{syncError}</small> : null}
            </div>
          </article>
          <article className="cs-status-card cs-server-status-card">
            <span className={`cs-dot cs-dot--${statusClass}`} />
            <div>
              <p>Server Status</p>
              <strong>{statusLabel}</strong>
            </div>
            {shouldShowCheckStatus ? (
              <button
                type="button"
                onClick={checkServer}
                className={`cs-check-status-button ${isCheckingServer ? 'is-loading' : ''}`}
                disabled={isCheckingServer}
                aria-busy={isCheckingServer}
              >
                <span className="cs-check-status-spinner" aria-hidden="true" />
                <span>{isCheckingServer ? 'checking' : 'check status'}</span>
              </button>
            ) : null}
          </article>
          <article className="cs-status-card">
            <span className={`cs-dot cs-dot--${isOnline ? 'online' : 'offline'}`} />
            <div>
              <p>Network</p>
              <strong>{isOnline ? 'Available' : 'Offline'}</strong>
            </div>
          </article>
        </section>

        <section className="cs-dashboard-grid">
          <article className="cs-panel">
            <header>
              <div>
                <p className="cs-label">Your devices</p>
                <h2>Connected devices</h2>
              </div>
              <strong>{visibleDevices.length} active</strong>
            </header>

            {visibleDevices.length > 0 ? (
              <div className="connected-devices">
                {visibleDevices.map((device) => (
                  <div className="device" key={device.id || device.label}>
                    <img src={device.src} alt="" />
                    <div>
                      <p>{device.label}</p>
                      <span>{device.role}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="cs-empty-panel">
                <p className="cs-label">Waiting</p>
                <h3>No connected devices</h3>
                <p>Sign in on another device and it will appear here.</p>
              </div>
            )}
          </article>

          <article className="cs-panel">
            <header>
              <div>
                <p className="cs-label">Clipboard sharing</p>
                <h2>Sync settings</h2>
              </div>
              <strong>{isRunning ? 'On' : 'Off'}</strong>
            </header>
            <div className="cs-runtime-list">
              <div>
                <span>Signed in as</span>
                <strong>{user?.name || 'This desktop'}</strong>
              </div>
              <div>
                <span>Sharing</span>
                <strong>{isRunning ? 'Ready to copy and paste' : 'Paused'}</strong>
              </div>
              <div>
                <span>Devices found</span>
                <strong>{visibleDevices.length}</strong>
              </div>
            </div>
          </article>
        </section>
      </main>

      {isOnline ? null : <Offline onRetry={checkServer} />}
    </div>
  );
};

export default ClipB;
