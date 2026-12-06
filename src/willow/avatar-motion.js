const walkColumns=4;
export const walkFacings=['south','north','east','west'];
const facingRow=Object.fromEntries(walkFacings.map((facing,i)=>[facing,i]));
export const strideLength=52;

export function walkFrame(facing,distance) {
  return {column:Math.floor((distance%strideLength)/(strideLength/walkColumns)),row:facingRow[facing]};
}

export function advanceWalkDistance(distance,before,after) {
  return (distance+Math.hypot(after.x-before.x,after.y-before.y))%strideLength;
}
