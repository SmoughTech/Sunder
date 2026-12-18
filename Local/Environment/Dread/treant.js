// The elder oak follows the native monster rig. Branches, bark and foliage
// are baked together at each joint. Only small secondary motions run per frame.
const DreadTreant=(()=>{
  const T=THREE,{sin,cos,sqrt,abs,max,min,PI,hypot}=Math,TAU=PI*2;
  const bark=0x66412b,honey=0xa07343,root=0x452d22,shade=0x281c19,coal=0x130f0c;
  const moss=0x62773a,lichen=0x9d9f57,pine=0x293f21,ivy=0x496e2a,fern=0x789e3c;
  function make(b){
    let seed=98514;
    const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const top=[],buffers=[],pendants=[],boughs=[];
    const oak=new T.MeshStandardMaterial({roughness:.93,vertexColors:true,side:T.DoubleSide,flatShading:true});
    const sap=new T.MeshBasicMaterial({color:0xb3ff85,vertexColors:true,side:T.DoubleSide});
    function anchor(parent,name,x=0,y=0,z=0,native=true){
      const g=new T.Group();
      g.name=name;g.position.set(x,y,z);
      if(native){g.userData.dread=true;top.push(g)}
      parent.add(g);return g
    }
    const colors=new Map();
    function batch(group,material=oak){
      const pos=[],rgb=[],indices=[];
      function put(p,color,k=1){
        if(!colors.has(color))colors.set(color,new T.Color(color));
        const c=colors.get(color);pos.push(p[0],p[1],p[2]);rgb.push(k*c.r,k*c.g,k*c.b);return pos.length/3-1
      }
      // Parallel transport the rings around bends. Alternating flutes hold
      // dark crevices on the shaded side even at the high gameplay camera.
      function grow(path,col=bark,n=8,groove=.09){
        let ux=1,uy=0,uz=0,previous;
        for(let i=0;i<path.length;i++){
          const p=path[i],a=path[max(0,i-1)],b=path[min(path.length-1,i+1)];
          let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
          const dl=hypot(dx,dy,dz)||1;dx/=dl;dy/=dl;dz/=dl;
          if(abs(dx*ux+dy*uy+dz*uz)>.98){ux=0;uy=abs(dy)<.7?1:0;uz=1-uy}
          let vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux;
          const vl=hypot(vx,vy,vz)||1;vx/=vl;vy/=vl;vz/=vl;
          ux=vy*dz-vz*dy;uy=vz*dx-vx*dz;uz=vx*dy-vy*dx;
          const first=pos.length/3;
          for(let j=0;j<n;j++){
            const angle=TAU*j/n+.072*i,light=j%2?1:-1;
            const r=p[3]*(1+groove*light),u=r*cos(angle),v=r*sin(angle);
            put([p[0]+ux*u+vx*v,p[1]+uy*u+vy*v,p[2]+uz*u+vz*v],p[4]??col,.94+groove*light*1.65+.11*rnd());
            const k=(j+1)%n;
            if(i)indices.push(previous+j,previous+k,first+k,previous+j,first+k,first+j);
          }
          if(i===0||i===path.length-1){
            for(let j=1;j<n-1;j++)indices.push(first,first+(i?j:j+1),first+(i?j+1:j))
          }
          previous=first
        }
      }
      function knot(x,y,z,w,h,d,col,n=8){
        for(let i=0;i<=4;i++){
          const a=PI*(i/4-.5);
          for(let j=0;j<n;j++){
            const t=j*TAU/n,k=put([x+w*cos(a)*cos(t),y+h*sin(a),z+d*cos(a)*sin(t)],col,.84+.25*rnd());
            const q=j===n-1?k+1-n:k+1;
            if(i&&i<4)indices.push(k-n,k,q);
            if(i>1)indices.push(q,q-n,k-n)
          }
        }
      }
      // Folded, pointed leaves with a lighter ridge.
      function sprig(x,y,z,a,len,lift,c){
        const u=cos(a)*len,v=sin(a)*len;
        const k=put([x,y,z],pine);
        put([x+.43*u-.285*v,y+.39*lift,z+.43*v+.285*u],c,.9);
        put([x+.53*u,y+.57*lift+.16*len,z+.53*v],c,1.34);
        put([x+.42*u+.285*v,y+.44*lift,z+.42*v-.285*u],c);
        put([x+u,y+lift,z+v],c,1.18);
        indices.push(k,k+1,k+2,k+1,k+4,k+2,k+2,k+4,k+3,k,k+2,k+3)
      }
      function tuft(x,y,z,r,n=18){
        knot(x,y,z,r*.72,r*.5,r*.63,ivy,7);
        for(let i=0;i<n;i++){
          const a=TAU*rnd(),v=rnd(),d=r*sqrt(rnd())*.63;
          sprig(x+d*cos(a),y+(v-.55)*r*.78,z+d*sin(a),a,r*(.52+rnd()*.66),r*(v-.37),v<.25?pine:v<.5?ivy:v<.95?fern:lichen)
        }
      }
      function finish(){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(indices);
        g.computeVertexNormals();g.computeBoundingSphere();
        const mesh=new T.Mesh(g,material);mesh.castShadow=material===oak;mesh.receiveShadow=material===oak;
        mesh.name=group.name+' · carving';group.add(mesh);buffers.push(g)
      }
      return {grow,knot,sprig,tuft,finish}
    }
    function tassel(parent,x,y,z,len,side){
      const g=anchor(parent,'Old man’s beard',x,y,z,false),a=batch(g);
      pendants.push(g);
      for(let i=0;i<4;i++){
        const l=len*(1-i*.11),u=side*(i-1.5)*.02;
        a.grow([[u,0,0,.017],[u-.016,-.37*l,.02,.016],[u+.014,-.69*l,.013,.011],[u,-l,.042,.001]],i%2?moss:pine,5);
        for(let j=1;j<5;j++)a.sprig(u,-j*l/5,.015,j*PI+.8,.053,-.069,j%2?fern:ivy)
      }
      a.finish()
    }
    const waist=batch(anchor(b.hips,'Buttress roots'));
    waist.grow([[0,-.13,0,.16],[0,-.06,0,.233],[0,.114,-.014,.185],[0,.205,0,.156]],root,16,.132);
    const trunk=anchor(b.torso,'Hollow trunk'),chest=batch(trunk),heart=batch(trunk,sap);
    chest.grow([[0,-.125,0,.172],[0,.02,0,.207],[-.025,.175,-.027,.162],[.016,.31,-.01,.232],[0,.463,-.035,.283],[0,.56,-.03,.242],[0,.668,-.033,.124]],bark,20,.136);
    for(let i=0;i<14;i++){
      const a=i*TAU/14,c=cos(a),s=sin(a),width=.036+rnd()*.026;
      waist.grow([[.13*c,.17,.13*s,width],[.201*c,-.04,.172*s,width],[.231*c,-.12-rnd()*.098,.212*s,.001]],i%2?bark:root,6);
      if(s>.66)continue;
      chest.grow([[.183*c,-.064,.163*s,.017],[.16*cos(a+.3),.161,.16*sin(a+.3),width],[.232*c,.347,.219*s-.018,width],[.273*cos(a-.17),.484,.25*sin(a-.17)-.035,width*.83],[.135*c,.632,.137*s-.024,.005]],i%3?bark:honey,6)
    }
    waist.finish();
    chest.knot(0,.385,.227,.121,.154,.038,shade);
    chest.knot(0,.391,.261,.078,.099,.019,coal);
    // A split heartwood knot framing the seed of light.
    heart.grow([[0,.301,.27,.002],[0,.37,.29,.033],[0,.407,.286,.043],[0,.454,.267,.001]],0xbaff72,7,.04);
    for(const s of [-1,1]){
      chest.grow([[s*.138,-.04,.092,.042],[s*.052,.131,.18,.049],[s*.014,.222,.222,.032],[s*.103,.327,.252,.048],[s*.117,.449,.244,.038],[s*.242,.553,.144,.048],[s*.32,.647,.073,.002]],honey,8);
      chest.grow([[s*.165,.077,.088,.021],[s*.148,.194,.151,.043],[s*.193,.35,.174,.041],[s*.302,.464,.086,.047],[s*.462,.547,-.048,.004]],bark,7);
      chest.grow([[s*.012,.463,.24,.016],[s*.055,.521,.233,.035],[s*.135,.558,.181,.062],[s*.28,.585,.043,.05],[s*.387,.679,.011,.01]],root);
      heart.grow([[s*.02,.366,.29,.006],[s*.063,.401,.287,.01],[s*.068,.446,.269,.002]],0xaade5a,5);
      chest.tuft(s*.25,.579,-.101,.121,17)
    }
    chest.finish();heart.finish();
    const face=anchor(b.neck,'The watcher in the oak',0,.012,.031),mask=batch(face);
    mask.grow([[0,-.092,.042,.075],[0,.014,.06,.14],[0,.147,.063,.181],[-.014,.239,.05,.151],[.012,.328,.011,.106],[.031,.387,-.013,.059]],bark,14);
    mask.knot(0,.064,.209,.105,.061,.033,coal);
    mask.grow([[0,.209,.214,.023],[0,.143,.251,.036],[0,.083,.279,.031],[0,.063,.289,.004]],honey,7);
    const gaze=anchor(face,'Lantern eyes',0,.148,.235,false),eyes=batch(gaze,sap);
    const jaw=anchor(face,'Cleaved jaw',0,.049,.186,false),chin=batch(jaw);
    chin.grow([[0,.004,.01,.069],[0,-.041,.041,.078],[.011,-.129,.064,.044],[.019,-.205,.061,.001]],root,10);
    for(const s of [-1,1]){
      mask.grow([[s*.026,.135,.221,.037],[s*.081,.15,.214,.055],[s*.149,.186,.168,.015]],coal);
      mask.grow([[0,.159,.249,.014],[s*.068,.193,.247,.031],[s*.128,.219,.213,.045],[s*.195,.287,.136,.011],[s*.171,.331,.127,.001]],honey);
      mask.grow([[s*.027,.114,.232,.01],[s*.102,.12,.213,.027],[s*.161,.161,.16,.037],[s*.183,.228,.113,.014]],bark);
      mask.grow([[s*.055,.087,.247,.018],[s*.094,.064,.208,.039],[s*.114,-.011,.206,.027],[s*.109,-.111,.247,.001]],honey,7);
      eyes.grow([[s*.03,-.013,.018,.003],[s*.074,.002,.032,.021],[s*.096,.012,.022,.016],[s*.124,.028,-.018,.001]],0xebffbd,8,0);
      for(let j=0;j<3;j++){
        const q=s*(.018+.022*j);
        chin.grow([[q,-.041,.057,.02],[q,-.01,.069,.014],[q,.023+j*.006,.068,.001]],honey,5)
      }
      mask.grow([[s*.026,.215,.182,.04],[s*.071,.289,.154,.046],[s*.053,.377,.087,.029],[s*.081,.431,.066,.001]],root);
      mask.tuft(s*.146,.263,.052,.071,12);
      tassel(face,s*.149,.061,.111,.223+.03*s,s);
      // Different crowns on the east and west side give the silhouette a
      // broken, wind-shaped outline. Each branch fan sways at its fork.
      const arm=anchor(face,'Crown bough',s*.046,.256,.002,false),limb=batch(arm);
      boughs.push(arm);
      const y=s>0?.03:-.04;
      limb.grow([[0,-.081,0,.088],[s*.05,.064,-.026,.08],[s*.173,.132+y,-.066,.064],[s*.242,.25+y,-.044,.051],[s*.35,.312+y,-.074,.037],[s*.46,.414+y,-.032,.022],[s*.492,.514+y,-.056,.001]],bark,10,.141);
      limb.grow([[s*.187,.138+y,-.044,.049],[s*.293,.148+y,.046,.036],[s*.433,.216+y,.112,.029],[s*.515,.215+y,.139,.019],[s*.61,.312+y,.167,.001]],root);
      limb.grow([[s*.273,.286+y,-.056,.033],[s*.214,.369+y,-.025,.029],[s*.211,.466+y,-.087,.022],[s*.127,.565+y,-.113,.001]],honey,7);
      limb.grow([[s*.331,.294+y,-.073,.022],[s*.419,.342+y,-.195,.017],[s*.506,.343+y,-.266,.001]],root,6);
      limb.grow([[s*.398,.204+y,.101,.018],[s*.433,.315+y,.133,.012],[s*.401,.365+y,.155,.001]],bark,6);
      limb.grow([[s*.449,.41+y,-.038,.016],[s*.574,.422+y,-.024,.012],[s*.662,.498+y,.019,.001]],honey,6);
      for(const [x,a,z,r]of [[.135,.54,-.111,.157],[.296,.407,-.132,.131],[.476,.469,-.032,.126],[.518,.242,.144,.103],[.384,.303,.149,.082],[.464,.348,-.238,.11]]){
        limb.tuft(s*x,a+y,z,r*(s>0?1:.91),21)
      }
      limb.finish();tassel(arm,s*.53,.213+y,.149,.196+s*.051,s)
    }
    const leader=anchor(face,'Storm-split leader',0,.221,-.064,false),spur=batch(leader);
    spur.grow([[0,0,.013,.082],[-.046,.154,.012,.073],[.032,.282,-.05,.054],[-.011,.393,-.073,.037],[-.114,.456,-.054,.027],[-.176,.535,-.04,.001]],bark,9,.14);
    spur.grow([[.027,.274,-.04,.036],[.115,.321,.043,.029],[.143,.402,.077,.022],[.095,.469,.133,.001]],honey,7);
    spur.grow([[-.031,.339,-.036,.031],[-.136,.401,-.103,.021],[-.245,.409,-.123,.001]],root,7);
    spur.tuft(-.163,.497,-.04,.147,26);
    spur.tuft(.078,.457,.111,.098,21);
    spur.tuft(-.224,.382,-.11,.076,13);
    spur.tuft(-.048,.24,-.037,.082,14);
    spur.finish();
    mask.finish();eyes.finish();chin.finish();
    const fingers=[];
    for(let i=0;i<2;i++){
      const s=i?1:-1,{sh,el,hand}=b.arms[i],{h,k}=b.legs[i];
      const shoulder=anchor(sh,'Burr and branch'),upper=batch(shoulder);
      upper.grow([[0,.094,0,.066],[s*.035,.01,0,.146],[s*.082,-.1,.012,.127],[s*.048,-.232,-.018,.09],[0,-.357,0,.102],[0,-.419,0,.05]],bark,12,.136);
      upper.grow([[s*.123,-.214,0,.021],[s*.176,-.079,0,.051],[s*.213,.053,-.015,.034],[s*.278,.133,-.054,.001]],honey);
      upper.grow([[s*.053,-.228,.079,.011],[s*.125,-.074,.094,.037],[s*.142,.023,.088,.022],[s*.173,.093,.149,.001]],root);
      upper.tuft(s*.095,.073,-.01,.103,22);
      upper.finish();
      const lower=batch(anchor(el,'Forked forearm'));
      lower.grow([[0,.071,0,.04],[0,-.014,0,.104],[s*.041,-.122,.019,.137],[s*.017,-.244,.011,.106],[0,-.35,0,.073]],bark,12,.132);
      lower.grow([[s*.061,-.224,0,.063],[s*.149,-.117,0,.057],[s*.189,-.004,-.051,.029],[s*.182,.06,-.035,.001]],root);
      for(let j=0;j<3;j++){
        const w=.087*(1-j);
        lower.grow([[w*.4,-.315,.043,.014],[w*.65,-.24,.099,.022],[w+s*.048,-.117,.134-.021*abs(j-1),.032],[w*.65,-.003,.094,.011]],j===1?honey:root,6)
      }
      lower.tuft(s*.131,-.068,-.042,.067,9);lower.finish();
      const palm=anchor(hand,'Bark gauntlet'),p=batch(palm);
      // Native right wrist has a 1.3 rad weapon grip even on this unarmed rig.
      if(s>0)palm.rotation.x=-1.12;
      p.grow([[0,.057,0,.06],[0,-.02,.024,.096],[s*.014,-.085,.052,.089],[s*.019,-.138,.05,.042]],root,9);
      p.grow([[-s*.04,-.008,.049,.047],[-s*.12,-.084,.072,.036],[-s*.16,-.134,.14,.027],[-s*.124,-.188,.147,.002]],honey);
      p.finish();
      const knuckles=anchor(palm,'Grasping twigs',0,-.087,.052,false),digits=batch(knuckles);
      fingers.push(knuckles);
      for(let j=0;j<4;j++){
        const x=s*(j-1.5)*.048,l=.174-.025*abs(j-1);
        digits.grow([[x,-.005,0,.033],[x*1.23,-l*.48,.043,.03],[x*1.41,-l,.086,.022],[x*1.37,-l-.042,.039,.013,honey],[x*1.32,-l-.045,.003,.001,honey]],bark,6)
      }
      digits.finish();
      const thigh=batch(anchor(h,'Twisted heartwood'));
      thigh.grow([[0,.05,0,.063],[s*.027,-.039,0,.129],[s*.049,-.184,-.036,.14],[s*.031,-.322,0,.105],[0,-.455,0,.091]],root,12,.138);
      thigh.grow([[s*.061,-.017,.091,.025],[s*.021,-.16,.097,.042],[-s*.05,-.316,.082,.032],[0,-.446,.088,.018]],bark);
      thigh.grow([[s*.17,-.228,-.017,.034],[s*.149,-.282,.021,.029],[s*.082,-.414,.052,.011]],moss,6);thigh.finish();
      const foot=anchor(k,'Rooted shin'),calf=batch(foot);
      calf.grow([[0,.059,0,.069],[0,-.012,.018,.102],[s*.038,-.122,-.021,.121],[s*.011,-.256,-.012,.081],[s*.028,-.371,.012,.138],[s*.042,-.428,.064,.151]],bark,14,.143);
      calf.knot(0,-.023,.092,.083,.087,.05,honey);
      for(let j=0;j<6;j++){
        const a=(j-2)*.97,c=cos(a),v=sin(a),l=.24+.035*rnd();
        calf.grow([[s*(.04+.056*v),-.151+rnd()*.081,.064*c,.022],[s*(.03+.08*v),-.292,.071*c,.039],[s*(.041+.103*v),-.373,.049+.112*c,.056],[s*(.043+.13*v),-.413,.067+.174*c,.033],[s*(.031+.151*v),-.436,.066+l*c,.002]],j%2?root:bark,7)
      }
      calf.tuft(s*.113,-.334,-.029,.065,11);calf.finish();
      tassel(shoulder,s*.159,.006,.03,.13,s)
    }
    let alive=true,sway=0,wind=0,flinch=0,prev=0;
    function update(time,dt,damageFraction){
      const t=time||0,h=min(.08,max(0,dt||0)),life=1-min(1,max(0,b.fall||0));
      const cast=min(1,max(0,Number(b.castA)||0)),rage=min(1,max(0,damageFraction||0));
      const roar=b.bite>=0?sin(min(1,b.bite/.6)*PI):0;
      const phase=b.phase||0;
      flinch=min(1,flinch*Math.exp(-7*h)+max(0,rage-prev)*3);prev=rage;
      const tilt=.074*sin(.94*t)+.045*sin(phase)-.1*cast+.121*flinch;
      wind+=h*(104*(tilt-sway)-16*wind);sway+=h*wind;
      face.rotation.set((.035*sin(1.8*t)+.038*cos(phase)-.18*roar-.14*cast+.17*flinch)*life+.33*(1-life),
        .134*sin(.79*t)*life,sway*.29*life);
      leader.rotation.set(-sway*.44*life,.06*sin(t*1.7)*life,.68*sway*life);
      jaw.rotation.x=-(.077+.18*cast+.49*roar+.048*sin(2.62*t))*life;
      gaze.scale.y=max(.02,life*min(1,abs((t%6.3)-.17)*11)*(1+.26*roar));
      sap.color.setRGB(.32+.34*rage+.14*cast,(.84+.12*sin(2*t)+.33*roar+.31*cast)*life+.11,.14+.17*cast);
      for(let j=0;j<2;j++){
        const s=j?1:-1;
        boughs[j].rotation.set(-sway*.58-.019*sin(2.55*t+s),.026*cos(2.14*t+s),life*(sway+s*.036*sin(1.9*t+s)+s*.082*cast));
        fingers[j].rotation.x=(.15*sin(2.27*t+s)+.57*roar+.31*cast)*life;
      }
      for(let j=0;j<pendants.length;j++){
        const a=pendants[j];a.rotation.z=life*(-1.86*sway+.067*sin(2.3*t+j));
        a.rotation.x=life*(.13*cos(2.5*t+j)+.1*sin(phase)+.14*roar)
      }
    }
    return {update,dispose(){
      if(!alive)return;alive=false;
      for(const g of top)g.parent?.remove(g);
      for(const g of buffers)g.dispose();
      oak.dispose();sap.dispose()
    }}
  }
  return {make}
})();

