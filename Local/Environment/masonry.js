'use strict';
// The village well shares one mesh for stone, timber and hardware.
const Masonry=(()=>{
 const T=THREE,{sin,cos,PI,floor}=Math,turn=2*PI;
 let well;
 function random(seed){
   return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 }
 function makeWell(){
   const rng=random(338),pos=[],color=[],V=T.Vector3;
   const C=new T.Color(),put=(a,tint)=>{pos.push(...a);color.push(C.r*tint,C.g*tint,C.b*tint)};
   const quad=(a,b,c,d,paint,k=1,l=k)=>{
     C.setHex(paint);
     put(a,k);put(b,k);put(c,l);put(a,k);put(c,l);put(d,l)
   };
   const polar=(r,y,a)=>[sin(a)*r,y,cos(a)*r];
   const stones=[0xa89c86,0xa79b8b,0xb19f82,0x988472,0x958b80,0x9d9484];
   // Stagger the courses and bevel both the inside and outside lips.
   for(let row=0;row<4;row++){
     const cap=row===3,n=cap?13:15;
     for(let j=0;j<n;j++){
       const hue=stones[floor(rng()*stones.length)];
       const a=(j+(row%2)*.5)*turn/n+.007,b=a+turn/n-.014;
       const y=row*.236+.01,top=cap?.929+rng()*.008:y+.223;
       const outer=(cap?.935:.931-row*.014)+rng()*.012,inner=cap?.615:.675;
       const bevel=cap?.026:.017;
       const trace=(i,o,y,pad)=>[polar(o,y,a+pad),polar(o,y,b-pad),polar(i,y,b-pad),polar(i,y,a+pad)];
       const rings=[trace(inner+bevel,outer-bevel,y,.011),trace(inner,outer,y+bevel,0),
          trace(inner,outer,top-bevel,0),trace(inner+bevel,outer-bevel,top,.012)];
       const base=cap?1.05:.65+row*.115;
       for(let s=0;s<3;s++)for(let f=0;f<4;f++){
         const e=(f+1)%4,u=rings[s],v=rings[s+1],k=[1,.65,.51,.68][f]*base;
         quad(u[f],u[e],v[e],v[f],hue,k*[.46,.79,1.08][s],k*[.61,1,1.14][s])
       }
       quad(...rings[3],hue,cap?1.18:.6,cap?1:.6)
     }
   }
   const cube=new T.BoxGeometry(),m4=new T.Matrix4(),q=new T.Quaternion(),v=new V(),up=new V(0,1,0);
   // Bake small hardware straight into one vertex-colour buffer.
   function shape(geo,at,rot,scale,tint){
     C.setHex(tint);m4.compose(at,rot,scale);
     const p=geo.attributes.position,index=geo.index;
     for(let j=0;j<index.count;j++){
       v.fromBufferAttribute(p,index.getX(j)).applyMatrix4(m4);
       pos.push(v.x,v.y,v.z);color.push(C.r,C.g,C.b)
     }
   }
   function beam(a,b,w,d,paint){
     const span=new V().subVectors(b,a);
     shape(cube,a.clone().lerp(b,.5),q.setFromUnitVectors(up,span.clone().normalize()),new V(w,span.length(),d),paint)
   }
   const pole=new T.CylinderGeometry(1,1,1,12);
   function cylinder(x,y,z,r,h,paint,cross=false){
     shape(pole,new V(x,y,z),q.setFromAxisAngle(new V(0,0,1),cross?PI*.5:0),new V(r,h,r),paint)
   }
   const wood=0x67432c,oak=0x875835,iron=0x463f39,rope=0xbe905a;
   for(const side of [-1,1]){
     const x=.8*side;
     beam(new V(x,.916,0),new V(x,1.79,0),.15,.147,wood);
     for(const y of [1.006,1.606])beam(new V(x,y-.032,0),new V(x,y+.032,0),.16,.16,iron);
     for(const s of [-1,1])beam(new V(x,1.336,0),new V(x,1.754,s*.609),.073,.083,oak)
     beam(new V(x,1.745,-.905),new V(x,1.745,.905),.086,.09,wood)
   }
   cylinder(0,1.6,0,.086,1.895,oak,true);
   for(let j=-4;j<=4;j++)cylinder(j*.043,1.6,0,.124,.037,rope,true);
   cylinder(.16,1.395,.112,.016,.425,rope);
   cylinder(.962,1.6,0,.103,.097,iron,true);
   beam(new V(.976,1.6,0),new V(.976,1.317,.139),.05,.05,iron);
   cylinder(1.039,1.317,.139,.034,.159,oak,true);
   cylinder(.155,1.051,.112,.154,.227,oak);
   for(const y of [.973,1.127])cylinder(.155,y,.112,.16,.023,iron);
   cylinder(.155,1.166,.112,.13,.006,0x332218);
   // Short split shakes in the profile of the original four-sided canopy.
   const tiles=[0x8a4634,0x81412f,0x93472e,0x843932,0x954b35,0x743127];
   for(let f=0;f<4;f++){
     const a=f*PI*.5,c=cos(a),s=sin(a);
     const edge=(t,r,dy)=>[r*(c*t+s),2.484-.792*r+dy,r*(c-s*t)];
     beam(new V(...edge(-1,.916,0)),new V(...edge(1,.916,0)),.078,.085,wood);
     beam(new V(...edge(-1,.951,.044)),new V(...edge(-1,0,.044)),.082,.084,oak);
     for(let j=0;j<5;j++){
       const out=.936-j*.181,inner=out-.178,count=11-j*2;
       for(let l=0;l<count;l++){
         const x=l*2/count-1+.006,y=(l+1)*2/count-1-.006;
         const tint=tiles[floor(rng()*tiles.length)],h=.037+rng()*.009;
         const lip=out+rng()*.009;
         const A=edge(x,lip,h),B=edge(y,lip,h),C=edge(y,inner,.014),D=edge(x,inner,.014);
         quad(A,B,C,D,tint,1.19,.62);
         quad(edge(x,lip,h-.035),edge(y,lip,h-.035),B,A,tint,.38,.68)
       }
     }
   }
   cylinder(0,2.517,0,.097,.07,iron);
   cylinder(0,2.578,0,.057,.105,0xb58447);
   cube.dispose();pole.dispose();
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
   geo.computeVertexNormals();geo.computeBoundingSphere();
   const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.9}));
   mesh.name='Greenmeadow stone well';mesh.castShadow=mesh.receiveShadow=true;
   return mesh
 }
 function town(place){
   if(place.id!=='town'||well)return;
   well=makeWell();well.position.set(place.cx,0,place.cz);
   scene.add(well)
 }

 return {town}
})();

