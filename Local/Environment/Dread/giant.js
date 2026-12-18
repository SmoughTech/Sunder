// The Hill Giant. Every moving part is attached to a native animation pivot.
// Geometry is batched by articulation, with vertex colour for wear and mottling.
const DreadGiant=(()=>{
  const pi=Math.PI,{sin,cos,hypot,abs,max,min,exp}=Math,twopi=pi*2;
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const k=hypot(...a)||1;return a.map(v=>v/k)};
  const meat=0xa66d4d,skin=0xb7815b,flush=0xa25642,light=0xc7936b,fold=0x734230,scar=0xe7ae84;
  const leather=0x542e20,rust=0x874e2a,iron=0x454548,rim=0x78746a,black=0x261d1a;
  const brass=0xc5904f,rope=0xb48a59,linen=0xd4b58c,ivory=0xe7cea0,red=0x762e24;
  const fur=0x594133,wool=0x806044,silver=0xb3a890,grey=0x837767,root=0x514238;
  function make(b){
    const T=THREE,parts=[],buffers=[],color=new T.Color();
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.035,side:T.DoubleSide});
    let seed=207317;
    const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
    const pick=a=>a[Math.floor(rand()*a.length)];
    function group(parent,name,x=0,y=0,z=0){
      const g=new T.Group();g.name='Hill Giant / '+name;g.userData.dread=true;
      parent.add(g);g.position.set(x,y,z);parts.push(g);return g
    }
    let points=[],tints=[],faces=[];
    function vertex(p,c,value){
      points.push(...p);color.setHex(c);
      tints.push(color.r*value,color.g*value,color.b*value);
    }
    // Profile sweeps have closed ends. Local height, radii, X and Z offset.
    function shape(c,rows,n=12,at=null,noise=.06){
      let base=points.length/3;
      for(let j=0;j<rows.length;j++){
        const [y,w,d=w,x=0,z=0]=rows[j];
        for(let i=0;i<n;i++){
          const a=twopi*i/n,k=1+noise*(rand()-.5),p=[x+w*k*cos(a),y,z+d*k*sin(a)];
          vertex(at?at(p):p,typeof c==='function'?c(j,i,a):c,.9+rand()*.18);
          if(j){
            const u=base+i,v=base+(i+1)%n;
            faces.push(u-n,u,v-n,u,v,v-n)
          }
        }
        if(j===0||j===rows.length-1)for(let i=1;i<n-1;i++){
          if(j)faces.push(base,base+i+1,base+i);else faces.push(base,base+i,base+i+1)
        }
        base+=n
      }
    }
    function ball(c,x,y,z,w,h,d,tilt=0,n=11,m=7){
      const r=[];
      for(let j=0;j<=m;j++){
        const a=pi*(j/m-.5)*.97;
        r.push([h*sin(a),w*cos(a),d*cos(a)])
      }
      const C=cos(tilt),S=sin(tilt);
      shape(c,r,n,([u,v,t])=>[x+u*C-v*S,y+v*C+u*S,z+t],.036)
    }
    function stick(c,a,b,r,end=r,n=7){
      const Y=add(b,a,-1),h=unit(Y),X=unit(cross(h,abs(h[2])>.92?[1,0,0]:[0,0,1])),Z=cross(X,h);
      shape(c,[[0,r],[1,max(.00023,end)]],n,([x,y,z])=>add(add(add(a,X,x),Y,y),Z,z))
    }
    function line(c,r,pts,n=5){
      for(let i=1;i<pts.length;i++)stick(c,pts[i-1],pts[i],r,r,n)
    }
    function hoop(c,x,y,z,r,w){
      const p=[];for(let i=0;i<=14;i++)p.push([x+r*cos(twopi*i/14),y+r*sin(twopi*i/14),z]);
      line(c,w,p)
    }
    function band(c,y,h,w,d=w,z=0,x=0,n=14){
      shape(c,[[y-h/2,w*.95,d*.95,x,z],[y-h*.38,w,d,x,z],[y+h*.38,w,d,x,z],[y+h/2,w*.95,d*.95,x,z]],n,null,.008)
    }
    function finish(g){
      const geo=new T.BufferGeometry();
      for(const [key,a] of [['position',points],['color',tints]])geo.setAttribute(key,new T.Float32BufferAttribute(a,3));
      geo.setIndex(faces);geo.computeVertexNormals();geo.computeBoundingSphere();buffers.push(geo);
      const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;m.name=g.name;g.add(m);
      points=[];tints=[];faces=[];return g
    }

    const chest=group(b.torso,'Barrel chest');
    shape((j)=>j===0?fold:j>6?meat:skin,[
      [-.092,.187,.156,0,.025],[-.021,.237,.202,0,.057],[.085,.272,.24,0,.067],
      [.187,.274,.231,0,.051],[.3,.252,.196,0,.024],[.393,.278,.173],
      [.475,.318,.161],[.529,.28,.135],[.579,.168,.121],[.612,.108,.099],[.707,.102,.094]],24);
    ball(fold,0,.111,.303,.018,.009,.006);
    ball(meat,0,.093,.297,.031,.01,.011);
    for(const s of [-1,1]){
      ball(skin,s*.116,.402,.104,.157,.083,.1,s*.08);
      ball(meat,s*.179,.38,.195,.022,.016,.008);
      ball(meat,s*.118,.381,-.095,.156,.168,.086,s*.24);
      ball(skin,s*.151,.53,-.013,.148,.062,.114,-s*.264);
      line(meat,.004,[[s*.031,.042,.282],[s*.115,.055,.27],[s*.188,.083,.243]]);
    }
    for(let j=0;j<3;j++){
      const x=-.16+j*.034;
      line(scar,.004,[[x,.48,.151],[x+.021,.423,.204],[x+.077,.367,.197],[x+.088,.336,.179]]);
    }
    // Crossbody harness, doubled edges and broad fasteners.
    const rail=[[-.206,.013,.204],[-.159,.077,.265],[-.094,.153,.284],[-.027,.224,.259],[.052,.294,.209],[.127,.39,.207],[.181,.467,.178],[.223,.534,.125],[.22,.566,.039],[.18,.54,-.092],[.071,.395,-.18],[-.069,.216,-.166],[-.176,.035,-.113]];
    line(leather,.039,rail,8);
    for(let s of [-1,1])line(rust,.006,rail.map(([x,y,z])=>[x+.022*s,y-.022*s,z+(z>0?.028:-.028)]));
    for(const p of rail.slice(1,8))ball(brass,p[0],p[1],p[2]+.04,.009,.009,.005,0,6,4);
    hoop(brass,.051,.296,.251,.043,.008);
    stick(brass,[.023,.321,.252],[.077,.268,.252],.006);
    finish(chest);

    const waist=group(b.hips,'Belt and pelts');
    shape(fur,[[-.149,.253,.204],[-.08,.26,.189],[.053,.239,.195,0,.024],[.11,.226,.187,0,.033]],19);
    for(let j=0;j<44;j++){
      const a=j*twopi/44,x=cos(a),z=sin(a);
      stick(pick([wool,fur,leather]),[x*.22,.03,z*.177],[x*.288,-.173-.088*rand(),z*.229],.053,.003,5)
    }
    band(leather,.085,.103,.26,.234,.044,0,22);
    for(let y of [.045,.123])band(rope,y,.014,.265,.239,.044,0,24);
    for(let i=0;i<16;i++)ball(brass,.263*cos(i*pi/8),.084,.044+.237*sin(i*pi/8),.013,.013,.013,0,6,4);
    ball(iron,0,.081,.284,.087,.072,.019);
    hoop(brass,0,.081,.306,.058,.01);
    for(const s of [-1,1])stick(brass,[s*.031,.048,.317],[-s*.031,.114,.317],.008);
    ball(leather,-.263,.021,-.037,.066,.093,.073,.1);
    band(rust,.043,.052,.072,.079,-.037,-.26);
    finish(waist);
    const tab=group(waist,'Trophy sash',0,.04,.231);
    shape(red,[[-.318,.065,.018,-.021,.061],[-.264,.091,.022,0,.059],[-.15,.111,.03,0,.051],[.01,.105,.019,0,.022]],10);
    for(const s of [-1,1]){
      line(rust,.009,[[s*.096,-.009,.029],[s*.103,-.143,.065],[s*.081,-.255,.072],[-.019+s*.056,-.312,.073]]);
      for(let j=0;j<3;j++){
        const x=s*(.043+j*.035),y=-.052+j*.01;
        stick(ivory,[x,y,.077],[x+s*.014,y-.11+rand()*.053,.103],.018,.001);
        ball(brass,x,y,.079,.017,.014,.018,0,6,4)
      }
    }
    finish(tab);

    // Sunken eyes, broken nose and windswept hair around a bald crown.
    const head=group(b.neck,'Hearthbreaker',0,0,.047);
    shape(skin,[[-.042,.073,.074],[.018,.11,.114,0,.026],[.087,.135,.131,0,.015],[.163,.13,.131],[.22,.105,.11],[.253,.072,.071],[.268,.027,.027]],20);
    for(const s of [-1,1]){
      ball(meat,s*.138,.098,-.003,.037,.052,.021,-s*.36);
      ball(fold,s*.151,.101,.011,.018,.034,.01,-s*.36);
      ball(meat,s*.078,.084,.113,.056,.042,.038,s*.32);
      ball(flush,s*.069,.085,.138,.031,.014,.012,s*.26);
      ball(fold,s*.051,.122,.133,.048,.023,.016,s*.19);
      ball(meat,s*.05,.152,.122,.073,.03,.039,s*.23);
      for(let j=0;j<9;j++)stick(pick([root,grey,silver]),[s*.013,.141,.161],[s*(.084+rand()*.047),.151+.03*rand(),.159],.012,.0005,4);
      ball(flush,s*.023,.088,.163,.022,.017,.016);
      ball(black,s*.021,.08,.173,.01,.005,.008);
      ball(grey,s*.11,.075,.044,.037,.069,.063,s*.082);
      for(let j=0;j<33;j++){
        const a=j*.063,h=.147+rand()*.067;
        stick(pick([grey,root,silver]),[s*.102*cos(a),h,-.095*sin(a)],[s*.14*cos(a),-.063+rand()*.092,-.16*sin(a)-.052],.029,.001,5);
      }
      for(let j=0;j<10;j++)stick(pick([silver,grey]),[s*.006,.064,.17],[s*(.061+rand()*.039),.003+rand()*.028,.174],.013,.001,5)
    }
    for(let j=0;j<3;j++)line(meat,.002,[[-.054,.19+j*.014,.104],[0,.184+j*.014,.124-j*.006],[.062,.19+j*.014,.101]]);
    line(scar,.005,[[-.04,.233,.086],[-.059,.187,.115],[-.067,.15,.159]]);
    line(scar,.004,[[-.075,.11,.151],[-.103,.07,.138]]);
    ball(skin,.004,.125,.142,.027,.055,.029,-.16);
    ball(flush,-.003,.092,.173,.028,.024,.026);
    ball(0x2b1619,0,.029,.129,.08,.041,.034);
    for(let j=-3;j<=3;j++)if(j!==-1)stick(ivory,[j*.013,.051,.163],[j*.013,.039-.009*rand(),.164],.008,.006,5);
    hoop(brass,-.145,.035,.013,.027,.006);
    finish(head);
    const eyes=group(head,'Glare',0,.12,.143);
    for(const s of [-1,1]){
      ball(0xe3c4a0,s*.049,0,0,.028,.013,.012,s*.23);
      ball(s<0?0x99a6a5:0xa05b1f,s*.045,0,.01,.011,.011,.006);
      ball(s<0?0x66706c:black,s*.045,0,.015,.005,.008,.003);
      ball(0xfff0c6,s*.046,.004,.019,.0026,.0026,.002,0,6,4)
    }
    finish(eyes);
    const jaw=group(head,'Snarl',0,.059,.032);
    ball(grey,0,-.061,.073,.117,.053,.075);
    ball(flush,0,-.035,.115,.068,.015,.025);
    for(const s of [-1,1])stick(ivory,[s*.05,-.034,.136],[s*.053,-.008,.14],.009,.003);
    finish(jaw);
    const beard=group(jaw,'Braided beard',0,-.054,.056);
    shape(grey,[[-.27,.044,.033,0,.153],[-.16,.087,.05,0,.122],[-.074,.124,.077,0,.072],[-.026,.112,.071,0,.026],[.015,.087,.056]],14);
    for(let j=0;j<105;j++){
      const u=rand()*2-1,v=1-u*u,h=rand()*.075;
      stick(pick([grey,silver,silver,root]),[u*.104,.01-h,v*.071+h*.83],[u*.094,-.158-h-rand()*.091,.116+v*.091],.019+rand()*.01,.0007,4);
    }
    for(const s of [-1,1]){
      for(let j=0;j<7;j++)ball(j%2?silver:grey,s*(.107-.004*j),-.021-.027*j,.057+.019*j,.021,.031,.022,s*(j%2?-.51:.47),7,5);
      band(brass,-.19,.034,.023,.026,.181,s*.083,9);
      stick(silver,[s*.083,-.2,.181],[s*.069,-.253,.213],.023,.002)
    }
    finish(beard);

    for(let i=0;i<2;i++){
      const s=i?1:-1,leg=b.legs[i],arm=b.arms[i];
      shape(meat,[[-.491,.068],[-.411,.086],[-.25,.114],[-.13,.135],[.02,.107]],13);
      ball(skin,0,-.265,.043,.106,.181,.081);
      band(leather,-.333,.056,.114,.126,.017);
      finish(group(leg.h,'Thigh'));
      shape(meat,[[-.456,.068],[-.364,.071],[-.252,.092,.105,0,-.012],[-.148,.104,.128,0,-.023],[-.053,.089],[.045,.066]],13);
      ball(skin,0,0,.039,.098,.099,.092);
      band(leather,-.287,.188,.101,.116,-.012);
      for(let j=0;j<5;j++)band(j%2?rope:rust,-.208-.035*j,.028,.106-j*.003,.123-j*.003,-.012);
      for(let j=0;j<19;j++){
        const a=j*twopi/19;
        stick(pick([fur,wool]),[.069*cos(a),-.112,.085*sin(a)-.014],[.122*cos(a),-.21-rand()*.062,.152*sin(a)-.016],.033,.001,4)
      }
      ball(skin,0,-.402,.036,.094,.064,.152);
      band(leather,-.451,.036,.105,.172,.052);
      band(rust,-.402,.026,.098,.143,.035);
      for(let j=0;j<5;j++){
        const x=(j-2)*s*.036,z=.198-j*.01;
        ball(meat,x,-.416,z-.024,.027-j*.002,.023,.054,0,8,5);
        ball(linen,x,-.407,z+.017,.016-j*.001,.009,.014,0,7,4)
      }
      finish(group(leg.k,'Shin and sandals'));
      shape(skin,[[-.416,.049],[-.322,.085],[-.203,.115],[-.094,.131],[.021,.129],[.09,.084]],14);
      ball(skin,s*.02,-.17,.032,.107,.151,.103,s*.069);
      ball(meat,s*.019,-.162,-.054,.104,.148,.075);
      ball(skin,s*.026,0,0,.135,.131,.147);
      band(leather,-.279,.055,.111,.117);
      band(brass,-.27,.01,.114,.12);
      if(i){
        ball(fur,.029,.031,0,.166,.139,.179);
        for(let j=0;j<68;j++){
          const a=j*2.46,u=cos(a),v=sin(a),h=rand()*.109;
          stick(pick([fur,wool,root]),[.029+.104*u,.051+h,.121*v],[.03+.191*u,-.19+h+.035*rand(),.197*v],.048,.002,5);
        }
        band(iron,.092,.089,.153,.164,0,.035);
        band(rim,.061,.018,.158,.17,0,.035);
        for(let j=0;j<9;j++){
          const a=j*twopi/9;
          stick(ivory,[.034+.105*cos(a),.099,.107*sin(a)],[.038+.155*cos(a),.179+.041*rand(),.158*sin(a)],.027,.002);
        }
      }else{
        for(let j=0;j<2;j++)band(red,-.064-j*.039,.024,.142,.153,0,-.018)
      }
      finish(group(arm.sh,'Upper arm'));
      shape(meat,[[-.337,.057],[-.217,.077],[-.114,.111],[-.034,.101],[.031,.077]],13);
      ball(skin,s*.014,-.117,.023,.092,.138,.093);
      shape(leather,[[-.313,.08],[-.272,.089],[-.144,.121],[-.124,.124]],14);
      for(const y of [-.283,-.154])band(i?iron:rope,y,.034,y<-.21?.094:.128);
      for(let j=0;j<9;j++){
        const a=j*twopi/9;
        stick(i?rim:rust,[.082*cos(a),-.275,.082*sin(a)],[.112*cos(a),-.158,.112*sin(a)],.009,.013,5)
      }
      finish(group(arm.el,'Bracer'));
      ball(skin,s*.033,-.003,-.01,.064,.087,.08);
      for(let j=0;j<4;j++){
        const y=.051-j*.035;
        if(i){
          ball(skin,.034,y,.046,.049,.024,.033,0,8,5);
          ball(meat,-.005,y,.057,.038,.022,.021,0,8,5);
        }else{
          const z=.056-j*.033;
          stick(skin,[-.039,-.042,z],[-.029,-.115,z],.026,.021);
          stick(meat,[-.029,-.115,z],[.015,-.147+j*.005,z],.021,.016)
        }
      }
      stick(skin,[s*.014,.045,-.029],[-s*.051,.008,.014],.034,.024);
      ball(meat,-s*.045,-.012,.033,.024,.041,.024,-s*.22,8,5);
      finish(group(arm.hand,'Grasp'));
    }

    // Freshly splintered oak. Grip and broken crown share the attack pivot.
    const club=group(b.arms[1].hand,'Gallows oak');
    const bark=0x45332a,wood=0x91613e,heart=0xc79256;
    shape(bark,[[-.55,.08],[-.497,.087],[-.357,.059],[-.159,.05],[.114,.046],[.214,.069],[.291,.101],[.536,.129],[.66,.161],[.791,.15]],16,null,.12);
    for(let j=0;j<13;j++)band(j%3?leather:rust,-.185+.028*j,.03,.055);
    for(const y of [-.436,-.226,.181])band(rope,y,.041,y<-.39?.087:.065);
    for(let i=0;i<19;i++){
      const a=i*twopi/19,u=cos(a),v=sin(a),col=pick([bark,wood,leather,fur]),r=.126+rand()*.025;
      const seam=[[u*.055,.21,v*.055],[u*.103,.343,v*.103],[u*.118,.541,v*.118],[u*r,.787,v*r]];
      line(col,.023,seam,5);
      stick(col,seam[3],[u*(r+.011),.797+.105*rand(),v*r],.019,.001,5);
      if(i%5===0){
        const h=.378+.021*i;
        stick(bark,[u*.108,h,v*.108],[u*.234,h+.115,v*.234],.058,.03);
        stick(heart,[u*.234,h+.115,v*.234],[u*.242,h+.122,v*.242],.029,.028)
      }
    }
    for(let i=0;i<5;i++)band(i%2?wood:heart,.791+i*.003,.009,.136-i*.026,undefined,0,0,16);
    for(const y of [.307,.667]){
      const w=y<.4?.132:.179;
      band(iron,y,.063,w);
      band(rim,y+.028,.01,w+.004);
      for(let j=0;j<11;j++)ball(brass,w*cos(j*twopi/11),y,w*sin(j*twopi/11),.013,.013,.013,0,7,4)
    }
    for(let j=0;j<6;j++){
      const x=.114+.018*sin(j),y=.443+j*.027,z=.021+j*.012;
      ball(wool,x,y,z,.044,.013,.049,.096,8,4);
      ball(0xc99669,x,y-.009,z,.041,.006,.046,.096,8,4)
    }
    finish(club);
    let released=false,lag=0,sway=0;
    function update(time,dt,damageFraction){
      const hurt=min(1,max(0,damageFraction||0)),live=1-min(1,b.fall||0);
      const attack=live*sin(pi*min(1,max(0,b.bite||0)/.6));
      const roar=max(attack,live*(b.castA||0)),breath=live*sin(time*(2.1+.89*hurt));
      const step=sin(b.phase||0)*min(1,(b.speed||0)*.5)*live;
      const k=1-exp(-min(.12,max(0,dt||0))*13);
      lag+=k*(.17*attack-.13*roar+.032*breath-.12*step-lag);
      sway+=k*(.138*step+.081*live*sin(time*2.87)-sway);
      chest.scale.set(1+.012*breath,1+.008*breath,1+.021*breath);
      head.rotation.set(.096+.046*breath-.081*roar+.084*attack+.193*(1-live),live*.086*sin(time*1.213),.024*breath);
      eyes.scale.y=max(.045,min(1,abs(time%3.79-.123)*13)*live);
      jaw.rotation.x=.023+.033*breath+.416*roar+.073*hurt;
      beard.rotation.set(-.132+lag-.317*roar,2*sway,sway);
      tab.rotation.set(-.084-max(0,step)*.27-.115*attack,sway,-sway)
    }
    function dispose(){
      if(released)return;released=true;
      for(const g of parts)g.parent?.remove(g);
      for(const geo of buffers)geo.dispose();
      mat.dispose()
    }
    return {update,dispose}
  }
  return {make}
})();
