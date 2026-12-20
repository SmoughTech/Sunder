'use strict';
// Keep Three's area-weighted accumulation order, working directly on
// the packed dynamic buffers of live fingers and fitted armor.
function liveNormals(g){
 const {position:p,normal:n}=g.attributes,idx=g.index;
 // Let Three allocate the first normal buffer and handle other layouts.
 if(!idx||idx.itemSize!==1||idx.isInterleavedBufferAttribute||
    p?.itemSize!==3||n?.itemSize!==3||p.count!==n.count||
    p.isInterleavedBufferAttribute||n.isInterleavedBufferAttribute||
    !(p.array instanceof Float32Array)||!(n.array instanceof Float32Array))return g.computeVertexNormals();
 const P=p.array,N=n.array,I=idx.array;
 N.fill(0);
 for(let j=0;j<I.length;j+=3){
   const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
   const ux=P[c]-P[b],uy=P[c+1]-P[b+1],uz=P[c+2]-P[b+2];
   const vx=P[a]-P[b],vy=P[a+1]-P[b+1],vz=P[a+2]-P[b+2];
   const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
   N[a]+=x;N[a+1]+=y;N[a+2]+=z;
   N[b]+=x;N[b+1]+=y;N[b+2]+=z;
   N[c]+=x;N[c+1]+=y;N[c+2]+=z
 }
 for(let j=0;j<N.length;j+=3){
   const x=N[j],y=N[j+1],z=N[j+2],scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
   N[j]=x*scale;N[j+1]=y*scale;N[j+2]=z*scale
 }
 n.needsUpdate=true
}

// Build-time adaptations are only applied to the private copy loaded by the game.
// A changed Studio module must fail the HD build, never silently mismatch a slot.
module.exports=function fitSource(file,source){
 const name=file.replace(/\\/g,'/').split('/').slice(-2).join('/');
 source=source.replace(/\r\n/g,'\n');
 function edit(old,newText){
   if(!source.includes(old))throw Error('Play fitting needs review: '+name+' / '+old);
   source=source.replace(old,()=>newText)
 }
 switch(name){
  // The game places contacts in world space. Keep the studio's existing
  // limb and skinning routines and expose only what the live rigs need.
  case 'Djinn/forms.js':
   edit('g.setIndex(I);mesh(g,mat,p)','g.setIndex(I);mesh(g,mat,p).userData.liveSolid=true');
   break;
  case 'Studio/skitter.js':
   edit('return {build,sample,distance:', 'return {build,sample,solve,distance:');
   break;
  case 'Studio/gorgon-coil.js':
   edit('curve.update(clip,phase);\n   const {yaw}=curve.pose;',
     'curve.update(clip,phase);const yaw=this?.playSolve?.(curve,clip,phase)??curve.pose.yaw;');
   break;
  case 'Studio/rat-king.js':
   edit('function makeTail(p,k){','function makeTail(p,k,m){');
   edit('m.tail=makeTail(root,k);','m.tail=makeTail(root,k,m);');
   edit('const attr=a.geometry.attributes.position;','const attr=m.tailAttr=a.geometry.attributes.position;');
   break;
  case 'Studio/grip-fit.js': {
   // Reaching across a breastplate engages the shoulder, especially on
   // short, broad builds. Let the socket protract before extending the elbow.
   // Stagger paired gauntlets vertically when chambering a blade.
   // Keep the IK bend plane outside the ribs as the right elbow rises.
   const bend='const pole=v(sign*(paired?.94:.61),-1,-.335);';
   edit(bend,bend+`
    if(geo.stack) {
      pole.x+=sign*.34*geo.stack;
      pole.y+=(sign<0?1.64:-.22)*geo.stack;
    }`);
   const aim=`if(i<2){
       probe.subVectors(p,el).projectOnPlane(axis);`;
   edit(aim,`if(B.stack&&i<2){
       const guide=v(0,sign,.17).projectOnPlane(axis).normalize();
       approach.lerp(guide,B.stack*.91).normalize()
     }else if(i<2){
       probe.subVectors(p,el).projectOnPlane(axis);`);
   const slide='shoulder.x-=sign*weight*(.009+.023*B.broad)*sc*lean;';
   edit(slide,slide+`
      if(m.liveGrip){
        const reach=clamp((shoulder.distanceTo(contact.point)/B.natural-.77)*2.5)*weight;
        shoulder.z+=reach*(.027+.049*B.broad)*sc;
        shoulder.x-=sign*reach*(.014+.033*B.broad)*sc
      }`);
   break;
  }
  case 'Studio/wardrobe.js':
   edit('const req=StudioArmory.base(g);','if(input.live)g.live=input.live; const req=StudioArmory.base(g);');
   edit('position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()',
        'position.needsUpdate=true;liveNormals(g);g.computeBoundingSphere()');
   break;
  case 'Studio/roster.js':
   edit('if(val?.slot===slot)',"if(val?.slot===slot||slot==='off'&&SH.offhandable(name))");
   edit('pos:new THREE.Vector3(),yaw:0,equip','...requested.live?.app,pos:new THREE.Vector3(),yaw:0,equip');
   break;
  case 'Studio/hd-kit.js':
   edit('function palette(id,armored){','function palette(id,armored,app){');
   edit('skin:paint(skin,.68),hair:paint(hair,.85)','skin:paint(app?.skin??skin,.68),hair:paint(app?.hair??hair,.85)');
   edit('const k=palette(id,armored);k.fx=[];k.helmet=helmet;',`const live=c.studioGear?.live,app=live?.app;
  const k=palette(id,armored,app);k.fx=[];k.helmet=helmet;
  k.bald=app?.hairStyle===2;
  k.longHair=app?.hairStyle===1;
  k.beard=app?.beard;
  if(Number.isInteger(app?.dye)){
    const dye=app.dye;
    k.second.color.setHex(dye);
    k.accent.color.setHex(dye).multiplyScalar(.55);
    k.enamel.color.copy(k.accent.color).multiplyScalar(.6);
    if(id==='vampire') k.ink.color.setHex(dye).multiplyScalar(.75);
    if(id==='halfling') k.cloth.color.setHex(dye);
  }`);
   break;
  case 'Studio/hands.js':
   // Free hands follow the same continuous speed blend as their elbows.
   edit("const rest=(clip==='idle'||clip==='walk')?.23:.073;",
        "const rest=data.rest??((clip==='idle'||clip==='walk')?.23:.073);");
   break;
  case 'Studio/hand-mesh.js':
   edit('tintColor=colors[id]??HDKit.stock[id][0]','tintColor=m.gear.live?.app?.skin??colors[id]??HDKit.stock[id][0]');
   // Expose the authored grids only to the game's distance renderer.
   edit('const obj=patch(base,palm,72,58,','const obj=hand.palmMesh=patch(base,palm,72,58,');
   edit('return Object.assign(hand,{fingers,tips,update})',
        'return Object.assign(hand,{fingers,tips,update,source:{digits,thenar,membranes,steel,polish,claw,nails,bone,palm,piece}})');
   // HandMesh and Wardrobe share the outer private PlayHD closure.
   edit('window.HandMesh=(()=>{',liveNormals.toString()+'\nwindow.HandMesh=(()=>{');
   for(const [attr,geo] of [['v','g'],['a','g'],['pos','geometry'],['p','web']]){
    edit(attr+'.needsUpdate=true;'+geo+'.computeVertexNormals()',attr+'.needsUpdate=true;liveNormals('+geo+')')
   }
   // Compare with the last deformation, so small movements accumulate.
   // Wrist, cuff and weapon placement still run on every pose.
   edit('function update(curl,grip){',`let drawn,drawnGrip;
  function update(curl,grip){
    if(drawn&&grip===drawnGrip&&curl.every((v,i)=>Math.abs(v-drawn[i])<.3))return;
    deform(curl,grip);
    if(!drawn)drawn=new Float64Array(curl.length);
    drawn.set(curl);drawnGrip=grip
  }
  function deform(curl,grip){`);
   break;
  case 'Studio/foot-hair.js':
   edit('const colors=[0xb25a21,','const colors=c.studioGear?.live?.app?.hair!=null?[.53,.89,1.12,1.38,1.64].map(v=>k.hair.color.clone().multiplyScalar(v)):[0xb25a21,');
   break;
  case 'Studio/hd-equine.js':
   edit("const leg=selecting?LowerGear.palette('legs',selected.legs):null;",`const fore=selecting?LowerGear.palette('legs',selected.legs):null;
 const hind=selected?.live?LowerGear.palette('legs',selected.live.legs2):fore;`);
   edit('const seg=group(root),s=L.side,f=L.front;','const seg=group(root),s=L.side,f=L.front,leg=f?fore:hind;');
   edit("const bodyGear=selecting&&selected.torso?Slots.info('torso',selected.torso):null;",`const chest=selected?.live?selected.live.chest2:selected?.torso;
 const bodyGear=selecting&&chest?Slots.info('torso',chest):null;`);
   break;
  case 'Frogman/body.js':
   edit('color:0x48251b,roughness:.72','color:c.studioGear?.live?.app?.dye??0x48251b,roughness:.72');
   break;
  case 'Frogman/face.js':
   edit('const k=kit();',`const tint=c.studioGear?.live?.app?.skin;
 const k=tint==null?kit():{...kit(),skin:hide(tint,'skin')};`);
   edit("if(!cache.has('head'))cache.set('head',head(k));","if(tint!=null)c.segs.head.add(head(k)); else {if(!cache.has('head'))cache.set('head',head(k));");
   edit("c.segs.head.add(cache.get('head').clone());","c.segs.head.add(cache.get('head').clone());}");
   break;
  case 'Studio/hd-beasts.js':
   edit('const teal=grain(0x29766a,0)','const teal=grain(c.studioGear?.live?.app?.skin??0x29766a,0)');
   edit('const bone=grain(0xe1cda8,2)','const bone=grain(c.studioGear?.live?.app?.skin??0xe1cda8,2)');
   break;
  case 'Studio/hd-court.js':
   edit('if(bearded||centaur){','if(k.beard??(bearded||centaur)){');
   edit('if(!k.helmet){','if(!k.helmet&&!k.bald){');
   edit('}else if(elf||vamp||centaur||wolf){','}else if(!k.bald&&(k.longHair||elf||vamp||centaur||wolf)){');
   edit('const sway=StudioHair.build(face,id,[strand,mod,glint,brow],k.helmet?null:cap);',`if(k.longHair&&!k.helmet){
  for(let i=-7;i<=7;i++){
   const x=i*14,h=Math.abs(i);
   lock([[x*.65,240,-84],[x*.87,196,-119+h*3],[x*1.06,118,-145+h*4],[x*1.19,39,-160+h*3],[x*1.13,-36+5*h,-156+h*2]],17,i%4?strand:mod,14)
  }
 }
 const sway=StudioHair.build(face,id,[strand,mod,glint,brow],k.helmet||k.bald?null:cap);`);
   break;
  case 'Studio/hd-hearth.js':
   edit('const [deep,hair,mid,sun]=pal.map(hex=>paint(hex,.76,.025));',`const [deep,hair,mid,sun]=pal.map(hex=>paint(hex,.76,.025));
 if(c.studioGear?.live?.app?.hair!=null){
  deep.color.copy(k.hair.color).multiplyScalar(.43);hair.color.copy(k.hair.color);
  mid.color.copy(k.hair.color).multiplyScalar(1.38);sun.color.copy(k.hair.color).multiplyScalar(1.58).lerp(new T.Color(0xffe3a9),.08)
 }`);
   edit('if(!k.helmet)patch(root,H?', 'if(!k.helmet&&!k.bald)patch(root,H?');
   edit('if(!k.helmet){','if(!k.helmet&&!k.bald){');
   edit('}else for(let i=-5;i<=5;i++){','}else if(!k.bald) for(let i=-5;i<=5;i++){');
   edit('if(!k.helmet)for(let i=0;i<23;i++){','if(!k.helmet&&!k.bald)for(let i=0;i<23;i++){');
   edit('const beard=(a,t,d=0)=>{','if(D||k.beard!==false){const beard=(a,t,d=0)=>{');
   edit('if(D){\n   // Each beard','}\n  if(D){\n   // Each beard');
   edit('if(!k.helmet){\n   orb(hair,[0,344,-11]', 'if(!k.helmet&&!k.bald){\n   orb(hair,[0,344,-11]');
   edit('band(0,-9,155,27,7,steel);','if(k.beard!==false){band(0,-9,155,27,7,steel);');
   edit('15,true,9)\n  }\n }\n const sway=StudioHair.build(root','15,true,9)}\n  }\n }\n const sway=StudioHair.build(root');
   break;
  case 'Studio/hd-feral.js':
   edit('hair=paint(g?0x48241b:0x242131,.77),lock=paint(g?0x72351f:0x40394a,.74);','hair=k.hair,lock=k.hair.clone(); lock.color.multiplyScalar(1.56);');
   edit('if(!k.helmet){','if(!k.helmet&&!k.bald){');
   edit('const cord=[[s*47,49,134]', 'if(k.beard!==false){const cord=[[s*47,49,134]');
   edit('ball(p,brass,[s*36,-4,152],[8,7,9],8)','ball(p,brass,[s*36,-4,152],[8,7,9],8)}');
   edit('for(let j=-4;j<5;j++){\n   const x=j*14,ht=', 'if(!k.bald)for(let j=-4;j<5;j++){\n   const x=j*14,ht=');
   break;
 }
 return source
};
