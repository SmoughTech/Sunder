'use strict';
// Only confirmed casts reach this renderer. No timers, changes to actors or
// persistent trap locations. All trails share a single, bounded mesh.
window.PlayRaceFX=(()=>{
 const T=THREE,V=T.Vector3,{min,max,sin,cos,PI,atan2}=Math,turn=2*PI;
 const sat=x=>max(0,min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
 const cyan=0x66e5ff,white=0xeaffff,gold=0xffd67c,rose=0xff7157,
       poison=0xbbee42,jade=0x48e1ae;
 const spells={wind_step:.65,gale_burst:.84,rat_swarm:4,rat_scurry:4,
   web_snare:.45,web_trip:2.5,venom_fang:4,stone_gaze:2,serpent_lash:.56};
 const pending=[],position=new V(),tangent=new V(),edge=new V(),view=new V();
 const colors=new Map(),tone=hex=>{
   if(!colors.has(hex))colors.set(hex,new T.Color(hex));
   return colors.get(hex)
 };
 const actor=id=>Net.chars.get(id)?.c||(id===Net.myId?G.player:null);
 const floor=(c,x,z)=>c?.gyS??c?.groundY??GH(x,z);
 const out=c=>c?.gone||c?.state==='dead'||c?.fow||c?.hiddenFx;
 // Small silhouettes read as a separate pack, outside the Rat King's court.
 // Build one coloured mesh shared by every member. Tails deform separately.
 function rat(){
   const pos=[],tint=[];
   const ball=new T.SphereGeometry(1,8,5).toNonIndexed();
   const v=ball.attributes.position;
   function oval(x,y,z,w,h,d,color){
     const c=tone(color);
     for(let j=0;j<v.count;j++){
       pos.push(x+v.getX(j)*w,y+v.getY(j)*h,z+v.getZ(j)*d);
       tint.push(c.r,c.g,c.b)
     }
   }
   oval(0,.105,-.049,.086,.091,.17,0x482e36);
   oval(0,.113,.102,.074,.067,.092,0x794346);
   oval(0,.086,.18,.043,.032,.05,0xc4816e);
   for(const s of [-1,1]){
     oval(s*.054,.177,.075,.036,.038,.014,0xb55b53);
     oval(s*.052,.129,.159,.013,.013,.013,0xffca46)
   }
   ball.dispose();
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('color',new T.Float32BufferAttribute(tint,3));g.computeVertexNormals();return g
 }
 function batch(){
   const root=new T.Group();root.name='Lineage effects';
   const g=new T.BufferGeometry(),capacity=16384;
   const P=new T.BufferAttribute(new Float32Array(capacity*3),3);
   const C=new T.BufferAttribute(new Float32Array(capacity*4),4);
   const I=new T.BufferAttribute(new Uint16Array(capacity*3),1);
   for(const a of [P,C,I])a.setUsage(T.DynamicDrawUsage);
   g.setAttribute('position',P);g.setAttribute('color',C);g.setIndex(I);
   const ribbons=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
     depthWrite:false,side:T.DoubleSide,toneMapped:false}));
   ribbons.frustumCulled=false;ribbons.renderOrder=4;root.add(ribbons);
   function instances(geometry,options,n){
     const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(options),n);
     mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;
     root.add(mesh);return mesh
   }
   const rats=instances(rat(),{vertexColors:true},72);
   const stones=instances(new T.OctahedronGeometry(1),{color:0x92a196},120);
   const obj=new T.Object3D();
   let cursor=0,indices=0;
   scene.add(root);
   return {
     rats,stones,
     begin(){
       if(!root.parent)scene.add(root);
       cursor=indices=rats.count=stones.count=0
     },
     put(mesh,x,y,z,yaw,roll,sx,sy,sz){
       if(mesh.count>=mesh.instanceMatrix.count)return;
       obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);obj.rotation.set(0,yaw,roll,'YXZ');
       obj.updateMatrix();mesh.setMatrixAt(mesh.count++,obj.matrix)
     },
     // Parallel ribbons keep their width in world units from all camera angles.
     line(steps,width,color,alpha,point,taper=true){
       if(alpha<.007||cursor+2*(steps+1)>capacity)return;
       const c=tone(color);
       for(let j=0;j<=steps;j++){
         const u=j/steps,q=point(u),i=cursor;
         const f=taper?.045+.955*sin(PI*u):1;
         if(j===0){
           position.copy(q);tangent.subVectors(point(1/steps),position)
         }else{
           tangent.subVectors(q,position);position.copy(q)
         }
         view.subVectors(camera.position,position);
         edge.crossVectors(tangent,view).normalize().multiplyScalar(.5*width*f);
         P.setXYZ(i,position.x+edge.x,position.y+edge.y,position.z+edge.z);
         P.setXYZ(i+1,position.x-edge.x,position.y-edge.y,position.z-edge.z);
         C.setXYZW(i,c.r,c.g,c.b,alpha);C.setXYZW(i+1,c.r,c.g,c.b,alpha);
         if(j){
           const a=I.array;a[indices++]=i-2;a[indices++]=i-1;a[indices++]=i;
           a[indices++]=i;a[indices++]=i-1;a[indices++]=i+1
         }
         cursor+=2
       }
     },
     finish(){
       root.visible=!!(indices||rats.count||stones.count);
       ribbons.visible=!!indices;g.setDrawRange(0,indices);
       if(indices){
         I.updateRange.count=indices;P.updateRange.count=cursor*3;C.updateRange.count=cursor*4;
         I.needsUpdate=P.needsUpdate=C.needsUpdate=true
       }
       for(const mesh of [rats,stones]){
         mesh.visible=!!mesh.count;
         if(mesh.count){mesh.instanceMatrix.updateRange.count=mesh.count*16;mesh.instanceMatrix.needsUpdate=true}
       }
     }
   }
 }
 let fx=null;
 const pt=new V(),sample=(p,a,r,h)=>pt.set(p.x+sin(a)*r,p.y+h,p.z+cos(a)*r);
 const plus=(p,a,x,y,z)=>pt.set(p.x+sin(a)*z+cos(a)*x,p.y+y,p.z+cos(a)*z-sin(a)*x);
 // Secondary particles use the native capped pool and share its terrain drag.
 function motes(e,p){
   if(typeof FXS==='undefined')return;
   const cloud=(p,col,n,h,r,s)=>{
     for(let i=0;i<n;i++){
       const a=turn*i/n+sin(2.4*i)*.14,dy=sin(4.7*i);
       const origin=sample(p,a,r+.06*dy,h+.17*dy);
       FXS.spawn(origin,sin(a)*s,.47+1.2*Math.abs(dy),cos(a)*s,col,.29+.28*Math.abs(cos(6.1*i)),3.5)
     }
   };
   if(e.a==='gale_burst')cloud(p,cyan,40,.48,.22,8.5);
   else if(e.a==='wind_step')cloud(p,white,13,.97,.27,1.1);
   else if(e.a==='web_trip')cloud(p,white,16,.26,.62,-1.46);
   else if(e.a==='rat_swarm')cloud(p,gold,18,.14,.6,2.6);
   else if(e.a==='rat_scurry')cloud(p,rose,10,.34,.32,1.9);
   else {
     const victims=e.a==='venom_fang'?[e.t]:e.targets||[];
     for(const id of victims.slice(0,8)){
       const c=actor(id);
       if(!c||out(c))continue;
       const x=c.pos.x,z=c.pos.z;
       cloud(new V(x,floor(c,x,z),z),e.a==='venom_fang'?poison:e.a==='stone_gaze'?gold:jade,12,.93,.19,1.38)
     }
   }
 }
 function event(e){
   if(!e||!Object.hasOwn(spells,e.a))return false;
   const c=actor(e.id);
   if(e.a==='web_snare'&&e.id!==Net.myId)return true;
   if(out(c)&&e.a!=='web_trip')return true;
   const x=e.x??c?.pos.x,z=e.z??c?.pos.z;
   if(!Number.isFinite(x+z)||(G.player&&Math.hypot(x-G.player.pos.x,z-G.player.pos.z)>41))return true;
   const p=new V(x,floor(e.a==='web_trip'?actor(e.t):c,x,z),z);
   const yaw=Number.isFinite(e.dx+e.dz)?atan2(e.dx,e.dz):e.yaw??c?.yaw??0;
   if(pending.length>=24)pending.shift();
   pending.push({a:e.a,t:0,life:spells[e.a],who:e.id,target:e.t,targets:e.targets?.slice(0,12),
     r:e.r,yaw,p,q:p.clone()});
   motes(e,p);
   const sounds={wind_step:'whoosh',gale_burst:'whoosh',venom_fang:'squish',serpent_lash:'whoosh'};
   if(sounds[e.a])SFX[sounds[e.a]](p);
   else if(e.a==='web_trip'||e.a==='web_snare')SFX.tone({f:740,f2:310,dur:.18,v:.09,type:'triangle',pos:p});
   else if(e.a==='stone_gaze')SFX.tone({f:185,f2:64,dur:.55,v:.17,type:'triangle',pos:p});
   else SFX.noise({f:1400,f2:540,q:.7,dur:.32,v:.11,pos:p});
   return true
 }
 function draw(o){
   const {a,t,life,p,q,yaw}=o,u=sat(t/life),fade=smooth((life-t)/min(.33,life*.44));
   const c=actor(o.who),victim=actor(o.target);
   const {line,put,stones,rats}=fx;
   if(a==='web_trip'||a==='venom_fang'){
     if(out(victim)||(!victim&&a==='venom_fang'))return;
     if(victim)q.set(victim.pos.x,floor(victim,victim.pos.x,victim.pos.z),victim.pos.z)
   }else if(c){
     if(out(c))return;
     q.set(c.pos.x,floor(c,c.pos.x,c.pos.z)+(c.airY||0),c.pos.z)
   }
   if(a==='wind_step'||a==='rat_scurry'){
     const dash=a==='wind_step';
     const len=dash?min(6,Math.hypot(q.x-p.x,q.z-p.z)):min(1.3,Math.hypot(c?.vel?.x||0,c?.vel?.z||0)*.25);
     const dir=dash?yaw:c?.yaw??yaw;
     for(let i=0;i<(dash?6:3);i++){
       const angle=turn*i/(dash?6:3)+t*8;
       line(18,dash?.095:.056,i%2?(dash?cyan:rose):gold,fade*.88,v=>{
         const twist=angle+v*3.8,r=(dash?.49:.36)*(1-v*.6);
         return plus(q,dir,cos(twist)*r,(dash?.87:.48)+sin(twist)*r,.16-v*(.59+len))
       })
     }
   }else if(a==='gale_burst'){
     // Three successive pressure fronts, broken into spun, feathered vanes.
     for(let j=0;j<3;j++){
       const b=sat((u-.093*j)*1.24),r=(o.r||4.5)*(.085+.915*(1-(1-b)**2));
       if(b<=0)continue;
       for(let i=0;i<5;i++){
         const angle=i*turn/5+j*.43+2.2*b;
         line(16,j===1?.14:.073,j===1?cyan:white,fade*(j===1?.64:.86),v=>{
           const a=angle+1.32*v;
           return sample(p,a,r-.25*v,.13+j*.16+v*v*.67+.13*sin(a*5))
         })
       }
     }
   }else if(a==='web_trip'||a==='web_snare'){
     const snare=a==='web_trip',n=9;
     const r=(snare?o.r||1.25:.49)*(.2+.8*smooth(t/.15));
     const h=snare?.78*smooth((t-.05)/.18):.21;
     const silk=(j,b)=>sample(q,j*turn/n,r*(.2+.8*b),.07+h*(1-b)**2+.035*cos(j*4)*b);
     for(let i=0;i<n;i++){
       line(8,.028,white,.96*fade,v=>silk(i,v),false);
       for(let j=0;j<5;j++){
         const b=j*.244;
         line(4,.02,j%2?cyan:white,.92*fade,v=>silk(i+v,b-.054*sin(PI*v)),false)
       }
     }
   }else if(a==='rat_swarm'){
     const strength=smooth(t/.35)*fade,r=(o.r||3)*(.19+.81*strength);
     for(let i=0;i<14;i++){
       const phase=turn*i/14,angle=phase+t*(i%3?2.22:-3.06),rho=r*(.78+.185*cos(phase*5+3*t));
       const facing=angle+(i%3?1:-1)*PI*.5+.32*sin(phase*5+t*3);
       const x=q.x+sin(angle)*rho,z=q.z+cos(angle)*rho;
       const ground=GH(x,z),y=(Math.abs(ground-q.y)<.7?ground:q.y)+.04;
       const step=sin(19*t+i*1.73);
       put(rats,x,y+.032*step,z,facing,.13*step,strength,strength,strength*(1.14+.16*step));
       line(8,.033,0xcd755e,.92*fade,b=>{
         const side=.073*sin(7*b-t*14)*b,d=-.19-.33*b;
         return pt.set(x+sin(facing)*d+cos(facing)*side,y+.055*(1-b),z+cos(facing)*d-sin(facing)*side)
       },false);
       line(10,.032,i%3?rose:gold,.62*strength,v=>sample(q,angle-(i%3?.27:-.28)*v,rho,.088+.033*cos(phase+v*3)))
     }
   }else if(a==='venom_fang'){
     if(t<.45){
       for(const s of [-1,1])line(18,.097,poison,smooth((.45-t)/.22),v=>{
         const k=v*smooth(t/.14),d=sin(PI*k)*s*.32;
         return pt.set(p.x+(q.x-p.x)*k+cos(yaw)*d,p.y+.67+(q.y-p.y)*k+.44*sin(PI*k),
           p.z+(q.z-p.z)*k-sin(yaw)*d)
       })
     }
     for(let j=0;j<5;j++)line(9,.047,poison,.84*fade,v=>{
       const pulse=(t*1.2+j*.2)%1;
       return sample(q,turn*j/5+t*2+v*.38,.36-.13*pulse,.05+pulse*(1+.13*sin(j))+.23*v)
     })
   }else if(a==='stone_gaze'){
     const flash=smooth((.64-t)/.43),angle=PI/4;
     if(flash){
       for(const s of [-1,1]){
         line(12,.072,gold,flash,v=>plus(p,yaw,(v-.5)*1.41,2.36+.23*s*sin(v*PI),.26));
         line(22,.062,jade,flash*.84,v=>sample(p,yaw+s*angle,v*(o.r||6),1.74-1.6*v))
       }
       line(7,.14,jade,flash,v=>plus(p,yaw,0,2.16+.4*v,.26));
       for(let j=0;j<3;j++)line(32,j===0?.132:.05,j===0?jade:gold,flash*.71,v=>
         sample(p,yaw+(2*v-1)*angle,(o.r||6)*smooth((t-j*.044)/.36),.12+j*.091))
     }
     // Only the targets the server petrified grow stone. A hit can free them early.
     for(const id of o.targets||[]){
       const c=actor(id);
       if(!c||out(c)||t>.30&&!(c.frozen>0))continue;
       const x=c.pos.x,z=c.pos.z,y=floor(c,x,z);
       for(let j=0;j<9;j++){
         const a=j*turn/9,scale=smooth((t-.012*j)/.17)*fade,h=(.35+.19*sin(2.4*j))*scale;
         put(stones,x+sin(a)*.31,y+h*.52,z+cos(a)*.31,a,.15*cos(j*7),.177*scale,h,.18*scale)
       }
     }
   }else if(a==='serpent_lash'){
     for(const side of [-1,1]){
       const sweep=smooth((u-(side>0?.092:0))/.74);
       const arc=v=>yaw+side*1.222*(1-2*sat(sweep-.34*(1-v)));
       const limb=v=>sample(p,arc(v)+.076*sin(10*v-18*t),(.21+v*(o.r||3)*.93)*(.22+.78*sin(PI*u)),
         1.59-v*.73+.14*sin(v*9-19*t));
       line(38,.164,jade,.96*fade,limb);
       line(38,.054,gold,fade,v=>{const q=limb(v);q.y+=.042;return q});
       for(let i=0;i<8;i++)line(4,.031,white,.9*fade,v=>limb((i+.43+v*.25)/8))
     }
   }
 }
 function update(dt){
   if(!pending.length)return;
   fx??=batch();fx.begin();
   for(let i=pending.length-1;i>=0;i--){
     const e=pending[i];e.t+=dt;
     if(e.t>=e.life||!G.player)pending.splice(i,1);
     else draw(e)
   }
   fx.finish()
 }
 return {event,update}
})();
