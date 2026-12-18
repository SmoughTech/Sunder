'use strict';
window.LabScene=(()=>{
const T=THREE,M=Math,V=T.Vector3;
const stage=new T.Scene(),  stageCam=new T.OrthographicCamera(-1,1,1,-1,.02,14);
renderer.setPixelRatio(1);
renderer.shadowMap.autoUpdate=true;
renderer.toneMappingExposure=.86;
function env(){
  const world=new T.Scene();
  const dome=new T.SphereGeometry(9,64,48),rgb=[],v=dome.attributes.position;
  for(let i=0;i<v.count;i++){
    const y=v.getY(i)/9,d=(1-.73*Math.exp(-Math.abs(y)*5));
    rgb.push((.11+.07*y)*d,(.13+.105*y)*d,(.15+.13*y)*d)
  }
  dome.setAttribute('color',new T.Float32BufferAttribute(rgb,3));world.add(new T.Mesh(dome,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true})));
  function boxLight(x,y,z,w,h,xr,yr,zr){let m=new T.MeshBasicMaterial({side:T.DoubleSide});m.color.setRGB(xr,yr,zr);let p=new T.Mesh(new T.PlaneGeometry(w,h),m);p.position.set(x,y,z);p.lookAt(0,0,0);world.add(p)}
  boxLight(-3,3.2,2,3.2,2.8,4.6,4.1,3.2);boxLight(2,2,-2,2.3,4,2.6,3.9,4.8);boxLight(3,0,1,.68,5,1.5,1.7,2);
  boxLight(-4,.7,-1,.35,4,2.65,1.7,.9);boxLight(.6,4,1,5,1.55,1.9,2.1,2.4);
  const generator=new T.PMREMGenerator(renderer),target=generator.fromScene(world,.015);generator.dispose();return target.texture;
}
stage.environment=env();
stage.add(new T.HemisphereLight(0xe6f6ff,0xffc98d,.32));
const spot=(color,level,x,y,z)=>{const a=new T.DirectionalLight(color,level);a.position.set(x,y,z);stage.add(a);a.target.position.set(0,1.1,0);stage.add(a.target);return a};
const key=spot(0xffebd9,1.48,-3,4,2.8);
key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-2.35,right:2.35,bottom:-2.35,top:2.35,near:.2,far:10});key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.0024;key.shadow.bias=-.00018;key.shadow.radius=2;
spot(0x77c9ff,1.8,2.5,2.8,-2.6);spot(0xff8f50,1.15,-3,1.5,-3);spot(0xadbdff,.45,2.1,1.6,3);
const plane=new T.Mesh(new T.PlaneGeometry(15,15),new T.ShadowMaterial({transparent:true,opacity:.48,depthWrite:false}));
plane.material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 groundPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundPos = position.xy;');
 shader.fragmentShader='varying vec2 groundPos;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.a *= 1.-smoothstep(.24,.72,length(groundPos));\n#include <tonemapping_fragment>');
};
plane.rotation.x=-M.PI/2;plane.position.y=-.009;plane.receiveShadow=true;stage.add(plane);

function art(w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas.getContext('2d')}
function map(ctx,linear=false){
 const tex=new T.CanvasTexture(ctx.canvas);if(linear)tex.encoding=T.LinearEncoding;
 tex.anisotropy=4;return tex
}
function backdrop(){
 const g=art(1300,1200),rand=GX.rng(502),v=g.createLinearGradient(0,0,0,1200);
 v.addColorStop(0,'#010204');v.addColorStop(.44,'#05090f');v.addColorStop(.73,'#080b10');v.addColorStop(.83,'#03060b');v.addColorStop(1,'#010204');
 g.fillStyle=v;g.fillRect(0,0,1300,1200);
 const fog=(x,y,r,c)=>{const d=g.createRadialGradient(x,y,0,x,y,r);d.addColorStop(0,c);d.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=d;g.fillRect(0,0,1300,1200)};
 fog(610,515,710,'rgba(22,40,68,0.66)');fog(890,630,591,'rgba(35,20,45,.37)');fog(345,330,440,'rgba(7,26,44,.30)');
 const noise=art(86,80);
 for(let j=0;j<80;j++)for(let i=0;i<86;i++){noise.fillStyle='rgba(14,31,47,'+(rand()*.1)+')';noise.fillRect(i,j,1,1)}
 g.imageSmoothingQuality='high';g.drawImage(noise.canvas,0,0,1300,1200);
 const pixels=g.getImageData(0,0,1300,1200);
 for(let i=0;i<pixels.data.length;i+=4){let n=(rand()+rand()-1)*1.27;for(let j=0;j<3;j++)pixels.data[i+j]+=n}
 g.putImageData(pixels,0,0);
 for(let j=0;j<250;j++){
  const x=rand()*1300,y=80+rand()*965,r=rand()**4*1.6+.3;
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle='rgba(160,193,210,'+(rand()*.38)+')';g.fill()
 }
 return map(g,true);
}
stage.background=backdrop();
const base=new T.Group();stage.add(base);
function ground(){
 const g=art(2048,2048);g.translate(1024,1024);
 const circle=(r,w,c)=>{g.beginPath();g.arc(0,0,r,0,2*M.PI);g.lineWidth=w;g.strokeStyle=c;g.stroke()};
 const line=(r,b,width,color)=>{g.beginPath();g.moveTo(r,0);g.lineTo(b,0);g.strokeStyle=color;g.lineWidth=width;g.stroke()};
 const haze=g.createRadialGradient(0,0,0,0,0,866);haze.addColorStop(0,'rgba(18,28,39,.85)');haze.addColorStop(.49,'rgba(11,21,34,.68)');haze.addColorStop(1,'rgba(11,22,33,0)');
 g.fillStyle=haze;g.fillRect(-1024,-1024,2048,2048);
 const gold='rgba(215,181,127,.65)',linecol='rgba(162,187,209,.3)';
 for(const r of [387,457,507,636,808])circle(r,r===507?2.7:1.9,r===507?gold:linecol);
 for(let j=0;j<120;j++){
  line(j%10===0?441:j%5===0?463:485,503,j%5?2:3,j%5?linecol:gold);
  if(j%15===0){
    line(391,560,2.4,gold);
    g.beginPath();g.moveTo(410,0);g.lineTo(455,12);g.lineTo(579,0);g.lineTo(455,-12);g.closePath();
    g.fillStyle='#252e3a';g.fill();g.strokeStyle=gold;g.lineWidth=2.6;g.stroke();
    g.beginPath();g.arc(455,0,5,0,M.PI*2);g.fillStyle='#dcbb80';g.fill()
  }
  if(j%5===0)line(600,632,1.6,linecol);
  g.rotate(M.PI/60)
 }
 const m=new T.Mesh(new T.PlaneGeometry(4.6,4.6),new T.MeshBasicMaterial({map:map(g),transparent:true,opacity:.83,depthWrite:false,toneMapped:false}));
 m.rotation.x=-M.PI/2;m.position.y=-.018;m.renderOrder=-4;base.add(m);
 const shadow=new T.Mesh(new T.PlaneGeometry(1.45,.86),new T.MeshBasicMaterial({map:GX.tex('blob'),transparent:true,opacity:.79,depthWrite:false,toneMapped:false}));
 shadow.rotation.x=-M.PI/2;shadow.position.y=.001;shadow.renderOrder=-2;base.add(shadow);
}
ground();
plane.renderOrder=-3;
// The stationary preview uses the same travel distance as the contact solver.
// An integer number of divisions per cycle avoids a jump at the loop seam.
const track=new T.Mesh(new T.PlaneGeometry(12,12),new T.ShaderMaterial({
 transparent:true,depthWrite:false,toneMapped:false,
 uniforms:{offset:{value:0},division:{value:.25},rail:{value:.56},reach:{value:1.75},center:{value:0}},
 vertexShader:`varying vec2 p;
 void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 p;
 uniform float offset,division,rail,reach,center;
 float ink(float d,float w,float aa){return (1.-smoothstep(w,w+aa,d))*min(1.,2.*w/aa);}
 void main(){
   float x=abs(p.x), y=abs(p.y-center);
   float falloff=(1.-smoothstep(rail-.035,rail+.35,x))*(1.-smoothstep(.35*reach,reach,y));
   float tick=abs(fract((p.y-offset)/division+.5)-.5)*division;
   float dx=abs(x-rail);
   vec2 aa=max(fwidth(p),vec2(.0001));
   float slate=ink(tick,.0018,aa.y)*.195*(1.-smoothstep(rail-.15,rail,x));
   float edge=ink(dx,.002,aa.x)*.54;
   float mark=ink(tick,.003,aa.y)*(1.-smoothstep(.056,.06,dx));
   float stud=ink(dx*1.48+tick,.027,max(aa.x,aa.y));
   float brass=max(max(mark,edge),stud);
   vec3 col=mix(vec3(.046,.084,.137),vec3(.62,.78,.93),slate);
   gl_FragColor=vec4(mix(col,vec3(.81,.66,.42),brass),falloff*(.72+.22*brass));
 }`
}));
track.rotation.x=-M.PI/2;track.position.y=-.018;track.renderOrder=-4;track.visible=false;stage.add(track);
function strideTrack(m,clip){
 const moving=clip==='walk'||clip==='run';
 const distance=moving&&m.enhanced&&(m.spider?Skitter.distance(clip):m.coil?GorgonCoil.distance(clip):m.strideDistance);
 track.visible=mode==='stage'&&!!distance;
 base.children[0].visible=!track.visible;
 if(!track.visible)return;
 const u=track.material.uniforms;
 u.offset.value=distance*m.stridePhase;
 u.division.value=distance/M.max(2,M.round(distance/.32));
 u.rail.value=m.spider?2.01:m.coil?.96:m.c.horse?.735:base.scale.x*.61;
 u.center.value=m.coil?1.16:m.c.horse?.57:0;
 u.reach.value=m.spider?2.48:m.coil?3.03:m.c.horse?2.71:2.06*base.scale.x
}
const dims=new Map(), canvas=renderer.domElement;
let active=null,w=0,h=0,mode='stage';
canvas.style.width='100%';canvas.style.height='100%';canvas.style.display='block';
const cam={yaw:.21,pitch:.15,zoom:1,panX:0,panY:0};
const getDim=m=>{
 if(!m.dim){
  m.root.updateMatrixWorld(true);
  if(m.spider){
   m.dim={height:1.32,head:new V(0,.64,.635),headH:.58,faceY:.63};return m.dim
  }
  const head=m.c.segs.head,center=head.getWorldPosition(new V());
  const size=new T.Box3().setFromObject(head);
  const y=m.id==='gorgon'?2.34:m.id==='rat-king'?1.94:m.id==='djinn'?2.11:M.max(size.max.y,center.y+.17);
  const t=m.id==='centaur'||m.id==='centaur-hd'?M.max(y,1.98):y;
  m.dim={height:t,head:center,faceY:(size.min.y+size.max.y)*.5,headH:size.max.y-size.min.y};
 }
 return m.dim
};
function activate(m){
 if(active!==m){if(active)stage.remove(active.root);active=m;stage.add(m.root)}
 const d=getDim(m),scale=m.spider?1.69:m.id==='gorgon'?1.31:M.max(.68,d.height/1.95);base.scale.setScalar(scale);
 base.visible=mode==='stage';plane.visible=base.visible;
}
function resize(width,height){
 if(w===width&&h===height)return;
 w=width;h=height;renderer.setSize(w,h,false)
}
function projection(aim,yaw,pitch,H){
 const W=H*w/h;
 stageCam.position.set(M.sin(yaw)*M.cos(pitch),M.sin(pitch),M.cos(yaw)*M.cos(pitch)).multiplyScalar(5).add(aim);
 stageCam.lookAt(aim);Object.assign(stageCam,{left:-W/2,right:W/2,top:H/2,bottom:-H/2});stageCam.updateProjectionMatrix()
}
// Inspection targets follow the evaluated rig, including wrist and finger edits.
// Track position only. A rotating wrist must never roll or spin the camera.
const inspection=new Set(['helmet','rightHand','leftHand','feet','tail','grip']);
let focus='';
function setFocus(key){focus=inspection.has(key)||(key==='face'&&Wardrobe.creature(active?.id))?key:''}
// Frame at the brow in head-local space. Constant lens sizes keep the face
// still on screen when swapping a low cap for a crested helmet.
const headFrames={human:[.15,0,.535],elf:[.153,0,.62],dwarf:[.115,.026,.729],orc:[.188,.015,.779],
 goblin:[.19,.037,.737],halfling:[.16,.014,.561],giant:[.2,0,.693],centaur:[.226,0,.681],
 vampire:[.164,0,.592],werewolf:[.176,.01,.63],frog:[.152,.056,.658],reptilian:[.14,.065,.676],
 'wolf-form':[.2,.119,.837],troglodyte:[.151,.066,.589],undead:[.16,.029,.591],
 'rat-king':[.23,.133,1.024],djinn:[.227,-.026,.803]};
const aimDetail=new V(),other=new V(),unit=new V();
function inspect(m,clip){
 // Look past the rim at the fingers when a shield is equipped, even if the
 // outfit changes while the hand camera is open. Keep the orbit offset.
 const shield=focus==='leftHand'&&m.gear.off?.includes('shield');
 const a=cam.yaw+(shield?.846:0),p=cam.pitch,c=m.c,s=c.segs,aim=aimDetail;
 let width,height;
 if(focus==='helmet'&&!m.spider){
   const [up,ahead,frame]=m.coil?[.067,0,.889]:headFrames[Wardrobe.base(m.id)];
   unit.setFromMatrixScale(s.head.matrixWorld);
   const b=m.helmetBounds;
   const extra=b?M.max(0,b.top*unit.y+.061*unit.z-up-frame*.42):0;
   aim.set(0,(up+extra*.5)/unit.y,ahead/unit.z).applyMatrix4(s.head.matrixWorld);
   height=frame+extra;width=M.max(frame*1.096,b?b.width*unit.x*1.16:0,b?b.depth*unit.z*1.12:0)
 }else if(focus==='face'||focus==='helmet'){
   if(m.spider){
    const hat=focus==='helmet'&&m.gear.helmet;
    aim.set(0,hat?.152:.012,.63).applyMatrix4(m.spider.body.matrixWorld);
    width=hat?1.91:1.66;height=hat?(hat==='hat_wizard'?1.83:1.60):1.265
   }else{
    s.head.getWorldPosition(aim);aim.y+=.067;
    width=1.079;height=.846
   }
 }else if(focus==='tail'&&m.coil){
   const long=clip==='walk'||clip==='run';
   aim.set(0,.326,long?-1.28:0);
   width=long?4.04:2.82;height=long?3.06:2.28
 }else if(focus==='grip'&&m.hands){
   const left=s.uArmL.getWorldPosition(aim),right=s.uArmR.getWorldPosition(other);
   const shoulders=left.distanceTo(right);
   aim.lerp(right,.5);
   m.hands.R.root.getWorldPosition(other);
   m.hands.L.root.getWorldPosition(unit);
   other.lerp(unit,.5);aim.lerp(other,.51);
   const size=m.handScale||1;
   width=M.max(1.23*size,shoulders+.66*size);
   height=1.01*size;
  }else if(focus==='rightHand'||focus==='leftHand'){
  const side=focus==='rightHand'?'R':'L',hand=m.hands?.[side];
  if(hand?.root){
   // The hand rig is in millimeters from the wrist. Keep the scale steady
   // as the fingers close, centering between the knuckles and longest tip.
   let reach=99;
   if(hand.tips)for(const v of hand.tips)reach=M.max(reach,v.y);
   aim.set(0,37+reach*.246,26-.087*reach).applyMatrix4(hand.root.matrixWorld);
   unit.setFromMatrixScale(hand.root.matrixWorld);
   height=M.max((hand.frog?276:259)*unit.y,197*unit.x,187*unit.z);
   width=height;
  }else{
   const limb=s['fArm'+side];
   if(!limb)return false;
   aim.set(0,.267,0).applyMatrix4(limb.matrixWorld);
   unit.setFromMatrixScale(limb.matrixWorld);
   width=height=M.max(.25*unit.y,.21*unit.x)
  }
 }else if(focus==='feet'){
  const air=clip==='jump',step=clip==='walk'||clip==='run',wide=clip==='attack'||clip==='guard'||clip==='cast';
  if(c.horse){
   aim.set(0,0,0);for(const leg of c.horse.legs)aim.add(leg.hoof.getWorldPosition(other));
   aim.divideScalar(c.horse.legs.length);aim.y+=.09;
   width=step?2.18:1.94;height=step?1.52:1.21
  }else if(m.id==='djinn'){
   s.torso.getWorldPosition(aim);aim.y*=.46;width=1.18;height=1.27
  }else{
   const r=s.footR,l=s.footL;if(!r||!l)return false;
   if(m.id==='rat-king')aim.set(0,0,.076);else aim.set(0,.064,.032);
   other.copy(aim).applyMatrix4(l.matrixWorld);
   aim.applyMatrix4(r.matrixWorld).lerp(other,.5);
   unit.setFromMatrixScale(r.matrixWorld);
   // Webbing and talons extend considerably past the animation's foot bone.
   const size=M.max(unit.y,unit.x)*(m.id==='reptilian-hd'?1.24:m.id==='frog-hd'?1.135:1),leg=M.abs(s.shinR.scale.y);
   width=(m.id==='rat-king'?.94:.59)*size+(step?.36:air?.21:wide?.08:0)*leg;
   height=.412*size+(step?.493:air?.36:wide?.143:0)*leg
  }
 }else if(focus==='tail'){
  const wolf=m.id.startsWith('wolf-form'),chain=m.tailMotion?.joints;
  if(chain?.length){
   // Follow the sweep without rolling or zooming through the wag. Include
   // the bend as well as the tip so a curling tail stays framed.
   const last=chain.length-1;
   aim.lerpVectors(chain[0].v,chain[last].v,wolf?.53:.49)
      .lerp(chain[last>>1].v,.26).applyMatrix4(m.root.matrixWorld);
   width=wolf?2.19:1.77;height=wolf?1.55:1.46
  }else if(wolf||m.id.startsWith('reptilian')){
   const tail=s.torso.getObjectByName('Tail')||s.torso;
   aim.set(wolf?.158:-.203,wolf?-.18:-.34,-.224).applyMatrix4(tail.matrixWorld);
   width=wolf?2.04:1.62;height=wolf?1.4:1.29
  }else if(c.horse){
   c.horse.body.getWorldPosition(aim);aim.z-=.81;aim.y-=.24;
   width=1.43;height=1.59
  }else if(m.id==='rat-king'){
   s.torso.getWorldPosition(aim);aim.x+=.345;aim.y-=.154;aim.z-=.285;
   width=1.83;height=1.26
  }else{
   s.torso.getWorldPosition(aim);height=getDim(m).height*.852;width=height*1.15;aim.y-=height*.117
  }
 }else return false;
 // Pan in camera axes, even when looking down at feet or around a hand.
 const d=cam.panY*M.sin(p);
 aim.x+=cam.panX*M.cos(a)-d*M.sin(a);
 aim.z-=cam.panX*M.sin(a)+d*M.cos(a);
 aim.y+=cam.panY*M.cos(p);
 projection(aim,a,p,M.max(height,width*h/w)/cam.zoom);
 return true
}
function draw(model,clip,width,height){
 activate(model);resize(width,height);strideTrack(model,clip);
 if(focus&&inspect(model,clip)){renderer.render(stage,stageCam);return}
 if(Wardrobe.creature(model.id)){
   const a=cam.yaw,p=cam.pitch,over=M.sin(p),side=M.abs(M.sin(a)),along=M.abs(M.cos(a));
   const jump=clip==='jump',armed=!!(model.gear.main||model.gear.off);
   let extent,span,y,z;
   if(model.spider){
     const threat=clip==='guard'||clip==='wave',fast=clip==='run',long=model.gearFX?.def?.twoH;
     extent=M.max(jump?3:threat?2.79:2.25,1.65+2.89*over)+(fast?.24:0)+(armed?.32:0);
     span=(long?5.11:armed?4.69:4.22)+(fast?.11:0)+.33*M.abs(M.sin(2*a));
     y=(jump?.923:threat?.903:.591)*M.cos(p);z=.07+(.12*over)+(armed?.144:0);
     if(model.gear.main==='fishing_rod'){extent+=1.255;span+=1.171;z+=.34;y+=.319*M.cos(p)}
   }else{
     const travel=clip==='walk'||clip==='run',wide=model.fitProfile?.pole||model.fitProfile?.long;
     const high=jump?3.425:travel?2.845:2.96;
     extent=high+.18*over+(travel?1.43*over*along:.17*over)+(wide?.21:0);
     span=(travel?2.45+2.06*side:2.89)+(wide?.69:0);
     y=(jump?1.345:travel?1.031:1.124)*M.cos(p);
     z=travel?-.14-1.16*M.max(side,over):.06;
     if(travel&&M.cos(a)<0)z-=.74*along*(1-M.max(side,over));
     if(model.fitProfile?.key==='fishing_rod'){extent+=1.085;span+=.695;y+=.28*M.cos(p)}
   }
   const target=new V(cam.panX*M.cos(a)-cam.panY*over*M.sin(a),y+cam.panY*M.cos(p),z-cam.panX*M.sin(a)-cam.panY*over*M.cos(a));
   projection(target,a,p,M.max(extent,span*h/w)/cam.zoom);renderer.render(stage,stageCam);return
 }
 const {height:t}=getDim(model),a=cam.yaw,horse=model.id==='centaur'||model.id==='centaur-hd',flight=clip==='jump',large=clip==='attack'||clip==='wave'||clip==='cast'||flight;
 const margin=model.id==='djinn'?1.29:horse?1.38:1.37;
 const key=model.fitProfile?.key,scale=model.c.weaponObj?.scale.y||1;
 const longScale=key==='fishing_rod'?4.22:key==='greatsword'?2.79:model.fitProfile?.pole?2.73:0;
 const artHeight=longScale*scale,artWidth=artHeight*(key==='fishing_rod'?.87:1.014);
 const lift=key==='fishing_rod'?.358*scale:key==='greatsword'?.055*scale:0;
 const extra=flight?(model.id==='djinn'?.23:.34):0;
 if(model.id==='rat-king'){
   const top=cam.pitch>.72,wide=['jump','cast','attack'].includes(clip),solo=!model.gear.count;
   const dx=solo?1.95:wide?4.84:model.gear.count===18?3.91:3.58;
   const dy=solo?2.40:top?dx:wide?3.24:2.78;
   const H=M.max(dy,artHeight,dx*h/w,artWidth*h/w)/cam.zoom;
   const v=cam.panY+lift+(solo?.935:top?.385:wide?.588:.69);
   projection(new V(cam.panX*M.cos(a),v,-cam.panX*M.sin(a)),a,cam.pitch,H);
   renderer.render(stage,stageCam);return
 }
 const stride=clip==='walk'||clip==='run',longTail=stride&&(model.id==='reptilian-hd'||model.id==='wolf-form-hd');
 const side=longTail?M.abs(M.sin(a)):0;
 const H=M.max(artHeight,artWidth*h/w,2.92*side*h/w,t*(margin+extra+(large?.065:0)),(horse?1.36:large?1.29:1.08)*t*h/w)/cam.zoom;
 const aim=new V(cam.panX*M.cos(a),t*(.513+extra*.48)+cam.panY+lift,-cam.panX*M.sin(a));
 if(horse&&cam.zoom<1.72)aim.z-=.46;
 if(longTail&&cam.zoom<1.72)aim.z-=.395*side;
 projection(aim,a,cam.pitch,H);
 renderer.render(stage,stageCam)
}
function portrait(model,out){
 activate(model);resize(132,132);
 const d=getDim(model),dj=model.id==='djinn',center=d.head.clone();center.y+=dj?.19:M.min(d.height*.064,d.headH*.21);
 if(model.id==='rat-king'){center.y=d.head.y+.264;center.z+=.12}
 const frame=model.id==='rat-king'?1.03:dj?.66:M.max(.38,d.headH*1.52,d.height*.26);
 if(model.id==='gorgon')center.y+=.047;
 if(model.id.endsWith('-hd')&&model.id!=='frog-hd')center.y=d.faceY+.5*d.headH-(['undead-hd','reptilian-hd','wolf-form-hd'].includes(model.id)?.357:.423)*frame;
 projection(center,model.spider?.14:-.31,model.spider?.235:.045,model.spider?1.194:model.id==='gorgon'?.743:frame);
 track.visible=base.visible=plane.visible=false;renderer.render(stage,stageCam);
 out.width=out.height=110;out.getContext('2d').drawImage(canvas,0,0,110,110)
}
function reset(preset='front'){
 Object.assign(cam,{yaw:.21,pitch:.15,zoom:1,panX:0,panY:0});
 setFocus(preset);
 if(focus){
  if(focus==='helmet'){cam.yaw=active?.spider?.23:.44;cam.pitch=active?.spider?.309:.096}
  else if(focus==='face'){cam.yaw=active?.spider?.093:-.145;cam.pitch=active?.spider?.217:.07}
  else if(focus==='tail'&&active?.coil){cam.yaw=1.33;cam.pitch=.61}
  else if(focus==='grip'){cam.yaw=-.59;cam.pitch=.284}
  else if(focus==='feet'){cam.yaw=active?.c.horse?1.165:.342;cam.pitch=.724}
  else if(focus==='tail'){cam.yaw=M.PI+(active?.id.startsWith('reptilian')?-.805:.785);cam.pitch=.31}
  else if(focus==='rightHand'){cam.yaw=-1.12;cam.pitch=active?.gear.main?-.169:.068}
  else{cam.yaw=1.065;cam.pitch=.197}
  return
 }
 if(active?.spider||active?.coil){
   cam.yaw=active.spider?.223:-.31;cam.pitch=active.spider?.462:.198;
   if(preset==='top'){cam.yaw=0;cam.pitch=1.38;return}
 }
 if(active?.id==='centaur-hd'||active?.id==='centaur')cam.yaw=-.68;
 if(active?.id==='rat-king'){
  cam.pitch=.357;cam.yaw=.355;
  if(preset==='face'){Object.assign(cam,{zoom:2.13,panY:active.gear.count?.671:.425,pitch:.11,yaw:.28});return}
  if(preset==='top'){Object.assign(cam,{zoom:.96,pitch:1.014,yaw:.08});return}
 }
 if(preset==='rear')cam.yaw=M.PI+.21;
 if(preset==='side')cam.yaw=M.PI/2;
 if(preset==='top'){cam.yaw=.02;cam.pitch=M.atan2(12.9,8.6);cam.zoom=1.11}
 if(preset==='face'&&active){const d=getDim(active);cam.zoom=2.22;cam.panY=d.height*.307;cam.pitch=.05;
 if(active.id.endsWith('-hd')){
   const ctr=d.head;cam.yaw=.25;cam.panY=d.faceY-d.height*.513-.072;cam.panX=ctr.x*M.cos(cam.yaw)-ctr.z*M.sin(cam.yaw);
   cam.zoom=M.min(4.7,M.max(1.9,d.height*1.37/M.max(d.headH*1.64,d.height*.361)))
 }
}
}
return {stage,canvas,cam,camera:stageCam,draw,portrait,getDim,reset,activate,get focus(){return focus},set focus(key){setFocus(key)}};
})();
