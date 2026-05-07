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
  const { devices, isRunning, startSync, stopSync } = useClipboardSync(user);
  const { serverOnline, isOnline, checkServer } = useServerStatus();

  const handleService = () => {
    if (isRunning) {
      stopSync();
    } else {
      startSync();
    }
  };

  if (loading) {
    return (
      <div className="background">
        <Navbar />
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="background">
      <Navbar />
      <div className="server-status">
        <p>
          Server Status:{' '}
          {serverOnline !== null
            ? serverOnline
              ? 'online\u{1F7E2}'
              : 'offline\u{1F534}'
            : null}
        </p>
        {serverOnline === null ? (
          <button
            type="submit"
            onClick={checkServer}
            className="btns server-button"
          >
            check status
          </button>
        ) : null}
      </div>
      <div className="clipboard-container">
        <button type="submit" className="btns" onClick={handleService}>
          {isRunning ? 'Stop Service' : 'Start Service'}
        </button>

        <h1>Connected Devices</h1>
        <div className="connected-devices">
          {devices.map((device) => {
            const isMobile = device.isMobile;
            const label = isMobile ? 'Mobile/Tablet' : 'Laptop/Desktop';
            const src = isMobile ? MobileIcon : LaptopIcon;

            return (
              <div className="device" key={device.device_id}>
                <img src={src} alt={label} />
                <p>{label}</p>
              </div>
            );
          })}
        </div>
      </div>
      {isOnline ? null : <Offline />}
    </div>
  );
};

export default ClipB;
