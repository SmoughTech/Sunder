// Sunder local monster sculpts. All shapes live in segment space, in metres.
// The same indexed meshes are shared by the game and the offline Bestiary.
const DreadForge=(()=>{
  const {sin,cos,PI,sqrt,max,min,abs,pow,hypot}=Math;
  const TAU=PI*2, sides=[-1,1], kinds=['ogre','abomination','skeleton','zombie','ghost','boss'];
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const norm=v=>{let d=hypot(...v)||1;return v.map(x=>x/d)};
  const palette=new Map();
  function linear(c){
    if(!palette.has(c)){
      const k=c>0xffffff?3.4:1;
      palette.set(c,[16,8,0].map(n=>k*pow(((c>>n)&255)/255,2.2)));
    }
    return palette.get(c)
  }
  function make(kind,fine=true,style=''){
    if(kind!=='captain'&&!kinds.includes(kind))throw Error('Unknown Sunder bestiary entry');
    const pirate=kind==='captain',og=kind==='ogre',ab=kind==='abomination',sk=kind==='skeleton',zom=kind==='zombie',
      gh=kind==='ghost',king=kind==='boss',dead=sk||gh||king;
    const skin=pirate?0xaa7453:og?0x9c9260:ab?0xb28a7a:zom?0x808d75:gh?0x78acb4:0xdcc79c,
      warm=og?0x9d7650:ab?0x96594e:zom?0x694e42:0x9d886d,
      pale=og?0xbcab74:ab?0xcfab94:zom?0x9da08a:0xe5d5ae,
      shade=og?0x665b39:ab?0x6b3737:zom?0x3c4a40:0x907957,
      eye=king?0x1ffb557:og?0xffc66a:ab?0x1ff9a35:gh?0x1a9ffff:0x1aadcc2,
      pitch=0x231c20,gum=0x48252b,raw=0x793638,dried=0x51262a,bone=gh?0xaddadd:0xe0cc9d,
      ivory=gh?0xb6dad9:0xf0dfbe,leather=0x59352a,hide=0x372723,bronze=king?0xd8a354:0xb6864d,
      iron=king?0x414753:0x575854,rim=king?0x8c918e:0x8a8371,steel=0x303036,
      cloth=king?0x982f2b:gh?0x508692:sk?0x6f4332:zom?0x454e52:0x6f4a37;
    const rest=[],base=[],normal=[],index=[],groups=[];
    let part,seed=76431;
    const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
    function boneAt(name){
      if(part&&part.name===name)return;
      part={name,start:rest.length,end:rest.length};groups.push(part)
    }
    function pt(x,y,z,k,m){
      rest.push(x,y,z);base.push(k[0]*m,k[1]*m,k[2]*m);part.end+=3;
    }
    function close(start,N,rows){
      for(let j=1;j<rows;j++){
        const p=start+N*(j-1);
        for(let i=0;i<N;i++){
          const a=p+i,b=p+(i+1)%N;
          index.push(a,b,a+N,b,b+N,a+N)
        }
      }
      const last=start+N*(rows-1);
      for(let i=1;i<N-1;i++)index.push(start,start+i+1,start+i,last,last+i,last+i+1);
    }
    function count(n){return fine?n:max(4,Math.ceil(n*.61))}
    // Rings from bottom to top: height, width, depth, front offset, side offset.
    function loft(c,rows,n=12,wobble=0){
      const start=rest.length/3,N=count(n),k=linear(c);
      for(let j=0;j<rows.length;j++){
        const [y,w,d,z=0,x=0]=rows[j];
        for(let i=0;i<N;i++){
          const a=i*TAU/N,u=sin(a),v=cos(a),r=1+wobble*(.52*sin(5*a+y*13)+.48*sin(3*a-y*14));
          pt(x+r*w*u,y,z+r*d*v,k,(.83+.17*j/(rows.length-1))*(.932+.117*rnd()))
        }
      }
      close(start,N,rows.length)
    }
    function oval(c,x,y,z,w,h,d,tilt=0,n=10){
      const rows=[],M=fine?(n>12?9:n>8?6:4):(n>10?5:3);
      for(let i=0;i<=M;i++){
        const a=PI*(i/M-.5),r=max(.012,cos(a));
        rows.push([y+h*sin(a),w*r,d*r,z,x+tilt*sin(a)])
      }
      loft(c,rows,n)
    }
    // Variable radius sweeps use a transported frame, including near-vertical bends.
    function tube(c,path,n=7){
      const k=linear(c),start=rest.length/3,N=count(n);
      let u;
      for(let i=0;i<path.length;i++){
        const p=path[i],q=path[min(path.length-1,i+1)],b=path[max(0,i-1)];
        const axis=norm([q[0]-b[0],q[1]-b[1],q[2]-b[2]]);
        if(!u)u=norm(cross(axis,abs(axis[2])>.87?[0,1,0]:[0,0,1]));
        const v=norm(cross(u,axis));u=norm(cross(axis,v));
        for(let j=0;j<N;j++){
          const a=j*TAU/N,x=sin(a)*p[3],z=cos(a)*(p[4]??p[3]);
          pt(p[0]+u[0]*x+v[0]*z,p[1]+u[1]*x+v[1]*z,p[2]+u[2]*x+v[2]*z,k,.89+.16*rnd())
        }
      }
      close(start,N,path.length)
    }
    function line(c,a,b,r,t=r,n=6){tube(c,[[...a,r],[...b,t]],n)}
    function hoop(c,x,y,z,w,h,r,axis=0){
      const path=[],N=fine?14:8;
      for(let j=0;j<=N;j++){
        const a=j*TAU/N;path.push([x+w*sin(a),y+(axis?0:h*cos(a)),z+(axis?h*cos(a):0),r])
      }
      tube(c,path,5)
    }
    function band(c,y,w,d,h,z=0,x=0,t=.9){
      loft(c,[[y-h,w*t,d*t,z,x],[y-h*.75,w,d,z,x],[y+h*.74,w,d,z,x],[y+h,w*.95,d*.95,z,x]],12)
    }
    function buckle(x,y,z,s){
      for(const j of sides){
        line(bronze,[x-s,y+j*s*.7,z],[x+s,y+j*s*.7,z],s*.16);
        line(bronze,[x+j*s,y-s*.7,z],[x+j*s,y+s*.7,z],s*.16)
      }
      line(bronze,[x-.14*s,y,z+.01],[x+s,y,z+.01],s*.115);
    }
    function seam(a,b,breadth=.008){
      line(dried,a,b,breadth*1.2);
      if(!fine)return;
      for(let n=1;n<8;n++){
        const p=a.map((x,i)=>x+(b[i]-x)*(n/8));
        const dx=b[0]-a[0],dy=b[1]-a[1],m=breadth*2/hypot(dx,dy);
        line(hide,[p[0]-dy*m,p[1]+dx*m,p[2]+breadth],[p[0]+dy*m,p[1]-dx*m,p[2]+breadth],breadth*.41)
      }
    }
    function peg(c,x,y,z,r){oval(c,x,y,z,r,r,r*.73,0,6)}
    function thorn(x,y,z,w,h,dir=1,col=bone){
      tube(col,[[x,y,z,w],[x+dir*w*.68,y+h*.35,z+w*.45,w*.74],
        [x+dir*w*1.18,y+h*.73,z+w*.49,w*.38],[x+dir*w*1.34,y+h,z+w*.28,.001]],8)
    }
    function ribs(width,front,broken=false){
      for(let j=0;j<7;j++)for(const s of sides){
        if(broken&&s===1&&(j===2||j===5))continue;
        const w=width*(.72+sin(j*.46)*.28),y=.485-j*.045,r=.012+(broken?.003:0);
        const end=broken&&j%3===0;
        tube(j%2?bone:ivory,[[s*.03,y,-front*.69,r],[s*w*.78,y-.008,-front*.46,r*.88],
          [s*w,y-.042,0,r],[s*w*.72,y-.066,front*.8,r],[s*(end?.074:.012),y-.05,front,r*(end?.16:1)]],7)
      }
    }
    function carapace(s,width,height){
      const x=s*width,y=height;
      for(let i=0;i<3;i++){
        const w=.155-i*.014,h=y+.02+i*.041;
        band(i===2?iron:steel,h,w,w*1.04,.054,0,x-s*i*.012);
        band(i===2?bronze:rim,h-.035,w*1.04,w*1.072,.009,0,x-s*i*.012);
        if(fine)for(let j=-1;j<=1;j++)peg(bronze,x+w*.55*j-s*i*.012,h-.012,w*(j?.88:1.04),.009)
      }
      for(let j=0;j<3;j++)thorn(x+s*(j-1)*.058,y+.128,(j-1)*.058,.03,.085+.06*(1-abs(j-1)),s,king?bronze:rim)
    }
    function pendant(x,y,z,m){
      for(let j=0;j<6;j++){
        const r=.014*m;hoop(j%2?rim:iron,x,y-.028*m*j,z,r*(j%2?.53:1),r*1.53,.0045*m)
      }
      const h=y-.19*m;
      oval(bone,x,h,z,.039*m,.045*m,.029*m);
      for(const s of sides)peg(pitch,x+s*.016*m,h,z+.024*m,.012*m);
      band(bone,h-.031*m,.028*m,.026*m,.014*m,z,x)
    }
    boneAt('body');
    const girth=pirate?.154:og?.235:ab?.207:king?.19:zom?.138:.129;
    if(pirate){
      loft(0x253239,[[-.09,.167,.119],[.075,.172,.132],[.204,.158,.129],[.431,.225,.149],[.491,.238,.126],[.552,.123,.106]],14);
      oval(skin,0,.574,.014,.087,.099,.076);
      for(const s of sides){
        tube(0x78252a,[[s*.156,.524,-.019,.059],[s*.125,.498,.131,.041],
          [s*.076,.386,.152,.037],[s*.024,.171,.136,.019]],8);
        tube(bronze,[[s*.196,.506,.054,.009],[s*.147,.48,.158,.008],[s*.091,.395,.185,.006],[s*.042,.198,.144,.004]],6);
        oval(bronze,s*.234,.508,.006,.093,.037,.121);
        for(let j=0;j<5;j++){
          line(bronze,[s*(.216+.013*j),.499,.103],[s*(.217+.018*j),.449,.114],.007);
          peg(bronze,s*.031,.153+.044*j,.145,.009)
        }
      }
      band(0x832323,.093,.184,.145,.045);
      boneAt('head');
      oval(skin,0,.131,.021,.112,.146,.123,0,15);
      oval(warm,0,.11,.139,.023,.046,.028);
      oval(0x3f2a1d,0,.04,.091,.111,.112,.091,.017,12);
      for(let j=-4;j<=4;j++)tube(j%2?0x4c3022:0x35221d,
        [[j*.021,.081,.155-.002*j*j,.023],[j*.018,.022,.192-.003*j*j,.015],[j*.012,-.07+.011*abs(j),.143,.004]]);
      oval(0xe2d5b4,.051,.136,.138,.029,.011,.008);peg(pitch,.054,.135,.145,.008);
      oval(pitch,-.047,.138,.134,.039,.032,.014);line(hide,[-.103,.174,.045],[.078,.111,.14],.009);
      hoop(bronze,.114,.091,.04,.017,.031,.006);
      loft(pitch,[[.183,.143,.149],[.241,.142,.144],[.304,.103,.118]],13);
      const brim=[];
      for(let i=0;i<=21;i++){
        const a=TAU*i/21,r=.198+.039*cos(a*3);
        brim.push([sin(a)*r,.243+.051*sin(1.5*a)**2,cos(a)*r,.034])
      }
      tube(0x302826,brim,8);tube(bronze,brim.map(([x,y,z])=>[x,y+.032,z,.006]),6);
      tube(0x9c3437,[[.1,.251,.066,.019],[.168,.389,.04,.033],[.223,.407,-.047,.001]],7)
    }
    if(og||ab||zom){
      const w=og?1:ab?.96:.66;
      loft(skin,[[-.103,.123*w,.112*w],[-.035,.212*w,.159*w],[.099,.242*w,.182*w,.019],
        [.21,.256*w,.194*w,.016],[.306,.241*w,.185*w,-.001],[.43,.286*w,.188*w,-.018],
        [.49,.304*w,.174*w,-.023],[.549,.225*w,.146*w,-.038],[.604,.131*w,.105*w,-.027],
        [.629,.08*w,.086*w,.005]],18,.042);
      for(const s of sides){
        oval(skin,s*.216*w,.468,-.041,.132*w,.122,.157*w,-s*.051*w,12);
        oval(warm,s*.106*w,.409,.112*w,.153*w,.102,.081*w,-.018*s*w,12);
        oval(s===1&&ab?shade:skin,s*.102*w,.429,.137*w,.153*w,.093,.078*w,-.023*s*w,14);
        tube(skin,[[.297*s*w,.479,-.01,.064*w],[.174*s*w,.546,-.035,.109*w],[.07*s*w,.615,.006,.077*w]],12);
        if(zom)tube(shade,[[.027*s,.25,.112,.024],[.099*s,.41,.118,.029],[.151*s,.48,.064,.035]],7)
      }
      oval(skin,0,.598,.034,.123*w,.153,.12*w,.014,13)
    }
    if(og){
      boneAt('belly');
      loft(skin,[[.056,.14,.088,.076],[.082,.209,.153,.094],[.133,.25,.195,.09],
        [.21,.267,.208,.087],[.29,.258,.193,.071],[.37,.21,.158,.042],[.419,.166,.131,.012]],18,.017);
      oval(shade,0,.176,.293,.015,.009,.006,0,7);
      if(fine)for(let i=0;i<3;i++){
        const x=.105-.015*i;
        line(warm,[x,.148+i*.021,.276],[x+.056,.198+i*.021,.252],.004,.001)
      }
      boneAt('body');
      carapace(1,.258,.45);
      for(const s of sides){
        tube(leather,[[.22,.562,s*.12,.049,.019],[.112,.475,s*.22,.045,.016],
          [-.047,.382,s*.234,.047,.016],[-.17,.302,s*.259,.047,.016],[-.242,.209,s*.146,.049,.017],
          [-.252,.174,0,.048,.018]],8)
      }
      buckle(.091,.462,.236,.043);
      hoop(steel,0,.552,.024,.149,.136,.022,1);
      for(let i=0;i<10;i++){
        const a=TAU*i/10;
        peg(bronze,.153*sin(a),.55,.024+.139*cos(a),.012)
      }
      // Pale scars across the exposed deltoid and braided leather bindings.
      for(let i=0;i<3;i++)tube(pale,[[-.201,.516-i*.019,.137,.001],
        [-.244,.49-i*.018,.126,.005],[-.279,.465-i*.021,.113,.001]],5);
      line(hide,[.227,.57,.13],[-.036,.408,.241],.006);
      line(hide,[-.036,.408,.241],[-.207,.291,.215],.006);
      boneAt('chain');pendant(-.218,.29,.216,.96)
    }
    if(ab){
      boneAt('body');
      oval(raw,.087,.314,.152,.151,.191,.084,-.027,14);
      oval(dried,.084,.342,.189,.103,.122,.062,.023,10);
      for(let i=0;i<6;i++){
        const y=.484-i*.05,w=.208-.012*abs(2-i);
        tube(bone,[[w,y,-.067,.034],[w+.04,y-.03,.111,.023],[w*.72,y-.057,.219,.021],
          [.078,y-.056,.239,.013],[.038+i%3*.013,y-.028,.256,.001]],9)
      }
      oval(warm,-.224,.547,-.063,.169,.193,.202,-.06,15);
      for(let j=0;j<9;j++){
        const x=-.33+.079*(j%3),z=-.168+Math.floor(j/3)*.097;
        thorn(x,.625+.024*(j%3),z,.034+.018*rnd(),.102+.124*rnd(),-1)
      }
      for(let i=0;i<7;i++)thorn(0,.137+i*.082,-.156,.035,.086,.3);
      seam([-.195,.392,.192],[-.042,.201,.202]);
      seam([-.137,.153,.202],[.039,.081,.191]);
      boneAt('belly');
      oval(shade,0,.156,.09,.201,.127,.125,0,14);
      for(let i=0;i<4;i++)tube(i%2?warm:raw,[[-.18,.147-i*.012,.131,.024],
        [-.08,.18-i*.022,.211,.018],[.04,.181-i*.031,.218,.025],[.154,.219-i*.018,.173,.012]]);
      // An incomplete graft curls over the high shoulder and twitches in the windup.
      boneAt('graft');
      tube(shade,[[-.231,.557,-.091,.121],[-.368,.679,-.174,.081],
        [-.401,.805,-.109,.062],[-.319,.862,-.013,.055],[-.235,.836,.073,.047]],12);
      oval(warm,-.216,.833,.083,.061,.048,.061,-.024,10);
      for(let i=0;i<4;i++){
        const x=-.265+.028*i;
        tube(i===2?bone:skin,[[x,.833,.104,.018],[x-.003,.816,.166,.016],
          [x-.013,.757+.011*i,.191,.012],[x-.021,.739+.013*i,.169,.002]],7)
      }
      tube(raw,[[-.32,.647,-.11,.028],[-.156,.738,-.093,.021],[-.126,.592,.022,.006]]);
      tube(hide,[[-.413,.786,-.048,.019],[-.36,.775,-.09,.014],[-.37,.83,-.164,.012]]);
      boneAt('chain');pendant(.181,.147,.176,1.1)
    }
    if(zom){
      boneAt('body');
      oval(raw,-.055,.355,.118,.104,.159,.047,-.025,11);
      for(let j=0;j<4;j++){
        const h=.441-.041*j;
        tube(bone,[[-.143,h,.075,.016],[-.115,h-.03,.145,.014],[-.018,h-.061,.166,.008]])
      }
      tube(cloth,[[.072,.547,-.081,.052],[.159,.511,.066,.094],[.122,.399,.112,.074],
        [.052,.22,.153,.051],[.083,.138,.131,.026]],9);
      band(hide,.557,.12,.109,.026,.029);
      for(let i=0;i<4;i++)thorn(-.131+i*.032,.514,-.076,.025,.069,-1,shade)
    }
    if(sk){
      for(let j=0;j<14;j++){
        const y=.039+j*.043,z=-.037-.048*sin(j*.237);
        band(j%2?bone:ivory,y,.034,.038,.024,z);
        line(bone,[0,y,z],[0,y+.028,z-.05],.018,.005)
      }
      ribs(.173,.131,true);
      for(const s of sides){
        oval(bone,.093*s,.021,-.012,.086,.076,.067,s*.028);
        tube(ivory,[[0,.472,.131,.014],[s*.11,.502,.091,.015],[s*.221,.499,0,.025]]);
        oval(bone,s*.104,.405,-.097,.073,.08,.02,.022*s)
      }
      oval(ivory,0,.401,.128,.028,.115,.017);
      band(cloth,.525,.114,.124,.053);
      boneAt('chain');pendant(-.11,.236,.087,.76)
    }
    if(gh||king){
      boneAt('body');
      loft(gh?0x294857:steel,[[-.096,.154,.129],[.081,.162,.132],[.198,.143,.125],
        [.357,.2,.154],[.449,.245,.152],[.518,.234,.137],[.553,.121,.094],[.597,.074,.079]],15);
      if(king){
        for(const s of sides){
          carapace(s,.232,.457);
          oval(iron,.102*s,.423,.109,.133,.129,.064,.018*s,12);
          tube(bronze,[[0,.288,.166,.012],[.116*s,.343,.166,.014],[.213*s,.44,.127,.009]]);
          tube(rim,[[0,.372,.183,.007],[.136*s,.415,.178,.006],[.184*s,.482,.132,.003]]);
        }
        for(let j=0;j<3;j++){
          const y=.144+j*.051;
          band(iron,y,.17+j*.009,.134+j*.009,.041);band(rim,y-.029,.171+j*.009,.138+j*.009,.006)
        }
        band(steel,.541,.178,.15,.055);band(bronze,.584,.172,.145,.012);
        oval(bronze,0,.445,.174,.047,.072,.022);
        oval(0x8c2821,0,.445,.196,.028,.049,.013);
        boneAt('chain');pendant(.166,.144,.106,1)
      }else{
        for(let i=0;i<6;i++)band(i%2?0x416575:0x538493,.372+i*.028,.236-i*.016,.165-i*.008,.025);
        for(const s of sides){
          tube(0x89b5b6,[[s*.196,.47,.09,.021],[s*.108,.348,.153,.019],[s*.04,.244,.153,.012],[0,.212,.159,.005]]);
          oval(0x2e535e,s*.196,.459,0,.106,.117,.138,-.026*s)
        }
        peg(eye,0,.219,.163,.029)
        for(const s of sides){
          for(let j=0;j<4;j++){
            const x=s*(.067+.038*j),y=.44-j*.019;
            tube(j===2?0x7da9b2:0x3e6572,[[x,y,.109,.024],[x*.92,y-.096,.139,.021],
              [x*1.08,y-.15,.161,.016],[x*.83,y-.246-.039*sin(j),.146,.001]],6)
          }
        }
      }
    }
    boneAt('body');
    if(!gh){
      const belt=og?.04:.061,d=og?.246:ab?.197:king?.155:.129;
      band(hide,belt,girth*1.045,d,.056,og?.036:0);
      band(leather,belt,girth*1.055,d*1.03,.039,og?.036:0);
      buckle(.003,belt,d+(og?.045:.011),.046);
      if(fine)for(let i=0;i<17;i++){
        const a=(i+1)*TAU/18;peg(bronze,sin(a)*girth*1.058,belt,cos(a)*d*1.04+(og?.036:0),.008)
      }
    }
    boneAt('skirt');
    const w=gh?.166:girth,depth=og?.239:ab?.197:.146;
    for(let j=0;j<(gh?16:12);j++){
      const a=j*TAU/(gh?16:12),x=sin(a),z=cos(a);
      const len=gh?.59+rnd()*.36:king?.27+.158*z*z:sk?.109+rnd()*.125:.149+rnd()*.132;
      const c=gh?[0x508392,0x355968,0x6d9ba4][j%3]:
        king?(j%6===0?cloth:iron):j%3===1?hide:j%2?cloth:leather;
      const path=[];
      for(let k=0;k<=4;k++){
        const q=k*.25;
        path.push([x*w*(1+.25*q)+.012*sin(q*6+j)*q,.064-q*len,z*depth*(1+.26*q)+
          (og?.031:0)-q*q*(gh?.21:.006),w*(gh?.249:.328)*(1-(k===4?(king?.13:.89):0)),.016])
      }
      // Place the thin edge along the skirt radius.
      const n=count(6),start=rest.length/3;
      for(const [px,py,pz,r]of path.slice().reverse()){
        for(let k=0;k<n;k++){
          const u=sin(k*TAU/n)*r,v=cos(k*TAU/n)*.016;
          pt(px+u*z+v*x,py,pz-u*x+v*z,linear(c),(.93+py*.45)*(.92+rnd()*.14))
        }
      }
      close(start,n,5);
      if(king&&j%6!==0)peg(bronze,x*w*1.23,.095-len,z*depth*1.26,.012)
    }
    if(gh||king){
      boneAt('cloak');
      for(let i=0;i<11;i++){
        const s=(i-5)*.2,l=gh?1.19+rnd()*.29:1.19+.09*rnd();
        tube(gh?(i%2?0x467682:0x304d5e):i%2?0x7a292a:0x591f25,[
          [s*.207,.491,-.125,.061,.054],[s*.23,.24,-.184,.047,.047],
          [s*.25,-.11,-.225,.047,.034],[s*.306,.48-l*.85,-.32,.054,.034],
          [s*.327,.48-l,-.442+.03*sin(i*2),gh?.005:.048,.011]],8)
      }
    }
    // Head, eye sockets, muzzle and speaking jaw move independently of the shoulders.
    boneAt('head');
    if(gh){
      loft(0x365666,[[-.102,.197,.108,-.037],[.013,.17,.136,-.033],[.157,.153,.145,-.034],
        [.274,.142,.151,-.019],[.337,.085,.11,-.05],[.403,.012,.017,-.164]],15);
      oval(0x132935,0,.151,.094,.134,.176,.094,0,16);
      for(const s of sides)tube(0x74a6aa,[[s*.189,-.081,.052,.031],
        [s*.143,.053,.126,.027],[s*.129,.178,.147,.022],[s*.079,.269,.172,.016],[0,.317,.152,.011]],9)
    }
    if(dead){
      const z=gh?.123:.045;
      oval(gh?0x699196:king?steel:bone,0,.164,z,.117,.143,.112,0,14);
      oval(gh?0x568489:bone,0,.093,z+.053,.087,.085,.086,0,11);
      for(const s of sides){
        oval(gh?0x153344:pitch,.052*s,.144,z+.092,.047,.045,.041,.009*s,11);
        oval(eye,.052*s,.139,z+.131,.022,gh?.015:.009,.007,s*.005,8);
        tube(gh?0x98c0bb:king?bronze:ivory,[[s*.003,.165,z+.139,.015],[s*.058,.189,z+.115,.021],
          [s*.099,.183,z+.073,.014]],7);
        if(!king)tube(gh?0x48727d:bone,[[s*.054,.051,z+.118,.015],[s*.096,.094,z+.094,.024],
          [s*.106,.113,z+.035,.022]],8)
      }
      oval(pitch,0,.094,z+.139,.019,.029,.011);
      if(!king){
        oval(pitch,0,.033,z+.118,.069,.032,.026);
        for(let i=-4;i<=4;i++)line(ivory,[i*.012,.07,z+.137-.001*i*i],[i*.012,.031,z+.145-.001*i*i],.007,.005,5)
      }
      if(king){
        loft(iron,[[.181,.134,.134,.035],[.214,.154,.143,.039],[.288,.13,.132,.023],[.341,.071,.086],[.365,.012,.033]],13);
        band(bronze,.206,.157,.152,.033,.042);
        for(let i=0;i<9;i++){
          const a=i*TAU/9,x=sin(a),q=cos(a),l=i%3?.119:.203;
          tube(bronze,[[x*.134,.204,.039+q*.128,.042],[x*.149,.281,.039+q*.14,.025],
            [x*.17,.219+l,.037+q*.154,.001]],6);
          peg(i%3?steel:0x8f211d,x*.155,.207,.038+q*.147,.018)
        }
        for(const s of sides){
          tube(iron,[[s*.122,.196,.09,.05],[s*.093,.088,.132,.045],[s*.068,-.021,.148,.028],
            [s*.041,-.064,.162,.001]],7);
          tube(bronze,[[s*.125,.193,.139,.019],[s*.087,.104,.172,.009],[s*.068,-.018,.177,.004]]);
          for(let i=0;i<4;i++)line(iron,[s*.016,.117-i*.024,.195],[s*.083,.116-i*.025,.168],.012)
        }
        line(bronze,[0,.225,.196],[0,.052,.207],.021,.008);
        peg(0x1ff6622,0,.228,.21,.016);
        band(steel,-.006,.104,.1,.041,.078)
      }else{
        boneAt('jaw');
        tube(gh?0x659090:bone,[[-.094,.096,z+.056,.018],[-.064,.006,z+.103,.019],
          [0,-.002,z+.125,.025],[.064,.006,z+.103,.019],[.094,.096,z+.056,.018]],8);
        if(fine)for(let i=-4;i<=4;i++)line(bone,[i*.011,.008,z+.136-.001*i*i],[i*.011,.027,z+.139-.001*i*i],.006,.005,5)
      }
    }else if(!pirate){
      const u=og?1.11:ab?1:.85;
      loft(skin,[[-.017,.067*u,.083,.064],[.028,.122*u,.113,.064],[.095,.143*u,.123,.059],
       [.184,.136*u,.126,.052],[.235,.115*u,.111,.044],[.272,.079*u,.077,.032],[.286,.028,.04,.027]],16,.029);
      for(const s of sides){
        if(!ab&&!zom)tube(warm,[[.119*s*u,.109,.039,.041],[.169*s*u,.141,.026,.045],
          [.189*s*u,.187,.007,.026],[(og?.238:.194)*s*u,.205,-.015,.002]],9);
        oval(shade,.061*s*u,.144,.151,.059*u,.045,.029,s*.012,11);
        oval(og?pale:skin,.063*s*u,.101,.153,.057,.042,.037,.021*s,10);
        if(!ab||s!==-1){
          oval(eye,.057*s*u,.139,.179,.023,.014,.011,.004*s,9);
          if(!zom)oval(pitch,.055*s*u,.138,.19,.005,.01,.004,0,6);
          oval(og?skin:warm,.063*s*u,.182,.163,.073*u,.032,.041,.026*s,11);
        }else{
          oval(dried,-.057,.146,.164,.051,.037,.022);
          seam([-.115,.197,.165],[-.017,.131,.203],.006)
        }
        if(!zom)oval(pitch,s*.021,.103,.232,.013,.006,.007,0,7)
      }
      oval(zom?dried:warm,0,.134,.186,.039,.073,.036,0,10);
      if(og)oval(warm,0,.105,.204,.056,.031,.038,0,11);
      if(ab){
        tube(shade,[[-.053,.102,.201,.023],[.001,.123,.215,.032],[.048,.091,.204,.024]],8);
        oval(dried,-.013,.091,.217,.046,.036,.014);
        for(let j=-2;j<=2;j++)line(ivory,[j*.014,.104,.226],[j*.013,.076+.007*(j%2),.238],.006,.002)
      }
      oval(gum,0,.049,.185,.113*u,.037,.036,.01,12);
      for(let j=-4;j<=4;j++)if((j+6)%4||og)line(bone,[j*.018,.074,.217-.0013*j*j],
        [j*.018,.054-(ab?.008*rnd():0),.223-.0013*j*j],.011,.006,6);
      if(og){
        hoop(bronze,0,.077,.245,.032,.032,.007);
        hoop(bronze,-.172,.085,.052,.026,.038,.006);
        for(let j=-4;j<=4;j++)tube(0x362822,[[j*.014,.258,.048,.023],[j*.013,.321,.003,.019],
          [j*.012,.315,-.095,.004]],6)
      }else if(ab){
        seam([.006,.277,.106],[.093,.197,.166],.006);
        for(let i=0;i<5;i++)thorn(-.124+.019*i,.211+i*.009,.018,.018,.058+rnd()*.055,-1);
        oval(raw,.093,.048,.157,.048,.034,.052)
      }else{
        for(let i=0;i<13;i++){
          const a=rnd()*TAU;line(0x3c3530,[sin(a)*.093,.237,.032+cos(a)*.081],
            [sin(a)*.109,.308-.036*rnd(),.02+cos(a)*.106],.014,.002,5)
        }
        seam([-.085,.213,.135],[-.016,.245,.158],.005)
      }
      boneAt('jaw');
      oval(skin,0,.012,.13,.112*u,.066,.09,ab?-.024:0,13);
      if(ab){
        tube(raw,[[-.099,.063,.131,.035],[-.107,-.018,.151,.041],
          [-.074,-.063,.183,.034],[-.022,-.082,.225,.036],[.038,-.043,.244,.016]],8);
        for(let i=0;i<6;i++)line(bone,[-.091+.019*i,-.042-.01*sin(i),.21+.005*i],
          [-.097+.02*i,.007+(i%3)*.014,.247],.009,.001);
      }
      oval(warm,0,.025,.192,.097,.02,.037,0,10);
      for(const s of sides){
        if(og)tube(ivory,[[s*.086,.009,.192,.026],[s*.101,.048,.222,.019],
          [s*.107,.091,.232,.012],[s*.104,og?.134:.103,.224,.001]],9);
        if(fine)for(let i=1;i<4;i++)line(bone,[s*.017*i,.033,.225],[s*.017*i,.047,.226],.008,.005)
      }
    }
    function shaft(L,W,upper,leg,side){
      const sign=leg?-1:1;
      if(sk){
        const off=upper?0:W*.23;
        tube(bone,[[0,.013,0,W*.78],[0,-.054,0,W*.47],[off,-L*.62,sign*.014,W*.32],
          [off,-L+.05,0,W*.39],[0,-L,0,W*.75]],8);
        if(!upper)tube(ivory,[[0,0,0,W*.63],[-W*.51,-L*.46,0,W*.217],[-.015,-L,.002,W*.44]]);
        for(const s of sides)oval(ivory,W*.31*s,-L,0,W*.5,W*.48,W*.58,0,7);
        if(leg&&!upper)oval(ivory,0,0,.034,.041,.048,.026,0,9);
        return
      }
      if(gh){
        loft(0x436d7b,[[-L-.04,W*1.12,W*1.18],[-L*.86,W*1.06,W*1.04],[-L*.37,W*.95,W],
          [-.03,W*1.21,W*1.24],[.055,W*.75,W*.84]],10,.13);
        band(0x86b1ad,-L+.007,W*1.12,W*1.19,.024);
        return
      }
      const c=pirate?(leg?0x383333:0x253239):king?iron:(leg&&(upper||zom))?cloth:(ab&&side===-1)?warm:skin;
      loft(c,[[-L-.033,W*.51,W*.47],[-L,W*.675,W*.616],[-L*.831,W*.68,W*.62],
        [-L*.496,W*.95,W*.96,.009*sign],[-L*.305,W*1.064,W*1.029,.008*sign],
        [-L*.124,W*1.045,W*.958],[0,W*.941,W*.88],[W*.719,W*.48,W*.491],
        [W*.818,.007,.007]],12,.033);
      if(!king){
        if(!og||upper)oval(c,0,-L*.42,sign*W*.46,W*.819,L*.407,W*.665,side*.017,11);
        if(leg&&upper)band(hide,-L*.705,W*.96,W*1.064,.028)
      }
      if(king||og&&!upper){
        const r=W*(king?1.17:1.16);
        loft(king||side===1?iron:leather,[[-L+.006,r*.739,r*.727],[-L*.679,r*.905,r*.957],
         [-L*.244,r,r*1.059],[-L*.139,r*.948,r]],9);
        for(const [j,q]of [[.183,1.05],[.77,.921],[.93,.827]])band(king?bronze:rim,-L*j,r*q,r*q*1.052,.014);
        if(king){
          line(bronze,[0,-L*.16,r*1.1],[0,-L*.94,r*.721],.012,.007);
          oval(iron,0,-.004,r*.742,r*.95,r*.89,r*.422,0,9)
        }
        if(!leg&&!upper)for(let i=1;i<=3;i++)thorn(side*r*.806,-L*i*.21,0,r*.243,r*.75,side,rim)
      }
      if(ab&&side===-1&&!leg){
        for(let j=0;j<3;j++)thorn(-W*.809,-L*(.2+.274*j),.044,.036,.111,-1);
        band(hide,-L*.749,W*.995,W*1.061,.041);
        band(rim,-L*.697,W*1.025,W*1.119,.008)
      }
      if(zom&&side===1&&!leg){
        band(hide,-L*.24,1.09*W,W*1.24,.031);
        oval(raw,0,-L*.594,W*.88,W*.466,L*.347,W*.34);
        line(bone,[-.012,-L*.427,W*1.25],[.01,-L*.764,W*1.099],.011,.007)
      }
    }
    for(const s of sides){
      const suffix=s===1?'L':'R';
      for(const leg of [false,true]){
        if(leg&&gh)continue;
        const W=leg?(og?.142:ab?.128:king?.106:sk?.056:.083):
          og?.124:ab?(s===-1?.164:.089):sk?.042:king?.094:gh?.072:.069;
        const len=leg?.41:.28;
        boneAt((leg?'thigh':'upper')+suffix);shaft(len,W,true,leg,s);
        boneAt((leg?'shin':'fore')+suffix);shaft(len,W*(leg?.811:.937),false,leg,s);
        if(leg){
          boneAt('foot'+suffix);
          const width=W*(sk?.94:.761);
          if(king||zom||og||pirate){
            loft(king?iron:leather,[[-.074,width,.145,.057],[-.042,width*1.05,.15,.057],[.004,width*.95,.147,.057],
              [.059,width*.846,.105,.021],[.086,width*.756,.072]],10);
            band(king?bronze:pitch,-.057,width*1.08,.152,.018,.056);
            if(king||og)oval(iron,0,-.018,.131,width*1.03,.048,.095,0,9);
          }else{
            oval(sk?bone:skin,0,-.021,.033,width,.054,.119);
            for(let i=0;i<5;i++){
              const x=(i-2)*width*.394*s,d=.177-i*.011;
              line(sk?bone:skin,[x*.67,-.015,.051],[x,-.046,d],width*.263,width*.17);
              line(ivory,[x,-.046,d-.005],[x,-.061,d+.023],.011,.003)
            }
          }
        }else{
          boneAt('hand'+suffix);
          const hand=ab&&s===-1?1.61:og?1.31:gh?1.31:king?1.08:.98,
            cl=sk?bone:gh?0x9ac4c4:king?iron:skin;
          if(!sk)oval(cl,0,-.037*hand,.006,.067*hand,.092*hand,.048*hand,s*.007,9);
          for(let i=0;i<4;i++){
            const x=(i-1.5)*.029*s*hand,l=(.164-.013*abs(i-1.3))*hand,r=(sk?.01:.016)*hand;
            if(sk)line(bone,[0,0,0],[x,-.084,.009],r,r*.89);
            tube(cl,[[x*.912,-.074*hand,.006,r*1.07],[x*1.07,-l*.78,.017,r],[x*1.08,-l,.039*hand,r*.83],
              [x*.89,-l+.011,.071*hand,r*.542]],6);
            if(ab||gh||zom)line(ivory,[x*.91,-l+.011,.07*hand],[x*.678,-l+.027,.11*hand],r*.732,.001)
          }
          tube(cl,[[-.039*s*hand,-.023,.011,.026*hand],[-.078*s*hand,-.057,.046,.021*hand],
            [-.071*s*hand,-.081,.073,.013*hand]],7);
        }
      }
    }
    if(style==='ash_cultist'||style==='warden_hollow'){
      boneAt('head');
      loft(style==='warden_hollow'?0x261c32:0x52342e,[[-.039,.143,.103,-.011],[.13,.151,.111,-.01],
        [.247,.14,.123,.017],[.309,.106,.138,.008],[.376,.036,.071,-.036]],13);
      for(const s of sides)tube(0x66473b,[[s*.145,-.054,.103,.038],[s*.13,.12,.12,.029],[s*.116,.219,.123,.026],[0,.298,.14,.024]]);
      boneAt('body');band(0x512134,.526,.179,.146,.045)
    }else if(style==='ash_knight'){
      boneAt('body');carapace(-1,.234,.449);carapace(1,.234,.449);
      boneAt('head');band(iron,.237,.146,.158,.047,.034);band(bronze,.201,.151,.169,.013,.033);
      oval(steel,0,.259,.028,.127,.087,.14)
    }
    // Additional surface damage is hidden until the actor loses health.
    if(!gh){
      for(let i=0;i<3;i++){
        boneAt('wound'+i);
        const x=[.085,-.088,0][i],z=og?.222:ab?.225:sk?.149:king?.177:.161;
        for(let j=0;j<3;j++){
          const h=.391+.014*j-.024*i;
          tube(sk||king?0x171818:dried,[[x-.049,h+.054,z,.001],[x,h,z+.008,.006],[x+.028,h-.033,z,.001]],5)
        }
      }
    }
    if(rest.length/3>65535)throw Error('Monster mesh exceeds 16-bit index range');
    normal.length=rest.length;normal.fill(0);
    for(let i=0;i<index.length;i+=3){
      const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
      const ax=rest[b]-rest[a],ay=rest[b+1]-rest[a+1],az=rest[b+2]-rest[a+2],
        bx=rest[c]-rest[a],by=rest[c+1]-rest[a+1],bz=rest[c+2]-rest[a+2];
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
      for(let j=i;j<i+3;j++){const v=index[j]*3;normal[v]+=x;normal[v+1]+=y;normal[v+2]+=z}
    }
    for(let i=0;i<normal.length;i+=3){
      const k=hypot(normal[i],normal[i+1],normal[i+2]);
      if(k<1e-10)normal[i+1]=1;
      else{normal[i]/=k;normal[i+1]/=k;normal[i+2]/=k}
    }
    const hues={spectre:[.27,.45,.75],wraith:[.19,.098,.132],warden_pale:[1.8,1.48,1.39],
      warden_hollow:[.65,.44,.76],warden_hunger:[.94,.32,.32],warden:[.49,.73,.99],
      warden_bloat:[.78,.686,.62],black_knight:[.49,.53,.62]};
    const hue=hues[style];
    if(hue)for(let i=0;i<base.length;i+=3){
      if(style==='wraith'&&base[i+1]>1.1){base[i]=2.1;base[i+1]=.049;base[i+2]=.032}
      else{base[i]*=hue[0];base[i+1]*=hue[1];base[i+2]*=hue[2]}
    }
    const F=Float32Array;
    return {kind,fine,rest:new F(rest),base:new F(base),dir:new F(normal),groups,
       pos:new F(rest),normal:new F(normal),color:new F(base),index:new Uint16Array(index)};
  }
  return {make,kinds};
})();

