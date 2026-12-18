'use strict';
const Studio=(()=>{
const T=THREE,M=Math,V=T.Vector3;
const stage=new T.Scene(), models=[], stageCam=new T.OrthographicCamera(-1,1,1,-1,.02,14);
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
const spot=(color,level,x,y,z)=>{const a=new T.DirectionalLight(color,level);a.position.set(x,y,z);stage.add(a);a.target.position.set(0,.7,0);stage.add(a.target);return a};
const key=spot(0xffebc7,1.28,-3,4,2.8);
key.castShadow=true;key.shadow.mapSize.set(1536,1536);Object.assign(key.shadow.camera,{left:-1.1,right:1.1,bottom:-1.1,top:1.1,near:.2,far:10});key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.0024;key.shadow.bias=-.00018;key.shadow.radius=2;
spot(0x89daff,1.33,2.5,2.8,-2.6);spot(0xffc578,.65,-3,1.5,-3);spot(0xb4ebff,.19,2.1,1.6,3);
const plane=new T.Mesh(new T.PlaneGeometry(15,15),new T.ShadowMaterial({transparent:true,opacity:.48,depthWrite:false}));
plane.material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 groundPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundPos = position.xy;');
 shader.fragmentShader='varying vec2 groundPos;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.a *= 1.-smoothstep(.24,.72,length(groundPos));\n#include <tonemapping_fragment>');
};
plane.rotation.x=-M.PI/2;plane.position.y=-.009;plane.receiveShadow=true;stage.add(plane);
const bgcache=new Map();
function background(what){
 if(bgcache.has(what))return bgcache.get(what);
 const cv=document.createElement('canvas');cv.width=850;cv.height=1200;
 const g=cv.getContext('2d'),grad=g.createLinearGradient(0,0,0,1200);
 grad.addColorStop(0,'#030609');grad.addColorStop(.57,'#090f11');grad.addColorStop(.75,'#101a1b');grad.addColorStop(.88,'#0f1719');grad.addColorStop(1,'#030709');g.fillStyle=grad;g.fillRect(0,0,850,1200);
 const halo=g.createRadialGradient(420,432,0,420,475,615);halo.addColorStop(0,'rgba(57,79,71,.42)');halo.addColorStop(.58,'rgba(56,74,71,.17)');halo.addColorStop(1,'rgba(8,17,21,0)');g.fillStyle=halo;g.fillRect(0,0,850,1200);
 const edge=g.createLinearGradient(0,0,850,0);edge.addColorStop(0,'rgba(0,6,9,.43)');edge.addColorStop(.38,'rgba(0,0,0,0)');edge.addColorStop(.62,'rgba(0,0,0,0)');edge.addColorStop(1,'rgba(0,6,9,.43)');g.fillStyle=edge;g.fillRect(0,0,850,1200);
 const px=g.getImageData(0,0,850,1200),rnd=GX.rng(749);
 for(let i=0;i<px.data.length;i+=4){const n=(rnd()+rnd()-1)*1.75;for(let j=0;j<3;j++)px.data[i+j]+=n}
 g.putImageData(px,0,0);const tex=new T.CanvasTexture(cv);tex.encoding=T.LinearEncoding;bgcache.set(what,tex);return tex
}
stage.background=background(0);
const gear={chest:'plate',legs:'greaves',hands:'gauntlets',main:'sword',off:'shield_round'};
function model(worn,plus){
 const root=new T.Group();stage.add(root);
 const c=new Character({scene:root,preview:true,race:'frogfolk',team:'civ',skin:0x5a9a4a,hairStyle:0,beard:false,equip:worn?gear:{}});
 if(plus)window.refineFrogman(c);
 const shadows=new T.Group();root.add(shadows);
 function shadow(x,z,w,d,opacity){
 const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:GX.tex('blob'),transparent:true,opacity,depthWrite:false}));
 m.rotation.x=-M.PI*.5;m.position.set(x,-.004,z);m.renderOrder=1;shadows.add(m)}
 shadow(0,.04,1.18,.72,.95);
 for(const s of [-1,1]){shadow(s*.15,.1,.34,.61,1);shadow(s*.15,.1,.28,.52,.98)}
 // Stage a relaxed portrait on the original two-bone rig, identical for each pair.
 const joints=c.joints;
 for(let i of [-1,1]){
  const side=i>0?'L':'R',hip=joints['hip'+side],foot=joints['ft'+side];
  const target=new V(i*.166,.075,i*.028);
  ik2(hip,target,.41,.41,new V(.31*i,.1,1),joints['kn'+side],foot);
  joints['to'+side].copy(foot).add(new V(.054*i,-.045,.161));
  const sh=joints['sh'+side],ha=joints['ha'+side],el=joints['el'+side];
  const hand=worn?new V(i*.36,i>0?.985:.92,i>0?.328:.26):new V(i*.333,.83,.102);
  ik2(sh,hand,.28,.28,new V(.74*i,-.4,-.57),el,ha);
 }
 c.bladeDir.set(-.315,.94,.22).normalize();c.orient();
 if(c.offObj)c.offObj.rotateY(.20);
 if(c.weaponObj) c.weaponObj.rotateY(.22);
 root.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true}});
 root.updateMatrixWorld(true);
 let floor=Infinity;
 const p=new T.Vector3();
 for(const foot of [c.segs.footL,c.segs.footR])foot.traverseVisible(o=>{
  if(!o.isMesh)return;
  const v=o.geometry.attributes.position;
  for(let j=0;j<v.count;j++)floor=M.min(floor,p.fromBufferAttribute(v,j).applyMatrix4(o.matrixWorld).y)
 });
 const shift=-floor-.006;
 for(const o of root.children)if(o!==shadows)o.position.y+=shift;
 root.visible=false;
 return {c,root,worn,plus};
}
function get(i){return models[i]||(models[i]=model(i>=2,!!(i%2)))}
function draw(i,w,h,opts={}){
 const {angle=-.10,pitch=.1,zoom=1,look=.699,x=0}=opts;
 const m=get(i);models.forEach(f=>{if(f)f.root.visible=f===m});
 if(renderer.domElement.width!==w||renderer.domElement.height!==h) renderer.setSize(w,h,false);
 const rh=M.max(1.76,(opts.minWidth||(m.worn?1.38:1.04))*h/w)/zoom, rw=rh*w/h;
 const center=new V(x,look,0);
 stageCam.position.set(M.sin(angle)*M.cos(pitch),M.sin(pitch),M.cos(angle)*M.cos(pitch)).multiplyScalar(4).add(center);
 stageCam.lookAt(center);Object.assign(stageCam,{left:-rw/2,right:rw/2,bottom:-rh/2,top:rh/2});stageCam.updateProjectionMatrix();
 renderer.render(stage,stageCam);return renderer.domElement
}
return {get,draw,models,stage};
})();
