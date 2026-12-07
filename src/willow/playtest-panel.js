import {items} from './content.js?v=798b5319893e';
import {maps} from './maps.js?v=798b5319893e';
import {selectedGoal} from './game.js?v=798b5319893e';
import {button,el} from './panels.js?v=798b5319893e';
import {SCENARIOS,DESTINATIONS,activeTimers,jumpPoint} from './playtest.js?v=798b5319893e';

const row=(...body)=>el('div',{class:'actions'},body);
const section=(title,...body)=>el('section',{class:'playtest-section'},el('h3',{},title),body);
const hint=text=>el('p',{class:'playtest-hint'},text);

function checkpoints(app) {
  return el('div',{class:'playtest-checkpoints'},SCENARIOS.map(scenario=>
    el('article',{class:'playtest-card'},el('div',{class:'playtest-chapter'},'Chapter '+scenario.chapter),
      el('h3',{},scenario.title),hint(scenario.detail),
      button('Load checkpoint',()=>{
        const load=()=>app.usePlaytest({type:'scenario',id:scenario.id});
        if (!app.state) return load();
        app.show('confirm',{title:'Load '+scenario.title+'?',text:'This replaces the current playtest farm.',label:'Load checkpoint',
          confirm:load,back:()=>app.show('playtest',{tab:'Checkpoints'})});
      },{'aria-label':'Load '+scenario.title}))));
}
function quickTravel(app) {
  return section('Jump to a location',hint('Stops unlock with their chapters. Pick a checkpoint to open more stops.'),
    el('div',{class:'playtest-stops'},DESTINATIONS.map(([id,name])=>button(name,
      ()=>app.usePlaytest({type:'jump',id}),{disabled:!jumpPoint(app.state,id)}))));
}
function tools(app,selectedItem) {
  const timers=activeTimers(app.state,app.now()), goal=selectedGoal(app.state);
  const time=(label,id,needsTimer=false)=>button(label,()=>app.usePlaytest({type:'time',id}),{disabled:needsTimer&&!timers.length});
  const stock=(label,id)=>button(label,()=>app.usePlaytest({type:'stock',id}));
  const itemSelect=el('select',{id:'playtest-item'},['Seeds','Crops','Goods','Gathered','Decor'].map(group=>
    el('optgroup',{label:group},Object.entries(items).filter(([,item])=>item.group===group)
      .map(([id,item])=>el('option',{value:id,selected:id===selectedItem},item.name)))));
  return [
    section('Clock',hint(timers.length?timers.length+' running '+(timers.length===1?'timer':'timers')+' on this farm.':'Start a crop, recipe, or animal cycle to test a timer.'),
      row(time('+45 sec','short'),time('+2 min','medium'),time('+10 min','long'),time('Next ready','next',true),time('Finish active timers','all',true))),
    section('Supplies',row(stock('+100 coins','coins'),stock('Unlocked seeds','seeds'),stock('Farm supplies','supplies'),stock('Decor pack','decor'),
      button('Fill pinned delivery',()=>app.usePlaytest({type:'goal'}),{disabled:!goal?.needs})),
      row(el('label',{for:'playtest-item'},'Specific item'),itemSelect,
        button('+1',()=>app.usePlaytest({type:'item',id:itemSelect.value,quantity:1}),{'aria-label':'Add one selected item'}),
        button('+10',()=>app.usePlaytest({type:'item',id:itemSelect.value,quantity:10}),{'aria-label':'Add ten selected items'}))),
  ];
}

export function playtestPanel(app,tab='Checkpoints',selectedItem) {
  const regular=new URL(location.href);
  regular.searchParams.delete('debug');
  const tabs=['Checkpoints','Travel','Tools'];
  const state=app.state;
  return ['Playtest tools',[
    el('div',{class:'playtest-summary'},
      el('span',{class:'playtest-badge'},'Separate save'),
      el('span',{},state?'Chapter '+state.chapter+' · '+maps[(app.player??state.player).mapId].name:'Choose a checkpoint to start.')),
    el('nav',{class:'tabs playtest-tabs','aria-label':'Playtest sections'},tabs.map(name=>button(name,()=>app.show('playtest',{tab:name}),{
      'aria-pressed':String(tab===name),className:tab===name?'selected':'',disabled:!state&&name!=='Checkpoints',
    }))),
    tab==='Checkpoints'?checkpoints(app):tab==='Travel'?quickTravel(app):tools(app,selectedItem),
    el('footer',{class:'playtest-footer'},el('kbd',{},'F2'),el('span',{},'Toggle playtest tools'),
      el('a',{href:regular.href},'Open regular game')),
  ]];
}
