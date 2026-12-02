// Diagnostic stub: import game modules in node with a fake DOM to surface runtime errors.
const log = [];
const ctxStub = new Proxy({}, {
  get(t, k) {
    if (k === 'canvas') return canvasStub;
    if (['measureText'].includes(k)) return () => ({ width: 10 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
    if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
    return typeof k === 'string' ? () => {} : undefined;
  },
  set() { return true; },
});
const canvasStub = { width: 1280, height: 720, getContext: () => ctxStub, style: {}, addEventListener() {}, toDataURL: () => 'data:' };
globalThis.document = {
  getElementById: () => canvasStub,
  createElement: () => ({ ...canvasStub, getContext: () => ctxStub, width: 0, height: 0, style: {} }),
  body: { appendChild() {}, addEventListener() {} },
  addEventListener() {},
  hidden: false,
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.location = { search: '', href: 'http://x/' };
globalThis.requestAnimationFrame = () => 1;
globalThis.AudioContext = class { constructor(){} createOscillator(){return{connect(){},start(){},stop(){},frequency:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}},type:'',gain:0}} createGain(){return{connect(){},gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},disconnect(){}}} createBuffer(){return{getChannelData:()=>new Float32Array(100)}} createBufferSource(){return{connect(){},start(){},stop(){},buffer:null}} get destination(){return{}} get currentTime(){return 0} resume(){return Promise.resolve()} close(){return Promise.resolve()} };
process.on('uncaughtException', e => { console.error('UNCAUGHT', e); process.exit(1); });
try {
  const q = process.argv[2] || 'title';
  const mod = await import('./game/src/shots.js');
  console.log('modules loaded ok; runShot =', typeof mod.runShot);
  await mod.runShot(q, 7);
  console.log('runShot(' + q + ') OK');
} catch (e) {
  console.error('ERROR:', e && e.stack || e);
  process.exit(1);
}
