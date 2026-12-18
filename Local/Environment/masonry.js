'use strict';
// Only the playable client's fired-clay pieces and the village well.
// Keep the game's existing structure materials so wall fading, construction
// and ghost placement continue to use the very same objects.
const Masonry=(()=>{
 const T=THREE,{sin,cos,PI,max,min,sqrt,floor}=Math,turn=2*PI;
 const maps=[],uvCache=new WeakMap(),original=new WeakMap();
 let well,enabled=false;
 function random(seed){
   return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 }
 function atlas(paver){
   const n=512,mask=n-1,rng=random(paver?5301:3711);
   const rgb=document.createElement('canvas');rgb.width=rgb.height=n;
   const ctx=rgb.getContext('2d'),img=ctx.createImageData(n,n),out=img.data;
   const height=new Float32Array(n*n),bump=new Uint8Array(n*n*4);
   // Seven octaves of tileable kiln mottling, coarse clay and trowel marks.
   const field=new Float32Array(n*n);
   for(let d=64;d>=1;d/=2){
     const count=n/d,rnd=new Float32Array(count*count),m=count-1;
     for(let i=0;i<rnd.length;i++)rnd[i]=rng()-.5;
     for(let y=0;y<n;y++){
       const j=floor(y/d),a=j*count,b=((j+1)&m)*count,v=(y%d)/d;
       for(let x=0;x<n;x++){
         const k=floor(x/d),l=(k+1)&m,u=(x%d)/d;
         const p=rnd[a+k]+u*(rnd[a+l]-rnd[a+k]),q=rnd[b+k]+u*(rnd[b+l]-rnd[b+k]);
         field[y*n+x]+=p+v*(q-p)
       }
     }
   }
   // Running bond on walls, interlocking herringbone on floor tiles.
   // Every grid repeats exactly over a 2.4 m build cell.
   const palette=paver?[0x985e43,0x9e6751,0x85513c,0xa55e42,0x98503c,0xaf7051]:
     [0xab583d,0x914636,0x9f533d,0x8c493e,0xa84f38,0xb46542,0xb35b42];
   const cols=paver?12:5,rows=paver?12:16,tones=[];
   for(let i=0;i<cols*rows;i++){
     const c=palette[floor(rng()*palette.length)];
     tones.push([c>>16,c>>8&255,c&255,.75+rng()*.62])
   }
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     let u=x*cols/n,v=y*rows/n,oy=floor(v);
     if(!paver)u+=(oy&1)*.5;
     let ox=floor(u),w=1,h=1;
     if(paver){
       const phase=(ox+oy)&3;
       if(phase<2){ox-=phase;w=2}
       else{oy-=phase-2;h=2}
     }
     const c=tones[((oy+rows)%rows)*cols+(ox+cols)%cols];
     const idx=y*n+x,j=idx*4,grain=field[idx],clay=rng()-.5;
     const dx=min(u-ox,w-u+ox)*n/cols,dy=min(v-oy,h-v+oy)*n/rows;
     const edge=min(dx,dy,(dx+dy-2.8*c[3])*.79)+grain*.49+clay*.41;
     const bevel=min(1,max(0,(edge-1.15)*.47));
     const face=min(1,max(0,edge-.55));
     const patina=8*grain+clay*13+(rng()<.012?-20:0);
     const shade=.76+.24*bevel+.074*(1-bevel)*face;
     const mortar=paver?99:155;
     out[j]=((1-face)*mortar+face*c[0])*shade+patina;
     out[j+1]=((1-face)*(mortar-17)+face*c[1])*shade+patina*.88;
     out[j+2]=((1-face)*(mortar-31)+face*c[2])*shade+patina*.76;
     out[j+3]=255;
     height[idx]=bevel*(2-bevel)*1.2+grain*.105+clay*.072
   }
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     const j=4*(y*n+x);
     const dx=height[y*n+((x-1)&mask)]-height[y*n+((x+1)&mask)];
     // Image-space rows run downwards, opposite the surface's V axis.
     const dy=height[((y+1)&mask)*n+x]-height[((y-1)&mask)*n+x];
     const q=127/sqrt(1+dx*dx+dy*dy);
     bump[j]=128+dx*q;bump[j+1]=128+dy*q;bump[j+2]=128+q;bump[j+3]=255
   }
   ctx.putImageData(img,0,0);
   const map=new T.CanvasTexture(rgb),normal=new T.DataTexture(bump,n,n,T.RGBAFormat);
   map.encoding=T.sRGBEncoding;
   normal.encoding=T.LinearEncoding;
   // Texture origin is bottom left on both colour and normal maps.
   normal.flipY=true;
   for(const tex of [map,normal]){
     tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
     tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
     tex.anisotropy=4;tex.needsUpdate=true
   }
   return {map,normal}
 }
 // Project all segments in a common frame. In particular the brick jambs,
 // lintel and sill must line up across an opening, including partial builds.
 function surface(box,flooring){
   const source=box.geometry,p=box.position;
   let cached=uvCache.get(source);
   if(!cached){cached=new Map();uvCache.set(source,cached)}
   const id=[flooring,p.x,p.y,p.z].join('/');
   if(cached.has(id))return cached.get(id);
   const geo=source.clone(),{position:P,uv:U,normal:N}=geo.attributes;
   for(let i=0;i<U.count;i++){
     const x=P.getX(i)+p.x,y=P.getY(i)+p.y,z=P.getZ(i)+p.z;
     const u=Math.abs(N.getX(i))>.5?z:x,v=N.getY(i)?-z+1.2:y;
     U.setXY(i,(u+1.2)/2.4,v/(flooring||N.getY(i)?2.4:2.6))
   }
   cached.set(id,geo);return geo
 }
 function dress(obj,paver){
   if(!_brickTex)return;
   for(const box of obj.children){
     const m=box.material,old=original.get(box);
     if(!m||m===GHOST_MAT)continue;
     if(!enabled){
       if(old){
         box.geometry=old.geo;m.map=old.map;m.normalMap=null;m.normalScale.set(1,1);
         m.needsUpdate=true;original.delete(box)
       }
       continue
     }
     if(old||m.map!==_brickTex&&(!maps[+paver]||m.map!==maps[+paver].map))continue;
     const set=maps[+paver]??=atlas(paver);
     original.set(box,{geo:box.geometry,map:_brickTex});
     box.geometry=surface(box,paver);
     m.map=set.map;m.normalMap=set.normal;m.normalScale.set(.81,.81);
     m.needsUpdate=true
   }
 }
 const plain=pieceModel;
 function upgraded(type,...args){
   const obj=plain(type,...args),b=SH.BUILDS[type];
   if(b?.mat==='brick')dress(obj,b.shape==='floor');
   return obj
 }
 function enable(on){
   if(enabled===on)return;
   enabled=on;
   if(well)well.visible=on;
   pieceModel=enabled?upgraded:plain;
   for(const s of Structs.map.values()){
     const b=SH.BUILDS[s.type];
     if(b?.mat==='brick')dress(s.obj,b.shape==='floor')
   }
 }
 // The old well is batched into the settlement. Its shell stays inside
 // the new masonry, which can be removed instantly for the original view.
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
   well.visible=enabled;scene.add(well)
 }

 return {town,enable}
})();

