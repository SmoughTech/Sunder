// Browsers and rooting animals. The same rest mesh serves a band of young
// or a colour variant. All moving joints and expression clocks are per animal.
const WildHerd=(()=>{
  const T=THREE,V=T.Vector3,{sin,cos,abs,min,max,sqrt,PI}=Math,tau=PI*2;
  const cache=new Map(),clamp01=x=>max(0,min(1,x)),mix=(a,b,k)=>a+(b-a)*k;
  let texture,visits=0;
  function pelage(){
    const c=document.createElement('canvas'),r=GX.rng(249845);c.width=c.height=256;
    const g=c.getContext('2d');
    g.fillStyle='#e8e0d4';g.fillRect(0,0,256,256);
    for(let n=0;n<8700;n++){
      const x=r()*256,y=r()*256,L=2+13*r(),lean=sin(.078*x+.1*sin(y))*.22+(r()-.5)*.21;
      g.globalAlpha=.07+r()*.26;g.strokeStyle=r()<.47?'#685d55':'#ffffff';g.lineWidth=.25+r()*.91;
      for(let k=0;k<(y+L>256?2:1);k++){
        const t=y-256*k;
        g.beginPath();g.moveTo(x,t);g.lineTo(x+L*lean,t+L);g.stroke();
      }
    }
    const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;return t
  }
  function batch(){
    const pos=[],rgb=[],uv=[],idx=[];
    const vertex=(x,y,z,c,u=0,v=0)=>{
      pos.push(x,y,z);rgb.push(c.r,c.g,c.b);uv.push(u,v);return pos.length/3-1
    };
    const quad=(a,b,c,d)=>idx.push(a,b,c,a,c,d);
    // A row is z, half width, bottom, top [, x centre].
    function skin(rows,n,color,curve){
      for(let i=0;i<rows.length;i++){
        const [z,w,bot,top,x=0]=rows[i],t=i/(rows.length-1);
        for(let j=0;j<=n;j++){
          const a=tau*j/n,u=cos(a),v=sin(a),c=typeof color==='function'?color(v,t,u,z):color;
          const K=curve?curve(v,t):1;
          const k=vertex(x+w*K*u,(top+bot)*.5+(top-bot)*.5*v,z,c,2*j/n,2.8*t);
          if(i&&j)quad(k-n-2,k-n-1,k,k-1)
        }
      }
    }
    function bulb(x,y,z,w,h,l,c,n=9,m=6){
      const rows=[];
      for(let i=0;i<=m;i++){
        const a=PI*(i/m-.5);
        rows.push([z+l*sin(a),w*cos(a),y-h*cos(a),y+h*cos(a),x])
      }
      skin(rows,n,c)
    }
    function tine(points,n,col){
      let side=new V(1,0,0);
      for(let i=0;i<points.length;i++){
        const p=points[i],a=points[max(i-1,0)],b=points[min(i+1,points.length-1)];
        const d=new V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
        if(abs(side.dot(d))>.97)side.set(0,0,1);
        const front=new V().crossVectors(d,side).normalize();
        side.crossVectors(front,d).normalize();
        for(let j=0;j<=n;j++){
          const angle=tau*j/n,x=cos(angle)*p[3],y=sin(angle)*p[3];
          const c=typeof col==='function'?col(i/(points.length-1),i,j):col;
          const k=vertex(p[0]+side.x*x+front.x*y,p[1]+side.y*x+front.y*y,p[2]+side.z*x+front.z*y,c,j/n,i*.16);
          if(i&&j)quad(k-n-2,k-n-1,k,k-1)
        }
      }
    }
    function tuft(x,y,z,wx,wy,dx,dy,dz,col,tip){
      const a=vertex(x-wx,y-wy,z,col),b=vertex(x+wx,y+wy,z,col),c=vertex(x+dx,y+dy,z+dz,tip||col);
      idx.push(a,b,c)
    }
    function mesh(mat,name,shadow=true){
      const g=new T.BufferGeometry();
      for(const [a,l,n]of [['position',pos,3],['color',rgb,3],['uv',uv,2]])g.setAttribute(a,new T.Float32BufferAttribute(l,n));
      g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
      const o=new T.Mesh(g,mat);o.castShadow=shadow;o.receiveShadow=true;o.name=name;
      return o
    }
    return {skin,bulb,tine,tuft,mesh}
  }
  function template(b,col,k){
    const D=b.D,elk=b.sp==='elk',goat=b.sp==='goat',boar=b.sp==='boar',deer=b.sp==='deer',young=b.ag<.75;
    const cattle=b.sp==='cattle',bull=cattle&&b.sex==='m'&&b.ag>=1,calf=cattle&&b.ag<1;
    const W=D.bw,H=D.bh,L=D.len,R=D.headR*(cattle?bull?1.17:1.05:boar?1.145:goat?1.153:1.31),F=D.headL,N=D.neckL;
    const r=GX.rng(84213+col%127),C=x=>new T.Color(x);
    const base=cattle?C(col).lerp(C(0xcc844a),calf?.38:bull?0:.13):C(col).lerp(C(elk?0xb08052:boar?0x664538:goat?0xe9e2c8:0xbd753a),elk?.61:.34);
    const bright=base.clone().multiplyScalar(1.37),mid=base.clone().multiplyScalar(.72),dark=base.clone().multiplyScalar(.42);
    const mane=cattle?base.clone().multiplyScalar(bull?.45:.68):elk?C(0x4c3528):boar?C(0x423027):mid;
    const cream=C(cattle?0xe9cc9b:boar?0x9f704d:elk?0xe5c797:goat?0xfff6df:0xffe8ba);
    const coal=C(0x211a1b),umber=C(0x664832),ivory=C(0xffeac2);
    const fleece=new T.MeshStandardMaterial({map:texture??=pelage(),roughness:.93,vertexColors:true,side:T.DoubleSide});
    const bone=new T.MeshStandardMaterial({roughness:.74,vertexColors:true,side:T.DoubleSide});
    const wet=new T.MeshStandardMaterial({roughness:.22,vertexColors:true,side:T.DoubleSide});
    const body=batch(),neck=batch(),head=batch(),rack=batch(),tail=batch(),fur=batch(),ruff=batch();
    // Shoulder blade, high withers, ribs, belly and sacrum.
    const rows=cattle?[
      [-.51,.01,-.04,-.03],[-.49,.51,-.56,.51],[-.437,.86,-.78,.86],[-.35,1,-.84,1],[-.28,.98,-.77,.96],
      [-.18,.94,-.85,.91],[-.09,.97,-.95,.89],[.04,1.04,-1.01,.94],[.15,1.03,-1.06,bull?1.1:1],
      [.243,1.06,-1.09,bull?1.25:1.1],[.331,1.04,-1.03,bull?1.24:1.08],[.42,.91,-.91,.96],
      [.5,.66,-.71,.67],[.551,.26,-.36,.39],[.563,0,0,0]
    ]:boar?[
      [-.521,.014,-.03,-.02],[-.486,.49,-.58,.49],[-.412,.77,-.75,.66],[-.31,.9,-.77,.83],[-.1,.94,-.89,.95],
      [.065,1.01,-1.01,1.09],[.196,1.045,-1,1.18],[.308,1.01,-.96,1.16],[.416,.88,-.8,.9],[.49,.62,-.53,.6],[.552,.01,.13,.14]
    ]:[
      [-.507,.01,-.02,-.01],[-.485,.41,-.47,.54],[-.432,.784,-.65,.84],[-.367,.95,-.71,.97],[-.29,1,-.65,.977],
      [-.222,.919,-.61,.93],[-.13,.9,-.68,.92],[.024,.963,-.89,.98],[.153,1,-1,1.02],[.26,.98,-.98,1.09],
      [.347,.912,-.9,1.04],[.425,.812,-.77,.85],[.491,.57,-.473,.68],[.535,.24,-.13,.45],[.54,.01,.14,.15]
    ];
    function coat(y,t,x,z){
      const u=z/L;
      const c=base.clone().lerp(bright,.56*(1-abs(y)));
      if(cattle){
        c.lerp(mane,clamp01(4.8*(u-.11)));
        c.lerp(cream,clamp01((-y-.66)*3)*.59);
        // The pale dorsal stripe tapers to a point above the shoulder.
        return c.lerp(cream,clamp01((y-.972)*36)*clamp01((.28-u)*3)*.48)
      }
      if(y<-.52)c.lerp(cream,clamp01((-y-.52)*2.35)*(goat?.6:boar?.26:.87));
      if(y>.78)c.lerp(dark,clamp01((y-.78)*3.2));
      if(elk||deer)c.lerp(cream,clamp01((-u-.384)*13)*clamp01((.78-y)*2.4));
      if(elk||boar)c.lerp(mane,clamp01((u-.16)*2.84+y*.18+(boar?.09:0)));
      if(boar&&young)c.lerp(cream,.78*clamp01(1-abs(.8-y)*5)*clamp01(2-u*7));
      if(goat)c.lerp(cream,.38);
      return c
    }
    body.skin(rows.map(([z,w,a,h])=>[z*L,w*W,a*H,h*H]),18,coat,y=>1-.069*y);
    const flecks=[];
    for(let i=0;i<3;i++)for(let j=0;j<8;j++)flecks.push([-.38+j*.094+r()*.053,.08+.24*i+r()*.14]);
    for(let i=0;i<(boar?1350:906);i++){
      const ix=1+r()*(rows.length-3.2),l=Math.floor(ix),a=rows[l],h=rows[l+1],q=ix-l;
      const theta=r()*tau,v=sin(theta),u=cos(theta),z=mix(a[0],h[0],q);
      const x=W*mix(a[1],h[1],q)*u*(1-.069*v);
      const y=H*mix(mix(a[2],h[2],q),mix(a[3],h[3],q),.5+.5*v);
      const crest=boar&&v>.86;
      const span=(crest?.206*clamp01(1.67+z*3.12):goat?.208:.117)*(.43+r()*.81),w=H*(crest?.063:.03);
      const c=crest?mane.clone():coat(v,0,u,z*L);
      const tip=c.clone().multiplyScalar(.8+.98*r());
      const lift=crest?1.35:bull&&v>.89&&z>.13?.85:.5*v-.29;
      fur.tuft(x*.988,y*.99,z*L,-v*w,u*w,.26*u*span*W,span*H*lift,-span*L*.38,c.multiplyScalar(.79),tip);
    }
    if(young&&(elk||deer)){
      for(const [z,y] of flecks){
        const i=rows.findIndex(row=>row[0]>z),a=rows[i-1],h=rows[i],q=(z-a[0])/(h[0]-a[0]);
        const v=2*(y-mix(a[2],h[2],q))/(mix(a[3],h[3],q)-mix(a[2],h[2],q))-1;
        if(abs(v)>.93)continue;
        for(const s of [-1,1])body.bulb(s*W*mix(a[1],h[1],q)*sqrt(1-v*v)*(1-.069*v)*.988,H*y,L*z,.008,.014,.021,cream,5,3)
      }
    }
    // The neck's local +z is its long axis. Its base runs well into the
    // brisket, so a deep browsing pose never exposes a gap at the withers.
    const A=(boar?.97:goat?1.52:elk?1.52:1.31)*D.neckR;
    const throat=cattle?[
      [-.48,.03,-.38,-.35],[-.32,.76,-1.26,.67],[-.12,1.08,-1.65,.92],[.18,1.02,-1.71,1.05],
      [.42,.86,-1.49,.97],[.73,.67,-1.09,.74],[.97,.57,-.82,.55],[1.17,.02,-.12,-.1]
    ]:boar?[
      [-1.72,.52,-.87,.69],[-1.19,.95,-1.28,.97],[-.61,1.12,-1.66,1.09],[.02,1.12,-1.7,1.07],[.77,.96,-1.5,.93],[1.27,.873,-1.23,.82],[1.69,.61,-1.07,.41],[1.94,.01,-.6,-.58]
    ]:[[-.28,.05,-.29,-.27],[-.235,.85,-1.27,.51],[-.11,1.14,-1.58,.81],[.14,1.12,-1.53,1.11],[.35,1,-1.26,1.08],[.63,.79,-.95,.95],[.87,.65,-.78,.83],[1.02,.6,-.65,.68],[1.11,.01,.04,.05]];
    neck.skin(throat.map(([z,w,u,v])=>[N*z,A*w,A*u,A*v]),16,
      (y,t)=>base.clone().lerp(mane,elk||boar||cattle?.84:.18).lerp(cream,(deer||goat)?clamp01((-y-.35)*1.8)*t:0).multiplyScalar(1.04-.28*y*y));
    if(cattle&&!calf){
      // Fold of loose hide below the throat.
      neck.skin([[.01,.02,-.73,-.65],[.29,.32,-1.72,-.61],[.43,.23,bull?-1.87:-1.68,-.73],
        [.55,.19,bull?-1.74:-1.53,-.72],[.71,.18,-1.29,-.65],[.89,.15,-1.04,-.49],[1.01,0,-.56,-.56]]
        .map(([z,w,u,v])=>[N*z,A*w,A*u,A*v]),10,mane);
    }
    for(let i=0;i<(elk||goat?486:235);i++){
      const t=boar?r()*1.88-.69:r()*.87-.1,a=tau*r(),y=sin(a),x=cos(a),m=(.15+r()*.41)*A;
      const j=throat.findIndex(q=>q[0]>t),l=throat[j-1],h=throat[j],s=(t-l[0])/(h[0]-l[0]);
      const w=mix(l[1],h[1],s)*A,py=mix(mix(l[2],h[2],s),mix(l[3],h[3],s),.5+.5*y)*A;
      const c=elk||boar||cattle?mane:base.clone().lerp(cream,clamp01((-y-.35)*1.8)*clamp01(t));
      ruff.tuft(w*x*.968,py*.968,N*t,.048*A*y,-.048*A*x,m*.5*x,m*(y-.19)*.59,-m,c,c.clone().multiplyScalar(.88+r()*.33))
    }
    // Eye socket, cheekbone, nasal bridge and the rounded lip are a single
    // contoured head. A darker cap and bleached cheeks retain the silhouette
    // from the usual high camera angle.
    const face=cattle?[
      [-.2,0,0,0],[-.12,.79,-.73,.91],[.04,1.03,-.95,1.08],[.19,1.07,-1.04,1.07],[.29,1,-1,.95],
      [.438,.87,-.92,.73],[.58,.71,-.78,.65],[.72,.66,-.71,.55],[.826,.71,-.63,.52],
      [.92,.72,-.53,.42],[.986,.51,-.43,.31],[1,0,-.03,-.03]
    ]:boar?[
      [-.12,.02,0,.01],[-.04,.76,-.81,.8],[.11,.96,-.95,1.16],[.26,.97,-.94,1.07],[.43,.84,-.92,.72],
      [.6,.67,-.83,.42],[.74,.56,-.72,.27],[.87,.44,-.52,.18],[.98,.43,-.44,.27],[1,.02,-.17,-.14]
    ]:[
      [-.165,.01,.04,.05],[-.102,.58,-.67,.78],[.014,.88,-.92,1.07],[.165,1.06,-1.091,1.09],[.258,1,-1.063,.96],
      [.355,.94,-.98,.82],[.43,.815,-.851,.69],[.59,.678,-.643,.55],[.73,.598,-.58,.397],
      [.855,.61,-.52,.36],[.935,.547,-.43,.341],[.983,.364,-.35,.234],[1,.035,-.04,-.022]
    ];
    head.skin(face.map(([z,w,bot,top])=>[z*F,w*R,bot*R,top*R*(goat?1.14:1)]),16,(v,t,u,z)=>{
      const c=base.clone().lerp(mane,elk||boar?.67:.19);
      if(cattle){
        const blaze=clamp01((v-.88)*10)*clamp01((z/F-.01)*7)*clamp01((.74-z/F)*4);
        return c.lerp(mane,.62).lerp(cream,blaze*(bull?.55:.93)).lerp(cream,clamp01((z/F-.69)*6));
      }
      if(v>.05)c.lerp(dark,v*.39);
      if(goat)c.lerp(cream,.44);
      if(!boar&&v<-.44)c.lerp(cream,min(1,(-v-.44)*1.86));
      if(z>.76*F&&!boar)c.lerp(cream,clamp01((z/F-.76)*7)*clamp01(.93-v));
      return c
    });
    const nose=boar?C(0x865342):goat?C(0x51403d):coal;
    head.bulb(0,(boar?-.081:.084)*R,F*.97,R*(cattle?.74:boar?.47:.513),R*(cattle?.411:boar?.399:.305),R*(boar?.251:.344),nose,12,7);
    head.bulb(0,-R*(cattle?.524:boar?.589:.493),F*(boar?.671:.773),R*(cattle?.607:.48),R*.18,F*(boar?.231:.201),boar?mid:cream,11,5);
    if(cattle)for(let i=0;i<64;i++){
      const x=r()-.5;
      head.tuft(R*x,R*(1.055-.45*x*x),F*r()*.15,.11*R,0,x*.29*R,R*(.056+.18*r()),-F*r()*.13,mane,bright);
    }
    const ears=[],eyes=[];
    for(const s of [-1,1]){
      head.bulb(s*R*(cattle?.398:boar?.244:.275),R*(boar?-.02:.105),F*.97+R*(boar?.199:.273),R*(cattle?.172:boar?.111:.107),R*(cattle?.143:boar?.172:.08),R*.053,C(0x090606),7,5);
      const stripe=(path,color,n=6)=>head.tine(path.map(([x,y,z,k])=>[x*s*R,y*R,z*F,k*R]),n,color);
      stripe(cattle?[[.61,-.32,.723,.013],[.647,-.35,.836,.04],[.62,-.32,.93,.047],[.19,-.28,.997,.024]]:
        boar?[[.672,-.39,.58,.018],[.56,-.416,.74,.042],[.416,-.423,.826,.009]]:
        [[.55,-.29,.689,.009],[.568,-.315,.811,.033],[.501,-.3,.913,.035],[.186,-.268,.994,.009]],coal);
      const outer=cattle?.937:boar?.759:.899,height=boar?.254:.307,z=boar?.404:.309,socket=goat?.185:boar?.119:.183;
      head.bulb(s*outer*R,height*R,z*F,.081*R,socket*1.19*R,socket*1.53*R,boar?dark:cream);
      head.bulb(s*(outer+.035)*R,height*R,z*F,.066*R,socket*.69*R,socket*1.34*R,dark);
      if(!boar){
        stripe([[.9,.43,.152,.015],[1,.49,.229,.085],[.978,.49,.32,.06],[.84,.41,.422,.01]],cattle?bright:goat?mid:cream);
        stripe([[.97,.16,.337,.048],[.832,.05,.433,.042],[.767,-.03,.47,.004]],dark);
      }else{
        stripe([[.969,.506,.25,.023],[.847,.469,.398,.089],[.73,.403,.493,.013]],mid);
        // Both cutters and upper whetters grow out of the lip.
        if(!young){
          stripe([[.49,-.51,.704,.119],[.672,-.43,.776,.152],[.814,-.218,.834,.126],[.862,.025,.843,.093],[.824,.243,.827,.059],[.72,.435,.777,.002]],ivory,9);
          stripe([[.542,-.038,.729,.105],[.692,-.056,.767,.097],[.751,.026,.787,.068],[.772,.166,.766,.002]],cream,7)
        }
      }
      const eye=batch();
      eye.bulb(0,0,0,R*socket*.41,R*socket*.98,R*socket*1.29,coal,9,6);
      eye.bulb(0,0,0,R*socket*.59,R*socket*.83,R*socket*1.093,goat?C(0xb5904a):C(0x6f391a),9,6);
      eye.bulb(s*R*socket*.326,0,R*socket*.093,R*socket*.419,R*socket*(goat?.21:.66),R*socket*.871,C(0x0c0a08),9,6);
      eye.bulb(s*.71*R*socket,.34*R*socket,-.19*R*socket,.119*R*socket,.142*R*socket,.142*R*socket,ivory,5,4);
      const iris=eye.mesh(wet,'Amber eye',false);
      iris.position.set(s*(outer+.081)*R,height*R,z*F);eyes.push(iris);
      const e=batch(),ew=D.ear[0]*(boar?.965:1.063),el=D.ear[1]*(boar?1.38:goat?1.06:1.44);
      // A flared ear with a pale fold and dark velvety hollow, pointing up.
      const a=[[0,.31,.26],[.28,.82,.4],[.56,1,.41],[.84,.615,.295],[1,.04,.036]];
      const whorl=(col,yShift,k,dep)=>{
        e.tine(a.map(([y,w])=>[0,y*el*k+yShift,y*el*.069+dep,w*ew*k]),8,col);
      };
      whorl(mid,0,1,0);
      whorl(boar?mane:cream,.089*el,.823,ew*.319);
      whorl(boar?C(0x905f4a):C(0xb87d60),.162*el,.668,ew*.596);
      const ear=e.mesh(fleece,'Listening ear');
      ear.position.set(s*(cattle?.829:.692)*R,(cattle?.16:.674)*R,.081*F);ear.scale.z=.46;
      ears.push(ear);
      if(cattle&&!calf){
        // Swept horns share the head batch. Both sexes have black tips.
        const scale=bull?1:.61;
        const sweep=[[0,0,0,.083],[.084,.05,-.025,.088],[.202,.081,-.043,.068],[.328,.114,-.057,.057],
          [.416,.175,-.078,.042],[.451,.251,-.092,.03],[.442,.337,-.102,.019],[.388,.437,-.111,0]];
        head.tine(sweep.map(([x,y,z,w])=>[s*(.635*R+scale*x),.594*R+scale*y,.069*F+scale*z,w*scale]),10,
          t=>umber.clone().lerp(ivory,clamp01(4*t)).lerp(coal,clamp01((t-.59)*4.4)));
      }
      if(goat&&!young){
        const beats=17;
        const hook=[];
        for(let i=0;i<=beats;i++){
          const t=i/beats,y=R*(.72+1.63*sin(t*1.47)),z=F*(.2-1.29*t);
          hook.push([s*R*(.43+.26*t+.23*t*t),y,z,R*(.317*(1-t)**.72)*(i%2?.894:1)]);
        }
        rack.tine(hook,8,(t,i)=>C(i%2?0x473d33:0x726354).lerp(coal,t*.7));
        // A forked goatee dangling perpendicular to the jaw.
        for(let i=0;i<31;i++){
          const x=R*(.07+r()*.335),y=-R*.59,t=F*(.575+r()*.118);
          head.tuft(x*s,y,t,R*.123,0,-x*s*.4,-R*(.61+r()*1.16),F*(.14+r()*.36),cream,mid);
        }
      }
      if(b.stag&&(deer||elk)&&b.ag>=.6){
        const scale=(elk?.992:.586)*(.843+.157*min(1,b.ag))*(.985+r()*.04),bias=.73;
        const xx=R*.484,yy=R*.745,zz=F*.144,ang=cos(bias),sn=sin(bias);
        const beam=(pts,child=false)=>{
          const path=pts.map(([x,y,z,w])=>[s*(xx+x*scale),yy+(ang*y+sn*z)*scale,zz+(-sn*y+ang*z)*scale,scale*w]);
          rack.tine(path,child?7:9,(t,i,j)=>umber.clone().lerp(ivory,child?.12+.88*t*t:.11+.73*t*t).multiplyScalar(j%2?1:.786))
        };
        const main=elk?[
          [0,-.009,0,.047],[.029,.095,.01,.047],[.083,.178,.061,.042],[.142,.249,.068,.038],[.217,.309,.041,.037],[.314,.372,-.052,.035],[.415,.481,-.204,.033],[.464,.59,-.363,.029],[.483,.728,-.528,.024],[.469,.813,-.687,.016],[.445,.862,-.77,0]
        ]:[
          [0,0,0,.052],[.058,.147,-.015,.048],[.176,.258,-.091,.043],[.287,.386,-.114,.037],[.358,.472,-.045,.033],[.374,.516,.082,.031],[.341,.553,.237,.023],[.281,.601,.375,.016],[.195,.634,.451,0]
        ];
        beam(main);
        if(elk){
          beam([[.067,.159,.045,.03],[.094,.177,.178,.026],[.109,.24,.332,.016],[.104,.337,.441,0]],true);
          beam([[.182,.274,.055,.026],[.177,.338,.161,.023],[.158,.456,.263,.012],[.142,.554,.296,0]],true);
          beam([[.314,.372,-.052,.031],[.303,.472,.017,.023],[.288,.599,.055,.014],[.277,.688,.067,0]],true);
          beam([[.414,.479,-.205,.027],[.423,.604,-.182,.024],[.404,.77,-.153,.014],[.37,.891,-.109,0]],true);
          beam([[.466,.583,-.351,.028],[.521,.687,-.317,.022],[.547,.81,-.292,.011],[.56,.891,-.254,0]],true);
          beam([[.482,.72,-.519,.02],[.441,.841,-.474,.017],[.393,.954,-.452,0]],true)
        }else{
          beam([[.044,.132,-.01,.032],[.032,.236,.019,.026],[.019,.334,.067,.018],[.018,.426,.103,0]],true);
          beam([[.28,.38,-.101,.029],[.294,.547,-.154,.02],[.264,.706,-.178,.016],[.213,.829,-.136,0]],true);
          beam([[.366,.491,.042,.03],[.384,.645,.012,.023],[.357,.833,-.018,.013],[.322,.895,.015,0]],true);
          beam([[.34,.55,.231,.026],[.381,.679,.216,.024],[.375,.796,.199,.013],[.339,.874,.202,0]],true)
        }
        for(let j=0;j<11;j++)rack.bulb(s*(xx+cos(tau*j/11)*.046*scale),yy+.023*scale,zz+sin(tau*j/11)*.043*scale,.017*scale,.028*scale,.017*scale,umber,5,3)
      }
    }
    const Tlen=D.tailL;
    if(cattle){
      tail.tine([[0,0,.031,.065],[0,-.12*Tlen,-.066,.047],[0,-.34*Tlen,-.086,.029],[0,-.69*Tlen,-.076,.022],
        [0,-.77*Tlen,-.074,.044],[0,-.9*Tlen,-.1,.065],[0,-1.07*Tlen,-.123,0]],9,t=>t<.58?mid:dark);
    }else if(boar){
      tail.tine([[0,0,0,.02],[.012,-.025,-.078,.012],[.037,-.084,-.085,.012],[.022,-.154,-.101,.01],[.016,-.204,-.115,.021],[.022,-.247,-.126,0]],7,dark)
    }else{
      tail.tine([[0,0,.017,.021],[0,-Tlen*.34,-.017,.047],[0,-Tlen*.68,-.029,.039],[0,-Tlen*1.09,-.032,.001]],9,(t,i,j)=>j===1||j===2||j===3?cream:goat?bright:mid)
    }
    const shell=body.mesh(fleece,'Carved hide'),trunk=neck.mesh(fleece,'Throat'),poll=head.mesh(fleece,'Muzzle'),fuzz=fur.mesh(fleece,'Guard hairs',false),maneF=ruff.mesh(fleece,'Ruff',false);
    shell.add(fuzz);trunk.add(maneF);
    const brush=tail.mesh(fleece,'Brush');brush.position.set(0,H*(boar?.48:.59),-L*.455);shell.add(brush);
    const horns=goat&&!young||b.stag&&b.ag>=.6&&(deer||elk)?rack.mesh(bone,goat?'Horn ridges':'Antler velvet'):null;
    if(horns)poll.add(horns);
    poll.add(...ears,...eyes);
    return {shell,trunk,poll,n:0,legColor:base.getHex(),sockColor:goat?mid.getHex():dark.getHex(),release(){
      for(const o of [shell,trunk,poll])o.traverse(m=>m.geometry.dispose());
      fleece.dispose();bone.dispose();wet.dispose();cache.delete(k)
    }}
  }

  function make(b){
    const D=b.D,col=D.cols[b.seed%D.cols.length];
    const key=[b.sp,col,b.stag?1:0,b.ag,b.sex||''].join('/');
    let form=cache.get(key);
    if(!form){form=template(b,col,key);cache.set(key,form)}
    form.n++;visits++;
    const root=new T.Group(),shell=form.shell.clone(),trunk=form.trunk.clone(),poll=form.poll.clone();
    root.name='Wild herd · '+b.sp;root.add(shell,trunk,poll);
    const eyes=poll.children.filter(m=>m.name==='Amber eye'),ears=poll.children.filter(m=>m.name==='Listening ear');
    const hairs=shell.children[0],brush=shell.children[1],ruff=trunk.children[0],boar=b.sp==='boar',goat=b.sp==='goat';
    const cattle=b.sp==='cattle',base=cattle?.107:goat?2.31:boar?.19:.47,seed=b.seed%151;
    const dir=new V(),zAxis=new V(0,0,1),twist=new T.Quaternion(),up=new V(0,1,0);
    let flick=0,pace=0,tailAngle=0,finished=false;
    function update(f,dt){
      const t=f.time+seed,still=b.state==='dead'||b.fall>0,run=f.run||0;
      const k=still?0:b.sleeping?.24:1;
      const breath=sin(t*2.6+run*.45)*k;
      shell.position.copy(f.body);shell.quaternion.copy(f.rotation);
      shell.scale.set(1+breath*.016,1+.01*breath,1);
      // Bury the base of the neck in the shoulder as the poll drops.
      const lower=f.graze*f.graze;
      trunk.position.copy(f.neck).lerp(f.body,.23*lower);
      trunk.position.y-=D.bh*.29*lower;
      dir.subVectors(f.skull,trunk.position);
      trunk.scale.set(1-.07*lower,1-.136*lower,dir.length()/D.neckL);
      trunk.quaternion.setFromUnitVectors(zAxis,dir.normalize());
      poll.position.copy(f.skull);
      dir.subVectors(f.nose,f.skull).normalize();
      poll.quaternion.setFromUnitVectors(zAxis,dir);
      const near=f.near!==false;
      const splay=cattle?1.44:boar?.68:goat?.824:.74;
      const scan=k*(1-run)*(.084*sin(t*1.42)+.029*sin(t*4.12))*(1-.74*f.graze);
      poll.quaternion.multiply(twist.setFromAxisAngle(up,scan));
      hairs.visible=ruff.visible=near;
      const blink=b.sleeping||still?.016:max(.014,min(1,abs(((t+.1)%(3.68+.13*(seed%7)))-.18)*10.2));
      const alert=clamp01(.71*f.bite+run*.52+f.graze*.24);
      for(let i=0;i<2;i++){
        const s=i?1:-1;
        const twitch=k*max(0,sin(t*2.071+i*4.281))**19;
        ears[i].rotation.set((boar?-.32:-.49)-run*.32-f.graze*.67-twitch*.21,
          s*(.17+twitch*.72+sin(t*2.27+s)*k*.15),-s*(splay+.2*alert+sin(t*2+i)*k*.055+.36*twitch),'XZY');
        eyes[i].visible=near;eyes[i].scale.y=blink;
      }
      const h=min(.05,max(0,dt||0));
      const target=k*(.104*sin(t*3.14)+.37*sin(1.98*t)*max(0,sin(.93*t))**5+.119*run*sin(f.phase));
      pace+=(target-flick)*h*158-h*pace*17;
      flick+=pace*h;tailAngle+=(k*run*.41-tailAngle)*(1-Math.exp(-7*h));
      brush.rotation.set(base+tailAngle,0,flick,'ZXY')
    }
    return {root,update,legColor:form.legColor,sockColor:form.sockColor,dispose(){
      if(finished)return;finished=true;
      if(!--form.n)form.release();
      if(!--visits&&texture){texture.dispose();texture=null}
    }}
  }
  return {make};
})();
