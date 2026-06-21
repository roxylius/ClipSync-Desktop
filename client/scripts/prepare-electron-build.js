const fs = require('fs');
const path = require('path');

const macClipboardHelper = path.join(
  __dirname,
  '..',
  'node_modules',
  'clipboard-event',
  'platform',
  'clipboard-event-handler-mac'
);

if (fs.existsSync(macClipboardHelper)) {
  fs.chmodSync(macClipboardHelper, 0o755);
}
