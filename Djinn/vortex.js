'use strict';
window.djinnVortex=function(c,k){
 const {ball,paint,lit,gleam,loops,patch,curve,merge,star}=Celestial,{sin,cos,abs,sqrt,PI,exp,max,min,pow}=Math,tau=2*PI,T=THREE;
 const group=new T.Group();c.segs.torso.add(group);
 const {lightGold,gold,copper,ink,pearl,silk}=k;
 // The unarmored form wears a pleated scarf with hanging ends.
 if(!k.armored){
   const cloth=silk.clone(),fold=paint(0x481d4e,.7),thread=paint(0xe59063,.55,.34);
   cloth.side=T.DoubleSide;
   const band=(a,v,r=0)=>{
    const sw=.008*sin(PI*v)+.006*sin(3.9*PI*v+.22*cos(2*a));
    return [(r+.15+sw)*sin(a),.082-.145*v+.021*sin(a-.55)-.007*cos(2*a+v*3),(r+.125+sw+.004*sin(a))*cos(a)]
   };
   patch(group,fold,60,12,(u,v)=>band(u*tau,v,-.003),true,true);
   for(let i=0;i<3;i++){
     const sn=(u,v,r=0)=>band(u*tau,(i+v+.092*sin(u*tau+i))/3,r+.003*sin(PI*v));
     patch(group,cloth,68,9,(u,v)=>sn(u,v),true,true);
     for(const v of [0,.966])curve(group,i===0&&v===0?lightGold:gold,Array.from({length:55},(_,j)=>sn(j/54,v,.001)),i===0&&v===0?.005:.002,65,7)
   }
   for(let j=0;j<2;j++){
    const strip=(u,v,d=0)=>{
      const l=.25+j*.115;
      return [-.133-.14*v+.065*sin(5*v+.4*j)*v+(.057+.022*j)*(u-.5)+j*.048*v,
       .02-v*(l-.064*abs(u-.5))+.02*(u-.5),
       .073+.105*v+.024*sin(tau*v+1.4*j)+.016*sin(u*tau+v*4)+d-.063*j]
    };
    patch(group,j?fold:cloth,13,30,(u,v)=>strip(u,v));fold.side=T.DoubleSide;
    for(const u of [.02,.98])curve(group,gold,Array.from({length:25},(_,i)=>strip(u,i/24,.001)),.0023,28,6);
    for(const v of [.906,.971])curve(group,lightGold,Array.from({length:15},(_,i)=>strip(i/14,v,.001)),.0022,20,6)
   }
   ball(group,cloth,[-.136,.012,.064],[.043,.052,.041]);
   star(group,gold,[-.133,.011,.103],.041,.56,.007,8);
   ball(group,pearl,[-.133,.011,.114],[.013,.013,.008]);
   const cord=Array.from({length:19},(_,i)=>{const t=i/18,a=2.2*t-1.01;return [.16*sin(a),.02-.095*sin(PI*t),.145*cos(a)]});
   curve(group,gold,cord,.003,40,7);
   for(let i=1;i<18;i+=2)ball(group,lightGold,cord[i],[.006,.006,.006],10);
   star(group,gold,[.014,-.088,.146],.024,.42,.006,4);
   merge(group);
 }
 const rand=GX.rng(465),clamp=x=>max(0,min(1,x)),s=x=>clamp(x)**2*(3-2*clamp(x));
 const path=new T.CatmullRomCurve3([
  [0,.035,0],[.004,-.086,-.006],[.036,-.211,-.026],[.104,-.334,-.065],[.126,-.435,-.063],[.024,-.555,-.016],[-.131,-.659,.036],[-.173,-.759,.059],[-.118,-.845,.033],[.014,-.903,-.014],[.101,-.959,-.031]
 ].map(p=>new T.Vector3(...p)));
 const at=(v,a,amount=1)=>{
  const center=path.getPoint(v),r=(.136+.016*sin(v*6)-.11*v*v-.011*v-.022*pow(v,8))*(1-.68*pow(v,9))+.01;
  const D=r*amount*(.772+.228*s((v-.092)/.211))*(1+.08*sin(3*a+23*v)+.034*cos(6*a+49*v));
  return [center.x+sin(a)*D,center.y+.032*cos(a)*sin(PI*v)*sin(v*7.5),center.z+cos(a)*D*.835];
 };
 const clock={value:0};
 const vs=`
 varying vec2 p;
 varying vec3 norm;
 void main(){
   p=uv;norm=normalMatrix*normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
 const fs=`
 varying vec2 p;
 varying vec3 norm;
 uniform float clock;
 uniform float shell;
 float hash(vec2 x){
   vec3 p3=fract(vec3(x.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 float noise(vec2 u){
   vec2 i=floor(u),f=fract(u);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
 }
 float fbm(vec2 p){
    return noise(p)*.56+noise(p*2.12)*.26+.13*noise(p*4.51)+.05*noise(p*9.02);
 }
 void main(){
   float v=p.y, t=clock*.47;
   float a=p.x*6.2831853+8.4*v+2.1*v*v-1.4*t+.37*shell;
   vec2 q=vec2(cos(a)*2.+v*5.+t*.4,sin(a)*2.+v*7.-t*.8);
   float f=fbm(q+sin(q.yx*1.2+vec2(t,0.))*.4);
   float r=fbm(q*2.4+f*2.+vec2(.5*t,0.));
   float g=sin(a*3.+f*5.6+v*4.+r*2.4);
   float h=sin(a*7.+f*10.+r*5.+v*6.);
   float fres=pow(1.-abs(normalize(norm).z),1.3);
   float hot=clamp(.54*f+.23*g+.29*r+.16*h+.35*fres,0.,1.);
   vec3 base=mix(vec3(.16,.18,.54),vec3(.19,.3,.82),smoothstep(.06,.44,v));
   vec3 mid=mix(vec3(.27,.49,1.),vec3(.29,.16,.88),smoothstep(.21,.7,v));
   vec3 color=mix(base,mid,smoothstep(.08,.42,hot));
   color=mix(color,vec3(.125,.673,1.),smoothstep(.4,.79,hot));
   color=mix(color,vec3(.73,.96,1.),smoothstep(.76,1.,hot));
   float alpha=mix(1.,.49,smoothstep(.11,.82,v))+.16*g*smoothstep(.08,.42,v);
   if(shell>.5) {
    alpha=(.014+.41*smoothstep(.53,.94,hot))*smoothstep(.1,.31,v)/shell;
    color=mix(color,vec3(.25,.69,1.),.34);
   }else{
    color=mix(vec3(.21,.285,.592),color,smoothstep(.04,.29,v));
   }
   gl_FragColor=vec4(color,clamp(alpha,0.,1.)*(1.-smoothstep(.87,1.,v)));
 }`;
 for(let i=0;i<3;i++){
  const m=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{clock,shell:{value:i}},transparent:true,depthWrite:false,side:i?T.DoubleSide:T.FrontSide,blending:i?T.AdditiveBlending:T.NormalBlending});
  const obj=patch(group,m,64,94,(u,v)=>at(v,u*tau,1+i*.33*sin(PI*v)**.6),false,true);
  obj.castShadow=obj.receiveShadow=false;obj.renderOrder=2+i;
 }
 // Wind streamers turn around the trunk, taking a wider path on the outside of the bend.
 const vtrail=`
 varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const ftrail=`
 varying vec2 p;uniform float clock;uniform vec3 tint;uniform float trailId;
 void main(){
   float edge=max(0.,1.-abs(p.x*2.-1.));
   float energy=pow(max(0.,sin(3.14159*p.y)),.8)*(.64+.34*sin(8.*p.y-clock*1.52+trailId));
   float grad=pow(edge,1.28)*.48+pow(edge,7.)*.55;
   gl_FragColor=vec4(tint,(grad*energy));
 }`;
 for(let i=0;i<15;i++){
  const a=rand()*tau,start=.05+rand()*.45,end=min(.995,start+.33+.45*rand()),b=rand(),speed=5+rand()*5,bright=rand();
  const layer=new T.ShaderMaterial({vertexShader:vtrail,fragmentShader:ftrail,uniforms:{clock,tint:{value:new T.Color(i===2||i===6?0xffb54e:bright>.62?0x7defff:0x6953ef)},trailId:{value:a}},side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const obj=patch(group,layer,8,68,(u,t)=>{
   const v=start+(end-start)*t,angle=a-speed*t+sin(t*7+a)*.22;
   const r=1.05+sin(PI*t)*(.29+b*.8)+(u-.5)*(.025+bright*.51)*sin(PI*t);
   const p=at(v,angle,r);p[1]+=(u-.5)*(.011+bright*.082)*sin(PI*t);
   return p
  });obj.renderOrder=5;obj.castShadow=obj.receiveShadow=false
 }
 for(const [v,w,col,opacity] of [[.31,.74,0x4f80ff,.185],[.56,.71,0x458fff,.26],[.73,.51,0x8140ff,.35],[.94,.42,0x66ebff,.44]]){
  const sp=gleam(group,col,path.getPoint(v).toArray(),w,w,opacity);sp.renderOrder=6;
 }
 const motes=[],points=new T.InstancedMesh(new T.SphereGeometry(1,6,5),lit(0xffffff),57),dot=new T.Object3D();
 points.instanceMatrix.setUsage(T.DynamicDrawUsage);points.frustumCulled=false;group.add(points);
 for(let i=0;i<57;i++){
  const r=.001+rand()**2*.004,a=rand()*tau,phase=rand(),d=1.7+rand()*1.15;
  points.setColorAt(i,new T.Color(i%3?0x71eaff:0xffce64));
  motes.push({i,phase,a,d,r})
 }
 const mist=gleam(group,0x4377ff,[0,-.973,0],.93,.158,.51);mist.renderOrder=1;
 c.updateVortex=t=>{
  clock.value=t;
  for(const {i,phase,a,d,r} of motes){
   const v=(phase+.134*t)%1;
   dot.position.set(...at(.052+v*.936,a-v*6,d));
   const w=1.3*r*sin(v*PI)**.6*(.82+.34*sin(t*4+a));
   dot.scale.set(w,1.32*w,w);dot.updateMatrix();points.setMatrixAt(i,dot.matrix);
  }
  points.instanceMatrix.needsUpdate=true;
 };
};
