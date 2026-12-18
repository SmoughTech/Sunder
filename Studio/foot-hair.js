/* Halfling feet. Local millimetres along the sole, with positive X toward
   the big toe. The ankle segment supplies scale, lift and pointing. */
window.HalflingFeet=(()=>{
 'use strict';
 const T=THREE,V=T.Vector3,C=T.Color,{sin,cos,sqrt,PI,max,min,pow,exp,abs,floor}=Math,tau=2*PI;
 const clamp=t=>max(0,min(1,t)),mix=(x,y,t)=>x+(y-x)*t,bell=x=>exp(-x*x);
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
 function section(rows,y){
   let j=0;
   while(j<rows.length-2&&y>rows[j+1][0])j++;
   const A=rows[max(0,j-1)],B=rows[j],C=rows[j+1],D=rows[min(j+2,rows.length-1)];
   const w=C[0]-B[0],t=clamp((y-B[0])/w);
   return B.slice(1).map((p,i)=>{
     i++;
     const delta=C[i]-p,m=w*(C[i]-A[i])/(C[0]-A[0]),n=w*(D[i]-p)/(D[0]-B[0]);
     return p+t*(m+t*(3*delta-2*m-n+t*(m+n-2*delta)))
   })
 }
 const foot=[
  [-65,0,.001,37.501,37.5],[-62,0,18,64,18],[-48,0,37,94,4],
  [-26,0,46,112,1],[-4,0,49,121,1],[25,-2,47,110,3],
  [57,-5,47,85,6],[89,-3,57,67,2],[116,0,64,59,1],
  [136,0,63,54,2],[150,2,55,45,4],[160,2,42,38,12],[167,3,.2,27,26]
 ];
 // Center, pad radius, base and tip, dorsal height and toenail width.
 const toes=[[45,18.9,101,221,42,22.4],[12,14.7,111,214,37,16.4],[-14,13.5,109,205,35,14],[-37,11.8,106,196,32,12.4],[-57,10.6,97,181,30,10.6]];
 const digit=[[0,.01,.58,.57],[.13,1.11,.93,.23],[.32,1.06,1,.09],[.47,.976,.939,.116],[.55,1,.964,.137],[.656,.884,.838,.086],[.76,.952,.796,.042],[.873,.942,.753,.04],[.946,.758,.651,.102],[.988,.433,.541,.226],[1,.005,.389,.387]];
 let texture;
 // A small precomputed atlas of tapered wavy hairs with staggered lengths.
 function atlas(){
   if(texture)return texture;
   const n=192,w=4,g=document.createElement('canvas'),rng=GX.rng(7431);
   g.height=g.width=n*w;const c=g.getContext('2d');
   for(let j=0;j<w;j++)for(let i=0;i<w;i++){
    c.save();c.translate(i*n,j*n);c.beginPath();c.rect(4,4,n-8,n-8);c.clip();
    const swish=(rng()-.5)*56,phase=rng()*tau;
    for(let a=0;a<58;a++){
     const base=(rng()-.5)*155,f=base/78,end=base*(.57+.19*j)+swish+26*(rng()-.5);
     const short=a<48,top=7+(short?rng()*56:rng()*17)+24*f*f;
     const jitter=12*(rng()-.5),size=.83+1.68*rng(),y0=187-rng()*36;
     const point=(t,s)=>{
      const x=mix(base,end,t)+sin(PI*t)*(sin(t*6+phase+f*1.9)*12+jitter)+s*size*(.91-t*t*.89);
      return [96+x,mix(y0,top,t)]
     };
     const v=160+95*rng();
     c.fillStyle='rgb('+v+','+v+','+v+')';c.beginPath();c.moveTo(...point(0,-1));
     for(let j=1;j<=9;j++)c.lineTo(...point(j/9,-1));
     for(let j=9;j>=0;j--)c.lineTo(...point(j/9,1));
     c.fill()
    }
    c.restore()
   }
   texture=new T.CanvasTexture(g);texture.anisotropy=4;return texture
 }
 function hairMaterial(){
   const mat=new T.MeshStandardMaterial({map:atlas(),side:T.DoubleSide,vertexColors:true,metalness:0,roughness:.78,alphaTest:.205});
   mat.name='Halfling copper down';mat.envMapIntensity=.46;mat.alphaToCoverage=true;
   mat.customProgramCacheKey=()=>'sunder.halfling.down.v1';
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 comb; varying vec3 vDown;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDown=normalize(mat3(modelViewMatrix)*comb);');
    shader.fragmentShader='varying vec3 vDown;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     vec3 lightDir=normalize(mat3(viewMatrix)*vec3(-.66,.75,.66));
     vec3 halfDir=normalize(lightDir+vec3(0.,0.,1.));
     float d=dot(normalize(vDown+normal*.09),halfDir);
     float sheen=pow(max(.0,1.-d*d),28.);
     reflectedLight.directSpecular*=.4;
     reflectedLight.indirectSpecular*=.38;
     reflectedLight.directSpecular+=sqrt(diffuseColor.rgb)*sheen*.31*max(.0,dot(normal,lightDir));
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*.31;
    `)
   };
   return mat
 }
 function dress(c,k,side){
  const ankle=c.segs['foot'+side];
  if(!ankle||k.id!=='halfling'||k.standardPlate||k.armored)return;
  // The generic shape is replaced as a single unit. Covered feet keep their boots.
  ankle.clear();const group=new T.Group();group.name='Bare foot '+side;group.scale.setScalar(.001);ankle.add(group);
  const sign=side==='L'?1:-1,rng=GX.rng(side==='L'?3521:8741);
  const local=(x,y,z)=>new V(sign*x,y,z+.341*y+.047*x-64.6);
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:0});skin.envMapIntensity=.65;
  const base=k.skin.color.clone(),rose=new C(0xc77757),nail=new C(0xe8b298),edge=new C(0xf5d4b2);
  const p=[],col=[],idx=[];
  function patch(n,h,wrap,fn){
    const start=p.length/3,w=wrap?n:n+1;
    for(let j=0;j<=h;j++)for(let i=0;i<w;i++){
     const [point,color]=fn(i/n,j/h);
     p.push(...point.toArray());col.push(...color.toArray());
     if(i<n&&j<h){
      const a=start+j*w+i,b=start+j*w+(i+1)%w;
      if(sign>0)idx.push(a,b,a+w,b,b+w,a+w);else idx.push(a,a+w,b,b,a+w,b+w)
     }
    }
  }
  function dorsum(a,y){
    const [x0,r,top,bottom]=section(foot,y),u=sin(a),z=cos(a),x=x0+r*u;
    const arch=bell((y-54)/37)*smooth((u+.55)/1.33);
    const sole=bottom+arch*25;
    const contour=top+4.1*bell((y-52)/46)*u+1.8*cos(12*u+.5)*bell((y-107)/38);
    const height=mix(sole,contour,.5+.5*Math.sign(z)*pow(abs(z),.829));
    return local(x,y,height)
  }
  patch(26,27,true,(u,t)=>{
    const a=u*tau,y=foot[0][0]+232*(1-cos(PI*t))*.5,shade=.11+.34*smooth(-cos(a)+.28)+.23*bell((y+42)/28);
    const roots=smooth(1.5*cos(a))*bell((y-85)/68);
    return [dorsum(a,y),base.clone().lerp(rose,shade).multiplyScalar(.78+.11*cos(a)-.27*roots)]
  });
  function toe(index,q,t){
    const [x,r,b,end,h]=toes[index], [size,top,bottom]=section(digit,t),x0=x*(.78+.22*smooth(t*1.6));
    const X=x0+r*q*size, y=mix(b,end,t);
    return local(X,y,h*mix(bottom,top,.5+.5*sqrt(max(0,1-q*q))))
  }
  for(let i=0;i<5;i++){
    const [x,r,b,end,h,w]=toes[i];
    patch(i?12:14,16,true,(u,t)=>{
     t=1-(1-t)**1.51;
     const [size,top,bottom]=section(digit,t),q=sin(tau*u),d=cos(tau*u);
     const X=x*(.78+.22*smooth(t*1.6))+r*q*size;
     const pt=local(X,mix(b,end,t),h*mix(bottom,top,.5+.5*d));
     const warmth=.21+.41*bell((t-.924)/.109)+.19*bell((t-.54)/.075);
     const ao=.59+.31*smooth((t-.25)/.62)-.19*abs(q)-.081*bell((t-.612)/.04);
     return [pt,base.clone().lerp(rose,warmth).multiplyScalar(ao)]
    });
    patch(8,6,false,(u,v)=>{
      const q=2*u-1,t=mix(.724+.038*q*q,.922-.023*q*q,v),size=section(digit,t)[0];
      const pt=toe(i,q*w/(2*size*r)*(.97-.098*pow(2*v-1,4)),t);
      pt.z+=.29+.805*sin(PI*v)*sin(PI*u);
      const tint=nail.clone().lerp(edge,smooth((v-.736)/.235)).lerp(rose,.54*(1-v)**4+.39*q**4);
      return [pt,tint.multiplyScalar(.755-.21*abs(q)**4-.23*(1-v)**4)]
    })
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,skin);mesh.name='Heel, arch and toes';group.add(mesh);
  const locks=[],uv=[],tangent=[],normal=[],pigment=[],indices=[];
  function card(point,width,bend,lift,sideways,color,random,steps=8){
    const start=locks.length/3,curl=random*tau,swirl=(rng()-.5)*width*.56;
    const tile=floor(rng()*16),sx=tile%4,sy=floor(tile/4);
    const curve=t=>{
      const q=point(t);
      q.x+=sign*(sideways*t+sin(PI*t)*(swirl+sin(t*4+curl)*width*.159));
      q.z+=-2.16+lift*sin(t*PI*.85)+bend*t+1.5*t*sin(curl+4*t);
      return q
    };
    const slope=rng()-.5;
    for(let j=0;j<=steps;j++){
     const t=j/steps,at=curve(t),dir=curve(t+.001).sub(curve(t-.001)).normalize();
     const transverse=new V(1,0,-at.x*.012).normalize().applyAxisAngle(dir,slope*1.58+.21*sin(t*4+curl));
     const norm=new V().crossVectors(transverse,dir).normalize();
     const w=width*(.37+.75*sin(t*PI)+.09*t),col=color.clone().multiplyScalar(.57+.48*smooth(2*t));
     for(const sign of [-1,1]){
      const v=at.clone().addScaledVector(transverse,w*.5*sign);
      locks.push(v.x,v.y,v.z);tangent.push(dir.x,dir.y,dir.z);normal.push(norm.x,norm.y,norm.z);pigment.push(col.r,col.g,col.b);
      uv.push((sx+(sign>0?.993:.007))/4,(sy+.01+t*.98)/4)
     }
     if(j<steps){const q=start+j*2;indices.push(q,q+1,q+2,q+1,q+3,q+2)}
    }
  }
  // The central ridge swirls forwards. Shorter side growth follows each arch.
  const colors=[0xb25a21,0xe29539,0xc46923,0xe48d31,0xf4a84e].map(v=>new C(v));
  for(let i=0;i<242;i++){
   const a=(rng()-.5)*2.44,y=19+116*((i+rng())/242),q=cos(a);
   const length=min((21+22*rng())*q*.74+10,154+5*sin(8*a+y)-y);
   const dir=a*(.745+.46*rng())+.187*sin(6*a+y*.046);
   const tilt=dir*7+5*sin(y*.108)+1.9*(rng()-.5);
   const f=t=>dorsum(a+.139*dir*t,y+t*length);
   card(f,14+12*rng(),3+6*rng(),9+12*rng(),tilt,colors[floor(rng()*5)],rng())
  }
  for(let i=0;i<5;i++)for(let j=0;j<(i?8:14);j++){
   const q=(rng()-.5)*1.49,v=.338+rng()*.151,run=.158+rng()*.133;
   const f=t=>toe(i,q*(1-.19*t),v+t*run);
   card(f,5+4*rng(),1.96,3+3*rng(),q*3,colors[floor(rng()*4)],rng(),5)
  }
  const hairGeo=new T.BufferGeometry();
  for(const [name,data,size] of [['position',locks,3],['color',pigment,3],['normal',normal,3],['comb',tangent,3],['uv',uv,2]])hairGeo.setAttribute(name,new T.Float32BufferAttribute(data,size));
  hairGeo.setIndex(indices);
  const fuzz=new T.Mesh(hairGeo,hairMaterial());fuzz.name='Instep and toe hair';group.add(fuzz)
 }
 return {dress}
})();
