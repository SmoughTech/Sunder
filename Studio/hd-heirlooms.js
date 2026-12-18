/* Sunder Studio | the thirteen heirlooms. Only replace the matching art;
   the parent, item identity, gesture solver and attachment editor stay native. */
window.hdHeirloom=(()=>{
 const ids=Object.freeze({
  human:'sword',dwarf:'axe',halfling:'wand_heal',goblin:'dagger',
  orc:'warhammer',giant:'mace',elf:'wand_force',undead:'wand_storm',
  vampire:'cutlass',centaur:'spear',werewolf:'iron_axe',
  troglodyte:'club',reptilian:'wood_spear'
 });
 const T=THREE,{sin,cos,PI}=Math,tau=PI*2;
 const {paint,mesh,ball,curve,merge}=Celestial;
 function heirloom(c,k){
  const id=k.id;
  if(!c.weaponObj||!Object.hasOwn(ids,id)||c.equip.main!==ids[id])return;
  const g=new T.Group();
  g.name='Heirloom · '+id;
  const gold=k.gold||paint(0xe3a24a,.28,.72),bright=paint(0xffda82,.24,.7),
        metal=paint(0x72839b,.31,.75),dark=paint(0x292537,.46,.53),
        white=paint(0xe3f0ff,.21,.69),wood=paint(0x6b3829,.72,.06),
        hide=k.leather||paint(0x502727,.8,.03),bone=paint(0xffe4b7,.55,.12),
        copper=paint(0xc56a37,.39,.72),pitch=paint(0x191620,.62,.19);
  const jewel=(color,light,power=.72)=>paint(color,.23,.25,light,power);
  const side=[-1,1];
  const oval=(m,x,y,z,rx,ry=rx,rz=rx,n=8,rzAngle=0)=>ball(g,m,[x,y,z],[rx,ry,rz],n,[0,0,rzAngle]);
  function form(m,a,b,r,s=r,n=12,px=0,pz=0){
   const h=new T.CylinderGeometry(s,r,b-a,n,1,false);
   h.translate(px,(a+b)*.5,pz);mesh(h,m,g)
  }
  function thread(m,pts,r=2,d=9,n=5){
   curve(g,m,pts.map(([x,y,z=0])=>[x,y,z]),r,d,n);
  }
  function annulus(m,x,y,z,r,t,w=1,n=24){
   const h=new T.TorusGeometry(r,t,6,n);h.scale(w,1,1);h.translate(x,y,z);mesh(h,m,g)
  }
  function gem(m,x,y,z,r,t=r,d=r*.7,spin=0){
   const h=new T.OctahedronGeometry(1);h.scale(r,t,d);h.rotateZ(spin);h.translate(x,y,z);mesh(h,m,g);
  }
  function plate(m,points,d,z=0,b=1){
   const a=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   const h=new T.ExtrudeGeometry(a,{depth:d,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:1,steps:1});
   h.translate(0,0,z-d*.5);mesh(h,m,g)
  }
  const reflect=(pts,s)=>pts.map(([x,y])=>[s*x,y]);
  function detail(m,pts,z,d=1.6){
   side.forEach(s=>plate(m,pts,d,s*z,0))
  }
  function grip(a,b,m=hide,band=gold,r=19){
   form(m,a,b,r,r,12);
   for(const y of [a,b]){
    form(band,y-7,y+7,r+4,r+4);
    form(band,y-2,y+2,r+6,r+6)
   }
   const n=Math.ceil((b-a)/28);
   for(let j=1;j<n;j++)form(dark,a+(b-a)*j/n-2,a+(b-a)*j/n+2,r+1,r+1)
  }
  function collar(y,r,m=gold){
   form(m,y-20,y,r*.78,r);form(dark,y,y+7,r,r);
   form(m,y+7,y+16,r*1.02,r*.89);form(bright,y+15,y+19,r*.9,r*.9)
  }
  function stamp(m,x,y,z,r,edge=bright){
   annulus(edge,x,y,z,r,3,1,14);
   oval(dark,x,y,z,r-2,r-2,4,8);
   gem(m,x,y,z+Math.sign(z)*6,.7*r,.92*r,r*.42)
  }
  function frond(m,x,y,z,sx,sy,turn=0){
   const pts=[[0,0],[.68,.23],[1,.5],[0,1],[-.65,.6],[-.7,.32]].map(([a,b])=>
    [x+sx*a*cos(turn)-sy*b*sin(turn),y+sx*a*sin(turn)+sy*b*cos(turn)]);
   plate(m,pts,4,z,1);
   const p=pts[3];
   thread(bright,[[x,y,z+3.2],[x+(p[0]-x)*.39+sx*.11,y+(p[1]-y)*.39,z+4],[p[0],p[1],z+3.2]],t=>1.6*(1-t)+.2,5,4)
  }
  function shards(x,y,z,r,h,a,m,m2){
   // Faceted magic growth, with a distinct cap and outer body.
   const stem=new T.CylinderGeometry(r,r*.63,h*.68,6),tip=new T.ConeGeometry(r,h*.32,6);
   for(const [geo,mat,f] of [[stem,m,.34],[tip,m2,.84]]){
    geo.translate(0,h*f,0);geo.rotateZ(a);geo.translate(x,y,z);
    const flat=geo.toNonIndexed();flat.computeVertexNormals();mesh(flat,mat,g);geo.dispose();
   }
  }
  function swords(){
   const bat=id==='vampire',red=jewel(0xc21938,0xdf1243,.36),blue=jewel(0x2474be,0x214aef,.8);
   const gemtone=bat?red:blue,frame=bat?white:gold;
   grip(-104,88,bat?pitch:hide,frame,17);collar(-113,25,frame);gem(frame,0,-145,0,23,32,21);
   for(const s of side)gem(gemtone,0,-145,16*s,13,22,8);
   if(bat){
    plate(white,[[-31,86],[-43,165],[-63,318],[-101,455],[-151,594],[-201,678],[-125,630],[-75,540],[-28,403],[3,264],[25,86]],14,0,2);
    detail(dark,[[-28,99],[-53,309],[-90,449],[-141,586],[-183,658],[-134,617],[-85,535],[-35,398],[-4,254],[22,99]],10);
    detail(red,[[-10,178],[-44,361],[-89,514],[-144,605],[-92,486],[-51,344]],12);
    thread(white,[[-17,-100],[-78,-85],[-119,-17],[-109,82],[-89,132]],t=>4+sin(t*PI)*6,19,7);
    for(const q of side)gem(red,-106,76,q*5,9,16,7,-.25);
    for(const s of side){
     const wing=[[0,128],[65,159],[155,194],[125,151],[115,101],[82,122],[56,114],[44,74],[22,91]];
     plate(dark,reflect(wing,s),31,0,2);
     detail(red,reflect([[26,121],[65,147],[134,178],[111,124],[91,143],[66,139],[46,104]],s),19);
     for(const q of side)thread(white,[[0,137,22*q],[87*s,161,21*q],[155*s,194,16*q]],t=>6*(1-t)+1,9,6)
    }
   }else{
    plate(white,[[-36,96],[-42,195],[-31,246],[-25,604],[0,737],[25,604],[31,246],[42,195],[36,96]],15,0,2);
    for(const s of side){
     detail(s<0?metal:dark,[[0,99],[s*31,113],[s*33,191],[s*23,239],[s*16,593],[0,683]],11);
     detail(gold,[[0,98],[s*18,202],[s*7,268],[0,355]],13);
     const quill=[[12,97],[44,84],[111,103],[168,170],[110,139],[79,144],[27,155]];
     plate(gold,reflect(quill,s),28,0,3);
     for(let i=0;i<3;i++){
      const x=38+i*20,y=116-i*8;
      detail(i===1?bright:white,reflect([[x,y],[x+27,y+11],[172-i*18,204-i*27],[116-i*19,133-i*15],[x,y-15]],s),19+i*2)
     }
    }
    detail(blue,[[0,165],[-7,225],[0,322],[7,225]],15);
    for(let i=0;i<3;i++)detail(bright,[[0,361+i*36],[-5,374+i*36],[0,390+i*36],[5,374+i*36]],14);
   }
   for(const s of side){
    gem(frame,0,118,23*s,44,70,16);stamp(gemtone,0,120,39*s,27,frame);
    gem(gemtone,0,173,29*s,7,13,5)
   }
  }
  function clockwork(){
   const emerald=jewel(0x0eddb1,0x02cd99,.78);
   grip(-89,71,hide,copper);form(gold,-119,-87,31,19,6);
   const cog=(x,y,r,teeth,z)=>{
    const a=[];
    for(let i=0;i<teeth;i++)for(const [q,s] of [[.04,.78],[.11,1],[.5,1],[.61,.78]])a.push([x+r*s*cos(tau*(i+q)/teeth),y+r*s*sin(tau*(i+q)/teeth)]);
    plate(copper,a,8,z,1);annulus(bright,x,y,z+Math.sign(z)*6,r*.69,3,1,18);
    oval(pitch,x,y,z+Math.sign(z)*7,r*.56,r*.56,5,8);gem(emerald,x,y,z+Math.sign(z)*12,r*.28,r*.28,7)
   };
   plate(white,[[-27,95],[-63,183],[-41,211],[-54,252],[-35,265],[-44,306],[-10,406],[48,241],[42,116]],16,0,3);
   detail(dark,[[-22,137],[-32,223],[-18,291],[-11,377],[35,239],[32,129]],13);
   detail(emerald,[[-7,148],[-13,234],[5,225],[-10,339],[23,209],[5,216],[12,136]],15);
   plate(gold,[[-102,128],[-84,55],[96,89],[107,140],[41,107],[-40,94]],17,0,2);
   for(const s of side){
    cog(-69,98,34,9,17*s);cog(66,105,28,8,17*s);cog(0,92,51,12,25*s);
    gem(emerald,0,-107,24*s,11,9,6)
   }
  }
  function axes(){
   const moon=id==='werewolf',lining=moon?white:copper,jewelM=moon?jewel(0xb4eaff,0x3566af,.63):jewel(0xfe9824,0xFF5708,.95);
   g.rotation.y=PI*.5+.10;
   form(moon?dark:wood,-131,575,21,24);
   grip(-123,111,hide,lining);collar(438,36,lining);form(lining,274,288,25);form(lining,305,310,25);
   form(lining,563,609,40,31,8);gem(lining,0,617,0,21,34,21);
   for(const s of side){
    const pattern=Array.from({length:18},(_,j)=>[s*23.5*sin(j*.47),119+8.7*j,s*23.5*cos(j*.47)]);
    thread(moon?hide:copper,pattern,2.4,23,5);
    gem(lining,0,373,s*24,10,53,5);
    gem(jewelM,0,373,s*29,4.5,28,3);
   }
   const wings=moon?[-1]:side;
   for(const s of wings){
    const a=[[8,459],[66,487],[119,463],[154,411],[166,358],[206,429],[220,530],[197,614],[129,670],[141,603],[75,562],[8,568]];
    const b=[[15,472],[66,502],[125,478],[166,418],[190,466],[198,523],[179,592],[145,643],[151,593],[83,550],[18,553]];
    plate(white,reflect(a,s),26,0,3);detail(dark,reflect(b,s),18,4);
    for(const f of side){
     thread(lining,[[23*s,549,f*23],[105*s,565,f*23],[144*s,587,f*22],[128*s,659,f*15]],3.8,9,6);
     thread(lining,[[24*s,474,f*23],[99*s,499,f*22],[149*s,451,f*22],[165*s,383,f*14]],3.8,9,6);
     if(moon){
      thread(white,[[-179,554,f*24],[-130,559,f*24],[-116,520,f*24],[-149,494,f*24],[-181,501,f*24]],t=>.4+13*sin(PI*t),13,6);
      gem(jewelM,-166,530,f*24,11,18,5)
     }else{
      for(let i=0;i<3;i++){
       const x=88+i*37,base=531+i*4;
       const rune=i===1?[[x-11,base+23],[x+6,base+6],[x-9,base-3],[x+9,base-33]]:[[x-10,base-17],[x-8,base+16],[x+10,base+3],[x-6,base-5]];
       thread(jewelM,rune.map(([x,y])=>[x*s,y,f*23]),3,6,4)
      }
     }
    }
   }
   if(moon){
    plate(metal,[[7,460],[100,477],[165,510],[87,547],[14,551]],29,0,2);
    detail(white,[[14,480],[147,510],[17,530]],20);
    for(const s of side)thread(hide,[[0,306,18*s],[60,273,19*s],[68,211,13*s],[85,176,12*s]],3.8,12);
    for(let i=0;i<3;i++){
     const cx=67+i*7,cy=208-i*10;
     frond(i===1?metal:dark,cx,cy,10+i*5,17,104,PI+.62-i*.34);
     oval(white,cx,cy,13+i*5,6,8,6);
    }
   }
   form(lining,464,576,42);form(dark,475,568,44);
   for(const s of side)stamp(jewelM,0,518,45*s,29,lining)
  }

  function seers(){
   const village=id==='halfling',dead=id==='undead';
   const gemM=village?jewel(0xffd146,0xff9525,.98):dead?jewel(0xaa4af1,0xaa43ff,1.32):jewel(0x44fdb7,0x29e597,.88);
   const braid=dead?metal:village?wood:gold;
   form(dead?dark:wood,-304,398,16,23);
   collar(-272,24,braid);grip(-91,77,hide,braid,18);collar(350,29,braid);
   for(const s of side){
    const pts=Array.from({length:20},(_,j)=>[s*22*sin(j*.64),77+14*j,s*22*cos(j*.64)]);
    thread(braid,pts,4,30,5)
   }
   if(village){
    const leaf=paint(0x508640,.58,.07);
    thread(wood,[[0,360],[13,439],[-56,523],[-43,634],[39,656],[79,604],[46,553]],t=>21-12*t,29,9);
    thread(bright,[[45,559],[45,523],[35,513]],2.6);
    form(gold,450,517,43,18,9,38);form(bright,445,457,51,51,9,38);
    oval(gemM,38,443,0,14);
    for(let i=0;i<5;i++){
     const s=i%2?-1:1;
     frond(i%3?leaf:gold,s*(i<3?-24:-13),373+i*42,7+i*2,21,84-i*3,-s*(1.3-i*.136))
    }
    for(const [x,y,r] of [[-47,566,25],[10,653,20],[-10,395,18]]){
     for(let i=0;i<6;i++){
      const a=tau*i/6;
      oval(bone,x-r*sin(a),y+r*cos(a),26,r*.5,r*.78,r*.25,7,a)
     }
     oval(gemM,x,y,30,r*.7,r*.7,r*.6,8)
    }
   }else if(dead){
    const pale=jewel(0xe8c6ff,0xd789ff,1.05);
    for(const s of side){
     const arm=[[0,352],[s*47,408],[s*98,487],[s*81,585],[s*62,632],[s*111,600],[s*127,544],[s*149,560],[s*115,441],[s*73,406],[s*41,348]];
     plate(dark,arm,22,0,2);
     for(const q of side)thread(metal,[[0,360,16*q],[84*s,424,16*q],[112*s,493,16*q],[106*s,565,16*q],[s*66,622,12*q]],t=>8*(1-t)+.8,15,6);
     gem(gemM,s*89,646,0,13,25,10);
     thread(gemM,[[0,449,0],[47*s,509,0],[33*s,557,0],[53*s,621,0]],t=>.25+17*sin(PI*t),15,7)
    }
    thread(gemM,[[0,437,0],[-16,527,0],[22,586,0],[-18,661,0],[12,746,0]],t=>.1+40*(1-t)**.74,20,7);
    thread(pale,[[1,456,27],[-17,515,29],[19,590,23],[0,632,16]],t=>.25+15*sin(PI*t),16,6);
    oval(bone,0,426,0,54,49,43,10);
    for(const s of side){
     for(const f of side){oval(pitch,s*19,424,f*36,16,15,9);oval(gemM,s*18,424,f*46,5.5,8,5)}
    }
    for(let j=-2;j<=2;j++)form(bone,363+Math.abs(j)*4,397,7,7,6,j*16,23);
    Celestial.gleam(g,0xb75fff,[0,539,0],370,370,.59)
   }else{
    const fern=paint(0x177257,.33,.42);
    for(const s of side){
     thread(gold,[[0,355],[s*59,464],[s*104,540],[s*72,639],[s*11,737]],t=>.4+12*(1-t)**.46,22,7);
     thread(fern,[[0,367,3],[s*17,423,8],[s*59,506,3],[s*31,612,0]],t=>.1+17*(1-t),19,7);
     for(let j=0;j<3;j++)frond(j===1?gold:fern,s*(57+23*j),455+j*52,12+j*2,13+j*2,90-j*8,-s*(.995-.37*j));
     gem(bright,s*129,542,29,6,12,7)
    }
    gem(bright,0,449,0,31,48,24);
    gem(gemM,0,546,0,39,85,38);gem(bright,0,667,0,13,28,13);
    annulus(bright,0,548,0,98,3.5,.69);
    Celestial.gleam(g,0x60ffbc,[0,542,0],319,418,.45)
   }
  }
  function sky(){
   const spire=id==='centaur';
   const teal=jewel(0x26dcce,0x12afa2,.63),green=paint(0x13504b,.39,.28),sun=jewel(0xffb457,0xff7b12,.83);
   const start=spire?-346:-313;
   form(spire?dark:wood,start,792,18,18);
   for(const y of [0,450])grip(y-84,y+84,hide,gold,19);
   for(const y of [start+25,235,642,784])collar(y,26,gold);
   gem(bright,0,start-3,0,17,54,19);
   if(spire){
    const pennon=paint(0x087b79,.58,.18);
    plate(white,[[0,777],[-55,881],[-42,972],[0,1246],[42,972],[55,881]],18,0,2);
    detail(metal,[[0,809],[-41,886],[0,1206],[41,886]],12);
    detail(teal,[[0,813],[-15,919],[0,1136],[15,919]],15);
    for(const s of side){
     thread(gold,[[0,787],[88*s,836],[98*s,901],[46*s,981]],t=>1+18*sin(PI*t),13,7);
     stamp(teal,0,849,s*29,34);
     thread(bright,[[0,874,22*s],[0,923,22*s],[0,1030,22*s]],t=>3*(1-t)+.25,8,5)
    }
    plate(pennon,[[0,760],[68,733],[136,664],[228,620],[159,625],[183,587],[126,617],[51,680],[0,697]],5,0,1);
    detail(bright,[[17,745],[68,725],[136,660],[209,623],[131,653],[63,716],[17,736]],5);
    for(const s of side)gem(gold,70,689,5*s,13,24,4,.7)
   }else{
    plate(bone,[[0,771],[-66,891],[-49,979],[0,1197],[49,979],[66,891]],17,0,1.8);
    detail(green,[[0,794],[-56,893],[-42,954],[0,1171],[42,954],[56,893]],12);
    for(const s of side){
     for(let i=0;i<3;i++)detail(gold,reflect([[0,832+i*64],[50-i*9,883+i*58],[0,853+i*64]],s),14);
     for(const q of side)thread(gold,[[0,618,23*q],[s*42,721,22*q],[s*25,807,23*q],[s*68,898,21*q]],t=>3+9*t,16,7);
     gem(gold,s*72,908,0,21,31,28,s*.17);
     for(const f of side)gem(sun,s*73,911,21*f,7,12,6);
     for(let j=0;j<3;j++)frond([green,copper,teal][j],s*33,775,22+j*3,15,156-j*15,s*(1.83+j*.27))
    }
    for(const f of side)gem(sun,0,1077,13*f,11,35,7)
   }
  }
  function strikes(){
   if(id==='orc'){
    const red=paint(0x9e2734,.56,.24),coal=jewel(0xda3325,0xf84b24,.62);
    form(pitch,-398,693,24,29,10);grip(-370,-215,hide,copper,25);grip(-82,115,hide,copper,25);
    collar(243,39,copper);collar(420,39,copper);collar(492,52,copper);
    for(const s of side){
     const silhouette=reflect([[0,544],[86,560],[153,526],[207,551],[207,725],[154,753],[79,712],[0,721]],s);
     plate(dark,silhouette,173,0,8);
     detail(red,reflect([[63,565],[115,550],[115,729],[63,712]],s),97,5);
     detail(metal,reflect([[159,534],[208,555],[208,723],[159,747]],s),97,7);
     for(const f of side){
      for(const y of [578,640,702])oval(copper,90*s,y,103*f,10,10,6);
      gem(white,s*183,638,100*f,15,68,8)
     }
     thread(bone,[[68*s,718,0],[110*s,761,0],[120*s,802,0],[92*s,870,0]],t=>.1+36*(1-t),10,7);
    }
    for(const s of side){
     gem(copper,0,640,s*99,62,103,20);
     gem(pitch,0,640,s*117,50,85,14);
     gem(coal,0,640,s*127,29,61,9)
    }
   }else{
    const ice=id==='giant',glint=ice?jewel(0xabefff,0x4499ff,.7):jewel(0x79fffb,0x28ecc6,1.02),
          base=ice?paint(0x388aac,.26,.54):paint(0x126565,.41,.38),
          shell=ice?metal:paint(0x453d48,.93,.04),trim=ice?white:copper;
    form(ice?dark:wood,-115,461,21,30,10);grip(-90,105,hide,trim,23);
    collar(272,39,trim);collar(363,54,trim);
    if(ice){
     form(shell,368,429,48,91,8);form(shell,427,546,90,101,8);
     form(shell,546,587,101,53,8);
     form(bright,419,438,94,94,8);form(bright,521,539,106,106,8);
     for(let i=0;i<8;i++){
      const a=tau*i/8,x=103*cos(a),z=103*sin(a);
      gem(white,x,481,z,27,94,26);gem(glint,x*1.15,481,z*1.15,22,45,18);
      shards(65*cos(a),533,65*sin(a),25,93+41*(i%2),-.32*cos(a),base,glint)
     }
     shards(0,555,0,60,156,0,base,glint)
    }else{
     const h=new T.DodecahedronGeometry(112,0);h.scale(.9,1.42,.77);h.translate(0,458,0);mesh(h,shell,g);
     for(let i=0;i<9;i++){
      const a=i*tau/9,c=cos(a),s=sin(a),r=35+i%3*9;
      shards(c*56,431+i%3*17,s*61,r,126+i%4*26,-.64*c,base,glint)
     }
     shards(-14,512,0,61,191,.08,base,glint);
     for(let j=0;j<3;j++)thread(trim,Array.from({length:13},(_,i)=>[sin(tau*i/12)*(82+j*9),364+j*16+11*cos(tau*i/12),cos(tau*i/12)*(69+j*8)]),5,16,5)
    }
    Celestial.gleam(g,ice?0x91caff:0x4cffde,[0,625,0],314,329,.45)
   }
  }
  if(id==='human'||id==='vampire')swords();
  else if(id==='goblin')clockwork();
  else if(id==='dwarf'||id==='werewolf')axes();
  else if(id==='centaur'||id==='reptilian')sky();
  else if(id==='halfling'||id==='undead'||id==='elf')seers();
  else strikes();
  merge(g);
  g.scale.setScalar(.001);
  c.weaponObj.clear();
  c.weaponObj.add(g);
 }
 heirloom.ids=ids;
 return heirloom;
})();

