'use strict';
// Keep each tarsus in the surface frame until it is that leg's turn to
// leave the ground. The arachnid's authored poses still control the body,
// jaws, pedipalps, and deliberate leg gestures.
window.PlaySpiderIK=(()=>{
 const {abs,sin,cos,hypot,min,max,PI}=Math,V=THREE.Vector3;
 const clamp=(v,a,b)=>min(b,max(a,v)),unit=t=>clamp(t,0,1);
 const states=new WeakMap(),tip=new V(),hip=new V(),offset=new V(),noEdits={};
 const rise=[.212,.153,.142,.162],delay=[.11,.06,.035,0],tolerance=.0001;
 function place(out,leg,x,z,a){
   const b=leg.stand[6],sn=sin(a),cs=cos(a);
   out.x=x+b.x*cs+b.z*sn;out.z=z+b.z*cs-b.x*sn;
   return out
 }
 function height(st,p){
   if(!st.terrain)return st.floor;
   const y=GH(p.x,p.z);
   return Number.isFinite(y)?clamp(y,st.floor-.25,st.floor+.25):st.floor
 }
 function init(m,x,z,a,boat){
   const feet=m.spider.legs.map(leg=>{
     const pin=place(new V(),leg,x,z,a);
     // A left front steps with a right second, left third and right rear.
     return {leg,group:(leg.i+(leg.sign>0?1:0))%2,pin,goal:pin.clone(),action:new V(),
       maxReach:leg.lengths.reduce((n,v)=>n+v,0)-.05}
   });
   const st={feet,x,z,a,boat,next:0,swing:-1,phase:0};
   states.set(m,st);
   return st
 }
 // One period is a transfer between the two supporting tetrapods.
 // Angular speed is converted to speed at the pads, roughly 2 m out.
 function step(st,x,z,a,vx,vz,spin,dt){
   const v=hypot(vx,vz),edge=v+1.96*abs(spin);
   const duration=clamp((.52+.2*unit((v-3)/3))/max(.1,edge),st.minStep,.207);
   if(st.swing<0){
     let e0=0,e1=0;
     for(const f of st.feet){
       place(tip,f.leg,x,z,a);
       const err=hypot(tip.x-f.pin.x,tip.z-f.pin.z);
       if(f.group)e1=max(e1,err);else e0=max(e0,err)
     }
     const eps=edge>1.2 ? .025 : .094;
     if(max(e0,e1)<eps)return;
     st.swing=(st.next?e1:e0)>=eps?st.next:1-st.next;
     st.phase=0;st.duration=duration
   }
   st.duration=min(st.duration,duration);
   const nextPhase=st.phase+dt/st.duration;
   st.phase=min(1,nextPhase);
   // Lead the moving socket by half of the next planted interval. Retarget
   // early in the swing if the player changes direction. Keep touchdown fixed.
   const lead=(1.47-st.phase)*st.duration;
   for(const f of st.feet)if(f.group===st.swing){
     if(st.phase<.81||!f.aimed){
       place(tip,f.leg,x+vx*lead,z+vz*lead,a+spin*lead);
       // A constant-speed forecast has the same landing spot on every
       // substep. Only resample the terrain if that prediction moves.
       if(!f.aimed||abs(tip.x-f.goal.x)+abs(tip.z-f.goal.z)>.003){
         f.goal.set(tip.x,height(st,tip),tip.z)
       }
       f.aimed=true
     }
     if(st.phase===1){f.pin.copy(f.goal);f.aimed=false}
   }
   if(st.phase===1){
     st.next=1-st.swing;st.swing=-1;
     // Carry the fractional time across contacts to avoid synchronizing
     // touchdowns with every displayed frame on a quick, low-fps pivot.
     if(nextPhase>1.001)step(st,x,z,a,vx,vz,spin,(nextPhase-1)*st.duration)
   }
 }
 // The analytical Studio solver leaves any reach residual at the claw.
 // Share that residual over all six links on unusually long reaches.
 function relax(leg){
   const p=leg.ik,L=leg.lengths;
   for(let n=0;n<32&&abs(p[5].distanceTo(p[6])-L[5])>tolerance;n++){
     for(let j=5;j>0;j--)p[j].sub(p[j+1]).setLength(L[j]).add(p[j+1]);
     for(let j=1;j<6;j++)p[j].sub(p[j-1]).setLength(L[j-1]).add(p[j-1])
   }
   leg.set(p)
 }
 function solve(st,f,B,sn,cs,y,scale,clip){
   const {leg,pin,goal}=f,i=leg.i,b=leg.stand[6];
   const t=f.group===st.swing?unit((st.phase-delay[i])/.89):0;
   const arc=sin(PI*t)**2;
   tip.lerpVectors(pin,goal,t*t*(3-2*t));
   const dx=tip.x-st.x,dz=tip.z-st.z;
   const ground=clamp(tip.y-y,-.28,.28)/scale;
   tip.set(dx*cs-dz*sn,b.y+ground,dz*cs+dx*sn);
   if(arc>0){
     const span=pin.distanceTo(goal);
     tip.y+=arc*rise[i]*(.6+.64*min(span,1.52));
     // Swing out past the supporting legs on a tight pivot.
     tip.x+=b.x*arc*(.022+min(.075,.033*span*span));
     tip.z+=b.z*arc*min(.075,.033*span*span)
   }
   // Keep at least a tripod under the load while the forward pair strikes
   // or rears into a guard. Only the hind pair rises to lay silk.
   const acting=i===0&&(clip==='guard'||clip==='attack'||clip==='wave'||
       (clip==='idle'&&st.swing<0))||i===3&&clip==='cast';
   if(acting)offset.subVectors(leg.ik[6],b);else offset.setScalar(0);
   const action=f.action.lerp(offset,st.response);
   if(action.lengthSq()<1e-6)action.setScalar(0);
   const gesture=unit(action.y/.15);
   tip.x+=(b.x-tip.x)*gesture+action.x;
   tip.z+=(b.z-tip.z)*gesture+action.z;
   tip.y+=action.y;
   hip.copy(leg.hip).applyQuaternion(B.quaternion).add(B.position);
   if(tip.distanceTo(hip)>f.maxReach)tip.sub(hip).setLength(f.maxReach).add(hip);
   leg.sweep=clamp(tip.z-b.z,-.46,.46);
   leg.curl=arc*(.77+.52*sin(2*PI*t))+.22*gesture;
   Skitter.solve(leg,B,tip,max(arc,gesture),noEdits,true);
   if(abs(leg.ik[5].distanceTo(leg.ik[6])-leg.lengths[5])>tolerance)relax(leg);
   leg.shadow.position.y=ground+.002;
   leg.shadow.material.opacity=.72*unit(1-(tip.y-ground)*2.6)
 }
 function pose(m,s,dt,grounded,clip){
   if(!grounded){states.delete(m);return}
   // On a moving ship anchors are deck-relative. On land they are absolute.
   const frame=globalThis.PlayEnvironment?.crew?.frame(s);
   const deck=frame||(typeof Net!=='undefined'&&typeof G!=='undefined'&&G.player===s&&Net.deck);
   const boat=frame?.boat||(deck&&Net.chars.get(deck.id)?.c);
   const x=boat?deck.lx:s.pos.x,z=boat?deck.lz:s.pos.z;
   const a=s.yaw-(boat?boat.yaw:0),y=(s.gyS||0)+(s.airY||0);
   const floor=s.groundY??y;
   let st=states.get(m);
   const reset=!st||st.boat!==boat||hypot(x-st.x,z-st.z)>1.36||
     abs(st.floor-floor)>.67||dt>.23||dt<=0;
   if(reset)st=init(m,x,z,a,boat);
   st.minStep=clamp(dt*1.36,.038,.063);
   st.response=1-Math.exp(-dt*31);
   st.floor=floor;
   st.terrain=!boat&&typeof GH==='function'&&abs(GH(x,z)-floor)<.085;
   if(reset){
     for(const f of st.feet)f.pin.y=f.goal.y=height(st,f.pin)
   }else{
     const dx=x-st.x,dz=z-st.z,da=Math.atan2(sin(a-st.a),cos(a-st.a));
     // Integrate at a bounded pad displacement even on a slow frame.
     const elapsed=max(dt,hypot(dx,dz)/12,abs(da)/12);
     const n=Math.ceil(elapsed*105);
     for(let i=1;i<=n;i++){
       const u=i/n;
       step(st,st.x+dx*u,st.z+dz*u,st.a+da*u,dx/elapsed,dz/elapsed,da/elapsed,elapsed/n)
     }
     st.x=x;st.z=z;st.a=a
   }
   const sn=sin(a),cs=cos(a),scale=1-.184*unit(s.crouch||0);
   for(const f of st.feet)solve(st,f,m.spider.body,sn,cs,y,scale,clip)
 }
 return {pose}
})();
