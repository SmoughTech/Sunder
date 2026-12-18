// The Minotaur keeps the game's combat skeleton and its full reach.
// Coordinates below are in each native joint's local space.
const DreadBull=(()=>{
 const T=THREE,V=T.Vector3,{sin,cos,PI,abs,max,min}=Math;
 const two=[-1,1],cache=new Map();
 const hide=0x663823,chest=0x955835,fur=0x48281e,brow=0x271a19,
  horn=0xead09d,rootHorn=0x8e6949,brass=0xb67a36,gilt=0xe7b667,
  iron=0x343441,edge=0x999da2,black=0x201d25,leather=0x52291e,
  red=0x92272a,coal=0x511621,eye=0xff6a13;
 // Sweep tapered oval sections along the bone or ornament. A whole
 // joint's hide, armor, hair and trim use a single indexed surface.
 function sculpt(draw){
  const pos=[],colors=[],ix=[],C=new T.Color(),dir=new V(),x=new V(),y=new V();
  function loft(c,p,n=9,ref=[1,0,0]){
   const first=pos.length/3;
   for(let i=0;i<p.length;i++){
    const a=p[max(0,i-1)],b=p[min(p.length-1,i+1)],q=p[i];
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    y.crossVectors(dir,x.fromArray(ref)).normalize();
    x.crossVectors(y,dir);
    C.setHex(q[5]??c);
    for(let j=0;j<n;j++){
     const t=j*2*PI/n,u=cos(t)*q[3],v=sin(t)*(q[4]??q[3]),k=.92+.08*cos(3*t);
     pos.push(q[0]+u*x.x+v*y.x,q[1]+u*x.y+v*y.y,q[2]+u*x.z+v*y.z);
     colors.push(C.r*k,C.g*k,C.b*k);
     if(i){const r=pos.length/3-1,s=j+1===n?r+1-n:r+1;ix.push(r-n,s-n,s,r-n,s,r)}
    }
   }
   const last=pos.length/3-n;
   for(let j=2;j<n;j++)ix.push(first,first+j,first+j-1,last,last+j-1,last+j)
  }
  function oval(c,a,b,d,w,h,l,n=9){
   const p=[];
   for(let i=0;i<=6;i++){
    const t=(i-3)*PI/6,k=max(.05,cos(t));
    p.push([a,b,d+sin(t)*l,w*k,h*k])
   }
   loft(c,p,n)
  }
  function band(c,h,d,w,l,z=0){
   loft(c,[[0,h-d,z,w*.97,l*.97],[0,h,z,w,l],[0,h+d,z,w*.98,l*.98]],12)
  }
  function line(c,a,b,r=.009){
   loft(c,[[...a,r],[...b,r]],6,[0,0,1])
  }
  function hoop(c,a,b,d,R,r){
   const p=[];for(let i=0;i<=20;i++){const t=i*PI/10;p.push([a+R*cos(t),b+R*sin(t),d,r])}
   loft(c,p,7,[0,0,1])
  }
  draw(loft,oval,band,line,hoop);
  const g=new T.BufferGeometry();
  for(const [key,data] of [['position',pos],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();return g
 }
 function make(b){
  const parts=[],used=[];
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.17,side:T.DoubleSide});
  const fire=new T.MeshStandardMaterial({vertexColors:true,roughness:.35,emissive:0xff460b,emissiveIntensity:1.1,side:T.DoubleSide});
  function add(parent,key,draw,hot=false){
   let data=cache.get(key);
   if(!data){data={geo:sculpt(draw),n:0,key};cache.set(key,data)}
   data.n++;used.push(data);
   const group=new T.Group(),m=new T.Mesh(data.geo,hot?fire:skin);
   m.receiveShadow=!hot;m.castShadow=!hot;
   group.name='Minotaur '+key;group.userData.dread=true;
   group.add(m);parts.push(group);parent.add(group);return group
  }
  const ribs=add(b.torso,'mantle',(loft,oval,band,line)=>{
   loft(hide,[[0,-.07,0,.168,.141],[0,.16,0,.185,.14],[0,.37,0,.3,.186,chest],
    [0,.51,-.018,.318,.177],[0,.603,-.034,.235,.168,fur],[0,.71,-.064,.13,.12,brow]],16);
   for(const s of two){
    oval(chest,s*.137,.433,.106,.165,.132,.109,12);
    for(let i=0;i<3;i++)oval(hide,s*.074,.309-.077*i,.111,.087,.069,.062);
    for(let i=0;i<7;i++){
     const a=i*.036;
     loft(i%2?fur:brow,[[s*a,.625-a*.19,-.062,.079],[s*(a+.036),.67-a*.24,-.139,.072],
      [s*(a+.055),.64-a*.33,-.234,.053],[s*(a+.063),.49-a*.55,-.26,.003]],7)
    }
    const pts=[[s*.25,.56,.13],[s*.18,.429,.205],[s*.095,.329,.178],[0,.275,.189]];
    loft(leather,pts.map(a=>[...a,.049,.02]),8,[0,0,1]);
    for(let j=0;j<3;j++)line(brass,pts[j],pts[j+1],.014)
   }
   oval(brass,0,.287,.197,.075,.075,.025,12);
   oval(coal,0,.287,.22,.055,.055,.014,12);
   for(const s of two)line(gilt,[s*.033,.306,.234],[0,.255,.237],.008)
  });
  add(b.hips,'girdle',(loft,oval,band,line)=>{
   oval(fur,0,.014,0,.22,.155,.159,12);
   band(leather,.087,.068,.222,.17);band(brass,.137,.012,.216,.173);
   band(brass,.034,.013,.223,.171);oval(gilt,0,.083,.173,.062,.065,.022,8);
   oval(iron,0,.083,.191,.042,.043,.01,8);
   for(const s of two)for(let i=0;i<3;i++){
    const a=s*(.6+i*.79),u=sin(a),v=cos(a);
    loft(i===1?iron:coal,[[u*.18,.045,v*.144,.092,.046],
      [u*.224,-.101,v*.181,.096,.042],[u*.238,-.183,v*.192,.074,.017,brass]],8,[v,0,-u])
   }
  });
  const cloth=add(b.hips,'banner',(loft,oval,band,line)=>{
   loft(red,[[0,0,0,.102,.024],[0,-.157,.042,.108,.021],[0,-.33,.066,.074,.013,coal],[0,-.4,.08,.003,.004,gilt]]);
   for(const s of two){
    line(brass,[s*.082,-.02,.021],[s*.074,-.293,.08]);
    line(gilt,[s*.054,-.106,.05],[0,-.173,.068]);line(gilt,[s*.055,-.181,.067],[0,-.234,.074])
   }
  });cloth.position.set(0,.038,.164);
  const head=add(b.neck,'aurochs',(loft,oval,band,line,hoop)=>{
   oval(fur,0,-.104,-.109,.149,.156,.131,12);
   loft(fur,[[0,-.02,-.151,.128,.148],[0,.039,-.048,.188,.21],
    [0,.045,.076,.178,.19,hide],[0,.008,.162,.13,.135],[0,-.067,.249,.106,.093,chest]],14);
   oval(brow,0,-.086,.245,.131,.073,.08,12);
   for(const s of two){
    oval(black,s*.064,-.076,.308,.03,.019,.015);
    oval(fur,s*.124,-.035,.102,.071,.104,.092);
    loft(hide,[[s*.117,.046,0,.046],[s*.214,.036,-.03,.06,.031],[s*.302,.072,-.064,.004]],8,[0,1,0]);
    loft(brow,[[s*.029,.065,.185,.03],[s*.115,.106,.136,.049],[s*.183,.129,.073,.01]],8,[0,1,0]);
    loft(horn,[[s*.127,.118,0,.092,.092,rootHorn],[s*.23,.128,.004,.081,.081,rootHorn],
      [s*.331,.151,.027,.065],[s*.418,.219,.067,.051],[s*.46,.296,.087,.032],
      [s*.459,.37,.114,.018],[s*.427,.459,.151,.001]],12,[0,0,1]);
    for(let j=0;j<3;j++){
     const d=.19+j*.031,r=.09-.004*j;
     loft(j===1?black:brass,[[s*d,.121+j*.005,.005,.97*r],[s*(d+.017),.124+j*.005,.006,r]],10,[0,1,0])
    }
    for(let i=0;i<5;i++)loft(i%2?brow:fur,[[s*(.024+.025*i),.181,.003,.046],
     [s*(.04+.022*i),.232-.009*i,.1,.048],[s*(.023+.024*i),.123-.003*i,.211-.014*i,.006]],6)
   }
   hoop(gilt,0,-.157,.309,.048,.009)
  });
  head.position.set(0,.103,.052);
  const eyes=add(head,'furnace',(loft,oval)=>{
   for(const s of two)oval(eye,s*.112,.042,.184,.032,.014,.023)
  });
  const jaw=add(head,'jaw',(loft,oval)=>{
   oval(fur,0,-.022,.086,.114,.064,.129,11);
   for(const s of two){
    loft(horn,[[s*.09,0,.131,.014],[s*.107,.041,.144,.003]]);
    for(let i=0;i<4;i++)loft(i%2?brow:fur,[[s*(.018+i*.02),-.032,.07,.032],
     [s*(.023+i*.015),-.089,.072,.025],[s*(.012+i*.019),-.174+i*.017,.06,.001]],6)
   }
  });jaw.position.set(0,-.126,.085);
  for(let i=0;i<2;i++){
   const s=two[i],{h,k}=b.legs[i],{sh,el,hand}=b.arms[i];
   add(h,'haunch',(loft,oval,band)=>{
    loft(hide,[[0,.062,0,.093],[0,-.069,0,.143,.148],[0,-.19,0,.141,.157],
     [0,-.32,.016,.117,.115,fur],[0,-.46,0,.088,.094]],11);
    band(leather,-.291,.048,.13,.14);
    band(brass,-.321,.01,.126,.135)
   });
   add(k,'cloven hoof',(loft,oval,band,line)=>{
    loft(fur,[[0,.044,0,.083],[0,-.037,0,.103],[0,-.153,-.054,.091],
     [0,-.26,-.046,.062],[0,-.362,.004,.079]],11);
    oval(iron,0,0,.051,.109,.118,.076,10);
    band(brass,-.297,.019,.093,.113,-.022);
    for(const side of two){
     line(brass,[side*.081,.033,.11],[0,-.083,.117]);
     loft(black,[[side*.055,-.444,.063,.055,.14],[side*.056,-.418,.064,.057,.137],
      [side*.048,-.356,.033,.05,.103,brow],[side*.034,-.325,.01,.039,.064]],10)
    }
   });
   add(sh,'pauldron'+s,(loft,oval,band,line)=>{
    oval(hide,s*.033,0,0,.157,.153,.17,11);
    oval(chest,s*.035,-.198,.025,.121,.157,.126,11);
    oval(hide,0,-.333,0,.103,.112,.096);
    band(leather,-.27,.042,.136,.132,.013);band(gilt,-.272,.009,.141,.137,.013);
    loft(iron,[[s*.052,-.064,0,.176,.184,brass],[s*.043,-.042,0,.194,.2,gilt],
     [s*.041,-.021,0,.195,.196],[s*.034,.074,0,.186,.189],[s*.036,.142,0,.139,.146],
     [s*.032,.19,0,.057,.068,brass]],12);
    for(let j=-1;j<=1;j++){
     oval(brass,s*(.052+j*.084),.008,.188-abs(j)*.017,.017,.019,.018,6);
     loft(rootHorn,[[s*.098,.114,.099*j,.041],[s*.149,.173,.123*j,.033,.033,horn],
      [s*.207,(s<0?.203:.26)-.027*abs(j),.155*j,.001]],8)
    }
   });
   add(el,'vambrace',(loft,oval,band)=>{
    loft(hide,[[0,.048,0,.075],[0,-.034,0,.105],[0,-.16,0,.1],[0,-.326,0,.068]]);
    loft(iron,[[0,-.285,0,.087],[0,-.19,0,.102],[0,-.083,0,.119]],10);
    for(let j=0;j<3;j++)band(j===1?leather:brass,-.081-.098*j,.023,.125-.016*j,.126-.016*j);
    oval(black,0,0,-.073,.073,.08,.062)
   });
   add(hand,'grip'+s,(loft,oval)=>{
    oval(leather,s*.024,0,-.019,.081,.094,.069);
    for(let j=0;j<4;j++){
     const y=.056-.036*j;
     loft(j%2?chest:hide,[[s*.069,y,-.043,.022],[s*.084,y,.026,.023],
      [s*.041,y,.063,.022],[s*-.012,y,.066,.02],[s*-.041,y,.036,.015]],7,[0,1,0])
    }
    oval(chest,-s*.044,.052,.003,.032,.029,.063)
   })
  }
  // The hand's Y axis and the original 1.5-unit haft follow the attack.
  const axe=add(b.arms[1].hand,'labrys',(loft,oval,band,line)=>{
   loft(leather,[[0,-.85,0,.033],[0,-.8,0,.046],[0,.19,0,.033],[0,.61,0,.043]],12);
   for(let j=0;j<10;j++)band(j===0||j===9?gilt:brass,-.799+j*.108,.011,.044,.044);
   band(iron,.433,.186,.079,.08);band(gilt,.579,.025,.083,.083);band(brass,.293,.033,.082,.084);
   loft(brass,[[0,.599,0,.064],[0,.651,0,.053],[0,.758,0,.001]],8);
   for(const side of two){
    // The curved sharpened edges flare at both ends of a narrow throat.
    const radii=[[.027,.44,.098,.058],[.143,.438,.106,.044],[.232,.429,.17,.041],
      [.32,.403,.27,.032],[.362,.396,.292,.024],[.422,.396,.301,.002]];
    loft(iron,radii.map(([z,y,h,w],i)=>[0,y,z*side,w,h,i===5?0xe9dabc:i===4?edge:i===3?black:iron]),12);
    for(const a of two){
     const x=.046*a;
     loft(gilt,[[a*.058,.441,.042*side,.017],[x,.441,.17*side,.013],
      [a*.036,.561,.28*side,.006]],6,[1,0,0]);
     loft(brass,[[x,.44,.135*side,.014],[a*.035,.269,.299*side,.005]],6);
     if(side>0)oval(gilt,a*.075,.441,0,.012,.064,.064,10)
    }
   }
  });
  add(axe,'living bronze',(loft,oval)=>{
   for(const s of two){
    oval(eye,s*.087,.441,0,.011,.043,.042,8);
    for(const a of two)loft(eye,[[s*.045,.443,a*.207,.009],[s*.039,.375,a*.27,.012],
     [s*.033,.479,a*.307,.003]],6)
   }
  },true);
  let disposed=false;
  function update(time,dt,damageFraction){
   const hurt=min(1,max(0,damageFraction||0)),live=1-min(1,b.fall||0);
   const strike=live*sin(PI*min(1,max(0,b.bite||0)/.6));
   const roar=max(strike,min(1,b.castA||0)*live),breath=live*sin(time*(2.59+hurt));
   // Lean clear of the right horn as the labrys passes overhead. Both
   // the grip point and the underlying attack timing stay where they are.
   const attack=b.bite??-1;
   const raise=min(1,max(0,(attack-.03)/.087),max(0,(.37-attack)/.055));
   const clear=max(raise*raise*(3-2*raise),min(1,2*(b.castA||0)));
   head.position.x=-.094*clear;
   head.rotation.set(.043*breath+.12*strike-.15*roar,.062*sin(time*1.65)*live-.37*clear,.022*breath+.34*clear);
   axe.rotation.z=-.094*clear;
   ribs.scale.set(1+.014*breath,1+.009*breath,1+.024*breath);
   jaw.rotation.x=.052+.026*breath+.46*roar;
   eyes.scale.y=max(.05,min(1,abs(time%5.1-.16)*15));
   eyes.position.y=.042*(1-eyes.scale.y);
   cloth.rotation.x=-.19-.093*live*sin((b.phase||0)*2)-.18*strike;
   fire.emissiveIntensity=.69+.12*breath+1.24*roar+.82*hurt
  }
  function dispose(){
   if(disposed)return;disposed=true;
   for(const p of parts)p.parent?.remove(p);
   for(const d of used)if(--d.n===0){d.geo.dispose();cache.delete(d.key)}
   skin.dispose();fire.dispose()
  }
  return {update,dispose}
 }
 return {make}
})();
