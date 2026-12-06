import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Art} from '../src/willow/art.js';
import {Camera,viewportFor,worldPoint} from '../src/willow/engine.js';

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

test('mobile viewports preserve the canvas aspect ratio and point mapping after rotation',()=>{
  const camera=new Camera(), portrait=viewportFor(390,844);
  assert.ok(portrait.width<portrait.height);
  assert.ok(Math.abs(portrait.width/portrait.height-390/844)<1e-10);
  camera.resize(portrait);
  camera.update({mapId:'farm',x:780,y:450,facing:'north'},true);
  const canvas={getBoundingClientRect:()=>({left:5,top:10,width:390,height:844})};
  assert.deepEqual(worldPoint(canvas,camera,{clientX:200,clientY:432}),
    {x:camera.x+portrait.width/2,y:camera.y+portrait.height/2});
  camera.resize(viewportFor(844,390));
  assert.equal(camera.mapId,null);
  assert.deepEqual([camera.width,camera.height],[960,540]);
});
