const { contextBridge, ipcRenderer } = require('electron');

// contextBridge is the only safe way to expose IPC to renderer — direct nodeIntegration is a security risk
contextBridge.exposeInMainWorld('clipSync', {
  onClipboardText: (callback) => {
    const handler = (_event, text) => callback(text);
    ipcRenderer.on('clipboard:copied-text', handler);
    // Returns unsubscribe fn — caller must clean up to prevent listener leaks
    return () => ipcRenderer.removeListener('clipboard:copied-text', handler);
  },

  sendRemoteText: (message) => {
    ipcRenderer.send('remote_copied_text', { message });
  },

  sendUserData: ({ name, id }) => {
    ipcRenderer.send('user-data', { name, id });
  },

  removeUser: () => {
    ipcRenderer.send('remove_user', { message: 'remove user' });
  },

  getDeviceInfo: () => ipcRenderer.invoke('device-info'),

  onConsoleLog: (callback) => {
    const handler = (_event, message) => callback(message);
    ipcRenderer.on('clipboard:console-log', handler);
    return () => ipcRenderer.removeListener('clipboard:console-log', handler);
  },
});
