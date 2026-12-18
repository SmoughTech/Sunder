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
const spot=(color,level,x,y,z)=>{const a=new T.DirectionalLight(color,level);a.position.set(x,y,z);stage.add(a);a.target.position.set(0,1.1,0);stage.add(a.target);return a};
const key=spot(0xffebd9,1.48,-3,4,2.8);
key.castShadow=true;key.shadow.mapSize.set(1536,1536);Object.assign(key.shadow.camera,{left:-1.68,right:1.68,bottom:-1.68,top:1.68,near:.2,far:10});key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.0024;key.shadow.bias=-.00018;key.shadow.radius=2;
spot(0x77c9ff,1.8,2.5,2.8,-2.6);spot(0xff8f50,1.15,-3,1.5,-3);spot(0xadbdff,.45,2.1,1.6,3);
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
 grad.addColorStop(0,'#02030a');grad.addColorStop(.57,'#090719');grad.addColorStop(.75,'#100b20');grad.addColorStop(.88,'#080819');grad.addColorStop(1,'#02030a');g.fillStyle=grad;g.fillRect(0,0,850,1200);
 const halo=g.createRadialGradient(420,432,0,420,475,615);halo.addColorStop(0,'rgba(39,42,85,.48)');halo.addColorStop(.58,'rgba(41,38,83,.19)');halo.addColorStop(1,'rgba(8,17,21,0)');g.fillStyle=halo;g.fillRect(0,0,850,1200);
 const edge=g.createLinearGradient(0,0,850,0);edge.addColorStop(0,'rgba(0,0,9,.55)');edge.addColorStop(.38,'rgba(0,0,0,0)');edge.addColorStop(.62,'rgba(0,0,0,0)');edge.addColorStop(1,'rgba(0,0,9,.55)');g.fillStyle=edge;g.fillRect(0,0,850,1200);
 const px=g.getImageData(0,0,850,1200),rnd=GX.rng(749);
 for(let i=0;i<px.data.length;i+=4){const n=(rnd()+rnd()-1)*1.35;for(let j=0;j<3;j++)px.data[i+j]+=n}
 g.putImageData(px,0,0);const tex=new T.CanvasTexture(cv);tex.encoding=T.LinearEncoding;bgcache.set(what,tex);return tex
}
stage.background=background(0);

function model(armored){
 const root=new T.Group();stage.add(root);
 const c=new Character({scene:root,preview:true,race:'djinn',team:'civ',skin:0x395dbe,hairStyle:0,beard:false,equip:{}});
 for(const part of Object.values(c.segs))part.clear();
 const J=c.joints, z=.027;
 J.pelvis.set(0,1,0);J.neck.set(0,1.55,0);J.headTop.set(0,1.82,0);J.face.set(.008,1.701,.12);
 for(const s of [-1,1]){
  const f=s>0?'L':'R',sh=J['sh'+f],ha=J['ha'+f],el=J['el'+f];
  sh.set(s*.224,1.485,0);
  const target=s>0?new V(.495,1.296,.295):(armored?new V(-.416,1.158,.258):new V(-.462,1.142,.179));
  ik2(sh,target,.28,.28,new V(s*.66,-.8,-.74),el,ha);
  const palm=c['palm'+f]=new T.Group();palm.position.copy(ha);root.add(palm);
 }
 c.orient();
 c.weaponObj=new T.Group();root.add(c.weaponObj);
 orientTo(c.weaponObj,J.haR,new V(-.32,.94,.12).add(J.haR),new V(0,0,1));
 c.focus=new T.Group();c.focus.position.copy(J.haL).add(new V(.019,.217,.066));root.add(c.focus);
 const k={...Celestial.palette,armored};
 if(window.djinnBody)window.djinnBody(c,k);
 djinnHead(c,k);
 if(armored&&window.djinnArmor)window.djinnArmor(c,k);
 if(window.djinnProps)window.djinnProps(c,k);
 if(window.djinnVortex)window.djinnVortex(c,k);
 const bounce=new T.PointLight(0xff9a29,.72,.68,2);bounce.position.copy(c.focus.position);root.add(bounce);
 const bounce2=new T.PointLight(0x5d83ff,.92,1.1,2);bounce2.position.set(0,.65,.3);root.add(bounce2);
 root.visible=false;
 return {c,root,armored};
}
function get(i){return models[i]||(models[i]=model(i===1))}
function draw(i,w,h,opts={}){
 const {angle=.115,pitch=.095,zoom=1,look=1.055,x=0,time=1.35}=opts;
 const m=get(i);models.forEach(f=>{if(f)f.root.visible=f===m});
 if(renderer.domElement.width!==w||renderer.domElement.height!==h) renderer.setSize(w,h,false);
 const rh=M.max(2.43,(opts.minWidth||1.86)*h/w)/zoom, rw=rh*w/h;
 const center=new V(x,look,0);
 m.root.position.y=.017*M.sin(time*1.56);
 m.c.updateFlame?.(time);m.c.updateFocus?.(time);m.c.updateVortex?.(time);
 stageCam.position.set(M.sin(angle)*M.cos(pitch),M.sin(pitch),M.cos(angle)*M.cos(pitch)).multiplyScalar(4).add(center);
 stageCam.lookAt(center);Object.assign(stageCam,{left:-rw/2,right:rw/2,bottom:-rh/2,top:rh/2});stageCam.updateProjectionMatrix();
 renderer.render(stage,stageCam);return renderer.domElement
}
return {get,draw,models,stage};
})();
