const hour=30_000;
export function islandWeather(day,time) {
  const center=(day%3===0?8:day%3===1?7:12)*hour;
  const rain=Math.max(0,Math.min(1,(2.5*hour-Math.abs(time-center))/(hour*.82)));
  const gust=.66+Math.sin(time/3700+day)*.18+rain*.7;
  return {rain,gust};
}
