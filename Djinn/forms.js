'use strict';
const Celestial=(()=>{
 const T=THREE,V=T.Vector3,{cos,sin,PI}=Math,tau=PI*2;
 const vec=p=>new V(...p);
 function paint(color,roughness=.44,metalness=.04,emissive=0,intensity=1){
   const m=new T.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:intensity});
   m.userData.grain=.25;
   return m;
 }
 function lit(color){return new T.MeshBasicMaterial({color,toneMapped:false})}
 const palette={
  skin:paint(0x395dbe,.53,.10,0x0f1851,.34),
  dark:paint(0x1f3474,.64,.03),
  copper:paint(0xb46029,.4,.8),
  lightGold:paint(0xffde83,.25,.76),
  gold:paint(0xeaa444,.32,.76),
  glow:paint(0xffad30,.25,.26,0xff7905,1.07),
  cyan:paint(0x81efff,.32,.12,0x129bef,1.15),
  ink:paint(0x101335,.55,.10),
  pearl:paint(0xf6f0c8,.25,.22,0xffad40,.52),
  silk:paint(0x81204c,.70,.075)
 };
 function mesh(g,m,p){
   const b=new T.Mesh(g,m);b.castShadow=b.receiveShadow=true;p.add(b);return b
 }
 function ball(p,m,cen,scale,n=20,rot=[0,0,0]){
   const g=new T.SphereGeometry(1,n,Math.max(8,n*.68|0));g.scale(...scale);g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...cen);return mesh(g,m,p)
 }
 function patch(p,m,n,h,point,wrap=false,rev=false){
   const pos=[],uv=[],ix=[],w=wrap?n:n+1;
   for(let j=0;j<=h;j++)for(let i=0;i<w;i++){
    const a=j*w+i,b=j*w+(i+1)%w;pos.push(...point(i/n,j/h));uv.push(i/n,j/h);
    if(i<n&&j<h)rev?ix.push(a,a+w,b,b,a+w,b+w):ix.push(a,b,a+w,b,b+w,a+w);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
   return mesh(g,m,p)
 }
 function curve(p,m,pts,r,n=22,sides=8,ratio=1){
   const c=new T.CatmullRomCurve3(pts.map(vec)),f=c.computeFrenetFrames(n,false),v=c.getSpacedPoints(n);
   return patch(p,m,sides,n,(u,t)=>{
     const i=Math.round(t*n),a=u*tau,b=typeof r==='number'?r:r(t);
     return v[i].clone().addScaledVector(f.normals[i],cos(a)*b).addScaledVector(f.binormals[i],sin(a)*b*ratio).toArray()
   },true)
 }
 function loops(p,m,ctr,r,thick,rot=[0,0,0],q=1){
   const g=new T.TorusGeometry(r,thick,7,48);g.scale(q,1,1);g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...ctr);return mesh(g,m,p)
 }
 function star(p,m,c,r,inside=.56,thick=.008,num=8){
   const s=new T.Shape();
   for(let i=0;i<num*2;i++){const a=i*PI/num,v=i%2?r*inside:r; if(!i)s.moveTo(0,r);else s.lineTo(sin(a)*v,cos(a)*v)}s.closePath();
   const g=new T.ExtrudeGeometry(s,{depth:thick,bevelThickness:r*.07,bevelSize:r*.054,bevelSegments:2,steps:1});g.translate(...c);return mesh(g,m,p)
 }
 function merge(p){
   const groups=new Map();
   for(const b of p.children.slice()){
    if(!b.isMesh||b.material.transparent||b.userData.dynamic)continue;
    if(!groups.has(b.material))groups.set(b.material,{P:[],N:[],U:[],I:[]});
    const {P,N,U,I}=groups.get(b.material),start=P.length/3;
    b.updateMatrix();const g=b.geometry.clone().applyMatrix4(b.matrix),v=g.attributes;
    for(let i=0;i<v.position.count;i++){P.push(v.position.getX(i),v.position.getY(i),v.position.getZ(i));N.push(v.normal.getX(i),v.normal.getY(i),v.normal.getZ(i));U.push(v.uv?v.uv.getX(i):0,v.uv?v.uv.getY(i):0)}
    const n=g.index?g.index.count:v.position.count;
    for(let i=0;i<n;i++)I.push(start+(g.index?g.index.getX(i):i));p.remove(b);g.dispose()
   }
   for(const [mat,{P,N,U,I}] of groups){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);mesh(g,mat,p)
   }
 }
 function gleam(p,col,at,w,h,opacity){
   const m=new T.SpriteMaterial({map:GX.tex('glowdot'),blending:T.AdditiveBlending,opacity,depthWrite:false,transparent:true,color:col});
   const obj=new T.Sprite(m);obj.position.set(...at);obj.scale.set(w,h,1);p.add(obj);return obj
 }
 return {paint,lit,mesh,ball,patch,curve,loops,star,merge,gleam,palette}
})();
