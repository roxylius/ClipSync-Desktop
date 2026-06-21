const http = require('http');
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const buildDir = path.resolve(__dirname, '..', 'build');
const route = '/#/mockups';
const widths = [320, 375, 414, 768, 1024, 1440];
const height = 1100;
const screenshotDir = path.resolve(__dirname, '..', 'tmp', 'mockup-responsive');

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
        url: `http://127.0.0.1:${server.address().port}${route}`,
      });
    });
  });
}

async function inspectViewport(browserWindow, url, width) {
  browserWindow.setBounds({ x: 0, y: 0, width, height });
  await browserWindow.loadURL(url);
  await browserWindow.webContents.executeJavaScript(`
    new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const tick = () => {
        if (document.querySelector('.csd-page')) {
          resolve(true);
          return;
        }
        if (Date.now() - startedAt > 8000) {
          reject(new Error('mockup route did not render'));
          return;
        }
        requestAnimationFrame(tick);
      };
      tick();
    });
  `);

  const result = await browserWindow.webContents.executeJavaScript(`
    (() => {
      const doc = document.documentElement;
      const body = document.body;
      const overflow = Math.max(doc.scrollWidth, body.scrollWidth) - Math.max(doc.clientWidth, body.clientWidth);
      const clickables = Array.from(document.querySelectorAll([
        '.csd-brand',
        '.csd-search-pill',
        '.csd-nav-links a',
        '.csd-btn',
        '.csd-link',
        '.csd-sticky-bar a'
      ].join(',')));
      const wrappedClickables = clickables
        .map((node) => {
          const rect = node.getBoundingClientRect();
          const style = window.getComputedStyle(node);
          const lineHeight = Number.parseFloat(style.lineHeight) || 20;
          return {
            text: node.innerText.replace(/\\s+/g, ' ').trim() || node.getAttribute('aria-label') || node.tagName,
            height: Math.round(rect.height),
            lineHeight,
            whiteSpace: style.whiteSpace,
            wraps: style.whiteSpace !== 'nowrap' && rect.height > lineHeight * 1.8,
          };
        })
        .filter((item) => item.wraps);
      const headings = Array.from(document.querySelectorAll('.csd-page h1, .csd-page h2'));
      const clippedHeadings = headings
        .map((node) => {
          const rect = node.getBoundingClientRect();
          return {
            text: node.innerText,
            clipped: rect.right > doc.clientWidth + 1 || rect.left < -1,
          };
        })
        .filter((item) => item.clipped);
      const pageCards = Array.from(document.querySelectorAll('.csd-page-card'));
      const missingPageCards = pageCards.length < 6;

      return {
        width: window.innerWidth,
        rendered: Boolean(document.querySelector('.csd-page')),
        pageCardCount: pageCards.length,
        missingPageCards,
        overflow,
        wrappedClickables,
        clippedHeadings,
        navHeight: Math.round(document.querySelector('.csd-nav').getBoundingClientRect().height),
      };
    })();
  `);
  const screenshotPath = path.join(screenshotDir, `mockups-${width}.png`);
  const screenshot = await browserWindow.webContents.capturePage();
  fs.writeFileSync(screenshotPath, screenshot.toPNG());
  return { ...result, screenshotPath };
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
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  try {
    const results = [];
    for (const width of widths) {
      results.push(await inspectViewport(browserWindow, url, width));
    }

    const failures = results.filter(
      (result) =>
        !result.rendered ||
        result.missingPageCards ||
        result.overflow > 1 ||
        result.wrappedClickables.length > 0 ||
        result.clippedHeadings.length > 0,
    );

    console.log(JSON.stringify({ route, results, failures }, null, 2));
    if (failures.length > 0) {
      process.exitCode = 1;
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
