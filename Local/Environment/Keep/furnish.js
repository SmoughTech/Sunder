// The smithy, carpenter's yard and hearth. All coordinates are relative to
// the existing interactive object, including movable furniture aboard ships.
const KeepFurnish=(()=>{
  const T=THREE,{PI,sin,cos,min,max,ceil,floor}=Math;
  const types=new Set(('campfire fireplace brick_kiln furnace anvil smoke_rack sawhorse crafting_table sawmill weapons_bench armor_bench '+
    'bed chair bench stool table nightstand wardrobe bookshelf rug chest stick_barrel rock_box log_pallet stockpile plank_pallet').split(' '));
  for(const type of Object.keys(SH.POWER))types.add(type);
  const both=[-1,1],tau=PI*2;
  const oak=0x96603b,cut=0xc98d50,elm=0xb37844,bark=0x64391f,walnut=0x552f1e,coal=0x211a1a,
        iron=0x353642,steel=0x717684,edge=0xb8bec0,brass=0xcd8737,gold=0xf1c06c,
        brick=0xad5030,stone=0x837872,wool=0xa33129,flax=0xe2c493,blue=0x224e59;
  function kit(light){
    const m=Craft.start({id:'hearth'},light);
    m.roll=(a,b,r,c,n=8,e=0)=>{
      const p=new T.Vector3(...a),q=new T.Vector3(...b),axis=q.clone().sub(p).normalize(),
        u=new T.Vector3(0,1,0);
      if(Math.abs(axis.y)>.88)u.set(1,0,0);
      u.cross(axis).normalize().multiplyScalar(r);
      const v=axis.clone().cross(u),rim=(o,j)=>o.clone().addScaledVector(u,cos(j*tau/n)).addScaledVector(v,sin(j*tau/n)).toArray();
      for(let i=0;i<n;i++){
        const A=rim(p,i),B=rim(p,i+1),C=rim(q,i+1),D=rim(q,i);
        m.face(A,B,C,D,c,i%3?.97:.83,e);m.tri(B,A,a,c,.8,e);m.tri(D,C,b,c,1,e)
      }
    };
    m.board=(x,y,z,w,h,d,c=oak,n=4)=>{
      for(let i=0;i<n;i++){
        const Z=z+d*((i+.5)/n-.5);
        m.box(x,y,Z,w,h,d/n-.006,c,0,.84+((i*13)%7)*.043);
        if(w>.35&&d/n>.075)for(const sign of both)
          m.box(x+sign*w*.403,y+h*.5,Z,.019,.006,.019,iron,.2);
      }
    };
    m.log=(y,z,l,r,wood=SH.WOODS?.oak)=>{
      const half=l*.5;
      m.roll([-half,y,z],[half,y,z],r,wood?.bark??bark,9);
      for(const sign of both){
        const x=sign*half;
        m.roll([x,y,z],[x+sign*.006,y,z],r*.85,wood?.end??cut,9);
        m.roll([x+sign*.006,y,z],[x+sign*.008,y,z],r*.49,wood?.wood??elm,8)
      }
    };
    m.diamond=(x,y,z,w,d,c)=>m.face([x-w,y,z],[x,y,z+d],[x+w,y,z],[x,y,z-d],c);
    return m;
  }
  // The stone surround, fireback, grate and ironwork share a single mesh.
  // Only the stack above the hood fades away with the roof.
  function fireplace(m,pot){
    const {box,roll,lathe,face,drum}=m;
    const pale=0xb19b7b,ash=0x433432,ox=0x6a392b;
    box(0,.046,0,1.196,.092,.816,0x64554a);
    for(let i=-1;i<=1;i++)box(i*.402,.121,0,.394,.065,.812,stone,0,i?1:.89);
    box(0,.646,-.296,1.05,1,.152,coal);
    box(0,1.135,-.039,1.05,.166,.658,ash);
    for(let i=0;i<7;i++)for(let j=0;j<4;j++){
      const x=(j-1.5)*.232+(i%2?.056:-.056);
      box(x,.213+i*.129,-.21,.218,.119,.051,ash,0,.7+.09*((i+j)%4),.29*max(0,1-i*.17));
    }
    for(const side of both){
      box(side*.453,.69,-.059,.184,1.094,.604,ash);
      for(let j=0;j<4;j++){
        box(side*.461,.224+j*.134,-.011,.196,.126,.719,j%2?stone:pale,0,.95-.08*(j%3));
      }
      box(side*.459,.685,0,.228,.062,.747,pale);
    }
    // A segmental arch surrounds the opening. Fill the spandrels up to
    // the mantel with dark masonry, leaving space for the hanging pot.
    for(let i=0;i<13;i++){
      const a=i*PI/13+.011,b=(i+1)*PI/13-.011,outer=i===6?.542:.508;
      const at=(t,r,z)=>[r*cos(t),.696+r*sin(t),z],front=i===6?.383:.357;
      const A=at(a,.354,front),B=at(b,.354,front),C=at(b,outer,front),D=at(a,outer,front);
      face(A,D,C,B,i===6?pale:i%2?0xad6342:brick,.8+.067*(i%5));
      face(D,at(a,outer,-.281),at(b,outer,-.281),C,ox);
      face(B,at(b,.354,-.281),at(a,.354,-.281),A,ash,.7,.16);
      const u=at(a-.011,.485,.298),v=at(b+.011,.485,.298);
      face(u,[u[0],1.231,u[2]],[v[0],1.231,v[2]],v,ox);
      if(i)face(at(a-.023,.354,.34),at(a-.023,.5,.34),at(a,.5,.34),at(a,.354,.34),ash);
    }
    box(0,1.246,0,1.19,.084,.788,walnut);
    box(0,1.313,0,1.14,.052,.73,oak);
    for(let i=0;i<4;i++){
      const y=1.397+.111*i,w=1.02-.151*i,n=i%2?2:3;
      box(0,y,0,w-.017,.114,.64-i*.051,ash);
      for(let j=0;j<n;j++)box(((j+.5)/n-.5)*w,y,0,w/n-.012,.101,.662-i*.051,j%2?ox:brick,0,.78+.057*((i+j)%4));
    }
    for(const side of both){
      box(.48*side,1.274,.395,.056,.119,.023,iron);
      box(.48*side,1.278,.411,.024,.026,.012,brass);
      box(.263*side,.224,.234,.032,.157,.036,iron);
      roll([.263*side,.226,-.125],[.263*side,.226,.24],.023,iron);
    }
    box(0,.235,.258,.598,.041,.039,iron);
    for(let j=-4;j<=4;j++){
      const x=j*.069;
      box(x,.177,.151,.059,.042+.021*cos(j*5),.14,ox,j*.41,.75,.94+.6*sin(j*4));
    }
    for(const k of [-1,1])roll([-.298,.255,k*.083+.052],[.298,.255,.052-k*.083],.048,coal,8,.11);
    // A wrought pot crane and brass hook suspend the cauldron over the coals.
    roll([-.38,.907,.127],[.167,.907,.127],.019,iron);
    roll([0,.892,.127],[0,.922,.127],.032,brass);
    if(!pot)return;
    for(const side of both){
      roll([0,.897,.127],[side*.208,.697,.127],.012,iron);
      box(side*.212,.679,.127,.049,.04,.038,steel);
    }
    lathe(0,.127,16,[[.456,0],[.468,.119],[.56,.211],[.672,.205],[.682,.223,steel],
      [.704,.221],[.707,.184,edge],[.651,.184]],iron);
    drum(.66,.006,.181,0x99482b,16,0,.127);
    for(let i=0;i<7;i++)box(.131*cos(i*4),.667,.127+.104*sin(i),.043,.021,.029,[0xe8902b,0x627332,0xc79979][i%3],i);
  }
  function flue(s,root,light){
    let revision=-1,stack,cover;
    const vent=s.obj.userData.flue={x:s.x,z:s.z,seed:s.x*2.017+s.z*5.71};
    return ()=>{
      if(revision!==RoofShape.revision){
        revision=RoofShape.revision;
        const next=RoofShape.flue(s);
        if(next.top!==cover?.top){
          const m=kit(light);
          chimneyMasonry(m.box,0,0,1.78,next.top);
          const mesh=m.mesh('Chimney');
          if(stack){root.remove(stack);stack.geometry.dispose();stack.material.dispose()}
          root.add(mesh);stack=mesh;vent.y=s.y+next.top+.11;
          renderer.shadowMap.needsUpdate=true;
        }
        cover=next;
      }
      const k=vent.strength=max(0,min(1,((cover.fade?.opacity??1)-.5)*2));
      stack.visible=k>0;stack.castShadow=k>.5;
      stack.material.opacity=k;stack.material.transparent=k<.999;stack.material.depthWrite=k>.95;
    };
  }
  function hearth(m,s,d){
    const {box,drum,lathe,beam,roll,polar}=m;
    if(s.type==='campfire'){
      drum(.002,.023,.445,coal,18);
      for(let i=0;i<13;i++){
        const a=i*tau/13,x=.47*sin(a),z=.47*cos(a),r=.114+.019*cos(14*a);
        lathe(x,z,6,[[-.019,.098],[.083,r],[.136+.034*sin(4*a),r*.69],[.157,0]],i%2?stone:0x746a63,a,0,.35);
        const u=.08+.235*((i*11)%13)/13;
        drum(.032,.026,.055,0x512216,6,u*sin(a),u*cos(a),.036,0,.84);
      }
      for(let i=0;i<6;i++){
        const a=i*tau/6+.2,pt=(r,h)=>polar(0,0,r,h,a);
        roll(pt(.385,.078),pt(.042,.32),.059,walnut,7);
        roll(pt(.244,.18),pt(.041,.321),.062,coal,7);
        roll(pt(.184,.222),pt(.161,.239),.064,0x63311b,7,.55)
      }
      if(!d.pot)return;
      for(let i=0;i<3;i++)roll(polar(0,0,.536,.012,i*tau/3+.9),polar(0,0,.019,1.41,i*tau/3+.9),.028,iron);
      for(let j=0;j<4;j++)drum(1.25+j*.029,.023,.064,j===1?brass:bark);
      roll([0,1.27,0],[0,.993,0],.012,iron,6);
      for(const side of both)beam([0,1,0],[side*.245,.7,0],.023,steel);
      lathe(0,0,16,[[.419,0],[.443,.156],[.564,.25],[.69,.238],[.717,.219],[.72,.253,steel],[.751,.254],[.755,.219,edge],[.685,.215]],iron);
      drum(.697,.005,.215,0x9b5530,16);
      for(let i=0;i<10;i++)box(.152*cos(i*4),.708,.119*sin(i),.048,.025,.035,[0xec9328,0x647233,0xe0c89c][i%3],i);
      return;
    }
    const kiln=s.type==='brick_kiln';
    if(kiln){
      lathe(0,0,20,[[0,.755],[.36,.792],[.57,.749],[.81,.637],[1.075,.446],[1.19,.195]],0xa75d3a,.12,0,.19);
      m.masonry(.005,.34,.819,.818,stone,16);
      for(const y of [.39,.64,.89,1.08]){const r=y===.39?.8:y===.64?.727:y===.89?.596:.46;drum(y,.04,r,0x894329,20,0,0,r-.014)}
    }else{
      box(0,.475,0,1.202,.95,1.202,0x5e3b35);
      for(let row=0;row<5;row++)for(let k=0;k<4;k++)for(let j=0;j<4;j++){
        const a=k*PI/2,x=.313*(j-1.5),z=.59;
        box(x*cos(a)+z*sin(a),.099+row*.194,z*cos(a)-x*sin(a),.302,.185,.084,brick,a,.72+((j*5+row*3+k)%7)*.07);
      }
      box(0,1,0,1.323,.108,1.323,iron);
      box(0,1.078,0,1.235,.064,1.235,steel);
      m.masonry(1.107,.49,.6,.303,brick,12);
      for(const x of both)for(const z of both){
        box(.594*x,.48,.596*z,.112,.96,.109,iron);
        for(let i=0;i<3;i++)box(.595*x,.183+i*.3,.652*z,.034,.034,.018,brass)
      }
    }
    const base=kiln?1.158:1.562,h=kiln?1.66:2.32;
    lathe(0,0,12,[[base,.248],[base+.08,.248],[base+.089,.201,brass],[h-.129,.182,kiln?brick:iron],
      [h-.113,.226,steel],[h-.068,.226],[h-.066,.214,brass],[h,.219,iron],[h,.154,stone],[h-.16,.151,coal],[h-.16,0,coal]],iron);
    const front=kiln?.82:.644;
    box(0,.11,front,.89,.098,.282,stone);
    box(0,.31,front,.49,.39,.047,coal);
    roll([0,.491,front-.019],[0,.491,front+.024],.245,coal,14);
    for(const sign of both)for(let i=0;i<2;i++)box(sign*.303,.234+.166*i,front-.043,.136,.16,.264,stone);
    for(let i=0;i<9;i++){
      const a=i*PI/9,b=(i+1)*PI/9,point=(t,r,z)=>[r*cos(t),.491+r*sin(t),front+z];
      const r=i===4?.416:.375,t=a+.017,u=b-.017;
      const A=point(t,.234,.094),B=point(u,.234,.094),C=point(u,r,.094),D=point(t,r,.094);
      m.face(A,D,C,B,i===4?cut:stone,.78+i%4*.09);
      m.face(D,point(t,r,-.179),point(u,r,-.179),C,stone);
      m.face(B,point(u,.234,-.13),point(t,.234,-.13),A,coal)
    }
    const z=front+.034;
    box(0,.319,z,.433,.33,.012,0x281913,0,1,.82);
    roll([0,.473,z-.005],[0,.473,z+.009],.215,0x281913,12,.82);
    for(let i=0;i<7;i++){
      const x=(i-3)*.064;
      box(x,.214,z+.033,.061,.078+.052*sin(i*3.5),.073,0x491c0c,i*.3,.8,1.87);
      box(x,.364,z+.083,.017,.39-.009*i,.023,iron);
    }
    box(0,.488,z+.085,.446,.031,.029,steel)
  }
  function stand(m,w,d,h,n,legs=.084){
    m.board(0,h-.04,0,w,.08,d,elm,n);
    for(const sd of both){
      const x=(w*.5-.068)*sd,z=(d*.5-.06)*sd;
      m.box(0,h-.12,z,w-.084,.089,.063,walnut);
      m.box(x,h-.121,0,.061,.086,d-.082,bark);
      if(h>.7)m.box(0,.213,z,w-.121,.068,.051,oak);
      for(const side of both){
        m.box(x,h*.5-.04,side*z,legs,h-.071,legs,oak);
        m.box(x,.043,side*z,legs+.017,.084,legs+.017,iron);
        m.box(x,h-.161,side*z,legs+.012,.023,legs+.012,brass)
      }
    }
  }
  // Heavy, iron-shod benches. A red sword cloth and blue fitting apron
  // distinguish the two specialisms even from straight overhead.
  function outfitter(m,armor){
    const {box,board,roll,drum,lathe,tri,face,beam}=m;
    stand(m,1.85,.90,.90,5,.109);
    board(0,.248,0,1.63,.04,.652,bark,4);
    for(const side of both){
      box(side*.87,.864,0,.052,.085,.911,iron);
      for(const end of both)drum(.908,.008,.014,brass,6,side*.87,end*.368);
      beam([side*.811,.339,-.357],[side*.419,.774,-.357],.082,bark);
    }
    const thread=armor?gold:0xf2bf77,cloth=armor?blue:wool;
    box(0,.907,.063,1.415,.012,.643,cloth);
    for(const side of both)box(0,.915,.063+side*.29,1.37,.004,.011,thread);
    for(let i=0;i<3;i++){
      const z=(i-1)*.2,y=.353;
      if(armor){
        // Rolls of lining fur, tied with leather thongs.
        const c=[flax,walnut,0xb67846][i];
        roll([-.71,y,z],[.2+i*.192,y,z],.095,c,10);
        for(const x of [-.5,.106])roll([x,y,z],[x+.046,y,z],.101,i===1?cut:bark,10);
      }else{
        roll([-.786,y-.043,z],[.718+i*.04,y-.043,z],.042,i===1?cut:oak);
        roll([-.742,y-.043,z],[-.418,y-.043,z],.049,walnut);
        roll([-.47,y-.043,z],[-.437,y-.043,z],.052,brass);
      }
    }
    if(armor){
      // A flared breastplate around the fitter's wooden form.
      const X=-.347,Z=-.023;
      drum(.915,.044,.201,walnut,12,X,Z);
      drum(.955,.441,.067,oak,9,X,Z);
      const rows=[[1.004,.237,.146,iron],[1.03,.227,.142,brass],[1.077,.199,.129,steel],
        [1.119,.192,.127,iron],[1.276,.245,.174,steel],[1.367,.243,.166,edge],
        [1.426,.194,.124,steel],[1.445,.103,.086,iron],[1.465,.106,.088,gold]];
      const point=([y,w,d],j)=>[X+w*sin(j*PI/6),y,Z+d*cos(j*PI/6)];
      for(let j=0;j<12;j++)for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i];
        face(point(a,j),point(a,j+1),point(b,j+1),point(b,j),b[3],j%3?.97:.82);
      }
      drum(1.442,.062,.079,cut,10,X,Z);
      for(const side of both){
        const x=X+side*.251;
        lathe(x,Z,9,[[1.273,.117],[1.291,.116,brass],[1.348,.109],[1.415,.06],[1.428,0,edge]],steel);
        roll([X+side*.117,1.411,Z+.091],[X+side*.074,1.325,Z+.164],.02,bark);
        box(X+side*.074,1.323,Z+.171,.032,.034,.021,gold,.18);
      }
      // Steel great helm, dark eye slit and central brass nasal.
      const x=.424,z=.109;
      lathe(x,z,14,[[.915,.161],[.936,.163,brass],[1.14,.18],[1.146,.175,edge],
        [1.152,.162,iron],[1.181,.162,coal],[1.184,.18],[1.212,.179,brass],
        [1.278,.166],[1.29,.153,edge],[1.29,0]],steel);
      for(let i=-2;i<=2;i++)if(i)for(let j=0;j<2;j++)
        box(x+.173*sin(i*.32),1.013+j*.052,z+.173*cos(i*.32),.017,.036,.013,coal,.32*i);
      box(x,1.086,z+.17,.035,.286,.027,brass);
      box(x,1.295,z,.028,.011,.301,brass);
      // Awl, thread spool and mallet.
      drum(.913,.146,.058,flax,8,.718,-.204);
      for(const y of [.905,1.057])drum(y,.016,.074,bark,8,.718,-.204);
      roll([.12,.926,-.137],[.447,.926,-.169],.012,steel);
      roll([.08,.93,-.132],[.224,.93,-.147],.023,walnut);
      roll([-.653,.941,.279],[-.187,.941,.212],.022,oak);
      roll([-.178,.969,.108],[-.148,.969,.318],.056,cut);
    }else{
      // Grinding wheel with an iron crank, a rack of axe handles, and
      // a double-bevelled blade set out on the cloth for assembly.
      const x=.565,y=1.18,z=-.13;
      for(const side of both){
        const X=x+side*.103;
        for(const end of both)beam([X,.902,z+.165*end],[X,y,z],.056,bark);
        box(X,y,z,.079,.079,.122,iron);
      }
      roll([x-.064,y,z],[x+.064,y,z],.247,stone,18);
      roll([x-.174,y,z],[x+.229,y,z],.037,iron,10);
      for(const side of both)roll([x+side*.065,y,z],[x+side*.077,y,z],.091,brass,12);
      beam([x+.205,y,z],[x+.205,y+.122,z+.078],.034,steel);
      roll([x+.188,y+.122,z+.078],[x+.317,y+.122,z+.078],.025,walnut);
      for(const X of [-.721,.138])box(X,1.168,-.361,.066,.565,.072,bark);
      for(let j=0;j<3;j++){
        const Y=1.012+j*.158;
        for(const X of [-.721,.138])box(X,Y,-.293,.036,.034,.128,brass);
        roll([-.839,Y+.043,-.279],[.253,Y+.043,-.279],.032,j===1?elm:cut);
        roll([-.769,Y+.043,-.279],[-.526,Y+.043,-.279],.039,walnut);
        roll([.216,Y+.043,-.279],[.27,Y+.043,-.279],.037,iron);
      }
      const Z=.174,guard=-.41;
      roll([-.758,.952,Z],[guard,.952,Z],.034,walnut);
      for(let j=0;j<5;j++)roll([-.71+j*.055,.952,Z],[-.698+j*.055,.952,Z],.037,bark);
      roll([-.813,.965,Z],[-.735,.965,Z],.054,brass);
      box(guard,.952,Z,.056,.065,.393,brass);
      for(const side of both){
        box(guard+.02,.954,Z+side*.194,.078,.069,.052,gold,.32*side);
        const a=[guard,.964,Z],b=[guard,.933,Z+side*.098],c=[.531,.932,Z+side*.067],d=[.531,.955,Z];
        face(a,b,c,d,side===1?edge:steel);
        tri(c,d,[.826,.941,Z],side===1?edge:steel);
      }
      roll([guard,.965,Z],[.531,.956,Z],.008,edge,5);
      m.diamond(guard,.987,Z,.049,.058,gold);
    }
  }
  function workshop(m,s,d,parts){
    const {box,drum,roll,beam,board,lathe}=m;
    if(s.type==='crafting_table'){
      stand(m,1.25,.72,.86,5);
      board(0,.242,0,1.09,.031,.49,oak,3);
      for(let i=0;i<3;i++)box(-.12,.293+i*.053,0,.62+.06*i,.048,.19,elm,.055*i);
      box(-.26,.865,.02,.595,.012,.444,blue,.13);
      box(-.24,.877,.017,.428,.008,.321,flax,.06);
      for(let i=0;i<4;i++)box(-.31,.884,-.082+i*.044,.198-.015*i,.005,.006,walnut,.06);
      for(let i=0;i<2;i++)box(-.124,.884,.02,.013,.006,.189,oak,i?.62:-.57);
      roll([.065,.9,.275],[.373,.9,.018],.021,bark);
      box(.358,.907,.032,.25,.078,.083,iron,-.753);
      box(.425,.907,.094,.071,.084,.092,steel,-.753);
      drum(.862,.167,.075,brass,9,.441,-.192);
      for(let i=0;i<5;i++)beam([.437,.995,-.188],[.43+.079*cos(i*2.3),1.127+.086*sin(i),-.2+.061*sin(i*2.3)],.018,i%2?iron:cut);
      for(let i=0;i<3;i++)drum(.864+.028*i,.023,.071,cut,12,-.48,-.209);
    }else if(s.type==='anvil'){
      lathe(0,0,14,[[.001,.342],[.52,.3],[.537,.284,cut],[.537,0,cut]],bark,.02,0,.32);
      for(const y of [.089,.404]){
        const r=.36-.082*y;
        drum(y,.049,r,iron,14,0,0,r-.006);
        for(let j=0;j<10;j++)box(...m.polar(0,0,r,y+.025,j*tau/10),.023,.022,.022,brass,j*tau/10)
      }
      box(0,.582,0,.43,.084,.324,iron);
      beam([0,.581,0],[0,.692,0],.369,steel,.27,.52);
      beam([0,.672,0],[0,.762,0],.213,iron,.176,1.74);
      box(-.034,.763,0,.562,.109,.223,iron);
      box(-.026,.826,0,.591,.034,.242,edge);
      box(-.241,.844,0,.046,.004,.046,coal);
      for(let i=0;i<7;i++)roll([.258+i*.045,.78,0],[.304+i*.045,.78,0],.101-.013*i,i===6?edge:steel,10);
      roll([-.18,.862,.056],[.119,.866,-.051],.022,bark,8);
      box(.103,.898,-.033,.103,.096,.238,steel,.28);
      box(.132,.898,.063,.119,.098,.047,iron,.28)
    }else if(s.type==='smoke_rack'||s.type==='sawhorse'){
      const rack=s.type==='smoke_rack',y=rack?1.39:.918;
      for(const side of both){
        const x=.521*side;
        for(const end of both)roll([x,.003,end*.278],[x,y+.094,-end*.066],rack?.032:.049,bark);
        for(let i=0;i<3;i++)drum(y-.16+.029*i,.023,.084,cut,8,x);
        box(x,.297,0,.059,.06,.464,oak);
      }
      box(0,y-.07,0,1.36,.096,.105,oak);
      if(rack){
        roll([-.545,.793,0],[.545,.793,0],.031,elm);
        for(let i=0;i<8;i++){
          const x=i%4*.23-.341,ty=i<4?1.32:.801;
          roll([x,ty,0],[x,ty-.144,0],.011,iron,5);
          lathe(x,0,6,[[ty-.357,.016],[ty-.332,.059],[ty-.239,.086],[ty-.177,.073],[ty-.142,.045,cut],[ty-.084,.017]],i%2?wool:0x893821,i,0,.33)
        }
      }else if(d.log){
        m.log(1.04,0,1.49,.154,SH.WOODS?.[d.log]);
        const blade=kit({value:0});
        blade.box(0,.012,0,.018,.139,.622,steel);
        for(let j=0;j<20;j++)blade.tri([0,-.047,-.304+j*.03],[0,-.081,-.302+j*.03],[0,-.047,-.275+j*.03],edge);
        blade.box(0,.043,.321,.051,.205,.06,walnut);
        parts.tool=blade.mesh('Frame saw');parts.tool.position.set(.189,1.202,0)
      }
    }else{
      stand(m,1.8,.8,.895,5,.103);
      box(.094,.896,.003,.322,.012,.176,iron);
      for(const sd of both)box(0,.137,.322*sd,1.63,.09,.069,walnut);
      box(0,.596,-.317,1.69,.079,.068,oak);
      box(.094,.639,.196,.081,.532,.064,iron);
      roll([.094,.665,-.346],[.094,.665,.408],.047,iron);
      box(0,.939,-.26,1.437,.076,.207,cut);
      const blade=kit({value:0});
      blade.roll([0,0,-.014],[0,0,.014],.348,steel,28);
      for(let j=0;j<28;j++){
        const q=(k,r)=>[r*sin(k*tau/28),r*cos(k*tau/28),0];
        blade.tri(q(j,.338),q(j+.89,.39),q(j+1,.338),edge);
        if(j%4===0)blade.beam(q(j,.104).map((a,i)=>i===2?.015:a),q(j,.296).map((a,i)=>i===2?.015:a),.013,edge,.009)
      }
      blade.roll([0,0,-.029],[0,0,.034],.089,iron);
      blade.roll([0,0,.034],[0,0,.049],.048,brass);
      parts.blade=blade.mesh('Treadle saw');parts.blade.position.set(.094,.949,0);
      const hub=kit({value:0});
      hub.roll([0,0,-.018],[0,0,.021],.275,walnut,20);
      hub.roll([0,0,.019],[0,0,.027],.243,iron,20);
      for(let j=0;j<8;j++)hub.beam([0,0,.032],[.261*sin(j*PI/4),.261*cos(j*PI/4),.032],.037,elm,.04);
      hub.roll([0,0,.04],[0,0,.077],.078,brass);
      hub.roll([.137,0,.025],[.137,0,.107],.026,steel);
      parts.hub=hub.mesh('Flywheel');parts.hub.position.set(.094,.367,.34);
      for(const side of both)beam([.094+side*.267,.359,.345],[.094+side*.054,.807,.345],.022,coal,.038)
    }
  }
  // All moving assemblies are baked separately. Work, fuel and hitch updates
  // only change transforms and visibility, never the whole building.
  function wheel(m,r,n,width,teeth=false){
    const xy=(j,R,z)=>[sin(j*tau/n)*R,cos(j*tau/n)*R,z];
    m.roll([0,0,-width],[0,0,width],r*.205,oak,10);
    m.roll([0,0,-width-.015],[0,0,width+.015],r*.128,brass,9);
    for(let i=0;i<n;i++){
      if(!(i%2))m.beam(xy(i,.03,0),xy(i,.92*r,0),.12*r,elm,width);
      m.beam(xy(i,r*.86,0),xy(i+1,r*.86,0),width*1.25,walnut,.17*r);
      m.beam(xy(i,r*.82,width*.66),xy(i+1,r*.82,width*.66),.03,cut,.04);
      if(teeth)m.beam(xy(i,r*.86,0),xy(i,r*1.055,0),width,iron,.13*r);
    }
  }
  function windTower(m,rotor){
    m.masonry(-.21,1.65,1.48,1.32,0xbba382,16);
    m.lathe(0,0,12,[[1.4,1.34],[1.57,1.3],[4.64,.93],[4.75,1.05]],0xe3cea7,0,0,.12);
    for(let j=0;j<12;j++){
      const p=(i,r,y)=>m.polar(0,0,r,y,i*tau/12);
      m.beam(p(j,1.33,1.45),p(j,.95,4.68),.096,walnut);
      m.beam(p(j,1.34,1.52),p(j+1,1.18,3.00),.074,oak);
      m.beam(p(j,1.22,2.72),p(j,1.63,3.15),.105,bark);
      m.beam(p(j,1.65,3.13),p(j+1,1.65,3.13),.079,walnut);
      m.beam(p(j,1.62,3.63),p(j+1,1.62,3.63),.059,elm);
      m.beam(p(j,1.62,3.16),p(j,1.62,3.7),.071,oak);
    }
    m.drum(3.05,.105,1.66,bark,12);
    m.ports(4.06,1.04,.56,.32,6,elm,0);
    m.lathe(0,0,12,[[4.51,.99],[4.61,1.16],[4.83,1.16,oak],[4.9,1.23,walnut]],iron);
    for(let i=0;i<5;i++)m.drum(4.88+.22*i,.245,1.32-i*.238,i%2?0x804331:0xa15334,12,0,0,1.01-i*.238);
    m.drum(5.91,.33,.104,brass,8,0,0,.018);
    m.box(0,.73,1.445,.84,1.46,.11,walnut);
    for(let j=-2;j<=2;j++)m.box(j*.133,.677,1.51,.125,1.33,.042,oak,0,.86+(j+2)*.065);
    for(const y of [.31,1.08])m.box(0,y,1.543,.682,.075,.041,iron);
    m.box(.22,.689,1.566,.075,.086,.05,brass);
    // The windshaft and sail stocks turn together on the tower's cap.
    rotor.roll([0,0,-1.24],[0,0,1.95],.147,walnut);
    rotor.roll([0,0,1.65],[0,0,2.06],.268,iron);
    rotor.roll([0,0,2.06],[0,0,2.12],.174,brass);
    for(let j=0;j<4;j++){
      const a=j*PI/2,point=(l,d,h=0)=>[cos(a)*l-sin(a)*d,sin(a)*l+cos(a)*d,1.86-.166*d+h];
      rotor.beam(point(.1,0),point(2.985,0),.125,oak,.124,.58);
      rotor.beam(point(.72,.547),point(2.93,.685),.045,bark);
      for(let i=0;i<=8;i++){
        const l=.727+i*.272,edge=.54+i*.018;
        rotor.beam(point(l,-.16),point(l,edge+.041),.041,elm);
        if(i<8){
          rotor.face(point(l,.043,.035),point(l+.272,.043,.035),point(l+.272,edge+.018,.035),point(l,edge,.035),
            i===0||i===7?wool:flax,i%2?.94:1);
          rotor.face(point(l,edge-.061,.04),point(l+.272,edge-.043,.04),point(l+.272,edge+.018,.04),point(l,edge,.04),brass);
        }
      }
    }
  }
  function riverWheel(m,rotor,y){
    m.board(0,.074,0,1.5,.15,1.42,bark,6);
    for(const sd of both){
      m.box(.613*sd,.257,0,.117,.45,1.29,oak);
      m.beam([sd*.617,.22,.434],[sd*.103,y,.93],.148,elm);
      for(const z of [-.63,.63])m.box(sd*.617,.302,z,.164,.601,.15,iron);
    }
    m.roll([0,y,-.49],[0,y,3.2],.131,walnut,10);
    m.box(0,.42,0,.583,.65,.615,oak);
    for(const z of [1.79,3.015]){
      m.box(0,(y-1.72)/2,z,.246,y+1.93,.235,bark);
      m.roll([0,y,z-.123],[0,y,z+.123],.204,iron,10);
    }
    m.roll([0,y,3.183],[0,y,3.254],.127,brass);
    // Two rims, staggered iron bolts and radial paddles. The lower blades dip into the river.
    const p=(j,r,z)=>[sin(j*PI/8)*r,cos(j*PI/8)*r,z];
    rotor.roll([0,0,-.507],[0,0,.507],.252,oak,12);
    for(let i=0;i<16;i++){
      for(const side of both){
        const z=side*.383;
        if(!(i%2))rotor.beam(p(i,.1,z),p(i,1.14,z),.1,elm,.106);
        rotor.beam(p(i,1.082,z),p(i+1,1.082,z),.116,walnut,.168);
        rotor.beam(p(i,1.09,z*1.17),p(i+1,1.09,z*1.17),.029,iron,.096);
        rotor.roll(p(i,1.09,z*1.16),p(i,1.09,z*1.25),.037,brass,6);
      }
      for(let j=0;j<3;j++){
        const a=i+.055+j*.067,r=1.15+j*.085;
        rotor.beam(p(a,r,-.462),p(a,r,.462),.088,i%2?oak:elm,.088);
      }
    }
  }
  function capstan(m,rotor,parts){
    m.drum(-.14,.167,2.61,0x856546,36);
    for(let j=0;j<40;j++){
      const p=(u,r,y)=>m.polar(0,0,r,y,u*tau/40);
      m.face(p(j,1.22,.03),p(j,2.14,.03),p(j+1,2.14,.03),p(j+1,1.22,.03),0x705235,.9+.088*(j%3));
      m.beam(p(j,2.53,.086),p(j+1,2.53,.086),.103,bark);
    }
    m.drum(.02,.233,.57,stone,12);
    m.lathe(0,0,10,[[.211,.48],[.337,.391],[.377,.284],[1.08,.247],[1.19,.291]],bark);
    for(const y of [.324,.526,.776,1.02])m.drum(y,.073,y<.4?.433:.31,iron,10);
    rotor.drum(1.084,.442,.24,oak,10);
    rotor.drum(1.516,.07,.268,brass,10);
    rotor.box(.543,1.285,.106,1.84,.131,.121,elm);
    rotor.beam([.089,1.495,0],[1.112,1.343,.089],.065,walnut);
    const yoke=kit({value:0});
    for(const sign of both){
      yoke.box(1.72+sign*.346,1.275,.083,.057,.081,.883,walnut);
      yoke.beam([1.72+sign*.342,1.301,.426],[1.72+sign*.211,1.635,.312],.061,iron);
      yoke.box(1.72+sign*.343,1.263,.274,.088,.107,.106,brass);
    }
    yoke.box(1.72,1.64,.31,.564,.073,.1,oak);
    for(const sign of both)yoke.box(1.72+sign*.209,1.64,.31,.048,.086,.116,brass);
    parts.yoke=yoke.mesh('Draught harness');
    // Resize around the animal at the height of the sweep, keeping the attachment fixed.
    parts.yoke.geometry.translate(-1.72,-1.28,0);
    parts.yoke.visible=false;
    // The feed and water troughs stay below the sweep of the arm.
    for(const side of both){
      m.box(side*.358,.125,.92,.636,.21,.395,walnut);
      for(const sign of both){
        m.box(side*.358,.273,.92+sign*.19,.642,.211,.054,oak);
        m.box(side*.358+sign*.3,.273,.92,.052,.211,.39,elm);
      }
      const trough=kit({value:0});
      trough.box(side*.358,0,.92,.54,.02,.328,side<0?cut:0x699da4);
      if(side<0)for(let i=0;i<9;i++)trough.box(-.559+i*.051,.01,.91,.049,.028,.295,0xd6b364,i*.056);
      parts[side<0?'grain':'water']=trough.mesh(side<0?'Draft animal feed':'Drinking water');
    }
  }
  // Free-standing line shaft bearings, capstan, pulleys and angle gear.
  // A gang of three blades on a common arbor rips four boards. The feed
  // axis is local +X. Leave the top open so the kerf reads from overhead.
  const bed=.91,arbor=1.645,pitch=.137,stockLength=1.62;
  function lumberMill(m,rotor,parts){
    const {box,beam,roll}=m;
    for(const side of both){
      const z=side*.612;
      // Mortised longitudinal rails, iron shoes and pegged A-frames.
      box(0,.68,z,4.18,.245,.172,oak);
      box(0,.824,z,4.215,.05,.19,walnut);
      box(0,.26,z,3.716,.133,.133,walnut);
      for(const x of [-1.79,0,1.79]){
        box(x,.04,z,.371,.175,.352,stone);
        box(x,.415,z,.193,.789,.196,bark);
        box(x,.164,z,.217,.11,.224,iron);
        box(x,.699,z,.233,.093,.218,steel);
        roll([x,.699,z],[x,.699,z+side*.147],.036,brass,6);
      }
      for(const end of both){
        beam([end*1.79,.235,z],[end*1.23,.663,z],.108,elm,.119);
        beam([end*.665,.766,z],[0,1.42,z],.127,elm,.149);
        box(end*2.021,.695,z,.1,.282,.193,iron);
        box(end*2.021,.837,z,.101,.038,.205,brass);
      }
      box(0,1.098,z,.227,.96,.214,walnut);
      box(0,1.485,z,.388,.081,.31,elm);
      box(0,arbor,z,.311,.265,.236,iron);
      box(0,arbor+.14,z,.338,.045,.257,brass);
      for(const end of both)m.drum(arbor+.155,.041,.038,steel,6,end*.119,z);
      roll([0,arbor,z-.155],[0,arbor,z+.155],.117,steel,12);
      roll([0,.42,z-.153],[0,.42,z+.153],.101,iron,12);
      // Infeed and delivery rollers flank the blade slot.
      for(let i=0;i<6;i++){
        const x=(.483+i*.286)*side;
        roll([x,.82,-.543],[x,.82,.543],.09,i%2?steel:iron,10);
        for(const a of both)roll([x,.82,a*.493],[x,.82,a*.54],.094,brass);
      }
      for(const x of [.89,1.8])box(side*x,.38,0,.119,.123,1.29,oak);
      // Axle and flanges on the outside of each bearing.
      rotor.roll([0,0,side*.74],[0,0,side*.919],.09,walnut,10);
      rotor.roll([0,0,side*.914],[0,0,side*.986],.069,brass,8);
    }
    roll([0,.42,-.765],[0,.42,.871],.067,steel,10);
    m.drum(.315,.205,.146,iron,10);
    rotor.roll([0,0,-.79],[0,0,.79],.075,iron,12);
    // Silver teeth, dark gullets and riveted hubs have distinct silhouettes
    // even when looking down along the faces of the saws.
    for(let i=-1;i<=1;i++){
      const z=i*pitch,n=22;
      rotor.roll([0,0,z-.016],[0,0,z+.016],.672,steel,n);
      rotor.roll([0,0,z-.022],[0,0,z+.022],.529,0x4d5361,n);
      rotor.roll([0,0,z-.041],[0,0,z+.041],.162,iron,12);
      rotor.roll([0,0,z-.055],[0,0,z+.055],.105,brass,10);
      for(let j=0;j<n;j++){
        const a=(j+i*.33)*tau/n;
        const at=(r,t,h)=>[r*cos(a+t),r*sin(a+t),z+h];
        for(const side of both){
          const h=side*.018;
          rotor.tri(at(.659,0,h),at(.749,.085,h),at(.659,.25,h),edge);
          if(!(j%4))rotor.beam(at(.242,.14,h*1.32),at(.447,.09,h*1.32),.022,steel,.006);
        }
        rotor.face(at(.659,0,-.018),at(.749,.085,-.018),at(.749,.085,.018),at(.659,0,.018),edge);
        rotor.face(at(.659,.25,-.018),at(.749,.085,-.018),at(.749,.085,.018),at(.659,.25,.018),iron);
      }
    }
    // A leather belt steps the line shaft up to the saw arbor.
    const hub=kit({value:0});
    wheel(hub,.385,16,.096);
    parts.hub=hub.mesh('Flywheel');parts.hub.position.set(0,.42,.864);
    rotor.roll([0,0,.798],[0,0,.924],.133,oak,14);
    for(const side of both){
      rotor.roll([0,0,.863+.057*side],[0,0,.863+.079*side],.155,iron,14);
      beam([side*.338,.489,.864],[side*.131,arbor+.024,.864],.113,0x35241e,.025);
    }
  }
  function millwork(m,type,parts,y){
    const rotor=kit({value:0}),p=kit({value:0});
    let x=0,h=.42,z=0;
    if(type==='lumber_mill'){
      lumberMill(m,rotor,parts);h=arbor;
    }else if(type==='windmill'){
      windTower(m,rotor);h=4.74;
    }else if(type==='waterwheel'){
      // The shaft runs out from the bank along the building's forward axis.
      h=SH.WL-y+1.22;z=2.4;riverWheel(m,rotor,h);
    }else if(type==='horse_mill'){
      h=0;capstan(m,rotor,parts);
    }else{
      m.board(0,.062,0,1.012,.13,.847,oak,5);
      for(const side of both){
        const q=side*.277;
        m.box(0,.279,q,.21,.32,.128,bark);
        for(const sign of both){
          m.beam([sign*.372,.117,q],[sign*.072,.407,q],.078,elm);
          m.box(sign*.372,.151,q,.11,.05,.132,iron);
        }
        m.roll([0,.42,q-.077],[0,.42,q+.077],.139,iron);
      }
      rotor.roll([0,0,-.49],[0,0,.504],.074,oak,8);
      for(const side of both)rotor.roll([0,0,side*.445],[0,0,side*.521],.086,brass);
      if(type==='hand_crank'){
        wheel(rotor,.31,12,.082);
        rotor.beam([0,0,.473],[0,.288,.473],.065,iron);
        rotor.roll([0,.288,.47],[0,.288,.758],.039,elm);
        rotor.roll([0,.288,.747],[0,.288,.803],.047,brass);
      }else if(type==='drive_shaft'){
        rotor.roll([0,0,-.192],[0,0,.192],.164,oak,8);
        for(let j=0;j<6;j++)rotor.box(.163*sin(j*PI/3),.163*cos(j*PI/3),0,.051,.051,.342,iron);
        for(const side of both)rotor.roll([0,0,side*.136],[0,0,side*.189],.194,steel,12);
      }else if(type==='gearbox'){
        wheel(rotor,.3,14,.088,true);
        m.beam([.34,.136,0],[.34,.697,0],.101,bark);
        m.roll([.326,.679,0],[.412,.679,0],.082,iron);
        wheel(p,.148,8,.071,true);
        parts.pinion=p.mesh('Pinion');parts.pinion.position.set(.342,.682,0);
      }else if(type==='belt_drive'){
        wheel(rotor,.286,12,.092);
        m.beam([-.07,.15,-.127],[.285,.963,-.127],.1,bark);
        m.roll([.284,.912,-.183],[.284,.912,.093],.057,iron);
        wheel(p,.179,10,.079);
        parts.pinion=p.mesh('Pulley');parts.pinion.position.set(.284,.912,0);
        m.beam([-.236,.509,0],[.135,1.001,0],.023,coal,.154);
        m.beam([.199,.259,0],[.405,.802,0],.023,coal,.154);
      }
    }
    parts.rotor=rotor.mesh('Mill rotor');
    parts.rotor.rotation.order='YXZ';
    parts.rotor.position.set(x,h,z);
  }
  function plankStack(m,d){
    m.board(0,.141,0,1.932,.09,1.096,oak,6);
    for(const sign of both){
      m.box(sign*.706,.048,0,.172,.099,1.118,bark);
      for(const end of both){
        m.box(sign*.823,.262,end*.52,.062,.532,.066,walnut);
        m.box(sign*.823,.472,end*.52,.079,.066,.084,iron);
      }
    }
    const B=SH.BUILDS.plank_pallet,step=SH.storeCap(B)/36;
    let count=0,index=0;
    for(const [id,n] of Object.entries(d.inv||{})){
      count+=n;
      const wood=SH.WOODS[id.replace(/^plank_/,'')]||SH.WOODS.oak;
      while(index<min(36,ceil(count/step))){
        const k=floor(index/4),z=(index%4-1.5)*.235;
        m.box(.027*sin(index*3),.219+k*.071,z,1.836,.063,.22,wood.wood,0,.86+.04*(index%5));
        index++;
      }
    }
  }
  // A link belongs to the low ID endpoint. Its local +Z is the actual axis
  // joining the two bearings, including the height change over sloping ground.
  function lineShaft(s,to){
    const sn=sin(s.rot),cs=cos(s.rot),dx=to.x-s.x,dz=to.z-s.z;
    const axis=new T.Vector3(dx*cs-dz*sn,0,dx*sn+dz*cs);
    const distance=axis.length();
    axis.normalize();
    // Take the drive out under the horse's track and raise it at the rim.
    const a=s.type==='horse_mill'?2.53:0,b=to.type==='horse_mill'?2.53:0;
    const start=axis.clone().multiplyScalar(a);start.y=.42;
    axis.multiplyScalar(distance-a-b);axis.y=to.y-s.y;
    const length=axis.length();
    const m=kit({value:0});
    m.roll([0,0,0],[0,0,length],.068,oak,8);
    m.box(0,.068,length*.5,.032,.014,length,cut);
    const n=ceil(length/1.65);
    for(let i=0;i<n;i++){
      const k=(i+.5)*length/n;
      m.roll([0,0,k-.083],[0,0,k+.083],.103,iron,8);
      m.box(.078,0,k,.091,.056,.054,brass);
    }
    const rod=m.mesh('Power link '+to.id);
    rod.position.copy(start);
    if(a||b){
      const box=kit({value:0});
      if(a)box.drum(-.05,.61,.176,iron,8,start.x,start.z);
      if(b)box.drum(axis.y-.05,.61,.176,iron,8,start.x+axis.x,start.z+axis.z);
      rod.bearing=box.mesh('Capstan bearing');
    }
    rod.linkId=to.id;
    rod.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize());
    return rod;
  }
  // Clip only the vertices beyond the teeth. Translating full-length
  // stock rather than stretching two meshes keeps knots and bark moving
  // with the grain. The same buffers are reused for every cut of a species.
  function millStock(root,wood,lane){
    const m=kit({value:0}),timber=SH.WOODS[wood]||SH.WOODS.oak,log=lane==null;
    if(log){
      m.log(0,0,stockLength,.302,timber);
      for(let i=0;i<9;i++){
        const a=(i+.5)*tau/9;
        for(let j=-1;j<=1;j++){
          const x=j*.531+.056*sin(11*i+j);
          m.box(x,.285*cos(a),.285*sin(a),.165+.114*cos(i+4*j),.012,.012,timber.bark,.047,.57);
        }
      }
    }else{
      m.box(0,0,0,stockLength,.278,.116,timber.wood,0,.95+.041*lane);
      for(const end of both)m.box(end*(stockLength*.5-.003),0,0,.009,.276,.114,timber.end);
      for(let i=0;i<3;i++)m.box(.16*cos(i+lane),.1395,(i-1)*.027,.971+.181*sin(i*6+lane),.002,.006,timber.end,.016);
    }
    const mesh=m.mesh(log?'Saw carriage':'Sawn plank '+(lane+1)),g=mesh.geometry;
    root.add(mesh);
    const a=g.attributes.position,x=a.array.slice();
    a.setUsage(T.DynamicDrawUsage);
    g.computeBoundingBox();
    const lo=g.boundingBox.min.x,hi=g.boundingBox.max.x;
    let previous;
    function position(center,y,z){
      mesh.position.set(center,y,z);
      const stop=max(lo,min(hi,-center));
      mesh.visible=log?stop>lo+.01:stop<hi-.01;
      if(!mesh.visible||stop===previous)return;
      previous=stop;
      for(let i=0;i<x.length;i+=3)a.array[i]=log?min(x[i],stop):max(x[i],stop);
      if(log)g.boundingBox.max.x=stop;else g.boundingBox.min.x=stop;
      a.needsUpdate=true;
    }
    return {mesh,wood,position}
  }
  function carriage(s,root,parts,remove){
    let pending,input,boards=[],previous,elapsed=0,phase=0,drive=0,turn=0,exit=.4;
    const chips=new T.InstancedMesh(new T.BoxGeometry(.038,.016,.024),
      new T.MeshLambertMaterial({color:0xe2b475}),21);
    const transform=new T.Object3D();
    chips.name='Sawdust';chips.visible=false;root.add(chips);
    function spray(active){
      const camera=G.camTarget;
      chips.visible=active&&camera&&(camera.x-s.x)**2+(camera.z-s.z)**2<26*26;
      if(!chips.visible)return;
      // Short ballistic arcs from the entering edge, bounded to one draw.
      for(let i=0;i<chips.count;i++){
        const t=((G.time*2.75+i*.618)%1)*.36;
        transform.position.set(-.62-t*(.52+.43*cos(i*3)),1.43+t*(1.04+.35*sin(i)-5*t),
          (i%3-1)*pitch+t*sin(i*7)*1.38);
        transform.rotation.set(17*t,i,22*t+i);
        transform.updateMatrix();chips.setMatrixAt(i,transform.matrix);
      }
      chips.instanceMatrix.needsUpdate=true
    }
    function update(p,h){
      const rate=p?.enabled?p.rate||0:0;
      drive+=(rate-drive)*(1-Math.exp(-8*h));
      turn=(turn+h*drive*5)%tau;
      parts.hub.rotation.z=-turn;
      parts.rotor.rotation.z=-turn*3;
      if(p!==previous){
        // The server commits the last log and may clear wood or move to a
        // new species immediately. Let those four boards finish independently.
        if(previous&&p?.cuts>previous.cuts&&p.prog<.16){
          pending=p.lastWood||previous.wood;exit=0;
        }
        elapsed=0;previous=p;
      }
      elapsed=min(.65,elapsed+h);
      const target=min(1,(p?.prog||0)+elapsed*rate/8);
      // Reconcile half-second snapshots without reversing the carriage on jitter.
      if(!h||!rate||Math.abs(target-phase)>.24)phase=target;
      else phase=max(phase,min(1,target+(phase+rate*h/8-target)*Math.exp(-11*h)));
      const center=(phase-.5)*2.56;
      const wood=p?.enabled&&(rate||p.prog)&&p.wood;
      if(wood&&input?.wood!==wood){
        if(input)remove(input.mesh);
        input=millStock(root,wood);
      }
      if(input){
        if(wood)input.position(center,bed+.298,0);
        else input.mesh.visible=false;
      }
      const head=center+stockLength/2;
      spray(!!wood&&rate>0&&head>-.59&&head<stockLength-.35);
      const finishing=exit<.4&&pending&&head<0;
      const output=finishing?pending:wood;
      if(output&&boards[0]?.wood!==output){
        for(const b of boards)remove(b.mesh);
        boards=Array.from({length:4},(_,i)=>millStock(root,output,i));
      }
      const t=finishing?exit/.4:0;
      const spread=finishing?1:max(0,min(1,(phase-.68)/.3));
      for(let i=0;i<boards.length;i++){
        const b=boards[i],k=i-1.5;
        if(!output){b.mesh.visible=false;continue}
        // Stay on the delivery rollers until the batch goes to storage.
        b.position(finishing?1.28+.41*t*t:center,bed+.145,k*(pitch+spread*.096));
      }
      exit+=h;
    }
    return {update,dispose(){chips.dispose()}}
  }
  function millMotion(s,root,parts){
    const links=new Map(),type=s.type,rotor=parts.rotor;
    let animal,travel=0,source,dirty=true;
    const saw=type==='lumber_mill'?carriage(s,root,parts,remove):null;
    function remove(obj){
      root.remove(obj);obj.geometry.dispose();obj.material.dispose()
    }
    function sync(p){
      dirty=false;source=p?.links;
      for(const [id,obj] of links)if(!source?.includes(id)||!Structs.map.get(id)?.built){
        if(obj.bearing)remove(obj.bearing);
        remove(obj);links.delete(id)
      }
      if(source)for(const id of source){
        if(id<=s.id||links.has(id))continue;
        const to=Structs.map.get(id);
        if(!to?.built){dirty=true;continue}
        const rod=lineShaft(s,to);links.set(id,rod);root.add(rod);
        if(rod.bearing)root.add(rod.bearing)
      }
    }
    function draft(p,h){
      const sp=p?.sp||'horse';
      if(animal&&(!p?.horse||animal.sp!==sp||animal.sex!==(p.sex||null))){
        animal.dispose();animal=null
      }
      parts.yoke.visible=!!p?.horse;
      parts.grain.visible=!!p?.feed;
      parts.water.visible=!!p?.water;
      parts.grain.position.y=.222+.128*(p?.feed||0)/12;
      parts.water.position.y=.222+.128*(p?.water||0)/6;
      if(!p?.horse)return;
      const r=s.rot-travel;
      rotor.rotation.y=parts.yoke.rotation.y=-travel;
      parts.yoke.position.set(1.72*cos(travel),1.28,1.72*sin(travel));
      const ox=sp==='cattle',bull=ox&&p.sex==='m';
      parts.yoke.scale.set(bull?1.41:ox?1.1:1,bull?1.4:ox ? .72 : 1,1);
      const x=s.x+1.72*cos(r),z=s.z-1.72*sin(r);
      if(!animal){
        animal=new Beast({sp,seed:s.id*7919,pos:new V3(x,0,z),yaw:r,sex:p.sex,ag:1});
        animal.inPen=true;
      }
      animal.pos.set(x,0,z);animal.gy=s.y+.035;animal.yaw=animal.rYaw=r;
      animal.netUpdate(h)
    }
    function update(h){
      const p=s.power;
      if(dirty||source!==p?.links)sync(p);
      let speed=p?.rate||0;
      if(type==='horse_mill'&&(!p?.horse||!p.working))speed=0;
      if(type==='hand_crank'&&!p?.operator&&!p?.working)speed=0;
      const step=h*speed;
      for(const rod of links.values()){
        const to=Structs.map.get(rod.linkId);
        if(!to?.built){sync(p);break}
        const rate=min(speed,to.power?.rate||0);
        if(rate)rod.rotateZ(4*h*rate);
      }
      if(saw)return saw.update(p,h);
      if(type==='horse_mill'){
        travel=(travel+step*(p?.sp==='cattle' ? .47 : .62))%tau;
        draft(p,h);
        return
      }
      if(type==='windmill'){
        const w=Weather.wind;
        if(w){
          const offset=angWrap(Math.atan2(-w.x,-w.z)-s.rot-rotor.rotation.y);
          rotor.rotation.y+=Math.max(-h*.67,Math.min(h*.67,offset))
        }
      }
      const rate=type==='windmill'?.73:type==='waterwheel'?.92:3.6;
      travel=(travel+step*rate)%tau;
      rotor.rotation.z=travel;
      if(parts.pinion)parts.pinion.rotation.z=travel*(type==='gearbox'?-1.75:1.6)
    }
    return {update,dispose(){animal?.dispose();saw?.dispose()}};
  }
  // Ghost meshes share geometry between placements. They use the same
  // millwright's plans as the detailed, separately animated assemblies.
  const plans=new Map();
  Structs.millPreview=type=>{
    if(!plans.has(type)){
      const m=kit({value:0}),parts={},root=new T.Group();
      if(type==='plank_pallet')plankStack(m,{});
      else if(type==='sawmill')workshop(m,{type},{},parts);
      else millwork(m,type,parts,SH.WL+.27);
      for(const mesh of [m.mesh(type),...Object.values(parts)]){
        mesh.material.dispose();mesh.material=GHOST_MAT;
        mesh.castShadow=mesh.receiveShadow=false;root.add(mesh)
      }
      plans.set(type,root);
    }
    return plans.get(type).clone()
  };
  function cabinet(m,s){
    const {box,beam,drum,lathe,board,diamond}=m;
    switch(s.type){
      case 'chair':
        stand(m,.46,.46,.484,3,.058);
        for(const sign of both)box(sign*.176,.742,-.192,.056,.541,.062,oak);
        for(let j=-1;j<=1;j++)box(j*.088,.726,-.19,.054,.414,.036,elm);
        box(0,.948,-.19,.45,.109,.079,walnut);box(0,.955,-.147,.327,.036,.009,brass);break;
      case 'bench':
        stand(m,1.301,.354,.49,3);box(0,.181,0,1.223,.089,.045,bark);
        for(const sign of both)box(.568*sign,.095,0,.102,.055,.378,oak);
        break;
      case 'stool':
        for(let i=0;i<3;i++){
          const p=(r,h)=>m.polar(0,0,r,h,i*tau/3);
          beam(p(.177,0),p(.099,.447),.066,bark);
          beam(p(.149,.183),m.polar(0,0,.149,.183,(i+1)*tau/3),.034,oak)
        }
        lathe(0,0,12,[[.411,0],[.411,.197],[.428,.216],[.484,.216],[.5,.19,cut],[.5,0,elm]],oak);
        break;
      case 'table':
        stand(m,1.25,.819,.8,6);box(-.132,.803,0,.271,.009,.84,blue);
        for(const sign of both)box(-.132+.096*sign,.809,0,.014,.006,.822,brass);
        diamond(-.132,.813,0,.077,.234,flax);diamond(-.132,.815,0,.048,.144,wool);break;
      case 'nightstand':
        stand(m,.46,.405,.564,3,.047);box(0,.377,0,.396,.233,.348,bark);
        box(0,.355,.185,.343,.15,.022,elm);box(0,.358,.208,.102,.032,.036,brass);
        board(0,.122,0,.406,.037,.366,oak,3);
        drum(.564,.022,.084,brass,10,.087,0);drum(.584,.119,.034,flax,8,.087,0);
        lathe(.087,0,6,[[.703,0],[.719,.017],[.769,0]],0xffd984,0,.8);break;
      case 'bookshelf':case 'wardrobe':{
        const library=s.type==='bookshelf',height=library?1.806:1.904,D=library?.372:.552;
        box(0,height*.5,-D*.5+.02,.899,height-.08,.04,walnut);
        for(const sign of both){
          box(sign*.431,height*.5,0,.069,height-.046,D,oak);
          box(sign*.439,height*.5,D*.5,.026,height-.046,.027,cut);
          box(0,height*.5+sign*(height*.5-.042),0,.971,.084,D+.028,walnut);
          box(0,height*.5+sign*(height*.5-.088),0,.943,.033,D+.032,cut)
        }
        if(library){
          const colors=[wool,0x3b6462,0x915024,0x53314c,0x273753,0x6b6631];
          for(let i=0;i<4;i++){
            const y=.115+i*.413;
            box(0,y,0,.829,.036,D-.022,bark);
            box(0,y,.176,.841,.032,.02,elm);
            for(let j=0;j<8;j++){
              if(i===1&&j<3||i===2&&j>5)continue;
              const x=.096*(j-3.5),h=.21+((i*3+j*4)%7)*.024,z=.013+.021*sin(i*2+j);
              box(x,y+.018+h*.5,z,.083,h,.229,colors[(i*3+j*5)%6]);
              box(x,y+.019+h,z-.003,.069,.007,.199,flax);
              for(const f of [.21,.84])box(x,y+.018+h*f,z+.115,.081,.015,.006,brass);
            }
            if(i===1||i===2)lathe(i===1?-.23:.284,0,9,[[y+.021,.059],[y+.12,.091],[y+.152,.041],[y+.207,.041],[y+.218,.052,brass],[y+.219,0,coal]],i===2?blue:brick)
          }
        }else{
          for(const sign of both){
            box(.198*sign,.942,.222,.385,1.763,.068,walnut);
            for(let i=0;i<4;i++)box((.056+i*.092)*sign,.949,.26,.087,1.635,.025,oak,0,.857+i*.083);
            for(const y of [.179,.91,1.72])box(.198*sign,y,.278,.379,.066,.034,bark);
            for(const y of [.268,1.57])box(.344*sign,y,.293,.142,.039,.028,iron);
            box(.063*sign,.985,.305,.032,.146,.035,brass)
          }
          box(0,1.786,.291,.76,.017,.012,brass)
        }break;
      }
      case 'bed':{
        for(const sign of both){
          box(.458*sign,.195,0,.082,.198,2.063,oak);
          box(.458*sign,.19,0,.087,.023,2.064,brass);
          for(const end of both){
            const h=end>0?.701:.421;
            box(.451*sign,h*.5,1.009*end,.088,h,.097,bark);
            drum(h,.041,.072,brass,8,.451*sign,1.009*end)
          }
        }
        board(0,.263,0,.899,.064,1.978,elm,11);
        box(0,.192,-1.01,.872,.235,.069,oak);
        for(let i=-3;i<=3;i++)box(i*.115,.397,1.017,.109,.458,.052,elm);
        box(0,.603,1.001,.82,.089,.082,walnut);
        box(0,.346,-.018,.919,.143,1.922,flax);
        // Turned-down quilt, furrowed linen and folded pillow.
        for(let j=0;j<14;j++){
          const X=i=>-.486+.972*i/14,Y=i=>.494+.008*sin(i*4)-.044*(Math.abs(i-7)/7)**4;
          const point=(i,z)=>[X(i),Y(i)+.011*cos(i*1.3+z*7),z];
          const Z=[-.99,-.921,-.903,-.838,-.817,-.759,-.728,.011,.067,.093,.209,.262];
          const bands=[wool,flax,blue,brass,blue,flax,wool,blue,brass,blue,flax];
          for(let k=0;k<bands.length;k++)m.face(point(j,Z[k]),point(j,Z[k+1]),point(j+1,Z[k+1]),point(j+1,Z[k]),bands[k],.867+.084*cos(j*1.3));
          m.face(point(j,-.99),point(j+1,-.99),[X(j+1),.288,-.99],[X(j),.288,-.99],wool);
          m.face(point(j,.262),point(j+1,.262),[X(j+1),.412,.262],[X(j),.412,.262],flax)
        }
        for(const sign of both)box(.482*sign,.396,-.366,.019,.118,1.238,wool);
        box(0,.468,.763,.593,.096,.304,0xe9dabc);box(0,.52,.761,.498,.037,.239,0xf2e2c8);
        break;
      }
      case 'rug':
        box(0,.01,0,1.594,.014,1.091,wool);box(0,.018,0,1.495,.005,.997,brass);
        box(0,.021,0,1.439,.006,.94,blue);box(0,.024,0,1.263,.006,.758,flax);box(0,.027,0,1.224,.007,.721,wool);
        for(let i=-1;i<=1;i++){
          diamond(i*.398,.032,0,.231,.335,brass);
          diamond(i*.398,.034,0,.168,.252,blue);
          diamond(i*.398,.036,0,.078,.117,flax)
        }
        for(const sign of both){
          for(let j=-9;j<=9;j++)box(sign*.817,.011,j*.054,.09,.011,.027,flax,.057*sin(j));
          for(let j=-6;j<=6;j++)diamond(j*.101,.026,sign*.42,.019,.028,cut);
        }break;
    }
  }
  function storage(m,s,d){
    const {box,lathe,drum,board,beam}=m,B=SH.BUILDS[s.type];
    const n=d.inv?SH.storeUsed(B,d.inv):0,amount=n/max(1,SH.storeCap(B));
    if(s.type==='stick_barrel'){
      lathe(0,0,14,[[.003,.31],[.435,.359],[.927,.332],[.954,.334],[.958,.286,cut],[.107,.265,walnut],[.107,0]],oak,0,0,.29);
      for(const [y,r] of [[.066,.334],[.168,.35],[.672,.365],[.891,.348]])lathe(0,0,14,[[y,r-.019],[y+.007,r],[y+.052,r],[y+.06,r-.021,steel]],iron);
      for(let i=0;i<ceil(amount*14);i++){
        const a=i*2.4,rad=.114+.064*(i%3);
        beam(m.polar(0,0,rad*.72,.108,a),m.polar(0,0,rad*1.155,1.14+.122*sin(i*5)+i%3*.076,a),.058,i%2?bark:elm,.057,.726)
      }
    }else if(s.type==='chest'){
      box(0,.248,0,.94,.414,.533,walnut);
      for(const side of both){
        for(let i=0;i<4;i++)box(0,.099+i*.091,.269*side,.932,.086,.021,oak,0,.77+.095*i);
        box(.461*side,.242,0,.044,.416,.584,iron);
        for(let j=0;j<3;j++)box(.494*side,.201+j*.043,0,.024,.026,.114,brass)
      }
      for(let j=0;j<10;j++){
        const p=(i,x,r=.291)=>[x,.433+.184*sin(PI*i/10),r*cos(PI*i/10)];
        m.face(p(j,-.47),p(j,.47),p(j+1,.47),p(j+1,-.47),elm,.76+.074*(j%4));
        for(const sign of both){
          const x=sign*.463;
          m.tri([x,.433,0],p(j,x),p(j+1,x),bark);
          const q=(i,X)=>[X,p(i,X)[1]+.01,p(i,X,.298)[2]];
          m.face(q(j,x),q(j,x-sign*.067),q(j+1,x-sign*.067),q(j+1,x),iron)
        }
      }
      for(const sign of both){
        for(const y of [.094,.398])box(0,y,.286*sign,.966,.046,.028,iron);
        for(const x of both)for(const y of [.101,.399])box(.431*x,y,.303*sign,.029,.027,.011,brass)
      }
      box(0,.372,.312,.139,.152,.034,brass);box(0,.376,.336,.028,.056,.017,coal);
    }else{
      const stoneBox=s.type==='rock_box',logs=s.type==='log_pallet';
      const w=stoneBox?.901:logs?1.8:1.3,z=stoneBox?.901:logs?1.2:1,h=logs?.481:stoneBox?.54:.67;
      board(0,.062,0,w,.122,z,elm,6);
      for(const side of both){
        for(let j=0;j<3;j++)box(side*(w-.064)*.5,.122+(j+.5)*(h-.122)/3,0,.064,(h-.122)/3-.013,z,oak);
        for(const sign of both){
          const x=side*(w-.101)*.5,Z=sign*(z-.079)*.5;
          box(x,h*.5,Z,.106,h,.072,bark);
          box(x,h-.051,Z,.116,.057,.082,iron)
        }
        if(stoneBox)for(let j=0;j<3;j++)box(0,.19+j*.139,.415*side,.773,.132,.059,elm);
      }
      if(logs)for(let i=0;i<min(12,n);i++)m.log(.272+floor(i/4)*.265,-.446+i%4*.298,1.58,.148);
      else if(stoneBox)for(let i=0;i<ceil(amount*18);i++){
        const x=i%3*.239-.231,Z=floor(i/3)%3*.245-.241,y=.118+floor(i/9)*.183;
        lathe(x,Z,6,[[y,.091],[y+.111,.134],[y+.176+.036*sin(i),.103],[y+.21,0]],i%3?stone:0x6e7373,i,0,.25)
      }
    }
  }
  // Intersect the real assembly with a horizontal construction plane.
  // Interpolate color and emissive attributes along edges as well as position.
  function progress(geo,frac){
    geo.computeBoundingBox();
    const cut=geo.boundingBox.max.y*frac,attrs=geo.attributes;
    const pos=attrs.position,poly=[],keys=Object.keys(attrs);
    const output=Object.fromEntries(keys.map(k=>[k,[]]));
    function emit({i,j,t}){
      for(const k of keys){
        const {array,itemSize}=attrs[k],values=output[k];
        for(let n=0;n<itemSize;n++){
          const a=array[i*itemSize+n],b=array[j*itemSize+n];values.push(a+(b-a)*t)
        }
      }
    }
    for(let first=0;first<pos.count;first+=3){
      poly.length=0;
      for(let n=0;n<3;n++){
        const i=first+n,j=first+(n+1)%3,a=pos.getY(i),b=pos.getY(j);
        if(a<=cut)poly.push({i,j,t:0});
        if((a<=cut)!==(b<=cut))poly.push({i,j,t:(cut-a)/(b-a)})
      }
      for(let i=2;i<poly.length;i++){emit(poly[0]);emit(poly[i-1]);emit(poly[i])}
    }
    for(const k of keys)geo.setAttribute(k,new T.Float32BufferAttribute(output[k],attrs[k].itemSize));
    geo.computeBoundingBox();geo.computeBoundingSphere()
  }
  function surface(body,type){
    const mat=body.material,base=mat.onBeforeCompile;
    // Grain in object space is continuous across the hand-hewn facets.
    // The kiln and forge use a stronger patina and a soot gradient instead.
    const masonry=type==='brick_kiln'||type==='furnace';
    mat.customProgramCacheKey=()=> 'sunder-forge-1';
    mat.onBeforeCompile=function(sh,r){
      base.call(this,sh,r);
      sh.uniforms.hearthGrain={value:GX.tex('detail')};
      sh.uniforms.hearthStone={value:masonry?1:0};
      sh.vertexShader='varying vec3 benchP;\n'+sh.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nbenchP=position;');
      sh.fragmentShader='uniform float hearthStone;uniform sampler2D hearthGrain;varying vec3 benchP;\n'+sh.fragmentShader
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          vec2 plankP=vec2(benchP.x+.38*benchP.y,benchP.z+.71*benchP.y+.006*sin(11.*benchP.x));
          float fleck=texture2D(hearthGrain,plankP*.43).g-.5;
          float fiber=texture2D(hearthGrain,plankP*vec2(.23,2.08)+.013*fleck).r-.5;
          float warmth=smoothstep(.013,.12,diffuseColor.r-diffuseColor.b);
          float charMark=smoothstep(.06,.25,benchP.y+fleck*.07);
          diffuseColor.rgb*=.93+.07*charMark+fleck*(.31+.42*hearthStone)+.47*fiber*warmth*(1.-hearthStone);
          float coalMark=hearthStone*smoothstep(.65,1.9,benchP.y+fleck*.23);
          diffuseColor.rgb*=1.-.47*coalMark;
          float hearthGlow=1.-smoothstep(.08,.58,length(benchP-vec3(0.,.34,.762)));
          totalEmissiveRadiance+=hearthStone*vec3(.41,.093,.019)*hearthGlow*hearthGlow*civicLight;
        `);
    };
  }
  function make(s,d,frac){
    if(!types.has(s.type)||(!s.built&&!(frac>0)))return;
    const root=new T.Group(),light={value:0},parts={},m=kit(light),type=s.type,keep=[];
    root.name='Settlement • '+SH.BUILDS[type].name;
    if(type==='fireplace')fireplace(m,d.pot);
    else if(type==='campfire'||type==='brick_kiln'||type==='furnace')hearth(m,s,d);
    else if(type==='weapons_bench'||type==='armor_bench')outfitter(m,type==='armor_bench');
    else if(type==='smoke_rack'||type==='crafting_table'||type==='sawmill'||type==='anvil'||type==='sawhorse')workshop(m,s,d,parts);
    else if(SH.POWER[type])millwork(m,type,parts,s.y);
    else if(type==='plank_pallet')plankStack(m,d);
    else if(SH.BUILDS[type].store)storage(m,s,d);
    else cabinet(m,s);
    const body=m.mesh(type);
    surface(body,type);
    root.add(body,...Object.values(parts));
    // Keep the harvested goods from the game so variants and quantities
    // remain legible. Only the stockpile's plank cradle is replaced.
    if(type==='stockpile'&&s.built)keep.push(...s.obj.children.slice(3));
    if(!s.built){
      // As materials arrive, fill out the base beneath the native ghost.
      keep.push(...s.obj.children);
      progress(body.geometry,frac);
      for(const part of Object.values(parts))part.visible=false
    }
    const hot=!!SH.FIRES[type],offset=(Number(s.id)||0)*.373;
    const chimney=type==='fireplace'&&s.built?flue(s,root,light):null;
    const mill=s.built&&SH.POWER[type]?millMotion(s,root,parts):null;
    let drive=0,check=-1,busy=false;
    function update(dt){
      if(!s.built)return;
      const t=G.time;
      chimney?.();
      if(hot){
        if(s.obj.userData.embers)s.obj.userData.embers.visible=false;
        light.value=Structs.lit(s)?.82+.094*sin(11*t+offset)+.075*sin(22.4*t):0
      }
      else if(type==='nightstand')light.value=.64+.083*sin(t*7.5+offset);
      mill?.update(min(.1,max(0,dt||0)));
      if(!parts.tool)return;
      if(t>=check||check>t+.3){
        busy=false;check=t+.16;
        for(const e of Net.chars.values()){
          const c=e.c;
          if(c?.working===2&&!e.asleep&&!c.gone&&(c.pos.x-s.x)**2+(c.pos.z-s.z)**2<5.3){busy=true;break}
        }
      }
      const h=min(.1,max(0,dt||0));
      drive+=((busy?1:0)-drive)*(1-Math.exp(-9*h));
      parts.tool.position.z=sin(12*t)*.164*drive;
      parts.tool.rotation.x=.143+cos(12*t)*.026*drive
    }
    update(0);
    return {root,keep,update,dispose(){
      // The underlying structure may have been refuelled or run cold since
      // we mounted. Restore the current state on exit, not the initial one.
      if(hot&&s.obj.userData.embers)s.obj.userData.embers.visible=Structs.lit(s);
      if(chimney)delete s.obj.userData.flue;
      mill?.dispose();
      for(const v of root.children){v.geometry.dispose();v.material.dispose()}
    }}
  }
  return {types,make}
})();
