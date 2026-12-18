/* Rat King | Crown seat +0.390, local origin at the base of the neck.
   Head is pitched by the studio rig. Blink, nose and vibrissae use absolute time. */
window.ratFuzz=function(hair,mask=false){
 hair.customProgramCacheKey=()=>mask?'RK.marten.1':'RK.coat.1';
 hair.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 ratPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nratPos=position;');
  shader.fragmentShader=`
   varying vec3 ratPos;
   float hashRK(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
   }
   float fibreRK(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec3 d=vec3(0.,1.,0.);
    return mix(mix(mix(hashRK(i),hashRK(i+d.yxx),f.x),mix(hashRK(i+d.xyx),hashRK(i+d.yyx),f.x),f.y),
    mix(mix(hashRK(i+d.xxy),hashRK(i+d.yxy),f.x),mix(hashRK(i+d.xyy),hashRK(i+d.yyy),f.x),f.y),f.z);
   }
  `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 rp=ratPos;
   float rz=.72-rp.z;
   vec3 rake=${mask?'vec3(rp.x/rz,(rp.y-.12)/rz,rp.z*.48)':'vec3(rp.x*1.74,rp.z*1.66,rp.y*.49)'};
   float breakUp=fibreRK(rp*21.0);
   float stripe=fibreRK(rake*vec3(83.,128.,24.)+breakUp*.74);
   float grain=fibreRK(rake*vec3(168.,204.,34.)+breakUp*1.8);
   float hairTip=.52*stripe+.24*grain+.24*breakUp-.5;
   float sideRK=abs(rp.x);
   vec3 coat=diffuseColor.rgb;
   ${mask?`float maskRK=length(vec3((sideRK-.162)*7.75,(rp.y-.224)*12.5,(rp.z-.28)*7.));
   float muzzleRK=.068+.26*max(0.,rp.z-.2)+sideRK*.21-rp.y;
   coat=mix(coat,vec3(.038,.026,.033),.85*(1.-smoothstep(.6,1.45,maskRK+hairTip*.35)));
   float paleRK=smoothstep(-.023,.036,muzzleRK+hairTip*.117)*smoothstep(-.08,.19,rp.z);
   coat=mix(coat,vec3(.53,.407,.301),paleRK*.92);
   float blazeRK=(1.-smoothstep(.01,.067,sideRK+.05*hairTip))*smoothstep(.18,.36,rp.z);
   coat=mix(coat,vec3(.43,.318,.25),blazeRK*.68);`:''}
   float fleckRK=smoothstep(.15,.36,hairTip);
   coat*=.94+hairTip*1.3;
   coat+=fleckRK*vec3(.16,.13,.1);
   diffuseColor.rgb=coat;
   vec3 vxRK=dFdx(-vViewPosition),vyRK=dFdy(-vViewPosition),txRK=cross(vyRK,normal),tyRK=cross(normal,vxRK);
   float detRK=dot(vxRK,txRK);
   normal=normalize(normal-sign(detRK)*.00072*(dFdx(hairTip)*txRK+dFdy(hairTip)*tyRK)/max(abs(detRK),.00000005));
   totalEmissiveRadiance+=vec3(.039,.028,.025)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
  `);
 };
 return hair;
};
window.makeRatHead=function(head,k){
 'use strict';
 const T=THREE, {PI,abs,pow,cos,sin,exp,max,min}=Math, tau=PI*2;
 const {patch,ball,loops,curve,paint,merge}=Celestial;
 const face=new T.Group();head.add(face);
 const child=(p,x=0,y=0,z=0)=>{const q=new T.Group();q.position.set(x,y,z);p.add(q);return q};
 const stain=paint(0x342027,.72), gum=paint(0x1c1017,.78), tooth=paint(0xffde9b,.48);
 const skin=paint(0xbf7467,.65), rim=paint(0x93615a,.78);
 const nose=paint(0x583139,.335),nostril=paint(0x170e16,.57);
 const cream=paint(0xe4c9a6,.77),bristle=paint(0xc8ab92,.83),silver=paint(0x94837d,.91);
 const rand=GX.rng(4348);
 // Streaks grow away from the nose. Short light fibres sit over a darker
 // undercoat, with diffuse pale whisker pads and a soot mask around the eyes.
 const hair=paint(0x655450,.85,0);
 window.ratFuzz(hair,true);
 // Cross-sections are [depth, half-width, lower edge, upper edge].
 const sections=[[-.214,.001,.201,.203],[-.193,.126,.08,.335],[-.143,.206,.006,.41],[-.063,.27,-.021,.457],[.03,.298,-.027,.476],[.107,.304,-.026,.466],[.16,.296,-.025,.447],[.212,.275,-.023,.416],[.26,.232,-.018,.37],[.29,.199,-.013,.321],[.33,.158,-.006,.268],[.378,.127,.006,.223],[.43,.108,.024,.198],[.477,.087,.043,.178],[.518,.061,.075,.153],[.532,.006,.109,.125]];
 function profile(u){
  const s=u*(sections.length-1),i=min(sections.length-2,Math.floor(s)),x=s-i, a=sections[max(i-1,0)],b=sections[i],c=sections[i+1],d=sections[min(i+2,sections.length-1)];
  return b.map((q,j)=>q+.5*x*((c[j]-a[j])+x*(2*a[j]-5*q+4*c[j]-d[j]+x*(3*(q-c[j])+d[j]-a[j]))));
 }
 patch(face,hair,56,42,(u,v)=>{
  const a=u*tau,[z,w,l,h]=profile(v),y=(l+h)*.5+sin(a)*(h-l)*.5;
  const cheek=.029*exp(-(((y-.128)/.085)**2+((z-.151)/.11)**2));
  return [cos(a)*(w+cheek),y,z];
 },true);
 const iris=new T.ShaderMaterial({
  side:T.DoubleSide,
  vertexShader:`varying vec2 rq;
   void main(){rq=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 rq;
   void main(){
    float x=rq.x*2.-1.;
    float y=(rq.y*2.-1.)*pow(max(0.,1.-x*x),.68);
    vec2 st=vec2(x*1.56+.16,y+.06);
    float r=length(st),a=atan(st.y,st.x);
    float ray=.49+.17*sin(a*45.+r*3.)+.23*sin(a*81.+r*3.55)+.10*sin(121.*a+1.);
    vec3 gold=mix(vec3(.99,.37,.035),vec3(1.,.92,.36),.29+ray*.53-.21*y);
    vec3 irisCol=mix(gold,vec3(.83,.24,.025),smoothstep(.66,.95,r));
    irisCol=mix(irisCol,vec3(.23,.045,.012),smoothstep(.93,1.55,r));
    irisCol=mix(vec3(.055,.024,.027),irisCol,smoothstep(.46,.52,r));
    irisCol+=vec3(.22,.15,.09)*smoothstep(.16,.72,y);
    irisCol=mix(irisCol,vec3(1.,1.,.88),1.-smoothstep(.142,.18,length(st-vec2(.29,.32))));
    irisCol+=vec3(.70,.42,.14)*(1.-smoothstep(.047,.085,length(st-vec2(-.36,-.24))));
    gl_FragColor=vec4(irisCol,1.);
   }`
 });
 const blink=[],flick=[];
 const tuft=(m,p,q,r,width,flat=.42)=>curve(face,m,[p,q,r],t=>width*pow(1-t,.69)*(.82+sin(t*PI)*.83)+.0002,5,5,flat);
 const squeeze=(a,t)=>a*pow(max(0,sin(t*PI)),.57)+.0001;
 for(const s of [-1,1]){
  const eye=child(face,s*.161,.227,.298);
  eye.rotation.order='YXZ';eye.rotation.y=s*.665;eye.rotation.z=s*.237;eye.rotation.x=-.10;
  blink.push(eye);
  function almond(t,v,wide=1,delta=0){
   const x=t*2-1,r=pow(max(0,1-x*x),.68);
   return [s*x*.079*wide,v*r*.045*wide,.016+.018*(1-x*x)*(1-v*v)-.016*x*x+delta]
  }
  patch(eye,gum,24,7,(u,v)=>almond(u,2*v-1,1.17,-.003),false,s<0);
  patch(eye,iris,24,8,(u,v)=>almond(u,2*v-1),false,s<0);
  for(const sign of [1,-1]){
   const ridge=Array.from({length:14},(_,i)=>almond(i/13,sign,1.015,.002));
   curve(eye,nostril,ridge,t=>squeeze(sign===1?.011:.006,t),15,6);
  }
  curve(face,stain,[[s*.062,.225,.328],[s*.109,.264,.326],[s*.166,.291,.301],[s*.217,.312,.262],[s*.248,.324,.198]],t=>squeeze(.022,t),14,8);
  tuft(hair,[s*.069,.253,.324],[s*.137,.295,.312],[s*.282,.355,.158],.032,.55);
  tuft(silver,[s*.072,.266,.322],[s*.143,.309,.306],[s*.249,.338,.193],.012);
  tuft(hair,[s*.084,.272,.31],[s*.13,.326,.298],[s*.191,.363,.24],.023);
  tuft(hair,[s*.089,.187,.303],[s*.177,.171,.286],[s*.302,.201,.167],.027);
  // Swept tufts under the cheekbones and around the corners of the jaw.
  for(let j=0;j<10;j++){
   const t=j/9,cy=.225-.199*t,z=.174-.075*t,x=.252+.029*sin(PI*t);
   tuft(hair,[s*(x-.019),cy,z+.028],[s*(x+.043),cy-.023,z+.009],[s*(.352-.064*t+.021*rand()),cy-.048-.04*rand(),z-.114*rand()],.024+.017*rand(),.58);
  }
  for(let j=0;j<6;j++){
   const t=j/5;
   tuft(j%3?hair:bristle,[s*(.107+.031*t),.137-.077*t,.307],[s*(.183+.014*t),.109-.082*t,.279],[s*(.293-.048*t),.139-.139*t,.189-.025*rand()],.027);
  }
 }
 // Upper lip is split below the nose. The paired incisors sit in front of
 // the lower lip, the two pads carry follicles and the longest vibrissae.
 ball(face,hair,[0,.042,.325],[.119,.068,.147],18);
 ball(face,gum,[0,.044,.396],[.123,.036,.109],19);
 for(const s of [-1,1]){
  const pad=[s*.065,.088,.435];
  ball(face,hair,pad,[.07,.061,.086],18,[0,-s*.28,0]);
  const bevel=[[0,.75,.8],[.09,.95,1],[.85,1,1],[1,.8,.88]];
  patch(face,tooth,12,3,(u,v)=>{
   const [t,w,d]=bevel[Math.round(v*3)],a=u*tau;
   const f=n=>Math.sign(n)*pow(abs(n),.51);
   return [s*(.024-.002*t)+.021*w*f(cos(a)),.063-.08*t+.004*s*f(cos(a)),.478+.018*d*f(sin(a))+.011*t];
  },true);
  patch(face,tooth,12,1,(u,v)=>{
   const a=u*tau,f=n=>Math.sign(n)*pow(abs(n),.51);
   return [s*.022+.021*.8*f(cos(a))*(1-v),-.017+.004*s*f(cos(a))*(1-v),.489+.018*.88*f(sin(a))*(1-v)]
  },true);
  curve(face,stain,[[0,.09,.512],[s*.021,.057,.505],[s*.095,.049,.469],[s*.124,.056,.408],[s*.137,.087,.343]],t=>squeeze(.006,t),11,5);
  const fan=child(face,s*.11,.084,.462);flick.push(fan);
  for(let j=0;j<8;j++){
   const t=j/7,b=.108-.056*t,h=.127-.23*t,r=.315+rand()*.149;
   const z=.47-.044*(j%3)/2;
   const q=.101+.010*(j%3);
   ball(face,stain,[s*q,b,z],[.005,.004,.004],7);
   curve(fan,j===2||j===5?cream:bristle,[
    [s*(q-.121),b-.084,z-.464],
    [s*(.057+.022*rand()),h*.35,.012-.037*(j%3)],
    [s*(r*.63),h*.86+.024,-.024-.059*(j%3)],
    [s*r,h-.064*rand(),-.099-.116*(j%3)]
   ],t=>.00245*pow(1-t,.61)+.00023,11,4);
  }
  for(let j=0;j<3;j++){
   const y=.296+.021*j;
   curve(face,j===0?bristle:silver,[[s*.149,y,.266],[s*.214,y+.063,.219],[s*(.289+.038*j),y+.095,.134]],t=>.0023*(1-t)+.0001,8,4);
  }
 }
 const sniff=child(face,0,.123,.522);
 patch(sniff,nose,21,13,(u,v)=>{
  const a=tau*u,l=PI*(v-.5),x=sin(a)*cos(l),y=sin(l);
  return [.065*x*(.91+y*.31),.04*y-.006*cos(PI*x),.045*cos(a)*cos(l)]
 },true);
 for(const s of [-1,1]){
  ball(sniff,nostril,[s*.028,.003,.038],[.018,.009,.004],11,[0,s*.42,s*.42]);
  curve(sniff,skin,[[s*.007,-.01,.042],[s*.02,.012,.041],[s*.048,.015,.023]],t=>squeeze(.0034,t),9,5);
 }
 // Ear cups have a notched left pinna, a rolled edge and a velvet interior.
 const bowl=paint(0xcf8174,.72);
 bowl.customProgramCacheKey=()=>'RK.ear';
 bowl.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 earUv;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nearUv=uv;');
  shader.fragmentShader='varying vec2 earUv;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float radius=1.-earUv.y;
   float rib=.5+.5*cos(earUv.x*6.2831853*27.+sin(radius*5.)+sin(earUv.x*6.2831853*17.)*1.7);
   diffuseColor.rgb*=mix(vec3(.22,.16,.19),vec3(1.19,1.,.91),smoothstep(.12,.88,radius))*(.93+.09*rib);
   `);
 };
 for(const s of [-1,1]){
  function pinna(a,t){
   const notch=s>0?max(0,1-abs(a-.393)/.153):0;
   const x=cos(a)*.134*(1+.16*sin(a))*(1-.338*notch)*t,y=.179*sin(a)*(1-.31*notch)*t;
   const X=.323+.91*x+.386*y,Y=.365-.386*x+.91*y;
   const Z=-.053+.074*t*t+.032*y-.18*x+.018*sin(2*a)*t;
   return [s*X,Y,Z];
  }
  patch(face,bowl,48,10,(u,v)=>pinna(u*tau,1-v),true,s<0);
  patch(face,hair,48,8,(u,v)=>{
   const a=u*tau,[x,y,z]=pinna(a,1-v);return [x,y,z-.02-.014*v];
  },true,s>0);
  const edge=Array.from({length:49},(_,i)=>pinna(i/48*tau,1));
  curve(face,hair,edge.map(([x,y,z])=>[x,y,z-.011]),.021,57,7);
  curve(face,rim,edge.map(([x,y,z])=>[x,y,z+.004]),.011,57,6);
  const arc=(a0,a1,d,spread=.02)=>Array.from({length:9},(_,i)=>{
   const f=i/8,[x,y,z]=pinna(a0+f*(a1-a0),d+spread*sin(f*PI));return [x,y,z+.004];
  });
  curve(face,skin,arc(3.44,1.22,.62,.14),t=>squeeze(.016,t),14,6);
  curve(face,rim,arc(4.88,6.06,.61,.13),t=>squeeze(.019,t),12,6);
  curve(face,skin,arc(3.57,3.12,.51,.087),t=>squeeze(.025,t),9,6);
  for(let j=0;j<5;j++){
   const a=1.91+.221*j;
   tuft(j%2?hair:silver,pinna(a,.94),pinna(a+.16,1.03),pinna(a+.27,1.14),.012);
  }
  if(s<0){
   const [x,y,z]=pinna(5.45,1);
   loops(face,k.gold,[x,y-.044,z+.009],.055,.009,[.06,-.41,.12],.72);
   ball(face,k.shine,[x,y,z+.023],[.014,.015,.013],10);
   ball(face,k.garnet,[x,y-.101,z+.001],[.015,.026,.014],10);
   const [a,b,d]=pinna(5.92,.98);
   loops(face,k.shine,[a,b,d-.003],.03,.006,[.08,-1.06,.72],1);
   ball(face,k.gold,[a+.01,b+.008,d+.02],[.012,.012,.013],9);
  }else{
   for(const a of [5.61,5.84,6.06]){
    const [x,y,z]=pinna(a,1);
    ball(face,k.shine,[x,y,z+.009],[.012,.013,.012],10);
   }
  }
 }
 merge(face);merge(sniff);
 for(const group of [...blink,...flick])merge(group);
 return seconds=>{
  const t=Number.isFinite(seconds)?seconds:0;
  const close=exp(-(((t%4-2.61)/.064)**2));
  blink.forEach((obj,j)=>obj.scale.y=1-close*.987+.026*sin(t*3.14+j*.11));
  const breath=.006*sin(t*PI*2)+.0025*sin(t*PI*5);
  sniff.position.y=.123+breath;sniff.scale.x=1+.052*cos(t*PI*5);
  flick.forEach((obj,j)=>{obj.rotation.z=(j?1:-1)*(breath*8+.043*sin(t*tau+j*.4));obj.rotation.y=.051*cos(t*PI*3+j*.5)});
 }
};
