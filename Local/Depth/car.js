// The mine lift. One car serves a shaft: it rests at the pit-head or at the
// landing below, and a trip between them is the same fixed motion for the
// host, the riders and everyone watching at either end.
//
// The surface and the workings are far apart in the world, so a trip has
// two visible legs. Going down, the car sinks into the pit-head, then comes
// down out of the roof above the landing. Going up is the reverse.
(function(root,build){
  const api=build();
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.WorkCar=api
})(globalThis,function(){
  'use strict';
  const BOARD=1.2;    // seconds the car waits after the lever, so others can step on
  const TOP=2.6;      // seconds in sight at the pit-head
  const BOTTOM=2.8;   // seconds in sight above the landing
  const DEPTH=2.3;    // metres the car sinks into the pit-head
  const RISE=2.6;     // metres between the landing and the roof it leaves through
  const ease=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
  // at: 'top' or 'bottom' when resting. trip: {dir:'down'|'up'} or null.
  // t: seconds since the car started to move (negative while boarding).
  // Heights are relative to each end's floor. null means out of sight there.
  function state(at,trip,t){
    if(!trip)return {top:at==='top'?0:null,bottom:at==='bottom'?0:null,end:at,done:true};
    const down=trip.dir==='down',first=down?TOP:BOTTOM,second=down?BOTTOM:TOP;
    if(t>=first+second)return {top:down?null:0,bottom:down?0:null,end:down?'bottom':'top',done:true};
    if(t<first){
      const u=ease(t/first);
      return down?{top:-DEPTH*u,bottom:null,end:'top',done:false}:{top:null,bottom:RISE*u,end:'bottom',done:false}
    }
    const u=ease((t-first)/second);
    return down?{top:null,bottom:RISE*(1-u),end:'bottom',done:false}:{top:-DEPTH*(1-u),bottom:null,end:'top',done:false}
  }
  // Where the riders stand. Both ends have the same oak deck, so the places
  // on it match; the pit-head's is turned with the building.
  function topSpot(top,i){
    const lx=((i%3)-1)*.62,lz=-.15+.55*(Math.floor(i/3)%3),c=Math.cos(top.rot||0),s=Math.sin(top.rot||0);
    return {x:top.x+lx*c+lz*s,z:top.z-lx*s+lz*c}
  }
  function bottomSpot(bottom,i){
    return {x:bottom.x+((i%3)-1)*.62,z:bottom.z+6.5+.55*(Math.floor(i/3)%3)}
  }
  return {BOARD,TOP,BOTTOM,DEPTH,RISE,total:TOP+BOTTOM,state,topSpot,bottomSpot}
});
