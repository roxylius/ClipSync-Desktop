const isElectron = () =>
  typeof window !== 'undefined' && window.clipSync !== undefined;

const clipSyncBridge = {
  onClipboardText(callback) {
    if (!isElectron()) return () => {};
    return window.clipSync.onClipboardText(callback);
  },

  sendRemoteText(message) {
    if (!isElectron()) return;
    window.clipSync.sendRemoteText(message);
  },

  sendUserData({ name, id }) {
    if (!isElectron()) return;
    window.clipSync.sendUserData({ name, id });
  },

  removeUser() {
    if (!isElectron()) return;
    window.clipSync.removeUser();
  },

  isAvailable() {
    return isElectron();
  },
};

export default clipSyncBridge;
