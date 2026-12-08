import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Art} from '../src/willow/art.js';
import {Camera,worldPoint} from '../src/willow/engine.js';

test('an area remains pending until its critical sprite has decoded; failed art retries',async()=>{
  const original=globalThis.Image;
  let finishDecode;
  let stallFailures=1;
  const deferred=new Promise(resolve=>{finishDecode=resolve;});
  globalThis.Image=class {
    set src(value) {
      this.url=value;
      queueMicrotask(()=>{
        if (value.includes('miraStall.png') && stallFailures>0) {
          stallFailures--;
          this.onerror();
        } else this.onload();
      });
    }
    decode() { return this.url.includes('miraStall.png')?deferred:Promise.resolve(); }
  };
  try {
    const art=new Art();
    await assert.rejects(art.region('village'),{code:'asset'});
    assert.equal(art.get('miraStall'),null);
    let ready=false;
    const retry=art.region('village').then(()=>{ready=true;});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(ready,false);
    assert.equal(art.get('miraStall'),null);
    finishDecode();
    await retry;
    assert.ok(art.get('miraStall'));
  } finally { globalThis.Image=original; }
});

test('loading progress advances only after a picture decodes',async()=>{
  const original=globalThis.Image;
  let finishDecode;
  const pending=new Promise(resolve=>{finishDecode=resolve;});
  globalThis.Image=class {
    set src(value) {
      this.url=value;
      queueMicrotask(()=>this.onload());
    }
    decode() { return this.url.includes('wheat.png')?pending:Promise.resolve(); }
  };
  try {
    let decoded=0;
    const art=new Art();
    const ready=art.require(['wheat','bag'],[],()=>{decoded++;});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(decoded,1);
    assert.ok(art.get('bag'));
    assert.equal(art.get('wheat'),null);
    finishDecode();
    await ready;
    assert.equal(decoded,2);
    assert.ok(art.get('wheat'));
  } finally { globalThis.Image=original; }
});

test('touch maps to the fixed landscape camera through the letterboxed canvas',()=>{
  const camera=new Camera();
  camera.update({mapId:'farm',x:780,y:450,facing:'north'},true);
  const canvas={getBoundingClientRect:()=>({left:20,top:10,width:640,height:360})};
  assert.deepEqual(worldPoint(canvas,camera,{clientX:340,clientY:190}),
    {x:camera.x+480,y:camera.y+270});
  assert.deepEqual([camera.width,camera.height],[960,540]);
});
