import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {advanceWalkDistance,strideLength,walkFacings,walkFrame} from '../src/willow/avatar-motion.js';
import {coreImages,paintedProps,artFile} from '../src/willow/art.js';
import {scenery} from '../src/willow/scenery.js';

test('the four-direction walk atlas advances by traveled distance, and every hairstyle has its own full sheet',()=>{
  const midway=advanceWalkDistance(0,{x:5,y:5},{x:8,y:9});
  assert.equal(midway,5);
  assert.equal(advanceWalkDistance(midway,{x:8,y:9},{x:8,y:9}),midway);
  for (const [row,facing] of walkFacings.entries()) {
    assert.deepEqual([0,1,2,3].map(n=>walkFrame(facing,n*strideLength/4)),
      [0,1,2,3].map(column=>({row,column})));
    assert.deepEqual(walkFrame(facing,strideLength),{column:0,row});
  }
  const sheets=[0,1,2].map(hair=>readFileSync(new URL('../assets/willow/'+artFile('willow-walk'+hair)+'.png',import.meta.url)));
  for (const sheet of sheets) {
    assert.equal(sheet.subarray(1,4).toString(),'PNG');
    assert.deepEqual([sheet.readUInt32BE(16),sheet.readUInt32BE(20)],[384,448]);
    assert.equal(sheet.readUInt8(25),6,'rgba sheet retains transparency');
  }
  assert.ok(!sheets[0].equals(sheets[1]) && !sheets[1].equals(sheets[2]));
});

test('every planned meadow, landmark, and paint texture ships with the game',()=>{
  for (const [area,{patches,trees}] of Object.entries(scenery)) {
    assert.ok(existsSync(new URL('../assets/willow/sprout-'+area+'.webp',import.meta.url)));
    assert.ok(patches.some(p=>p.kind==='flower') && patches.some(p=>p.kind==='grass'));
    for (const sprite of [...patches,...trees]) assert.ok(coreImages.includes(sprite.id),area+'/'+sprite.id);
  }
});

test('the five painted area plates and original architecture are shipped locally',()=>{
  const art=new URL('../assets/willow/',import.meta.url);
  for (const area of ['farm','village','river','grove','orchard']) {
    const plate=readFileSync(new URL('sprout-'+area+'.webp',art));
    assert.equal(plate.subarray(8,12).toString(),'WEBP',area);
  }
  for (const id of Object.values(paintedProps)) {
    const sprite=readFileSync(new URL(id+'.png',art));
    assert.equal(sprite.subarray(1,4).toString(),'PNG',id);
    assert.equal(sprite.readUInt8(25),6,id+' has transparent surroundings');
  }
});
