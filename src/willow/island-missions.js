export const islandMissions=[
  {id:'picnic',name:'Garden picnic',task:'Harvest two different crops.',art:'carrot',goal:2,coins:12,
    progress:s=>Object.keys(s.harvestedCrops).length},
  {id:'cove-trail',name:'Cove fishing trail',task:'Catch a fish at the Starter Pond, Lily Pond and Cove Beach.',art:'sunnyfish',goal:3,coins:18,
    progress:s=>['pond-fish','lily-fish','cove-fish'].filter(id=>Object.keys(s.fieldCatches[id]??{}).length).length},
  {id:'shells',name:'Seashell hunt',task:'Find shells by the dunes and Cove Beach.',art:'shell',goal:2,coins:10,
    progress:s=>['shell-dune','shell-cove'].filter(id=>s.shells[id]).length},
  {id:'garden',name:'A garden of your own',task:'Use the hoe to make three custom beds.',art:'hoe',goal:3,coins:14,
    progress:s=>Object.values(s.farm).filter(value=>value==='tilled').length},
];
