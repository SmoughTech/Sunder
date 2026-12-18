// The marsh knight. Local art-test meshes fitted to Sunder's existing frogfolk rig.
(() => {
const T=THREE, P=Math.PI, V=T.Vector3, {sin,cos,sqrt,pow,abs}=Math;
const material=(color,roughness=.48,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const shaderNoise=`
varying vec3 frogP;
float hashF(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float nF(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec3 d=vec3(0.,1.,0.);
 return mix(mix(mix(hashF(i),hashF(i+d.yxx),f.x),mix(hashF(i+d.xyx),hashF(i+d.yyx),f.x),f.y),
 mix(mix(hashF(i+d.xxy),hashF(i+d.yxy),f.x),mix(hashF(i+d.xyy),hashF(i+d.yyy),f.x),f.y),f.z);
}`;
function hide(color,kind){
 const m=material(color,kind==='belly'?.58:.43);
 m.customProgramCacheKey=()=> 'marsh-'+kind;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 frogP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfrogP = position;');
  shader.fragmentShader=shaderNoise+'\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 fp=frogP*13.+vec3(8.5,7.,3.81);
    float broad=nF(fp*.9);
    vec3 fp2=fp*2.75+broad*1.5+vec3(.4*nF(fp*3.4),.65*nF(fp*3.7+4.),.5*nF(fp*3.15+11.));
    float grain=nF(fp*19.73+5.7);
    float mark=nF(fp2*.71)*.78+.18*nF(fp2*1.65)+grain*.04;
    float speckle=nF(fp*8.7);
    float pore=nF(fp*42.);
    float scar=smoothstep(.59,.64,mark);
    vec3 base=diffuseColor.rgb;
    ${kind==='skin'?`
      base=mix(base*vec3(.37,.61,.80), base*vec3(1.86,1.23,.47),smoothstep(.17,.82,broad));
      base=mix(base,base*vec3(.24,.30,.42),scar*.83);
      base=mix(base,vec3(.34,.34,.055),.35*smoothstep(.73,.85,speckle));
      base*=1.-.48*smoothstep(.66,.79,grain);
    `:kind==='belly'?`
      base*=.94+.075*speckle-.18*scar;
      base=mix(base,base*vec3(.78,.57,.47),smoothstep(.71,.85,grain)*.66);
    `:`base*=.76+.53*mark;`}
    diffuseColor.rgb=base*(.91+.13*pore+.07*grain);
    roughnessFactor=clamp(roughnessFactor+.23*(grain-.5)+.12*scar,.25,.7);
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),tx=cross(sy,normal),ty=cross(normal,sx);
    float det=dot(sx,tx);
    float height=.00034*grain+.00030*pore+.00073*mark;
    vec3 bumped=normal-sign(det)*(dFdx(height)*tx+dFdy(height)*ty)/max(abs(det),.00000002);
    normal=normalize(bumped);
    totalEmissiveRadiance+=vec3(.09,.10,.043)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
  `);
 };
 return m;
}
let collection;
function kit(){
 return collection||(collection={skin:hide(0x4e843f,'skin'),dark:hide(0x284935,'dark'),belly:hide(0xd0b476,'belly'),lip:hide(0x99a349,'lip')});
}
// A radial iris with alternating bands and branching golden fibres.
function irisMap(){
 const cv=document.createElement('canvas');cv.height=cv.width=512;
 const g=cv.getContext('2d'),r=GX.rng(241);
 g.translate(256,256);
 let p=g.createRadialGradient(0,0,38,0,0,253);
 for(const [a,b] of [[0,'#f5b745'],[.3,'#ca8622'],[.58,'#ffc847'],[.85,'#ae7725'],[.94,'#582206'],[1,'#120e0b']])p.addColorStop(a,b);
 g.fillStyle=p;g.fillRect(-256,-256,512,512);
 for(let j=0;j<2200;j++){
   const a=r()*2*P,d=45+r()*195,len=5+r()*94;
   g.save();g.rotate(a);g.strokeStyle=['#fff990','#fffdd0','#743019','#432207','#c5770d'][j%5];
   g.globalAlpha=.1+r()*.57;g.lineWidth=.6+r()*3;
   g.beginPath();g.moveTo(d,0);g.quadraticCurveTo(d+len*.4,6*r(),Math.min(239,d+len),6*r()-3);g.stroke();g.restore();
 }
 g.globalAlpha=1;
 for(const [w,h,col] of [[196,83,'#87511a'],[189,78,'#fcca45'],[183,71,'#110e0b'],[173,64,'#060907']]){
   g.beginPath();g.ellipse(0,0,w,h,0,0,P*2);g.fillStyle=col;g.fill();
 }
 const t=new T.CanvasTexture(cv);t.anisotropy=8;return t
}
let iris;
const cache=new Map();
function head(kit){
 const root=new T.Group();const {skin,dark,belly,lip}=kit;
 const black=material(0x13201a,.52), amber=material(0xad8028,.41),line=material(0x301c15,.65),drum=material(0x706633,.54);
 const glint=new T.MeshBasicMaterial({color:0xfffbea,toneMapped:false});
 function add(geo,mat,p=root){const mesh=new T.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;p.add(mesh);return mesh}
 function bulb(mat,x,y,z,a,b,d,n=24,par=root){
  const g=new T.SphereGeometry(1,n,Math.max(8,n*.65|0));g.scale(a,b,d);g.translate(x,y,z);return add(g,mat,par);
 }
 const rope=(m,points,r,p=root,steps=24,sides=8)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new V(...a))),steps,r,sides,false),m,p);
 // Curved rim of the mouth is also the equator of the two sculpted jaw shells.
 function muzzle(a,t=0){
  const c=cos(a),s=sin(a);
  const width=.194-.013*Math.max(0,c),depth=c>0?.166:.13;
  const edge=.096-.015*c+.003*cos(2*a)-.002*cos(4*a);
  const k=t>0?pow(cos(t*P*.4999),.81):pow(cos(t*P*.4999),.65);
  const top=Math.max(0,t);
  const cheek=.015*sin(2.5*P*top)*Math.max(0,1.2-abs(c*2))*sin(P*top);
  const dome=sqrt(Math.max(0,1-k*k));
  const y=edge*(1-dome)+(t>0?.204:.009)*dome;
  return [width*s*k+cheek*s,y,depth*c*k+.007-.035*top+.014*Math.max(0,-t)];
 }
 function shell(m,sign){
  const p=[],idx=[],n=72,h=18;
  for(let j=0;j<=h;j++)for(let i=0;i<n;i++){
   const q=muzzle(2*P*i/n,sign*j/h);p.push(...q);
   if(j===h)continue;
   const a=i+j*n,b=(i+1)%n+j*n;
   if(sign>0)idx.push(a,b,a+n,a+n,b,b+n);else idx.push(a,a+n,b,a+n,b+n,b);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();add(g,m);
 }
 shell(skin,1);shell(belly,-1);
 bulb(belly,0,.047,.006,.141,.075,.121,36);
 const arc=(t,a=2.06,offset=.002)=>Array.from({length:37},(_,i)=>{
  const angle=(i/18-1)*a;let [x,y,z]=muzzle(angle,t);return [x+sin(angle)*offset,y,z+cos(angle)*offset]
 });
 rope(lip,arc(.056,2.01,.0008),.0069,root,54);
 rope(line,arc(.002,2.08,.0038),.00385,root,58);
 rope(belly,arc(-.063,2.05,.002),.0047,root,56);
 const rnd=GX.rng(179);
 for(const side of [-1,1]){
  let s=side;
  // Large, wet eyes with a raised outer ridge, a dark mask and fine lower lid.
  bulb(skin,s*.099,.171,.017,.078,.084,.095,36);
  bulb(skin,s*.093,.147,.057,.083,.051,.074,28);
  const pivot=new T.Group();pivot.position.set(s*.099,.198,.084);pivot.rotation.y=s*.23;pivot.rotation.x=-.12;root.add(pivot);
  bulb(skin,0,0,-.004,.067,.067,.053,36,pivot);
  bulb(black,0,.002,.006,.057,.056,.053,40,pivot);
  if(!iris)iris=new T.MeshStandardMaterial({map:irisMap(),color:0xf1be54,roughness:.3,metalness:.07,emissive:0x271003,emissiveIntensity:.28});
  const id=new T.SphereGeometry(.055,58,23,0,2*P,0,1.1);id.rotateX(P/2);
  const pos=id.attributes.position,uv=id.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/.096,.5+pos.getY(i)/.096);
  id.translate(0,.002,.0075);add(id,iris,pivot);
  // Each eyelid hugs the cornea, then flows into the skin of the brow.
  for(const dir of [1,-1]){
   const n=32, rows=8, xyz=[],tri=[],edge=[];
   for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
    const a=P*i/n,t=j/rows;
    const x=cos(a)*(.053+.015*t);
    const y=dir*sin(a)*((dir>0?.036:.035)+.033*t)+s*.008*cos(a)-.001-dir*.002*t;
    const z=sqrt(Math.max(.00012,.059**2-x*x-(y-.002)**2))+.008;
    const h=z+.005*sin(P*t)-.027*t*t*t*t;
    xyz.push(x,y,h);
    if(j===0)edge.push([x,y,h]);
    if(j===rows||i===n)continue;
    const f=j*(n+1)+i,b=f+n+1;
    if(dir>0)tri.push(f,b,f+1,f+1,b,b+1);else tri.push(f,f+1,b,f+1,b+1,b);
   }
   const ge=new T.BufferGeometry();ge.setAttribute('position',new T.Float32BufferAttribute(xyz,3));ge.setIndex(tri);ge.computeVertexNormals();
   add(ge,skin,pivot);
   rope(dir>0?dark:lip,edge,.0031,pivot,36);
  }
  bulb(glint,-.017,.021,.0557,.005,.0058,.0038,14,pivot);
  bulb(glint,-.006,.025,.0567,.0019,.0019,.002,10,pivot);
  // The dark stripe ends in a recessed tympanum behind the eye.
  const ear=new T.Group();ear.position.set(.181*s,.136,-.014);ear.rotation.y=s*1.68;root.add(ear);
  bulb(dark,0,0,0,.049,.037,.01,26,ear);
  bulb(drum,0,0,.006,.033,.029,.008,26,ear);
  const er=add(new T.TorusGeometry(.032,.004,8,30),lip,ear);er.position.z=.009;er.scale.y=.89;
  rope(skin,[[s*.14,.211,.042],[s*.16,.191,-.013],[s*.144,.165,-.079],[s*.085,.13,-.114]],.013);
  rope(lip,[[s*.15,.189,.056],[s*.17,.17,.016],[s*.168,.164,-.045],[s*.135,.14,-.091]],.005);
  const nose=muzzle(s*.209,.24);
  bulb(lip,nose[0],nose[1],nose[2],.014,.010,.011,20);
  bulb(black,nose[0],nose[1]+.004,nose[2]+.008,.009,.005,.0055,18);
  // Tapered markings along cheeks and a broken line of raised flecks on the nape.
  for(let j=0;j<37;j++){
   const a=s*(.41+2.47*rnd()),v=.08+.7*rnd(),p=muzzle(a,v),r=.0016+.0049*rnd()**2;
   bulb(j%4===0?lip:dark,...p,r*1.16,r*.79,r,10);
  }

 }
 // Combine facial pieces by finish. Their attachment is the original head segment.
 const batches=new Map();root.updateMatrixWorld(true);
 root.traverse(o=>{if(!o.isMesh)return;
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld),xx=g.attributes.position,nn=g.attributes.normal,uv=g.attributes.uv;
  if(!batches.has(o.material))batches.set(o.material,{p:[],n:[],u:[],i:[]});
  const b=batches.get(o.material),base=b.p.length/3;
  for(let i=0;i<xx.count;i++){b.p.push(xx.getX(i),xx.getY(i),xx.getZ(i));b.n.push(nn.getX(i),nn.getY(i),nn.getZ(i));b.u.push(uv?uv.getX(i):0,uv?uv.getY(i):0)}
  for(let j=0;j<(g.index?g.index.count:xx.count);j++)b.i.push(base+(g.index?g.index.getX(j):j));
 });
 root.clear();
 for(const [m,b] of batches){
  const g=new T.BufferGeometry();for(const [key,data,dim] of [['position',b.p,3],['normal',b.n,3],['uv',b.u,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,dim));g.setIndex(b.i);add(g,m)
 }
 return root
}
window.refineFrogman=function(c,ownPlate=true){
 if(c.race!=='frogfolk')return;
 const k=kit();
 for(const seg of Object.values(c.segs))seg.clear();
 for(const obj of [c.weaponObj,c.offObj])if(obj)obj.clear();
 if(c.segs.head){
  if(!cache.has('head'))cache.set('head',head(k));
  c.segs.head.add(cache.get('head').clone());
 }
 if(window.frogBody)window.frogBody(c,k);
 if(ownPlate&&c.equip.chest&&window.frogArmor)window.frogArmor(c,k);
 if(window.frogProps)window.frogProps(c,k);
};
})();

