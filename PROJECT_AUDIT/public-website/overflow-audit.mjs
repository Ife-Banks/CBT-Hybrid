const target = await (
  await fetch('http://127.0.0.1:9226/json/new?about:blank', { method: 'PUT' })
).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let n = 0;
const pending = new Map();
ws.addEventListener('message', ({ data }) => {
  const x = JSON.parse(data);
  if (x.id) {
    const p = pending.get(x.id);
    pending.delete(x.id);
    p?.(x.result);
  }
});
const c = (method, params = {}) =>
  new Promise((r) => {
    const id = ++n;
    pending.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
const e = async (expression) =>
  (await c('Runtime.evaluate', { expression, returnByValue: true })).result.value;
await c('Page.enable');
await c('Emulation.setDeviceMetricsOverride', {
  width: 320,
  height: 860,
  deviceScaleFactor: 1,
  mobile: false,
});
await c('Page.navigate', { url: 'http://localhost:3001/' });
await new Promise((r) => setTimeout(r, 1500));
console.log(
  JSON.stringify(
    await e(
      `(() => ({root:document.documentElement.scrollWidth, body:document.body.scrollWidth, elems:[...document.querySelectorAll('body *')].map(x=>{let r=x.getBoundingClientRect(),s=getComputedStyle(x); return {tag:x.tagName,cls:typeof x.className==='string'?x.className:'',text:(x.innerText||'').slice(0,45),left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),overflow:s.overflowX}}).filter(x=>x.right>321&&x.width>0&&!x.cls.includes('workspace-options')&&!x.cls.includes('workspace-detail')).sort((a,b)=>b.right-a.right).slice(0,20)}))()`,
    ),
    null,
    2,
  ),
);
await c('Page.close');
ws.close();
