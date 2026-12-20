'use strict';
// The saddle and limb plates share local coordinates with the moving groom.
// Each socket hangs from its corresponding pedipalp.
window.ArachGear=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,{PI,sin,cos,abs,min,max,sqrt}=Math,tau=2*PI;
 const {ball,paint,mesh,patch,merge,curve,loops,star}=Celestial;
 const {path,pin,leaf,cone}=HDKit;
 const vec=(...p)=>new V(...p),up=vec(0,1,0),front=vec(0,0,1),xAxis=vec(1,0,0);
 const unit=x=>min(1,max(0,x)),smooth=x=>unit(x)**2*(3-2*unit(x));
 const pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c));
 const group=(p,n)=>{const o=new T.Group();o.name=n;p.add(o);return o};
 const tint=(n,r=.43,m=.02,e=0,v=0)=>{const a=paint(n,r,m,e,v);a.side=T.DoubleSide;return a};
 function palette(item={}){
  const {owner,metal,kind,color=0x889db4,trim=0xd5a155,accent=0x8d2233}=item;
  const stock=HDKit.stock[owner],soft=item.style==='rags',rag=kind==='rags',star=metal==='star';
  const ink=new T.Color(color).multiplyScalar(soft?.48:.33);
  const eye=star?0x62f2ff:stock?.[8]??(owner?accent:0xffaf47);
  return {item,soft,rag,base:tint(color,soft?.871:.277,soft?.014:.81),deep:tint(ink,soft?.861:.381,soft?.024:.674),
   gilt:tint(trim,soft?.717:.315,soft?.03:.78),rim:tint(star?0xeafcff:0xffdda1,.24,.79),
   cloth:tint(accent,.77),eye:tint(eye,.19,.36,eye,.49),leather:tint(0x452321,.765),
   hemp:tint(rag?0x98623d:trim,.87),linen:tint(rag?0xbaa37e:color,.9),silk:tint(0xb6c3cf,.57,.18)};
 }
 // Surface angles run across the back and from the eyes to the spinnerets.
 function head(a,b,d=0){
  return [(.468+d)*sin(a)*cos(b),(.287+d)*cos(a)*cos(b),.213-(.521+d)*sin(b)]
 }
 function back(a,b,d=0){
  const g=(1+.13*sin(b))*cos(b);
  return [(.536+d)*sin(a)*g,.103+(.465+d)*cos(a)*g,-.459-(.643+d)*sin(b)]
 }
 // Lay the guard hairs flat beneath the saddle. Their normals and texture
 // coordinates stay intact, and a narrow falloff softens each exposed edge.
 function wrapPattern(k,helmet,rear){
  const coarse=k.rag||k.item.kind==='fiber_shirt';
  const cut=coarse?.49:['robe','pirate_coat'].includes(k.item.kind)?.822:.63;
  const lift=!rear&&helmet&&helmet.item.owner!=='arachnid'?.131:0;
  return {cut,center:(rear?-.55:.131)+lift,slant:(rear?-1:1)*(coarse?.124:.059)}
 }
 function comb(spider,torso,helmet,cloak){
  const bare=!torso,linen=torso?.soft;
  if(bare&&!cloak&&!helmet)return;
  for(const rear of [false,true]){
   const holder=rear?spider.abdomen:spider.body;
   const mesh=holder.getObjectByName(rear?'Abdominal coat':'Carapace');
   if(!mesh||bare&&(!rear&&!helmet||rear&&!cloak))continue;
   const P=mesh.geometry.attributes.position;
   const cy=rear?.103:0,cz=rear?-.459:.213;
   const wrap=linen?wrapPattern(torso,helmet,rear):null;
   for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i)-cy,z=P.getZ(i)-cz;
    const Z=z/(rear?.643:.521),f=rear?1-.13*Z:1;
    const X=x/((rear?.536:.468)*f),Y=y/((rear?.465:.287)*f);
    const d=sqrt(X*X+Y*Y),r=sqrt(d*d+Z*Z);
    const visor=helmet&&!rear&&Z>.36;
    const h=visor?1.022:linen?(rear?1.044:1.014):rear?1.078:1.067;
    if(r<=h)continue;
    const a=Math.atan2(X,Y),b=Math.atan2(-Z,d);
    let w=bare?0:linen?
     smooth((2.19-abs(a))/.18)*smooth((.153+wrap.cut/2-abs(b-wrap.center-wrap.slant*sin(a)))/.133)
     :rear?smooth((1.86-abs(a))/.21)*smooth((.33-abs(b+.729))/.16)
     :smooth((1.38-abs(a))/.218)*smooth((.851+b)/.177)*smooth((1.23-b)/.19);
    if(visor)w=max(w,smooth((1.94-abs(a))/.24)*smooth((Z-.36)/.13));
    if(rear&&cloak)w=max(w,smooth((1.19-abs(a))/.19)*smooth((.937+b)/.217)*smooth((1.492-b)/.25));
    if(w>0){
     const k=1-w*(r-h)/r;P.setXYZ(i,x*k,cy+y*k,cz+z*k)
    }
   }
   P.needsUpdate=true
  }
 }
 const crestCache=new Map();
 function crestMaterial(k){
  const id=k.item.owner,path=StudioCloth.arms?.[id];
  if(!path)return;
  if(crestCache.has(id))return crestCache.get(id);
  const cv=document.createElement('canvas');cv.width=cv.height=256;
  const ctx=cv.getContext('2d');ctx.translate(128,128);ctx.scale(.815,.815);
  const mark=new Path2D(path);
  ctx.fillStyle='#ffffff';ctx.fill(mark,'evenodd');
  const material=k.gilt.clone();material.map=new T.CanvasTexture(cv);material.alphaTest=.42;
  material.map.anisotropy=4;crestCache.set(id,material);return material
 }
 function badge(p,k,at,scale,turn=0){
  const a=group(p,'North star brooch');a.position.set(...at);a.rotation.x=-PI*.5+turn;a.scale.setScalar(scale);
  ball(a,k.deep,[0,0,0],[.106,.106,.026],20);
  loops(a,k.gilt,[0,0,.011],.097,.009);
  loops(a,k.rim,[0,0,.018],.072,.0023);
  const crest=crestMaterial(k);
  if(crest){
   const g=new T.CircleGeometry(.071,32);g.translate(0,0,.028);mesh(g,crest,a)
  }else{
   star(a,k.gilt,[0,0,.026],.091,.406,.004,8);
   ball(a,k.deep,[0,0,.028],[.033,.037,.012],12);
   ball(a,k.eye,[0,0,.038],[.024,.031,.017],14)
  }
  for(let i=0;i<8;i++)pin(a,k.rim,[.085*cos(i*PI/4+PI/8),.085*sin(i*PI/4+PI/8),.018],.004);
  // Apply the local orientation before merging these ornaments with the saddle.
  a.updateMatrix();
  for(const o of a.children.slice()){o.applyMatrix4(a.matrix);p.add(o)}
  p.remove(a)
 }
 let linkMap;
 function mailweave(){
  if(linkMap)return linkMap;
  const cv=document.createElement('canvas');cv.width=512;cv.height=256;
  const c=cv.getContext('2d');c.lineCap='round';
  c.fillStyle='#444';c.fillRect(0,0,512,256);
  for(let j=-1;j<=17;j++)for(let i=-1;i<=21;i++){
   const x=(i+j%2*.5)*25.6,y=j*16;
   for(const [col,w,n] of [['#202020',6,1],['#b4b4b4',3.7,0],['#fff',2,-1]]){
    c.beginPath();c.ellipse(x,y+n,11,7,(j%2?1:-1)*.61,0,col==='#fff'?PI*.94:tau);
    c.strokeStyle=col;c.lineWidth=w;c.stroke()
   }
  }
  linkMap=new T.CanvasTexture(cv);linkMap.anisotropy=4;return linkMap
 }
 function armor(spider,k,helmet){
  const p=group(spider.body,'Steel chanfron'),a=group(spider.abdomen,'Saddle arch');
  const seat=helmet&&helmet.item.owner!=='arachnid'?.634:helmet?.28:0;
  const chain=k.item.kind==='chainmail',chitin=k.item.kind==='chitin_cuirass';
  const shell=(u,v,d=0)=>{
   const x=2*u-1,b=-.59-.121*x*x+v*(1.63+.117*x*x-.12*abs(x))+seat*(1-v);
   return head(x*(1.033+.098*sin(PI*v)),b,.038+d)
  };
  if(chain){
   const mail=tint(k.item.color,.525,.63);mail.map=mail.bumpMap=mailweave();mail.bumpScale=.004;
   patch(p,mail,58,32,shell);
   for(const s of [-1,1])for(const v of [0,1])path(p,k.leather,t=>shell((1+s*t)/2,v,.005),.017,22);
   for(const s of [-1,1]){
     const belt=(u,v,d=0)=>shell(.5+s*(.389*u+.034*v),.193+.688*u-.066*v,.009+d);
     patch(p,k.leather,23,4,belt);
     for(const v of [.04,.96])path(p,k.gilt,t=>belt(t,v,.003),.0036,25);
     for(let i=1;i<7;i++)pin(p,k.rim,belt((i+.5)/8,.5,.003),.0075)
   }
  }else patch(p,k.cloth,45,22,shell);
  for(const side of [0,1])path(p,k.gilt,v=>shell(side,v,.003),.006,26);
  // The ridged central plate and scalloped flanks have rolled gilded edges.
  if(!chain)for(const s of [-1,1])for(let j=0;j<3;j++){
   const wing=(u,v,d=0)=>{
    const t=.035+j*.311+.33*v+.024*sin(u*PI);
    const b=-.59-.162*u*u+1.63*t+seat*(1-t);
    return head(s*(.135+u*(.873+.101*sin(PI*t))+.035*cos(v*PI)),b,
      .055+.011*j+.009*sin(PI*u)+.009*sin(PI*v)+.011*(1-v)+d)
   };
   patch(p,j===1?k.deep:k.base,16,9,wing,false,s<0);
   for(const v of [0,1])path(p,v?k.gilt:k.rim,u=>wing(u,v,.001),v?.0068:.004,22);
   path(p,k.gilt,v=>wing(1,v,.001),.007,13);
   path(p,j===1?k.gilt:k.deep,u=>wing(u,.104,.001),.0036,18);
   for(const r of [.43,.72,.939])pin(p,k.rim,wing(r,.224,.001),.008);
   if(chitin){
    const [x,y,z]=wing(.724,.351,.017);
    cone(p,k.deep,wing(.724,.21),[x+s*.063,y+.055,z-.13],.039,.002,9);
    for(let i=0;i<4;i++)path(p,k.gilt,v=>wing(.17+i*.21+.05*sin(v*PI),.16+v*.74,.004),.0036,13)
   }else{
    const curl=(u,n)=>wing(.39+.53*u,.73-.22*sin(PI*u)+n*.04,.001);
    for(const n of [0,1])path(p,n?k.gilt:k.deep,u=>curl(u,n),.0027,13)
   }
  }
  const middle=(u,v,d=0)=>{
   const x=u*2-1;
   return head(x*(.199+.158*sin(PI*v)**2),-.675+.119*x*x+v*(1.729-.197*x*x)+seat*(1-v),.099+.024*(1-abs(x))+.013*sin(PI*v)+d)
  };
  patch(p,k.deep,22,21,middle);
  for(const u of [0,1]){
   path(p,k.gilt,v=>middle(u,v),.01,24);
   path(p,k.rim,v=>middle(.072+.856*u,v,.001),.0025,22)
  }
  for(const v of [0,1])path(p,k.gilt,u=>middle(u,v),.008,15);
  for(const s of [-1,1]){
   path(p,k.gilt,v=>middle(.5+s*(.02+.28*sin(PI*v)),v,.003),.003,22);
   path(p,k.gilt,v=>middle(.5+s*.01,.998*v,.003),.003,16)
  }
  badge(p,k,middle(.5,.35,.021),1.04,.065);
  for(const v of [.071,.731,.848])pin(p,k.eye,middle(.5,v,.005),.011);
  const hoop=(u,v,d=0)=>back((u-.5)*3.34,-.862+.266*v-.031*cos(4*PI*u),.071+.016*sin(PI*v)+d);
  patch(a,k.leather,42,12,(u,v)=>hoop(u,-.106+1.19*v,-.007));
  patch(a,k.base,42,9,hoop);
  for(const v of [0,1])path(a,k.gilt,u=>hoop(u,v,.005),.009,47);
  for(let i=1;i<20;i++)pin(a,k.gilt,hoop(i/20,.41),.01);
  for(const s of [-1,1])badge(a,k,hoop(.5+.12*s,.44,.014),.6,.68);
  merge(p);merge(a)
 }

 // Bake the chased borders, studs and inlays into a single mesh on each
 // segment. Shared sister plates use the same geometry on left and right.
 function embossed(p,metal){
   const position=[],normal=[],color=[],ix=[];
   for(const obj of p.children){
     const {position:P,normal:N}=obj.geometry.attributes,offset=position.length/3;
     const c=obj.material.color,indices=obj.geometry.index;
     for(let i=0;i<P.count;i++){
       position.push(P.getX(i),P.getY(i),P.getZ(i));
       normal.push(N.getX(i),N.getY(i),N.getZ(i));
       color.push(c.r,c.g,c.b)
     }
     for(let i=0;i<(indices?.count||P.count);i++)ix.push(offset+(indices?indices.getX(i):i));
     obj.geometry.dispose()
   }
   p.clear();
   const geo=new T.BufferGeometry();
   geo.setIndex(ix);for(const [name,data] of Object.entries({position,normal,color}))geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
   return mesh(geo,metal,p)
 }

 function vambraces(spider,{arms,legs,feet}){
   const shared=new Map(),metal=tint(0xffffff,.327,.746),textile=tint(0xffffff,.858,.022);
   metal.vertexColors=textile.vertexColors=true;
   function fit(part,j,palp){
     const coat=part.children[0],{len,width:w}=coat.userData.segment;
     const knee=j===2,cuff=j===4,small=palp||cuff;
     const k=palp?arms:cuff?feet:legs;
     if(!k)return;
     const low=knee?.122:palp?.161:cuff?.235:j===1?.225:.169;
     const high=knee?.856:palp?.814:cuff?.765:j===1?.823:.758;
     const ang=knee?1.717:1.985;
     const taper=t=>w*(knee?1.229:palp?1.29-.12*t:j===1?1.026+.21*sin(t*PI):j===3?1.29-.286*t:1.253-.178*t);
     // Lay down only the hairs inside the forged envelope. Fur remains at
     // the bending crease and over the toes between the armored sections.
     const P=coat.geometry.attributes.position;
     for(let i=0;i<P.count;i++){
       const x=P.getX(i),z=P.getZ(i),y=P.getY(i),t=y/len;
       // Seat the overhanging sensory hairs clear of the next plate's lip,
       // including a compressed knee at full flexion.
       if(!cuff&&(t>1||t<0)){
         const cap=palp?.007:knee?.022:.012;
         P.setY(i,(t>1?len:0)+cap*Math.tanh((t>1?y-len:y)/cap));
         continue
       }
       if(t<low-.13||t>high+.13)continue;
       const r=Math.hypot(x,z),lim=taper(t)*.923;
       if(r<=lim)continue;
       const weight=smooth((t-low+.123)/.107)*smooth((high+.126-t)/.106);
       const f=1-(1-lim/r)*weight;
       P.setXYZ(i,x*f,y,z*f)
     }
     P.needsUpdate=true;
     const key=[j,w,len,palp].join('/'),old=shared.get(key);
     if(old){coat.add(old.clone());return}
     const p=new T.Group();
     // Narrow hinged cops crown the orange patella. The two neighbouring
     // tubes are open underneath and terminate short of the flexor joints.
     const shell=(u,v,d=0)=>{
       const x=u*2-1,absX=abs(x),b=sin(PI*v),crest=1-absX;
       const a=x*(ang+.103*b-(knee?.221:.142)*v);
       const t=low+(high-low)*v+(.035-.081*v)*absX+.026*b*cos(x*PI)
         +(knee?.016:.036)*(2*v-1)*crest**4;
       const r=taper(t)+w*((knee?.157:.119)*b+.088*crest**8+(.072+.047*cos(5*a))*b*crest+d);
       return [r*sin(a),len*t,r*cos(a)]
     };
     const hoop=(a,t,depth)=>{
       const r=taper(t)+w*depth;return [r*sin(a),t*len,r*cos(a)]
     };
     const n=small?10:14,N=small?5:7;
     if(k.soft){
       // Non-rigid items wind around the limb. Strips overlap in the direction
       // of travel and end clear of the flexible zone on either side.
       const wrap=k.rag||['fiber_wraps','fiber_pants','sandals'].includes(k.item.kind);
       const strips=wrap?(k.item.kind==='sandals'?2:small||knee?3:6):1;
       const rough=k.rag?.034:wrap?.012:.006;
       for(let h=0;h<strips;h++){
        const spiral=(u,v,d=0)=>{
          const a=tau*u,b=sin(v*PI);
          const t=low+(h+v+(h>0?-.16*(1-v):0))*(high-low)/strips+.041*sin(a+h*.085)+rough*cos(5*a+.4*h);
          return hoop(a,t,.038+.056*b+.029*sin(6*a+v*.4+h)+.025*v+.015*h+d)
        };
        patch(p,h%2?k.base:k.linen,n+4,5,spiral,true);
        path(p,k.hemp,u=>spiral(u,.942,.018),w*.034,n+4,4);
        if(!wrap)for(let i=0;i<6;i++)path(p,k.hemp,t=>spiral(.031+.105*t,.082+.145*i+.088*t,.038),w*.031,3,4)
       }
       if(!wrap||k.rag){
        for(const s of [-1,1])path(p,k.leather,u=>hoop(tau*u,.478+s*.144*cos(u*tau+.37),.217),w*.061,n+5,5);
        ball(p,k.hemp,hoop(0,.415,.229),[w*.182,w*.114,w*.123],6)
       }
       const sleeve=embossed(p,textile);sleeve.name=palp?'Palp wrap':cuff?'Ankle wrap':'Leg binding';
       shared.set(key,sleeve);coat.add(sleeve);return
     }
     for(const t of [low+.062,high-.061]){
       const band=small?.049:.034;
       patch(p,k.deep,n,2,(u,v)=>hoop(tau*u,t+band*(2*v-1),-.017+.019*sin(v*PI)),true);
       path(p,k.gilt,u=>hoop(tau*u,t,.022),w*.041,n,3)
     }
     patch(p,k.base,n,N,shell);
     for(const v of [0,1]){
       path(p,v?k.gilt:k.rim,t=>shell(t,v,.007),w*(v?.074:.055),n,4);
       if(!small)path(p,k.deep,u=>shell(u,v?.91:.094,.014),w*.029,n,3)
     }
     for(const u of [0,1])path(p,k.gilt,t=>shell(u,t,.002),w*.052,N,3);
     if(!small){
       for(const s of [-1,1]){
         path(p,k.gilt,t=>shell(.5+s*(.08+.156*sin(t*PI)),.125+.744*t,.023),w*.045,10,3);
         for(const u of [.122,.885])pin(p,k.rim,shell(.5+s*.389,u,.004),w*.076)
       }
     }
     const seat=(u,t)=>shell(.5+(u-.5)*(.082+.22*sin(t*PI)**1.9),.091+.828*t,.042);
     patch(p,k.deep,4,8,seat);
     if(k.item.kind==='chitin_greaves'&&!small){
       for(const s of [-1,1])for(let i=0;i<3;i++)path(p,k.gilt,t=>shell(.5+s*.373*t,.212+i*.234+.121*sin(t*PI),.067),w*.047,8,3)
     }
     if(knee){
       path(p,k.gilt,t=>shell(.5+.092*sin(tau*t),.5+.256*cos(tau*t),.072),w*.061,16,5);
       ball(p,k.eye,shell(.5,.498,.067),[w*.162,len*.154,w*.122],10)
     }else{
       path(p,k.gilt,t=>shell(.50,.122+.755*t,.066),w*.035,8,4);
       pin(p,k.rim,shell(.5,.385,.076),w*.095)
     }
     const plate=embossed(p,metal);plate.name=palp?'Palp guard':knee?'Knee cop':cuff?'Ankle cuff':j===1?'Upper plate':'Greave';
     shared.set(key,plate);coat.add(plate)
   }
   for(const {parts} of spider.legs)for(const j of [1,2,3,4])fit(parts[j],j,false);
   for(const {parts} of spider.palps)for(const j of [1,2,3])fit(parts[j],j,true)
 }


 // Eightfold sallet. Project paired eye apertures onto the carapace using
 // a plane angled toward the brow. The physical lens centres and axes also
 // define the raised rims so each opening follows its optical axis.
 function sallet(spider,k){
   const face=group(spider.body,'Eightfold sallet');
   const C=cos(.571),S=sin(.571),at=(x,v,d=.026)=>{
    const X=(.468+d)**-2,Y=(.287+d)**-2,Z=(.521+d)**-2;
    const a=Y*S*S+Z*C*C,b=(Y-Z)*v*S*C,c=X*x*x+v*v*(Y*C*C+Z*S*S)-1;
    const r=(sqrt(max(0,b*b-a*c))-b)/a;
    return [x,C*v+S*r,.213-S*v+C*r]
   };
   const crest=[[0,.166],[.078,.142],[.151,.134],[.231,.115],[.283,.111],[.36,.134],[.382,.078],
    [.394,.018],[.4,-.042],[.388,-.086],[.34,-.167],[.29,-.19],[.225,-.186],[.176,-.207],
    [.113,-.227],[.058,-.213],[0,-.18]];
   const V2=T.Vector2,outer=crest.map(([x,y])=>new V2(x,y));
   for(let i=crest.length-2;i>0;i--)outer.push(new V2(-crest[i][0],crest[i][1]));
   const holes=[];
   for(const s of [-1,1]){
    const pairs=[];
    for(const [i,[x,y,z,r,yaw,pitch]] of spider.sockets.entries()){
      const cy=y*C-(z-.213)*S;
      const oval=(a,dx=0)=>new V2(s*(x+dx+cos(yaw)*cos(a)*r*1.04),cy+r*sin(a)*1.028);
      if(i<2)pairs.push(oval);
      else holes.push(Array.from({length:20},(_,j)=>oval(j*tau/20,.002)));
      const visor=group(face,'Ocular rim');visor.position.set(s*x,y,z);
      visor.rotation.set(-pitch,s*yaw,0,'YXZ');visor.scale.setScalar(r);
      // The lower pair shares a single rim at its narrow inner bridge.
      const ring=(u,v,d=0)=>{
       const a=u*tau,t=s*cos(a),close=i===0?smooth((t-.716)/.133):i===1?smooth((-t-.41)/.28):0;
       const R=1.15-.151*v+d;
       return [R*cos(a),R*sin(a),-.123+.515*v+.061*close]
      };
      const n=i===0?30:22;
      patch(visor,k.deep,n,2,ring,true);
      path(visor,k.gilt,u=>ring(u,.937,.027),.062,n,5);
      path(visor,k.rim,u=>ring(u,.786,.071),.022,n,4);
      visor.updateMatrix();
      for(const o of visor.children.slice()){o.applyMatrix4(visor.matrix);face.add(o)}
      face.remove(visor)
    }
    const low=[];
    for(let i=0;i<=19;i++)low.push(pairs[0](1.17+(tau-2*1.17)*i/19));
    for(let i=0;i<=13;i++)low.push(pairs[1](-1.17+2.34*i/13,.002));
    holes.push(low)
   }

   // Subdivide in the flat pattern before shaping the metal. Adjacent
   // triangles share edge midpoints including on the delicate eye bridges.
   let indices=T.ShapeUtils.triangulateShape(outer,holes).flat();
   const points=outer.concat(...holes);
   for(let depth=0;depth<2;depth++){
    const pending=[],cuts=new Map();
    function mid(i,j){
     const key=min(i,j)*65536+max(i,j);
     if(cuts.has(key))return cuts.get(key);
     const b=points.length;cuts.set(key,b);
     points.push(points[i].clone().lerp(points[j],.5));return b
    }
    for(let i=0;i<indices.length;i+=3){
     const a=indices[i],b=indices[i+1],c=indices[i+2],u=mid(a,b),v=mid(b,c),w=mid(c,a);
     pending.push(a,u,w,u,b,v,w,v,c,u,v,w)
    }
    indices=pending
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(q=>at(q.x,q.y)),3));
   geo.setIndex(indices);geo.computeVertexNormals();mesh(geo,k.deep,face);
   for(const s of [-1,1]){
     const rail=(line,d=.032)=>line.map(([x,y])=>at(x*s,y,d));
     curve(face,k.gilt,rail(crest),.0082,49,6);
     // Swept lateral fins and polished eyebrow bosses flank the high ridge.
     const brow=(u,v,d=0)=>{
      const x=.051+.324*u,v0=.051+.034*sin(PI*u*1.21)+.01*u;
      return at(s*x,v0+v*(.086-.049*sin(PI*u))-.053*u**6*(1-v),.034+.021*sin(PI*v)+.024*u**4+d)
     };
     patch(face,k.base,24,8,brow,false,s<0);
     for(const v of [0,1])path(face,v?k.rim:k.gilt,u=>brow(u,v,.002),.005,27);
     for(let i=0;i<5;i++)pin(face,k.gilt,brow((i+.76)/5.22,.364,.004),.0056);
     const cheek=(u,v,d=0)=>{
       const x=.348-.051*v+.046*u+.017*sin(PI*v);
       return at(s*x,.069-.228*v+.024*u,.037+.021*sin(PI*u)+d)
     };
     patch(face,k.base,10,18,cheek,false,s>0);
     for(const u of [0,1])path(face,u?k.gilt:k.rim,v=>cheek(u,v),.0063,19);
     path(face,k.gilt,t=>cheek(.5,.088+.814*t),.0032,18)
   }
   const nasal=(u,v,d=0)=>{
     const q=2*u-1;
     return at(q*(.012+.096*v**1.2),-.031+.216*v+.051*abs(q)*(1-v),
          .052+.03*(1-abs(q))+.016*v*v+d)
   };
   patch(face,k.base,16,18,nasal);
   for(const u of [0,1])path(face,k.gilt,t=>nasal(u,t),.0085,21);
   path(face,k.gilt,t=>nasal(.5,t,.005),.005,19);
   path(face,k.rim,t=>nasal(t,.938,.004),.004,24);
   const mark=nasal(.5,.633,.009);
   ball(face,k.gilt,mark,[.029,.036,.029],12);
   ball(face,k.eye,[mark[0],mark[1]+.014,mark[2]+.016],[.018,.026,.017],12);
   merge(face);
   for(let i=0;i<2;i++){
     const s=i*2-1,jaw=spider.jaws[i],guard=group(jaw,'Fang guard');
     const plate=(u,v,d=0)=>{
       const x=2*u-1,a=.294+x*(.916+.218*sin(PI*v)),b=.31-.995*v+.203*v*abs(x);
       const r=.159+.011*sin(PI*v)+.018*(1-abs(x))**6+d;
       return [s*(.014-.018*sin(b)+r*sin(a)*cos(b)),
        -.071+.202*sin(b),.121+.039*sin(b)+r*cos(a)*cos(b)]
     };
     const fur=jaw.getObjectByName('Cheliceral velvet').geometry.attributes.position;
     for(let j=0;j<fur.count;j++){
       const x=fur.getX(j)*s,y=fur.getY(j),z=fur.getZ(j),f=(y+.071)/.191;
       const dx=x-.014+.018*f,dz=z-.121-.039*f,r=Math.hypot(dx,dz);
       const radius=.144*sqrt(max(.1,1-f*f));
       if(r<=radius||f<-.74||f>.48||dz<-.03)continue;
       const w=smooth((.48-f)/.13)*smooth((f+.74)/.119)*smooth((Math.atan2(dx,dz)+.982)/.16);
       const d=1-w*(1-radius/r);fur.setXYZ(j,s*(.014-.018*f+d*dx),y,.121+.039*f+d*dz)
     }
     fur.needsUpdate=true;
     patch(guard,k.base,18,12,plate,false,s>0);
     for(const u of [0,1]){
       path(guard,k.gilt,t=>plate(u,t,.002),.006,14);
       path(guard,k.gilt,t=>plate(t,u,.002),.006,19)
     }
     for(const u of [.23,.757])path(guard,k.deep,v=>plate(.5+(u-.5)*(1-.92*v),.078+.828*v,.001),.0035,12);
     path(guard,k.gilt,v=>plate(.5,.07+.87*v,.004),.0047,14);
     pin(guard,k.rim,plate(.5,.256,.006),.0093);merge(guard)
   }
 }

 // Raised brow rail. The forward edge ends over the central eye cluster;
 // the rear edge rises to clear the articulated breastplate independently.
 function headdress(spider,k){
  const {kind,owner}=k.item;
  const hard=['guard','helm_iron','helm_kettle','chitin_helm','signature'].includes(kind);
  if(hard)sallet(spider,k);
  if(owner==='arachnid')return;
  const p=group(spider.body,k.item.name);
  const off=(s,x,y,z)=>[s*x,y,z],iron=kind==='helm_iron',guard=kind==='guard';
  const wizard=kind==='hat_wizard',pirate=kind==='tricorne',hat=wizard||pirate||kind==='straw_hat'||kind==='helm_kettle';
  const hood=['rags','hood','bandana','cap_leather'].includes(kind);
  const rail=(u,v,d=0)=>{
    const x=u*2-1,a=x*(hood?.941-.146*v:1.056-.106*v);
    const b=-.453+.141*v+.045*x*x-.013*cos(PI*x);
    return head(a,b,.052+(hood?.079:.116)*v+.016*sin(v*PI)+d)
  };
  // A low arched lining supports the crest and wraps over the crown of
  // the prosoma. The sides return to the actual cuticle above each palp.
  const crownBase=(u,t,d=0)=>{
   const x=u*2-1;
   const b=-.322+.45*t+.061*x*x*(1-t);
   const fall=smooth((t-.62)/.38);
   const h=.16+.023*sin(PI*t)-.181*fall-.075*x*x*sin(t*PI);
   return head(x*(.963+.065*sin(PI*t)-.153*t),b,h+d)
  };
  if(hard&&!hat){
    const pad=crownBase;
    patch(p,k.base,38,22,pad);
    for(const side of [0,1]){
     patch(p,k.deep,20,4,(u,t)=>pad(side,u,-.206*t));
     path(p,k.gilt,t=>pad(side,t,.003),.005,16)
    }
    for(const side of [-1,1])for(let j=0;j<3;j++){
     const f=t=>pad(.5+side*(.117+.114*j)*(.883+.178*sin(t*PI)),.011+.911*t,.004);
     path(p,j===2?k.gilt:k.deep,f,.006,19)
    }
  }
  if(kind==='crown'||hat){
    const brim=(u,t,d=0)=>{
     const a=tau*u,x=sin(a),z=cos(a);
     return [(.32+.021*t+d)*x,.168-.079*x*x+.193*t,.279+(.21+.035*t+d)*z]
    };
    patch(p,kind==='crown'?tint(0x8b213a,.8):k.deep,44,6,brim,true);
    for(const t of [.61,.883])path(p,k.gilt,u=>brim(u,t,.004),.005,48);
    for(let j=0;j<20;j++)pin(p,k.gilt,brim(j/20,.747,.004),.008)
  }
  if(hard&&!hat||hood){
    patch(p,guard?k.gilt:k.base,56,9,rail);
    for(const v of [.01,.94])path(p,guard?k.rim:k.gilt,t=>rail(t,v,.004),.008,55);
    if(hard)for(let j=1;j<20;j++)pin(p,guard?k.deep:k.gilt,rail(j/20,.51,.008),.0078)
  }
  if(hood){
    const cap=kind==='cap_leather';
    if(kind!=='bandana'){
      const cover=(u,t,d=0)=>{
       const a=tau*u,x=sin(a),z=cos(a),r=cos(t*1.567),hooded=kind==='hood'||k.rag;
       const lift=hooded?.174:.047;
       return [x*r*(.403+.019*sin(9*a)*(hooded?1:.17)),.339-.112*x*x*r-.009*z*r+(.192+lift)*sin(t*PI/2)+d,
          .262+.239*z*r-(hooded?.168:.052)*t*t]
      };
      patch(p,k.linen,60,20,cover,true);
      patch(p,k.hemp,60,5,(u,t)=>{
       const [x,y,z]=cover(u,0);
       return [x*(1-.264*t),y-.119*t,.262+(z-.262)*(1-.42*t)]
      },true);
      path(p,k.hemp,u=>cover(u,.006,.004),.014,60);
      for(let i=0;i<(cap?7:3);i++)path(p,k.hemp,t=>cover(i/(cap?7:3),t,.006),.004,20);
      if(k.rag){
       const scrap=(u,t,d=0)=>cover(.065+.133*u+.021*t,.182+.206*t+.019*u,.011+d);
       patch(p,k.hemp,14,8,scrap);
       for(let j=0;j<7;j++)for(const side of [.037,.963])path(p,k.linen,t=>scrap((j+.62*t)/7,side+.065*(t-.5),.004),.0029,3,4)
      }
    }
    for(let j=0;j<30;j++)path(p,k.linen,t=>rail((j+.61*t)/30,.216+.118*t,.01),.0034,3,4);
    if(!cap){
     const q=rail(.797,.448,.01);
     ball(p,k.hemp,q,[.048,.039,.05],12);
     for(const s of [-1,1]){
      const strip=(u,t)=>[q[0]+.076*t+s*.024*t+(u-.5)*(.059+.044*t),
        q[1]+t*(.104+s*.061)-t*t*.073+.017*sin(t*PI)-.041*u,q[2]-.275*t+.032*cos(t*8+u)];
      patch(p,k.linen,10,13,strip);path(p,k.hemp,t=>strip(.075,t),.005,14)
     }
    }
  }
  if(hat){
    const crown=(u,t,d=0)=>{
      const a=tau*u,b=wizard?1-t*.989:cos(t*1.564);
      const bend=wizard?-.197*sin(t*t*3.718):0;
      return [sin(a)*b*.31+bend,.381+((wizard?.508:.191)*sin(t*1.59))-.063*b*sin(a)**2+d,
       .282+.268*b*cos(a)-(wizard?.214*t*t:.036*t)]
    };
    const brim=(u,t,d=0)=>{
      const a=tau*u,q=.5+.5*cos(3*a),flip=pirate?.201*t*t*(1-q):0;
      return [sin(a)*(.29+t*(pirate?.188+.1*q:.179)),
       .396-.07*sin(a)**2-.014*cos(a)+flip+(kind==='helm_kettle'?-.029*t:.019*t*sin(a*3+.7))+d,
       .289+cos(a)*(.23+t*(pirate?.162+.098*q:.167))]
    };
    patch(p,k.base,64,19,crown,true);patch(p,k.base,72,12,brim,true);
    path(p,k.gilt,t=>brim(t,1),.011,80);
    patch(p,k.deep,48,5,(u,t)=>crown(u,.045+.124*t,.006),true);
    for(const t of [.05,.174])path(p,k.gilt,u=>crown(u,t,.009),.006,46);
    if(wizard){
      for(let j=0;j<8;j++)star(p,k.gilt,crown(.095*sin(j*2),.238+j*.066,.003),.029-.002*j,.39,.006,5)
    }else if(pirate){
      for(let j=0;j<3;j++)leaf(p,j===1?k.cloth:k.rim,[.231,.432,.358],[.519+j*.038,.758-j*.052,.113],.054,[.2,0,1],.014)
    }else if(kind==='straw_hat'){
      for(let i=0;i<8;i++)path(p,k.hemp,u=>brim(u,.062+.12*i,.003),.0028,58)
    }
  }
  if(guard||iron||owner==='human'||owner==='frog'||kind==='chitin_helm'){
    const comb=(u,t)=>{
     const x=2*u-1;
     return [x*(.051+.034*sin(PI*t)),.321+.154*sin(t*PI*.957)+.086*t+.062*(1-abs(x))-.073*t**5,.513-.458*t]
    };
    patch(p,k.deep,10,24,comb);
    for(const u of [0,.5,1])path(p,k.gilt,t=>comb(u,t),u===.5?.01:.005,23);
    if(iron)for(const s of [-1,1])for(let i=0;i<5;i++)path(p,k.deep,t=>rail(.5+s*(.176+i*.053),.131+.642*t,.006),.008,8);
    if(kind==='chitin_helm')for(let j=0;j<4;j++)for(const s of [-1,1]){
     const q=rail(.5+s*(.127+j*.082),.78);
     cone(p,k.deep,q,[q[0]+.083*s,q[1]+.17-j*.018,q[2]-.09],.042,.002,7)
    }
    for(const side of [0,1]){
     patch(p,k.deep,28,4,(u,v)=>{
       const [x,y,z]=comb(side,u);
       return [x*(1-.46*v),y-.19*v,z]
     })
    }
    patch(p,k.deep,8,5,(u,v)=>{const [x,y,z]=comb(u,1);return [x*(1-.46*v),y-.19*v,z]});
    if(guard||owner==='human'){
     badge(p,k,[0,.408,.525],guard?.741:.587,1.221)
    }
  }
  if(guard||owner&&owner!=='arachnid'||kind==='crown')insignia(p,k,rail,off);
  merge(p)
 }

 // A spider cannot wear rigid cheek guards cut for a flat humanoid face.
 // Retain the selected crest, horns, fins or circlet above its optical rail.
 function insignia(p,k,rail,off){
  const {kind,owner:id}=k.item,guard=kind==='guard';
  const ivory=tint(0xe9d6ae,.51,.1),onyx=tint(0x18222d,.257,.38);
  const plume=(s,a,b,col,width)=>{
   leaf(p,col,a,b,width,[s*.35,0,1],width*.44);
   path(p,k.gilt,t=>a.map((x,i)=>x+(b[i]-x)*t+(i===2?.49*width*sin(PI*t):0)),.0037,9)
  };
  const crown=kind==='crown'||id==='rat-king';
  if(crown||id==='giant'||id==='troglodyte'||id==='gorgon'){
    const tall=id==='giant'||id==='troglodyte',n=tall?11:id==='gorgon'?5:9;
    const circlet=(u,t,d=0)=>{
     const a=tau*u,r=.349+.012*sin(PI*t);
     return [r*sin(a),.338+.086*t-.062*sin(a)**2+.021*cos(a)+d,.296+.269*cos(a)]
    };
    patch(p,crown?k.gilt:k.deep,58,7,circlet,true);
    for(const t of [0,1])path(p,crown?k.rim:k.gilt,u=>circlet(u,t,.002),.011,55);
    for(let i=0;i<n;i++){
     const u=i/n,x=sin(tau*u),z=cos(tau*u);
     const a=circlet(u,.94),b=[a[0]+x*.062,a[1]+(tall?.164+.068*sin(8*i):.074)+.032*z*z,a[2]+z*.053];
     if(tall){
      const c=tint(id==='giant'?0xb9e7fc:0x4caeb5,.23,.37,0x206b99,.325);
      leaf(p,c,a,b,.063,[x,.12,z],.052);leaf(p,k.rim,a,b,.018,[x,.22,z],.061)
     }else{
      cone(p,k.gilt,a,b,.047,.008,6);
      ball(p,k.eye,b,[.025,.029,.025],9);
      ball(p,k.gilt,[a[0]+x*.009,a[1]-.032,a[2]+z*.009],[.019,.019,.02],8)
     }
    }
    if(id==='gorgon'){
     const gem=tint(0x8e49ad,.21,.3,0x9925db,.3);
     leaf(p,k.gilt,[0,.294,.62],[0,.6,.464],.118,[0,.28,1],.054);
     leaf(p,gem,[0,.342,.63],[0,.574,.522],.086,[0,.28,1],.058);
    }
  }
  if(id==='centaur'||id==='djinn'||id==='frog'||id==='orc'){
    const dj=id==='djinn',frog=id==='frog',orc=id==='orc';
    const crest=dj?tint(0x67c2ff,.31,.31,0x1184ea,1.13):frog?k.gilt:orc?k.deep:tint(0xaa162b,.73);
    const n=orc?8:dj?15:27;
    const ridge=t=>[0,.372+.097*sin(t*PI)-.072*t**5,.54-.467*t];
    curve(p,k.deep,Array.from({length:13},(_,i)=>ridge(i/12)),.044,22,10);
    for(const s of [-1,1]){
      const post=(t,v)=>{const [x,y,z]=ridge(t);return [x+s*.034*(1-.433*v),y-.189*v,z]};
      patch(p,k.deep,22,3,post);
      path(p,k.gilt,t=>post(t,0),.009,25)
    }
    for(let j=0;j<n;j++){
      const t=j/(n-1),w=sin(t*PI);
      const a=ridge(t),b=[dj?.063*sin(8*t):0,a[1]+(frog?.109:orc?.161:dj?.387:.253)*(.621+.368*w),a[2]-.169*t-(dj?.07:0)];
      if(dj)curve(p,j%2?crest:k.eye,[a,[.047*sin(j*3),.594,a[2]-.094],[.092*cos(j),b[1]-.089,b[2]+.026],b],u=>.041*(1-u)+.001,18,8);
      else if(orc)cone(p,crest,a,b,.041,.002,5);
      else for(const s of [-1,1]){
       leaf(p,j%3?crest:frog?k.rim:k.deep,a,[s*.033,b[1],b[2]],.043,[s,.09,.16],.021);
       path(p,k.gilt,u=>[s*.027,u*.048+a[1],a[2]-.018*u],.0026,3)
      }
    }
  }
  for(const s of [-1,1]){
    const pt=(...q)=>off(s,...q),normal=[s*.33,0,1];
    const base=rail(.5+s*.267,.535);
    const a=[base[0],base[1],base[2]+.024];
    if(guard||id==='elf'||id==='human'||id==='djinn'||id==='undead'||id==='gorgon'){
     const n=guard?4:id==='human'?2:id==='elf'?5:3,f=id==='human'?.6:id==='undead'?1.19:1;
     for(let j=0;j<n;j++){
      const u=j/(n-1),tip=pt(.302+f*.202*u,.347+f*(.236+.055*sin(PI*u)-.119*u),.291-.116*u);
      plume(s,a,tip,j%2?k.deep:k.base,.052)
     }
     if(id==='undead'){
      curve(p,k.gilt,[a,pt(.342,.37,.518),pt(.468,.616,.296),pt(.425,.719,.21)],t=>.036*(1-t)+.001,22,8);
     }
    }else if(id==='dwarf'||id==='orc'){
     const ram=id==='dwarf';
     const points=ram?[a,pt(.371,.383,.465),pt(.465,.294,.562),pt(.425,.233,.612),pt(.361,.267,.61),pt(.399,.315,.594)]:
         [a,pt(.421,.375,.457),pt(.534,.49,.376),pt(.57,.678,.254)];
     const path3d=new T.CatmullRomCurve3(points.map(q=>vec(...q))),r=t=>(ram?.077:.078)*(1-t)**.696+.002;
     curve(p,ram?k.gilt:ivory,points,r,31,10);
     for(let j=1;j<7;j++){
       const t=j*.109,ring=new T.TorusGeometry(r(t)+.002,.005,6,16);
       ring.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new Q().setFromUnitVectors(front,path3d.getTangentAt(t))));ring.translate(...path3d.getPointAt(t).toArray());mesh(ring,ram?k.deep:onyx,p)
     }
    }else if(id==='wolf-form'||id==='werewolf'){
     const b=pt(.406,.691,.176);
     leaf(p,id==='werewolf'?k.base:onyx,a,b,.14,normal,.054);
     leaf(p,k.gilt,pt(.279,.36,.563),b,.097,normal,.043);
     leaf(p,k.deep,pt(.302,.39,.558),pt(.381,.652,.261),.086,normal,.044)
    }else if(id==='vampire'||id==='reptilian'){
     const vamp=id==='vampire';
     let prior=null;
     for(let j=0;j<6;j++){
      const w=j*.266,pt1=pt(.308+.195*sin(w),.291+(vamp?.31:.258)*cos(w),.338-.094*w);
      if(prior){
       const wing=(u,v)=>a.map((q,i)=>q+(prior[i]*(1-u)+pt1[i]*u-q)*v*(1-.145*sin(PI*u)));
       patch(p,vamp?k.cloth:tint(0xe87d41,.487),10,7,wing);
       path(p,k.gilt,t=>wing(t,1),.004,10)
      }
      cone(p,k.gilt,a,pt1,.015,.002,5);prior=pt1
     }
    }else if(id==='goblin'){
     const eye=pt(.112,.436,.567);
     ball(p,onyx,eye,[.108,.109,.064],18);
     ball(p,tint(0x24bbcd,.18,.376,0x124e81,.436),pt(.112,.446,.61),[.077,.078,.041],16);
     loops(p,k.gilt,pt(.112,.446,.597),.089,.014,[-.247,0,0]);
     for(let i=0;i<8;i++)pin(p,k.rim,pt(.112+cos(i*PI/4)*.09,.444+.091*sin(i*PI/4),.624-.025*sin(i*PI/4)),.007)
    }else if(id==='halfling'&&s>0){
     const tip=pt(.481,.759,.229);
     plume(s,a,tip,tint(0x229e8e,.61),.092);
     for(let j=0;j<17;j++){
      const u=j/19;
      const f=a.map((x,i)=>x+(tip[i]-x)*u),t=.062*sin(PI*u);
      curve(p,k.gilt,[f,[f[0]+t,f[1]+.041,f[2]+.014]],.003,4,4)
     }
    }
  }
 }

 function softTorso(spider,k,helmet){
  const type=k.item.kind,coarse=k.rag||type==='fiber_shirt',pirate=type==='pirate_coat',robe=type==='robe';
  for(const [parent,body,n] of [[spider.body,head,1],[spider.abdomen,back,-1]]){
   const p=group(parent,'Weathered linen & cord');
   const {center,cut,slant}=wrapPattern(k,helmet,n<0);
   const sling=(u,v,d=0)=>{
    const a=(u-.5)*4.08;
    const b=center+cut*(v-.5)+slant*sin(a)+v*(coarse?.024:.006)*cos(29*a);
    const ease=coarse?1:.41;
    return body(a,b,.044-.016*n+ease*(.007*cos(5*a+v*PI)+.008*sin(v*20+a))+d)
   };
   patch(p,k.linen,92,16,sling);
   for(const h of [.067,.926]){
    path(p,k.hemp,u=>sling(u,h,.002),.005,79);
    for(let j=0;j<47;j++)path(p,k.leather,t=>sling((j+.55*t)/47,h+.064*t,.004),.0026,3,4)
   }
   if(!coarse){
    for(const s of [-1,1]){
     const hem=(u,t,d=0)=>sling(.5+s*(.063+.117*u+.027*t),.056+.887*u-.023*t,.006+d);
     patch(p,pirate?k.cloth:k.deep,17,5,hem);
     path(p,k.gilt,u=>hem(u,.916,.005),.006,21);
     for(let j=0;j<6;j++){
       const q=hem((j+.42)/6,.45,.012);
       if(robe)leaf(p,k.gilt,q,[q[0]+s*.024,q[1]+.023,q[2]-.024],.014,[0,1,0]);
       else pin(p,k.gilt,q,pirate?.012:.007)
     }
    }
    if(type==='jerkin'){
      for(const s of [-1,1])for(let j=0;j<5;j++){
       path(p,k.hemp,t=>sling(.5+s*(t-.5)*.072,.111+j*.143+.118*t,.009+.009*sin(PI*t)),.0044,8)
      }
    }else if(robe||pirate||type==='doublet'){
      badge(p,k,sling(.5,.489,.007),pirate?.81:.612,.162+.382*(n-1))
    }else{
      for(const v of [.211,.481,.751])ball(p,k.gilt,sling(.5,v,.005),[.013,.013,.013],9)
    }
    merge(p);continue
   }
   for(const j of [-1,1])for(const s of [-1,1])path(p,s<0?k.hemp:k.linen,u=>{
    const f=u*191;
    return sling(u,.5+.107*j+.092*sin(u*8)+.023*s*sin(f),.015+s*.007*cos(f))
   },.009,154,5);
   if(n>0){
    const q=sling(.56,.45,.019);
    ball(p,k.hemp,q,[.049,.028,.045],14);
    for(const j of [-1,1]){
     curve(p,k.hemp,[q,sling(.574,.45,.055),sling(.615,.32+.125*j,.053),sling(.656,.201+.142*j,.043),sling(.687,.152+.156*j,.019)],.009,13,6);
     for(let r=0;r<6;r++)path(p,k.linen,t=>sling(.687+t*(.023+.01*cos(r)),.152+.156*j+.061*t*sin(r),.019-.014*t),.0023,6,4)
    }
   }
   merge(p)
  }
 }
 // Two matching ferrules. The outer cuff follows the last palp segment;
 // several fine bands of silk tension the movable inner socket.
 function suspend(m,index,k,prop,anchor,along=up,rad=.039,swivel=false){
  const s=index*2-1,palp=m.spider.palps[index];
  const end=group(palp,'Pedipalp cuff');
  end.position.set(s*.098,-.283,.513);
  end.quaternion.setFromUnitVectors(up,vec(-s*.093,-.085,.088).normalize());
  const start=group(prop,'Silk socket');start.position.copy(anchor);start.quaternion.setFromUnitVectors(up,along);
  for(const [piece,r] of [[end,.079],[start,rad]]){
   const long=r*.914;
   mesh(new T.CylinderGeometry(r*.93,r,long,15,1,true),k.deep,piece);
   for(const j of [-1,1])loops(piece,k.gilt,[0,long*.48*j,0],r*(j>0?.93:1),.09*r,[PI/2,0,0]);
   for(let i=0;i<6;i++)pin(piece,k.rim,[r*.96*cos(tau*i/6),0,r*.96*sin(tau*i/6)],.062*r);
   merge(piece)
  }
  const warp=group(m.root,'Webbing'),cords=[];
  // Five angled silk strands sharing one dynamic mesh and material.
  const obj=patch(warp,k.silk,5,5*2-1,(u,v)=>[cos(tau*u),v,sin(tau*u)],true);
  const geo=obj.geometry,idx=[],P=geo.attributes.position,N=geo.attributes.normal;
  for(let i=0;i<5;i++){
   for(let j=0;j<5;j++){
    const a=i*10+j,b=i*10+(j+1)%5;idx.push(a,b,a+5,b,b+5,a+5)
   }
   const a=i*tau/5,b=a+1.51;
   cords.push([vec(.07*cos(a),0,.07*sin(a)),vec(.84*rad*cos(b),0,.84*rad*sin(b))]);
  }
  geo.setIndex(idx);obj.frustumCulled=false;
  const from=vec(),to=vec(),z=vec(),dir=vec(),x=vec(),pt=vec(),n=vec();
  const matrix=new T.Matrix4(),rMat=new T.Matrix4();
  return (inverse,slide=0)=>{
   if(swivel)start.position.z=slide;
   start.updateMatrix();prop.updateMatrix();
   rMat.multiplyMatrices(prop.matrix,start.matrix);matrix.multiplyMatrices(inverse,end.matrixWorld);
   for(let i=0;i<5;i++){
    const [a,b]=cords[i];
    from.copy(a).applyMatrix4(matrix);to.copy(b).applyMatrix4(rMat);
    dir.subVectors(to,from).normalize();
    x.crossVectors(dir,abs(dir.x)>.922?up:xAxis).normalize();z.crossVectors(x,dir);
    for(let h=0;h<2;h++)for(let j=0;j<5;j++){
     const angle=tau*j/5,k=10*i+h*5+j;
     n.copy(x).multiplyScalar(cos(angle)).addScaledVector(z,sin(angle));
     pt.copy(h?to:from).addScaledVector(n,h?.0032:.0042);
     P.setXYZ(k,pt.x,pt.y,pt.z);N.setXYZ(k,n.x,n.y,n.z)
    }
   }
   P.needsUpdate=N.needsUpdate=true;geo.computeBoundingSphere()
  }
 }
 // Transform a model-space bounding box once, then use its support against
 // the floor to keep even the hooked tips of long weapons clear of the ground.
 function ground(prop){
  const box=new T.Box3().setFromObject(prop,true);
  if(box.isEmpty())return ()=>{};
  const size=box.getSize(vec()).multiplyScalar(.5),center=box.getCenter(vec()),rot=new T.Matrix4(),p=vec();
  return ()=>{
   const r=rot.makeRotationFromQuaternion(prop.quaternion).elements;
   const drop=abs(r[1])*size.x+abs(r[5])*size.y+abs(r[9])*size.z-p.copy(center).applyQuaternion(prop.quaternion).y;
   prop.position.y=max(prop.position.y,.044+drop*prop.scale.y)
  }
 }
 function loadout(m,k){
  const {gear,c,gearFX:F,spider}=m,main=c.weaponObj,off=c.offObj,def=F?.def;
  const key=gear.main,kind=def?.wtype,dual=!!def?.twoH,flat=kind==='xbow'||kind==='gun',bow=kind==='bow';
  const base=StudioArmory.base(gear).main||'',sig=key.startsWith('sig-'),pole=base.endsWith('spear');
  const great=base.endsWith('greatsword'),heavy=key==='sig-orc',knife=/knife|dagger/.test(key);
  const shield=F?.strap||gear.off==='sig-shield',lantern=gear.off==='lantern',orb=F?.focus;
  const check=main?ground(main):null,shieldCheck=off?ground(off):null;
  const two=great?[-.034,-.173]:pole?(sig?[.45,0]:[.36,-.062]):heavy?[.014,-.298]:[.242,-.062];
  const one=sig||key==='key'||key==='crescent'||key==='club'?0:knife?-.031:-.047;
  const hold=bow?vec():flat?vec(0,-.016,-.039):vec(0,dual?two[0]:one,0);
  const aux=orb?vec(0,-.068,0):lantern?vec(0,-.041,0):vec();
  const casts=[],inv=new T.Matrix4();
  let slider=0;
  m.refreshSilk=()=>{for(const f of casts)f(inv,slider)};
  let line;
  if(main){
   if(bow)main.traverse(o=>{if(o.isLine&&o.geometry.attributes.position.count===3)line=o.geometry.attributes.position});
   if(['sig-dwarf','sig-werewolf'].includes(key)&&main.children[0])main.children[0].rotation.y=0;
   casts.push(suspend(m,0,k,main,hold,flat?front:up,flat?.044:knife?.027:.036));
   if(dual)casts.push(suspend(m,1,k,main,bow?vec():flat?vec(0,0,.21):vec(0,two[1],0),flat?front:up,bow?.014:flat?.046:.034,bow))
  }
  if(off)casts.push(suspend(m,1,k,off,aux,lantern?xAxis:up,orb?.085:shield?.051:.034));
  const B=spider.body,p0=vec(),p1=vec(),pt=vec(),axis=vec(),q=new Q();
  const grip=(node,at,anchor,rotation,size)=>{
   node.scale.setScalar(size);node.quaternion.copy(rotation);
   node.position.copy(at).addScaledVector(pt.copy(anchor).applyQuaternion(rotation),-size)
  };
  const fromPalp=(i,v)=>v.set((i*2-1)*.067,-.312,.54).applyMatrix4(spider.palps[i].matrixWorld).applyMatrix4(inv);
  const forward=vec(),ydir=vec(),basis=new T.Matrix4();
  return (clip,t)=>{
   inv.copy(m.root.matrixWorld).invert();
   fromPalp(0,p0);fromPalp(1,p1);
   const a=t*tau,sway=sin(a),attack=clip==='attack'?pulse(t,.228,.443,.51,.91):0,wind=clip==='attack'?pulse(t,0,.221,.228,.433):0;
   const guard=clip==='guard'?pulse(t,.025,.282,.734,.971):0,cast=clip==='cast'?pulse(t,.11,.445,.646,.967):0;
   const draw=clip==='attack'?pulse(t,.04,.244,.335,.448):0;
   const yaw=B.rotation.y;
   forward.set(sin(yaw),0,cos(yaw));
   if(main){
    if(dual){
     p0.lerp(p1,.5);
     p0.y=max(.34,p0.y+.065+.04*guard)
    }
    if(main.userData.spout){
     // Lift the silk sling enough to keep the barrel and rose off the soil.
     p0.addScaledVector(forward,.263+.175*attack);
     p0.y=max(.64,p0.y+.105)+.196*attack;
     q.setFromEuler(new T.Euler(PI/2+.94*attack,yaw,0,'YXZ'));
     grip(main,p0,hold,q,.917)
    }else if(bow){
     const w=.835;
     p0.addScaledVector(forward,.271+.321*draw);
     q.setFromEuler(new T.Euler(-.03,yaw,1.345+.09*sway+.179*attack,'YXZ'));
     grip(main,p0,hold,q,w);
     if(F.bow)F.bow(draw*.66)
    }else if(flat){
     p0.addScaledVector(forward,(dual?.521:.117)+.12*attack);
     q.setFromEuler(new T.Euler(-.073-.076*guard+.064*attack,yaw+(dual?.292:-.148)*(1-attack),0,'YXZ'));
     grip(main,p0,hold,q,.856)
    }else{
     if(dual){
      p0.addScaledVector(forward,(pole?.479:.261)+attack*.139);
      axis.set(-.834+.54*attack,(pole?.274:.49)+.098*guard+.153*wind-.21*attack+.021*sway,.377+.45*attack)
     }else{
      p0.addScaledVector(forward,(key==='key'?.325:.116)+.045*cast);
      p0.x-=key==='key'?.173:.043;p0.y+=.027+.082*guard;
      axis.set(-.345+.428*attack,.889-.72*attack-.26*cast+.08*guard,.565+.419*attack+.19*cast-.39*wind)
     }
     axis.normalize().applyAxisAngle(up,yaw);
     // Parallel transport the blade edge through the overhead swing.
     ydir.copy(forward).applyQuaternion(q.setFromUnitVectors(up,axis));
     ydir.applyAxisAngle(axis,dual?-.79:-.346);
     q.setFromRotationMatrix(basis.makeBasis(ydir,axis,pt.crossVectors(ydir,axis).normalize()));
     grip(main,p0,hold,q,key==='fishing_rod'?.719:dual?.869:.917)
    }
    check()
   }
   if(off){
    if(orb){
     p1.addScaledVector(forward,.115);p1.y+=.104+.021*sin(2*a);
     if(F.orbit)F.orbit(1.28+1.14*sin(a));
    }else{
     p1.x+=(shield?.142:.057)-.064*guard;
     p1.y+=(shield?.073:.041)+.054*guard;
     p1.addScaledVector(forward,(shield?.169:.103)+.071*guard)
    }
    q.setFromEuler(new T.Euler(shield?-.073:lantern?0:.264,yaw+(shield?.378-.33*guard:.073),shield?0:lantern?.105*sway:-.18,'YXZ'));
    grip(off,p1,aux,q,shield?.892:.941);shieldCheck()
   }
   slider=line?line.getZ(1):-.134-.39*draw
  }
 }
 function dress(m){
  const {spider,gear}=m;
  const part=slot=>gear[slot]?palette(Slots.info(slot,gear[slot])):null;
  const torso=part('torso'),helmet=part('helmet'),arms=part('arms'),legs=part('legs'),feet=part('feet');
  const cloak=gear.back&&!['satchel','backpack','explorer_pack'].includes(gear.back);
  comb(spider,torso,helmet,cloak);
  if(helmet)headdress(spider,helmet);
  if(torso?.soft)softTorso(spider,torso,helmet);
  else if(torso)armor(spider,torso,helmet);
  if(legs||feet||arms)vambraces(spider,{legs,arms,feet});
  const cape=cloak?mantle(m):null;
  const carry=gear.main||gear.off?loadout(m,arms||torso||palette()):null;
  if(!cape&&!carry)return null;
  return (clip,t,sec,dt)=>{
   if(cape)cape(clip,t,sec,dt);
   if(carry)carry(clip,t)
  }
 }

 // The leading edge rests under the saddle arch. A damped chain propagates
 // lift and side loads down its folds, with a collision floor on the abdomen.
 function mantle(m){
  const p=group(m.spider.abdomen,'Woven saddle mantle'),info=Slots.info('back',m.gear.back);
  const mat=tint(0xffebdd,.883,.005);mat.envMapIntensity=.39;mat.alphaTest=.36;
  mat.map=StudioCloth.weave(info.color,false,info);
  const N=36,H=32;
  const g=patch(p,mat,N,H,(u,v)=>[u,v,0]).geometry;
  const pos=g.attributes.position;
  for(let i=0;i<g.attributes.uv.count;i++)g.attributes.uv.setY(i,1-g.attributes.uv.getY(i));
  pos.setUsage(T.DynamicDrawUsage);
  const lift=new Float32Array(H+1),speed=new Float32Array(H+1),drift=new Float32Array(H+1);
  const pin=vec(),previous=vec(),velocity=vec(),inverse=new T.Matrix4();
  let last='',prevT=0;
  return (clip,t,sec,dt)=>{
   const v=clip==='walk'?.49:clip==='run'?1:clip==='jump'?pulse(t,.09,.35,.61,.941):clip==='attack'?pulse(t,.212,.453,.51,.89):.02;
   const start=last!==clip||dt<=0||dt>.21||abs(t-prevT)>.25&&abs(t-prevT)<.75;
   if(!start||last!==clip||prevT!==t){
    // The saddle's actual motion includes the pose editor and independent
    // abdomen sway. Measure the rear anchor in model space, not camera space.
    inverse.copy(m.root.matrixWorld).invert();
    pin.set(0,.478,-.68).applyMatrix4(p.matrixWorld).applyMatrix4(inverse);
    if(start)velocity.setScalar(0);
    else velocity.subVectors(pin,previous).multiplyScalar(1/max(dt,1/240));
    previous.copy(pin);
    const lateral=-.132*Math.tanh(velocity.x),load=-.086*Math.tanh(velocity.y)+.031*Math.tanh(velocity.z);
    const n=start?1:Math.ceil(dt*90),d=dt/n;
    for(let i=0;i<n;i++)for(let j=1;j<=H;j++){
     const f=j/H,cycles=clip==='walk'||clip==='run'?2:1;
     const drive=(.025+.08*v)*sin(t*tau*cycles-4.15*f)+v*.26+load;
     if(start){lift[j]=drive;speed[j]=0;drift[j]=0}
     else {
      const force=206*(drive-lift[j])+412*(lift[j-1]-lift[j]);
      speed[j]=(speed[j]+d*force)*Math.exp(-19*d);lift[j]+=speed[j]*d;
      drift[j]+=(lateral*f+drift[j-1]-2*drift[j])*(1-Math.exp(-12*d))
     }
    }
    prevT=t;last=clip;
    for(let j=0;j<=H;j++){
     const f=j/H,trail=smooth((f-.58)/.42),ripple=lift[j],flap=max(.005,.041+ripple)*trail;
     for(let i=0;i<=N;i++){
      const u=i*2/N-1,fold=sin(u*PI*3.67+.34*sin(t*tau-3*f));
      const a=u*(.917+.179*sin(PI*f))+.131*ripple*f+drift[j];
      const rag=info.kind==='rags'?.052*cos(i*17)+.043*sin(i*5.31):0;
      const b=-.73+f*(2.138-.222*u*u-.24*flap)+trail*rag;
      const d=.056+smooth(f/.162)*(.029+.019*fold)+.073*ripple*f*f;
      const [x,y,z]=back(a,b,d);
      pos.setXYZ(j*(N+1)+i,x+.163*u*trail,y+flap-.061*trail,z-trail*(.182+.072*u*u+.11*flap+rag));
     }
    }
    pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
   }
  }
 }
 return {dress}
})();
