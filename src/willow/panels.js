import {crops,items,recipes,species,milestones,villagers,decor} from './content.js?v=e8ea2ee6b74e';
import {maps,nodes} from './maps.js?v=e8ea2ee6b74e';
import {artURL} from './art.js?v=e8ea2ee6b74e';
import {
  availableQuests, canRing, canSkip, count, cyclePhase, DEFAULT_LOOK, has, plotPhase, recoverySeed, selectedGoal,
} from './game.js?v=e8ea2ee6b74e';

export function el(tag,attrs={},...children) {
  const node=document.createElement(tag);
  for (const [key,value] of Object.entries(attrs)) {
    if (value===undefined || value===null || value===false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(),value);
    else if (key==='class') node.className=value;
    else node.setAttribute(key,value===true?'':String(value));
  }
  node.append(...children.flat(Infinity).filter(value=>value!==null && value!==undefined && value!==false));
  return node;
}
export const button=(name,fn,{primary=false,disabled=false,className='',...attrs}={})=>
  el('button',{type:'button',class:[primary?'primary':'',className].join(' '),disabled,onClick:fn,...attrs},name);
const p=(text)=>el('p',{},text);
const actions=(...children)=>el('div',{class:'actions'},children);
const card=(...children)=>el('article',{class:'card'},children);
const cards=(children,grid=false)=>el('div',{class:grid?'cards grid':'cards'},children);
export function itemIcon(id,describe=false) {
  const filename={chickenFeed:'feedbag',cowFeed:'feedbag'}[id]??items[id]?.icon??id;
  return el('img',{src:artURL(filename),alt:describe?(items[id]?.name??id):'',decoding:'async',
    onError:event=>{event.currentTarget.hidden=true;}});
}
export const remaining=(due,now)=>due<=now?'Ready':due-now<60_000?'Under 1 min':Math.ceil((due-now)/60_000)+' min';
const timeLabel=(due,now)=>el('span',{'data-due':due},remaining(due,now));

export class Panels {
  constructor(app) { this.app=app; }
  get s() { return this.app.state; }
  get now() { return this.app.now(); }
  cmd(command,then) { return this.app.run(command,{then}); }
  open(type,data) { this.app.show(type,data); }
  pin(id) { this.cmd({type:'pin',id},()=>this.app.close()); }
  requirements(needs) {
    return el('div',{class:'requirements'},Object.entries(needs).map(([id,n])=>{
      const owned=count(this.s,id), source=this.app.source(id);
      const info=[itemIcon(id),el('span',{},owned+' / '+n+' '+items[id].name)];
      return source && owned<n ?
        el('button',{type:'button',class:'amount missing',title:'Pin '+nodes[source]?.name,onClick:()=>this.pin(source)},info) :
        el('span',{class:owned<n?'amount missing':'amount'},info);
    }));
  }
  render(type,data) {
    switch (type) {
      case 'look': return this.look(data);
      case 'pause': return this.pause();
      case 'settings': return this.settings();
      case 'help': return this.help();
      case 'bag': return this.bag();
      case 'journal': return this.journal(data.page);
      case 'target': return this.target(data.id);
      case 'seeds': return this.seeds(data);
      case 'shop': return this.shop(data);
      case 'confirm': return [data.title,[p(data.text),actions(button(data.label??'Confirm',data.confirm,{primary:true}),
        button('Back',data.back??(()=>this.app.close()))) ]];
      case 'save': return this.saveIssue(data);
      case 'decor': return this.decorations(data);
      case 'credits': return ['Market Day',[p('Your farm helped Willowbank’s market grow. Thank you for playing!'),
        p('Keep tending your farm, filling baskets, and exploring Willowbank.'),actions(button('Keep playing',()=>this.app.close(),{primary:true}))]];
      default: return ['Willowbank',[]];
    }
  }

  look(data) {
    const edit=data.edit??false, look=data.look??{...(this.s?.look??DEFAULT_LOOK)};
    const image=this.app.renderer.avatar('south',look);
    const update=(key,value)=>this.open('look',{edit,look:{...look,[key]:value}});
    const palette=(key,labels,colors)=>actions(labels.map((label,i)=>button(colors?'':label,()=>update(key,i),{
      className:(colors?'swatch '+key:'')+(look[key]===i?' selected':''),'aria-label':label,'aria-pressed':String(look[key]===i),
      ...(colors?{style:'background-color:'+colors[i]}:{}),
    })));
    return [edit?'Your farm look':'Choose your look',[
      el('div',{class:'look-grid'},el('div',{class:'look-preview'},el('img',{src:image?.toDataURL()??artURL('south'),alt:'Your farmer'})),
        el('div',{class:'cards'},p('Hair'),palette('hair',['Hat','Crop','Bun']),p('Skin tone'),
          palette('skin',['Light','Warm','Tan','Deep'],['#fbd2a6','#e59f6f','#aa684b','#704536']),p('Shirt color'),
          palette('shirt',['Green','Lavender','Teal','Coral'],['#76a73a','#9687b1','#70a495','#be634b']))),
      actions(button(edit?'Save look':'Let’s go',()=>edit?this.cmd({type:'look',look},()=>this.app.close()):this.app.newFarm(look),{primary:true}),
        !edit && button('Skip',()=>this.app.newFarm(DEFAULT_LOOK))),
    ]];
  }
  pause() {
    return ['Take a break',[
      actions(button('Resume',()=>this.app.close(),{primary:true}),
        button('Return Home',()=>this.cmd({type:'home'},()=>{this.app.resetPosition();this.app.close();})),
        button('Settings',()=>this.open('settings')),button('Controls',()=>this.open('help')),
        this.app.focus?.id==='house' && button('Change look',()=>this.open('look',{edit:true})),
        this.s.flags.restored && button('Credits',()=>this.open('credits')),button('Title screen',()=>this.app.toTitle())),
      p(this.app.blockedMessage??'Farm saved on this device.'),
    ]];
  }
  settings() {
    const draft={...(this.s?.settings??this.app.preferences)};
    const change=(name,value)=>{draft[name]=value;};
    const slider=(id,label)=>el('label',{class:'field'},label,el('input',{
      type:'range',min:0,max:1,step:.05,value:draft[id],onInput:e=>change(id,Number(e.currentTarget.value)),
    }));
    const toggle=(id,label)=>el('label',{class:'field'},label,el('input',{
      type:'checkbox',checked:draft[id],onChange:e=>change(id,e.currentTarget.checked),
    }));
    return ['Settings',[
      slider('music','Music'),slider('effects','Sound effects'),toggle('reduced','Reduced motion'),
      toggle('assist','Longer fishing window'),toggle('help','Show tutorial hints'),
      actions(button('Apply',()=>this.app.changeSettings(draft),{primary:true}),
        this.s && button('Restart farm',()=>this.open('confirm',{title:'Restart your farm?',
          text:'Restarting clears the farm saved on this device.',label:'Review restart',confirm:()=>this.open('confirm',{
            title:'Clear this farm?',text:'All progress, coins, and decorations in this farm will be erased.',
            label:'Clear farm',confirm:()=>this.app.restart(false),
          })}),{className:'danger'})),
      p(this.app.blockedMessage??(this.s?'Farm saved on this device.':'This device keeps one farm.')),
    ]];
  }
  help() {
    return ['How to play',[
      p('Move with the joystick, arrow keys, or WASD. Walk near something to see an action.'),
      p('Tap the gold button or the thing you want to use. On a keyboard, press E or Space to act. Press Q to switch between nearby things.'),
      p('Press J for the journal, I for the bag, and Escape to close a card or take a break.'),
      actions(button('Got it',()=>this.app.close(),{primary:true})),
    ]];
  }
  target(id) {
    const n=nodes[id];
    if (!n) return ['Nearby',[p('Walk closer to an object.')]];
    if (n.type==='plot') return this.plot(n);
    if (n.type==='animal') return this.animal(n);
    if (n.type==='station') return this.station(n);
    if (n.type==='feed') return this.feed(n);
    if (n.type==='npc' || n.type==='board') return this.market(n);
    if (n.type==='sign') {
      const seed=recoverySeed(this.s);
      return [n.name,[p(this.s.flags.flower?'Make a little space for your favorite things.':'There’s a flower pot here for your farm.'),
        actions(!this.s.flags.flower && button('Take flower pot',()=>this.cmd({type:'gift',target:id}),{primary:true}),
          seed && button('Take '+crops[seed].name.toLowerCase()+' seed',()=>this.cmd({type:'recovery',target:id})),
          button('Decorate',()=>this.open('decor',{})))]];
    }
        if (n.type==='house') return [n.name,[p('Make Willow Farm your own.'),
      actions(button('Change look',()=>this.open('look',{edit:true}),{primary:true}),button('Decorate',()=>this.open('decor',{})))]];
    if (n.type==='annex') return [n.name,[p(this.s.flags.annex?'The annex is ready for decorations.':'Open a second decorating space for 90 coins.'),
      actions(this.s.flags.annex?button('Decorate',()=>this.open('decor',{}),{primary:true}):
        button('Open annex · 90 coins',()=>this.cmd({type:'annex',target:id}),{primary:true,disabled:this.s.coins<90}),
        !this.s.flags.annex && this.s.coins<90 && p('Need '+(90-this.s.coins)+' more coins.'))]];
    if (n.type==='gather') return [n.name,[p('Growing back · '),timeLabel(this.s.gather[id]??0,this.now)]];
    if (n.type==='bell') return [n.name,[p(this.s.flags.restored?'The market is open.':canRing(this.s)?'The village is ready!':'Fill the three Market Day baskets first.'),
      actions(canRing(this.s) && button('Ring the bell',()=>this.app.ring(),{primary:true}))]];
    return [n.name,[p('Water bubbles over the warm stone.')]];
  }
  plot(n) {
    const plot=this.s.plots[n.id], phase=plotPhase(plot,this.now), crop=crops[plot?.crop??this.s.selectedCrop];
    const segment=Object.values(nodes).filter(p=>p.type==='plot' && p.row===n.row && p.chapter<=this.s.chapter);
    const eligible=(phase,limit)=>Math.min(segment.filter(p=>plotPhase(this.s.plots[p.id],this.now)===phase).length,limit);
    const batch=(kind,name,amount)=>this.open('confirm',{title:name,
      text:(kind==='plantRow'?'Use '+amount+' '+crop.name.toLowerCase()+' seeds to plant ':'Water ')+amount+' plots, from left to right.',
      confirm:()=>this.cmd({type:kind,crop:crop.id,target:n.id,confirmed:true},()=>this.open('target',{id:n.id})),
      back:()=>this.open('target',{id:n.id})});
    const plantCount=eligible('empty',count(this.s,crop.seed)), waterCount=eligible('dry',4);
    return [phase==='empty'?'Tilled soil':crop.name,[
      phase==='growing'?actions(p('Growing ·'),timeLabel(plot.readyAt,this.now)):p({empty:'Pick a seed to plant.',dry:'This plot needs water.',ready:'Your crop is ready to harvest.'}[phase]),
      actions(phase==='empty'?button('Choose seeds',()=>this.open('seeds',{target:n.id}),{primary:true}):
        phase==='growing'?null:button(phase==='dry'?'Water':'Harvest',()=>this.app.act(n),{primary:true}),
        phase==='dry' && button('Cancel plant',()=>this.cmd({type:'cancelPlant',target:n.id})),
        this.s.chapter>=3 && plantCount>0 && button('Plant row',()=>batch('plantRow','Plant row',plantCount)),
        this.s.chapter>=3 && waterCount>0 && button('Water row',()=>batch('waterRow','Water row',waterCount))),
    ]];
  }
  square(id,quantity,onClick=null,{label=items[id]?.name,selected=false,actionLabel=label}={}) {
    const content=[itemIcon(id),el('span',{class:'square-label'},label),
      quantity!==null && el('span',{class:'square-count','aria-hidden':'true'},quantity)];
    const attrs={class:'bag-square'+(selected?' equipped':''),'aria-label':quantity===null?actionLabel:actionLabel+', '+quantity};
    return onClick?el('button',{...attrs,type:'button',onClick},content):el('div',{...attrs,role:'group'},content);
  }

  seeds(data) {
    const owned=Object.values(crops).filter(crop=>crop.chapter<=this.s.chapter && count(this.s,crop.seed));
    return [data.target?'Plant a seed':'Choose a seed',[
      owned.length
        ? el('div',{class:'bag-grid'},owned.map(crop=>this.square(crop.seed,count(this.s,crop.seed),()=>{
          this.cmd(data.target?{type:'plant',target:data.target,crop:crop.id,equip:true}:
            {type:'select',crop:crop.id},()=>this.app.close());
        },{label:crop.name,selected:this.s.selectedCrop===crop.id,actionLabel:(data.target?'Plant ':'Choose ')+crop.name})))
        : p('Visit the farm sign for a free seed.'),
      !owned.length && button('Show me where',()=>this.pin('sign'),{primary:true}),
    ]];
  }

  bag() {
    const atHome=this.app.player.mapId==='farm';
    const owned=Object.entries(items).filter(([id])=>count(this.s,id)>0)
      .sort(([,a],[,b])=>['Seeds','Crops','Goods','Gathered','Decor'].indexOf(a.group)-['Seeds','Crops','Goods','Gathered','Decor'].indexOf(b.group));
    const squares=owned.map(([id,item])=>{
      const crop=Object.values(crops).find(crop=>crop.seed===id && crop.chapter<=this.s.chapter);
      const canPlace=atHome && item.group==='Decor';
      const tap=crop?()=>this.cmd({type:'select',crop:crop.id},()=>this.app.close()):
        canPlace?()=>this.app.beginDecoration({item:id,rotation:0}):null;
      return this.square(id,count(this.s,id),tap,{
        selected:!!crop && crop.id===this.s.selectedCrop,
        actionLabel:crop?'Choose '+item.name:canPlace?'Place '+item.name:item.name,
      });
    });
    return ['My bag',[
      squares.length?el('div',{class:'bag-grid'},squares):p('Your bag is empty.'),
      owned.some(([,item])=>item.group==='Seeds') && el('p',{class:'bag-hint'},'Tap a seed to choose what to plant.'),
      atHome && this.s.decorations.length>0 && button('Move or store decorations',()=>this.open('decor',{})),
    ]];
  }
  animal(n) {
    const speciesInfo=species[n.species], residents=Object.entries(this.s.animals).filter(([,a])=>a.species===n.species);
    const build=residents.map(([id,a],i)=>{
      const phase=cyclePhase(a,this.now);
      return card(el('div',{class:'card-top'},itemIcon(a.species),el('div',{},el('h3',{},speciesInfo.name+' '+(i+1)),
        phase==='running'?timeLabel(a.readyAt,this.now):p(phase==='ready'?'Ready to collect':'Ready to feed'))),
      actions(phase!=='running' && button(phase==='ready'?'Collect '+items[speciesInfo.product].name.toLowerCase():'Feed',
        ()=>this.cmd({type:phase==='ready'?'collectAnimal':'feed',target:n.id,animal:id}),
        {primary:true,disabled:phase==='idle'&&!count(this.s,speciesInfo.feed)}),
        button('Pet',()=>this.app.pet(n,i))));
    });
    return [n.name,[cards(build),p(count(this.s,speciesInfo.feed)+' '+items[speciesInfo.feed].name.toLowerCase()+' available.'),
      actions(!count(this.s,speciesInfo.feed) && button('Pin Feed Bin',()=>this.pin('feed')),
        residents.length<2 && button('Add '+speciesInfo.name.toLowerCase()+' · '+speciesInfo.cost+' coins',
          ()=>this.cmd({type:'buyAnimal',target:n.id}),{disabled:this.s.coins<speciesInfo.cost}))]];
  }
  feed(n) {
    return [n.name,[cards(Object.entries(species).filter(([,a])=>a.chapter<=this.s.chapter).map(([id,a])=>{
      const scoop=!count(this.s,a.feed) && Object.values(this.s.animals).filter(animal=>animal.species===id).every(animal=>!animal.readyAt)
        && (this.s.scoops[id]??0)<=this.now;
      return card(el('h3',{},items[a.feed].name),this.requirements({[a.input]:1}),
        actions(button('Make 2',()=>this.cmd({type:'makeFeed',target:n.id,species:id}),{primary:true,disabled:!count(this.s,a.input)}),
          button('Buy 1 · '+a.fee+' coins',()=>this.cmd({type:'buyFeed',target:n.id,species:id}),{disabled:this.s.coins<a.fee}),
          scoop && button('Spare scoop',()=>this.cmd({type:'spareFeed',target:n.id,species:id}))));
    }))]];
  }
  station(n) {
    const job=this.s.jobs[n.id], phase=cyclePhase(job,this.now);
    if (job) {
      const recipe=recipes[job.recipe];
      return [n.name,[el('div',{class:'card-top'},itemIcon(recipe.output),el('h3',{},recipe.name)),
        timeLabel(job.readyAt,this.now),
        actions(phase==='ready'?button('Collect',()=>this.cmd({type:'collectJob',target:n.id}),{primary:true}):
          button('Cancel job',()=>this.open('confirm',{title:'Cancel '+recipe.name+'?',text:'Your exact ingredients will go back to your bag.',
            confirm:()=>this.cmd({type:'cancelJob',target:n.id,confirmed:true},()=>this.open('target',{id:n.id})),
            back:()=>this.open('target',{id:n.id})}))) ]];
    }
    return [n.name,[p('Choose something to make.'),cards(Object.values(recipes)
      .filter(r=>r.station===n.id && r.chapter<=this.s.chapter).map(r=>card(
        el('div',{class:'card-top'},itemIcon(r.output),el('h3',{},r.name)),this.requirements(r.inputs),
        p((r.duration?(r.duration<60000?r.duration/1000+' sec':r.duration/60000+' min'):'Ready now')+(r.cost?' · '+r.cost+' coins':'')),
        button(r.duration?'Start':'Make',()=>this.cmd({type:'startJob',target:n.id,recipe:r.id}),
          {primary:true,disabled:!has(this.s,r.inputs)||r.cost>this.s.coins}))))]];
  }
  orderCard(order,at=null,repeat=false) {
    const ready=has(this.s,order.needs), pinned=selectedGoal(this.s)?.id===order.id;
    return card(el('h3',{},(ready?'✓ ':'')+order.title),this.requirements(order.needs),p(order.reward+' coins'),
      actions(at && button('Deliver',()=>this.cmd({type:'deliver',target:at,order:order.id}),{
        primary:true,disabled:!ready || (order.id==='miraWheat' && this.s.tutorial!=='deliver')}),
        button(pinned?'Pinned':'Pin',()=>this.pin(order.id),{disabled:pinned}),
        at && repeat && canSkip(this.s,order) && button('Skip',()=>this.cmd({type:'skip',target:at,order:order.id}))));
  }
  market(n) {
    const story=availableQuests(this.s).filter(q=>n.type==='board'||q.target===n.id);
    const options=n.type==='board'?this.s.orders:[];
    return [n.name,[
      n.type==='npc' && el('div',{class:'card-top'},itemIcon(n.id),
        p(this.s.flags.restored?'Look how far our market has come!':n.id==='mira'&&this.s.chapter===2?'Meet the first chicken back at your farm.':n.id==='mira'&&this.s.chapter>2?'Bring your baskets to the market board.':villagers[n.id].line)),
      n.type==='board' && !story.length && p(this.s.flags.restored?'The market is open every day.':'Visit the bell when your baskets are ready.'),
      ...story.map(q=>this.orderCard(q,n.id)),
      ...options.map(q=>this.orderCard(q,n.id,true)),
      n.id==='lumi' && actions(button('Pin fishing spot',()=>this.pin('fish0'))),
      n.id==='dev' && this.s.chapter>=4 && actions(button('Pin farm annex',()=>this.pin('annex'))),
    ]];
  }
  shop(data) {
    const tab=data.tab??'Buy';
    const pick=(newTab,item,quantity=1)=>this.open('shop',{tab:newTab,item,quantity});
    const list=tab==='Buy'?Object.values(crops).filter(c=>c.chapter<=this.s.chapter).map(c=>[c.id,c.seed,c.cost]):
      Object.entries(items).filter(([id,item])=>item.price>0 && count(this.s,id)).map(([id,item])=>[id,id,item.price]);
    const chosen=list.find(([id])=>id===data.item), qty=data.quantity??1;
    const total=chosen?chosen[2]*qty:0;
    const max=chosen?(tab==='Buy'?Math.max(1,Math.floor(this.s.coins/chosen[2])):count(this.s,chosen[0])):1;
    const defaultList=cards(list.map(([id,item,price])=>el('div',{class:'item-tile'},itemIcon(item),
      el('strong',{},items[item].name),p(price+' coins each'),button(tab,()=>pick(tab,id),{'aria-label':tab+' '+items[item].name}))),true);
    return ['Seed shop',[
      this.tabs(['Buy','Sell'],tab,t=>pick(t)),p(this.s.coins+' coins'),
      !chosen && (list.length?defaultList:p('Harvest something to sell.')),
      chosen && card(el('div',{class:'card-top'},itemIcon(chosen[1]),el('h3',{},items[chosen[1]].name)),
        el('div',{class:'quantities'},button('−',()=>pick(tab,chosen[0],qty-1),{disabled:qty<=1,'aria-label':'Decrease quantity'}),
          el('strong',{},qty+' ×'),button('+',()=>pick(tab,chosen[0],qty+1),{disabled:qty>=max,'aria-label':'Increase quantity'}),
          tab==='Buy'?button('3 seeds',()=>pick(tab,chosen[0],3)):button('Max',()=>pick(tab,chosen[0],max))),
        p(total+' coins'+(tab==='Buy' && total>this.s.coins?' · Need '+(total-this.s.coins)+' more':'')),
        actions(button(tab+' '+qty,()=>this.cmd(tab==='Buy'?
          {type:'buySeed',target:'shop',crop:chosen[0],quantity:qty}:{type:'sell',target:'shop',item:chosen[0],quantity:qty},()=>pick(tab)),
          {primary:true,disabled:tab==='Buy'?total>this.s.coins:qty>max}),button('Back',()=>pick(tab)))),
    ]];
  }
  tabs(list,active,choose) {
    return el('div',{class:'tabs',role:'tablist'},list.map(label=>button(label,()=>choose(label),
      {role:'tab','aria-selected':String(label===active)})));
  }
  journal(page) {
    const back=()=>this.open('journal');
    if (page==='map') {
      const destinations={farm:'house',village:'board',river:'fish0',grove:'wood0',orchard:'apple0'};
      const icons={farm:'house',village:'board',river:'sunnyfish',grove:'tree',orchard:'apple'};
      return ['Map',[
        el('div',{class:'journal-links'},Object.entries(maps).map(([id,map])=>{
          const current=this.app.player.mapId===id, locked=map.chapter>this.s.chapter;
          return el('button',{type:'button',class:'journal-tile',disabled:locked||current,onClick:()=>this.pin(destinations[id])},
            itemIcon(icons[id]),el('strong',{},map.name),el('small',{},current?'You are here':locked?'Opens in chapter '+map.chapter:'Show me where'));
        })),
        button('Back to journal',back),
      ]];
    }
    if (page==='scrapbook') {
      const pictures=['house','board','acorn','sunnyfish','apple','wheat','egg','bread','mira','pennant'];
      return ['Scrapbook',[
        el('div',{class:'bag-grid'},Object.entries(milestones).map(([id,name],index)=>{
          const found=this.s.discoveries.includes(id);
          return el('div',{class:'bag-square scrapbook-tile'+(found?' equipped':''),'aria-label':name+(found?', found':', to discover')},
            found?itemIcon(pictures[index]):el('span',{class:'scrapbook-unknown','aria-hidden':'true'},'✧'),el('span',{class:'square-label'},name));
        })),
        button('Back to journal',back),
      ]];
    }
    const s=this.s, onboarding=!s.pin && s.tutorial!=='done' && s.tutorial!=='deliver';
    const goal=onboarding?null:selectedGoal(s);
    const title=this.app.objective();
    const extraGoal=s.pin && selectedGoal({...s,pin:null})?.id!==s.pin;
    const rewardPicture=goal?.needs?Object.keys(goal.needs)[0]:({bell:'bell',fish0:'sunnyfish',wood0:'wood',sign:'pot',house:'house',coop:'egg'}[goal?.target]??'wheat');
    const goalCard=el('section',{class:'journal-feature'},itemIcon(rewardPicture),
      el('div',{},el('span',{class:'journal-kicker'},'Next up'),el('h3',{},title)),
      goal?.needs && this.requirements(goal.needs),
      (goal || onboarding) && actions(
        button('Show me where',()=>goal && s.pin!==goal.id && (goal.needs || nodes[goal.id])?
          this.pin(goal.id):this.app.close(),{primary:true}),
        extraGoal && button('Back to my goal',()=>this.pin(null))));
    const tile=(label,art,onClick)=>el('button',{type:'button',class:'journal-tile',onClick},itemIcon(art),el('strong',{},label));
    const quick=s.chapter>=3?tile('Go fishing','sunnyfish',()=>this.pin('fish0')):
      s.chapter===2?tile('Visit the coop','egg',()=>this.pin('coop')):
      tile('Get a flower pot','pot',()=>this.pin('sign'));
    return ['My journal',[
      goalCard,
      el('nav',{class:'journal-links','aria-label':'More things to do'},
        s.chapter===1&&s.flags.flower?tile('Decorate','pot',()=>this.app.player.mapId==='farm'?this.open('decor',{}):this.pin('house')):quick,
        tile('Map','board',()=>this.open('journal',{page:'map'})),
        tile('Scrapbook','bouquet',()=>this.open('journal',{page:'scrapbook'}))),
    ]];
  }
  decorations(data) {
    const owned=Object.entries(decor).filter(([id])=>count(this.s,id));
    const pieces=this.s.decorations;
    if (data.selected) {
      const piece=pieces.find(p=>p.id===data.selected);
      if (piece) return [decor[piece.item].name,[actions(button('Move',()=>this.app.beginDecoration(piece),{primary:true}),
        button('Store',()=>this.cmd({type:'store',id:piece.id},()=>this.open('decor',{}))),
        button('Back',()=>this.open('decor',{})))]];
    }
    return ['Decorate Willow Farm',[p(pieces.length+' / 30 placed'),owned.length>0 && cards(owned.map(([id,d])=>
      el('div',{class:'item-tile'},itemIcon(id),p(d.name+' · '+count(this.s,id)),
        button('Place',()=>this.app.beginDecoration({item:id,rotation:0}),{'aria-label':'Place '+d.name}))),true),
      pieces.length>0 && el('h3',{},'On your farm'),pieces.length>0 && cards(pieces.map(piece=>el('div',{class:'item-tile'},
        itemIcon(piece.item),p(decor[piece.item].name),button('Edit',()=>this.open('decor',{selected:piece.id})))),true),
      !owned.length && !pieces.length && p('Pick up a flower pot from the farm sign.')]];
  }
  saveIssue(data) {
    return [data.title??'Couldn’t save',[
      p(data.message),
      actions(data.code==='stale'?button('Reload farm',()=>location.reload(),{primary:true}):
        data.code==='reset'?button('Review restart',()=>this.open('confirm',{title:'Clear unreadable save?',
          text:'This clears the two unreadable farm snapshots on this device.',label:'Clear save',confirm:()=>this.app.restart(true)}),
          {primary:true}):
          data.code!=='future' && button('Retry',data.retry,{primary:true})),
    ]];
  }
}
