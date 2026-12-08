export const cabinView={x:0,y:0,width:1000,height:562.5};
export const cabinStart={x:303,y:272,facing:'south'};
export const cabinDoor={x:495,y:454,facing:'north'};
export const cabinPillow={x:201,y:116};
export const wakeDuration=1080;
export const cabinFarmerScale=1.10;
export const inCabin=s=>s.wake||s.indoors===true;

export function cabinCamera(room,aspect) {
  const width=Math.min(cabinView.width,cabinView.height*aspect);
  const height=width/aspect;
  const {x,y}=room;
  const centerX=Math.max(x-width*.33,Math.min(x+width*.33,500));
  const centerY=Math.max(y-height*.33,Math.min(y+height*.33,320));
  return {width,height,x:Math.max(0,Math.min(cabinView.width-width,centerX-width/2)),
    y:Math.max(0,Math.min(cabinView.height-height,centerY-height/2,y-150))};
}
export function morningCamera(room,aspect,progress) {
  const blend=progress*progress*(3-2*progress);
  return cabinCamera({
    x:cabinPillow.x+(room.x-cabinPillow.x)*blend,
    y:cabinPillow.y+(room.y-cabinPillow.y)*blend,
  },aspect);
}

export const cabinFixtures=[
  {id:'bed',name:'Bed',x:299,y:266,hit:[.128,.11,.267,.49]},
  {id:'window',name:'Window',x:350,y:183,hit:[.275,.064,.439,.223]},
  {id:'chest',name:'Chest',x:750,y:207,hit:[.699,.174,.806,.325]},
  {id:'door',name:'Go outside',...cabinDoor,hit:[.42,.82,.57,.97]},
];

const furniture=[
  [.115,.23,.266,.492], [.447,.19,.598,.32], [.698,.20,.805,.326],
  [.796,.212,.875,.33], [.785,.373,.89,.556], [.777,.626,.894,.809],
  [.094,.448,.18,.59], [.094,.623,.226,.823],
];

export function cabinWalkable(x,y) {
  if (!Number.isFinite(x)||!Number.isFinite(y)) return false;
  const fx=x/cabinView.width, fy=y/cabinView.height;
  const left=.126-(fy-.30)*.064;
  return fy>=.30 && fy<=.839 && fx>left && fx<.994-left &&
    !furniture.some(([l,t,r,b])=>fx>l-.007&&fx<r+.007&&fy>t-.004&&fy<b+.009);
}
export const cabinDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function closeFixture(player) {
  return cabinFixtures.filter(f=>cabinDistance(player,f)<49)
    .sort((a,b)=>cabinDistance(player,a)-cabinDistance(player,b))[0];
}
export function tappedFixture({x,y}) {
  const fx=x/cabinView.width,fy=y/cabinView.height;
  return cabinFixtures.find(({hit:[l,t,r,b]})=>fx>=l&&fx<=r&&fy>=t&&fy<=b);
}
