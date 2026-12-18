'use strict';
// Air underneath a Djinn keeps its world-space momentum when the player turns.
// The upper body, grips and aim still belong to the character and weapon rigs.
window.PlayDjinnMotion=(()=>{
 const {sin,cos,atan2,exp,min,max,hypot}=Math;
 const states=new WeakMap(),rows=96,length=.973;
 const q=new THREE.Quaternion(),bend=new THREE.Vector3(),tip=new THREE.Vector3();
 const curve=new Float32Array(2*(rows+1)),point=new Float32Array(3);
 function bind(m){
   const layers=[],glows=[];
   let sparks,advance;
   // This instance belongs to the game. Take the neutral stream once and
   // replace its looping preview wake so the two bends never accumulate.
   m.wake(0,0,0);
   m.wake=()=>{};
   // The studio loops its particle clock with the stride. In a live turn
   // or reversal the sparks should continue downstream through clip changes.
   const vortex=m.c.updateVortex;
   m.c.updateVortex=t=>vortex(typeof G!=='undefined'&&Number.isFinite(G.time)?G.time:t);
   m.c.updateVortex(0);
   for(const o of m.tail.children){
     if(o.isInstancedMesh)sparks=o.instanceMatrix;
     else if(o.isSprite||o.isPointLight)glows.push([o.position,o.position.toArray()]);
     else if(o.material?.isShaderMaterial){
       advance=o.material.uniforms.advance;
       const {position,normal}=o.geometry.attributes;
       const n=o.material.uniforms.shell?normal:null;
       n?.setUsage(THREE.DynamicDrawUsage);
       layers.push({position,rest:position.array.slice(),n,base:n?.array.slice()});
     }
   }
   const f={layers,glows,sparks,advance,lag:0,vx:0,vz:0,ready:false};
   states.set(m,f);
   return f
 }
 // Rotate each ring by its fraction of the waist's turn. Interpolation keeps
 // the mist, streamers and moving sparks on exactly the same curve as the
 // skin sampled later in LowerGear.pose for the leg and foot cuffs.
 function deform(src,i,out,n,base){
   const u=min(.999999,max(0,-src[i+1]/length)),w=u*u;
   const row=rows*w,j=Math.floor(row),t=row-j,k=2*j;
   const c=curve[k]+t*(curve[k+2]-curve[k]),s=curve[k+1]+t*(curve[k+3]-curve[k+1]);
   const x=src[i],z=src[i+2],rx=c*x+s*z,rz=c*z-s*x;
   out[i]=rx+w*bend.x;out[i+1]=src[i+1]+w*bend.y;out[i+2]=rz+w*bend.z;
   if(n){
     // Inverse transpose of the bend and twist for the cuff relief.
     const nx=c*base[i]+s*base[i+2],nz=c*base[i+2]-s*base[i],dw=-2*u/length;
     const da=rows*(curve[k]*curve[k+3]-curve[k+1]*curve[k+2]);
     const ny=(base[i+1]-dw*((bend.x+rz*da)*nx+(bend.z-rx*da)*nz))/(1+dw*bend.y);
     const r=1/Math.sqrt(nx*nx+ny*ny+nz*nz||1);
     n[i]=nx*r;n[i+1]=ny*r;n[i+2]=nz*r
   }
 }
 function pose(m,s,dt,grounded=true){
   if(!m.tail||!m.wake||!m.c?.updateVortex)return;
   const f=states.get(m)||bind(m),torso=m.tail.parent;
   const x=s.pos?.x||0,z=s.pos?.z||0,yaw=s.yaw||0;
   q.copy(torso.quaternion).multiply(m.tail.quaternion);
   const facing=yaw+atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y));
   // Integrate the shortest yaw arc, including the wrap through +/- pi.
   // Exact exponential decay gives comparable drag at low and high FPS.
   const h=min(.1,max(.001,dt||1/60));
   if(!grounded||!f.ready||hypot(x-f.x,z-f.z)>max(1.6,h*23)||dt>.25){
     f.vx=f.vz=f.lag=0
   }else{
     const a=exp(-h/.15),b=1-exp(-h/.115);
     const delta=atan2(sin(facing-f.facing),cos(facing-f.facing));
     f.lag=max(-1.95,min(1.95,a*f.lag-delta*(1-a)*.15/h));
     f.vx+=b*((s.vel?.x??(x-f.x)/h)-f.vx);
     f.vz+=b*((s.vel?.z??(z-f.z)/h)-f.vz)
   }
   f.facing=facing;f.x=x;f.z=z;f.ready=!!grounded;
   const speed=hypot(f.vx,f.vz),drag=min(.118,.75/max(.01,speed));
   if(f.advance)f.advance.value+=h*min(11,2.6*speed);
   // Inverse-transform the desired ground contact into the banked waist
   // frame. Never stretch the plume down to the floor while airborne.
   const sy=m.tail.scale.y,body=torso.position;
   tip.set(0,-length*sy,0).applyQuaternion(q).add(body);
   const c=cos(yaw),d=sin(yaw);
   if(grounded){
     bend.set(drag*(d*f.vz-c*f.vx)+.18*sin(f.lag)-tip.x,.037-tip.y,
       -drag*(d*f.vx+c*f.vz)-.095*(1-cos(f.lag))-tip.z).applyQuaternion(q.invert());
     bend.y=min(.31,max(-.38,bend.y/sy))
   }else bend.setScalar(0);
   for(let j=0;j<=rows;j++){
     const angle=f.lag*j/rows;
     curve[2*j]=cos(angle);curve[2*j+1]=sin(angle)
   }
   for(const {position,rest,n,base} of f.layers){
     const dst=position.array,norm=n?.array;
     for(let i=0;i<rest.length;i+=3)deform(rest,i,dst,norm,base);
     position.needsUpdate=true;if(n)n.needsUpdate=true
   }
   for(const [p,rest] of f.glows){deform(rest,0,point);p.fromArray(point)}
   if(f.sparks){
     const a=f.sparks.array;
     for(let i=12;i<a.length;i+=16)deform(a,i,a);
     f.sparks.needsUpdate=true
   }
 }
 return {pose}
})();
