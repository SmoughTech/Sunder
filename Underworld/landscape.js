// Sunder's original swaying meadow, fern and tree assets are planted against
// the _uncut_ surface, then culled at each excavation. Props are scenery only.
window.DeepLandscape=(()=>{
  'use strict';
  const T=THREE,{max,min,abs,cos,sin,PI,sqrt,floor}=Math;
  const tau=2*PI, up=new T.Vector3(0,1,0);
  const sat=v=>min(1,max(0,v));

  // Bake coloured decorations into one geometry per finish per prop.
  function workshop(random){
    const timber=[0x895839,0x73472d,0x97633c,0xaf7846,0x916342];
    const wood=()=>timber[floor(random()*timber.length)];
    const iron=0x343a3c, steel=0x626664, brass=0xc28b45, rope=0xc39960;
    const sets=[[],[],[]];
    function part(g,col,x,y,z,f=0){
      const attr=new Float32Array(g.attributes.position.count*3);
      const c=new T.Color(col);
      for(let j=0;j<attr.length;j+=3)c.toArray(attr,j);
      g.setAttribute('color',new T.BufferAttribute(attr,3));
      g.translate(x,y,z);
      sets[f].push(g);
    }
    const box=(x,y,z,w,h,d,c,f=0)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,f);
    function shaft(x,y,z,X,Y,Z,r,base,tip,finish=0,n=8){
      const d=new T.Vector3(X-x,Y-y,Z-z),length=d.length();
      const g=new T.CylinderGeometry(base,r,length,n);
      g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize())));
      part(g,tip,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,finish);
    }
    function bar(x,y,z,X,Y,Z,width,depth,col,f=0){
      const d=new T.Vector3(X-x,Y-y,Z-z);
      const g=new T.BoxGeometry(width,d.length(),depth);
      g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize())));
      part(g,col,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,f)
    }
    function disc(x,y,z,r,h,c,f=0,n=10){
      part(new T.CylinderGeometry(r,r,h,n),c,x,y,z,f)
    }
    const hoop=(x,y,z,r,w,col,f=0,horizontal=false)=>{
      const g=new T.TorusGeometry(r,w,5,18);
      if(horizontal)g.rotateX(PI/2);
      part(g,col,x,y,z,f)
    };
    const knob=(x,y,z,r,c,f=1)=>part(new T.IcosahedronGeometry(r),c,x,y,z,f);
    function lantern(x,y,z){
      hoop(x,y+.445,z,.069,.016,brass,1);
      part(new T.CylinderGeometry(.06,.175,.113,8),iron,x,y+.315,z,1);
      for(const h of [.012,.265,.376])disc(x,y+h,z,h>.3?.069:.16,.038,brass,1,8);
      for(const i of [-1,1])for(const j of [-1,1])box(x+.095*i,y+.145,z+.095*j,.024,.25,.024,iron,1);
      disc(x,y+.14,z,.119,.25,0xffb139,2,8);
      disc(x,y+.14,z,.122,.165,0xffed99,2,8);
    }
    function post(x,z){
      box(x,.95,z,.133,2.1,.14,wood());
      box(x+.135,1.83,z,.57,.109,.142,wood());
      bar(x,1.5,z,x+.27,1.79,z,.075,.096,wood());
      for(const h of [.16,1.77,1.93])box(x,h,z,.16,.078,.158,iron,1);
      lantern(x+.33,1.30,z);
    }
    function pick(x,z){
      const h=1.12;
      shaft(x-.36,.015,z+.12,x+.055,h,z,.042,.047,0xb6814a,0);
      shaft(x-.338,.08,z+.11,x-.236,.358,z+.083,.05,.05,0x503427);
      box(x+.05,h-.05,z,.155,.155,.155,iron,1);
      shaft(x+.05,h-.05,z,x-.28,h+.02,z,.087,.053,steel,1);
      shaft(x-.28,h+.02,z,x-.51,h-.041,z,.053,.009,0xb9b7a9,1);
      shaft(x+.05,h-.05,z,x+.31,h-.2,z,.076,.048,steel,1);
      shaft(x+.31,h-.2,z,x+.44,h-.36,z,.05,.022,0x989e9e,1);
    }
    function cart(){
      // A short abandoned siding. Wood ties, a rail flange and end stops.
      for(let i=-3;i<=3;i++){
        const x=i*.51;
        box(x,.027,0,.197,.116,1.31+random()*.28,wood());
        for(const s of [-1,1]){
          box(x,.095,s*.44,.15,.023,.23,iron,1);
          knob(x,.115,s*.514,.022,brass)
        }
      }
      for(const s of [-1,1]){
        box(0,.13,s*.44,3.68,.075,.071,iron,1);
        box(0,.178,s*.44,3.7,.037,.11,steel,1);
        box(-1.46,.286,s*.44,.22,.19,.15,0x473326);
      }
      for(const a of [-.5,.5]){
        shaft(a,.444,-.6,a,.444,.6,.079,.079,iron,1);
        for(const z of [-.462,.462]){
          hoop(a,.444,z,.224,.041,iron,1);
          for(let j=0;j<7;j++)shaft(a,.444,z,a+.217*cos(j*tau/7),.444+.217*sin(j*tau/7),z,.021,.016,steel,1,5);
          shaft(a,.444,z-.077,a,.444,z+.077,.087,.087,steel,1);
          knob(a,.444,z+Math.sign(z)*.082,.05,brass);
        }
      }
      box(0,.678,0,1.68,.176,1.09,0x47342b);
      box(0,.763,0,1.6,.048,1.13,iron,1);
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const c=[0x7b3627,0xa1482e,0x8b3926][i],y=.88+i*.186;
          box(0,y,s*(.513+.028*i),1.61+.094*i,.181,.076,c);
          box(s*(.791+.047*i),y,0,.083,.181,1.08+.048*i,c);
        }
        box(0,1.365,s*.584,1.87,.082,.107,steel,1);
        box(s*.882,1.365,0,.106,.08,1.226,steel,1);
        for(const x of [-.71,0,.71]){
          bar(x,.74,s*.535,x,1.378,s*.63,.091,.048,iron,1);
          knob(x,.813,s*.563,.021,brass);
          knob(x,1.311,s*.649,.021,brass)
        }
      }
      box(0,1.25,0,1.69,.13,1.07,0x393232);
      for(let j=0;j<55;j++){
        const x=(random()-.5)*1.45,z=(random()-.5)*.875;
        const g=new T.DodecahedronGeometry(.091+random()*.135);
        g.rotateX(random()*2);g.rotateY(random()*6);g.scale(1,.73,1);
        const y=1.27+.175*(1-x*x-.9*z*z)+random()*.074;
        const c=[0x565155,0x474646,0x855a3f,0x524947,0x816448,0xc17a3c];
        part(g,c[floor(random()*c.length)],x,y,z)
      }
      pick(-.95,1.03);
      for(let i=0;i<5;i++)hoop(1.18,.135+i*.046,.02,.223-i*.007,.032,rope,0,true);
      post(-1.54,-.83)
    }
    function barrel(x,y,z,r){
      const h=r*2.7;
      const g=new T.LatheGeometry([new T.Vector2(.87*r,0),new T.Vector2(r,h*.42),new T.Vector2(r,h*.58),new T.Vector2(.87*r,h)],14);
      part(g,wood(),x,y,z);
      for(let i=0;i<14;i++){
        const u=r*cos(i*tau/14),v=r*sin(i*tau/14);
        shaft(x+u*.86,y,z+v*.86,x+u,y+h*.5,z+v,.009,.01,0x533824,0,4);
        shaft(x+u,y+h*.5,z+v,x+u*.86,y+h,z+v*.86,.01,.009,0x533824,0,4);
      }
      for(const t of [.055,.23,.78,.946]){
        disc(x,y+h*t,z,(t<.1||t>.9?.926:.983)*r,.057,iron,1,14);
      }
      disc(x,y+h-.019,z,r*.88,.03,0xab7844,0,14);
      for(let i=-2;i<=2;i++){
        const s=i*.3*r;
        box(x,y+h,z+s,2*sqrt(r*r*.734-s*s),.003,.013,0x6a432d)
      }
      disc(x+r*.31,y+h,z+r*.21,.043,.023,0x493124)
    }
    function crate(x,y,z,r){
      const t=r*.475;box(x,y+t,z,r*.91,r*.92,r*.91,0x6d4b31);
      for(const s of [-1,1]){
        for(let i=-1;i<=1;i++){
          box(x+i*r*.28,y+t,z+t*s,r*.272,r*.84,.027,wood());
          box(x+t*s,y+t,z+i*r*.28,.027,r*.84,r*.272,wood())
        }
        for(const d of [-1,1]){
          box(x+t*d,y+t,z+t*s,.083,r,.083,0xb88c56);
          box(x,y+t+t*d,z+t*s,r,.073,.065,0xa57545);
          box(x+t*s,y+t+t*d,z,.073,.073,r,0xbd8a57);
          knob(x+t*s,y+t+t*d,z+t+.041,.019,iron)
        }
        bar(x-t,.01+y,z+t*s,x+t,y+r,z+t*s,.078,.06,0xc3894e);
      }
      for(let j=-2;j<=2;j++)box(x+j*r*.169,y+t*1.978,z,r*.163,.032,r*.874,wood());
      bar(x-t,y+r,z-t,x+t,y+r,z+t,.087,.053,0xb58a5d)
    }
    function supplies(){
      // An ore survey board with tiny hammered tacks and a folded map.
      for(const s of [-1,1]){
        box(.68*s,.937,-.761,.127,2.19,.154,wood());
        box(.68*s,1.94,-.761,.16,.083,.18,iron,1);
        part(new T.ConeGeometry(.129,.156,4),0x61402c,.68*s,2.092,-.761)
      }
      for(let i=0;i<5;i++)box(0,1.14+.157*i,-.727,1.39+.066*random(),.154,.108,wood());
      box(0,1.894,-.714,1.716,.099,.265,0x673a28);
      box(.023,1.454,-.664,.715,.597,.04,0xd1ad77);
      for(const d of [-1,1])for(const s of [-1,1])knob(.024+.303*d,1.46+.247*s,-.636,.024,iron);
      for(const p of [[-.237,1.46,-.13,1.62],[-.13,1.62,-.006,1.49],[-.006,1.49,.101,1.57],[.101,1.57,.227,1.427]])bar(p[0],p[1],-.638,p[2],p[3],-.638,.018,.008,0x694a30);
      bar(-.16,1.35,-.635,.213,1.35,-.635,.021,.007,0x84592f);
      bar(-.09,1.285,-.635,.15,1.285,-.635,.015,.007,0x84592f);
      disc(.266,1.285,-.627,.043,.046,0x933a29);
      crate(-.369,.01,-.019,.81);
      crate(.397,0,.106,.63);
      lantern(-.611,.836,.094);
      for(let i=0;i<4;i++)hoop(-.245,.83+i*.041,.011,.138-i*.006,.025,rope,0,true);
      barrel(1.016,0,-.31,.396);
      barrel(.786,0,.67,.302);
      barrel(1.418,0,.471,.277);
      pick(-.701,.717)
    }
    function logs(){
      for(const [z,y] of [[-.274,.13],[0,.137],[.277,.133],[-.134,.362],[.132,.36],[0,.595]]){
        const d=.884+random()*.12;
        shaft(-d,y,z,d,y,z,.138,.13,0x593d2a);
        for(const s of [-1,1])shaft(d*s,y,z,(d+.011)*s,y,z,.113,.111,0xd6a668)
      }
      for(const s of [-1,1]){
        box(s*.646,.253,.41,.085,.64,.082,0x704526);
        box(s*.646,.253,-.41,.085,.64,.082,0x704526)
      }
    }
    return {cart,supplies,logs,sets}
  }

  // A stalk, alternating leaves and two tiers of upward-facing petals.
  function bloom(colour){
    const p=[],c=[],n=[],tint=new T.Color();
    function tri(a,b,d,k){
      p.push(...a,...b,...d);
      tint.setHex(k);
      for(let j=0;j<3;j++){c.push(tint.r,tint.g,tint.b);n.push(0,1,0)}
    }
    const stem=0x627d39;
    tri([-.013,0,0],[.014,0,0],[.045,.368,.023],stem);
    tri([.02,.162,.006],[-.142,.274,.032],[.025,.206,.047],0x738849);
    tri([.03,.206,.018],[.164,.321,-.026],[.026,.261,-.026],0x859849);
    for(let j=0;j<6;j++){
      const a=j*tau/6;
      const petal=(a,r,y)=>[.045+r*cos(a),y,.023+r*sin(a)];
      tri([.045,.354,.023],petal(a-.44,.076,.393),petal(a+.44,.076,.393),colour);
      tri([.045,.401,.023],petal(a-.55,.029,.373),petal(a+.55,.029,.373),0xffac21)
    }
    return GX.geo(p,n,null,c)
  }

  function create(scene,rock,seed){
    const root=new T.Group();root.name='Upper Workings • prospector’s camp';scene.add(root);
    const random=GX.rng((seed|0)^0x9579a11),range=(a,b)=>a+(b-a)*random();
    const geometries=new Set(),materials=new Set(),batches=[],props=[],trees=[];
    const reserve=m=>{materials.add(m);return m};
    const metal=reserve(new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.58}));
    const paint=reserve(new T.MeshStandardMaterial({vertexColors:true,roughness:.92}));
    // r128 shares the active instancing program across draws of one material.
    // Keep the per-instance stone tint separate from the uninstanced timber.
    const gravelMat=reserve(new T.MeshStandardMaterial({roughness:.96,flatShading:true}));
    const light=reserve(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
    const soil=reserve(new T.MeshBasicMaterial({map:GX.tex('pool'),transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    const shadowGeo=new T.PlaneGeometry(1,1).rotateX(-PI/2);geometries.add(shadowGeo);
    const stencil=(parent,x,y,z,w,d)=>{
      const m=new T.Mesh(shadowGeo,soil);m.scale.set(w,1,d);m.position.set(x,y,z);parent.add(m)
    };
    function station(name,x,z,yaw,rx,rz){
      const w=workshop(random);w[name]();
      const group=new T.Group(),y=rock.surface(x,z);
      group.name=name;group.position.set(x,y,z);group.rotation.y=yaw;
      w.sets.forEach((a,i)=>{
        if(!a.length)return;
        const baked=GX.merge(a);geometries.add(baked);
        for(const g of a)g.dispose();
        const mesh=new T.Mesh(baked,[paint,metal,light][i]);mesh.castShadow=i!==2;mesh.receiveShadow=true;group.add(mesh);
      });
      for(const s of [-.4,.4])stencil(group,rx*s,.021,0,rx*2.34,rz*2.95);
      props.push({x,y,z,rx,rz,yaw,group});
      root.add(group)
    }
    station('cart',-4.89,4.145,-.38,1.877,1.005);
    station('supplies',4.3,4.121,-.24,1.51,1.04);
    station('logs',5.815,6.04,-.825,1.08,.49);

    // Sample at the same interval as the terrain mesh. Bilinear interpolation
    // keeps blade bases attached without evaluating procedural noise per blade.
    const N=161,heights=new Float32Array(N*N);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++)heights[j*N+i]=rock.surface(i*.5-40,j*.5-40);
    const patch=(x,z)=>.5+.23*sin(x*1.29+sin(z*.76))+.17*sin(z*1.15+x*.596)+.1*cos(x*2.86+z*2.19);
    function place(x,z,limit=.815){
      if(abs(x)>=39.87||abs(z)>=39.87)return;
      const u=2*x+80,v=2*z+80,i=floor(u),j=floor(v),k=j*N+i,dx=u-i,dz=v-j;
      const h=heights[k],a=heights[k+1]-h,b=heights[k+N]-h,c=heights[k+N+1]-a-b-h;
      const slope2=4*((a+c*dz)**2+(b+c*dx)**2);
      if(slope2>limit*limit)return;
      return h+a*dx+b*dz+c*dx*dz
    }
    function inCamp(x,z,margin){
      if(abs(x)>9||z<.4||z>8.2)return false;
      for(const p of props){
        const dx=x-p.x,dz=z-p.z,cs=cos(p.yaw),sn=sin(p.yaw);
        if(abs(cs*dx-sn*dz)<p.rx+margin&&abs(sn*dx+cs*dz)<p.rz+margin)return true
      }
      return false
    }
    const pose=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),sc=new T.Vector3(),tint=new T.Color();
    const binIndex=new Map();
    function batch(geometry,mat,records,option={}){
      geometries.add(geometry);
      if(!records.length)return;
      const m=new T.InstancedMesh(geometry,mat,records.length);
      m.name=option.name||'Wildflowers';
      m.castShadow=!!option.cast;m.receiveShadow=true;m.frustumCulled=false;
      if(mat.userData.depth)m.customDepthMaterial=mat.userData.depth;
      const b={m};
      records.forEach((p,i)=>{
        pos.set(p.x,p.y,p.z);q.setFromAxisAngle(up,p.yaw);sc.set(p.s,p.sy||p.s,p.s);
        pose.compose(pos,q,sc);m.setMatrixAt(i,pose);
        // Stock leaf materials are cached for tintable instances.
        m.setColorAt(i,p.col==null?tint.setRGB(1,1,1):tint.setHex(p.col).multiplyScalar(p.lum));
        if(!p.members){
          p.members=[];
          const key=(floor(p.x/4)+12)*32+floor(p.z/4)+12;
          if(!binIndex.has(key))binIndex.set(key,[]);
          binIndex.get(key).push(p)
        }
        p.members.push({m,i})
      });
      if(option.tile) b.tile=option.tile;
      root.add(m);batches.push(b)
    }

    const arboreal=GX.treeParts(),bush=GX.bushParts();
    const cover=reserve(GX.windMat(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}),[.17,0,2.8],0,1));
    const flowers=reserve(GX.windMat(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}),[.065,0,2.9],0,1));
    const grassGeo=GX.tuft(),fernGeo=GX.fern(7),pebble=new T.DodecahedronGeometry(1);
    const fernMat=GX.leafMat('fern',57,[[52,92,44],[64,104,50],[44,80,40]],2,[.07,.05,3],0);
    const blossoms=[bloom(0xffdc71),bloom(0xfff7d7),bloom(0xb3a2f4)];
    const groups={pine:[],birch:[],oak:[]},hedge=[];
    function plant(type,x,z,s){
      const y=place(x,z,.68);if(y==null)return;
      const t={x,y:y-.093,z,s,yaw:random()*tau,wide:type==='oak'?1.83:type==='pine'?1.28:1.12};
      groups[type].push(t);trees.push(t)
    }
    // Leave an open glade above and below the entry. The frame remains
    // readable all the way through the ridge to the second meadow.
    for(const a of [['pine',-7.68,2.96,.81],['pine',-8.49,6.14,.65],['birch',7.84,3.93,.82],['pine',9.14,5.72,.72],
       ['pine',-6.27,-3.4,.75],['pine',5.77,-3.94,.92],['pine',-8.02,-4.42,.66],['birch',-9.78,8.07,.85],['pine',11.13,2.96,.9]])plant(...a);
    for(let i=0;i<242;i++){
      const x=range(-39,39),z=range(-39,39);
      if((abs(x)<6.24&&z>-22&&z<13)||(abs(x)<10&&z>.2&&z<11))continue;
      if(trees.some(p=>(x-p.x)**2+(z-p.z)**2<5.8))continue;
      const j=random();
      plant(j<.696?'pine':j<.865?'birch':'oak',x,z,range(.56,1.15))
    }
    function grow(parts,records,name){
      for(const {geo,mat,ground} of parts){
        // GX caches leaf/bark textures and leaf materials for the whole game.
        if(!Object.values(GX._m).includes(mat))materials.add(mat);
        if(ground){geometries.add(geo);continue}
        batch(geo,mat,records,{name,cast:name!=='Hedgerow'})
      }
    }
    for(const k of Object.keys(groups))grow(arboreal[k],groups[k],k);

    const touchup=(x,z,s)=>{
      const y=place(x,z,.56);
      if(y!=null&&!inCamp(x,z,.07)&&!(abs(x)<2.8&&z<11&&z>-21))
        hedge.push({x,y:y-.06,z,s,yaw:random()*tau})
    };
    for(const coords of [[-6.8,6.8,1.14],[6.14,3.01,1.3],[-3.93,2.27,1.23],[4.65,2.481,.98],[-7.41,7.65,.97]])touchup(...coords);
    for(const t of trees)if(random()<.68)touchup(t.x+range(-1.5,1.5),t.z+range(-1.25,1.3),range(.7,1.47));
    grow(bush,hedge,'Hedgerow');

    // Slabs spalled off the escarpment. Set their bases into the slope
    // and let fragments trail out over the apron either side of the cut.
    const talus=[],shades=[0x514942,0x61564e,0x776d60,0x8d7965,0x936644,0xb28259];
    const chips=GX.rng((seed|0)^0x122afe63);
    for(const side of [-1,1])for(const pile of [2.63,5.05,7.41]){
      for(let i=0;i<53;i++){
        const t=chips(),x=side*(pile+(chips()-.5)*(2*t+.78)),z=1.5+.4*chips()+t*.94;
        if(abs(x)<1.68||inCamp(x,z,.05))continue;
        const y=place(x,z,1.725);if(y==null)continue;
        const s=(.046+.34*(1-t)**2)*(.44+chips()*.79);
        talus.push({x,y:y-.12*s,z,yaw:chips()*tau,s,sy:s*(.52+.38*chips()),col:shades[floor(chips()*6)],lum:.86+.31*chips()})
      }
    }
    batch(pebble,gravelMat,talus,{name:'Shale apron',cast:true});
    const greens=[0x697644,0x687842,0x748044,0x5e713c,0x798448,0x7a8749];
    const stone=[0x81776b,0x5c5754,0x594d43,0x958b79,0x6c6760];
    for(let j=-2;j<2;j++)for(let i=-2;i<2;i++){
      const x0=i*20,z0=j*20;
      const tile=new T.Box3(new T.Vector3(x0-1,-.4,z0-1),new T.Vector3(x0+21,9,z0+21));
      const tufts=[],ferns=[],gravel=[],petals=[[],[],[]];
      for(let k=0;k<3500;k++){
        const x=x0+random()*20,z=z0+random()*20,y=place(x,z);
        if(y==null)continue;
        const f=patch(x,z);
        const lane=z>-20&&z<12?sat((abs(x-.26*sin(z*1.19))-.42)*.81):1;
        const near=lane<.97||inCamp(x,z,.134),g=near?(inCamp(x,z,.002)?.09:.19+.81*lane):1;
        if(random()<(.38+.66*f)*g){
          const s=range(.658,1.059)+f*.352;
          const col=random()<.065?0xa3974c:greens[floor(random()*greens.length)];
          tufts.push({x,y:y-.032,z,yaw:random()*tau,s,sy:s*range(.67,1.19)*(.45+.55*g),col,lum:range(.84,1.31)});
        }else if(random()<(near?.248:.045)){
          const s=(near?.103:.169)*range(.25,1.1);
          gravel.push({x,y:y-.018,z,yaw:random()*tau,s,sy:s*range(.41,.71),col:stone[floor(random()*stone.length)],lum:range(.83,1.12)})
        }
      }
      for(let k=0;k<44;k++){
        const x=x0+random()*20,z=z0+random()*20;
        if(inCamp(x,z,.37)||(abs(x)<1.41&&z>-21&&z<12))continue;
        if(k<25){
          const y=place(x,z,.62);if(y!=null)ferns.push({x,y:y-.058,z,yaw:random()*tau,s:range(.734,1.59)});
        }else{
          const type=floor(random()*3);
          for(let r=0;r<9;r++){
            const X=x+range(-.65,.65),Z=z+range(-.65,.65),y=place(X,Z,.62);
            if(y!=null)petals[type].push({x:X,y:y-.034,z:Z,yaw:random()*tau,s:range(.665,1.187)})
          }
        }
      }
      batch(grassGeo,cover,tufts,{name:'Windblown meadow',tile});
      batch(fernGeo,fernMat,ferns,{name:'Bracken',tile});
      batch(pebble,gravelMat,gravel,{name:'Pebbles',tile});
      for(let k=0;k<3;k++)batch(blossoms[k],flowers,petals[k],{tile});
    }

    // Hide one item, including every mesh of a composite tree. Don't zero
    // its scale since Sunder's grass shader transforms wind in local space.
    function mask(p,on){
      if(!!p.masked===on)return;
      p.masked=on;
      for(const {m,i} of p.members){
        m.instanceMatrix.array[16*i+13]=on?-110:p.y;
        m.instanceMatrix.needsUpdate=true
      }
    }
    function changed({x,y,z,r,x2=x,y2=y,z2=z}){
      if(!Number.isFinite(x+y+z+r+x2+y2+z2)||r<=0||max(y,y2)+r<-.5)return;
      const margin=r+.375;
      const sx=x2-x,sy=y2-y,sz=z2-z,len2=sx*sx+sy*sy+sz*sz;
      const along=p=>len2>0?sat(((p.x-x)*sx+(p.y-y)*sy+(p.z-z)*sz)/len2):0;
      const a=floor((min(x,x2)-margin)/4),b=floor((max(x,x2)+margin)/4);
      const c=floor((min(z,z2)-margin)/4),d=floor((max(z,z2)+margin)/4);
      for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
        const points=binIndex.get((i+12)*32+j+12);if(!points)continue;
        for(const p of points){
          if(p.removed)continue;
          const t=along(p);
          if((p.x-x-t*sx)**2+(p.y-y-t*sy)**2+(p.z-z-t*sz)**2>margin*margin)continue;
          p.removed=true;mask(p,true)
        }
      }
      for(const p of props){
        const t=along(p),dx=x+t*sx-p.x,dz=z+t*sz-p.z,cs=cos(p.yaw),sn=sin(p.yaw);
        const u=max(0,abs(cs*dx-sn*dz)-p.rx),v=max(0,abs(sn*dx+cs*dz)-p.rz);
        if(u*u+v*v+(p.y-y-t*sy)**2<margin*margin)p.group.visible=false
      }
    }
    const frustum=new T.Frustum(),combined=new T.Matrix4();
    function update(dt,player,depth){
      GFX.uTime.value=(GFX.uTime.value+dt)%10000;
      const p=player.pos||player;
      root.visible=!(depth>4&&p.y<-3);
      if(!root.visible)return;
      camera.updateMatrixWorld(true);
      frustum.setFromProjectionMatrix(combined.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const b of batches)if(b.tile)b.m.visible=frustum.intersectsBox(b.tile);
      const cp=camera.position,dx=cp.x-p.x,dz=cp.z-p.z,dy=max(1,cp.y-p.y-1);
      for(const t of trees){
        if(t.removed)continue;
        const u=sat((t.y+3.89*t.s-p.y-1)/dy);
        const x=t.x-p.x-u*dx,z=t.z-p.z-u*dz;
        mask(t,x*x+z*z<(.69+t.s*t.wide)**2&&t.y+7.5*t.s>p.y)
      }
    }
    function dispose(){
      if(root.parent)root.parent.remove(root);
      for(const {m} of batches)m.dispose?.();
      for(const g of geometries)g.dispose();
      for(const m of materials)m.dispose();
      GFX.coreMats=GFX.coreMats.filter(m=>!materials.has(m));
      binIndex.clear()
    }
    return {update,changed,dispose}
  }
  return {create}
})();

