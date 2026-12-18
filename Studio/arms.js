'use strict';
// Arm pieces follow the wearer's upper arm and forearm bones. Only the mantle
// pattern and the finish come from the source set. Measurements are in metres.
window.ArmGear=(()=>{
 const T=THREE,{PI,sin,cos,abs,pow}=Math,tau=2*PI;
 const {paint,patch,curve,ball,loops,merge,star}=Celestial;
 const {path,pin,leaf,cone}=HDKit;
 const group=(parent,name)=>{const g=new T.Group();g.name=name;parent.add(g);return g};
 const mat=(...args)=>{const m=paint(...args);m.side=T.DoubleSide;return m};
 const shade=(c,L)=>new T.Color(c).multiplyScalar(L).getHex();
 const textile=(c,type='linen',r=.94,m=.02)=>Wardrobe.cloth(c,type,r,m);
 function palette(item){
   const {color,trim,accent,owner}=item;
   const k=HDKit.stock[owner]?HDKit.palette(owner,true):null;
   const cold=item.metal==='star',hot=item.metal==='magmite';
   const col=k?.steel||textile(color,'steel',cold?.225:.305,.793);
   const rimColor=col.color.clone().lerp(new T.Color(0xe5f0ff),.498).getHex();
   const sub=k?.deep||textile(shade(color,.441),'steel',.37,.764);
   const edge=k?.trim||mat(trim,.312,.732),rim=mat(rimColor,.263,.811);
   const enamel=k?.accent||mat(accent,.394,.377),gem=k?.gem||mat(accent,.193,.44,accent,cold||hot?.54:.18);
   const iron=mat(0x252e3a,.408,.757),mail=textile(shade(color,.764),'mail',.48,.662);
   for(const m of [col,sub,edge,rim])m.side=T.DoubleSide;
   return {k,col,sub,trim:edge,rim,gem,enamel,iron,mail}
 }
 function badge(p,P,[x,y,z],r){
   ball(p,P.iron,[x,y,z],[r*1.13,r*1.13,.34*r],10);
   loops(p,P.trim,[x,y,z+r*.197],r,.1*r);
   star(p,P.trim,[x,y,z+r*.326],r*.932,.41,.0024,8);
   pin(p,P.gem,[x,y,z+r*.484],r*.244)
 }
 function wraps(p,side,upper,L,radius){
   const flax=textile(0x9c896c),linen=textile(0xb7a68c),cloth=textile(0x736047),thread=mat(0xdec8a1,.896);
   if(upper){
     const sleeve=(a,t,d=0)=>L(a,-.036+t*(side===1?.482:.62)+t*(.033*sin(a*6)+.021*cos(a*12)),
       .011+.007*sin(PI*t)+.004*cos(a*5+t)+.003*sin(9*a-3*t)+d);
     patch(p,flax,48,12,(u,v)=>sleeve(tau*u,v),true);
     ball(p,flax,[0,.009,0],[radius*1.067,radius*.985,radius*1.071],18);
     path(p,cloth,t=>sleeve(tau*t,.946,.001),.0048,64);
     for(let j=0;j<23;j++){
       const a=j*tau/23;
       path(p,thread,t=>sleeve(a+.126*t,.866+.055*t,.0015),.0019,4,4);
       const pt=sleeve(a,1);
       curve(p,j%3?linen:flax,[pt,[pt[0]+.003,pt[1]+.009,pt[2]],[pt[0]+.002,pt[1]+.014+.012*cos(j),pt[2]-.004]],.0019,4,4)
     }
   }else{
     for(let j=0;j<5;j++){
       const turn=(a,t,d=0)=>L(a,.272+.131*j+.158*t+.053*sin(a+j*.706),
         .008+.0015*j+.004*sin(t*PI)+.002*cos(a*8+j)+d);
       patch(p,[flax,cloth,linen][j%3],32,5,(u,v)=>turn(u*tau,v),true);
       path(p,j%2?thread:flax,t=>turn(tau*t,.074,.0008),.0019,32)
     }
     const knot=L(-side*1.32,.592,.019);
     ball(p,cloth,knot,[.014,.019,.016],9);
     for(const s of [-1,1])curve(p,linen,[knot,L(-side*1.32+.25*s,.674,.028),L(-side*1.37+.48*s,.76,.025)],.0055,9,5)
   }
 }
 function glove(p,L,side){
   const leather=textile(0x563225),pressed=mat(0x2f1b15,.779),rim=textile(0x855433),thread=mat(0xcb9c65,.674),buckle=mat(0xb98d45,.376,.712);
   const cuff=(a,t,d=0)=>L(a,.444+.464*t+.048*(1-t)*cos(a*2),.017-.01*t+.0025*sin(13*t+a)+d);
   patch(p,leather,40,14,(u,t)=>cuff(u*tau,t),true);
   patch(p,pressed,40,3,(u,t)=>cuff(u*tau,0,-.021*t),true);
   for(const t of [0,1])path(p,rim,u=>cuff(u*tau,t,.001),.004,42);
   for(let i=0;i<32;i++)path(p,thread,t=>cuff((i+.52*t)*tau/32,.061,.0012),.0015,3,4);
   const seam=(u,t,d=0)=>cuff(side*(u-.48)*.56,t,.003+d);
   patch(p,pressed,8,12,seam);
   for(let i=0;i<4;i++)for(const s of [0,1]){
     const v=.117+i*.187;
     pin(p,buckle,seam(s,v,.002),.0038);
     path(p,thread,t=>seam(s+(1-s*2)*t,v+.166*t,.002+.003*sin(PI*t)),.0019,7,4)
   }
   patch(p,rim,30,4,(u,v)=>cuff(u*tau,.82+.145*v,.004),true);
   for(const a of [.242,.806])pin(p,buckle,cuff(-a*side,.89,.006),.0044)
 }
 // The five additional shoulder silhouettes have no original HDKit pattern.
 // Each crest is anchored on the articulated shell, including on compact rigs.
 function crest(g,item,P,side,radius){
   const p=g.getObjectByName('Shoulder shell');if(!p)return;
   const {owner}=item,{gem,trim,enamel,sub,rim,iron}=P,R=radius*1.53;
   const tip=(a,h,d=0)=>[-side*(R+d)*sin(a)*sin(h),.014-(R+d)*.886*cos(h),(R*.98+d)*cos(a)*sin(h)];
   if(owner==='frog'){
     for(let j=0;j<9;j++){
       const a=j*tau/9;
       const root=tip(a,.011,.003),mid=tip(a,.73,.039),end=tip(a,1.126,.024);
       leaf(p,j%2?enamel:sub,root,end,.039,[0,-1,0],.035);
       curve(p,j%2?rim:trim,[root,mid,end],.0025,12,5)
     }
     ball(p,gem,tip(0,0,.015),[.028,.019,.028],11)
   }else if(owner==='djinn'){
     for(let j=0;j<7;j++){
       const a=j*tau/7;
       path(p,trim,t=>tip(a+.337*sin(PI*t),.156+1.285*t,.004),.0034,15,6);
       leaf(p,j%2?enamel:trim,tip(a,.415,.015),tip(a+.24,1.248,.02),.022,[-side*sin(a),-.41,cos(a)],.015)
     }
     cone(p,trim,tip(0,0),tip(0,0,.025),.029,.02,12);
     ball(p,gem,tip(0,0,.039),[.018,.026,.018],12)
   }else if(owner==='gorgon'){
     for(let j=0;j<4;j++)for(let i=0;i<9;i++){
       const a=-.29+i*.43+(j%2)*.22,h=.12+.31*j;
       leaf(p,(j+i)%3?enamel:trim,tip(a,h,.004),tip(a,h+.505,.025),.028,[-side*sin(a),-.67,cos(a)],.013)
     }
   }else if(owner==='arachnid'){
     for(let j=0;j<5;j++){
       const a=.247+.405*j;
       path(p,trim,t=>tip(a,.01+t*1.522,.002),.0024,14);
       const at=tip(a,.98+.171*abs(j-2),.005);
       ball(p,trim,at,[.018,.018,.018],10);ball(p,iron,tip(a,.98+.171*abs(j-2),.011),[.015,.015,.015],11);
       pin(p,gem,tip(a,.98+.171*abs(j-2),.026),.004)
     }
   }else if(owner==='rat-king'){
     const shape=(a,t,d=0)=>tip(a,.81-t*(.401+.31*pow(abs(sin(a*4)),7)),.006+.032*t+d);
     patch(p,trim,72,8,(u,t)=>shape(tau*u,t),true);
     path(p,rim,t=>shape(tau*t,.03,.003),.0035,53);
     for(let j=0;j<8;j++)pin(p,gem,shape(tau*(j+.5)/8,.462,.004),.0087)
   }
   merge(p)
 }
 function embellish(p,P,s){
   const {k,trim,col,sub,gem}=P,id=k.id;
   if((k.stone||k.giant||id==='orc')&&s===-1){
     // The high-spiked sets have a shorter, low-profile cap on the weapon
     // side. Close the top of the mail sleeve under its two retaining bands.
     const f=(a,v,d=0)=>{
       const h=.005+2.266*v;
       return [(.104+d)*sin(a)*sin(h),.033-.104*cos(h)+.011*cos(2*a)*v,(.101+d)*cos(a)*sin(h)]
     };
     patch(p,sub,32,14,(u,v)=>f(tau*u,v),true);
     patch(p,col,32,4,(u,v)=>f(tau*u,.783+.209*v,.002),true);
     for(const v of [.786,.986])path(p,trim,u=>f(tau*u,v,.004),.0031,34);
     for(let i=0;i<9;i++)pin(p,trim,f(i*tau/9,.679,.004),.0047)
   }else if(id==='reptilian'){
     for(let i=0;i<6;i++){
       const a=i*.39-.927,x=-s*(.047+.009*cos(i)),y=.022-.083*cos(a),z=.087*sin(a);
       const tip=[x*2.1,y-.088,z*1.48];
       leaf(p,i%2?trim:k.accent,[x,y,z],tip,.028,[s,.27,0],.015);
       cone(p,trim,[x*1.2,y,z],tip,.009,.001,5)
     }
   }else if(k.wolf){
     for(let i=0;i<4;i++){
       const z=.087-i*.045,x=-s*(.081+.021*sin(i*.853));
       const tip=[x*1.5,-.017,z-.027];
       curve(p,k.bone,[[x*.81,.041,z],[x*1.254,.038,z-.013],tip],t=>.012*(1-t*t)+.0003,7,6)
     }
   }else if(id==='goblin'){
     const center=[-s*.124,.024,0];
     ball(p,col,center,[.024,.042,.042],13);
     for(let j=0;j<8;j++){
       const a=j*tau/8;
       cone(p,trim,[-s*.131,.024+.032*sin(a),.032*cos(a)],[-s*.131,.024+.052*sin(a),.052*cos(a)],.009,.008,5)
     }
     loops(p,trim,[-s*.14,.024,0],.038,.004,[0,PI/2,0]);
     pin(p,gem,[-s*.147,.024,0],.013)
   }else return;
   merge(p)
 }
 function shell(m,n,side,code,P,item,hd){
   const segment=m.c.segs[n+code];if(!segment)return;
   const id=Wardrobe.base(m.id),upper=n==='uArm',frog=hd&&id==='frog';
   if(upper&&item.kind==='gloves')return;
   const g=group(segment,item.name+' / '+n);
   const shape=hd?({'rat-king':1.34,'wolf-form':1.133,elf:.963,halfling:.97,undead:.883,gorgon:.98,djinn:1.13,reptilian:1.068,troglodyte:1.127})[id]||1:.862;
   const radius=(upper?.079:.064)*shape;
   const len=upper?.28:frog?.235:!hd?.233:.28;
   const limb=(a,t,d=0)=>{
     const r=radius*(.976+.101*sin(t*PI*1.486)-t*(upper?.173:.299))+d;
     return [r*sin(a),t*len,r*cos(a)*1.036-.004*sin(PI*t)]
   };
   if(item.kind==='rags')wraps(g,side,upper,limb,radius);
   else if(item.kind==='gloves')glove(g,limb,side);
   else{
     HDKit.sharedArm({g,s:side,b:id,upper,radius,limb,...P,signet:(p,pt,r)=>badge(p,P,pt,r)});
     if(item.owner&&upper){
       if(!P.k)crest(g,item,P,side,radius);
       else{
         const mantle=g.getObjectByName('Mantle');
         // Adapt broad pauldrons to the recipient's girth. The original
         // skeletal design compensated for an unusually narrow arm.
         if(mantle){
           if(P.k.dead&&id!=='undead')mantle.scale.multiplyScalar(.791);
           embellish(mantle,P,side)
         }
       }
     }
   }
   if(!hd&&!upper&&item.kind!=='rags'){
     // The original game model has the fist baked into the forearm.
     const leather=mat(0x442f25,.774),hard=item.kind!=='gloves';
     ball(g,leather,[0,.249,0],[.054,.063,.047],12);
     const f=(a,t,d=0)=>[sin(a)*(.058+d),.189+t*.056,cos(a)*(.053+d)];
     patch(g,hard?P.col:leather,20,6,(u,v)=>f(u*tau,v),true);
     for(const t of [.076,.96])path(g,hard?P.trim:P.rim,u=>f(u*tau,t,.001),.003,22);
     if(hard)ball(g,P.col,[0,.257,.032],[.046,.042,.019],9)
   }
   merge(g)
 }
 function fit(m){
   const arms=m.gear.arms;if(!arms||m.spider)return;
   const item=Slots.info('arms',arms),P=palette(item),hd=Wardrobe.hd(m.id);
   for(const side of [-1,1])for(const n of ['uArm','fArm'])shell(m,n,side,side===1?'L':'R',P,item,hd)
 }
 return {fit}
})();
