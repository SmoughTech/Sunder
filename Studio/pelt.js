/* Night wolf. Directional coat combs and a deterministic atlas of individual
   tapered fibers. Cards stay in segment space and move with the edited rig. */
window.StudioPelt=(()=>{
 'use strict';
 const T=THREE,V=T.Vector3,C=T.Color;
 const {sin,cos,abs,sqrt,max,min,pow,PI,floor}=Math,tau=2*PI;
 const clamp=(x,a=0,b=1)=>max(a,min(b,x));
 const vec=(x,y,z)=>new V(x,y,z);
 const mix=(a,b,t)=>a+(b-a)*t;
 let fibers,depth;
 function atlas(){
   if(fibers)return fibers;
   const rng=GX.rng(327857),n=256,count=4;
   const image=document.createElement('canvas');image.width=image.height=n*count;
   const g=image.getContext('2d');
   for(let v=0;v<count;v++)for(let u=0;u<count;u++){
    g.save();g.translate(u*n,v*n);
    // Protect the edges of every tuft from adjacent mip levels.
    g.beginPath();g.rect(7,7,n-14,n-14);g.clip();
    const bend=(rng()-.5)*34,fan=v===0?.93:v===1?.57:v===2?1.14:.72,coarse=v===2?.47:1;
    for(let j=0;j<163;j++){
     const whisker=j>142;
     const root=(rng()-.5)*182,r=abs(root)/90;
     const impact=whisker?rng()*29:13+rng()*107+24*r*r;
     const tip=clamp(root*fan+30*(rng()-.5)+bend+(whisker?(rng()-.5)*49:0),-117,117);
     const flex=12*sin(root*.06)+16*(rng()-.5);
     const offset=16*rng()-8;
     const c=clamp(87+rng()*134+38*(j%7===0)+14*sin(root*.21+u),47,255)|0;
     const thick=whisker?1.1+rng():coarse*(1.11+rng()*2.33);
     const line=(t,d)=>{
       const x=128+mix(root,tip,t)+sin(PI*t)*(flex+offset*sin(t*6.28))+d*thick*(1-t*t*.93)*.5;
       return [x,mix(236-12*sin(root*.08+u)-26*r*r-7*offset/8,impact+8,t)]
     };
     g.beginPath();
     g.moveTo(...line(0,-1));
     for(let j=1;j<=9;j++)g.lineTo(...line(j/9,-1));
     for(let j=9;j>=0;j--)g.lineTo(...line(j/9,1));
     g.fillStyle='rgb('+c+','+c+','+c+')';g.fill()
    }
    g.globalCompositeOperation="destination-in";const fade=g.createLinearGradient(0,170,0,250);fade.addColorStop(0,"rgba(255,255,255,1)");fade.addColorStop(.61,"rgba(255,255,255,.82)");fade.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=fade;g.fillRect(0,0,n,n);g.restore()
   }
   fibers=new T.CanvasTexture(image);fibers.anisotropy=4;
   return fibers
 }
 function material(){
  const m=new T.MeshLambertMaterial({map:atlas(),side:T.DoubleSide,vertexColors:true,alphaTest:.18});
  m.alphaToCoverage=true;
  m.customProgramCacheKey=()=>'wolf.groom.v1';
  m.onBeforeCompile=q=>{
   // Light the scalp normals even on the reverse side of a ribbon. A shifted
   // tangent lobe catches key and rim light while the roots remain in shadow.
   const shared='varying vec3 wolfLobe;\n';
   q.vertexShader=shared+'attribute vec4 comb;\n'+q.vertexShader.replace('#include <lights_lambert_vertex>',`
    #include <lights_lambert_vertex>
    vec3 coatN=normalize(transformedNormal);
    vec3 Tcomb=normalize(mat3(modelViewMatrix)*comb.xyz);
    vec3 lightSum=vec3(0.);
    vec3 viewDir=isOrthographic?vec3(0.,0.,1.):normalize(-mvPosition.xyz);
    wolfLobe=vec3(0.);
    #if NUM_DIR_LIGHTS>0
      for(int lobeIndex=0;lobeIndex<NUM_DIR_LIGHTS;lobeIndex++){
       vec3 L=directionalLights[lobeIndex].direction;
       float nl=dot(coatN,L);
       float ndl=clamp((nl+.28)*.74,0.,1.);
       vec3 H=normalize(viewDir+L);
       vec3 axis=normalize(Tcomb-.16*coatN);
       float f=dot(axis,H);
       float sheen=pow(max(0.,1.-f*f),19.);
       float rim=pow(1.-abs(dot(viewDir,coatN)),3.);
       vec3 lightCol=directionalLights[lobeIndex].color;
       lightSum+=lightCol*ndl*PI;
       wolfLobe+=lightCol*(.062*sheen*ndl+.086*rim*max(0.,nl+.15))*(.3+.7*comb.w);
      }
    #endif
    vLightFront=lightSum;
    vIndirectFront+=vec3(.063)*PI;
    #ifdef DOUBLE_SIDED
      vLightBack=vLightFront;
      vIndirectBack=vIndirectFront;
    #endif
   `);
   q.fragmentShader=shared+q.fragmentShader
    .replace('#include <alphatest_fragment>',`
     #include <alphatest_fragment>
     diffuseColor.a=smoothstep(.165,.71,diffuseColor.a);
    `)
    .replace(' * getShadowMask();',' * (.74+.26*getShadowMask());')
    .replace('#include <envmap_fragment>',`
     outgoingLight+=wolfLobe*(.33+diffuseColor.r*.94);
     #include <envmap_fragment>
    `)
  };
  return m
 }
 // Build one indexed draw per moving segment with variable card lengths.
 function batch(parent,M,rand){
   const P=[],N=[],I=[],U=[],RGB=[],D=[];
   const rnd=()=>rand()-.5;
   function card(origin,out,flow,len,width,tint,lift=.35,bend=.09,cells=0){
    if(len<.001)return;
    const normal=out.clone().normalize(),t=flow.clone().normalize();
    t.addScaledVector(normal,-t.dot(normal)*.86);
    if(t.lengthSq()<.01)t.add(vec(.7,0,.7));
    t.normalize();
    const side=t.clone().cross(normal).normalize();
    const scatter=rnd()*.32;
    t.addScaledVector(side,scatter).normalize();
    side.addScaledVector(normal,rnd()*1.44).normalize();
    const roll=rnd()*.24,flare=rnd()*.23,arc=rnd()*.155;
    const u=floor(4*rand()),v=cells;
    const segments=len>.052?2:1,root=P.length/3;
    const scale=1+rnd()*.38;
    const flip=rand()<.5?1:-1;
    for(let j=0;j<=segments;j++){
      const q=j/segments;
      const a=origin.clone().addScaledVector(t,len*q)
       .addScaledVector(normal,len*(q*lift+4*q*(1-q)*(bend+arc*.27)-(.017+.014*(1-q))))
       .addScaledVector(side,len*(q*roll+.085*arc*sin(2*q*PI)));
      const tangent=t.clone().addScaledVector(normal,lift+4*(1-2*q)*bend).normalize();
      for(let i=0;i<=1;i++){
       const x=i-.5;
       const tip=a.clone().addScaledVector(side,x*width*(1+q*flare));
       P.push(tip.x,tip.y,tip.z);
       const n=normal.clone().addScaledVector(side,x*.41).addScaledVector(t,.22*q).normalize();
       N.push(n.x,n.y,n.z);U.push((u+.5+x*flip)/4,(v+q)/4);
       const intensity=scale*(1.04+1.16*q);
       RGB.push(tint.r*intensity,tint.g*intensity,tint.b*intensity);
       D.push(tangent.x,tangent.y,tangent.z,q)
      }
      if(j){const idx=root+(j-1)*2;I.push(idx,idx+1,idx+2,idx+1,idx+3,idx+2)}
    }
   }
   function mount(){
    if(!P.length)return;
    const g=new T.BufferGeometry();
    for(const [n,vals,s] of [['position',P,3],['normal',N,3],['uv',U,2],['color',RGB,3],['comb',D,4]])g.setAttribute(n,new T.Float32BufferAttribute(vals,s));
    g.setIndex(I);
    const o=new T.Mesh(g,M);o.name='Guard hair';o.userData.dynamic=true;o.receiveShadow=o.castShadow=true;
    if(!depth)depth=new T.MeshDepthMaterial({map:M.map,alphaTest:.6,side:T.DoubleSide,depthPacking:T.RGBADepthPacking});
    o.customDepthMaterial=depth;
    parent.add(o)
   }
   return {card,mount}
 }
 const shadow=new C(0x271f26),umber=new C(0x473b39),ash=new C(0x675d58),mist=new C(0x978982),bone=new C(0xcfbda5);
 function tint(a,b,x){return a.clone().lerp(b,clamp(x))}
 // Uniformly seed merged undercoat surfaces, preserving their local normals.
 function seed(group,match,unit,density,rng,visit){
   const p0=new V(),p1=new V(),p2=new V(),n0=new V(),n1=new V(),n2=new V(),e1=new V(),e2=new V();
   for(const mesh of group.children){
    if(!mesh.isMesh||!match(mesh.material))continue;
    const {position,normal}=mesh.geometry.attributes,ix=mesh.geometry.index;
    if(!position||!normal||!ix)continue;
    for(let i=0;i<ix.count;i+=3){
     const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);
     p0.fromBufferAttribute(position,a).multiplyScalar(unit);p1.fromBufferAttribute(position,b).multiplyScalar(unit);p2.fromBufferAttribute(position,c).multiplyScalar(unit);
     const area=e1.subVectors(p1,p0).cross(e2.subVectors(p2,p0)).length()*.5;
     const n=floor(density*area+rng());if(!n)continue;
     n0.fromBufferAttribute(normal,a);n1.fromBufferAttribute(normal,b);n2.fromBufferAttribute(normal,c);
     for(let j=0;j<n;j++){
      const s=sqrt(rng()),u=s*rng(),v=s-u,w=1-s;
      const point=p0.clone().multiplyScalar(w).addScaledVector(p1,u).addScaledVector(p2,v);
      const out=n0.clone().multiplyScalar(w).addScaledVector(n1,u).addScaledVector(n2,v).normalize();
      if(out.lengthSq()>.9)visit(point,out,mesh.material)
     }
    }
   }
 }
 function face(c,k,M,rng){
   const {card,mount}=batch(c.segs.head,M,rng),h=k.wolfHead,r=()=>rng()-.5;
   if(!h)return;
   const covered=!!c.studioGear?.helmet;
   seed(h.root,m=>m===h.outer||m===h.shadow||m===h.cream||m===h.pale,.001,14800,rng,(p,n,m)=>{
    const x=abs(p.x)*1000,y=p.y*1000,z=p.z*1000,s=p.x>=0?1:-1;
    if(y>230&&x>80&&z<35){
      if(z>-20||n.z>.1)return;
      card(p,n,vec(.26*s,1,-.28),.024+.012*rng(),.02,tint(umber,ash,.38+.61*r()),.22,.055);return
    }
    // Keep exposed ear edges and facial fur. The crest sits inside the liner.
    if(covered&&(y>206||x>92&&z<64&&y>114))return;
    if(m===h.cream||m===h.pale){
     if(y>82&&n.y<-.34||y<76&&n.y>.35||z>189&&x>62||z>109&&x>76)return;
     card(p,n,vec(.51*s,-.48,-1),.022+rng()*.017,.018,tint(mist,bone,.78+r()*.36),.158,.046);return
    }
    const eye=pow((x-67)/42,2)+pow((y-172-(x-67)*.25)/23,2);
    if(eye<1.13&&z>70)return;
    if(z>110&&y<102)return;
    if(z>135&&x<65){
     if(z>211||y<98)return;
     card(p,n,vec(.69*s,.48,-1),.021+.016*rng(),.022,tint(umber,ash,.21+r()*.52),.18,.039);return
    }
    const forward=clamp((z+50)/155),crown=clamp((y-177)/64),cheek=clamp((x-53)/55)*forward*(1-crown);
    let dir=vec(s*(.28+1.13*forward),mix(-.92,.77,crown*forward),-.49-.86*crown);
    if(y<100)dir.y-=.79;
    const length=(z<61?.059:mix(.026,.042,crown))*(.71+.67*rng());
    const color=tint(tint(shadow,ash,.28+.28*crown+.23*r()),mist,.82*cheek);
    card(p,n,dir,length,length*(.58+.19*rng()),color,.194+r()*.16,.093)
   });
   for(const s of [-1,1]){
    // Fine vellus hair radiates from the nasal bridge and under the eyes.
    for(let i=0;i<220;i++){
     const t=rng(),v=rng(),u=t*t;
     const x=s*(.001+v*(.028+.016*u)),y=.208-.082*t-.012*v,z=.152+.082*u*u-.022*v*v+.005*r();
     const p=vec(x,y,z);
     const n=vec(.41*s*v,.45+.55*t,.78-.48*t);
     if(t>.91&&v<.66)continue;
     card(p,n,vec(s*(.54+.72*v),.67-t,-.19),.014+.012*rng(),.019,tint(umber,ash,.23+.61*t+.25*r()),.15,.04)
    }
    for(let i=0;i<128;i++){
     const t=rng(),q=rng(),x=s*(.056+.051*t-.009*q),y=.094+.034*q,z=.207-.115*t;
     card(vec(x,y,z),vec(.84*s,.37*q,.28),vec(.48*s,-.13,-1),.026+.011*rng(),.014,tint(mist,bone,.72+.29*r()),.15,.062)
    }
    // Pale cheek fans split into a swept back temple and a hanging jaw ruff.
    for(let i=0;i<297;i++){
      const a=rng(),f=rng();
      if(covered&&f<.49&&a>.3)continue;
      const x=(.068+.053*a-.012*f-.019*f*f)*s,y=.213-.131*f+.008*r(),z=.107-.067*a+.016*r()-.01*f;
      const p=vec(x,y,z),n=vec(s*(.45+.51*a),.22-.7*f,1-.67*a).normalize();
      const dir=vec(s*(1.14-.36*f),.80-2.34*f,-.45-1.07*a);
      const mask=clamp((f-.34)*7)*clamp((.94-f)*5);
      const color=tint(tint(shadow,ash,.43+.3*r()),tint(mist,bone,.19+.24*r()),mask*(1-.37*a));
      card(p,n,dir,(.068+.026*a+.01*sin(f*PI))*(.75+.48*rng()),.034+.02*rng(),color,.31+.15*r(),.079,i%3===0?1:0)
    }
    for(let i=0;i<121;i++){
      const q=rng(),p=vec(s*(.023+.078*q),.037+.041*q+.018*r(),.067+.033*r()),n=vec(s*(.1+q),-.19,.94);
      card(p,n,vec(.54*s,-1.26+.54*q,-.87),.074+.046*rng(),.043,tint(shadow,mist,.13+.51*(1-q)+.12*r()),.25,.096)
    }
    for(let i=0;i<103;i++){
      const a=rng(),b=rng();
      // Compact brows with the inner ends pulled high enough to expose both pupils.
      const p=vec((.021+a*.071)*s,.192+.031*a+.014*b,.156-.046*a*a-.009*b);
      const n=vec(s*(.21+.45*a),.24,1);
      card(p,n,vec(s,.63+.4*b,-.37),.031+.034*rng(),.018,tint(shadow,ash,.1+.46*b),.148,.062,1)
    }
    for(let i=0;i<67;i++){
      const u=rng(),p=vec((.042+.051*u)*s,.143+.013*u+.004*r(),.142-.032*u+.003*r());
      card(p,vec(.34*s,-.1,1),vec(s,-.25+.3*u,-.57),.031+.022*rng(),.018,tint(mist,bone,.3+.53*rng()),.15,.045,1)
    }
    // Ear edges and soft inner guard hair.
    for(let i=0;i<147;i++){
     const t=rng(),u=i%2===0?.94:.08;
     const w=.055*pow(1-t,.77)*(1+.23*sin(t*PI)),x=.082+.057*t+.007*sin(t*PI),z=-.016-.032*t+.008*sin(t*PI);
     const p=vec(s*(x+w*(2*u-1)),.216+.164*t+.016*u*(1-t),z+.04*(1-t)*pow(abs(u*2-1),1.7)+.01);
     card(p,vec((u-.5)*s,.02,1),vec(s*(.52-u)*.77,1,-.34),.013+.032*(1-t),.015,tint(ash,mist,.3+.56*r()),.21,.044)
    }
    for(let i=0;i<56;i++){
      const t=rng(),p=vec(s*(.131+.009*r()+.004*t),.233+.085*t,.012-.057*t);
      card(p,vec(.1*s,0,1),vec(-s*(1-.77*t),.4,-.02),.033-.018*t,.021,tint(umber,ash,.49+.56*r()),.18,.056,2)
    }
   }
   for(let j=0;j<90;j++){
    const a=rng(),b=rng()-.5;
    const p=vec(.061*b,.164+.055*a,.167-.013*a-.012*abs(b));
    card(p,vec(1.37*b,.47,1),vec(1.8*b,1,-.46),.031+.016*rng(),.012,tint(umber,ash,.32+.25*r()),.13,.045)
   }
   // Crest flows away from the brow, including a few longer silver strands.
   if(!covered)for(let i=0;i<205;i++){
     const x=.125*r(),h=abs(x)/.065,t=rng();
     const p=vec(x,.209+.083*t-.019*h+.009*r(),.139-.085*t-.018*h);
     card(p,vec(x*5,.23+.53*t,.94),vec(4*x,1.22-.87*t,-.74),.056+.036*rng(),.027,tint(umber,ash,.32+.45*(1-h)+.32*r()),.245,.079,1)
   }
   mount()
 }
 function body(c,k,M,rng){
   const {card,mount}=batch(c.segs.torso,M,rng),r=()=>rng()-.5;
   const worn=c.studioGear?.torso;
   const outfit=!c.studioGear?k.outfit:!worn?'plain':worn==='rags'?'rags':'steel';
   const clad=outfit==='rags'||outfit==='steel',vest=outfit==='signature';
   if(!clad)seed(c.segs.torso,m=>m===k.skin,1,3800,rng,(p,n)=>{
    const {x,y,z}=p;if(y<.114)return;
    n.lerp(vec(x*.7,0,z).normalize(),.35).normalize();
    const chest=clamp(n.z),top=clamp((y-.218)*3.65),mask=clamp(1-abs(x)/(.094+.096*top))*chest;
    const band=vest&&(abs(y-.318-.136*x*5.67)<.066||abs(y-.303+.136*x*5.67)<.056);
    const color=tint(tint(shadow,ash,.31+.21*top+.22*r()),bone,mask*.89);
    const dir=vec(x*(y>.329?-1.94:1.62),-1,.04-.21*chest);
    const len=(.067+.052*top)*(.7+rng()*.62)*clamp((y-.092)/.063);
    card(p,n,dir,band?.031:len,.047,color,band?.11:.246+r()*.19,band?.04:.094)
   });
   if(!clad)for(let j=0;j<115;j++){
    const a=r()*1.31,y=.386+rng()*.085,p=vec(...k.body(a,y,.015)),n=vec(sin(a),.04,cos(a));
    card(p,n,vec(-sin(a)*.43,-1,.09),.064+.032*rng(),.039,tint(ash,bone,.51+.33*r()),.15,.065)
   }
   if(outfit!=='steel')for(let j=0;j<(clad?179:394);j++){
    const w=rng()*2-1,x=w*(clad?.067:.184),side=abs(w);
    const y=.494+.077*r()-.018*side-.027*side*side;
    const p=vec(x,y,clad?.121-.028*w*w:.134-.066*w*w);
    const n=vec(w*.71,.13,1),dir=vec(-w*.34,-1,.31);
    const shade=clad?1-side*.5:1-clamp((side-.12)*1.61);
    const color=tint(umber,bone,shade*(.69+.3*r()));
    const length=clad?.105+.035*r():.135+.056*r()-(vest?.058:0)*side;
    card(p,n,dir,length,.033,color,clad?.264:vest?.145:.269,clad?.111:.102)
   }
   if(outfit!=='steel')for(let j=0;j<227;j++){
    const w=r(),side=abs(w);
    const x=w*(clad?.157:.265);
    const h=.524+.039*r()-.026*side;
    const p=vec(x,h,(clad?.115:.128)-side*side*(clad?.084:.164));
    const n=vec(w*1.42,.41,1);
    const dir=vec(w*.64+.12*sin(13*w),-1,.52);
    const len=(clad?.122:.128)+.044*r()-(vest?.046:0)*side;
    const col=tint(umber,bone,.81-.96*side+.184*r());
    card(p,n,dir,len,.029,col,clad?.326:vest?.311:.514,clad?.063:.086,1)
   }
   // Pale throat bib and ruff where the lower jaw meets the shoulders.
   if(outfit!=='steel')for(let i=0;i<(clad?153:324);i++){
     const a=rng()*tau,h=.505+rng()*.079;
     const n=vec(sin(a),.11,cos(a)),p=vec(...k.body(a,h,.003));
     const dir=vec(.28*n.x,-1,.27*n.z),cream=clamp(n.z*1.16);
     const bright=tint(tint(shadow,ash,.45+.24*r()),bone,.59*cream);
     const len=clad?.045+.025*rng():.078+.068*rng();
     card(p,n,dir,len,.044,bright,.45,.11,1)
   }
   mount()
 }
 function limbs(c,k,M){
   for(const s of ['R','L'])for(const part of ['uArm','fArm','thigh','shin','foot']){
    const p=c.segs[part+s],upper=part==='uArm',fore=part==='fArm',leg=part==='thigh',foot=part==='foot',side=s==='R'?-1:1;
    if(!p)continue;
    // A glove leaves the bicep exposed. A pauldron, sleeve or boot should
    // change only the fur it covers, regardless of the selected torso.
    const slot=upper||fore?'arms':foot?'feet':'legs';
    const item=c.studioGear?.[slot];
    const rng=GX.rng(431572+({uArm:1,fArm:2,thigh:3,shin:4,foot:5})[part]*41+side);
    const r=()=>rng()-.5;
    const loose=item==='rags'||item==='kilt';
    const steel=c.studioGear?!!item&&!loose&&item!=='gloves':k.outfit==='steel';
    const rags=c.studioGear?loose:k.outfit==='rags',vest=!c.studioGear&&k.outfit==='signature';
    const {card,mount}=batch(p,M,rng);
    const density=foot?11500:upper?3400:fore?7900:3030;
    seed(p,m=>m===k.skin,1,density,rng,(v,n)=>{
      const {y}=v;
      if(foot&&n.z<-.16||fore&&y>.318)return;
      if(foot&&item&&y<.151)return;
      if(c.studioGear?.feet&&part==='shin'&&y>.312)return;
      if(c.studioGear&&slot==='legs'&&steel)return;
      if(c.studioGear&&slot==='legs'&&loose&&(leg?y<.31:y>.137))return;
      if(c.studioGear&&fore&&item&&y>(item==='gloves'?.108:rags?.063:0))return;
      if(steel&&!foot&&!fore){
       if(upper&&y<.203||leg&&y<.393||part==='shin'&&y>.037&&y<.373)return;
       card(v,n,vec(side*.08,1,.04),.026+.016*rng(),.018,tint(shadow,ash,.33+.27*r()),.225,.072);
       return
      }
      if(rags&&upper&&y<(side===1?.119:.155))return;
      if(!c.studioGear&&(fore&&y<.253&&y>(rags?.073:.018)||steel&&fore&&y<.253||part==='shin'&&y>(rags?.111:.051)&&y<.368))return;
      if(leg&&(y<.018||rags&&y<.289))return;
      if(upper&&vest&&y<.089)return;
      const paw=foot||fore&&y>.249;
      const mask=upper?clamp((.18-y)*5):leg?clamp((.32-y)*4):0,light=clamp(.46+.24*n.z+.32*r());
      const color=tint(shadow,ash,paw?.27+.29*r():.14+.42*light+.26*mask);
      const dir=vec(side*(upper?.29:.041),1,upper?-.29:foot?.23:-.06);
      const trim=leg&&vest&&y>.155&&y<.253||upper&&y>.175&&y<.231;
      const len=paw?.026+.016*rng():trim?.022:part==='shin'?.043:(.046+.037*mask)*(.68+.61*rng());
      const wid=paw?.024:leg?.042:.034;
      card(v,n,dir,len,wid,color,trim?.08:paw?.38:.32+.23*r(),trim?.046:.088)
    });
    if(upper&&!rags&&!steel){
     const center=vest?p.getObjectByName('Mantle'):p;
     if(center){
      const r0=vest?.123:.082,y0=vest?.021:.015;
      for(let j=0;j<226;j++){
       const a=rng()*tau,angle=rng()*1.4,d=vec(sin(a)*sin(angle),-cos(angle),cos(a)*sin(angle));
       const origin=d.clone().multiplyScalar(r0+.007);origin.y+=y0;
       const dir=vec(side*(1.1+d.x*side*.41),.31,-.53);
       card(origin,d,dir,.073+r()*.041,.038,tint(umber,ash,.31+.33*r()),.37,.107)
      }
     }
    }
    if(upper&&!rags&&!steel){
     const radius=vest?.122:.088;
     for(let j=0;j<65;j++){
       const a=rng()*tau;
       const origin=vec(-side*(.033+.011*r()),.028-radius,.071*sin(a));
       card(origin,vec(0,-1,.33*sin(a)),vec(side,.012,.23*sin(a)),.108+.042*r(),.034,tint(umber,ash,.26+.27*r()),.269,.119)
     }
    }
    if(upper&&vest){
     const shoulder=p.getObjectByName('Mantle');
     if(shoulder)seed(shoulder,m=>m===k.deepSkin,1,5330,rng,(v,n)=>{
       const out=vec(v.x,v.y-.012,v.z).normalize();if(out.y<-.31){v.addScaledVector(out,.006);card(v,out,vec(-side*.72,.18,-.69),.064+.027*r(),.041,tint(umber,ash,.43+.23*r()),.342,.113)}
       card(v,out,vec(side*.29,1,-.36),.074+r()*.044,.041,tint(umber,ash,.24+.26*r()),.361,.124)
     })
    }
    mount()
   }
 }
 function tail(c,k,M,rng){
   const h=c.segs.torso.getObjectByName('Tail');if(!h)return;
   const {card,mount}=batch(h,M,rng),random=()=>rng()-.5;
   const path=new T.CatmullRomCurve3([[0,0,0],[.06,-.124,-.229],[.25,-.303,-.435],[.411,-.355,-.418],[.566,-.236,-.375]].map(p=>vec(...p)));
   for(let i=0;i<764;i++){
     const t=(i+rng())/764,angle=i*2.39996+random()*.37;
     const tangent=path.getTangentAt(t),up=vec(0,1,0);
     const across=tangent.clone().cross(up).normalize(),normal=across.clone().cross(tangent).normalize().multiplyScalar(cos(angle)).addScaledVector(across,sin(angle));
     const rad=.004+(.056+.061*sin(t*PI))*(1-t*t*t);
     const start=path.getPointAt(t).addScaledVector(normal,rad-.003);
     const tintEnd=clamp((t-.678+.05*random())*6);
     const color=tint(tint(shadow,ash,.41-.24*normal.y+.27*random()),mist,.91*tintEnd);
     const length=(.093+.064*sin(t*PI))*(.72+.56*rng());
     card(start,normal,tangent,length,.051+.021*random(),color,.326+.22*random(),.113,i%3)
   }
   mount()
 }
 function dress(c,k){
   const M=material();
   // Separate random streams keep the face and tail identical between clothing presets.
   face(c,k,M,GX.rng(427167));body(c,k,M,GX.rng(924274));limbs(c,k,M);tail(c,k,M,GX.rng(80353));
   // Reduce indirect glare on the close-cropped portions of the coat.
   const h=k.wolfHead;
   for(const m of [k.skin,k.deepSkin,h.outer,h.shadow,h.cream,h.pale]){
    m.envMapIntensity=.18;m.roughness=.98;m.metalness=0;
    m.color.multiplyScalar(m===h.pale||m===h.cream?.54:.32)
   }
 }
 return {dress}
})();
