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
socket.addEventListener('message', ({ data }) => {
  const event = JSON.parse(data);
  if (!event.id) return;
  const task = pending.get(event.id);
  pending.delete(event.id);
  if (event.error) task?.reject(new Error(JSON.stringify(event.error)));
  else task?.resolve(event.result);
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
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}
await command('Page.enable');
await command('Runtime.enable');
await command('Emulation.setDeviceMetricsOverride', {
  width: 390,
  height: 844,
  deviceScaleFactor: 1,
  mobile: false,
});
await command('Page.navigate', { url: 'http://localhost:3001/features' });
await new Promise((resolve) => setTimeout(resolve, 1800));
const report = await evaluate(
  `(() => [...document.querySelectorAll('main *,.public-footer *')].map(e => { const s=getComputedStyle(e), r=e.getBoundingClientRect(); return {tag:e.tagName, cls:typeof e.className==='string'?e.className:'', text:e.innerText?.trim().replace(/\\s+/g,' ').slice(0,70), size:parseFloat(s.fontSize), display:s.display, width:Math.round(r.width),height:Math.round(r.height)}; }).filter(x=>x.text&&x.width&&x.height&&x.display!=='none'&&x.size<14).sort((a,b)=>a.size-b.size))()`,
);
console.log(
  JSON.stringify(
    {
      count: report.length,
      smallest: report[0]?.size,
      sizes: [...new Set(report.map((x) => x.size))].sort((a, b) => a - b),
      small: report.filter((x) => x.size < 12),
    },
    null,
    2,
  ),
);
await command('Page.close');
socket.close();
