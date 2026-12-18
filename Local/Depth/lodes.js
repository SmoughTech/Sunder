// Where the boulders of a mining level lie. The layout comes from the tile's
// seed alone, so the host and every client agree without sending it. A
// buried boulder does not exist in the world until a tunnel uncovers it;
// from then on it is one of Sunder's ordinary boulders.
(function(root,build){
  const api=build();
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.WorkLodes=api
})(globalThis,function(){
  'use strict';
  const {sin,cos,abs,sqrt,imul,PI}=Math;
  function random(key){
    let state=key|0;
    return ()=>{
      state=(state+0x6d2b79f5)|0;
      let t=imul(state^(state>>>15),state|1);
      t^=t+imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296
    }
  }
  function weighted(table,roll){
    let total=0;
    for(const k in table)total+=table[k];
    let at=roll*total;
    for(const k in table){at-=table[k];if(at<=0)return k}
    return Object.keys(table)[0]
  }
  // ores: the weights of the first mine level, for example {copper:5,tin:3,coal:3}.
  function layout(rock,seed,ores){
    const rand=random(seed^0x2c1b3c6d),out=[];
    const size=()=>+(0.7+0.45*rand()).toFixed(2),turn=()=>+(rand()*6.28).toFixed(2);
    const clear=(x,z,gap)=>out.every(b=>(b.x-x)**2+(b.z-z)**2>=gap*gap);
    // The richest stone sits in the sealed pockets.
    const rich=Object.assign({},ores,{iron:3});
    const rooms=rock.rooms||[];
    for(let room=0;room<rooms.length;room++){
      const q=rooms[room],start=rand()*2*PI;
      for(let i=0;i<3;i++){
        const a=start+i*2*PI/3+.5*(rand()-.5);
        const x=+(q.x+q.rx*.52*cos(a)).toFixed(2),z=+(q.z+q.rz*.52*sin(a)).toFixed(2);
        out.push({k:out.length,x,z,s:size(),rot:turn(),ore:weighted(rich,rand()),room})
      }
    }
    for(let tries=0;tries<6000&&out.length<66;tries++){
      const x=+(-27+54*rand()).toFixed(2),z=+(-27+54*rand()).toFixed(2);
      // Keep the lift landing and its first few steps free.
      if(abs(x)<6.5&&z>-.5&&z<12.5)continue;
      if(!clear(x,z,4.6))continue;
      const plain=rand()<.35;
      out.push({k:out.length,x,z,s:size(),rot:turn(),ore:plain?'':weighted(ores,rand())})
    }
    return out
  }
  // Uncovered once open air reaches any part of the stone.
  function exposed(rock,b){
    const r=b.s*.8;
    for(const h of [.35,.8]){
      if(rock.density(b.x,h,b.z)<0)return true;
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        if(rock.density(b.x+r*cos(a),h,b.z+r*sin(a))<0)return true
      }
    }
    return false
  }
  // A sealed pocket is open air from the start, but nobody has seen inside.
  // Its boulders wait until a cut actually breaks through the wall.
  function breaks(q,e){
    const ux=(e.x2??e.x)-e.x,uz=(e.z2??e.z)-e.z,l2=ux*ux+uz*uz;
    const t=l2>1e-9?Math.max(0,Math.min(1,((q.x-e.x)*ux+(q.z-e.z)*uz)/l2)):0;
    const dx=q.x-e.x-t*ux,dz=q.z-e.z-t*uz;
    return !e.fill&&sqrt(dx*dx+dz*dz)<Math.max(q.rx,q.rz)*.9+e.r-.3&&abs(e.y-q.y-1)<e.r+2.5
  }
  // The walking test reads one density field. Standing boulders join it as
  // upright cylinders so that both sides slide around them the same way.
  function solid(rock,live){
    return {density(x,y,z){
      const v=rock.density(x,y,z);
      if(v>0||y>1.3||y<-.5)return v;
      let best=v;
      for(const b of live()){
        const dx=x-b.x,dz=z-b.z,r=b.s*.85-.02,d2=dx*dx+dz*dz;
        if(d2>=r*r)continue;
        const inside=Math.min(r-sqrt(d2),b.s*.95-y);
        if(inside>best)best=inside
      }
      return best
    }}
  }
  return {layout,exposed,breaks,solid}
});
