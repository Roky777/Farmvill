const hour=30_000;
const rainCenter=day=>(day%3===0?8:day%3===1?7:12)*hour;
const soakingRadius=(2.5-.55*.82)*hour;
export const rainSoaks=(day,time)=>Math.abs(time-rainCenter(day))<=soakingRadius;
export const rainStarts=day=>rainCenter(day)-soakingRadius;
export function islandWeather(day,time) {
  const center=rainCenter(day);
  const rain=Math.max(0,Math.min(1,(2.5*hour-Math.abs(time-center))/(hour*.82)));
  const gust=.66+Math.sin(time/3700+day)*.18+rain*.7;
  return {rain,gust};
}
