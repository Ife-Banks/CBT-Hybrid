// Browser smoke checks against an isolated Chromium/Edge debugging session.
// Start the web app on 3001 and a test browser with --remote-debugging-port=9226.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const output = fileURLToPath(new URL('./', import.meta.url));
await mkdir(output, { recursive: true });
const target = await (
  await fetch('http://127.0.0.1:9226/json/new?about:blank', { method: 'PUT' })
).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
let sequence = 0;
const pending = new Map();
const errors = [];
socket.addEventListener('message', ({ data }) => {
  const event = JSON.parse(data);
  if (event.id) {
    const task = pending.get(event.id);
    pending.delete(event.id);
    if (event.error) task?.reject(new Error(JSON.stringify(event.error)));
    else task?.resolve(event.result);
  } else if (event.method === 'Runtime.exceptionThrown')
    errors.push(event.params.exceptionDetails.text);
  else if (event.method === 'Network.responseReceived' && event.params.response.status >= 400)
    errors.push(`${event.params.response.status} ${event.params.response.url}`);
});
function command(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
function assert(value, message) {
  if (!value) throw new Error(message);
}
await command('Page.enable');
await command('Runtime.enable');
await command('Network.enable');
try {
  for (const path of ['/', '/features', '/how-it-works', '/use-cases']) {
    for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await command('Page.navigate', { url: `http://localhost:3001${path}` });
      for (let i = 0; i < 80; i++) {
        if (
          await evaluate(
            `document.readyState === 'complete' && location.pathname === ${JSON.stringify(path)} && !!document.querySelector('.public-footer')`,
          )
        )
          break;
        await delay(100);
      }
      await delay(200);
      const dimensions = await evaluate(
        `(() => { const textNodes = [...document.querySelectorAll('main p, main h1, main h2, main h3, main small, main a, main button, main summary, .public-footer a, .public-footer p')].filter(e => e.textContent.trim()); const sizes = textNodes.map(e => Number.parseFloat(getComputedStyle(e).fontSize)); const overflowElements = [...document.querySelectorAll('body *')].map(e => ({ tag:e.tagName, className:typeof e.className==='string'?e.className:'', right:Math.round(e.getBoundingClientRect().right), text:e.innerText?.slice(0,35) })).filter(e=>e.right>innerWidth+1).slice(0,8); return { width: innerWidth, scroll: document.documentElement.scrollWidth, h1: document.querySelectorAll('h1').length, title: document.title, description: document.querySelector('meta[name="description"]')?.content, unnamed: [...document.querySelectorAll('button')].filter(b => !b.textContent.trim() && !b.getAttribute('aria-label')).length, minimumTextPx: Math.min(...sizes), overflowElements }; })()`,
      );
      if (path === '/' && width === 1440) {
        dimensions.sectionLayout = await evaluate(
          `Array.from(document.querySelectorAll('main > section')).map((section, index, all) => { const rect=section.getBoundingClientRect(); const next=all[index+1]?.getBoundingClientRect(); return { index:index+1, id:section.id||'(none)', className:section.className, top:Math.round(rect.top+scrollY), height:Math.round(rect.height), nextGap:next?Math.round(next.top-rect.bottom):null }; })`,
        );
      }
      assert(
        dimensions.scroll <= dimensions.width,
        `${path} overflows at ${width}: ${dimensions.scroll} ${JSON.stringify(dimensions.overflowElements)}`,
      );
      assert(
        dimensions.h1 === 1 && dimensions.description && !dimensions.unnamed,
        `${path} semantics failed`,
      );
      results.push({ path, width, ...dimensions });
      if (width === 1440 || width === 390) {
        if (path === '/') await delay(1700);
        const metrics = await command('Page.getLayoutMetrics');
        const screenshot = await command('Page.captureScreenshot', {
          format: 'png',
          captureBeyondViewport: true,
          clip: { x: 0, y: 0, width, height: metrics.cssContentSize.height, scale: 1 },
        });
        await writeFile(
          `${output}${path === '/' ? 'home' : path.slice(1)}-${width}.png`,
          Buffer.from(screenshot.data, 'base64'),
        );
        if (path === '/') {
          const viewport = await command('Page.captureScreenshot', {
            format: 'png',
            captureBeyondViewport: false,
          });
          await writeFile(`${output}home-top-${width}.png`, Buffer.from(viewport.data, 'base64'));
        }
      }
    }
  }
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await command('Page.navigate', { url: 'http://localhost:3001/' });
  await delay(700);
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Tab',
    code: 'Tab',
    windowsVirtualKeyCode: 9,
  });
  await command('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Tab',
    code: 'Tab',
    windowsVirtualKeyCode: 9,
  });
  assert(
    await evaluate(`document.activeElement.classList.contains('public-skip')`),
    'Skip link must be first in keyboard order',
  );
  await evaluate(`document.querySelector('.public-menu-toggle').click()`);
  await delay(150);
  assert(
    await evaluate(
      `document.querySelector('.public-menu-toggle').getAttribute('aria-expanded') === 'true' && getComputedStyle(document.querySelector('.public-links')).display === 'flex'`,
    ),
    'Mobile menu did not open',
  );
  await evaluate(`document.querySelector('.motion-pause').click()`);
  assert(
    await evaluate(`document.documentElement.classList.contains('motion-paused')`),
    'Pause animations control failed',
  );
  await evaluate(`document.querySelector('.motion-pause').click()`);
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  });
  await delay(100);
  assert(
    await evaluate(
      `document.querySelector('.public-menu-toggle').getAttribute('aria-expanded') === 'false' && document.activeElement === document.querySelector('.public-menu-toggle')`,
    ),
    'Escape must close menu and restore focus',
  );
  for (const index of [1, 2, 0]) {
    await evaluate(`document.querySelectorAll('.experience-tabs button')[${index}].click()`);
    await delay(120);
    assert(
      await evaluate(
        `document.querySelectorAll('.experience-tabs button')[${index}].getAttribute('aria-selected') === 'true'`,
      ),
      'Demo stage selection failed',
    );
  }
  await evaluate(
    `document.querySelectorAll('.experience-tabs button')[1].click(); document.querySelectorAll('.experience-tabs button')[1].focus()`,
  );
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'ArrowRight',
    code: 'ArrowRight',
    windowsVirtualKeyCode: 39,
  });
  assert(
    await evaluate(
      `document.querySelectorAll('.experience-tabs button')[2].getAttribute('aria-selected') === 'true'`,
    ),
    'Demo tabs ArrowRight failed',
  );
  await evaluate(`document.querySelectorAll('.workspace-options button')[0].focus()`);
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'ArrowRight',
    code: 'ArrowRight',
    windowsVirtualKeyCode: 39,
  });
  await delay(80);
  assert(
    await evaluate(
      `document.querySelectorAll('.workspace-options button')[1].getAttribute('aria-selected') === 'true'`,
    ),
    'Workspace tabs ArrowRight failed',
  );
  await evaluate(`document.querySelectorAll('.workspace-options button')[5].click()`);
  await delay(100);
  assert(
    await evaluate(
      `document.querySelector('.workspace-detail').innerText.includes('no student cloud portal')`,
    ),
    'Student workspace must point to the local client',
  );
  await evaluate(`document.querySelector('.offline-controls button:nth-child(2)').click()`);
  await delay(100);
  assert(
    await evaluate(
      `document.querySelector('.offline-live').innerText.includes('resume example') && [...document.querySelectorAll('.offline-stage-status')].some(node => node.innerText.includes('Resume state shown'))`,
    ),
    'Power-blip illustration state missing',
  );
  await evaluate(`document.querySelector('.offline-controls button:nth-child(3)').click()`);
  await delay(100);
  const reconnectState = await evaluate(`document.querySelector('.offline-live').innerText`);
  assert(
    reconnectState.toLowerCase().includes('connection available') &&
      !reconnectState.toLowerCase().includes('unavailable'),
    `Reconnect left contradictory states: ${reconnectState}`,
  );
  await evaluate(`document.querySelector('.offline-controls button:nth-child(1)').click()`);
  assert(
    await evaluate(`document.querySelector('.offline-live').innerText.includes('does not verify')`),
    'Disconnect simulation disclosure missing',
  );
  await evaluate(`document.querySelector('.offline-controls .offline-reset').click()`);
  await evaluate(`document.querySelector('.offline-beat-controls button:nth-child(2)').click()`);
  await delay(200);
  assert(
    await evaluate(`document.querySelector('.offline-stage-top').innerText.includes('STEP 02')`),
    'Next story control failed',
  );
  await evaluate(`document.querySelector('.offline-beat-controls button:first-child').click()`);
  await delay(200);
  assert(
    await evaluate(`document.querySelector('.offline-stage-top').innerText.includes('STEP 01')`),
    'Previous story control failed',
  );
  await evaluate(`document.querySelectorAll('.experience-tabs button')[1].click()`);
  await delay(100);
  await evaluate(`document.querySelector('input[name="sample-answer"][value="3"]').click()`);
  await evaluate(`document.querySelector('.experience-action button:last-child').click()`);
  await delay(100);
  assert(
    await evaluate(`document.querySelector('.experience-result') !== null`),
    'Sample answer did not reach review stage',
  );
  await evaluate(`document.querySelector('.permission-view button:nth-child(2)').click()`);
  assert(
    await evaluate(
      `document.querySelector('.permission-view button:nth-child(2)').getAttribute('aria-pressed') === 'true'`,
    ),
    'Permission role selector failed',
  );
  await evaluate(`window.scrollTo(0, document.documentElement.scrollHeight / 2)`);
  await delay(150);
  const progressScale = await evaluate(
    `new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.public-scroll-progress')).transform).a`,
  );
  assert(
    progressScale > 0.35 && progressScale < 0.65,
    `Scroll progress line failed at midpoint: ${progressScale}`,
  );
  await evaluate(`document.querySelector('.public-faq summary').click()`);
  assert(await evaluate(`document.querySelector('.public-faq details').open`), 'FAQ did not open');
  const checks = [];
  for (const path of ['/', '/features', '/how-it-works', '/use-cases']) {
    await command('Page.navigate', { url: `http://localhost:3001${path}` });
    await delay(350);
    const links = await evaluate(
      `Array.from(new Set([...document.querySelectorAll('a[href]')].map(a => a.href)))`,
    );
    for (const link of links) {
      const url = new URL(link);
      assert(url.origin === 'http://localhost:3001', `Unexpected external link ${link}`);
      const response = await fetch(url);
      assert(response.status === 200, `Broken link ${link}`);
      const html = await response.text();
      if (url.hash) assert(html.includes(`id="${url.hash.slice(1)}"`), `Missing anchor ${link}`);
      checks.push(link);
    }
  }
  await command('Page.navigate', { url: 'http://localhost:3001/features' });
  await delay(350);
  assert(
    await evaluate(`document.querySelectorAll('.public-detail-row .public-maturity').length === 6`),
    'Feature maturity labels are missing',
  );
  await command('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await command('Page.navigate', { url: 'http://localhost:3001/' });
  await delay(500);
  assert(
    await evaluate(
      `document.querySelectorAll('.offline-beats li').length === 11 && document.querySelectorAll('.permission-table tbody tr').length === 5`,
    ),
    'Reduced-motion content is incomplete',
  );
  const reducedShot = await command('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
  });
  await writeFile(`${output}reduced-motion-full.png`, Buffer.from(reducedShot.data, 'base64'));
  await command('Emulation.setEmulatedMedia', { features: [] });
  await command('Emulation.setScriptExecutionDisabled', { value: true });
  await command('Page.navigate', { url: 'http://localhost:3001/' });
  await delay(350);
  assert(
    await evaluate(
      `document.querySelectorAll('.offline-beats li').length === 11 && document.querySelectorAll('.permission-table tbody tr').length === 5 && !!document.querySelector('.workspace-noscript-links') && !!document.querySelector('.faq-noscript') && document.querySelector('.faq-noscript').innerText.length > 100`,
    ),
    'No-JS fallback is incomplete',
  );
  const noJsShot = await command('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
  });
  await writeFile(`${output}no-js-full.png`, Buffer.from(noJsShot.data, 'base64'));
  await command('Emulation.setScriptExecutionDisabled', { value: false });
  assert(!errors.length, `Browser errors: ${JSON.stringify(errors)}`);
  await writeFile(
    `${output}verification.json`,
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        results,
        interactions: [
          'skip-link keyboard order',
          'mobile menu',
          'Escape and focus restoration',
          'demo tab keyboard navigation',
          'workspace tab keyboard navigation',
          'connection simulation odd-order state transitions',
          'student local-client disclosure',
          'sample answer and review',
          'permission matrix role selector',
          'offline story Previous and Next controls',
          'scroll progress line',
          'FAQ expansion',
        ],
        reducedMotion: 'complete content and screenshot captured',
        noJavaScript: 'complete semantic content and screenshot captured',
        linkChecks: checks.length,
        errors,
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      viewportChecks: results.length,
      linkChecks: checks.length,
      interactions: 'passed',
      reducedMotion: 'passed',
      noJavaScript: 'passed',
      browserErrors: errors.length,
      screenshots: 12,
    }),
  );
} finally {
  await command('Page.close').catch(() => {});
  socket.close();
}
