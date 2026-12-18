// Ranges along the spine, from the tailbone to the breast. Additional guard
// hairs, scutes and whiskers occupy the last index range of each geometry.
const WildProwl=(()=>{
 const T=THREE,V=T.Vector3,E=T.Euler,Q=T.Quaternion;
 const {sin,cos,pow,PI,max,min,abs,exp}=Math,tau=2*PI;
 const Z=new V(0,0,1),clamp=x=>max(0,min(1,x));
 const color=c=>c?.isColor?c:new T.Color(c);
 const mix=(a,b,t)=>color(a).clone().lerp(color(b),clamp(t));
 const shade=(a,v)=>color(a).clone().multiplyScalar(v);
 function batch(){
   const pos=[],rgb=[],indices=[],fine=[];
   let faces=indices;
   function vert(x,y,z,c){
     const k=pos.length/3;pos.push(x,y,z);const C=color(c);rgb.push(C.r,C.g,C.b);return k
   }
   function skin(n,m,get){
     const start=pos.length/3;
     for(let j=0;j<=m;j++)for(let i=0;i<n;i++)get(j/m,i*tau/n);
     for(let j=0;j<m;j++)for(let i=0;i<n;i++){
       const a=start+j*n+i,b=start+j*n+(i+1)%n;
       faces.push(a,b,a+n,b,b+n,a+n);
     }
   }
   function blob(c,x,y,z,rx,ry,rz,ax=0,ay=0,az=0,n=9,m=6){
     const q=new Q().setFromEuler(new E(ax,ay,az)),v=new V(),base=color(c);
     skin(n,m,(t,a)=>{
       const d=sin(t*PI)*.999+.001;
       v.set(rx*cos(a)*d,ry*sin(a)*d,-cos(t*PI)*rz).applyQuaternion(q);
       vert(v.x+x,v.y+y,v.z+z,shade(base,.91+.125*v.y/max(ry,rx,.001)))
     })
   }
   function taper(a,b,r,h,c,d=c,n=6){
     const v=new V(),q=new Q().setFromUnitVectors(Z,new V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize());
     skin(n,1,(t,u)=>{
       const pt=t?b:a,l=t?h:r;
       v.set(l*cos(u),l*sin(u),0).applyQuaternion(q);
       vert(pt[0]+v.x,pt[1]+v.y,pt[2]+v.z,t?d:c)
     })
   }
   function strip(a,b,c,d,hue,level){
     const i=vert(...a,shade(hue,.7));vert(...b,shade(hue,.86));vert(...c,shade(hue,1.1));vert(...d,shade(hue,level));
     faces.push(i,i+1,i+2,i+1,i+3,i+2)
   }
   function loft(P,n,tone,x=0,z=0){
     skin(n,P.length-1,(t,a)=>{
       const [u,h,w,d]=P[Math.round(t*(P.length-1))];
       vert(x+cos(a)*w,h+d*sin(a),z+u,tone(sin(a),cos(a),u,t))
     })
   }
   function mesh(name,bones){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
     g.setIndex(indices.concat(fine));g.computeVertexNormals();g.computeBoundingSphere();
     const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91,skinning:!!bones});
     m.userData.grain=2.45;
     let o;
     if(bones){
       const [z0,z1,N]=bones,I=[],W=[],stride=(z1-z0)/(N-1);
       for(let i=2;i<pos.length;i+=3){
         const j=clamp((pos[i]-z0)/(z1-z0))*(N-1),k=min(N-2,Math.floor(j)),w=j-k;
         I.push(k,k+1,0,0);W.push(1-w,w,0,0)
       }
       g.setAttribute('skinIndex',new T.Uint16BufferAttribute(I,4));
       g.setAttribute('skinWeight',new T.Float32BufferAttribute(W,4));
       o=new T.SkinnedMesh(g,m);
       const list=[];
       for(let j=0;j<N;j++){
         const bone=new T.Bone();bone.position.z=j?stride:z0;
         (list[j-1]||o).add(bone);list.push(bone)
       }
       o.bind(new T.Skeleton(list));
     }else o=new T.Mesh(g,m);
     o.name=name;o.castShadow=o.receiveShadow=true;
     o.userData.coarse=indices.length;
     return o
   }
   return {blob,taper,loft,strip,mesh,detail(){faces=fine}}
 }
 function make(b){
   const {D,sp}=b,bear=sp==='bear',cat=sp==='lion',bog=sp==='lurker';
   const R=GX.rng((b.seed|0)^778345),root=new T.Group(),L=D.len,H=D.bh,W=D.bw,head=D.headR;
   const coat=D.cols[b.seed%D.cols.length],belly=bog?0xc4b880:bear?0x543a29:0xf0d7ae;
   const gold=bear?0xbe9066:cat?0xdba867:0xb4ba60,guard=mix(coat,gold,.37),dark=shade(coat,.43);
   const black=0x211811,cream=0xffe5b7,skin=0x351d22;
   root.name='Wilderness '+sp;
   const bind=(o,parent=root)=>{parent.add(o);return o};
   const B=batch(),shape=bear?
    [[-.51,-.05,.04,.04],[-.48,-.02,.5,.51],[-.42,.02,.81,.77],[-.34,.04,.98,.93],[-.23,.03,1,.92],[-.1,-.08,1.02,.98],[.04,-.07,1.03,1.03],[.14,.01,1.07,1.14],[.245,.09,1.03,1.3],[.315,.085,1,1.27],[.388,-.02,.91,1.12],[.46,.015,.71,.86],[.51,.04,.48,.56],[.56,.17,.06,.08]]:
    cat?[[-.51,.03,.04,.08],[-.475,.03,.49,.53],[-.41,.04,.93,.82],[-.34,.1,.98,.94],[-.24,.115,.86,.86],[-.12,.15,.76,.75],[.005,.065,.82,.86],[.16,-.05,.96,1.03],[.26,-.04,1.02,1.09],[.34,.02,.93,1.1],[.41,.05,.81,.96],[.49,.06,.62,.75],[.535,.11,.1,.2]]:
    [[-.52,0,.57,.67],[-.46,.04,.69,.83],[-.31,.02,.82,.99],[-.18,.02,.93,1.06],[0,.015,1.04,1.13],[.18,.035,1.03,1.11],[.31,.07,.925,1.05],[.42,.08,.71,.94],[.505,.08,.64,.91],[.56,.08,.11,.37]];
   const rows=shape.map(([z,h,u,d])=>[z*L,h*H,u*W,d*H]);
   function pelt(y,x,z,t){
     let base=mix(coat,belly,clamp((-y-.38)*2.17)*.94);
     if(bog)return mix(base,dark,.18+.35*R());
     base=mix(base,guard,bear?.36*clamp((t-.4)*2)*max(y+.18,0):.08);
     return shade(base,(.95+.115*R())*(1-.18*clamp((y-.72)*3)))
   }
   B.loft(rows,20,pelt);
   // Distinct shoulder blades and haunches sit over the animated limbs.
   for(const s of [-1,1]){
     B.blob(coat,s*W*.63,-H*.12,.305*L,W*.48,H*(bog?.7:1.01),L*.133,-.12,-s*.06,s*.14,11,8);
     B.blob(coat,s*W*.655,-H*.22,-.32*L,W*.46,H*.89,L*.147,.23,0,s*.12,11,7)
   }
   function at(t,a,out=0){
     const q=clamp(t)*(rows.length-1),i=min(rows.length-2,Math.floor(q)),w=q-i,u=rows[i],v=rows[i+1];
     const t0=k=>u[k]+(v[k]-u[k])*w;
     return [cos(a)*(t0(2)+out),t0(1)+sin(a)*(t0(3)+out),t0(0)]
   }
   function scute(M,x,y,z,w,h,l,c){
     M.strip([x-w,y,z-l],[x+w,y,z-l],[x-w*.68,y,z+l],[x+w*.68,y,z+l],c,1.18);
     const back=[x,y+h,z-l*.8],top=[x,y+h*.59,z+l*.75];
     M.strip([x-w,y,z-l],back,[x-w*.68,y,z+l],top,c,1.55);
     M.strip(back,[x+w,y,z-l],top,[x+w*.68,y,z+l],c,1.12)
   }
   if(bog)for(let k=0;k<14;k++)for(let j=-2;j<=2;j++){
     const [x,y,z]=at(.06+k*.065,PI*.5+j*.33);
     scute(B,x,y-.009,z,.046,.052*(1-.18*abs(j)),.049,mix(dark,guard,.24+R()*.55))
   }
   if(bear)B.blob(coat,0,.017,-L*.495,.079,.081,.071,.3);
   B.detail();
   if(bog){
     for(let j=0;j<21;j++)for(const s of [-1,1])for(let k=0;k<4;k++){
       const a=.21*k-.26,[x,y,z]=at(.08+.04*j+(k%2)*.019,a);
       B.blob(mix(dark,guard,(k===0?.46:.09)+R()*.35),s*x,y,z,.008,.018,.033,0,0,s*a,6,3)
     }
   }else for(let j=0;j<(bear?1810:700);j++){
     const t=.065+.85*R(),a=tau*R(),w=(.015+.032*R())*(bear?1:.65);
     const r=(bear?.075:.029)*(.31+.92*R()),v=sin(a),l=.56*R()+.42;
     const A=at(t,a-w,-.003),C=at(t,a+w,-.003),M=at(t,a+w*.58,r*.21),P=at(t,a+w*(R()-.5),r*.32);
     const down=r*(.93-abs(v)*.69);
     P[1]-=down;P[2]-=r*l;M[1]-=down*.43;M[2]-=.43*r*l;
     let hue=pelt(v,cos(a),t*L,t);
     if(cat&&b.ag<.75&&sin(a*9+t*17)*cos(t*38)>.47)hue=dark;
     B.strip(C,A,M,P,shade(hue,.89+.22*R()),.94+.17*R())
   }
   const body=bind(B.mesh('Scapula and flanks',[-L*.32,L*.32,5]));
   const N=batch(),neckWidth=(bog?1.25:bear?1.43:1.23)*D.neckR;
   N.loft([[-.18,0,.65,.7],[.03,0,1,1.02],[.35,0,.95,1],[.7,0,.87,.84],[1.09,0,.71,.78]].map(([z,y,w,h])=>[z,y,w*neckWidth,h*neckWidth]),16,pelt);
   N.detail();
   if(!bog)for(let k=0;k<(bear?225:110);k++){
     const a=R()*tau,z=R()*.9,x=cos(a),y=sin(a),h=neckWidth*(.964-.21*z),q=.12+R()*.21;
     N.strip([x*h-y*.014,y*h+x*.014,z],[x*h+y*.014,y*h-x*.014,z],[x*h*1.09,y*h*1.09,z-q*.49],[x*h*1.16,y*h*1.16-.026,z-q],pelt(y,x,z,z),1.32)
   }
   const neck=bind(N.mesh('Throat'));

   const face=new T.Group();bind(face);face.scale.setScalar(head);
   if(!bog)face.scale.multiply(new V(cat?1.16:1.08,cat?1.09:1.07,cat?.86:1));
   const F=batch(),jaw=batch(),len=D.headL/head;
   const sockets=[],ears=[];
   const tawny=cat?0xf4d8b0:bear?0xc49a71:0xc8be7d;
   const muzzle=cat?mix(tawny,cream,.4):bear?mix(tawny,coat,.54):mix(coat,belly,.45);
   const muzzleY=cat?-.057:bear?-.041:.042;
   const skull=bog?[[-.63,.02,.11,.13],[-.41,.04,.87,.57],[.03,.09,1.16,.69],[.65,.075,1.14,.72],[1.34,.053,.94,.55],[len*.45,.037,.81,.4],[len*.7,.005,.65,.29],[len*.86,.014,.7,.32],[len*.97,.032,.62,.31],[len*1.032,.028,.39,.24],[len*1.055,.024,.03,.12]]:
   [[-.88,.04,.045,.068],[-.743,.065,.63,.61],[-.43,.071,.94,.878],[-.026,.073,1.02,.956],[.38,.043,1.048,.929],[.70,.022,.977,.839],[.917,-.017,.747,.68],[1.14,-.08,.583,.523],[1.38,-.121,.366,.35],[1.47,-.135,.017,.18]];
   F.loft(skull,20,(y,x,z,t)=>mix( pelt(y,x,z,t),muzzle,clamp((-.32-y)*2)*.78));
   const mouthLen=len*.974;
   if(bog){
     for(let k=0;k<7;k++)for(const i of [-1,0,1]){
       const x=.26*i,z=k*.288+.12,h=.772-k*.052-.095*i*i;
       scute(F,x,h-.03,z,.134,.12,.18,mix(coat,guard,.1+.43*R()))
     }
     F.blob(skin,0,-.285,len*.49,.808,.075,len*.515,0,0,0,13,5);
     for(const side of [-1,1]){
       F.blob(guard,side*.323,.279,len*.966,.19,.145,.222,0,.18*side);
       F.blob(black,side*.326,.355,len*.991,.098,.083,.153,0,.22*side);
       F.blob(dark,side*.548,.594,.73,.36,.411,.47,-.21,-.05*side);
       for(let j=0;j<13;j++){
         const t=j/12,x=(.92-.71*t+.31*t*t+.043*cos(j*.95))*side,z=.8+t*(len-.88);
         const y=-.26-.057*cos(t*PI);
         const q=j===1||j===8?.292:.147+R()*.073;
         F.taper([x,y+.108,z],[x+side*.045,y-q,z-.013],.071,.007,0xcab284,cream,5);
         jaw.taper([x,-.007,z],[x+side*.039,.132+(j===6||j===10?.205:R()*.085),z+.045],.067,.005,0xd9c699,cream,5)
       }
     }
     jaw.loft([[-.38,-.05,.346,.15],[.16,-.033,1.055,.33],[.8,-.05,1.1,.31],[1.41,-.092,.921,.24],[len*.56,-.099,.7,.175],[len*.82,-.06,.692,.174],[len*.963,-.044,.595,.164],[len*1.052,-.029,.231,.064]],16,(y,x,z,t)=>mix(muzzle,0x7a3f35,max(y,0)));
     jaw.blob(0x9d5248,0,.05,len*.44,.66,.161,len*.5);
   }else{
     F.loft([[.59,.162,.59,.542],[1,.13,.55,.458],[len*.78,.013,.481,.379],[len*.929,-.02,.46,.302],[len*.995,-.021,.36,.274],[len*1.029,.034,.081,.077]],16,(y,x,z,t)=>mix(muzzle,guard,max(0,y)*.67));
     F.blob(skin,0,-.385,len*.63,.515,.13,len*.355);
     for(const s of [-1,1]){
       // Cheek bones, pale jowls, black lip margin and vibrissa roots.
       F.blob(mix(muzzle,coat,.94),.632*s,-.148,.615,.359,.411,.396,-.12,.13*s,-.28*s);
       F.blob(black,s*.258,-.319,len*.765,.34,.159,len*.248,.067,-.18*s);
       F.blob(muzzle,s*.253,-.16,len*.784,.327,.244,len*.233,.07,-.17*s);
       F.blob(black,s*.077,-.217,len*.977,.075,.185,.049,.07,-s*.51,-s*.32);
       F.taper([s*.372,-.321,len*.851],[s*.349,-.625,len*.817],.084,.015,0xd7ba79,cream,7);
       jaw.taper([s*.32,.006,len*.811],[s*.35,.247,len*.819],.077,.009,0xd7ba79,cream,7);
       const e=batch(),ear=new T.Group();
       ear.position.set(s*.71,.694,-.17);face.add(ear);ears.push(ear);
       if(cat)ear.scale.set(.88,.91,1);
       e.blob(cat?0x4e3123:shade(coat,.67),0,.23,.005,.32,.415,.161,.05,0,-s*.21,12,8);
       e.blob(cat?0xf0c590:guard,0,.23,.061,.29,.367,.15,.052,0,-s*.21);
       e.blob(cat?0x67402e:0x40271e,0,.211,.126,.232,.304,.108,.013,0,-s*.21);
       if(cat)e.blob(cream,0,.28,-.151,.122,.206,.032,0,0,-s*.21);
       e.detail();
       for(let k=0;k<15;k++){
         const a=(R()-.5)*PI,x=s*(.226*cos(a)+.028),y=.215+.29*sin(a);
         e.taper([x,y,.174],[x*.53,y+.05,.261],.028,.002,tawny,guard,4)
       }
       bind(e.mesh('Mobile ear'),ear)
     }
     jaw.blob(tawny,0,-.153,len*.583,.51,.224,len*.42,.077,0,0,14,8);
     jaw.blob(skin,0,-.023,len*.585,.49,.131,len*.414,.077,0,0,12,6);
     jaw.blob(0xad5e64,0,.033,len*.67,.309,.075,len*.295,.059,0,0,10,6);
     for(let i=-2;i<=2;i++){
       jaw.taper([i*.076,-.037,len*.963],[i*.078,.09,len*.967],.052,.035,cream,cream,5);
       F.taper([i*.071,-.347,len*.934],[i*.069,-.539,len*.911],.051,.026,cream,cream,5)
     }
     F.blob(black,0,muzzleY+.073,len*.994,cat?.291:.337,.194,.155,.18,0,0,13,7);
     if(cat)F.blob(0xa86155,0,.047,len*1.044,.193,.125,.077);
     for(const side of [-1,1])F.blob(0x120e0c,side*.174,.06,len*1.051,.084,.068,.055,0,side*.49,side*.2,8,4);
     F.detail();
     for(const s of [-1,1])for(let j=0;j<11;j++){
       const t=j/10,r=.483+R()*.1,z=len*(.68+t*.21);
       const y=-.123-(j%3)*.076;
       F.blob(dark,s*r,y,z,.03,.026,.029,0,0,0,5,3);
       if(cat){
         const m=[s*(r+.354),y+R()*.1,z+.135];
         F.taper([s*r,y,z],m,.012,.006,cream,0xe0c897,3);
         F.taper(m,[s*(r+.605+R()*.37),y-R()*.218,z+.16],.006,.001,0xe0c897,0xffedd3,3)
       }
     }
   }
   // The orbit stays put when the eyelid closes. A high-contrast rim,
   // iris, pupil and pin light are collected on a separate squashing pivot.
   for(const side of [-1,1]){
     const x=(bog?.719:cat?.561:.591)*side,y=bog?.683:.341,z=bog?.859:.848;
     const yaw=side*(bog?.831:.5),r=bog?.176:cat?.16:.124;
     const ob=new T.Group();ob.position.set(x,y,z);ob.rotation.y=yaw;face.add(ob);
     const o=batch();
     o.blob(cat?0xffe2b2:guard,0,-.03,-.014,r*1.69,r*1.34,r*.58,0,0,.21*side);
     o.blob(mix(coat,guard,.31),0,r*.95,-.065,r*2.07,r*.72,r*1.14,.09,0,.3*side);
     if(cat)o.blob(black,-side*r,-r*.59,.054,r*.19,r*.76,r*.212,0,0,-side*.56);
     bind(o.mesh('Orbit'),ob);
     const e=batch();
     e.blob(0x201812,0,0,.01,r*1.48,r*1.03,r*.76,0,0,.21*side);
     e.blob(bog?0xf5bd32:cat?0xc3aa66:0x9b5e2f,0,0,r*.626,r*.829,r*.842,r*.453,0,0,0,11,7);
     e.blob(0x120d0e,0,.018*r,r*.963,(bog?.147:.467)*r,.66*r,.193*r,0,0,0,8,6);
     e.blob(0xfff8e6,r*.299,r*.339,r*1.119,.179*r,.178*r,.074*r,0,0,0,6,4);
     sockets.push(bind(e.mesh('Blink'),ob))
   }
   bind(F.mesh('Skull and muzzle'),face);
   const chin=bind(jaw.mesh('Hinged mandible'),face);
   const tailLength=D.tailL;
   let tail,tailTurn=0,tailPhase=0,tailT=null;
   if(!bear){
     const M=batch(),rows=[];
     for(let k=0;k<=16;k++){
       const t=k/16,w=cat?.039+.029*t**3+.013*exp(-((t-.09)**2)*375):.18*t**1.32+.009;
       rows.push([tailLength*(t-1),0,w*(k?1:.08),w*(bog?1.065:1)*(k?1:.08)])
     }
     M.loft(rows,10,(y,x,z,t)=>cat?mix(0x4b3025,coat,clamp((t-.1)*45)):mix(dark,belly,max(0,-y)*.78));
     if(bog)for(let j=0;j<13;j++){
       const t=(j+1)/14,w=.18*(1-t)**1.32+.008;
       for(const s of [-1,1])scute(M,s*w*.45,.82*w,-t*tailLength,w*.43,w*.54,.061,guard)
     }
     tail=bind(M.mesh('Articulated tail',[0,-tailLength,8]))
   }
   const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o)});
   const fore=new V(),point=new V(),axis=new V(),m=new T.Matrix4(),a=new V(),up=new V(0,1,0);
   const seed=b.seed*.04813,baseH=seed%tau;
   let far=null;
   function aim(o,p1,p2){
     fore.subVectors(p2,p1);
     axis.crossVectors(up,fore).normalize();
     if(axis.lengthSq()<.01)axis.set(1,0,0);
     a.crossVectors(fore,axis).normalize();
     o.position.copy(p1);
     o.quaternion.setFromRotationMatrix(m.makeBasis(axis,a,fore.normalize()))
   }
   function update(f,dt){
     const {time:t,phase,run,speed}=f;
     const alive=!b.fall&&!b.sleeping&&b.state!=='dead'?1:0;
     const beat=sin(phase),stride=min(1,speed/.94),attack=f.bite||0;
     if(far!==!f.near){
       far=!f.near;
       for(const o of meshes)o.geometry.setDrawRange(0,far?o.userData.coarse:o.geometry.index.count)
     }
     const breath=sin(t*(1.87+run)+baseH);
     body.position.copy(f.body);body.quaternion.copy(f.rotation);
     const bones=body.skeleton.bones;
     for(let i=0;i<5;i++){
       const spine=bones[i],rib=i===3;
       const twist=(bog?.117:cat?.061:.046)*stride*sin(phase-i*.91);
       const flex=run*beat*alive*(cat?.13:bear?.055:.04);
       spine.rotation.set((i===0?-1.06:i===2?1.73:i===4?-.67:0)*flex,twist*alive,0);
       if(rib)spine.scale.set(1+alive*breath*.029,1+alive*breath*.015,1)
     }
     // Neck and jaw motion share the same attachment points, even during
     // a quick strike. Look direction comes from the gameplay skeleton.
     point.copy(f.skull);
     if(!bog)point.y+=.016*alive*breath;
     aim(neck,f.neck,point);neck.scale.z=max(.01,point.distanceTo(f.neck));
     aim(face,point,f.nose);
     const opening=attack*(bog?.66:.58)+(cat&&run>.5?.077+.035*beat:0);
     chin.rotation.x=alive*opening+(bog?.01:-.027);
     chin.position.y=bog?-.36:-.269-.106*attack;
     const cycle=(t+baseH)%3.62;
     const eye=alive*max(.035,min(1,abs(cycle-.16)*13));
     for(const o of sockets)o.scale.y=eye;
     for(let i=0;i<ears.length;i++){
       const twitch=pow(max(0,sin(3.21*t+seed+i*3.3)),18)*alive;
       ears[i].rotation.set(-.12-attack*.46-run*.32-.15*twitch,
         (i?1:-1)*(.46+.29*twitch+.12*alive*sin(1.4*t+seed+i)),-(i?1:-1)*.19)
     }
     if(tail){
       const dtT=tailT==null?0:min(.1,max(0,t-tailT));tailT=t;
       tailPhase+=dtT*(1.95+stride*1.5);   // the sway's speed changes with the gait: add it up, never multiply the clock by it
       tailTurn+=(alive*(f.turn||0)*.25-tailTurn)*min(1,dtT*4);
       const turn=tailTurn;
       tail.position.set(0,bog?0:H*.31,-L*.424).applyQuaternion(f.rotation).add(f.body);
       tail.quaternion.copy(f.rotation);
       const chain=tail.skeleton.bones;
       for(let i=0;i<chain.length;i++){
         const v=i/(chain.length-1),fade=alive*(1-run*.26);
         const wave=sin(tailPhase+seed-v*3);
         const wag=(bog?.068+.161*stride:.115+.042*stride)*wave*fade-.21*turn*(1-v);
         const lift=bog?(i===0?-.165:.026):i===0?-.95+.48*run:i>3?.243+.102*wave*fade:-.088;
         chain[i].rotation.set(lift+alive*run*.071*sin(phase-v*2),wag,0)
       }
     }
   }
   function dispose(){
     for(const o of meshes){o.skeleton?.dispose?.();o.geometry.dispose();o.material.dispose()}
   }
   return {root,update,dispose,legColor:coat,sockColor:shade(coat,bog?.76:bear?.61:.87).getHex()}
 }
 return {make}
})();
