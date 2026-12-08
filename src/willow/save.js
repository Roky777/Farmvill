import {applyCommand, createFarm, repairLocation, validateFarm} from './game.js?v=d84868909e72';

export const PRIMARY='willowbank.market.save';
export const BACKUP=PRIMARY+'.backup';
export const PLAYTEST=PRIMARY+'.playtest';
export const SCHEMA=2;
const CONTENT='1.1.0';
const integer=value=>Number.isSafeInteger(value) && value>=0;
const fail=(code,message)=>Object.assign(new Error(message),{code});

export function createClock(wall=Date.now,mono=()=>performance.now()) {
  let high=wall(), origin=mono();
  return {
    accept(value) {
      const elapsed=Math.max(0,mono()-origin);
      high=Math.max(value,wall(),high+elapsed);
      origin=mono();
    },
    now() {
      this.accept(0);
      return Math.floor(high);
    },
  };
}

export function decode(raw) {
  if (raw===null) return null;
  let save;
  try { save=JSON.parse(raw); } catch { throw fail('invalid','The saved farm could not be read.'); }
  if (!save || !integer(save.schemaVersion)) throw fail('invalid','The saved farm could not be read.');
  if (save.schemaVersion>SCHEMA) throw fail('future','This farm belongs to a newer version of Willowbank.');
  if (save.schemaVersion===1 && save.payload) {
    const defaults=createFarm();
    save.payload={...defaults,...save.payload,
      settings:{...defaults.settings,...save.payload.settings}};
    save.schemaVersion=2;
    save.highWaterMs=save.highWaterMs??save.savedAtMs;
  }
  let valid=false;
  try {
    valid=save.schemaVersion===SCHEMA && integer(save.revision) && save.revision>0 &&
      typeof save.contentVersion==='string' && integer(save.savedAtMs) && integer(save.highWaterMs) && validateFarm(save.payload);
  } catch { /* A malformed payload may have the wrong type at any level. */ }
  if (!valid) throw fail('invalid','The saved farm could not be read.');
  repairLocation(save.payload);
  return save;
}

function openMutex(database) {
  return new Promise((resolve,reject)=>{
    const request=database.open('willowbank-market-mutex',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('lock');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=request.onblocked=()=>reject(fail('storage','Saving is unavailable.'));
  });
}

function locked(db,work) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('lock','readwrite');
    const req=tx.objectStore('lock').get('save');
    let result, error;
    req.onsuccess=()=>{
      try { result=work(); }
      catch (caught) { error=caught; }
    };
    tx.oncomplete=()=>error?reject(error):resolve(result);
    tx.onabort=tx.onerror=()=>reject(fail('storage','Saving is unavailable.'));
  });
}

export class FarmStore {
  constructor(storage,lock,clock=createClock(),{playtest=false}={}) {
    this.storage=storage;
    this.lock=lock;
    this.clock=clock;
    this.playtest=playtest;
    this.primary=playtest?PLAYTEST:PRIMARY;
    this.backup=this.primary+'.backup';
    this.save=null;
    this.raw=null;
  }
  static async open(options) {
    const db=await openMutex(globalThis.indexedDB);
    try {
      const store=new FarmStore(globalThis.localStorage,work=>locked(db,work),undefined,options);
      try {
        store.recovered=(await store.load()).recovered;
        return store;
      } catch (error) {
        if (!error.code) throw error;
        error.store=store;
        throw error;
      }
    } catch (error) {
      if (!error.store) db.close();
      throw error;
    }
  }
  get state() { return this.save?.payload; }
  read() { return this.storage.getItem(this.primary); }

  async load() {
    const result=await this.lock(()=>{
      const raw=this.read(), backup=this.storage.getItem(this.backup);
      let primary, backupSave;
      try { primary=decode(raw); } catch (error) { if (error.code==='future') throw error; }
      try { backupSave=decode(backup); } catch (error) { if (error.code==='future') throw error; }
      if (primary && (!backupSave || primary.revision>=backupSave.revision)) {
        const normalized=JSON.stringify(primary);
        if (JSON.parse(raw).schemaVersion!==SCHEMA) this.storage.setItem(this.primary,normalized);
        return {save:primary,raw:this.read(),recovered:false};
      }
      if (backupSave) {
        const recoveredRaw=JSON.stringify(backupSave);
        this.storage.setItem(this.primary,recoveredRaw);
        return {save:backupSave,raw:recoveredRaw,recovered:true};
      }
      if (raw!==null || backup!==null) throw fail('reset','Choose Restart to clear the unreadable save.');
      const probe=this.primary+'.probe';
      this.storage.setItem(probe,'1');
      this.storage.removeItem(probe);
      return {save:null,raw:null,recovered:false};
    });
    this.raw=result.raw;
    this.save=result.save;
    this.clock.accept(this.save?.highWaterMs??0);
    return result;
  }

  async write(next,expectedRaw=this.raw,timeFloor=0) {
    const stored=await this.lock(()=>{
      if (this.read()!==expectedRaw) throw fail('stale','This farm changed in another tab. Reload to continue.');
      if (!validateFarm(next)) throw fail('invalid','The farm change could not be saved.');
      const now=Math.max(this.clock.now(),this.playtest?timeFloor:0);
      const save={schemaVersion:SCHEMA,revision:(this.save?.revision??0)+1,contentVersion:CONTENT,
        savedAtMs:now,highWaterMs:now,payload:next};
      const raw=JSON.stringify(save);
      if (expectedRaw!==null) this.storage.setItem(this.backup,expectedRaw);
      this.storage.setItem(this.primary,raw);
      return {save,raw};
    });
    this.save=stored.save;
    this.raw=stored.raw;
    if (this.playtest && timeFloor) this.clock.accept(stored.save.highWaterMs);
  }

  async start(look,settings) {
    if (this.save) throw fail('occupied','A farm already exists.');
    await this.write(createFarm(look,settings));
  }

  async command(command,position) {
    if (!this.state) return {ok:false,message:'Open a farm first.'};
    const expectedRaw=this.raw;
    const next=structuredClone(this.state);
    const now=this.clock.now();
    if (position) {
      const moved=applyCommand(next,{type:'move',player:position},now);
      if (!moved.ok) return moved;
    }
    const result=applyCommand(next,command,now);
    if (result.ok) await this.write(next,expectedRaw);
    return result;
  }

  async checkWritable() {
    await this.lock(()=>{
      if (this.read()!==this.raw) throw fail('stale','This farm changed in another tab. Reload to continue.');
      const probe=this.primary+'.probe';
      this.storage.setItem(probe,'1');
      this.storage.removeItem(probe);
    });
  }

  async restart(corrupt=false) {
    await this.lock(()=>{
      const raw=this.read();
      if (!corrupt && raw!==this.raw) throw fail('stale','This farm changed in another tab. Reload to continue.');
      if (corrupt) {
        for (const key of [this.primary,this.backup]) {
          let verified;
          try { verified=decode(this.storage.getItem(key)); }
          catch (error) { if (error.code==='future') throw error; }
          if (verified) throw fail('stale','A farm is available. Reload to continue.');
        }
      }
      this.storage.removeItem(this.backup);
      this.storage.removeItem(this.primary);
    });
    this.raw=null;
    this.save=null;
  }
}
