/* Misure e piccoli attrezzi comuni ai due stili */
export const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
export const pick=a=>a[Math.random()*a.length|0],R=(a,b)=>a+Math.random()*(b-a);
export const LANE=2,SPEED=28,GAP=24,FLY=1.9,FAR=165;
