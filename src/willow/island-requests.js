// Mira introduces one request at a time. A request remains open between days.
export const requests=[
  {name:'A bowl for Mira',items:{goldfish:1,wheat:1},spot:'pond-fish',catch:'goldfish',
    hint:'Try deep water in the starter pond for a Goldfish.',
    note:'Mira’s making supper. Bring a Goldfish and a bundle of Wheat.',
    reward:'Willow rod and 26 coins',coins:26},
  {name:'A look into Fern Hollow',items:{pebblefish:1},spot:'fern-fish',catch:'pebblefish',gate:'fern-path',
    hint:'Look for a round blue Pebblefish in the shaded pool.',
    note:'Mira wants to see what lives in the shaded pool. Bring her a Pebblefish from Fern Hollow.',
    reward:'River lure and 48 coins',coins:48},
  {name:'A ribbon in the river',items:{stripefin:1},spot:'river-fish',catch:'stripefin',gate:'river-path',
    hint:'Look for a lilac Stripefin in deep river water.',
    note:'Find a Stripefin in Willow River. The river lure brings it in faster.',
    reward:'Shell Beach trail fund of 76 coins',coins:76},
  {name:'A welcome at Shell Beach',items:{shorecrab:1,seaBean:1},spot:'shell-fish',catch:'shorecrab',gate:'shell-path',
    hint:'Shell Beach tide pools · gold bubbles. Plant a Sea Bean nearby.',
    note:'Bring Mira a Shore Crab from the tide pools and a Sea Bean grown on the island.',
    reward:'20 coins for a beach boat',coins:20},
];

export function requestStatus(s) {
  const request=requests[s.request];
  if (!s.sold || !request) return null;
  const gate=s.flags[request.gate]===true||!request.gate?null:request.gate;
  const found=s.fieldCatches?.[request.spot]?.[request.catch]===true;
  const ready=!gate&&found&&Object.entries(request.items).every(([id,count])=>(s.bag[id]??0)>=count);
  return {request,gate,found,ready};
}
