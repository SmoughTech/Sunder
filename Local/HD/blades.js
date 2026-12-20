'use strict';
// A blade runs along +Y with its cutting edges on X. All section drawings
// below use millimetres from the original weapon socket, including the hilt.
window.PlayBlades=({base,T,metal,mat,add,cyl,gem,path,plate,grip,part,size})=>{
 const {face,edge,shade,black,gold,brass,leather,wrap,wood,bone,accent,jewel}=mat;
 const great=base==='greatsword',saber=base==='cutlass',short=base==='dagger';
 const mm=x=>x*.001, sides=[-1,1],scaled=p=>p.map(mm);
 const disk=(m,y,r,h,top=r)=>cyl(m,mm(top),mm(r),mm(h),[0,mm(y),0],undefined,12);
 const shard=(m,x,y,z,w,h,d)=>gem(m,scaled([w,h,d]),scaled([x,y,z]));
 function shape(m,points,depth,z=0,bevel=0){
   plate(m,points.map(scaled),mm(depth),mm(z),mm(bevel))
 }
 function inlay(m,points,z,thick=1){
   for(const f of sides)shape(m,points,thick,z*f)
 }
 function wire(m,points,r){
   path(m,points.map(scaled),mm(r),6)
 }
 // Each longitudinal strip has its own surface normal. The fuller is a true
 // hollow with a narrow metal floor, so the ridges catch the light in a swing.
 function forge(sections,cross,finish){
   if(part==='handle')return;
   const groups=new Map();
   for(const f of sides){
     let prior;
     for(const [y,x,w,h,bias=0] of sections){
       const row=cross.map(([u,v])=>[x+w*(u+bias*(1-Math.abs(u))),y,v*h*f]);
       if(prior)for(let i=0;i<finish.length;i++){
         const m=finish[i];
         if(!groups.has(m))groups.set(m,[]);
         const a=prior[i],b=prior[i+1],c=row[i+1],d=row[i],out=groups.get(m);
         if(f===1){out.push(...a,...b,...c);if(w)out.push(...a,...c,...d)}
         else{out.push(...a,...c,...b);if(w)out.push(...a,...d,...c)}
       }
       prior=row
     }
   }
   for(const [m,positions] of groups){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(positions.map(mm),3));
     g.computeVertexNormals();add(g,m)
   }
 }
 // A four-pointed maker's seal. Two stepped layers keep the enamel legible
 // from both faces of the pommel and the centre of the guard.
 function seal(y,z,r,stone=jewel){
   for(const f of sides){
     cyl(black,mm(r),mm(r),.004,scaled([0,y,z*f]),[Math.PI/2,0,0],8);
     cyl(brass,mm(.83*r),mm(.83*r),.003,scaled([0,y,(z+2)*f]),[Math.PI/2,0,0],8);
     shard(stone,0,y,(z+4)*f,r*.57,r*.88,r*.37)
   }
 }
 function pommel(y,r){
   const k=r*.69;
   shape(shade,[[-k,y+k],[0,y+r],[k,y+k],[r,y],[k,y-k],[0,y-r],[-k,y-k],[-r,y]],r*1.48,0,r*.11);
   seal(y,r*.74,r*.8);
   disk(brass,y+r*.83,r*.79,6,r*.93)
 }
 // Keep the smith's marks low against the blade, like damascened foil.
 // Each rare alloy has its own device above the guard.
 function mark(){
   const y=great?365:161,h=great?9:8,k=great?1:.77;
   const foil=(m,p)=>inlay(m,p.map(([u,v])=>[u*k,y+v*k]),h-1.2,3.6);
   const mirror=(m,p)=>{for(const s of sides)foil(m,p.map(([x,v])=>[x*s,v]))};
   if(metal==='star'){
     foil(gold,[[0,-48],[5,-9],[20,0],[5,9],[0,48],[-5,9],[-20,0],[-5,-9]]);
     for(const f of sides)shard(jewel,0,y,(h+.6)*f,5*k,12*k,2)
   }else if(metal==='dwarven'){
     mirror(gold,[[2,-42],[15,-14],[15,14],[3,38],[3,19],[9,9],[9,-8],[2,-23]])
   }else if(metal==='mythril'){
     mirror(jewel,[[2,-34],[18,11],[10,7],[12,35],[3,12],[10,13]])
   }else if(metal==='magmite'){
     foil(jewel,[[0,-50],[14,-8],[5,-15],[8,43],[-15,0],[-4,6]]);
   }else if(metal==='darksteel'){
     mirror(jewel,[[2,-40],[3,0],[18,32],[11,-8],[6,-16]])
   }
 }
 function forged(){
   const profile=[[-1,0],[-.75,.69],[-.31,1],[-.19,.69],[-.063,.69],[.063,.69],[.19,.69],[.31,1],[.75,.69],[1,0]];
   const rare=['mythril','star','darksteel','magmite','dwarven'].includes(metal);
   const vein=rare?accent:brass;
   if(part!=='handle'&&rare&&(great||base==='sword'))mark();
   const foot=size?size.socket-size.length:0;
   if(great){
     // Broad ricasso, secondary parrying ears, then a long taper to a steel point.
     forge([[55,0,33,11],[115,0,33,11],[163,0,25,10],[205,0,25,10],
       [216,0,48,10],[246,0,55,8],[259,0,37,9],[344,0,40,9],
       [920,0,29,7],[998,0,25,6],[1120,0,0,0]],profile,
       [edge,face,shade,black,vein,black,shade,face,edge]);
     inlay(brass,[[0,135],[6,160],[0,192],[-6,160]],8.6,5);
     if(part==='head')return;
     const wing=[[12,40],[50,44],[95,60],[130,88],[149,125],[118,110],
       [91,83],[62,79],[42,89],[46,72],[18,71]];
     for(const s of sides){
       const reflect=p=>p.map(([x,y])=>[s*x,y]);
       shape(shade,reflect(wing),35.4,0,3.4);
       inlay(brass,reflect([[25,47],[54,50],[94,64],[129,91],[142,116],[112,89],[82,71],[41,60]]),18,2);
       inlay(gold,reflect([[55,54],[94,64],[128,92],[106,79],[89,69]]),19.3);
       inlay(face,reflect([[33,63],[87,76],[62,74],[48,82],[51,70]]),18);
       for(const f of sides)shard(gold,s*126,99,19*f,5,6,2);
     }
     shape(brass,[[-38,55],[-18,33],[0,29],[18,33],[38,55],[21,86],[0,122],[-21,86]],41.2,0,2.6);
     inlay(shade,[[0,35],[30,55],[0,114],[-30,55]],21,1.6);
     seal(62,22,21);
     // Arrow-shaped crest runs up both sides of the ricasso.
     inlay(gold,[[-10,84],[0,90],[10,84],[0,107]],22.1,1.3);
     grip(size?foot+.05:-.232,.032,.0185,leather,wrap);
     disk(brass,-98,20,9);disk(gold,-98,21,3);
     disk(shade,31,22,11,27);disk(gold,26,23,3);
     pommel(size?foot*1000+26:-256,26)
   }else if(saber){
     // Single-edged clip point. Move the spine away from the sharpened edge
     // as the belly swells, then pull it back into the point.
     forge([[28,0,29,9,-.48],[88,0,30,9,-.48],[187,-4,29,8,-.48],
       [304,-11,28,8,-.48],[414,-22,29,7,-.42],[511,-39,35,6,-.38],
       [569,-49,35,6,-.24],[609,-63,26,4,-.09],[660,-91,0,0]],profile,
       [shade,face,shade,black,brass,black,shade,face,edge]);
     grip(-.115,.018,.0168,leather,wrap);
     // Swept basket, two pierced ribs and a rolled rear quillon.
     shape(brass,[[-62,46],[-44,26],[-23,19],[16,12],[57,4],[73,14],[47,36],[14,43],[-37,43],[-60,59]],33,0,2);
     wire(brass,[[36,21,0],[68,10,0],[80,-45,0],[60,-99,0],[17,-123,0],[0,-123,0]],7);
     for(const f of sides){
       wire(gold,[[8,27,16*f],[38,9,30*f],[65,-37,28*f],[66,-83,10*f],[46,-110,0]],4);
       wire(shade,[[24,21,16*f],[40,3,20*f],[50,-35,17*f],[52,-64,17*f],[66,-83,10*f]],3);
       shard(gold,-57,49,15*f,7,8,4)
     }
     seal(28,17,15);disk(brass,-119,23,14,19);shard(gold,0,-131,0,21,14,18)
   }else if(short){
     forge([[20,0,24,9],[52,0,24,9],[67,0,19,8],[108,0,20,8],[219,0,12,6],[280,0,0,0]],
       [[-1,0],[-.65,.6],[-.09,1],[.09,1],[.65,.6],[1,0]],[edge,face,vein,shade,edge]);
     if(part==='head')return;
     grip(size?foot+.033:-.091,.018,.0158,leather,wrap);
     for(const s of sides){
       shape(shade,[[0,16],[37*s,17],[54*s,39],[33*s,33],[21*s,40],[0,35]],25,0,1.5);
       inlay(gold,[[10*s,20],[35*s,20],[50*s,36],[34*s,28]],13,1.3)
     }
     seal(28,13,13);pommel(size?foot*1000+18:-106,18)
   }else{
     forge([[30,0,31,9],[85,0,32,9],[138,0,29,8],[465,0,24,7],
       [606,0,21,6],[666,0,17,5],[740,0,0,0]],profile,
       [edge,face,shade,black,vein,black,shade,face,edge]);
     if(part==='head')return;
     grip(size?foot+.042:-.115,.018,.017,leather,wrap);
     // The arming sword uses downturned quillons and a stepped lozenge.
     for(const s of sides){
       const reflect=p=>p.map(([x,y])=>[s*x,y]);
       shape(shade,reflect([[0,19],[51,17],[85,2],[101,6],[92,26],[65,42],[26,51],[0,52]]),29,0,2);
       inlay(brass,reflect([[14,25],[54,23],[91,9],[79,25],[51,34]]),15,1.5);
       for(const f of sides)shard(gold,85*s,17,f*16,5,6,3)
     }
     shape(brass,[[-31,34],[0,15],[31,34],[0,86]],35,0,2);
     inlay(black,[[-23,35],[0,22],[23,35],[0,76]],18,1.5);
     seal(40,19,15);pommel(size?foot*1000+23:-134,23)
   }
 }
 function knapped(){
   const glass=base==='obsidian_dagger',flint=base==='flint_knife';
   const tones=glass?[0x20162f,0x533d69,0x8779b8]:flint?[0x373c48,0x697384,0xc3c5c7]:[0x514641,0x867568,0xc4ad91];
   const [deep,mid,rim]=tones.map(t=>mat.paint(t,glass?.23:flint?.45:.82,glass?.32:.035));
   // Alternating flake scars and an uneven ridge. Asymmetric wood haft,
   // bound with hide and sinew rather than machined guard fittings.
   let rows;
   if(glass)rows=[[17,0,17,10],[43,0,22,11],[57,-1,30,12],[73,0,24,10],
     [97,1,27,12],[116,-1,25,11],[149,1,25,9],[190,2,20,9],[222,2,15,7],[300,0,0,0]];
   else if(flint)rows=[[16,0,16,10],[38,-1,20,11],[58,1,25,12],[78,-1,24,13],
     [98,-2,27,10],[111,0,24,10],[133,-1,27,11],[167,-4,22,9],[205,-9,18,8],[229,-11,11,5],[280,-18,0,0]];
   else rows=[[16,0,17,10],[41,2,25,13],[60,-1,30,15],[91,3,33,14],
     [118,-1,30,11],[149,-3,27,12],[178,-6,21,10],[223,-17,14,7],[260,-23,0,0]];
   rows.forEach((row,i)=>row.push(i%2?-.17:.21));
   forge(rows,[[-1,0],[-.72,.48],[-.17,.84],[.08,1],[.62,.54],[1,0]],[rim,mid,deep,mid,rim]);
   grip(-.091,.019,.016,wood,wrap);
   disk(leather,21,19,29,24);
   for(let j=0;j<4;j++)disk(j%2?wrap:bone,12+j*7,21+j*1.22,4);
   for(const f of sides){
     wire(wrap,[[-19,13,7*f],[-13,27,17*f],[5,40,15*f],[22,48,4*f]],2.5);
     wire(bone,[[18,15,7*f],[12,27,18*f],[-7,40,16*f],[-21,48,4*f]],2.3)
   }
   disk(leather,-92,20,16,17);
   shard(glass?mid:bone,0,-100,0,19,14,16);
   if(glass)seal(24,24,9,mid)
 }
 if(['stone_knife','flint_knife','obsidian_dagger'].includes(base))knapped();else forged()
};
