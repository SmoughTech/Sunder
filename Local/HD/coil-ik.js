'use strict';
// Drive the Gorgon's live centerline before the existing scale skin, armour
// bindings, jewellery, and contact shadow are built. The torso remains in
// aim space. The weighted belly lives in world space, even while aiming.
window.PlayCoilIK=(()=>{
 const {sin,cos,atan2,exp,sqrt,hypot,min,max,abs,PI}=Math;
 const offset=a=>atan2(sin(a),cos(a));
 const clamp=(a,v)=>max(-v,min(a,v));
 const ease=x=>{x=max(0,min(1,x));return x*x*(3-2*x)};
 const states=new WeakMap();
 const bend=40,ds=.025; // End of the upright spine, 25 mm vertebrae.
 function setup(n){
   const ring=()=>new Float64Array(n);
   const radius=ring();
   for(let i=0;i<n;i++){
     const t=i*ds;
     radius[i]=.19+.035*exp(-((t-.71)**2)/.22)-.176*(t/4.6)**2.82
   }
   return {a:ring(),last:ring(),x:ring(),y:ring(),z:ring(),radius,weight:ring(),span:ring(),ready:false};
 }
 function pose(m,s,dt,grounded){
   const coil=m.coil;
   let f=states.get(s);
   // Keep the last shape in flight. Snapping to the static idle coil
   // on takeoff would move the tip by over three metres in one frame.
   const airborne=!grounded&&f?.ready&&s.state==='active'&&s.airY>.03&&
     !s.mountC&&!s.swimming&&!(s.climbU>=0);
   coil.contact??=m.root?.getObjectByName?.('Coil contact');
   if(coil.contact)coil.contact.material.opacity=grounded?1:0;
   if((!grounded&&!airborne)||!s.pos||!Number.isFinite(s.pos.x+s.pos.z+s.yaw+dt)||dt<=0){
     coil.playSolve=null;
     if(f)f.ready=false;
     return
   }
   if(!f){
     f=setup(coil.positions.length);
     f.solve=(curve,clip)=>solve(f,curve,clip);
     states.set(s,f)
   }
   f.airborne=airborne;f.pos=s.pos;f.vel=s.vel;f.aim=s.yaw;f.dt=min(.1,dt);
   coil.playSolve=f.solve
 }
 // A curl can cross its own loaded base on a sudden reversal. Apply
 // opposing pressure over the intervening chain, via its planar Jacobian,
 // instead of pushing individual scutes out of place.
 function openBend(P,f){
   const N=P.length-1,{a,weight,radius,span,aim}=f;
   for(let pass=0;pass<3;pass++){
     let error=.001,lo,hi,hx,hz;
     for(let i=64;i<=N;i+=4){
       for(let j=20;j<i-24;j+=4){
         const dx=P[i].x-P[j].x,dz=P[i].z-P[j].z,dy=P[i].y-P[j].y;
         const limit=radius[i]+radius[j]+.02,d2=dx*dx+dz*dz+dy*dy;
         if(d2>=limit*limit||limit-sqrt(d2)<=error)continue;
         error=limit-sqrt(d2);lo=max(bend,j);hi=i;
         const d=max(.001,hypot(dx,dz));
         hx=dx/d;hz=dz/d
       }
     }
     if(!hi)break;
     let norm=0;
     for(let k=lo+1;k<=hi;k++){
       const x=P[k].x-P[k-1].x,z=P[k].z-P[k-1].z;
       const grad=z*hx-x*hz;
       weight[k]=grad*ease(min(k-lo,hi-k)/14);
       norm+=grad*weight[k]
     }
     const push=min(5,error/max(.001,norm));
     for(let k=lo+1;k<=N;k++){
       if(k<=hi)a[k]+=weight[k]*push;
       a[k]=a[k-1]+clamp(a[k]-a[k-1],.102);
       P[k].x=P[k-1].x-sin(a[k]-aim)*span[k];
       P[k].z=P[k-1].z-cos(a[k]-aim)*span[k]
     }
   }
 }
 // At rest the central plate grips the ground. Distribute the small
 // correction from breathing across the arch while preserving length.
 function brace(P,f,atRest){
   const {a,span,aim}=f,k=93,v=P[k];
   if(!atRest){f.planted=false;return}
   const sn=sin(aim),cs=cos(aim);
   const wx=f.px+cs*v.x+sn*v.z,wz=f.pz+cs*v.z-sn*v.x;
   if(!f.planted){
     // Wait until a travelling tail has finished wrapping around.
     if(hypot(f.x[k]-v.x,f.z[k]-v.z)>.11)return;
     f.planted=true;f.wx=wx;f.wz=wz;
     return
   }
   const dx=f.wx-wx,dz=f.wz-wz;
   if(dx*dx+dz*dz>.015){f.planted=false;return}
   const ex=cs*dx-sn*dz,ez=cs*dz+sn*dx;
   let xx=0,zz=0,xz=0;
   for(let i=bend+1;i<=k;i++){
     const vx=P[i].z-P[i-1].z,vz=P[i-1].x-P[i].x;
     const w=ease(min(i-bend,k-i)/12);
     xx+=w*vx*vx;zz+=w*vz*vz;xz+=w*vx*vz
   }
   const det=max(.000025,xx*zz-xz*xz);
   const x=(zz*ex-xz*ez)/det,z=(xx*ez-xz*ex)/det;
   for(let i=k;i>bend;i--){
     const d=(P[i].z-P[i-1].z)*x+(P[i-1].x-P[i].x)*z;
     a[i]+=ease(min(i-bend,k-i)/12)*clamp(d,.05)
   }
   for(let i=bend+1;i<P.length;i++){
     a[i]=a[i-1]+clamp(a[i]-a[i-1],.102);
     P[i].x=P[i-1].x-sin(a[i]-aim)*span[i];
     P[i].z=P[i-1].z-cos(a[i]-aim)*span[i]
   }
 }
 function solve(f,curve,clip){
   const P=curve.positions,N=P.length-1,base=curve.pose,dt=f.dt,aim=f.aim;
   const moving=clip==='walk'||clip==='run';
   const dx=f.pos.x-f.px,dz=f.pos.z-f.pz,dist=hypot(dx,dz);
   const init=!f.ready||dist>max(1,13*dt);
   f.px=f.pos.x;f.pz=f.pos.z;
   if(init){
     f.planted=false;
     const active=moving&&f.vel&&hypot(f.vel.x,f.vel.z)>.1;
     f.ready=true;f.spin=0;
     f.heading=f.goal=active?atan2(f.vel.x,f.vel.z):aim;
     f.reset=0;f.clip=clip
   }
   // Static friction lets the torso look around without disturbing the
   // same load-bearing scutes. A larger twist releases tension in the
   // proximal bend first. Heading is continuous across the +/-pi seam.
   const travel=moving&&!init&&!f.airborne&&dist>.042*dt;
   const desired=travel?atan2(dx,dz):moving||f.airborne?f.goal:aim;
   const error=offset(desired-f.goal);
   if(travel||abs(error)>.43)f.goal+=error;
   if(abs(f.goal-f.heading)>PI+.3)f.goal=f.heading+offset(f.goal-f.heading);
   const spring=moving?18:13;
   const lag=f.heading-f.goal;
   const u=f.spin+spring*lag,damp=exp(-spring*dt);
   const d=clamp((lag+u*dt)*damp-lag,moving?9*dt:6.2*dt);
   f.spin=clamp((f.spin-spring*u*dt)*damp,moving?9:6.2);
   f.heading+=d;
   const rel=offset(f.heading-aim),cs=cos(rel),sn=sin(rel);
   // Blend the base of the upright spine across coil/uncoil transitions.
   // Settle the upper body quickly so actions and aiming stay responsive.
   if(clip!==f.clip){f.reset=1;f.clip=clip}
   const blend=f.airborne&&!init?exp(-dt*1.6):f.reset*exp(-dt*18);
   f.reset=max(0,f.reset-dt*5.5);
   const {x,y,z}=f;
   for(let i=0;i<=N;i++){
     const v=P[i];
     x[i]=v.x+(x[i]-v.x)*blend;
     z[i]=v.z+(z[i]-v.z)*blend;
     y[i]=v.y+(y[i]-v.y)*blend;
     v.y=y[i];
   }
   for(let i=0;i<=bend;i++){
     const p=P[i];
     p.x=cs*x[i]+sn*z[i];p.z=cs*z[i]-sn*x[i]
   }
   const hip=base.hip;
   const pitch=base.pitch,roll=base.roll;
   base.pitch=cs*pitch+sn*roll;
   base.roll=cs*roll-sn*pitch;
   hip.set(P[0].x+.085*base.roll,P[0].y-.085,P[0].z-.085*base.pitch);
   base.yaw+=sn*.135;
   // Advect the previous world tangent down the spine by distance moved,
   // using the walk/run ratio of vertebral arc to actual displacement.
   // A stopped tail keeps its prior contacts while its muscles recoil.
   const advance=travel?min(36,dist*(clip==='run'?1.33506:1.29112)/ds):0;
   const A=f.a,B=f.last;
   let angle=atan2(x[bend-1]-x[bend],z[bend-1]-z[bend]);
   A[bend]=f.heading+angle;
   for(let i=bend+1;i<=N;i++){
     const vx=x[i-1]-x[i],vz=z[i-1]-z[i];
     const tangent=atan2(vx,vz);
     // Unwrap along the spine itself. The coiled pose winds much further
     // than pi and choosing a shortest angle per joint would kink the tip.
     angle+=offset(tangent-angle);
     const wanted=angle+f.heading,arc=(i-bend)/(N-bend);
     const back=max(bend,i-advance),j=back|0;
     const prior=B[j]+(B[min(N,j+1)]-B[j])*(back-j);
     const follow=1-exp(-dt*(f.airborne?.45:moving?17-12*arc:12-7*arc));
     const a=init?wanted:prior+clamp((wanted-prior)*follow,min(dt*3.1+abs(d)*.6,dt*(moving?6:7)));
     const w=ease((i-bend)/24);
     A[i]=A[i-1]+clamp(wanted+(a-wanted)*w-A[i-1],.102);
     const dy=y[i]-y[i-1],span=sqrt(max(0,ds*ds-dy*dy));
     f.span[i]=span;
     const h=A[i]-aim;
     P[i].x=P[i-1].x-sin(h)*span;P[i].z=P[i-1].z-cos(h)*span
   }
   brace(P,f,clip==='idle'&&!f.airborne&&abs(f.goal-f.heading)<.004&&abs(f.spin)<.04);
   openBend(P,f);
   f.a=B;f.last=A;
   return base.yaw+rel
 }
 return {pose}
})();
