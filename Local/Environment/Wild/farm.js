// Farm animals use articulated pieces made from tapered elliptical sections.
// Work in metres in the parent's unscaled space, with the muzzle along +Z.
const WildFarm=(()=>{
 const T=THREE,V=T.Vector3,{PI,sin,cos,sqrt,abs,max,min,atan2}=Math,TAU=2*PI;
 const sides=[-1,1], axisY=new V(0,1,0),cache=new Map();
 const rabbits=[
  [0x95745a,0x624536,0xd3b693,0xf4e4cb],
  [0x715445,0x402e2a,0x9c8065,0xe7d5be],
  [0xae9e8b,0x675b55,0xd7c9ac,0xf6ead1],
  [0xe4dfd4,0x5b4941,0xc3b7a7,0xfff5e9]
 ];
 const hens=[
  [0xf2dbbc,0x8f6554,0xecc279,0x42302d,0xfff3dc],
  [0xa8582c,0x6b341e,0xe49238,0x342127,0xf2ba75],
  [0x79543d,0x472f26,0xbf7339,0x342329,0xe6ad6c],
  [0x433e3c,0x221e26,0xc99563,0x183739,0xc5b198]
 ];
 const cocks=[
  [0x8e3522,0x61211c,0xe3952e,0x123534,0xffc15a],
  [0xe9d4b5,0xa35b30,0xe3a247,0x203536,0xffedc6],
  [0x453233,0x281e27,0xc36f2d,0x0c393d,0xffb946]
 ];
 const down=[
  [0xf4ce66,0xcf8e39,0xffe58a,0xdd9f43,0xffefab],
  [0xa4825a,0x6a4724,0xcf9a54,0x87562a,0xf6de94],
  [0xf5da70,0xcc9653,0xf5e188,0xe6ae5e,0xffefab]
 ];
 const eye=0x150f12,white=0xfff4e5,comb=0xc62c24,foot=0xea9b34;
 function sculpt(near){
   const pos=[],rgb=[],ix=[],col=new T.Color();
   function vertex(x,y,z,c,k){
     col.setHex(c);rgb.push(k*col.r,k*col.g,k*col.b);pos.push(x,y,z);return pos.length/3-1
   }
   function sweep(c,pts,n=8,ref=[1,0,0]){
     n=near?n:max(4,n>>1);
     const axis=new V(),right=new V(),up=new V(),first=pos.length/3;
     for(let i=0;i<pts.length;i++){
       const P=pts[i],a=pts[max(0,i-1)],b=pts[min(i+1,pts.length-1)];
       axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
       up.crossVectors(axis,right.fromArray(ref));
       if(up.lengthSq()<.00001)up.crossVectors(axis,axisY);
       up.normalize();right.crossVectors(up,axis);
       for(let j=0;j<n;j++){
         const angle=TAU*j/n,rx=cos(angle)*P[3],ry=sin(angle)*(P[4]??P[3]);
         const k=(P[6]??1)*(.94+.105*sin(angle));
         const p=vertex(P[0]+right.x*rx+up.x*ry,P[1]+right.y*rx+up.y*ry,P[2]+right.z*rx+up.z*ry,P[5]??c,k);
         if(!i)continue;
         const q=j+1===n?p+1-n:p+1;
         ix.push(p-n,q-n,q,p-n,q,p)
       }
     }
     const last=pos.length/3-n;
     for(let j=2;j<n;j++)ix.push(first,first+j,first+j-1,last,last+j-1,last+j)
   }
   function oval(c,x,y,z,rx,ry,rz,n=8){
     const steps=near?max(4,Math.floor(n*.65)):4,ps=[];
     for(let j=0;j<=steps;j++){
       const a=PI*(j/steps-.5),k=max(.062,cos(a));
       ps.push([x,y,z+rz*sin(a),k*rx,k*ry])
     }
     sweep(c,ps,n)
   }
   function tuft(c,x,y,z,dx,dy,dz,w,turn=0){
     const u=cos(turn)*w,v=sin(turn)*w;
     const i=vertex(x-u,y,z-v,c,.69);
     vertex(x+u,y,z+v,c,.82);vertex(x+dx,y+dy,z+dz,c,1.14);
     ix.push(i,i+1,i+2)
   }
   function finish(){
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
     geo.setIndex(ix);geo.computeVertexNormals();geo.computeBoundingSphere();
     return geo
   }
   return {sweep,oval,tuft,finish}
 }
 function animal(type,near,seed, young,rooster){
   const geometries={},rand=GX.rng(9011+seed);
   const part=(key,draw)=>{
     const p=sculpt(near);draw(p);geometries[key]=p.finish();
   };
   if(type==='rabbit'){
     const [fur,dark,honey,ivory]=rabbits[seed];
     part('torso',({sweep,oval,tuft})=>{
       sweep(fur,[[0,-.01,-.157,.01,.02],[0,.008,-.132,.064,.08],
         [0,.017,-.085,.099,.103],[0,.005,-.024,.094,.097],[0,-.009,.052,.081,.077],
         [0,.006,.105,.069,.068],[0,.008,.139,.056,.05,honey],[0,.009,.154,.018,.021,honey]],14);
       oval(ivory,0,-.056,.054,.064,.036,.087,10);
       for(const s of sides){
         oval(fur,s*.053,-.02,-.075,.058,.103,.089,12);
         oval(honey,s*.063,-.074,-.069,.042,.049,.066,9);
         oval(fur,s*.061,-.042,.086,.043,.071,.05,10);
       }
       if(near)for(let j=0;j<285;j++){
         const a=rand()*TAU,t=rand()*2-1,h=sqrt(1-t*t);
         const x=.098*cos(a)*h,y=.097*sin(a)*h+.009,z=t*.142-.017;
         tuft(rand()<.44?honey:fur,x*.94,y*.95,z,x*.118,y*.087-.003,-.013,.0034,a)
       }
     });
     part('neck',({sweep})=>sweep(fur,[[0,0,0,.06,.057],[0,0,.38,.066,.059],[0,0,.71,.058,.049,honey],[0,0,1,.043,.044,honey]],12));
     part('tail',({oval})=>{oval(ivory,0,0,-.018,.036,.037,.044,10);oval(honey,0,.011,-.008,.031,.029,.032)});
     part('face',({oval,sweep,tuft})=>{
       sweep(fur,[[0,0,-.057,.009,.01],[0,.009,-.036,.047,.047],
         [0,.006,0,.06,.061],[0,-.002,.037,.057,.055],
         [0,-.009,.061,.041,.034,honey],[0,-.018,.084,.023,.019,ivory]],14);
       oval(ivory,0,-.036,.041,.046,.025,.036,10);
       for(const s of sides){
         oval(honey,s*.031,-.018,.033,.031,.033,.036,10);
         oval(ivory,s*.053,.012,.031,.0085,.017,.019,8);
         sweep(dark,[[s*.05,.029,.008,.003],[s*.054,.03,.027,.004],[s*.041,.023,.051,.001]],6);
         if(near)for(let j=0;j<14;j++)tuft(j%3?honey:ivory,s*.057,rand()*.03-.029,.047-.05*rand(),.006*s,-.007,-.01,.003,.97)
       }
     });
     part('eyes',({oval})=>{
       for(const s of sides){
         oval(0x462719,s*.056,0,.032,.008,.0128,.014,10);
         oval(eye,s*.058,.001,.033,.008,.011,.0115,10);
         if(near)oval(white,s*.0645,.005,.039,.0022,.002,.0025,6)
       }
     });
     part('muzzle',({sweep,oval})=>{
       for(const s of sides){
         oval(ivory,s*.015,-.027,.071,.022,.018,.019,10);
         if(near)for(let i=0;i<4;i++){
           const y=-.03+i*.0042;
           sweep(0xe2d3c1,[[s*.026,y,.083,.00054],[s*.062,y+.002*i,.086-i*.004,.00041],[s*(.102-.004*i),y+.012*(i-1),.081-.01*i,.00009]],4,[0,1,0])
         }
       }
       sweep(0x8e4a43,[[0,-.025,.089,.002,.003],[0,-.015,.091,.011,.006,0xc77d73],[0,-.012,.089,.008,.004,0xdb9288]],8);
       oval(dark,0,-.026,.089,.00094,.004,.001,5)
     });
     for(const s of sides)part('ear'+s,({sweep})=>{
       sweep(fur,[[0,0,0,.012,.012],[0,.042,0,.021,.014],
         [.003*s,.092,-.005,.023,.012,honey],[.003*s,.132,-.014,.016,.009,dark],[0,.145,-.018,.006,.004,dark]],10);
       sweep(0xc98074,[[0,.01,.012,.002,.002],[0,.05,.013,.014,.004],
         [.003*s,.092,.006,.016,.004,0xd6988b],[.003*s,.127,-.006,.005,.002,0x995d56]],8)
     });
   }else{
     const [fur,shade,gold,tail,rim]=young?down[seed]:rooster?cocks[seed]:hens[seed];
     part('torso',({oval,sweep,tuft})=>{
       sweep(fur,[[0,.015,-.167,.02,.021],[0,.009,-.129,.079,.079],
         [0,0,-.061,.113,.111],[0,-.006,.012,.116,.124],
         [0,-.004,.079,.102,.115],[0,.004,.128,.073,.091],[0,.009,.156,.032,.036,rim]],14);
       for(const s of sides)oval(fur,s*.054,-.083,-.007,.039,.05,.05);
       if(near)for(let i=0;i<180;i++){
         const a=rand()*TAU,k=rand()*2-1,h=sqrt(1-k*k);
         const x=.112*sin(a)*h,y=.116*cos(a)*h-.003;
         tuft(i%4?fur:rim,x,y,k*.15,.12*x,.1*y-.007,-.02,.009,a);
       }
     });
     part('neck',({sweep})=>{
       sweep(gold,[[0,0,0,.092,.095,fur],[0,0,.38,.078,.077],[0,0,.74,.053,.052],[0,0,1,.046,.048]],12);
     });
     part('face',({oval,sweep})=>{
       oval(young?rim:gold,0,0,0,.053,.058,.061,12);
       for(const s of sides){
         if(!young){
           oval(comb,s*.036,-.008,.023,.016,.029,.028);
           oval(0xf4d7b5,s*.05,-.014,.006,.006,.01,.009,6);
           oval(comb,s*.009,-.044,.039,.011,rooster?.032:.018,.013,8);
         }
       }
       sweep(foot,[[0,.001,.045,.021,.014],[0,-.001,.064,.017,.011],[0,-.008,.095,.002,.003,0xd88328]],8);
       sweep(0x9a5420,[[0,-.014,.044,.016,.01],[0,-.012,.081,.006,.003]],7);
       if(!young){
         const k=rooster?1.36:.79;
         oval(comb,0,.049*k,-.004,.011,.022,.055);
         for(let i=0;i<5;i++){
           const z=-.043+.019*i,h=.051*k+(.02+.015*sin(i*.79))*k;
           sweep(comb,[[0,.043*k,z,.01,.013],[0,h-.01,z-.006,.009,.01],[0,h,z-.01,.003,.004,0xe74b36]],7)
         }
       }
     });
     part('eyes',({oval})=>{
       for(const s of sides){
         oval(young?eye:0xffb132,s*.05,0,.025,.007,.009,.009,8);
         oval(eye,s*.054,0,.026,.0045,.006,.006,7);
         if(near)oval(white,s*.058,.0025,.028,.0017,.0016,.0017,5);
       }
     });
     for(const s of sides){
       part('wing'+s,({oval,sweep})=>{
         oval(fur,s*.026,-.034,-.046,.039,.083,.123,10);
         // Long flight feathers covered at their base by scalloped coverts.
         for(let k=0;k<(near?3:1);k++){
           const amount=near?7-k:4;
           for(let i=0;i<amount;i++){
             const f=i/(amount-1),reach=(.192-.082*f)*(1-k*.22);
             const y0=.014-.083*f+.012*k,y1=.006-.122*f+.016*k;
             const x=.069+.009*k-.011*f,z=.012+.019*k;
             const C=k===0?(rooster?tail:shade):k===1?fur:gold;
             sweep(C,[[s*(x-.023),y0,z,.013,.007],[s*x,y0,-reach*.34+z,.021,.008],
               [s*(x-.008),y1,-reach*.88+z,.012,.006,i%3===0?rim:C],
               [s*(x-.015),y1-.005,-reach+z,.003,.003,k===2?rim:C]],5,[0,1,0])
           }
         }
       });
       // Thigh and shank are sized to the hock endpoints every frame.
       part('thigh'+s,({sweep})=>sweep(fur,[[0,0,0,.032,.036],[0,.38,0,.035,.036],[0,.82,0,.018,.02],[0,1,0,.009,.009,foot]],7));
       part('shin'+s,({sweep})=>{
         sweep(foot,[[0,0,0,.01],[0,.42,0,.0085],[0,.93,0,.007],[0,1,0,.01]],7);
         if(near)for(let i=1;i<8;i++)sweep(0xc47b26,[[0,i*.11,0,.009],[0,i*.11+.021,0,.0095]],5)
       });
       part('toes'+s,({sweep})=>{
         for(const a of [-.74,0,.74,PI]){
           const dz=cos(a)*(a===PI?.035:.055),dx=sin(a)*.055;
           sweep(foot,[[0,.018,0,.007],[dx*.49,.009,dz*.5,.005],
             [dx*.82,.005,dz*.89,.004],[dx,.001,dz,.001,.001,0x673a21]],5)
         }
       });
     }
     part('tail',({sweep})=>{
       for(let i=-3;i<=3;i++){
         const x=.024*i,z=-.07+.006*abs(i),h=(rooster?.144:.102)-.009*abs(i);
         sweep(i%2===0?tail:shade,[[0,0,0,.011,.02],[x*.36,h*.46,z*.48,.024,.015],
           [x*.8,h*.86,z,.022,.012,tail],[x,h,z-.018,.007,.006]],6)
       }
       if(rooster)for(const s of sides)for(let j=0;j<(near?5:2);j++){
         const h=.178-j*.016,z=-.205+.014*j;
         sweep(j%2===0?0x144645:0x12272e,[[0,0,0,.012,.009],
           [s*.021,h*.79,z*.27,.018,.01],[s*.036,h,z*.56,.018,.007,0x245350],
           [s*(.041+j*.01),h*.77,z*.88,.012,.009],
           [s*(.04+j*.012),h*.39,z,.006,.005],[s*.048,h*.12,z-.008,.001,.001]],6)
       }
     })
   }
   const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.87});
   material.userData.grain=2.6;
   return {n:0,geometries,material}
 }
 const forward=new V(0,0,1);
 function make(b){
   const bird=b.sp==='chicken',chick=!!b.chick,cock=!!b.rooster;
   const palette=bird?(chick?down:cock?cocks:hens):rabbits;
   const seed=Math.floor(abs(b.seed))%palette.length,coat=palette[seed];
   const root=new T.Group(),parts={},using=[];
   root.name=bird?(chick?'Downy chick':cock?'Copper rooster':'Barn hen'):'Woodland rabbit';
   let detail=null;
   function quality(near){
     if(near===detail)return;
     detail=near;
     const id=[b.sp,chick,cock,seed,near].join('/');
     let res=using[+near];
     if(!res){
       res=cache.get(id);
       if(!res){res=animal(b.sp,near,seed,chick,cock);res.id=id;cache.set(id,res)}
       res.n++;using[+near]=res;
     }
     for(const [key,geo] of Object.entries(res.geometries)){
       let o=parts[key];
       if(!o){
         o=parts[key]=new T.Mesh(geo,res.material);
         o.name=key;o.receiveShadow=true;root.add(o)
       }else{o.geometry=geo;o.material=res.material}
       o.castShadow=near||key==='face'||key==='torso'
     }
   }
   const neck=new V(),delta=new V(),hock=new V(),ankle=new V();
   let rig=false;
   function beam(o,a,b){
     delta.subVectors(b,a);
     o.position.copy(a);
     o.scale.y=max(.0001,delta.length());
     o.quaternion.setFromUnitVectors(axisY,delta.normalize())
   }
   function update(f,dt){
     quality(!!f.near);
     const t=f.time,phase=f.phase,u=t+(b.seed%53)*1.73,pace=min(1,f.speed/(bird?1.6:1.1));
     const resting=!!(b.sleeping||b.fall>0);
     const live=resting?0:1,graze=f.graze;
     const {torso,face,tail,eyes}=parts;
     if(!rig){
       rig=true;
       for(const key of ['eyes',...(bird?[]:['ear1','ear-1','muzzle'])])face.add(parts[key]);
       eyes.position.y=bird?.011:.012;
       if(bird){
         for(const s of sides){
           const w=parts['wing'+s];torso.add(w);w.position.set(s*.076,.022,.038)
         }
         if(chick){torso.scale.set(1,.98,.79);face.scale.setScalar(1.29)}
       }else{
         face.scale.setScalar(b.D.headR/.055);
         for(const s of sides)parts['ear'+s].position.set(s*.024,.044,-.013)
       }
       torso.add(tail);
       tail.position.set(0,bird?.018:.015,bird?-.122:-.142);
       if(chick)tail.scale.setScalar(.43)
     }
     const blink=u%4.31;
     const shiver=live*(1-pace)*sin(u*5.6);
     eyes.scale.y=resting?.06:max(.06,min(1,abs(blink-.114)*18));
     torso.position.copy(f.body);torso.quaternion.copy(f.rotation);
     torso.scale.y=(chick?.98:1)+.022*shiver;
     face.position.copy(f.skull);
     if(bird){
       const lifted=live*max(0,sin(1.23*u)-.7)*(1-graze);
       // The stride already animates the neck. At full extension aim the beak
       // into the ground and follow the same support plane as the feet.
       const peck=max(0,sin(t*9+b.seed))*graze;
       const pitch=.54*graze+.78*peck+.065*pace*sin(phase);
       face.rotation.set(pitch,.16*sin(u*1.067)*live*(1-graze),.8*lifted);
       face.position.z+=.016*pace*cos(phase)+.015*lifted;
       const tipY=(.095*sin(pitch)+.008*cos(pitch))*face.scale.y;
       const terrain=(f.slope||0)*(face.position.z+.095*cos(pitch));
       face.position.y+=peck*(tipY+terrain-.153);
       torso.rotateX(.25*graze+.14*peck);
       if(b.sleeping){
         torso.position.y=.129+.002*sin(u*3.6);
         face.position.set(.026,torso.position.y+.105,.107);
         face.rotation.set(.57,1.92,.04)
       }
       for(const s of sides){
         const o=parts['wing'+s];
         const flap=live*(pace*pace+max(0,sin(u*1.09)-.92)*4);
         o.rotation.z=s*(.055+.036*shiver+flap*(.55+.58*sin(phase*2.2+u*6.7)));
         o.rotation.x=.13*flap*cos(u*9);
         if(chick)o.scale.setScalar(.79)
       }
       tail.rotation.set(.09*sin(u*4.8)*live,.085*sin(2.3*u)*live,0);
       neck.set(0,.018,.067);
       for(let i=0;i<2;i++){
         const leg=f.feet[i],s=b.legs[i].side,A=leg.hip;
         ankle.copy(leg.sole);ankle.y+=.018;
         hock.lerpVectors(A,ankle,.43);
         hock.z-=.047+.57*max(0,.18-A.y+ankle.y);
         hock.x+=s*.008;
         beam(parts['thigh'+s],A,hock);beam(parts['shin'+s],hock,ankle);
         const toes=parts['toes'+s];
         toes.position.copy(leg.sole);toes.rotation.set(.71*(leg.toe||0),.084*s,.78*(f.bank||0));
         toes.visible=parts['thigh'+s].visible=parts['shin'+s].visible=!b.sleeping
       }
     }else{
       delta.subVectors(f.nose,f.skull);
       face.rotation.set(-atan2(delta.y,max(.006,delta.z)),live*.077*sin(u*1.27),.046*live*sin(u*2.01));
       const sniff=live*(sin(u*33)*.68+sin(u*18)*.32);
       parts.muzzle.position.set(.0015*sniff,.0028*sniff,.002*sniff);
       tail.rotation.x=.18+.15*sin(phase)*pace;
       for(const s of sides){
         const ear=parts['ear'+s],l=live*max(0,sin(u*2.08+s*1.49)-.59);
         ear.rotation.set(-.17-.87*pace-.96*(1-live)+.084*sin(phase*1.7)*pace-.62*l,s*(.2+.86*l),-s*(.185+.073*sin(u*1.77+s)+.48*l))
       }
       neck.set(0,.012,.08);
       torso.scale.z=b.D.len/.30;
       tail.scale.setScalar(b.D.tailL/.05)
     }
     neck.applyQuaternion(torso.quaternion).add(torso.position);
     const o=parts.neck;
     delta.subVectors(face.position,neck);o.position.copy(neck);
     o.scale.z=max(.001,delta.length());o.quaternion.setFromUnitVectors(forward,delta.normalize())
   }
   function dispose(){
     for(const type of using)if(type&&!--type.n){
       cache.delete(type.id);
       for(const geo of Object.values(type.geometries))geo.dispose();
       type.material.dispose()
     }
     using.length=0
   }
   return {root,update,dispose,legColor:coat[0],sockColor:coat[3]}
 }
 return {make}
})();
