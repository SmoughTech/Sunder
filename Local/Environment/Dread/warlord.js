// Centaur Warlord. The native joints remain the sole source of motion for
// the hooves, torso, helm and weapon. Only the free hair follows a spring.
const DreadWarlord=(()=>{
 const T=THREE,{sin,cos,max,min,hypot,PI}=Math,tau=2*PI,sides=[-1,1];
 const hide=0x39252a,flank=0x4d312f,mane=0x1c131b,steel=0x3c485a,black=0x1f2530,
   mail=0x606977,rim=0xa1adb6,gold=0xc0853d,bright=0xf4c372,red=0x90232e,
   wine=0x4a1523,oak=0x533025,skin=0x915043,ivory=0xe7d0a0,fire=0xff7531;
 const clamp=(x,a,b)=>min(b,max(a,x));
 function batch(){
   const xyz=[],rgb=[],idx=[],shade=new T.Color();
   function point(p,c,w=1){
     xyz.push(p[0],p[1],p[2]);shade.setHex(c);
     rgb.push(shade.r*w,shade.g*w,shade.b*w)
   }
   function join(k,num,closed){
     for(let i=0;i<num-(closed?0:1);i++){
       const j=k+i,n=k+((i+1)%num);
       idx.push(j,n,j+num,n,n+num,j+num)
     }
   }
   function sheet(c,rows){
     for(let i=0;i<rows.length;i++){
       const row=rows[i],k=xyz.length/3;
       for(const p of row)point(p,c,p[3]??1);
       if(i)join(k-row.length,row.length,false)
     }
   }
   // Each section is [height, half width, half depth, forward, lateral, color].
   function form(c,rows,n=12,along=false){
     for(let i=0;i<rows.length;i++){
       const [y,w,d,z=0,x=0,tone=c]=rows[i],k=xyz.length/3;
       for(let j=0;j<n;j++){
         const a=tau*j/n,X=cos(a)*w,Z=sin(a)*d;
         point(along?[x+X,z+Z,y]:[x+X,y,z-Z],tone,.9+.09*cos(a*2)+.06*sin(a*3))
       }
       if(i)join(k-n,n,true)
     }
   }
   function oval(c,x,y,z,w,h,d,n=10){
     const rows=[],m=max(4,Math.floor(.63*n));
     for(let i=0;i<=m;i++){
       const a=PI*(i/m-.5),r=max(.001,cos(a));
       rows.push([y+h*sin(a),w*r,d*r,z,x])
     }
     form(c,rows,n)
   }
   function cord(c,r,path,n=6){
     let ux=1,uy=0,uz=0;
     for(let i=0;i<path.length;i++){
       const p=path[i],a=path[max(0,i-1)],b=path[min(path.length-1,i+1)];
       let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
       const inv=1/max(1e-7,hypot(x,y,z));x*=inv;y*=inv;z*=inv;
       if(Math.abs(ux*x+uy*y+uz*z)>.97){ux=0;uy=1;uz=0}
       const dot=ux*x+uy*y+uz*z;ux-=x*dot;uy-=y*dot;uz-=z*dot;
       const f=1/max(1e-7,hypot(ux,uy,uz));ux*=f;uy*=f;uz*=f;
       const vx=y*uz-z*uy,vy=z*ux-x*uz,vz=x*uy-y*ux;
       const k=xyz.length/3;
       for(let j=0;j<n;j++){
         const a=j*tau/n,h=(p[3]??r)*cos(a),v=(p[3]??r)*sin(a);
         point([p[0]+ux*h+vx*v,p[1]+uy*h+vy*v,p[2]+uz*h+vz*v],p[4]??c)
       }
       if(i)join(k-n,n,true)
     }
   }
   function gem(x,y,z,r,c=gold){
     form(c,[[y-r,0,.002,z,x],[y,r*.74,r*.4,z,x],[y+r,0,.002,z,x]],6)
   }
   function finish(group,material,name){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
     g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
     g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
     const mesh=new T.Mesh(g,material);mesh.name=name;
     mesh.castShadow=mesh.receiveShadow=!material.isMeshBasicMaterial;group.add(mesh);
   }
   function spin(start,angle){
     for(let i=start;i<xyz.length;i+=3){
       const x=xyz[i],z=xyz[i+2];
       xyz[i]=x*cos(angle)+z*sin(angle);xyz[i+2]=z*cos(angle)-x*sin(angle)
     }
   }
   return {sheet,form,oval,cord,gem,finish,spin,cursor:()=>xyz.length}
 }
 function barrel(a){
   a.form(flank,[[-.915,.014,.021,.01],[-.876,.162,.204,.036],[-.807,.264,.296,.043],
     [-.69,.323,.347,.032],[-.518,.365,.36,.038],[-.368,.33,.319,.021],
     [-.192,.306,.306,.009],[.013,.33,.348,-.023],[.235,.362,.388,-.018],
     [.453,.354,.404,.003],[.643,.323,.361,-.003],[.771,.241,.277,-.035],
     [.837,.116,.164,-.021],[.846,.015,.021,0]],20,true);
   for(const s of sides){
     a.oval(hide,s*.206,-.051,-.596,.168,.305,.244,13);
     a.oval(hide,s*.176,-.048,.539,.17,.32,.245,13);
     // Crimson caparison with split swallowtail pennants.
     for(let j=0;j<3;j++){
       const z=-.701+.333*j;
       const panel=[[[.163*s,.34,z],[.168*s,.338,z+.161],[.159*s,.344,z+.342]],
         [[.34*s,.175,z],[.358*s,.183,z+.158],[.343*s,.177,z+.342]],
         [[.382*s,-.083,z],[.404*s,-.107,z+.173],[.383*s,-.081,z+.342]],
         [[.377*s,-.29,z],[.4*s,-.383-.08*(j===1),z+.177],[.381*s,-.292,z+.342]]];
       a.sheet(j===1?red:wine,panel);a.cord(gold,.012,panel[3]);
       if(j===1){
         a.cord(bright,.012,[[s*.405,-.143,z+.073],[s*.413,-.297,z+.174],[s*.405,-.143,z+.268]]);
         a.gem(s*.414,-.168,z+.174,.053,bright)
       }
     }
     // Overlapping fluted iron lames run from the croup to the chest.
     for(let j=0;j<6;j++){
       const z=-.827+.239*j,far=j===0||j===5;
       const arc=(v,k)=>{
         const w=k*.009-(j===5?.017:0),d=far?.007:.012;
         return [[0,.42+d,v],[s*(.183+w),.381+d,v],[s*(.336+w),.262+d,v],
           [s*(.391+w),.115+d,v],[s*(.397+w),-.04+d,v],[s*(.389+w),-.123+d+.035*(j%2),v]]
       };
       const p=arc(z,0),q=arc(z+.141,1.8),r=arc(z+.275,1);
       a.sheet(j%2?steel:black,[p,q,r]);a.cord(mail,.01,r);
       if(j===0)a.cord(gold,.012,p);
       a.cord(gold,.012,[p[5],q[5],r[5]]);
       for(const i of [2,4])a.oval(bright,...r[i],.019,.019,.018,6)
     }
     const edge=[[0,.21,.851],[s*.168,.148,.827],[s*.285,.066,.774],[s*.361,.005,.678]];
     a.sheet(steel,[edge,edge.map(([x,y,z])=>[x,y-.144,z+.042]),edge.map(([x,y,z])=>[x,y-.274,z])]);
     a.cord(gold,.016,edge);a.cord(gold,.013,edge.map(([x,y,z])=>[x,y-.274,z]));
     a.cord(black,.026,[[.292*s,.223,.44],[.412*s,.04,.346],[.389*s,-.17,.327],[.231*s,-.367,.324],[0,-.409,.324]])
   }
   a.gem(0,.04,.891,.148,gold);a.gem(0,.042,.924,.091,wine)
 }
 function leg(a,k,L){
   const f=L.front,s=L.sd;
   a.form(hide,[[-.581,.051,.053],[-.518,.096,.114],[-.438,.092,.109,-.017],
     [-.345,.117,.15,f?-.022:.035],[-.219,.159,.207,f?0:.051],
     [-.061,.17,.205,0,s*.015],[.07,.144,.16],[.156,.031,.053]],12);
   a.form(steel,[[-.535,.111,.116,0,0,gold],[-.512,.127,.13],[-.431,.133,.142],
     [-.367,.148,.171,0,0,black],[-.346,.149,.172,0,0,gold]],10);
   k.oval(black,0,-.008,0,.12,.113,.131);
   k.form(hide,[[-.465,.047,.069,.031],[-.402,.079,.083,.016],[-.344,.057,.068],
     [-.205,.058,.077,-.01],[-.098,.083,.101,-.021],[.022,.084,.092]],10);
   k.form(steel,[[-.351,.074,.087,0,0,gold],[-.331,.08,.094],[-.187,.093,.111,-.011],
     [-.123,.111,.123,-.018],[-.093,.113,.128,-.018,0,gold]],10);
   k.gem(0,-.054,.119,.104,gold);k.gem(0,-.048,.146,.052,wine);
   k.form(black,[[-.48,.001,.001,.056],[-.48,.097,.132,.056,0,rim],[-.458,.099,.132,.056],
     [-.403,.087,.107,.042],[-.377,.074,.077,.017]],12);
   k.cord(black,.012,[[0,-.48,.188],[0,-.465,.18],[0,-.398,.145,.002]])
 }
 function cuirass(a){
   a.form(black,[[-.131,.136,.131],[.018,.204,.182],[.166,.175,.133],[.401,.241,.167],
     [.511,.265,.159],[.578,.219,.139],[.636,.118,.09],[.727,.071,.071]],14);
   for(let i=0;i<4;i++){
     const y=.027+i*.084,w=.199+.014*i;
     a.form(i===0?oak:steel,[[y,w,.176,0,0,gold],[y+.021,w+.003,.177],[y+.098,w-.023,.151]],12)
   }
   a.form(steel,[[.27,.203,.178],[.378,.258,.201],[.482,.282,.19],
     [.536,.253,.169],[.584,.211,.136],[.609,.127,.11,0,0,gold]],14);
   a.form(red,[[.562,.162,.141,0,0,wine],[.611,.185,.138],[.654,.142,.133],[.693,.12,.109,0,0,wine]],14);
   for(const s of sides){
     const curve=[[0,.345,.212],[.123*s,.393,.193],[.205*s,.479,.145],[.202*s,.559,.091]];
     a.cord(gold,.019,curve);
     a.cord(rim,.008,curve.map(([x,y,z])=>[x*.97,y-.04,z]));
     a.sheet(wine,[[[0,.061,.175],[s*.157,.06,.134],[s*.212,.052,.003]],
       [[0,-.11,.236],[s*.172,-.083,.199],[s*.256,-.094,.033]],
       [[0,-.229,.254],[s*.185,-.173,.237],[s*.264,-.137,.056]]]);
     a.cord(gold,.012,[[0,-.229,.255],[s*.185,-.173,.237],[s*.264,-.137,.056]]);
     a.oval(gold,.179*s,.539,.127,.032,.031,.029,7);
     for(let i=0;i<4;i++){
       const x=s*(.051+i*.026);
       a.cord(i%2?wine:red,.026,[[x,.588,-.095],[x*1.7,.508,-.186],
         [x*2.16,.331,-.284],[x*2.48,.196,-.392,.008]])
     }
   }
   a.gem(0,.454,.212,.102,bright);a.gem(0,.454,.237,.073,wine);
   a.gem(0,.078,.191,.073,bright)
 }
 function helm(a,e){
   a.form(skin,[[-.048,.08,.081],[.031,.099,.094],[.09,.083,.106],[.179,.105,.108],[.226,.024,.026]],12);
   a.form(black,[[.023,.109,.121],[.078,.121,.129],[.192,.134,.139],[.23,.116,.11],[.272,.051,.078]],14);
   for(const s of sides){
     // Swept horn with raised bronze ferrules and an ivory tip.
     a.cord(oak,.062,[[.099*s,.166,.021,.079],[.164*s,.19,.006,.075,bright],
       [.197*s,.226,-.049,.072,gold],[.256*s,.261,-.111,.055,oak],[.304*s,.316,-.107,.044],
       [.32*s,.377,-.066,.028,ivory],[.313*s,.418,.006,.013,ivory],[.296*s,.455,.043,.001,bright]],10);
     a.oval(gold,.128*s,.159,.042,.044,.078,.074);
     const jaw=[[[0,.088,.149],[.067*s,.109,.13],[.124*s,.129,.076]],
       [[0,.025,.15],[.071*s,.045,.135],[.119*s,.073,.059]],
       [[0,-.052,.131],[.07*s,-.003,.114],[.109*s,.009,.037]]];
     a.sheet(steel,jaw);a.cord(gold,.008,jaw[2]);a.cord(mail,.009,jaw[0]);
     for(let j=0;j<3;j++){
       const x=.019+.017*j;
       a.cord(black,.005,[[x*s,.066+j*.004,.151-.08*x],[x*s,.013+j*.006,.147-.096*x]],4)
     }
     a.cord(gold,.02,[[0,.156,.143],[.068*s,.184,.133],[.113*s,.198,.088],[.132*s,.182,0]]);
     e.cord(fire,.014,[[.019*s,.132,.15,.006],[.062*s,.146,.136,.017],[.098*s,.164,.114,.003]],6);
     for(let j=0;j<6;j++){
       const x=(.085+.009*j)*s,l=.108+.029*(j%4);
       a.cord(j%3?mane:hide,.029,[[x,.174,-.061],[x*1.04,.094,-.119],[x*.95,.027,-.131],[x*.76,-l*.44,-.16,.002]])
     }
   }
   a.cord(gold,.023,[[0,.047,.165,.009],[0,.138,.148],[0,.249,.097],[0,.28,.018],[0,.231,-.098,.012]],8);
   a.gem(0,.217,.128,.047,bright);e.gem(0,.217,.144,.027,fire)
 }
 function arm(a,l,h,s){
   a.oval(skin,0,-.141,0,.097,.192,.098);
   a.form(black,[[-.263,.086,.091,0,0,bright],[-.243,.094,.093],[-.184,.107,.107,0,0,gold]],10);
   for(let i=0;i<3;i++){
     const y=-.149+.071*i,x=s*(.05-.009*i),r=.151+.02*i;
     a.form(i===2?steel:black,[[y,r,r*.94,0,x,gold],[y+.017,r+.005,r*.955,0,x],
       [y+.078,r*.83,r*.83,0,x],[y+.13,r*.51,r*.5,0,x],[y+.157,.008,.008,0,x]],10)
   }
   for(let i=-1;i<=1;i++){
     const h=i===0?.216:.145;
     a.cord(gold,.046,[[s*.094,.089,.085*i,.057],[s*.126,.126,.109*i,.044,steel],
       [s*.193,h,.15*i,.023,mail],[s*(.218+h*.14),h+.045,.183*i,.001,ivory]],7)
   }
   a.gem(.072*s,-.026,.186,.06,bright);
   l.oval(skin,0,-.114,0,.088,.162,.092);
   l.form(steel,[[-.262,.077,.071,0,0,gold],[-.241,.079,.076],
     [-.159,.087,.092],[-.071,.106,.11],[-.04,.107,.117,0,0,gold]],11);
   l.gem(0,-.131,.098,.088,gold);l.gem(0,-.127,.117,.051,wine);
   h.oval(oak,s*.026,-.014,0,.061,.077,.068);
   h.oval(steel,s*.061,-.009,0,.033,.074,.073,8);
   for(let j=0;j<4;j++){
     const y=.035-.031*j;
     h.cord(j%2?mail:steel,.018,[[s*.06,y,.021],[s*.034,y,.057],[-s*.015,y,.06],[-s*.041,y,.02,.013]],6)
   }
   h.cord(oak,.024,[[-s*.035,.034,-.015],[-s*.057,.014,.009],[-s*.032,-.018,.038,.017]])
 }
 function axe(a,e){
   const first=a.cursor();
   a.form(oak,[[-.631,.004,.004,0,0,bright],[-.564,.058,.058,0,0,gold],[-.502,.033,.033],
     [.492,.032,.032],[.553,.051,.051,0,0,gold],[.812,.055,.055,0,0,steel],
     [.852,.055,.055,0,0,gold],[.997,.003,.003,0,0,rim]],10);
   for(let j=-6;j<=5;j++){
     const y=j*.064;
     a.form(j%4?black:gold,[[y,.036,.036],[y+.012,.036,.036]],8)
   }
   for(const s of sides){
     // Twin crescent blades with a raised bevel on both sides.
     const line=[[.016,.74],[.161,.764],[.24,.846],[.244,.916],[.316,.839],
       [.368,.732],[.371,.624],[.33,.512],[.24,.376],[.266,.515],[.201,.58],[.012,.577]];
     const shape=(k,z)=>line.map(([x,y])=>[s*(.194+(x-.194)*k),.66+(y-.66)*k,z]);
     for(const face of sides){
       const edge=shape(1,0),bevel=shape(.88,.023*face),deep=shape(.62,.04*face);
       for(const p of [edge,bevel,deep])p.push(p[0]);
       a.sheet(rim,[edge,bevel]);a.sheet(steel,[bevel,deep,shape(.019,.057*face).concat([[s*.191,.661,.057*face]])]);
       a.cord(gold,.009,deep.slice(0,9));
       e.cord(fire,.008,[[s*.091,.656,.055*face],[s*.216,.677,.059*face],
         [s*.257,.729,.046*face],[s*.278,.648,.045*face],[s*.238,.592,.046*face]],5)
     }
     a.gem(0,.654,.068*s,.112,gold);a.gem(0,.654,.099*s,.081,black);
     e.gem(0,.654,.123*s,.043,fire)
   }
   a.spin(first,1.04);e.spin(0,1.04)
 }
 function make(b){
   const roots=[];
   const armor=new T.MeshStandardMaterial({vertexColors:true,metalness:.21,roughness:.57,side:T.DoubleSide});
   const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
   function part(parent,name,sculpt){
     const g=new T.Group();g.name='Warlord '+name;g.userData.dread=true;
     parent.add(g);roots.push(g);
     const a=batch();sculpt(a);a.finish(g,armor,name);
     return g
   }
   function tuft(a,top){
     for(let i=0;i<33;i++){
       const v=i*2.39996,r=Math.sqrt((i+1)/33),x=r*cos(v),y=r*sin(v);
       const u=.5+.5*cos(i*13.937),length=top?.235+u*.139:.598+.224*u;
       const tint=top?(i%4?red:wine):(i%4?mane:hide);
       const path=[];
       for(let j=0;j<=6;j++){
         const t=j/6,w=(top?.021:.03)*(1-.947*t*t),sway=sin(t*6+i)*t*.012;
         path.push(top?[x*(.049+t*.018)+sway,.13*sin(PI*t)-.032*t+t*y*.066,-length*t,w]:
           [x*(.062+t*.087)+sway,y*.087-.093*t-length*t*t,-.072-.441*t+.107*t*t+y*.058*t,w])
       }
       a.cord(tint,.02,path,4)
     }
   }
   try{
     part(b.hips,'Caparison',barrel);
     const tail=part(b.hips,'Tail',a=>tuft(a,false));tail.position.set(0,.158,-.785);
     for(const L of b.legs){
       const shin=batch();
       part(L.h,'Haunch',a=>leg(a,shin,L));
       const g=new T.Group();g.name='Warlord greave';g.userData.dread=true;
       roots.push(g);L.k.add(g);shin.finish(g,armor,'Greave and hoof')
     }
     part(b.torso,'Cuirass',cuirass);
     const eye=batch(),rune=batch(),head=part(b.neck,'Horned mask',a=>helm(a,eye));
     eye.finish(head,glow,'Cinder eyes');
     const plume=part(b.neck,'Plume',a=>tuft(a,true));plume.position.set(0,.257,.008);
     for(let i=0;i<2;i++){
       const {sh,el,hand}=b.arms[i],s=sides[i];
       const fore=batch(),fist=batch();
       part(sh,'Pauldron',a=>arm(a,fore,fist,s));
       for(const [p,m,name] of [[el,fore,'Vambrace'],[hand,fist,'Gauntlet']]){
         const g=new T.Group();g.name='Warlord '+name;g.userData.dread=true;
         roots.push(g);p.add(g);if(i&&p===hand)axe(m,rune);
         m.finish(g,armor,name);if(i&&p===hand)rune.finish(g,glow,'Axe inlay')
       }
     }
     let pull=0,velocity=0,sway=0,drift=0,flash=0;
     function update(t,dt,damage){
       const move=clamp((b.speed||0)*.24,0,1),cast=clamp(b.castA||0,0,1),fall=clamp(b.fall||0,0,1);
       const gait=b.phase||0,hit=clamp((b.bite||0)*1.66,0,1),h=clamp(dt||0,0,.074);
       const drag=move*.51+.08*sin(2*gait)*move+cast*.14;
       const swing=.19*sin(2.9*t)+move*.18*sin(gait+.79)+.35*hit;
       for(let i=0;i<3;i++){
         velocity+=((drag-pull)*107-velocity*14)*h/3;pull+=velocity*h/3;
         drift+=((swing-sway)*83-drift*12)*h/3;sway+=drift*h/3
       }
       tail.rotation.set(-pull,sway*.48,sway*(1-fall));
       plume.rotation.set(.26*pull-.11*hit,-.36*sway,-sway*.36);
       flash=max(0,flash-h*4.6,clamp(+damage||0,0,1));
       armor.emissive.setRGB(.56*flash+.063*cast,.065*flash,.018*flash);
       const energy=(1+cast*1.72+hit*.48+.104*sin(t*4.7))*(1-fall*.96);
       glow.color.setRGB(energy,energy*(.76+cast*.46),energy*.86)
     }
     return {update,dispose}
   }catch(error){dispose();throw error}
   function dispose(){
     for(const root of roots){
       root.parent?.remove(root);
       for(const m of root.children)m.geometry?.dispose()
     }
     roots.length=0;armor.dispose();glow.dispose()
   }
 }
 return {make}
})();
