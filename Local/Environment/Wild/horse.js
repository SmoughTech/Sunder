// Horse. Longitudinal lofts keep the muzzle, poll, chest, flank and croup
// continuous. All the fittings on a part share its rigid frame.
const WildHorse=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,{sin,cos,max,min,abs,PI}=Math,turn=2*PI;
 const forward=new V(0,0,1),sides=[-1,1],brass=0xda9842,gilt=0xffcd72,oak=0x69341e,
   cord=0x482116,edge=0x301810,thread=0xc58043,black=0x181215;
 const tint=(c,f)=>new T.Color(c).multiplyScalar(f).getHex();
 function batch(){
   const pos=[],rgb=[],ix=[],color=new T.Color();
   function pt(x,y,z,c,f=1){color.setHex(c);pos.push(x,y,z);rgb.push(color.r*f,color.g*f,color.b*f)}
   function link(a,n,loop=true){
     for(let j=0;j<n-(loop?0:1);j++){
       const i=a+j,k=a+(j+1)%n;
       ix.push(i,k,i+n,k,k+n,i+n)
     }
   }
   function patch(rows,c){
     let p=pos.length/3;
     for(let i=0;i<rows.length;i++){
       for(const q of rows[i])pt(q[0],q[1],q[2],q[3]??c,q[4]??1);
       if(i>0){link(p,rows[i].length,false);p+=rows[i].length}
     }
   }
   function loft(sections,c,n=18,xf){
     for(let i=0;i<sections.length;i++){
       const [z,w,u,l,paint=c]=sections[i],mid=(u+l)*.5,h=(u-l)*.5;
       const k=pos.length/3;
       for(let j=0;j<n;j++){
         const a=j*turn/n,X=cos(a),Y=sin(a);
         let x=X*w,y=mid+h*Y;
         const v=xf?xf(x,y,z,Y,i):[x,y,z];
         pt(...v,paint,.74+.235*(1+Y)+.02*sin(5*a+z*16))
       }
       if(i)link(k-n,n)
     }
   }
   function oval(c,x,y,z,rx,ry,rz,ax=0,ay=0,az=0,n=10){
     const quat=new Q().setFromEuler(new T.Euler(ax,ay,az)),v=new V();
     const sections=[],N=max(4,Math.ceil(n*.63));
     for(let i=0;i<=N;i++){
       const a=(i/N-.5)*PI,w=max(.002,cos(a));sections.push([rz*sin(a),rx*w,ry*w,-ry*w])
     }
     loft(sections,c,n,(X,Y,Z)=>{v.set(X,Y,Z).applyQuaternion(quat);return [x+v.x,y+v.y,z+v.z]})
   }
   function tube(points,r,c,n=6){
     const axis=new V(),u=new V(1,0,0),v=new V();
     for(let i=0;i<points.length;i++){
       const A=points[max(0,i-1)],p=points[i],B=points[min(i+1,points.length-1)];
       axis.set(B[0]-A[0],B[1]-A[1],B[2]-A[2]).normalize();
       if(abs(axis.dot(u))>.98)u.set(0,1,0);
       u.addScaledVector(axis,-u.dot(axis)).normalize();v.crossVectors(axis,u);
       const start=pos.length/3;
       for(let j=0;j<n;j++){
         const a=turn*j/n,rx=(p[3]??r)*cos(a),ry=(p[3]??r)*sin(a);
         pt(p[0]+u.x*rx+v.x*ry,p[1]+u.y*rx+v.y*ry,p[2]+u.z*rx+v.z*ry,c,1+.055*cos(a))
       }
       if(i)link(start-n,n)
     }
   }
   function loop(x,y,z,rx,ry,r,c,plane='x'){
     const path=[];
     for(let i=0;i<=12;i++){
       const a=i*turn/12;path.push([x+(plane==='x'?0:rx*cos(a)),y+ry*sin(a),z+(plane==='x'?rx*cos(a):0)])
     }
     tube(path,r,c,5)
   }
   function finish(parent,name,metal=0){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
     g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();
     const m=new T.MeshStandardMaterial({vertexColors:true,roughness:metal?.43:.81,metalness:metal,side:T.DoubleSide});
     m.userData.grain=1.5;
     const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
     parent.add(mesh);return mesh
   }
   return {loft,oval,tube,loop,patch,finish}
 }
 function trunk(parent,c){
   const b=batch();
   b.loft([[-.938,.012,.07,.04],[-.911,.122,.196,-.062],[-.857,.213,.28,-.147],[-.763,.275,.336,-.22],
     [-.62,.317,.363,-.261],[-.483,.303,.356,-.252],[-.358,.268,.328,-.261],[-.225,.273,.32,-.295],
     [-.06,.301,.333,-.343],[.133,.324,.342,-.374],[.29,.323,.359,-.386],[.43,.293,.392,-.381],
     [.58,.278,.423,-.349],[.701,.273,.372,-.304],[.79,.232,.296,-.253],[.864,.155,.216,-.166],[.889,.01,.056,.021]],c,24,
     (x,y,z,t,i)=>[x*(1-.12*t*t+.048*sin(6*z)*t),y,z]);
   for(const s of sides){
     b.oval(c,.156*s,.008,.565,.164,.345,.222,-.475,-s*.1,0,15);
     b.oval(c,.159*s,-.053,-.651,.174,.309,.222,.125,0,s*.025,15);
     b.oval(c,.095*s,-.126,.706,.14,.169,.171,-.58,0,0,11);
   }
   return b.finish(parent,'Croup, ribcage and forechest')
 }
 function face(parent,c,seed){
   const a=batch(),eyes=batch(),warm=tint(c,1.12),muzzle=seed%5?0x352927:0x4d4441;
   a.loft([[-.118,.004,0,-.005],[-.082,.077,.065,-.083],[-.021,.113,.11,-.139],[.053,.125,.128,-.189],
     [.121,.127,.133,-.187],[.184,.112,.13,-.155],[.244,.094,.114,-.11],[.31,.083,.103,-.084],
     [.393,.076,.094,-.086,tint(c,.78)],[.467,.092,.1,-.09,muzzle],[.52,.097,.093,-.096,muzzle],
     [.57,.077,.055,-.075,muzzle],[.59,.001,.002,-.002,muzzle]],c,20);
   for(const s of sides){
     a.oval(c,s*.065,-.075,.098,.073,.11,.131,-.14,0,0,14);
     a.oval(warm,s*.102,.061,.145,.027,.018,.057,-.35,s*-.09,0,10);
     a.oval(tint(c,.71),s*.111,.033,.154,.022,.031,.047,.44,0,0,10);
     eyes.oval(0x351c0e,s*.125,0,.16,.016,.024,.031,.4,s*.21,0,10);
     eyes.oval(0x0b0907,s*.139,.002,.16,.005,.015,.019,.41,0,0,9);
     eyes.oval(0xf8f4e3,s*.144,.01,.168,.003,.005,.005,0,0,0,6);
     a.oval(0x514441,s*.078,.037,.501,.022,.039,.056,-.41,s*-.36,0,10);
     a.oval(black,s*.09,.046,.512,.016,.024,.039,-.41,s*-.36,0,10);
     a.tube([[s*.086,-.042,.426,.003],[s*.091,-.051,.494],[s*.075,-.047,.559],[s*.02,-.042,.586,.003]],.005,black);
   }
   a.oval(muzzle,0,-.058,.51,.081,.052,.074,0,0,0,12);
   if(seed%4!==3){
     const points=[[.025,.124,.006],[.068,.135,.042],[.103,.139,.035],[.145,.139,.028],[.192,.131,.013],
       [.251,.116,.018],[.315,.106,.012],[.392,.098,.011],[.459,.104,.018],[.495,.104,.002]];
     const rows=points.slice(0,seed%4===2?6:10).map(([z,y,w])=>[[-w,y-.005,z],[.003,y,z],[w*.78,y-.003,z]]);
     a.patch(rows,0xf9e7cc)
   }
   a.finish(parent,'Forehead blaze and velvet muzzle');
   const gaze=eyes.finish(parent,'Blink');gaze.position.y=.037;return gaze
 }
 function ears(parent,c){
   return sides.map(s=>{
     const m=batch();
     m.loft([[-.01,.019,.016,-.024],[.02,.042,.03,-.026],[.068,.045,.027,-.028],[.12,.025,.016,-.018],[.151,.003,.003,-.003,tint(c,.58)]],c,10,(x,y,z)=>[x,z,-y]);
     m.oval(tint(c,.45),0,.072,.021,.024,.061,.013,-.055,0,0,8);
     const o=m.finish(parent,'Alert ear');o.position.set(.072*s,.058,-.014);return o
   })
 }
 function bridle(parent,armor,steel){
   const a=batch();
   a.loop(0,.005,.425,.091,.103,.012,cord,'z');
   a.loop(0,.005,.412,.089,.102,.004,thread,'z');
   a.loop(0,-.025,.021,.128,.157,.013,cord,'z');
   for(const s of sides){
     const route=[[.129*s,.027,.024],[.147*s,-.026,.115],[.117*s,-.038,.236],[.09*s,-.017,.39],[.112*s,-.03,.45]];
     a.tube(route,.012,edge);
     a.tube(route.map(([x,y,z])=>[x+.011*s,y,z]),.003,thread,4);
     a.loop(.114*s,-.036,.446,.029,.028,.0065,gilt);
     a.oval(brass,.143*s,-.015,.085,.012,.028,.03,0,0,0,8);
     a.oval(gilt,.097*s,-.021,.414,.009,.018,.017,0,0,0,7)
   }
   if(armor){
     const rows=[[.005,.12,.108],[.065,.114,.154],[.132,.071,.157],[.247,.082,.136],[.344,.039,.126],[.399,.005,.121]];
     const pts=rows.map(([z,w,y])=>[[-w,y-w*.46,z],[-w*.59,y-w*.11,z],[0,y+.013,z],[w*.59,y-w*.11,z],[w,y-w*.46,z]]);
     a.patch(pts,steel?0x61758d:0x94512a);
     for(const j of [0,2,4])a.tube(pts.map(p=>p[j]),j===2?.008:.005,brass);
     a.oval(gilt,0,.174,.109,.023,.011,.048,0,0,0,7);
   }
   return a.finish(parent,'Brass bit and cheek pieces',.14)
 }

 // The game's scaled joints pivot about the seated pelvis. Resize the
 // stirrup leathers when the rider changes, keeping the irons full size.
 function stirrups(parent,rider){
   const a=batch(),scale=rider?.sc||1,leg=scale*(rider?.body?.leg||1);
   const foot=scale*(rider?.body?.foot||1),length=clamp(leg,.54,1.32);
   const z=-.06+.135*length,x=.402+max(0,scale-1)*.44;
   const y=.51-.598*length+.004-.067*(foot-1);
   for(const s of sides){
     a.tube([[s*.183,.399,.104],[s*.31,.303,.087],[s*.378,.269,.086],
       [s*(x-.008),.168+.36*y,z],[s*x,y+.072,z]],.022,edge);
     a.oval(brass,s*(x-.003),.168+.36*y,z,.013,.022,.019,0,0,0,7);
     a.loop(s*x,y,z,.082*foot,.079,.01,brass);
     a.tube([[(x-.066)*s,y-.071,z],[(x+.048)*s,y-.071,z]],.014,brass);
   }
   return a.finish(parent,'Adjustable stirrup irons',.11)
 }
 function saddlery(parent,armor,steel,packed){
   const a=batch(),strips=[[0,.372],[.125,.357],[.229,.287],[.316,.163],[.349,.04],[.343,-.091],[.296,-.217],[.185,-.343],[0,-.393]];
   const cloth=0x204b54,hem=0xcb8f41,ink=0x122e39,red=0x81342d;
   for(const s of sides){
     const rows=strips.slice(0,6).map(([x,y],i)=>{
       const low=i<4?0:i===4?.01:.089;
       return [[s*x,y,-.426],[s*(x+.013),y-low*.68,-.32],[s*x,y-low,-.239],
       [s*(x+.011),y-low*.66,-.12],[s*(x+.023),y,.07],[s*(x+.017),y+.012,.248],[s*x,y+.023,.309]]
     });
     a.patch(rows,cloth);
     a.tube(rows.map(p=>p[0]),.009,hem);a.tube(rows[5],.011,gilt);
     a.tube(rows[5].map(([x,y,z])=>[x*1.01,y+.024,z]),.006,hem);
     a.tube(strips.map(([x,y])=>[(x+.015)*s,y,.249]),.028,cord);
     a.tube(strips.map(([x,y])=>[(x+.036)*s,y,.252]),.009,thread);
     a.patch([[[-.1*s,.405,-.24],[.21*s,.368,-.23],[.28*s,.286,-.22],[.361*s,.198,-.22],[.377*s,.028,-.164]],
       [[-.1*s,.398,-.10],[.231*s,.358,-.09],[.29*s,.298,-.09],[.366*s,.185,-.092],[.39*s,-.064,-.078]],
       [[-.1*s,.398,.083],[.239*s,.346,.085],[.297*s,.286,.09],[.368*s,.185,.11],[.393*s,-.046,.116]],
       [[-.1*s,.416,.172],[.228*s,.352,.199],[.308*s,.249,.188],[.342*s,.18,.167],[.372*s,.018,.159]]],oak);
     a.tube([[s*.361,.198,-.22],[s*.377,.028,-.164],[s*.39,-.064,-.078],[s*.393,-.046,.116],[s*.372,.018,.159],[s*.342,.18,.167]],.008,cord);
     a.oval(0x8e5331,s*.242,.321,.162,.081,.104,.05,-.57,0,.56*s);
     a.oval(brass,s*.311,.278,.175,.015,.025,.018,0,0,0,7);
     a.oval(0x965932,s*.287,.318,-.18,.014,.045,.05,.2,0,s*.63,8);
     if(!armor){
       const chest=[[.294*s,.268,.216],[.328*s,.15,.468],[.331*s,.01,.622],[.278*s,-.062,.767],[.185*s,-.1,.866],[0,-.115,.892]];
       a.tube(chest,.021,edge);
       a.tube(chest.map(([x,y,z])=>[x+.02*s,y+.007,z+.013]),.006,gilt,5)
     }
     if(packed){
       // Panniers hang from leather straps just behind the rider.
       const z=-.474;
       for(const k of [-1,1]){
         a.tube([[s*.182,.382,z+k*.08],[s*.29,.349,z+k*.08],[s*.382,.25,z+k*.08],[s*.406,.222,z+k*.08]],.023,cord)
       }
       for(const [y,h,r,c] of [[-.02,.208,.216,0x723d21],[.128,.111,.234,edge],[.147,.094,.228,0x965932]]){
         a.oval(c,s*.361,y,z,.131,h,r,.05,0,0,11)
       }
       for(const k of [-1,1]){
         a.tube([[s*.339,.231,z+k*.088],[s*.404,.239,z+k*.088],[s*.484,.15,z+k*.088],[s*.479,-.028,z+k*.088],[s*.448,-.142,z+k*.085]],.019,edge);
         a.loop(s*.496,.054,z+k*.088,.026,.035,.007,gilt);
       }
     }
   }
   a.oval(0x9c5f34,0,.36,-.055,.252,.05,.295,0,0,0,16);
   a.oval(oak,0,.403,.16,.212,.062,.064,.23,0,0,13);
   a.oval(0x754023,0,.407,-.247,.242,.093,.088,-.28,0,0,12);
   a.tube([[-.22,.439,-.25],[-.14,.479,-.259],[0,.503,-.278],[.14,.479,-.259],[.22,.439,-.25]],.009,thread);
   a.oval(gilt,0,-.103,.905,.067,.063,.018,0,0,0,8);
   a.oval(ink,0,-.106,.92,.043,.039,.012,0,0,0,8);
   if(packed){
     a.tube([[-.321,.407,-.416],[.321,.407,-.416]],.091,red,12);
     for(const s of sides){
       a.oval(red,.319*s,.407,-.416,.026,.092,.092,0,0,0,10);
       a.loop(.199*s,.407,-.416,.096,.096,.017,cord);
     }
   }
   const tack=a.finish(parent,'Saddle and wool pad',.04);
   if(!armor)return [tack];
   const m=batch(),paint=steel?0x778899:0x914e29,ridge=steel?0xa2b2bd:0xbb7845;
   for(const s of sides){
     for(const p of [1,-1]){
       // Four lames per flank, each shaped around the shoulder and loin.
       for(let j=0;j<4;j++){
         const z=.335+j*.121,z0=z*p,z1=(z+.151)*p;
         const row=(Z,k)=>{
           const z=abs(Z),lift=max(0,(z-.682)*1.24),far=p<0;
           const w=(far&&packed?.013:.005)+k*.01-max(0,(z-.689)*.36);
           const y=(far?.001:.02)-lift*(far?.27:.57);
           return [[0,.404+y,Z],[(.163+w)*s,.36+y,Z],[(.295+w)*s,.22+y,Z],
             [(.342+w)*s,.054+y,Z],[(.354+w)*s,-.099+y,Z],[(.339+w)*s,-.223+y+.8*lift+.051*(j%2),Z]]
         };
         const A=row(z0,0),B=row(z1,1),M=row((z0+z1)*.5,1.55);
         m.patch([A,M,B],j%2?paint:tint(paint,.89));m.tube(B,.008,ridge,4);
         m.tube([A[5],M[5],B[5]],.011,brass,5);
         for(const q of [2,4])m.oval(gilt,B[q][0],B[q][1],B[q][2],.016,.014,.014,0,0,0,6)
       }
     }
     const arr=[[0,.928],[.144,.918],[.249,.849],[.303,.792]];
     const front=arr.map(([x,z],i)=>[[x*s,.27,z-.064],[x*s,.118,z-.01],[x*s,-.083,z],[x*s,-.249+i*.043,z-.062]]);
     m.patch(front,paint);m.tube(front.map(p=>p[3]),.013,gilt);
     m.tube(front.map(p=>p[0]),.009,brass)
   }
   m.oval(gilt,0,-.06,.933,.101,.104,.019,0,0,0,10);
   m.oval(ink,0,-.06,.952,.081,.084,.011,0,0,0,10);
   for(let k=0;k<8;k++){
     const t=k*PI/4;m.tube([[0,-.059,.966,.016],[.071*cos(t),-.059+.071*sin(t),.967,.001]],.011,gilt,5)
   }
   return [tack,m.finish(parent,'Barding and sun boss',steel?.39:.08)]
 }
 // Lightweight variable-width sections. Each flowing lock is rendered as
 // a folded strip, rooted at the crest or dock. Wind acts on the free end.
 function ribbons(parent,kind,seed,c,hairCount,segments){
   const mane=kind==='mane',rein=kind==='reins',N=rein?2:hairCount;
   const geom=new T.BufferGeometry(),rng=GX.rng((seed^390712)>>>0);
   const stride=segments+1,span=3*stride,attr=new T.BufferAttribute(new Float32Array(3*span*N),3),data=attr.array;
   const normals=new T.BufferAttribute(new Float32Array(data.length),3),unit=normals.array;
   attr.setUsage(T.DynamicDrawUsage);normals.setUsage(T.DynamicDrawUsage);
   geom.setAttribute('normal',normals);
   const core=18;
   const color=new T.Color(),shades=[],indices=[],fibers=[];
   for(let i=0;i<N;i++){
     const base=i*span;
     const u=rein?i:i<core?(i+.41)/core:rng(),s=(i<core||i%4?1:-1);
     const k=rein?1:.65+rng()*.79;
     fibers.push({u,s,phase:rng()*turn,h:rng(),a:rng()*turn,q:rng(),size:rein?.008:i<core?(mane?.068:.044):.013+rng()*.026});
     for(let j=0;j<=segments;j++){
       const r=j/segments;
       for(let v=0;v<3;v++){
         color.setHex(c);color.multiplyScalar(k*(v===1?1.28:.87)*(.77+.44*r));
         shades.push(color.r,color.g,color.b);
         if(j>0&&v<2){
           const jx=base+j*3+v;
           indices.push(jx-3,jx,jx+1,jx+1,jx-2,jx-3)
         }
       }
     }
   }
   geom.setAttribute('position',attr);geom.setAttribute('color',new T.Float32BufferAttribute(shades,3));geom.setIndex(indices);
   const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:rein?.64:.79});
   const mesh=new T.Mesh(geom,material);mesh.name='Charger '+kind;mesh.castShadow=mesh.receiveShadow=true;
   geom.boundingSphere=new T.Sphere(new V(),rein?4:1.9);parent.add(mesh);
   const vtx=(i,x,y,z,w,h,d)=>{
     data[i]=x-w;data[i+1]=y-h;data[i+2]=z-d;
     data[i+3]=x+.27*d;data[i+4]=y+.41*w;data[i+5]=z+.43*w;
     data[i+6]=x+w;data[i+7]=y+h;data[i+8]=z+d;
   };
   function hair(near,time,run,drag,sweep,bob,angle){
     const n=near?N:core,ca=cos(angle),sa=sin(angle);
     for(let i=0;i<n;i++){
       const {u,s,phase,h,a,q,size}=fibers[i],x0=.058*cos(a)*u,y0=.056*sin(a)*u;
       const dart=sin(time*3+phase)*.026,curve=sin(u*PI);
       const length=mane?.175+.108*curve+h*.079:.646+.218*h;
       for(let j=0;j<=segments;j++){
         const t=j/segments,t2=t*t,t3=t2*t,w=size*(1-.96*t2);
         const wave=.013*t2*sin(time*4+phase-6*t)+.006*sin(phase+t*7);
         let x,y,z;
         if(mane){
           // The sheet follows the arched mane bed, then drapes down its side.
           x=s*(.004+q*.016+(.124+.078*(1-u))*sin(t*1.72))+wave*(1+run)+sweep*.13*t2;
           y=.188-.099*u+.061*curve+sin(t*PI)*.084-t2*length*ca*(.96-.31*drag)+t2*(dart+bob*.39);
           z=u*.805-.047-t2*length*(sa*.76+drag*.43+.26)+wave;
           vtx((i*stride+j)*9,x,y,z,w*.07,-w*.17,w)
         }else{
           const d=.16+.49*drag+q*.15;
           x=x0*(.68+1.7*t)+t2*(sweep+wave+dart)+.03*sin(t*6+phase)*t;
           y=y0-.024*(1-cos(t*PI))-length*(.23*t+.75*t2)*cos(d)+bob*t2+wave;
           z=-length*(.27*(1-(1-t)**3)+d*t+.15*t2)+y0*(1+t);
           vtx((i*stride+j)*9,x,y,z,w,w*.24,w*(i%2?.7:-.65))
         }
       }
     }
     finish(n)
   }
   function leather(A,B,swing){
     for(let j=0;j<2;j++){
       const a=A[j],b=B[j],s=sides[j];
       for(let i=0;i<=segments;i++){
         const t=i/segments,k=sin(PI*t);
         const x=a.x*(1-t)+b.x*t+s*k*(.15+t*.115),y=a.y*(1-t)+b.y*t-k*(.115+swing),z=a.z*(1-t)+b.z*t;
         vtx(9*(stride*j+i),x,y,z,.003,.011,0)
       }
     }
     finish(2)
   }
   function finish(n){
     // A centered tangent and the local strip width give smooth normals in a
     // single pass. Far animals only process the broad underlayer of locks.
     const end=n*stride*9;
     for(let start=0;start<end;start+=stride*9){
       for(let p=start;p<start+stride*9;p+=9){
         const v=p+3,prev=p===start?v:v-9,next=p===start+stride*9-9?v:v+9;
         const tx=data[next]-data[prev],ty=data[next+1]-data[prev+1],tz=data[next+2]-data[prev+2];
         const dx=data[p+6]-data[p],dy=data[p+7]-data[p+1],dz=data[p+8]-data[p+2];
         const nx=ty*dz-tz*dy,ny=tz*dx-tx*dz,nz=tx*dy-ty*dx;
         const inv=1/max(.000001,Math.sqrt(nx*nx+ny*ny+nz*nz));
         for(let j=p;j<p+9;j+=3){unit[j]=nx*inv;unit[j+1]=ny*inv;unit[j+2]=nz*inv}
       }
     }
     geom.setDrawRange(0,n*segments*12);
     attr.needsUpdate=normals.needsUpdate=true
   }
   return {mesh,hair,leather}
 }

 function make(b){
   const D=b.D,coat=D.cols[b.seed%D.cols.length],pale=coat===0xb8b0a4;
   const maneColor=pale?0x67574d:b.seed%7===4?0x4f2d1c:0x231816;
   const [armor,bags]=(b.gearSig||'').split(','),packed=!!bags&&bags!=='0',armored=!!armor&&armor!=='0',steel=armor==='barding_iron';
   const root=new T.Group();root.name='Coursers';
   function group(parent){const c=new T.Group();parent.add(c);return c}
   const torso=group(root),neck=group(root),head=group(root),tail=group(torso);
   torso.scale.set(D.bw/.3,D.bh/.38,D.len/1.75);
   tail.position.set(0,.163,-.861);tail.scale.z=D.tailL/.75;tail.scale.y=tail.scale.z;
   trunk(torso,coat);
   const n=batch();
   n.loft([[-.31,.075,.067,-.22],[-.226,.136,.108,-.258],[-.132,.204,.166,-.312],
     [0,.208,.188,-.321],[.182,.177,.201,-.26],[.361,.152,.196,-.192],[.538,.124,.177,-.134],
     [.67,.101,.134,-.109],[.751,.084,.085,-.084],[.82,.038,.034,-.021]],coat,18);
   for(const s of sides)n.oval(coat,s*.085,-.056,.211,.092,.122,.295,.22,-s*.138,0,12);
   n.loft([[-.092,.036,.144,.098],[-.002,.081,.21,.133],[.163,.092,.233,.146],[.345,.091,.228,.137],
     [.538,.081,.207,.103],[.653,.072,.162,.081],[.757,.055,.113,.046],[.784,.015,.079,.053]],maneColor,12);
   n.finish(neck,'Arched crest and muscled throat');
   const eyes=face(head,coat,b.seed),pinnae=ears(head,coat);
   const locks=batch();
   for(let i=-3;i<=3;i++){
     const x=i*.015,len=.133+.034*cos(i);
     locks.tube([[x*.69,.084,-.036,.021],[x,.135,-.012,.027],[x+.016,.154,.043,.021],
       [x+.026,.154,.091,.016],[x+.014,.137,len,.002]],.01,tint(maneColor,.8+i*.075),5)
   }
   locks.finish(head,'Forelock');
   const hair=ribbons(neck,'mane',b.seed,maneColor,86,6),brush=ribbons(tail,'switch',b.seed*7,maneColor,82,8);
   const A=[new V(),new V()],B=[new V(),new V()];
   let tack,bit,reins,irons,fit;
   const aim=new V(),sweep={x:0,v:0},stream={x:0,v:0},bounce={x:0,v:0};
   let yaw=b.rYaw||0,prior,vy=0,age=Infinity;
   function spring(o,t,f,dt){
     const n=max(1,Math.ceil(72*dt)),h=dt/n;
     for(let j=0;j<n;j++){o.v+=((t-o.x)*f*f-o.v*f*1.39)*h;o.x+=o.v*h}
   }
   function point(g,base,top,L,w){
     g.position.copy(base);aim.subVectors(top,base);
     const d=max(.01,aim.length());
     g.quaternion.setFromUnitVectors(forward,aim.multiplyScalar(1/d));g.scale.set(w,w,d/L)
   }
   function update(f,dt){
     dt=min(.1,max(0,dt||0));
     const t=f.time,ph=f.phase,r=f.run,walking=min(1,f.speed*.75),near=f.near;
     torso.position.copy(f.body);torso.quaternion.copy(f.rotation);
     point(neck,f.neck,f.skull,.78,min(1.126,D.neckR/.15));
     point(head,f.skull,f.nose,.56,D.headR/.11);
     const skew=min(1,Math.abs(sin(t*.46+b.seed))**19);
     eyes.scale.y=.08+.92*min(1,abs(sin(t*.7+b.seed*.934))*16);
     for(let i=0;i<2;i++){
       const s=sides[i],e=pinnae[i];
       e.rotation.set(-.88+walking*.18+skew*(i?.65:.47)+.04*sin(t*3+i),s*skew*.3,s*.221)
     }
     const tacked=!!(f.rider||b.rider||armored||packed);
     f.reins=null;
     if(tacked&&!tack){
       tack=saddlery(torso,armored,steel,packed);
       bit=bridle(head,armored,steel);
       reins=ribbons(root,'reins',b.seed,cord,2,12)
     }
     if(tack){
       for(const m of tack)m.visible=tacked;
       if(!irons||fit!==f.rider?.race){
         if(irons){torso.remove(irons);irons.geometry.dispose();irons.material.dispose()}
         irons=stirrups(torso,f.rider);fit=f.rider?.race
       }
       irons.visible=tacked;
       bit.visible=tacked;reins.mesh.visible=tacked;
       if(tacked){
         const riding=f.rider?.armed===false&&!f.rider.carry&&!f.rider.working&&!f.rider.banding;
         if(riding)f.reins=B;
         for(let i=0;i<2;i++){
           const held=riding&&!(i===1&&f.rider.offDef?.id==='torch');
           A[i].set(sides[i]*.114,-.036,.446).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position);
           if(held&&f.hands?.[i])B[i].copy(f.hands[i]);
           else B[i].set(sides[i]*(held?.113:.132),held?.735:.438,held?.365:.155).applyQuaternion(torso.quaternion).add(torso.position)
         }
         reins.leather(A,B,.024*sin(ph*2)*r+(riding?0:.033))
       }
     }
     const turnRate=dt>.001?clamp(Math.sin((b.rYaw||0)-yaw)/dt,-2.5,2.5):0;
     yaw=b.rYaw||0;
     const dy=prior===undefined?0:(f.body.y-prior)/max(.01,dt);
     prior=f.body.y;
     const acc=clamp((dy-vy)/max(.01,dt),-8,8);vy=dy;
     spring(stream,min(1,.12*f.speed+.09*r),9.2,dt);
     spring(bounce,-acc*.009+.028*walking*sin(ph*2-.9),15.2,dt);
     spring(sweep,.132*turnRate+.081*sin(2.72*t+b.seed)+.242*skew+.067*walking*sin(ph),8.7,dt);
     age+=dt;
     if(near||age>.065){
       const a=Math.atan2(f.skull.y-f.neck.y,hypotXZ(f.skull,f.neck));
       hair.hair(near,t,r,stream.x,sweep.x,bounce.x,a);
       brush.hair(near,t,r,stream.x,sweep.x,bounce.x,a);age=0
     }
   }
   function hypotXZ(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}
   function dispose(){
     root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
   }
   return {root,update,dispose}
 }
 return {make}
})();
