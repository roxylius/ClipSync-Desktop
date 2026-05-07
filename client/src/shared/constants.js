//IPC channel names shared between main process (electron.js) and preload bridge (preload.js)
//must match the channel strings used in ipcMain.on() and ipcRenderer.send()
module.exports = {
  COPIED_TEXT: 'clipboard:copied-text',
  CONSOLE_LOG: 'clipboard:console-log',
};
