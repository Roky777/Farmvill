const directory=new URL('../../assets/willow/',import.meta.url);
const sourceVersion=new URL(import.meta.url).search;
export const paintedProps=Object.fromEntries(
  'house coop barn shop emptyMira miraStall closedPip pipStall workshop fountain flowerStall bridge riverSign groveArch blossomSign picnicTable'
    .split(' ').map(id=>[id,'storybook-'+id]),
);
export const artURL=(id,extension='png')=>{
  const url=new URL((paintedProps[id]??id)+'.'+extension,directory);
  url.search=sourceVersion;
  return url.href;
};
export const coreImages=('house coop south north east west wheat carrot seed pot soil wet board can bag bouquet shrub fence '+
  'alder youngBlossom riverGrass oatGrass dreamOak dreamWillow dreamCherry peachTree hydrangea flowerbox mossRock blossomFence '+
  'clover poppies lupines buttercups dreamGrass dreamGrassAlt mintFescue pinkMeadow creekPebbles freshFern freshTurf springPetals').split(' ');
export const baseTerrain=['cover','storybook-farm'];
const chapterArt={
  2:'chicken egg bread oven feed bench chickenHappy chickenFeedPose',
  3:'strawberry berry jam wood reed sunnyfish stripefin pebblefish lantern workbench jamPot acorn',
  4:'blueberry barn milk cow cowHappy cowFeedPose cheese apple arch dairy gardenSign flowerStall picnicTable',
  5:'pumpkin sunflower pennant bell',
};
const groups={
  village:'shop miraStall pipStall workshop fountain mira pip dev emptyMira closedPip riverSign groveArch',
  river:'bridge lumi blossomSign',
  orchard:'picnicTable',grove:'',
};
const stages={1:['wheat','carrot'],3:['strawberry'],4:['blueberry'],5:['pumpkin','sunflower']};
const directions=['north','south','east','west'];
const split=(text='')=>text.split(' ').filter(Boolean);
const assetError=()=>Object.assign(Error('Willowbank’s pictures could not load. Try again when your connection is ready.'),{code:'asset'});

export class Art {
  constructor() { this.images=new Map(); }
  load(id,ext='png') {
    if (this.images.has(id)) return this.images.get(id);
    const image=new Image();
    image.decoding='async';
    const ready=new Promise((resolve,reject)=>{
      image.onload=()=>resolve();
      image.onerror=reject;
      image.src=artURL(id,ext);
    }).then(async()=>{
      if (image.decode) await image.decode();
      return image;
    }).catch(()=>{
      this.images.delete(id);
      return null;
    });
    const entry={image:null,ready};
    this.images.set(id,entry);
    ready.then(decoded=>{entry.image=decoded;});
    return entry;
  }
  get(id) { return this.images.get(id)?.image??null; }
  async require(pngs=[],terrain=[]) {
    const images=await Promise.all([
      ...pngs.map(id=>this.load(id).ready),
      ...terrain.map(id=>this.load(id,'webp').ready),
    ]);
    if (images.includes(null)) throw assetError();
  }
  title() {
    return this.require(['wheat','south','south1','south2'],['cover']);
  }
  chapter(chapter) {
    const sprites=[];
    for (let i=1;i<=chapter;i++) {
      sprites.push(...split(chapterArt[i]));
      for (const crop of stages[i]??[]) sprites.push(crop+'Seed',crop+'0',crop+'1',crop+'2');
    }
    return this.require(sprites);
  }
  region(id) {
    return this.require(split(groups[id]),['storybook-'+id]);
  }
  look(look={hair:0}) {
    const id=look.hair;
    return this.require(['willow-walk'+id,...(id?directions.map(direction=>direction+id):[])]);
  }
  scene(id,chapter,look) {
    return Promise.all([
      this.require(coreImages),
      this.look(look),
      this.chapter(chapter),
      this.region(id),
    ]);
  }
}
