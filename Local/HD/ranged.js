'use strict';
// The firing axis is local +Z. The bowstring remains a three-point line so
// the hand solver can read the nock directly, including partial draws.
window.PlayRanged=({root,id,base,d,T,mat,add,cyl,box,gem,path,plate,grip})=>{
 const {PI,abs,max,min,sin,cos}=Math,half=PI/2;
 const {wood,grain,leather,wrap,gold,brass,edge,shade,black,bone,paint}=mat;
 const cord=paint(0xe1b777,.66,.05),red=paint(0xa83626,.55,.08);
 const blue=paint(0x29485c,.34,.72),teal=paint(0x239489,.28,.28,0x08403b,.29);
 const Z=[half,0,0],X=[0,0,-half],sides=[-1,1];
 // Make a moving assembly and batch all its little fittings together.
 function assembly(name,make){
   const out=new T.Group(),n=root.children.length;
   out.userData.dynamic=true;out.name=name;
   make();
   for(const o of root.children.slice(n))out.add(o);
   Celestial.merge(out);root.add(out);return out
 }
 // Bevelled octagons lofted through a sequence of varying sections. Each
 // section is [longitudinal station, centre, half-width, half-thickness].
 function loft(m,rows,axis='stock',sign=1,offset=0){
   const verts=[],ring=[[-.68,-1],[.68,-1],[1,-.56],[1,.56],[.68,1],[-.68,1],[-1,.56],[-1,-.56]];
   let prev;
   for(const [u,c,w,h] of rows){
     const next=ring.map(([a,b])=>axis==='stock'?[a*w,c+b*h,u]:
       axis==='bow'?[a*w,sign*u,c-sign*b*h]:[sign*u,offset+a*w,c+sign*b*h]);
     if(!prev){
       for(let i=1;i<7;i++)verts.push(...next[0],...next[i+1],...next[i])
     }else for(let i=0;i<8;i++){
       const j=(i+1)%8;
       verts.push(...prev[i],...prev[j],...next[j],...prev[i],...next[j],...next[i])
     }
     prev=next
   }
   for(let i=1;i<7;i++)verts.push(...prev[0],...prev[i],...prev[i+1]);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
   return add(g,m)
 }
 // Inlay and rivet positions in the side elevation are specified as [z,y].
 function cheek(m,outline,x,thickness=.003,b=.0007){
   const a=outline.map(([z,y])=>[-z,y]);
   for(const side of sides)plate(m,a,thickness,side*x,b).rotation.y=half
 }
 function pin(z,y,x,r=.005,m=gold){
   for(const side of sides)cyl(m,r,r,.005,[side*x,y,z],X,8)
 }
 function stockBands(z,top,bottom,w,length,m){
   loft(m,[[z-length/2,(top+bottom)/2,w,(top-bottom)/2],[z+length/2,(top+bottom)/2,w,(top-bottom)/2]])
 }
 function guard(z,r,y){
   path(brass,[[0,y,z-r],[0,y-.018,z-r*.85],[0,y-.026,z-.002],[0,y-.021,z+r*.7],[0,y,z+r]],.004,6);
   path(shade,[[0,y+.006,z+.004],[0,y-.006,z-.004],[0,y-.016,z+.004]],.0037,5)
 }
 // A flexing limb keeps its metal caps, string seats and laminations together.
 // Bake the motion once. At runtime only the changing vertices are uploaded.
 function flex(group,axis,start,end,pull,shorten){
   const pieces=group.children.map(o=>{
     const a=o.geometry.attributes.position,n=o.geometry.attributes.normal;
     const rest=a.array.slice(),delta=new Float32Array(rest.length),slope=new Float32Array(a.count);
     const normals=n.array.slice();
     for(let i=axis;i<rest.length;i+=3){
       const u=max(0,min(1,(abs(rest[i])-start)/(end-start))),k=u*u;
       delta[i]=-Math.sign(rest[i])*shorten*k;delta[i+2-axis]=-pull*k;
       slope[(i-axis)/3]=abs(rest[i])<end?Math.sign(rest[i])*2*u/(end-start):0
     }
     a.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;
     return {a,n,rest,normals,delta,slope}
   });
   return f=>{
     for(const {a,n,rest,normals,delta,slope} of pieces){
       // Inverse transpose of the bend. Preserve the cut bevels and their
       // highlights rather than leaving the reflections on the resting bow.
       for(let i=axis,k=0;i<rest.length;i+=3,k++){
         const z=i+2-axis,bend=slope[k]*f;
         a.array[i]=rest[i]+delta[i]*f;a.array[z]=rest[z]+delta[z]*f;
         n.array[i]=(normals[i]+pull*bend*normals[z])/(1-shorten*abs(bend))
       }
       a.needsUpdate=n.needsUpdate=true
     }
   }
 }
 function string(){
   const g=new T.BufferGeometry(),a=new T.Float32BufferAttribute(new Float32Array(9),3);
   g.setAttribute('position',a);
   const line=new T.Line(g,new T.LineBasicMaterial({color:0xffebbc}));
   line.userData.dynamic=true;line.frustumCulled=false;line.name='Waxed bowstring';root.add(line);
   return (x,y,z,middle,center=0,nockX=0,nockY=center)=>{
     a.setXYZ(0,x,center+y,z);a.setXYZ(1,nockX,nockY,middle);a.setXYZ(2,-x,center-y,z);a.needsUpdate=true
   }
 }
 function missile(length,bolt){
   return assembly(bolt?'Quarrel':'Fletched arrow',()=>{
     const r=bolt?.008:.0055;
     cyl(bolt?grain:wood,r,r,length-.042,[0,0,(length-.042)/2],Z,8);
     for(const z of [.009,.113,length-.061])cyl(brass,r+.0015,r+.0015,.011,[0,0,z],Z,8);
     cyl(shade,.013,r+.002,.03,[0,0,length-.046],Z,8);
     // A chisel-edged broadhead and swept, two-tone flight feathers.
     loft(edge,[[length-.062,0,.019,.003],[length-.034,0,.016,.007],[length,0,.001,.001]]);
     loft(blue,[[length-.062,0,.008,.006],[length-.035,0,.008,.009],[length-.004,0,.001,.002]]);
     for(let i=0;i<3;i++){
       const fin=plate(i===2?red:bone,[[.021,r*.77],[.018,.02],[.051,.02],[.109,r*.77]],.0016,0);
       fin.rotation.order='ZYX';fin.rotation.y=-half;fin.rotation.z=i*2*PI/3
     }
   })
 }
 function bow(long){
   const L=d.L|| (long?.72:.42),tip=long?-.147:-.123,back=long?.132:.107,curl=long?.063:.067;
   const trim=long?gold:brass,core=long?wood:grain;
   const woodRows=long?[
     [.084,0,.019,.018],[.151,.017,.026,.024],[.216,.026,.028,.017],
     [.31,.012,.027,.013],[.415,-.025,.023,.011],[.525,-.083,.019,.01],
     [.618,-.151,.013,.009],[.661,-.166,.011,.008],[.7,-.16,.009,.007],[L,tip,.008,.007]
   ]:[
     [.084,0,.019,.019],[.139,.019,.029,.021],[.19,.007,.026,.014],
     [.238,-.024,.024,.012],[.299,-.098,.021,.012],[.353,-.148,.016,.01],
     [.385,-.147,.012,.01],[L,tip,.009,.007]
   ];
   grip(-.085,.051,.018,leather,long?wrap:cord);
   for(const y of [-.092,.055])cyl(trim,.024,.024,.014,[0,y,.003]);
   cyl(core,.02,.016,.065,[0,.084,.002]);
   box(brass,[.032,.01,.023],[.023,.048,0]);
   const limbs=assembly(long?'Gilt yew limbs':'Horn-backed limbs',()=>{
     for(const s of sides){
       loft(core,woodRows,'bow',s);
       loft(long?bone:blue,woodRows.map(([y,z,w,h])=>[y,z+h*.93,w*.77,.0023]),'bow',s);
       loft(black,woodRows.map(([y,z,w,h])=>[y,z-h*.97,w*.58,.0018]),'bow',s);
       // Recurved horn tips just past the string groove.
       loft(long?blue:bone,[[L-.022,tip-.016,.012,.009],[L,tip,.012,.01],[L+.009,tip+.017,.009,.007],[L+.012,tip+.034,.002,.001]],'bow',s);
       cyl(trim,.012,.012,.031,[0,s*L,tip],X,8);
       for(const [i,span] of [[1,.009],[2,.004],[woodRows.length-3,.005]]){
         const [y,z,w,h]=woodRows[i],a=woodRows[i-1],b=woodRows[i+1],slope=(b[1]-a[1])/(b[0]-a[0]);
         loft(trim,sides.map(k=>[y+k*span,z+k*span*slope,w+.003,h+.004]),'bow',s)
       }
       // The two bows share a maker's eye, with different coloured settings.
       const y=long?.153:.138;
       for(const k of sides){
         gem(brass,[.008,.039,.022],[k*.026,s*y,.016]);
         gem(long?teal:red,[.006,.018,.012],[k*.032,s*y,.016]);
         path(trim,woodRows.slice(2,6).map(([t,z,w])=>[k*w,s*t,z]),.002,5)
       }
       if(long){
         path(gold,[[0,s*.119,.02],[0,s*.155,.065],[0,s*.203,.067],[0,s*.251,.033]],.005);
         gem(teal,[.01,.018,.011],[0,s*.18,.066])
       }
     }
   });
   const bend=flex(limbs,1,.109,L,back,curl),cordLine=string(),arrow=missile(.7,false);
   let current=-1;
   root.userData.setDraw=amount=>{
     const f=min(1,max(0,amount||0));if(current===f)return;current=f;
     const z=tip-.5*f;
     // Seat the arrow above the index finger and along the brass rest. A
     // constant shaft axis keeps partial draws parallel to the real shot.
     const nock=min(1,f/.02);
     bend(f);cordLine(0,L-curl*f,tip-back*f,z,0,.028*nock,.058*nock);
     arrow.visible=f>.02;
     arrow.position.set(.028,.058,z)
   };
   root.userData.setDraw(0)
 }
 function crossbow(heavy){
   const s=heavy?1.25:1,rail=.071*s,nose=.42*s;
   const scale=rows=>rows.map(row=>row.map(x=>x*s));
   loft(wood,scale([[-.327,-.006,.029,.056],[-.291,-.003,.032,.057],[-.224,.009,.031,.044],
     [-.118,.023,.022,.027],[-.039,.018,.023,.032],[.11,.018,.032,.039],
     [.29,.024,.027,.03],[.389,.027,.025,.027],[.446,.015,.033,.036]]));
   stockBands(-.329*s,.054*s,-.066*s,.032*s,.018*s,shade);
   stockBands(-.314*s,.056*s,-.065*s,.033*s,.008*s,brass);
   cheek(brass,scale([[-.31,.022],[-.217,.027],[-.184,.018],[-.254,.014],[-.299,-.022]]),.03*s);
   pin(-.277*s,.003*s,.032*s,.007,black);
   const h=cyl(leather,.021,.024,.122,[0,-.05,-.022]);h.rotation.x=.26;
   for(let j=0;j<6;j++)cyl(j===5?brass:wrap,.024,.024,.007,[0,-.019-.017*j,-.014-.0045*j],[.26,0,0]);
   guard(.039,.043,-.016);
   // Twin rails frame an open groove, leaving the bolt and string visible.
   box(black,[.04*s,.008*s,.506*s],[0,.056*s,.158*s]);
   for(const k of sides){
     box(heavy?edge:brass,[.009*s,.008*s,.513*s],[k*.015*s,.06*s,.16*s]);
     path(brass,[[k*.031*s,.03*s,.006],[k*.032*s,.035*s,.098*s],[k*.025*s,.036*s,.36*s]],.0026);
     box(shade,[.009,.023,.035],[k*.02,.062*s,.096*s]);
   }
   for(const z of [-.023,.103,.28])pin(z*s,.022*s,.031*s,.0048);
   for(const z of [.196,.303,.391])stockBands(z*s,.055*s,-.009*s,.032*s,.015*s,brass);
   stockBands(nose,.059*s,-.024*s,.054*s,.063*s,blue);
   path(shade,[[-.032*s,.012,nose],[-.048*s,.012,.497*s],[-.032*s,.012,.521*s],
     [.032*s,.012,.521*s],[.048*s,.012,.497*s],[.032*s,.012,nose]],.007*s);
   // The heavy model has a second leaf spring and external winding wheels.
   for(const k of sides){
     if(heavy){
       const y=.019,z=.085;
       cyl(shade,.039,.039,.015,[k*.046,y,z],X,12);
       for(let j=0;j<12;j++){
         const a=PI*j/6;
         box(brass,[.012,.012,.011],[k*.046,y+.039*cos(a),z+.039*sin(a)],[a,0,0])
       }
       cyl(gold,.028,.028,.006,[k*.055,y,z],X,12);
       cyl(blue,.018,.018,.008,[k*.059,y,z],X,8);
       gem(teal,[.008,.011,.011],[k*.064,y,z])
     }else gem(blue,[.007,.015,.03],[k*.031,.02,.08])
   }
   const limbs=assembly('Prod',()=>{
     const rows=scale([[.018,.42,.02,.02],[.072,.43,.019,.024],[.141,.439,.016,.02],[.233,.421,.014,.014],[.306,.369,.012,.012],[.34,.36,.011,.009]]);
     for(const k of sides){
       loft(heavy?blue:grain,rows,'cross',k,.041*s);
       loft(heavy?edge:brass,rows.map(([u,v,w,h])=>[u,v+h,w*.79,.0025]),'cross',k,.041*s);
       if(heavy)loft(shade,rows.slice(0,-1).map(([u,v,w,h])=>[u,v-.028,w*.58,h*.6]),'cross',k,.041*s);
       for(const i of [1,3,5]){
         const [u,v,w,h]=rows[i];
         loft(i===5?shade:brass,[[u-.009,v,w+.005,h+.006],[u+.009,v,w+.005,h+.006]],'cross',k,.041*s)
       }
       cyl(gold,.01*s,.013*s,.038*s,[k*.34*s,.061*s,.36*s],undefined,8)
     }
   });
   const bend=flex(limbs,0,.045*s,.34*s,.049*s,.022*s),cordLine=string(),bolt=missile(.44*s,true);
   bolt.position.set(0,rail,.12*s);
   let current;
   root.userData.setLoaded=loaded=>{
     const on=!!loaded;if(current===on)return;current=on;
     bend(+on);cordLine((on?.318:.34)*s,0,(on?.311:.36)*s,(on?.12:.42)*s,rail);
     bolt.visible=on
   };
   root.userData.setLoaded(true)
 }
 function flintlock(long){
   const muzzle=long?.92:.35,y=.043;
   // Carved stock with a swept wrist and a flared, capped heel.
   if(long){
     loft(wood,[[-.43,-.074,.028,.073],[-.39,-.066,.032,.077],[-.296,-.043,.031,.067],
       [-.19,-.008,.028,.043],[-.106,.001,.021,.03],[-.039,.006,.022,.029],
       [.023,.011,.024,.032],[.136,.01,.025,.03],[.341,.009,.024,.028],[.622,.012,.02,.024]]);
     stockBands(-.436,.003,-.149,.032,.016,brass);
     stockBands(-.419,.004,-.148,.031,.009,shade);
     cheek(grain,[[-.396,-.007],[-.315,.008],[-.223,.01],[-.248,-.026],[-.379,-.078]],.03);
     cheek(brass,[[-.425,-.097],[-.321,-.07],[-.266,-.028],[-.346,-.047],[-.405,-.032]],.032);
     pin(-.363,-.058,.035,.009,blue);
     cheek(gold,[[-.38,-.018],[-.343,-.003],[-.294,-.007],[-.332,-.015]],.033);
     for(const z of [.23,.41,.574])stockBands(z,.04,-.02,.026,.017,brass)
   }else{
     loft(wood,[[-.054,.011,.021,.022],[.022,.012,.025,.023],[.136,.014,.022,.023],[.214,.015,.018,.017]]);
     const outline=[[-.061,.018],[-.021,.015],[.007,-.007],[-.018,-.052],
       [-.035,-.082],[-.034,-.104],[-.071,-.109],[-.076,-.074],[-.049,-.026]];
     plate(grain,outline.map(([z,v])=>[-z,v]),.039,0,.004).rotation.y=half;
     cheek(brass,[[-.038,-.005],[-.013,-.019],[-.044,-.06],[-.053,-.092],[-.064,-.078]],.024);
     pin(-.053,-.066,.026,.006,blue);
     gem(brass,[.033,.022,.035],[0,-.103,-.055]);
     stockBands(.171,.039,-.01,.024,.015,brass)
   }
   cyl(long?leather:wood,.021,.023,.116,[0,-.047,long?-.008:-.028],[long?.24:.42,0,0]);
   for(let i=0;i<5;i++)cyl(i===4?brass:wrap,.024,.024,.004,[0,-.026-i*.016,(long?-.003:-.018)-i*(long?.004:.007)],[long?.24:.42,0,0]);
   guard(.044,.041,-.013);
   const tail=long?-.088:-.038;
   cyl(blue,.016,.023,muzzle-tail,[0,y,(muzzle+tail)/2],Z,12);
   cyl(shade,.024,.025,.147,[0,y,tail+.071],Z,8);
   for(const z of [tail+.012,tail+.13,muzzle-.057,muzzle-.016]){
     const r=z<.14?.025:.021;
     cyl(brass,r,r,.012,[0,y,z],Z);
     cyl(gold,r+.001,r+.001,.002,[0,y,z+.004],Z)
   }
   cyl(edge,.021,.02,.009,[0,y,muzzle-.004],Z,12);
   cyl(black,.013,.013,.003,[0,y,muzzle+.001],Z,12);
   box(brass,[.008,.017,.016],[0,y+.02,muzzle-.056]);
   path(brass,[[0,y+.021,tail+.005],[0,y+.019,.129],[0,y+.016,muzzle-.061]],.0023);
   const a=long?.158:.085,b=muzzle-.073;
   cyl(grain,.005,.005,b-a,[0,-.018,(a+b)/2],Z,8);
   for(const z of [a+.04,long?.567:.181,b])cyl(brass,.008,.008,.024,[0,-.018,z],Z,8);
   cheek(brass,[[-.061,.023],[-.026,.039],[.055,.033],[.1,.019],[.077,.005],[-.036,.002]],.025);
   for(const z of [-.034,.068])pin(z,.017,.027,.0048,shade);
   box(gold,[.024,.012,.026],[.031,.044,.056]);
   box(shade,[.013,.038,.011],[.032,.061,.068],[.47,0,0]);
   const cock=assembly('Lock',()=>{
     path(shade,[[0,0,0],[0,.021,-.013],[0,.046,-.009],[0,.055,.012]],.008);
     box(brass,[.015,.012,.032],[0,.056,.016],[.22,0,0]);
     gem(mat.stone,[.009,.011,.015],[0,.05,.033])
   });
   cock.position.set(.031,.022,.009);
   cyl(gold,.012,.012,.017,[.034,.023,.009],X,10);
   root.userData.setLoaded=on=>{cock.rotation.x=on?-.36:.47};
   root.userData.setLoaded(true)
 }
 if(base==='longbow'||base==='shortbow')bow(base==='longbow');
 else if(base==='arbalest'||base==='crossbow')crossbow(base==='arbalest');
 else flintlock(base==='flintlock_rifle')
};
