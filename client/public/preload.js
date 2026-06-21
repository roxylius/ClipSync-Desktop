const { contextBridge, ipcRenderer } = require('electron');

const warnIpcFailure = (operation, error) => {
  console.warn(`desktop_preload_${operation}_failed`, error);
};

const safeSend = (channel, payload) => {
  try {
    ipcRenderer.send(channel, payload);
    return true;
  } catch (error) {
    warnIpcFailure(channel, error);
    return false;
  }
};

const safeInvoke = async (channel) => {
  try {
    return await ipcRenderer.invoke(channel);
  } catch (error) {
    warnIpcFailure(channel, error);
    return null;
  }
};

const safeSubscribe = (channel, callback) => {
  const handler = (_event, message) => {
    try {
      callback(message);
    } catch (error) {
      warnIpcFailure(`${channel}_callback`, error);
    }
  };

  try {
    ipcRenderer.on(channel, handler);
  } catch (error) {
    warnIpcFailure(channel, error);
    return () => {};
  }

  return () => {
    try {
      ipcRenderer.removeListener(channel, handler);
    } catch (error) {
      warnIpcFailure(`${channel}_unsubscribe`, error);
    }
  };
};

// contextBridge is the only safe way to expose IPC to renderer — direct nodeIntegration is a security risk
contextBridge.exposeInMainWorld('clipSync', {
  onClipboardText: (callback) => {
    // Returns unsubscribe fn — caller must clean up to prevent listener leaks
    return safeSubscribe('clipboard:copied-text', callback);
  },

  sendRemoteText: (message) => {
    return safeSend('remote_copied_text', { message });
  },

  sendUserData: ({ name, id }) => {
    return safeSend('user-data', { name, id });
  },

  removeUser: () => {
    return safeSend('remove_user', { message: 'remove user' });
  },

  getDeviceInfo: () => safeInvoke('device-info'),

  onConsoleLog: (callback) => {
    return safeSubscribe('clipboard:console-log', callback);
  },
});
