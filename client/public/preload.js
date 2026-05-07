const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clipSync', {
  onClipboardText: (callback) => {
    const handler = (_event, text) => callback(text);
    ipcRenderer.on('clipboard:copied-text', handler);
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

  onConsoleLog: (callback) => {
    const handler = (_event, message) => callback(message);
    ipcRenderer.on('clipboard:console-log', handler);
    return () => ipcRenderer.removeListener('clipboard:console-log', handler);
  },
});
