// Map tile coordinates. Clearings and trail setbacks still take precedence.
export const meadows=[
  {x:87,y:257,rx:7,ry:5}, {x:105,y:260,rx:8,ry:5}, {x:110,y:242,rx:8,ry:7},
  {x:99,y:234,rx:7,ry:8}, {x:133,y:252,rx:9,ry:5}, {x:151,y:260,rx:8,ry:5},
  {x:109,y:281,rx:19,ry:13,tall:true}, {x:164,y:218,rx:20,ry:12,tall:true},
  {x:198,y:196,rx:13,ry:10}, {x:76,y:152,rx:12,ry:8},
  {x:204,y:109,rx:15,ry:9,tall:true}, {x:382,y:145,rx:14,ry:10},
  {x:409,y:149,rx:15,ry:10,tall:true}, {x:443,y:269,rx:17,ry:11,tall:true},
];

export const junglePockets=[
  {x:82,y:247,rx:12,ry:10}, {x:104,y:225,rx:17,ry:9},
  {x:105,y:273,rx:13,ry:9}, {x:146,y:245,rx:13,ry:8},
  {x:178,y:190,rx:20,ry:16}, {x:204,y:157,rx:18,ry:22},
  {x:78,y:169,rx:24,ry:21}, {x:381,y:142,rx:24,ry:23},
];

export function insidePatch(x,y,{x:cx,y:cy,rx,ry},margin=0) {
  return ((x-cx)/(rx+margin))**2+((y-cy)/(ry+margin))**2<1;
}

export const jungleAt=(x,y,region)=>region===1||junglePockets.some(patch=>insidePatch(x,y,patch));

export const groundColors=['#568842','#346c50','#498253','#738f42'];
const smooth=t=>t*t*(3-2*t);
const clamp01=t=>Math.max(0,Math.min(1,t));

// Curved, world-space ribbons give adjacent slopes the same sun and shadow,
// even when they are rendered by different terrain chunks.
export function slopeLight(x,y) {
  const crest=y-x*.29+Math.sin(x/235)*57+Math.sin(x/489+y/381)*80;
  return smooth(clamp01((Math.sin(crest/72)+.28)/1.04));
}

export function meadowCoverage(x,y,patches=meadows) {
  let coverage=0;
  for (const {x:cx,y:cy,rx,ry,tall} of patches) {
    const px=(x-cx)/rx,py=(y-cy)/ry;
    const radius=px*px+py*py;
    coverage=Math.max(coverage,smooth(clamp01((1-radius)/.55))*(tall?.99:.9));
  }
  return coverage;
}
