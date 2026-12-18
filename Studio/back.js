'use strict';
// Back items have a mounting surface of their own. The shell of the selected
// torso piece determines stand-off, never the colour or type of the back item.
window.BackGear=(()=>{
 const T=THREE,{sin,cos,abs,min,max,pow,PI}=Math,tau=2*PI;
 const {patch,merge,curve,ball,loops,paint,star}=Celestial;
 const {path,pin}=HDKit,packTypes=new Set(['satchel','backpack','explorer_pack']);
 const colour=(v,r=.63,m=.04)=>{const c=paint(v,r,m);c.side=T.DoubleSide;return c};
 const node=(p,name)=>{const o=new T.Group();p.add(o);o.name=name;return o};
 const antique=colour(0xd89741,.35,.72),polish=colour(0xffdc8c,.298,.73),dark=colour(0x301e21),
       oak=colour(0x5d2e15,.61),saddle=colour(0x88462a),rust=colour(0xb56737),sinew=colour(0xe7c492),
       green=colour(0x2a564a,.823),linen=colour(0xd6bc84,.87),cork=colour(0xaa754b),roll=colour(0x914032),
       glaze=colour(0x27958e,.26,.37);
 function leather(parent,isSmall,expedition){
   const base=isSmall?saddle:expedition?green:oak,flap=isSmall?rust:expedition?oak:saddle;
   const tube=(m,points,r=.0035,n=9)=>curve(parent,m,points,r,n,5);
   const dot=(at,r=.005)=>pin(parent,antique,at,r);
   const fill=x=>Math.sign(x)*pow(abs(x),.32);
   // A rounded leather gusset. The same cross-sections define both the
   // folded leather and the piping, including the two front pockets.
   function pouch(x,y,z,w,h,d,material,cap,large=true){
     const face=(a,t,out=0)=>{
       const b=(t-.5)*PI,u=fill(cos(b)),v=fill(sin(b));
       const gather=.0024*sin(9*a+2*t)*u*(large?1:.5);
       return [x+u*fill(sin(a))*(w+out+gather),y+h*v,z+u*fill(cos(a))*(d+out+gather)]
     };
     patch(parent,material,36,18,(u,t)=>face(tau*u,t),true);
     for(const t of [.137,.779])path(parent,dark,u=>face(u*tau,t,.002),.003,40);
     const lid=(u,t,out=0)=>{
       const a=2*u-1;
       const yy=h*(1.035-t*(large?.87:.946)+a*a*.211*t);
       const zz=d*(.035+1.055*min(1,Math.sin(min(1,t*2.77)*PI/2)))+out;
       return [x+a*(w+.0015)*(1-.08*pow(t,5)),y+yy,z+zz-.006*a*a+.0035*cos(PI*a)]
     };
     patch(parent,cap,22,16,lid);
     path(parent,dark,u=>lid(u,1,.001),.0034,22);
     for(const u of [.013,.987])path(parent,dark,t=>lid(u,t,.001),.003,12);
     const N=large?26:14;
     for(let j=0;j<N;j++)tube(sinew,[lid((j+.202)/N,.952,.0015),lid((j+.793)/N,.952,.0015)],large?.00145:.001,2);
     if(!large){
       const c=lid(.5,.826,.002);
       ball(parent,antique,c,[.008,.008,.005],10);
     }
     return lid
   }
   function buckle(x,y,z,scale){
     const f=(a,b)=>[x+a*scale,y+b*scale,z+.002];
     const strip=(u,t)=>[x+(u-.5)*.031*scale,y+(.065-.124*t)*scale,z+.002+.003*sin(t*PI)];
     patch(parent,oak,5,8,strip);
     for(const s of [-1,1]){
       tube(antique,[f(s*.021,-.017),f(s*.021,.017)],.0034,2);
       tube(polish,[f(-.021,s*.017),f(.021,s*.017)],.0033,2)
     }
     tube(antique,[f(0,.017),f(0,-.006)],.0029,2);dot(strip(.5,.115),.0041)
   }
   const H=isSmall?.108:.176,D=isSmall?.051:.078,W=isSmall?.154:.151;
   const lid=pouch(0,0,0,W,H,D,base,flap);
   if(isSmall){
     buckle(0,.003,.064,1.17);
     for(const s of [-1,1]){
       dot(lid(.5+s*.406,.817,.002),.006);
       loops(parent,antique,[s*.151,.042,0],.018,.0036,[0,PI*.5,0]);
       tube(dark,[[s*.138,-.072,.043],[s*.145,-.085,.031],[s*.138,-.095,-.024]],.005)
     }
   }else{
     for(const s of [-1,1]){
       pouch(s*.072,-.059,.093,.065,.066,.028,saddle,rust,false);
       buckle(s*.085,.04,.094,.78);
       dot([s*.119,.113,.089]);
       tube(dark,[[s*.133,.158,-.049],[s*.154,.01,-.036],[s*.13,-.167,-.041]],.009);
       for(let i=0;i<3;i++)dot([s*.151,-.141+i*.092,.014])
     }
     tube(oak,[[-.058,.165,0],[-.043,.217,0],[.043,.217,0],[.058,.165,0]],.011);
     ball(parent,dark,[0,.104,.093],[.036,.037,.009],14);
     loops(parent,antique,[0,.104,.1],.031,.0036);
     star(parent,polish,[0,.104,.103],.024,.395,.0025,4)
   }
   if(!expedition)return;
   // A field pack carries a strapped bedroll with a spiral cross section,
   // a stoppered flask and two parchments in a stitched side quiver.
   for(const s of [-1,1]){
     tube(oak,[[s*.119,-.201,-.071],[s*.119,.244,-.071]],.012,4);
     dot([s*.119,.244,-.071],.013)
   }
   const mat=(a,t,r=0)=>{
     const rr=.066+.004*cos(t*tau*3)+r;
     return [(t-.5)*.44,.226+rr*sin(a),.027+rr*cos(a)]
   };
   patch(parent,roll,32,32,(u,t)=>mat(u*tau,t),true);
   for(const s of [-1,1]){
     const x=s*.22;
     ball(parent,roll,[x,.226,.027],[.006,.069,.069],18);
     path(parent,sinew,t=>[x+.006*s,.226+t*.066*sin(t*tau*3.1),.027+t*.066*cos(t*tau*3.1)],.0022,63);
     patch(parent,oak,32,5,(u,t)=>mat(u*tau,.5+s*.246+.077*(t-.5),.004),true);
     for(const t of [.096,.177])path(parent,sinew,u=>mat(u*tau,.5+s*(.49-t*.248),.001),.0028,32);
     buckle(.108*s,.226,.103,.697)
   }
   for(let i=0;i<2;i++){
     const top=.129-i*.05,x=.181+i*.018,z=-.006+i*.048;
     tube(linen,[[.166,-.102,z],[x,top,z]],.025,7);
     for(let j=0;j<3;j++)loops(parent,j===1?oak:antique,[x-.002,top-.036-.006*j,z],.025,.003,[PI/2,0,0]);
     loops(parent,sinew,[x,top,z],.023,.002,[PI/2,0,0]);
     ball(parent,cork,[x,top-.003,z],[.02,.003,.02],10)
   }
   pouch(.178,-.075,.013,.035,.07,.044,oak,rust,false);
   ball(parent,glaze,[-.188,-.045,.018],[.049,.071,.054],18);
   tube(glaze,[[-.188,.011,.018],[-.188,.051,.018]],.025,3);
   tube(cork,[[-.188,.049,.018],[-.188,.074,.018]],.019,3);
   for(const [y,r] of [[.046,.026],[.032,.024],[-.061,.052]])loops(parent,antique,[-.188,y,.018],r,.004,[PI/2,0,0]);
   tube(oak,[[-.14,.019,.018],[-.185,.018,.071],[-.235,-.01,.018],[-.192,-.115,.021],[-.157,-.086,.045]],.009,16)
 }
 // Measure only the spine column behind the shoulder blades. Excluding the
 // head, weapons and tail keeps the socket fixed throughout the animation.
 function measure(m){
   const t=m.c.segs.torso,rat=m.id==='rat-king';
   const local=new T.Matrix4().copy(t.matrixWorld).invert(),from=new T.Matrix4(),v=new T.Vector3();
   // The top of a shoulder e.g. on a skeleton sits in a different place
   // than a cuirass on the same rig. Sample a compact depth map once on
   // equip, in torso coordinates, to fit the front of each leather strap.
   const map=new Float32Array(43*44),scale=rat?1.83:1;
   let depth=rat?.291:.121;
   t.traverseVisible(o=>{
     if(!o.isMesh||o.isInstancedMesh||o.userData.dynamic||!o.geometry.attributes.position)return;
     const pos=o.geometry.attributes.position;
     from.multiplyMatrices(local,o.matrixWorld);
     const step=max(1,Math.floor(pos.count/1800));
     for(let i=0;i<pos.count;i+=step){
       v.fromBufferAttribute(pos,i).applyMatrix4(from);
       if(abs(v.x)<(rat?.167:.088)&&v.y>.193&&v.y<.437&&-v.z>depth)depth=-v.z;
       const x=Math.round(21+v.x*74/scale),y=Math.round((v.y-.152)*85);
       if(x>=0&&x<43&&y>=0&&y<44&&v.z>0)map[x+43*y]=max(map[x+43*y],v.z)
     }
   });
   const front=(x,y)=>{
     const a=21+x*74/scale,b=(y-.152)*85;
     let z=.066*scale;
     for(let i=max(0,Math.round(a)-3);i<=min(42,Math.round(a)+3);i++){
       for(let j=max(0,Math.round(b)-3);j<=min(43,Math.round(b)+3);j++){
         z=max(z,map[i+j*43]-.002*scale*((a-i)**2+(b-j)**2))
       }
     }
     return min(z,.268*scale)
   };
   return {depth:min(rat?.518:.257,depth),front}
 }
 function carry(m,info){
   const spider=m.spider,rat=m.id==='rat-king',horse=!!m.c.horse,small=info.kind==='satchel';
   const root=node(spider?spider.abdomen:m.c.segs.torso,info.name);
   const bag=node(root,'Leatherwork');
   leather(bag,small,info.kind==='explorer_pack');merge(bag);
   if(spider){
     bag.rotation.set(-PI/2,0,0);bag.scale.set(1.65,1.51,1.34);bag.position.set(0,small?.647:.673,-.526);
     for(const s of [-1,1]){
       const belt=(u,v,d=0)=>{
         const a=(u-.5)*4.04,b=.123+s*(small?.148:.308)+(v-.5)*.12,r=cos(b)*(1+.13*sin(b));
         return [(.587+d)*sin(a)*r,.103+(.521+d)*cos(a)*r,-.459-(.703+d)*sin(b)]
       };
       patch(root,oak,56,5,belt);
       for(const v of [.055,.945])path(root,rust,t=>belt(t,v,.003),.006,44);
       for(const u of [.316,.684])ball(root,antique,belt(u,.5,.003),[.013,.014,.013],10)
     }
   }else{
     const {depth:z,front}=measure(m),scale=rat?1.494:horse?.82:1;
     const height=rat?.561:m.gear.torso?.517:.495,dx=small?(rat?-.098:-.055):0;
     bag.rotation.set(0,PI,small?.144:0);
     bag.scale.set(scale,rat?1.21:horse?.714:1,rat?1.334:1);
     bag.position.set(dx,horse?.315:small?.249:rat?.314:.299,-z-(small?.043:.069)*(rat?1.31:1));
     const straps=small?[1]:[-1,1];
     for(const s of straps){
       const a=rat?.203:.126,extent=rat?.331:min(.193,z+.006);
       const pts=[[dx+s*(small?.124:.104)*scale,bag.position.y+(small?.068:.117),-z-.017],
        [s*a,height-.061,-.903*z],[s*a,height+.011,-.082],[s*a,height+.033,.012],[s*a,height-.018,.571*extent],
        [s*a,height-.094,extent*.713],[s*(small?-.117:.15)*scale,.224,extent*.632],
        [small?-.177*scale:s*.186*scale,.17,0],[small?-.142*scale:s*.148*scale,.169,-z]];
       const base=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)));
       const anchors=Array.from({length:41},(_,i)=>{
         const v=base.getPoint(i/40);
         if(i>=20&&i<=33){
           const limit=front(v.x,v.y),blend=min(1,(i-19)/3,(34-i)/2);
           v.z+=blend*(limit+.011-v.z)
         }
         return v
       });
       const arc=new T.CatmullRomCurve3(anchors);
       const ribbon=(u,v,d=0)=>{
         const route=arc.getPoint(u),w=(.5-v)*.036*scale;
         return [route.x+w,route.y+(small?min(1,max(0,(u-.612)*12))*min(1,max(0,(.86-u)*16))*-w:0),route.z+d]
       };
       patch(root,oak,54,4,ribbon);
       for(const v of [.055,.945])path(root,rust,t=>ribbon(t,v,.001),.0021,44);
       const loc=ribbon(.636,.5,.003);ball(root,antique,loc,[.013,.015,.005],9)
     }
   }
   merge(root)
 }
 function fit(m){
   if(!m.gear.back)return;
   const info=Slots.info('back',m.gear.back);
   if(packTypes.has(info.kind)){carry(m,info);return}
   if(!m.spider)m.cloth=StudioCloth.attach(m,info.color,info,measure(m))
 }
 return {fit}
})();
