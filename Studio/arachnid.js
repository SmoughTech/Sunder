/* Emberweave. One groom per moving section. Local units are metres. */
window.Arachnid=(()=>{
 'use strict';
 const T=THREE,V=T.Vector3,C=T.Color,{abs,sqrt,sin,cos,PI,exp,min,max,floor}=Math;
 const tau=PI*2,v=(...a)=>new V(...a),lin=n=>new C(n).convertSRGBToLinear();
 const clamp=x=>max(0,min(1,x)),fade=x=>clamp(x)**2*(3-2*clamp(x));
 const tint=(a,b,t)=>a.clone().lerp(b,clamp(t));
 const ink=lin(0x322942),night=lin(0x384367),marine=lin(0x376c8e),ice=lin(0x6dbfc6),
       flame=lin(0xff8f4d),rust=lin(0x844339),honey=lin(0xfebb6d),silk=lin(0xffdaa2);
 const up=v(0,1,0);
 function group(p,label,x=0,y=0,z=0){
  const g=new T.Group();g.name=label;g.position.set(x,y,z);if(p)p.add(g);return g
 }
 let atlas,coat,depth;
 function material(){
  if(coat)return coat;
  // Tiles include fine down, coarser topcoat and sparse guard hairs. The first
  // cell is opaque so the underlying form shares a draw call with the groom.
  const c=document.createElement('canvas'),n=256,r=GX.rng(97457);c.width=c.height=n*3;
  const g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,n,n);
  for(let i=1;i<9;i++){
   g.save();g.translate(i%3*n,floor(i/3)*n);
   g.beginPath();g.rect(8,8,240,240);g.clip();
   const s=i>5,count=s?i===8?13:31:104;
   for(let j=0;j<count;j++){
    const x=(r()-.5)*194,b=(r()-.5)*55,
      tip=128+x*(i%2?.52:.424)+(r()-.5)*(s?75:36),
      ty=16+r()**1.39*(s?95:125)+abs(x)*.51,
      w=(s?1.87:1.8)+r()*(s?2.68:2.01),y0=235-23*r(),
      col=floor(83+r()*172);
    g.fillStyle='rgb('+col+','+col+','+col+')';g.beginPath();
    for(const k of [1,-1])for(let j=0;j<=8;j++){
     const t=k===1?j/8:1-j/8;
     g.lineTo((128+x)*(1-t)+tip*t+sin(t*PI)*b*.52+k*w*(1-t**2)*.5, y0*(1-t)+ty*t)
    }
    g.closePath();g.fill()
   }
   g.restore()
  }
  atlas=new T.CanvasTexture(c);atlas.anisotropy=4;
  depth=new T.MeshDepthMaterial({map:atlas,side:T.DoubleSide,depthPacking:T.RGBADepthPacking,alphaTest:.66});
  coat=new T.MeshLambertMaterial({map:atlas,side:T.DoubleSide,vertexColors:true,alphaTest:.113});
  coat.alphaToCoverage=true;
  coat.customProgramCacheKey=()=>'emberweave-1';
  coat.onBeforeCompile=q=>{
   // Hair carries the normal of the skin and the tangent of the fibre.
   // Independent warm and cool glints slide along its length as it turns.
   const io='varying vec3 strandLight;\n';
   q.vertexShader=io+'attribute vec4 strand;\n'+q.vertexShader.replace('#include <lights_lambert_vertex>',`
    #include <lights_lambert_vertex>
    vec3 N=normalize(transformedNormal),D=normalize(mat3(modelViewMatrix)*strand.xyz);
    vec3 eyeDir=isOrthographic?vec3(0.,0.,1.):normalize(-mvPosition.xyz);
    float edge=pow(clamp(1.-abs(dot(N,eyeDir)),0.,1.),2.4);
    vec3 lightTotal=vec3(0.);
    strandLight=vec3(0.);
    #if NUM_DIR_LIGHTS>0
     for(int kHair=0;kHair<NUM_DIR_LIGHTS;kHair++){
      vec3 L=directionalLights[kHair].direction,lc=directionalLights[kHair].color;
      float Lw=clamp((dot(N,L)+.28)*.66,0.,1.);
      vec3 H=normalize(eyeDir+L);
      float dz=dot(D,H),shine=pow(max(0.,1.-dz*dz),26.);
      float gloss=pow(max(0.,dot(N,H)),21.);
      lightTotal+=lc*Lw;
      strandLight+=lc*(.198*edge*Lw+.086*shine*Lw+.039*gloss)*(.16+strand.w);
     }
    #endif
    vLightFront=lightTotal*PI;
    vIndirectFront+=vec3(.16)*PI;
    vLightBack=vLightFront;
    vIndirectBack=vIndirectFront;
   `);
   q.fragmentShader=io+q.fragmentShader.replace('#include <alphatest_fragment>',`
     #include <alphatest_fragment>
     diffuseColor.a=smoothstep(.114,.604,diffuseColor.a);
   `).replace(' * getShadowMask();',' * (.62+.38*getShadowMask());')
   .replace('#include <envmap_fragment>',`
     outgoingLight+=strandLight*(.56+diffuseColor.rgb);
     #include <envmap_fragment>
   `)
  };
  return coat
 }
 function groom(parent,rng,label){
  const P=[],N=[],U=[],RGB=[],S=[],I=[],r=()=>rng()-.5;
  function vert(p,n,c,d=up,q=0,u=1/6,w=5/6,k=1){
   P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);U.push(u,w);
   RGB.push(c.r*k,c.g*k,c.b*k);S.push(d.x,d.y,d.z,q)
  }
  function tuft(p,n,f,c,len,w,lift=.48,guard=false){
   const d=f.clone().addScaledVector(n,-f.dot(n)*.91).normalize();
   if(d.lengthSq()<.1)return;
   const side=v().crossVectors(n,d).normalize();
   d.addScaledVector(side,.58*r()).normalize();
   side.addScaledVector(n,r()*1.52).normalize();
   const tile=guard?6+floor(3*rng()):1+floor(5*rng()),ix=tile%3,iy=2-floor(tile/3);
   const bend=(guard?.036:.108)+r()*.1,bias=r()*.2,rows=guard||len<.057?1:2;
   const l=lift+r()*.24,shade=.95+r()*.72,flip=r()<.5?-1:1;
   // Solid tapered setae preserve the outermost silhouette beyond the
   // distance at which mip-mapped individual filaments disappear.
   if(guard&&shade>1.01){
     const base=P.length/3,width=min(.0024,.009*len+.00128);
     const tip=p.clone().addScaledVector(d,len*.93).addScaledVector(n,len*l*.82);
     const normal=n.clone().addScaledVector(d,.25).normalize();
     const hair=tint(c,c.r>c.b?silk:ice,.113);
     vert(p.clone().addScaledVector(side,width*.5),n,c,d,.1,1/6,5/6,.51);
     vert(p.clone().addScaledVector(side,-width*.5),n,c,d,.1,1/6,5/6,.51);
     vert(tip,normal,hair,d,1,1/6,5/6,shade*1.33);
     I.push(base,base+1,base+2)
   }
   const first=P.length/3;
   for(let j=0;j<=rows;j++){
    const h=j/rows,m=p.clone().addScaledVector(d,h*len)
     .addScaledVector(n,(-.044+h*l+bend*4*h*(1-h))*len).addScaledVector(side,len*h*bias);
    const tangent=d.clone().addScaledVector(n,l+bend*4*(1-2*h)).normalize();
    for(const s of [-.5,.5]){
     const normal=n.clone().addScaledVector(side,s*.48).addScaledVector(d,.14*h).normalize();
     vert(m.clone().addScaledVector(side,w*s*(1-h*.228)),normal,c,tangent,h,(ix+.5+s*flip)/3,(iy+h)/3,shade*(.84+1.81*h))
    }
    if(j){const a=first+(j-1)*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}
   }
  }
  function surface(N,M,fn){
   const start=P.length/3;
   for(let i=0;i<=M;i++)for(let j=0;j<N;j++){
    const {p,n,c}=fn(tau*j/N,i/M);vert(p,n,c,up,0,1/6,5/6,.57);
    if(i){const a=start+(i-1)*N+j,b=a+1-(j===N-1?N:0);I.push(a,b,a+N,b,b+N,a+N)}
   }
  }
  // Anatomical ellipsoids use latitude measured from the forward tip.
  function blob(origin,bounds,style,count,len,w,segments=40){
   const sample=(a,t)=>{
    const q=v(sin(t*PI)*sin(a),sin(t*PI)*cos(a),cos(t*PI));
    const n=q.clone().divide(bounds).normalize(),p=q.clone().multiply(bounds).add(origin);
    return {p,n,...style(p,n,q,a,t)}
   };
   surface(segments,segments*.6|0,sample);
   for(let i=0;i<count;i++){
    const a=2.39996323*i+r()*.25,{p,n,c,f,size=1,lift,thin}=sample(a,Math.acos(1-2*(i+rng())/count)/PI);
    if(size<=0)continue;
    tuft(p,n,f,c,len*size*(1+r()*.72),w*(1+r()*.43),lift);
    if(rng()<.58&&!thin){
     const tinting=tint(c,rng()<.27?honey:ice,.046+rng()*.255);
     tuft(p,n,f,tinting,len*size*(1.48+rng()*.71),w*.69,.51+rng()*.54,true)
    }
   }
  }
  function add(){
   const g=new T.BufferGeometry();
   for(const [name,array,s] of [['position',P,3],['normal',N,3],['uv',U,2],['color',RGB,3],['strand',S,4]])g.setAttribute(name,new T.Float32BufferAttribute(array,s));
   g.setIndex(I);
   const o=new T.Mesh(g,material());o.userData.dynamic=true;o.name=label;o.castShadow=o.receiveShadow=true;o.customDepthMaterial=depth;
   parent.add(o);return o
  }
  return {blob,surface,tuft,add}
 }
 function enamel(hex,roughness=.43,metalness=.4){
  return new T.MeshStandardMaterial({color:lin(hex),roughness,metalness})
 }
 function mesh(p,g,m){
  const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;p.add(o);return o
 }
 function bead(p,m,pos,x,y,z,n=16){
   const g=new T.SphereGeometry(1,n,n*.69|0);
   const b=mesh(p,g,m);b.position.copy(pos);b.scale.set(x,y,z);return b
 }
 function horn(p,m,pts,w,lines=16,sides=9){
  const rail=new T.CatmullRomCurve3(pts),g=new T.TubeGeometry(rail,lines,1,sides,false),a=g.attributes.position;
  for(let i=0;i<=lines;i++){
   const t=i/lines,center=rail.getPointAt(t),rad=w*(.002+.998*(1-t**1.27));
   for(let j=0;j<=sides;j++){
    const k=i*(sides+1)+j,pt=v().fromBufferAttribute(a,k).sub(center).multiplyScalar(rad).add(center);
    a.setXYZ(k,pt.x,pt.y,pt.z)
   }
  }
  if(m.vertexColors){
   const RGB=[];
   for(let i=0;i<=lines;i++)for(let j=0;j<=sides;j++){
    const t=i/lines,flute=cos(7*t+j*10*PI/sides),frost=fade(1.3*t);
    const ivory=tint(rust,silk,.35+.62*frost).multiplyScalar(.71+.12*flute+.16*frost);
    RGB.push(ivory.r,ivory.g,ivory.b)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(RGB,3))
  }
  g.computeVertexNormals();return mesh(p,g,m)
 }

 // A rounded chitin core, short plush undercoat, and scattered sensing bristles.
 function segment(part,index,len,width,fluff,count,rng){
  const r=()=>rng()-.5,coat=groom(part,rng,'Setae'),k=index;
  function at(a,t){
   const X=sin(a),Z=cos(a),s=sin(PI*t),n=v(X,0,Z);
   let h=1-.07*cos(2*a);
   h*=k===0?.93+.13*s:k===1?.84+.19*s+.055*cos(a):k===2?.92+.08*s:
       k===3?1-.23*t+.064*cos(t*PI*2):k===4?1-.18*t+.044*cos(2*PI*t):1.12-.53*t;
   const cap=.116,dy=t<cap?(t-cap)/cap:t>1-cap?(t-1+cap)/cap:0;
   n.y=dy*1.64;
   const rad=width*h*sqrt(max(.0001,1-dy*dy));
   const pad=k===5?.012*fade((t-.42)/.4):0;
   const p=v(X*rad,len*clamp((t-cap)/(1-cap*2))+dy*width*.67,Z*rad+pad);
   const coatLine=abs(X)+.1*sin(12*t+a),top=fade((Z+.41)*1.32);
   const fire=fade((t-.594-.075*cos(a*3))*9)*fade((.988-t)*14)*top;
   const blaze=fade((.847-t-.068*cos(3*a))*9)*fade((t-.074)*9)*top;
   const stripe=fade((.35-coatLine)*6)*top;
   let c=tint(ink,night,.48+.46*Z+.14*cos(9*t));
   if(k===1){
    c=tint(c,marine,top*(.43+.28*cos(4*a)));
    c=tint(c,ice,.18*stripe*fade(7*(.585-t))*fade(7*(t-.13)));
    c=tint(c,rust,fire*.69)
   }else if(k===2){
    c=tint(c,tint(rust,flame,top*(.79+.215*cos(5*a))),blaze+.18*top);
    c=tint(c,honey,blaze*fade((.35-t+.08*cos(4*a))*7)*.64);
    c=tint(c,honey,.37*blaze*stripe);
   }else if(k===3){
    c=tint(c,marine,top*(.53+.24*cos(5*a)));
    c=tint(c,ice,.31*stripe*fade((t-.39)*7)*fade((.78-t)*9));
    const band=fade((.29-t+.07*cos(4*a))*14)*top;
    c=tint(c,flame,band*fade((t-.041)*12)*.74);
    c=tint(c,honey,top*.65*fade((t-.719-.024*cos(3*a))*29)*fade((.832-t)*23))
   }else if(k===4)c=tint(c,tint(rust,flame,.62),.66*fire);
   else if(k===5)c=tint(c,marine,.43*top);
   return {p,n:n.normalize(),c:c.multiplyScalar(.64+.36*fade((s-.02)*3))}
  }
  coat.surface(12,10,at);
  for(let j=0;j<count;j++){
   const a=j*2.39996323+r()*.2,t=.06+.88*(j+rng())/count,{p,n,c}=at(a,t);
   const f=v(.13*cos(a)*sin(t*8),1,-.13*sin(a)*sin(t*8));
   const length=fluff*(1+r()*.69)*(k===5?1-.76*t:1);
   coat.tuft(p,n,f,c,length,fluff*((k===2?.79:.683)+r()*.27),k===2?.53:.45);
   if(rng()<.69&&k!==5){
    const long=rng()<.13;
    coat.tuft(p,n,f,tint(c,k===2||rng()<.47?honey:ice,.029+rng()*.237),length*(long?2.21:1.46),fluff*.405,.5+rng()*.74,true)
   }
  }
  const sleeve=coat.add();
  sleeve.userData.segment={len,width}
 }
 // Map the segment's local +Y to the bone and keep its coloured stripe on
 // the dorsal face all the way from the femur down to the tarsal claw.
 function setter(parts,lengths,sign,i){
  const Y=v(),X=v(),Z=v(),M=new T.Matrix4(),outside=v(sign,0,[1,.27,-.28,-1][i]).normalize();
  const transverse=v().crossVectors(outside,up).normalize();
  return function(points){
   for(let k=0;k<parts.length;k++){
    const part=parts[k];part.position.copy(points[k]);
    Y.subVectors(points[k+1],points[k]);
    const len=max(.0001,Y.length());Y.multiplyScalar(1/len);
    // Blend with a fixed transverse axis near vertical. This avoids a
    // half-turn as a folded femur swings past the zenith.
    X.crossVectors(Y,up).addScaledVector(transverse,fade(2*(abs(Y.y)-.5)));
    X.addScaledVector(Y,-Y.dot(X));
    if(X.lengthSq()<1e-9)X.crossVectors(Y,outside);
    X.normalize();Z.crossVectors(X,Y);M.makeBasis(X,Y,Z);
    part.quaternion.setFromRotationMatrix(M);
    part.children[0].scale.y=len/lengths[k];
    if(part.claws)part.claws.position.y=len;
   }
  }
 }
 const anchors=[[.297,-.036,.457],[.394,-.047,.309],[.388,-.06,.109],[.306,-.085,-.043]];
 const lengths=[[.226,.694,.222,.704,.249,.145],[.222,.775,.212,.634,.251,.12],
   [.202,.787,.199,.633,.251,.132],[.217,.904,.219,.708,.249,.16]];
 function makeLeg(root,i,sign,rng,cuticle){
  const widths=[.127,.115,.113,.084,.06,.043],fur=[.058,.079,.062,.067,.048,.033],amount=[157,507,268,380,129,87];
  const parts=[],hip=v(...anchors[i]);hip.x*=sign;
  for(let j=0;j<6;j++){
   const node=group(root,['Coxa','Femur','Patella','Tibia','Metatarsus','Tarsus'][j]+' '+(sign<0?'R':'L')+(i+1));
   segment(node,j,lengths[i][j],widths[j]*(i===0||i===3?1:.95),fur[j],amount[j],rng);
   parts.push(node);
   if(j===5){
    node.claws=group(node,'Tarsal hooks');
    for(const s of [-1,1])horn(node.claws,cuticle,[v(s*.011,-.032,.024),v(s*.012,.008,.028),v(s*.009,.024,.011)],.011,6,5);
    Celestial.merge(node.claws)
   }
  }
  return {i,sign,hip,parts,set:setter(parts,lengths[i],sign,i)}
 }
 function palp(body,sign,rng,cuticle){
  const node=group(body,'Pedipalp',sign*.23,-.053,.48);
  const points=[v(),v(sign*.112,.017,.094),v(sign*.185,.026,.227),v(sign*.211,-.051,.315),
    v(sign*.16,-.227,.452),v(sign*.067,-.312,.54)];
  const parts=[],len=[];
  for(let k=0;k<5;k++){
   const part=group(node,'Palp segment');parts.push(part);
   len.push(points[k].distanceTo(points[k+1]));
   segment(part,k===4?5:k,len[k],[.084,.076,.071,.063,.054][k],[.041,.052,.05,.053,.048][k],115,rng)
  }
  setter(parts,len,sign,0)(points);
  horn(node,cuticle,[v(sign*.081,-.299,.526),v(sign*.048,-.325,.552),v(sign*.012,-.346,.56)],.021,9,7);
  node.parts=parts;
  return node
 }

 function shell(body,rng){
  const mane=groom(body,rng,'Carapace');
  mane.blob(v(0,0,.213),v(.468,.287,.521),(p,n,q,a,t)=>{
   const X=abs(q.x),z=q.z,r=Math.hypot(X,z),up=clamp(q.y*2);
   const angle=Math.atan2(X,z),fold=angle*9+.49*sin(7*r)+.56*r;
   const line=cos(fold),ridge=.009*line*sin(r*PI)-.022*exp(-84*r*r);
   p.y+=up*ridge;p.x*=1-.061*z;
   const rays=(.5+.5*line)**3*fade((r-.18)*7)*fade((.95-r)*14);
   const mask=fade((z-.39)*5)*fade((.8-X)*5);
   const edge=fade((r-.78+.033*line)*22)*fade((.991-r)*22);
   let c=tint(night,marine,up*(.42+.354*line));
   c=tint(c,ice,.395*rays*up);
   c=tint(c,tint(rust,honey,fade((r-.844)*12)),edge*(1-mask)*up);
   c=tint(c,ink,mask*.9);
   const f=v(1.39*q.x+.131*sin(3*a),-.29,q.z-.055);
   if(z>.44)f.set(q.x*1.6,.38,-.62);
   return {c,f,size:(1-.59*mask)*(.75+.21*r),lift:.398}
  },3140,.076,.052,64);
  mane.add()
 }
 function rear(body,rng,cuticle){
  const abdomen=group(body,'Abdomen',0,0,-.14);
  const rug=groom(abdomen,rng,'Abdominal coat');
  rug.blob(v(0,.103,-.459),v(.536,.465,.643),(p,n,q,a,t)=>{
   const z=q.z,X=abs(q.x),Y=q.y,angle=Math.acos(cos(a));
   p.x*=1-.13*z;p.y=.103+(p.y-.103)*(1-.13*z);
   const crest=cos(PI*5*(z+.51*X**1.23-.072*sin(5*X)));
   const band=fade(2*(crest+.11))*fade((1.6-angle)*2.93)*fade((.92-abs(z))*9);
   const spine=fade((.107+.031*sin(12*z)-X)*25)*fade((Y-.38)*7);
   const edge=fade((.82-z)*5)*fade((Y+.29)*5);
   let c=tint(ink,marine,clamp(.77*Y+.37*cos(a*4))*.75);
   c=tint(c,rust,edge*clamp(.48*Y+.01+.17*cos(11*a)));
   c=tint(c,tint(rust,flame,.89-.85*X),band);
   const flash=fade((crest-.71)*4)*fade((.69-X)*7)*fade((X-.08)*10);
   c=tint(c,honey,edge*flash*.67);
   c=tint(c,night,spine);
   c=tint(c,honey,.84*spine*fade((.048-X)*34)*fade((cos(5*PI*z)+.08)*2));
   return {c,f:v(q.x*.47,-.24+.16*cos(3*a),-1),size:.92+.31*Y,lift:.437}
  },5560,.108,.064,60);
  rug.add();
  for(const s of [-1,1]){
   const sp=group(abdomen,'Spinnerets',s*.116,-.111,-.938);
   const down=groom(sp,rng,'Spinneret coat');
   down.blob(v(0,-.035,-.07),v(.079,.089,.139),(p,n,q)=>({c:tint(ink,night,q.y),f:v(0,-.189,-1)}),112,.038,.028,16);
   down.add();
   const end=bead(sp,cuticle,v(s*.014,-.033,-.193),.048,.051,.083,14);end.rotation.y=-.13*s;
   bead(sp,cuticle,v(-s*.069,-.058,-.129),.034,.041,.074,11)
  }
  return abdomen
 }
 const sockets=[[.102,.149,.648,.089,.146,.266],[.239,.129,.595,.057,.51,.313],
                [.168,.232,.512,.046,.41,.64],[.305,.169,.479,.035,.641,.582]];
 function eyes(body,cuticle){
  const lens=enamel(0x0b0815,.139,.45);lens.envMapIntensity=.7;
  const rim=enamel(0x572018,.34,.73);
  const iris=new T.MeshStandardMaterial({roughness:.23,metalness:.39,vertexColors:true,emissive:0xaa2300,emissiveIntensity:.29});
  const dot=new T.MeshBasicMaterial({color:0xfff3ce});
  const eyes=group(body,'Eyes'),irisPos=[],irisCol=[],irisIx=[];
  // Two principal, two anterior and four posterior eyes. The amber tapetum
  // hugs the outside of each black lens so the highlight tracks the camera.
  for(const sign of [-1,1]){
   for(const [x,y,z,r,yaw,pitch] of sockets){
    const mount=group(null,'Ocellus',x*sign,y,z);
    mount.rotation.set(-pitch,sign*yaw,0,'YXZ');
    mount.scale.setScalar(r);const N=r>.068?30:18;
    bead(mount,cuticle,v(0,0,-.37),1.19,1.21,.932,N);
    bead(mount,rim,v(0,0,-.022),1.059,1.059,.69,N);
    bead(mount,lens,v(),1,1,.929,N);
    mount.updateMatrix();const start=irisPos.length/3,R=N*2;
    for(let i=0;i<=5;i++){
     const theta=.862+.098*i;
     for(let j=0;j<R;j++){
      const a=j*tau/R,A=start+R*i+j,B=A+1-(j===R-1?R:0);
      const ring=sin(theta)*1.008;
      const pt=v(ring*cos(a),ring*sin(a),cos(theta)*.94).applyMatrix4(mount.matrix);
      irisPos.push(pt.x,pt.y,pt.z);
      const heat=clamp(.18+sin(PI*i/5)*.42-.283*sin(a)+.163*cos(17*a)+.177*sin(31*a));
      const c=tint(rust,honey,heat);
      c.multiplyScalar(1.41+sin(PI*i/5)*.44);
      irisCol.push(c.r,c.g,c.b);
      if(i)irisIx.push(A-R,A,B,B,B-R,A-R)
     }
    }
    bead(mount,dot,v(-.267,.359,.82),.115,.107,.072,10);
    bead(mount,dot,v(-.054,.486,.816),.052,.053,.041,7);
    for(const m of mount.children.slice()){
     m.applyMatrix4(mount.matrix);eyes.add(m)
    }
   }
  }
  // Bake the eight fixed sockets into one draw per finish.
  Celestial.merge(eyes);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(irisPos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(irisCol,3));g.setIndex(irisIx);g.computeVertexNormals();mesh(eyes,g,iris)
 }
 function jaw(body,s,rng,cuticle,fang){
  const node=group(body,'Chelicera',s*.115,-.025,.595),coat=groom(node,rng,'Cheliceral velvet');
  coat.blob(v(s*.014,-.071,.121),v(.137,.191,.137),(p,n,q,a)=>{
   p.x-=s*.018*q.y;p.z+=.039*q.y;
   const band=fade((q.z-.29+.07*cos(a*9))*2.56)*fade((q.y+.982)*3);
   const c=tint(ink,marine,band);
   const f=v(s*.22,-1,.06);
   return {c:tint(c,ice,.358*band*(.57+.43*cos(a*13))),f,size:.739+.304*abs(q.x),lift:.34}
  },571,.058,.038,28);coat.add();
  bead(node,cuticle,v(s*.024,-.191,.141),.088,.071,.078,19);
  const fangNode=group(node,'Fang',s*.015,-.176,.156);
  horn(fangNode,fang,[v(s*.01,0,0),v(s*.017,-.076,.029),v(-s*.008,-.16,.007),v(-s*.056,-.205,-.057),v(-s*.121,-.218,-.107)],.055,26,18);
  for(let i=0;i<4;i++)horn(node,cuticle,[v(-s*.021,-.12-i*.014,.049+i*.012),v(-s*.082,-.195-i*.017,.04+i*.021),v(-s*.107,-.226-i*.017,.039+i*.022)],.021,8,6);
  Celestial.merge(node);node.fang=fangNode;return node
 }
 function build(){
  const root=group(null,'Arachnid'),body=group(root,'Prosoma',0,.61,0);
  const rng=GX.rng(43179),cuticle=enamel(0x21172a,.31,.56),fang=enamel(0xfff8fb,.352,.26);fang.vertexColors=true;
  shell(body,rng);const abdomen=rear(body,rng,cuticle);eyes(body,cuticle);
  const legs=[],palps=[],jaws=[];
  for(const s of [-1,1]){
   jaws.push(jaw(body,s,rng,cuticle,fang));palps.push(palp(body,s,rng,cuticle));
   for(let i=0;i<4;i++)legs.push(makeLeg(root,i,s,rng,cuticle))
  }
  function animate(clip,t,seconds,dt){
   const a=t*tau,walk=clip==='walk'||clip==='run',strike=clip==='attack'?sin(PI*clamp((t-.086)/.7))**2:0;
   const ready=clip==='guard'||clip==='cast'?sin(t*PI)**2:0;
   const flex=clip==='wave'||clip==='jump'?sin(t*PI)**2:0;
   for(let i=0;i<2;i++){
    const s=i*2-1,b=a+.65*i;
    const fidget=sin(3*b)*(.12+.88*(.5+.5*cos(b))**4);
    const limb=palps[i],chela=jaws[i];
    limb.rotation.x=-.107-.094*sin(2*b)+.048*fidget-(walk?.189*sin(a+s*1.57):0)-.75*strike-.36*ready-.23*flex;
    limb.rotation.y=s*(.072+.114*sin(a+.14*s)+.054*fidget+.472*strike+.291*ready);
    limb.rotation.z=.28*s*fidget;
    chela.rotation.x=-.042+.032*sin(b*2)+.057*fidget-.3*strike-.146*ready;
    chela.rotation.y=s*(.03+.036*sin(b*2.0)+.251*strike+.097*ready);
    chela.rotation.z=s*(.042+.032*sin(a)+.139*strike);
    chela.fang.rotation.x=-.518-.069*sin(2*b)-.667*strike-.473*ready
   }
  }
  return {root,body,legs,abdomen,palps,jaws,sockets,animate}
 }
 return {build}
})();

