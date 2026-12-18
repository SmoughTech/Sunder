'use strict';
// Directional hair. The sculpted locks are guides for the opaque undercoat
// and a second layer of tapered strand ribbons. Both share a fibre atlas.
window.StudioHair=(()=>{
 const T=THREE,V=T.Vector3,{PI,sin,cos,min,max,pow,floor}=Math,tau=2*PI;
 let atlas;
 // Generate once. Mipmapped linear channels store melanin variation,
 // longitudinal reflection shift, stray fibre density and tip length.
 function makeAtlas(){
  if(atlas)return atlas;
  const N=512,H=256,r=GX.rng(38201),data=new Uint8Array(N*H*4);
  const knots=Array.from({length:N},()=>[r(),r(),r(),r()]);
  for(let j=0;j<H;j++)for(let i=0;i<N;i++){
   const t=j/H,u=i+N+2.1*sin(i*.051+t*6.1)+1.8*cos(i*.029-t*6.96)+.65*sin(i*.11+t*14);
   const a=floor(u),m=u-a,u1=knots[a%N],u2=knots[(a+1)%N],wide=knots[floor(u*.25)%128];
   const k=(j*N+i)*4;
   data[k]=255*(.77*(u1[0]+m*(u2[0]-u1[0]))+.23*wide[0]);
   data[k+1]=255*(.52*u1[1]+.48*wide[1]);
   data[k+2]=255*(min(1,max(0,1.9*(u1[2]+m*(u2[2]-u1[2]))-.44)));
   data[k+3]=255*(.6*u1[3]+.4*wide[3]);
  }
  atlas=new T.DataTexture(data,N,H,T.RGBAFormat);
  atlas.wrapS=T.RepeatWrapping;atlas.magFilter=T.LinearFilter;
  atlas.minFilter=T.LinearMipMapLinearFilter;atlas.generateMipmaps=true;atlas.anisotropy=4;
  atlas.needsUpdate=true;return atlas
 }
 function shader(fringe,motion){
  const mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:0,roughness:.83,
   side:fringe?T.DoubleSide:T.FrontSide,transparent:fringe,depthWrite:!fringe});
  mat.name=fringe?'Tapered flyaways':'Strand undercoat';
  mat.customProgramCacheKey=()=>fringe?'sunder.groom.fringe':'sunder.groom.core';
  mat.onBeforeCompile=s=>{
   s.uniforms.strandAtlas={value:makeAtlas()};
   s.uniforms.sway=motion;
   const vary='varying vec3 vFibre; varying vec4 vGuide;\n';
   s.vertexShader=vary+'attribute vec3 fibre; attribute vec4 guide; uniform vec3 sway;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    // Secondary movement follows the locomotion cycle. Keep hairlines fixed
    // and transfer increasing motion to the ends of loose locks and braids.
    float backHair=smoothstep(51.,156.,-position.z);
    float tips=(1.-smoothstep(-69.,117.,position.y))*max(backHair,smoothstep(52.,116.,position.z));
    float tail=backHair*smoothstep(220.,364.,position.y);
    float weight=1.18*tips+.78*tail;
    float lag=position.y*.012+position.x*.008;
    transformed+=weight*vec3(sway.x*cos(lag)+sway.z*sin(lag),sway.y,sway.z);
    ${fringe?'transformed.x += sin(3.14159265*guide.y)*sway.x*.197*cos(guide.w);':''}
    vFibre=normalize(mat3(modelViewMatrix)*fibre);
    vGuide=guide;
   `);
   s.fragmentShader=vary+'uniform sampler2D strandAtlas;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec4 fibres=texture2D(strandAtlas,vGuide.xy);
    float shaft=vGuide.y;
    float pigment=.31+1.46*fibres.x;
    float tone=mix(.64,1.06,smoothstep(.0,.39,shaft));
    diffuseColor.rgb*=pigment*tone;
    ${fringe?`
     float fade=smoothstep(.01,.17,shaft)*(1.-smoothstep(.58+.28*fibres.w,1.,shaft));
     float edge=1.-smoothstep(.06,1.,abs(vGuide.z));
     diffuseColor.a*=fade*edge*(.02+.93*fibres.z);
     if(diffuseColor.a<.018)discard;
    `:``}
   `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    // Two shifted, longitudinal specular lobes. The second takes on the
    // colour of the hair from internal reflection and scattering.
    vec3 hT=normalize(vFibre);
    vec3 hN=normal;
    vec3 hL=normalize(mat3(viewMatrix)*vec3(-.66,.75,.66));
    vec3 hB=normalize(mat3(viewMatrix)*vec3(.71,.69,-.61));
    vec3 hV=vec3(0.,0.,1.);
    float hShift=.17*(fibres.y-.5)+.042*sin(shaft*11.+vGuide.w);
    vec3 hT0=normalize(hT+hN*(.092+hShift));
    vec3 hT1=normalize(hT+hN*(-.166+hShift));
    float hA=dot(hT0,normalize(hL+hV));
    float hC=dot(hT1,normalize(hL+hV));
    float hD=dot(hT1,normalize(hB+hV));
    float hK=pow(max(0.,1.-hA*hA),62.)*.045;
    float hW=pow(max(0.,1.-hC*hC),16.)*.176;
    float hR=pow(max(0.,1.-hD*hD),37.)*.085;
    vec3 reflection=(vec3(1.,.888,.77)*hK+sqrt(diffuseColor.rgb)*hW)*max(.0,dot(hL,hN));
    reflection+=vec3(.60,.77,1.)*hR*max(.0,dot(hB,hN));
    reflectedLight.indirectSpecular*=.31;
    reflectedLight.directSpecular*=.26;
    reflectedLight.directSpecular+=reflection*mix(.42,1.32,fibres.r)*tone;
   `);
  };
  return mat
 }
 const buffer=()=>({position:[],normal:[],color:[],guide:[],fibre:[],index:[]});
 function push(buf,p,n,dir,u,v,across,seed,col){
  buf.position.push(p.x,p.y,p.z);buf.normal.push(n.x,n.y,n.z);
  buf.fibre.push(dir.x,dir.y,dir.z);buf.guide.push(u,v,across,seed);
  buf.color.push(col.r,col.g,col.b)
 }
 function finish(parent,buf,cards,motion){
  if(!buf.index.length)return;
  const geo=new T.BufferGeometry();
  for(const key of ['position','normal','fibre','guide','color'])geo.setAttribute(key,new T.Float32BufferAttribute(buf[key],key==='guide'?4:3));
  geo.setIndex(buf.index);
  const mesh=new T.Mesh(geo,shader(cards,motion));mesh.name=mesh.material.name;
  mesh.userData.dynamic=true;
  mesh.castShadow=!cards;mesh.receiveShadow=true;
  parent.add(mesh)
 }
 function idx(buf,k,w){
  buf.index.push(k,k+1,k+w,k+1,k+w+1,k+w)
 }
 function build(parent,id,mats,cap){
  const r=GX.rng(932*id.length+311),core=buffer(),cards=buffer();
  const pale=id==='centaur'||id==='giant'||id==='vampire';
  for(const obj of parent.children.slice()){
   if(!obj.isMesh||!mats.includes(obj.material))continue;
   const geo=obj.geometry,{position,normal,uv}=geo.attributes;
   // A longitudinal strip wraps once around each lock. Duplicate the end
   // column to keep the texture derivative continuous over the seam.
   let n=1;while(n<position.count&&uv.getY(n)===uv.getY(0))n++;
   if(n<3||position.count%n||!geo.index)continue;
   const rows=position.count/n,wrap=uv.getX(n-1)<.99999,w=n+(wrap?1:0);
   const base=core.position.length/3,seed=r(),k=seed*tau;
   const pos=[],norm=[],centers=[],radii=[];
   let radius=0;
   for(let j=0;j<rows;j++){
    const center=new V();
    for(let i=0;i<n;i++){
     const p=new V().fromBufferAttribute(position,j*n+i),no=new V().fromBufferAttribute(normal,j*n+i);
     pos.push(p);norm.push(no);center.add(p)
    }
    centers.push(center.multiplyScalar(1/n));
    const rad=center.distanceTo(pos[j*n]);radii.push(rad);radius=max(radius,rad)
   }
   if(wrap&&radius<3.8){parent.remove(obj);geo.dispose();continue}
   const density=max(.037,tau*radius/471),paleFactor=pale?.715:id==='halfling'?.91:1;
   const col=obj.material.color.clone().multiplyScalar((.91+.176*r())*paleFactor);
   for(let j=0;j<rows;j++)for(let i=0;i<w;i++){
    const ii=i%n,vert=j*n+ii,p=pos[vert],no=norm[vert];
    const along=new V().subVectors(pos[min(rows-1,j+1)*n+ii],pos[max(0,j-1)*n+ii]).normalize();
    if(along.lengthSq()<.5)along.set(0,1,0);
    push(core,p,no,along,seed+density*i/(w-1),j/(rows-1),0,k,col);
    if(wrap&&j<rows-1&&i<n)idx(core,base+j*w+i,w)
   }
   if(!wrap)for(let j=0;j<geo.index.count;j++)core.index.push(base+geo.index.getX(j));
   parent.remove(obj);geo.dispose();
   if(!wrap||n>10||radius<4||rows<5)continue;
   const count=id==='halfling'?3:min(8,2+floor(radius*.3));
   const guide=(angle,j)=>{
     const qa=angle*n,ix=floor(qa),m=qa-ix;
     const point=pos[j*n+(ix+4*n)%n].clone().lerp(pos[j*n+(ix+1+4*n)%n],m);
     return point.sub(centers[j]).normalize()
   };
   for(let q=0;q<count;q++){
    const angle=(q+r())/count;
    const phase=r()*tau,drift=(r()-.5)*.25,tilt=(r()-.5)*1.25;
    const broad=q%3===0;
    const width=(broad?.39:.192)*(r()*.53+.91)*radius;
    const offset=radius*(broad?.14+.22*r():.24+.51*r());
    const start=cards.position.length/3,shadeCol=col.clone().multiplyScalar(.86+r()*.56);
    const seed1=r(),repeats=max(.011,width/358);
    for(let j=0;j<rows;j++){
     const t=j/(rows-1),fan=pow(sin(PI*t),.7),ang=angle+drift*t+.021*sin(t*7+phase);
     const dir=new V().subVectors(centers[min(rows-1,j+1)],centers[max(0,j-1)]).normalize();
     if(dir.lengthSq()<.5)dir.set(0,1,0);
     const outward=guide(ang,j);
     const lateral=new V().crossVectors(outward,dir).normalize().applyAxisAngle(dir,tilt);
     const no=new V().crossVectors(dir,lateral).normalize();
     const h=radii[j]*.966+offset*fan*(.9+.18*sin(phase+5*t));
     const p=centers[j].clone().addScaledVector(outward,h);
     const spread=width*(.54+.62*fan)*(1-.52*t);
     for(const side of [-1,1])push(cards,p.clone().addScaledVector(lateral,side*spread),no,dir,seed1+side*repeats,t,side,phase,shadeCol);
     if(j<rows-1)idx(cards,start+2*j,2)
    }
   }
  }
  if(cap){
   // Short hairs grow up from the temples and break the lower silhouette.
   for(let j=0;j<54;j++){
    const a=(j-26.5)*.049,offset=.019+.038*r();
    const seed=r(),maxLen=.2+.1*r(),width=.024+.037*r();
    const base=cards.position.length/3,streak=mats[0].color.clone().multiplyScalar(.66+.42*r());
    for(let i=0;i<=5;i++){
     const t=i/5,u=a+(a<0?-1:1)*.085*t+.034*sin(6*t+tau*seed);
     const h=maxLen*t-offset;
     for(const side of [-1,1]){
      const b=u+side*width*(.58+.63*t),p=new V(...cap(b,h,1.7+t*8));
      const n=p.clone().sub(new V(0,191,-6)).normalize(),d=new V(...cap(b,h+.02,2+t*7.5)).sub(p).normalize();
      push(cards,p,n,d,seed+side*.031,t,side,seed*tau,streak)
     }
     if(i<5)idx(cards,base+i*2,2)
    }
   }
  }
  const motion={value:new V()};
  finish(parent,core,false,motion);finish(parent,cards,true,motion);
  return (phase,clip)=>{
   const step=clip==='run'?9:clip==='walk'?5:clip==='idle'?1:3;
   const a=phase*tau;
   motion.value.set(sin(a),.42*cos(2*a),.8*cos(a-.5)).multiplyScalar(step)
  };
 }
 return {build}
})();

