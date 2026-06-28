const http = require('http');
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const buildDir = path.resolve(__dirname, '..', 'build');
const screenshotDir = path.resolve(__dirname, '..', 'tmp', 'desktop-window-fill');
const widths = [320, 375, 414, 768, 800, 1024, 1440];
const height = 760;
const darkWindowBackground = '#090b0f';

const mimeTypes = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const dashboardFixture = `
  <div class="cs-dashboard-page" data-verify-page="dashboard">
    <header class="navbar">
      <a class="cs-nav-brand" href="/#/clipboard" aria-label="ClipSync dashboard">
        <span>ClipSync</span>
      </a>
      <nav class="cs-nav-actions" aria-label="Account actions">
        <button class="cs-profile-trigger" type="button">Profile</button>
        <a class="cs-logout-link" href="/#/">Logout</a>
      </nav>
    </header>
    <main class="cs-dashboard-main">
      <section class="cs-dashboard-hero">
        <div>
          <p class="cs-label">Clipboard room</p>
          <h1>Sync is running.</h1>
          <p>Keep desktop, Android IME, and backend room presence aligned while clipboard events move through the socket room.</p>
        </div>
        <button type="button" class="btns cs-service-action">Stop Service</button>
      </section>
      <section class="cs-status-grid" aria-label="Runtime status">
        <article class="cs-status-card">
          <span class="cs-dot cs-dot--online"></span>
          <div><p>Service status</p><strong>Running</strong></div>
        </article>
        <article class="cs-status-card">
          <span class="cs-dot cs-dot--online"></span>
          <div><p>Sync status</p><strong>Connected</strong></div>
        </article>
        <article class="cs-status-card cs-server-status-card">
          <span class="cs-dot cs-dot--unknown"></span>
          <div><p>Server Status</p><strong>Unknown</strong></div>
          <button type="button" class="cs-check-status-button is-loading" disabled aria-busy="true">
            <span class="cs-check-status-spinner" aria-hidden="true"></span>
            <span>checking</span>
          </button>
        </article>
        <article class="cs-status-card">
          <span class="cs-dot cs-dot--online"></span>
          <div><p>Network</p><strong>Available</strong></div>
        </article>
      </section>
      <section class="cs-dashboard-grid">
        <article class="cs-panel">
          <header>
            <div><p class="cs-label">Presence</p><h2>Connected Devices</h2></div>
            <strong>1 active</strong>
          </header>
          <div class="connected-devices">
            <div class="device"><span></span><div><p>Android emulator</p><span>android</span></div></div>
          </div>
        </article>
        <article class="cs-panel">
          <header>
            <div><p class="cs-label">Runtime settings</p><h2>Service controls</h2></div>
            <strong>10s heartbeat</strong>
          </header>
          <div class="cs-runtime-list">
            <div><span>Backend URL</span><strong>http://localhost:3010</strong></div>
            <div><span>Background path</span><strong>Socket bridge + clipboard listener</strong></div>
          </div>
        </article>
      </section>
    </main>
  </div>
`;

function serveBuild() {
  const server = http.createServer((request, response) => {
    const requestedPath = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    const normalizedPath = requestedPath === '/' ? '/index.html' : requestedPath;
    const filePath = path.join(buildDir, normalizedPath);

    if (!filePath.startsWith(buildDir)) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }

    fs.readFile(filePath, (error, data) => {
      if (error) {
        fs.readFile(path.join(buildDir, 'index.html'), (fallbackError, fallbackData) => {
          if (fallbackError) {
            response.writeHead(404);
            response.end('Not found');
            return;
          }
          response.writeHead(200, { 'Content-Type': 'text/html' });
          response.end(fallbackData);
        });
        return;
      }

      response.writeHead(200, {
        'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream',
      });
      response.end(data);
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({
        server,
        url: `http://127.0.0.1:${server.address().port}/`,
      });
    });
  });
}

async function waitForSelector(browserWindow, selector) {
  await browserWindow.webContents.executeJavaScript(`
    new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const tick = () => {
        if (document.querySelector(${JSON.stringify(selector)})) {
          resolve(true);
          return;
        }
        if (Date.now() - startedAt > 8000) {
          reject(new Error('selector did not render: ${selector}'));
          return;
        }
        requestAnimationFrame(tick);
      };
      tick();
    });
  `);
}

function countWhiteEdgePixels(image) {
  const { width, height: imageHeight } = image.getSize();
  const bitmap = image.toBitmap();
  const sample = 4;
  let whitePixels = 0;

  const inspectPixel = (x, y) => {
    const offset = (y * width + x) * 4;
    const a = bitmap[offset + 3];
    const c1 = bitmap[offset];
    const c2 = bitmap[offset + 1];
    const c3 = bitmap[offset + 2];
    if (a > 245 && c1 > 245 && c2 > 245 && c3 > 245) {
      whitePixels += 1;
    }
  };

  for (let y = 0; y < imageHeight; y += 1) {
    for (let x = Math.max(0, width - sample); x < width; x += 1) {
      inspectPixel(x, y);
    }
  }

  for (let y = Math.max(0, imageHeight - sample); y < imageHeight; y += 1) {
    for (let x = 0; x < width; x += 1) {
      inspectPixel(x, y);
    }
  }

  return whitePixels;
}

async function inspect(browserWindow, baseUrl, width, scenario) {
  browserWindow.setBounds({ x: 0, y: 0, width, height });
  await browserWindow.loadURL(baseUrl);

  if (scenario === 'dashboard') {
    await waitForSelector(browserWindow, '#root');
    await browserWindow.webContents.executeJavaScript(`
      document.getElementById('root').innerHTML = ${JSON.stringify(dashboardFixture)};
    `);
    await waitForSelector(browserWindow, '.cs-dashboard-page');
  } else {
    await waitForSelector(browserWindow, '.cs-auth-page');
  }

  const metrics = await browserWindow.webContents.executeJavaScript(`
    (() => {
      const doc = document.documentElement;
      const body = document.body;
      const root = document.getElementById('root');
      const page = document.querySelector('.cs-dashboard-page, .cs-auth-page');
      const pageRect = page.getBoundingClientRect();
      const maxScrollWidth = Math.max(doc.scrollWidth, body.scrollWidth, root.scrollWidth);
      const maxClientWidth = Math.max(doc.clientWidth, body.clientWidth, root.clientWidth);
      const buttons = Array.from(document.querySelectorAll('button, a'))
        .map((node) => {
          const style = window.getComputedStyle(node);
          const range = document.createRange();
          range.selectNodeContents(node);
          const textRects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
          range.detach();
          const lineCount = new Set(textRects.map((rect) => Math.round(rect.top))).size;
          return {
            text: node.textContent.replace(/\\s+/g, ' ').trim(),
            wraps: style.whiteSpace !== 'nowrap' && lineCount > 1,
          };
        })
        .filter((node) => node.wraps);

      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        overflow: maxScrollWidth - maxClientWidth,
        pageWidth: Math.round(pageRect.width),
        pageHeight: Math.round(pageRect.height),
        pageCoversViewport: pageRect.width >= window.innerWidth - 1 && pageRect.height >= window.innerHeight - 1,
        rootBackground: window.getComputedStyle(root).backgroundColor,
        bodyBackground: window.getComputedStyle(body).backgroundColor,
        documentBackground: window.getComputedStyle(doc).backgroundColor,
        wrappedAffordances: buttons,
        hasLoadingSpinner: Boolean(document.querySelector('.cs-check-status-button.is-loading .cs-check-status-spinner')),
      };
    })();
  `);

  const screenshot = await browserWindow.webContents.capturePage();
  const screenshotPath = path.join(screenshotDir, `${scenario}-${width}.png`);
  fs.writeFileSync(screenshotPath, screenshot.toPNG());

  return {
    scenario,
    width,
    screenshotPath,
    whiteEdgePixels: countWhiteEdgePixels(screenshot),
    ...metrics,
  };
}

async function main() {
  if (!fs.existsSync(path.join(buildDir, 'index.html'))) {
    throw new Error('Build output missing. Run npm run build first.');
  }

  fs.mkdirSync(screenshotDir, { recursive: true });
  const { server, url } = await serveBuild();
  const browserWindow = new BrowserWindow({
    width: 1440,
    height,
    show: false,
    backgroundColor: darkWindowBackground,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  try {
    const results = [];
    for (const scenario of ['auth', 'dashboard']) {
      for (const width of widths) {
        results.push(await inspect(browserWindow, url, width, scenario));
      }
    }

    const failures = results.filter(
      (result) =>
        result.overflow > 1 ||
        !result.pageCoversViewport ||
        result.whiteEdgePixels > 0 ||
        result.wrappedAffordances.length > 0 ||
        (result.scenario === 'dashboard' && !result.hasLoadingSpinner),
    );

    const output = { screenshots: screenshotDir, results, failures };
    console.log(JSON.stringify(output, null, 2));
    if (failures.length > 0) {
      throw new Error('Desktop window-fill verification failed.');
    }
  } finally {
    browserWindow.destroy();
    server.close();
    app.quit();
  }
}

app.whenReady().then(main).catch((error) => {
  console.error(error);
  app.quit();
  process.exitCode = 1;
});
