'use strict';
// The court of the Rat King. Coordinate system is +Z forward, in metres.
// All members share draw batches, but each has its own gait, breathing and tail.
window.makeRatSwarm=function(parent,count=12){
 const T=THREE,V=T.Vector3,C=T.Color,{sin,cos,abs,max,min,atan2,sqrt,PI,exp}=Math,tau=PI*2;
 const N=max(0,min(18,Math.round(count)));
 if(!N)return ()=>{};
 const pack=new T.Group();pack.name='The court';parent.add(pack);
 const mix=(a,b,u)=>a+(b-a)*u;
 const smooth=(a,b,u)=>{const f=max(0,min(1,(u-a)/(b-a)));return f*f*(3-2*f)};
 const v=(x=0,y=0,z=0)=>new V(x,y,z),cl=x=>new C(x);
 const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:0});
 const pearl=new T.MeshStandardMaterial({vertexColors:true,roughness:.25,metalness:.17});
 const changes=[];
 function instances(geo,n,title,mat=matte,shadows=true){
  const a=new T.InstancedMesh(geo,mat,n);
  a.name=title;a.castShadow=shadows;a.receiveShadow=shadows;a.frustumCulled=false;
  a.instanceMatrix.setUsage(T.DynamicDrawUsage);changes.push(a);pack.add(a);return a
 }
 function batch(){
  const P=[],I=[],K=[];
  const pt=(x,y,z,c)=>{P.push(x,y,z);K.push(c.r,c.g,c.b)};
  // Rows are perpendicular to +Z, angle 0 at the top of each section.
  function rings(n,h,sample,reverse=false){
   const start=P.length/3;
   for(let j=0;j<=h;j++)for(let i=0;i<n;i++){
    const a=start+j*n+i,b=start+j*n+(i+1)%n;
    pt(...sample(tau*i/n,j/h,j,i));
    if(j<h)reverse?I.push(a,b,a+n,b,b+n,a+n):I.push(a,a+n,b,b,a+n,b+n)
   }
  }
  function oval(c,center,size,n=8,h=5,tilt=[0,0,0]){
   const q=new T.Quaternion().setFromEuler(new T.Euler(...tilt));
   rings(n,h,(a,t)=>{
    const b=(t-.5)*(PI-.006),s=cos(b);
    const p=v(size[0]*s*sin(a),size[1]*s*cos(a),size[2]*sin(b)).applyQuaternion(q);
    return [center[0]+p.x,center[1]+p.y,center[2]+p.z,c]
   })
  }
  function coat(rows,n){
   const top=cl(0xfff9f5);
   rings(n,rows.length-1,(a,t,j,i)=>{
    const [z,y,w,h]=rows[j],s=sin(a),c=cos(a);
    const hair=cos(i*14.3+j*3.84)*.075;
    const col=top.clone().multiplyScalar(.96+hair-.33*max(0,c)+.4*max(0,-c));
    return [w*s*(1+.063*c),y+h*c,z,col]
   })
  }
  function whisker(side,b){
   // Three slim crossed sections along each gently bowed vibrissa.
   const sil=cl(0xe5cdb1);
   rings(3,4,(a,t)=>{
    const r=.00165*(1-.93*t),x=side*(.025+.122*t-.017*abs(b)*t);
    return [x,-.01+.004*b+t*(.031*b+.018)-t*t*.018+r*sin(a),.14+.052*t-.043*t*t-.023*b*t+r*cos(a),sil]
   },side<0)
  }
  function done(){
   const g=new T.BufferGeometry();g.setIndex(I);
   g.setAttribute('position',new T.Float32BufferAttribute(P,3));
   g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.computeVertexNormals();return g
  }
  return {rings,oval,coat,whisker,done}
 }
 const body=batch(),face=batch(),ears=batch(),eyes=batch(),leg=batch(),foot=batch();
 body.coat([
  [-.214,.09,.003,.003],[-.209,.097,.034,.039],[-.19,.11,.062,.067],[-.16,.118,.084,.085],[-.123,.121,.097,.092],[-.075,.12,.1,.094],[-.022,.111,.091,.084],[.029,.105,.083,.078],[.074,.108,.084,.071],[.105,.117,.073,.059],[.135,.122,.053,.049],[.15,.125,.012,.01]
 ],16);
 face.coat([
  [-.049,.007,.004,.009],[-.027,.009,.054,.053],[.008,.012,.075,.074],[.044,.011,.079,.077],[.071,.005,.073,.067],[.099,-.001,.06,.057],[.126,-.009,.047,.043],[.155,-.016,.033,.033],[.175,-.018,.017,.02],[.181,-.018,.004,.005]
 ],14);
 // Fine dark muzzle, a pair of black-glass eyes and fleshy concave ears.
 const rim=cl(0x534040),warm=cl(0xa5595a),pink=cl(0xde9988),deep=cl(0x682e38),fawn=cl(0xe2c4a6),black=cl(0x180f17);
 ears.oval(fawn,[0,-.035,.123],[.043,.024,.049],10,5,[-.12,0,0]);
 ears.oval(cl(0x9f5057),[0,-.014,.178],[.018,.012,.012],8,5);
 for(const s of [-1,1]){
  // A cupped ear described by a concentric profile from the back to the inner fold.
  const profile=[[0,-.01,rim],[.7,-.007,rim],[.98,.003,rim],[1,.013,pink],[.83,.017,pink],[.65,.01,warm],[.27,.004,deep],[0,.003,deep]];
  ears.rings(12,7,(a,t,j)=>{
   const [l,z,col]=profile[j],h=cos(a)*l,r=sin(a)*l;
   const x=.068+.036*r+.016*h,y=.063+.044*h-.007*r;
   return [s*x,y,.016+z-.016*r-.005*h,col]
  },s===-1);
  ears.oval(deep,[s*.009,-.013,.187],[.003,.002,.002],5,3);
  for(const b of [-1,0,1])ears.whisker(s,b);
  // Thin eye mask and a pinpoint of hot honey behind the dark pupil.
  const a=s*.8;
  eyes.oval(black,[s*.057,.028,.092],[.020,.018,.015],10,6,[0,a,s*.21]);
  eyes.oval(cl(0xff821d).multiplyScalar(2.4),[s*.063,.029,.099],[.014,.013,.010],8,5,[0,a,s*.2]);
  eyes.oval(black,[s*.067,.03,.104],[.008,.009,.006],7,4,[0,a,s*.21]);
  eyes.oval(cl(0xffe7b5).multiplyScalar(2.5),[s*.067,.036,.109],[.004,.004,.004],5,3);
 }
 // A shared lower limb points along +Y from the wrist to the shoulder or hip.
 leg.rings(9,6,(a,t,j)=>{
  const radius=[.23,.48,.64,.93,1,.76,.22][j];
  return [radius*sin(a),t,radius*cos(a)+.26*sin(t*PI),cl(0xf6eeeb).multiplyScalar(.78+t*.35)]
 },true);
 foot.oval(cl(0xc67d72),[0,.013,.014],[.019,.012,.036],7,4);
 for(let f=-1;f<=1;f++){
  foot.oval(cl(0xe4a18d),[f*.011,.009,.041-abs(f)*.004],[.006,.007,.018],5,3,[0,f*.19,0]);
 }
 const torso=instances(body.done(),N,'Coats'),head=instances(face.done(),N,'Hoods'),detail=instances(ears.done(),N,'Ears and whiskers',matte,false),eye=instances(eyes.done(),N,'Eyes',pearl,false);
 const knees=instances(leg.done(),4*N,'Haunches'),pads=instances(foot.done(),4*N,'Feet',matte,false);
 const shade=instances(new T.PlaneGeometry(.46,.72).rotateX(-PI/2),N,'Contact shadows',new T.MeshBasicMaterial({map:GX.tex('blob'),transparent:true,opacity:.95,depthWrite:false,toneMapped:false}),false);shade.renderOrder=-2;
 // One dynamic buffer for all tails. The tapered tubes hug the ground past the root.
 const S=6,L=20,F=(L+1)*S,G=new T.BufferGeometry(),indices=[];
 const P=new T.BufferAttribute(new Float32Array(3*N*F),3).setUsage(T.DynamicDrawUsage);
 const finalNormal=new T.BufferAttribute(new Float32Array(3*N*F),3).setUsage(T.DynamicDrawUsage),pigment=[];
 for(let k=0;k<N;k++)for(let j=0;j<=L;j++)for(let i=0;i<S;i++){
   const a=k*F+j*S+i,b=k*F+j*S+(i+1)%S;
   if(j<L)indices.push(a,b,a+S,b,b+S,a+S);
   const color=cl(k%4===0?0x955854:0xb56c63).lerp(pink,j*j/L/L*.82).multiplyScalar(j%2?.86:1);
   pigment.push(color.r,color.g,color.b)
 }
 G.setIndex(indices);G.setAttribute('position',P);G.setAttribute('normal',finalNormal);G.setAttribute('color',new T.Float32BufferAttribute(pigment,3));
 const tails=new T.Mesh(G,matte);tails.name='Tails';tails.frustumCulled=false;tails.receiveShadow=true;pack.add(tails);
 // Layout in horizontal screen space and depth, seen from the studio 3/4 camera.
 // The first groups are nested so every pack size retains a strong silhouette.
 const layout=[
  [-.886,.393,-.232,1.08,0],[.842,.543,.416,1.09,1],[-.199,.896,.79,1.03,2],[.474,.939,.362,.962,3],
  [-.58,-.204,-1.18,.98,4],[.605,-.084,1.305,.91,5],
  [-1.1,-.13,.13,.902,3],[1.158,-.158,.125,1.005,0],[-.602,.907,-.235,.884,5],
  [-.533,-.773,-1.25,1.05,2],[.497,-.865,1.34,.995,4],[.098,.491,-.08,.89,1],
  [-1.177,.443,-.48,.836,1],[1.171,.487,.728,.774,2],[-.981,-.63,-.708,.88,0],
  [.971,-.67,.55,.816,5],[-.112,-1.097,-1.342,.961,3],[.093,1.203,1.566,.745,4]
 ];
 const pelts=[0x855340,0x4b4550,0xad9c83,0x46363a,0x736968,0xad6638];
 const members=layout.slice(0,N).map(([x,z,yaw,size,coat],i)=>{
  const d=cl(pelts[coat]),pale=cl(0xcfbc9a);
  torso.setColorAt(i,coat===2?pale:d);
  head.setColorAt(i,coat===2?cl(0x685547):d.clone().multiplyScalar(1.11));
  for(let j=0;j<4;j++)knees.setColorAt(4*i+j,d.clone().multiplyScalar(j<2?1.03:.91));
  const q=.31;
  return {i,x:x*cos(q)+z*sin(q),z:z*cos(q)-x*sin(q),yaw:yaw+q,size,phi:2.399963*i+.21,turn:x>0?1:-1}
 });
 const scratch=()=>new T.Object3D(),root=scratch(),spine=scratch(),muzzle=scratch(),legSeg=scratch(),pad=scratch(),shadow=scratch(),peep=scratch();
 const world=new T.Matrix4(),hinge=new T.Matrix4(),up=v(0,1,0),toe=v(),arm=v(),hip=v(),base=v(),ankle=v();
 const samples=Array.from({length:L+1},()=>v());
 function swayTail(r,A,pace,angle,lift,kink){
  // Starting at the actual moving rump keeps the tail continuous when a sentry rises.
  base.set(0,.091,-.193).applyMatrix4(spine.matrix);
  const i=r.i,side=i%2===0?1:-1;
  let x=base.x,z=base.z;
  for(let j=0;j<=L;j++){
   const u=j/L;
   const ang=side*(.25+.55*sin(u*5.92-.52)+.20*sin(A+r.phi-u*4.4)+kink)*(.95-.4*pace)
                 +.28*sin(angle-u*6.5)*u+.15*pace*sin(angle*2-u*3);
   if(j>0){x+=sin(ang)*.454/L;z-=cos(ang)*.454/L}
   const y=.012+.009*(1-u)+(.015+.012*cos(r.phi))*u*u+(base.y-.021)*exp(-u*10.2)+lift*sin(PI*u)*.26;
   samples[j].set(x,y,z).applyMatrix4(root.matrix)
  }
  for(let j=0;j<=L;j++){
   const q=samples[j],a=samples[max(0,j-1)],b=samples[min(L,j+1)],dx=b.x-a.x,dz=b.z-a.z;
   const l=1/sqrt(dx*dx+dz*dz),w=(.0023+.0108*(1-j/L))*r.size*(j%2?.931:1);
   for(let k=0;k<S;k++){
    const idx=i*F+j*S+k,theta=tau*k/S,s=sin(theta),X=-dz*l*s,Y=cos(theta),Z=dx*l*s;
    P.setXYZ(idx,q.x+w*X,q.y+w*Y,q.z+w*Z);
    finalNormal.setXYZ(idx,X,Y,Z)
   }
  }
 }
 const positions=members.map(()=>({x:0,z:0,yaw:0,pace:0,stand:0,hop:0,phase:0}));
 // Clip choreography uses absolute time so backwards seeks and saved poses agree.
 function target(r,clip,u,A){
  const {i,x,z,yaw,phi,turn}=r;
  const w=positions[i],t=A+phi,b=sin(t),d=cos(A*2+phi),circle=clip==='guard',fwd=clip==='walk'||clip==='run';
  const impulse=(a,b,c,e)=>smooth(a,b,u)*(1-smooth(c,e,u));
  const sprint=clip==='run',lag=.047*(1+sin(phi));
  let px=x+.024*b,pz=z+.022*d,dir=yaw+.17*sin(t+.6),pace=0,hop=0,steps=2;
  // Pick turn branches relative to the rest pose, never the sniffing oscillation.
  const toward=a=>yaw+atan2(sin(a-yaw),cos(a-yaw));
  const watch=i===6||i===7||i===11&&N<=12||i===4&&N===6;
  let rear=watch?smooth(-.55,.92,cos(A+phi*.46)):.02;
  if(i===7)rear=.7+.3*rear;
  if(fwd){
   px=x*(sprint?1.01:.97)+(.027+.022*sprint)*b;
   pz=z+.078*cos(A+phi)+.03*d;
   dir=.21*sin(x*2.8)+.16*cos(t);
   pace=sprint?1:.63;steps=sprint?4:3;rear=0
  }else if(circle){
   const radius=sqrt(x*x+z*z),a=atan2(x,z)+A;
   const scale=(.22+.94*radius+.028*sin(t*2));
   px=sin(a)*scale;pz=cos(a)*scale;
   dir=a+PI/2+.08*d;pace=.91;steps=6+(i%3);rear=0
  }else if(clip==='jump'){
   const radius=sqrt(x*x+z*z),ang=atan2(x,z),m=impulse(.075+lag,.387+lag,.555+lag,.973);
   const r2=radius+(.59+.076*cos(phi))*m;
   px=sin(ang+.088*m*b)*r2+.012*b;pz=cos(ang+.088*m*b)*r2+.014*d;
   const rev=mix(toward(ang),toward(ang+PI),smooth(.42,.62,u));
   const face=impulse(.0,.116,.82,1);
   dir=mix(dir,rev,face);
   pace=impulse(.05,.165,.29+lag,.502+lag)+impulse(.49+lag,.61+lag,.832,.981);
   hop=.067*impulse(.116+lag,.211+lag,.22+lag,.316+lag);
   steps=6;rear*=1-face
  }else if(clip==='attack'){
   const m=impulse(.079+lag,.46+lag,.515+lag,.951);
   // The rear rank peels out to get around the leader before charging.
   px=x*(1-.15*m)+.038*b+Math.sign(x)*.47*smooth(.0,.72,-z)*sin(PI*m*.72);
   pz=z*(1-.32*m)+m*(1.034+.132*cos(phi));
   const aim=-x*.76,rev=mix(toward(aim),toward(aim+PI),smooth(.46+lag,.67+lag,u));
   const face=impulse(0,.124,.838,1);
   dir=mix(dir,rev,face);
   pace=impulse(.035,.162,.832,.98);steps=6;
   hop=.141*impulse(.288+lag,.421+lag,.428+lag,.564+lag);
   rear*=1-face
  }else if(clip==='cast'){
   const m=impulse(.105+lag,.358+lag,.609+lag,.978),face=impulse(.02,.157,.844,1);
   px=x+turn*m*(.691+.086*cos(phi));pz=z*.99+.177*m+.043*d;
   const out=turn*1.42;
   dir=mix(dir,mix(toward(out),toward(out+PI),smooth(.511,.702,u)),face);
   pace=impulse(.082,.19,.304+lag,.443+lag)+impulse(.606+lag,.716+lag,.831,.959);
   steps=8;rear=rear*(1-face)+(watch?1:0)*impulse(.42,.5,.588,.678)
  }else if(clip==='wave'){
   const spread=impulse(.02,.23,.254,.524+lag),close=impulse(.24,.49+lag,.73,.986);
   const sc=1+.279*spread-.311*close;px=x*sc+.016*d;pz=z*sc+.029*b;
   const inward=atan2(-x,-z);dir=mix(dir,toward(inward),impulse(.128,.34,.635,.884));
   pace=.7*(impulse(.03,.096,.39,.595)+impulse(.67,.787,.862,.973));
   rear=max(rear,impulse(.47+lag,.57+lag,.69,.774));steps=7;
  }
  w.x=px;w.z=pz;w.yaw=dir;w.pace=pace;w.stand=rear;w.hop=hop;w.phase=steps*A+phi;
 }
 function separation(agile){
  // Two capsule samples keep neighbouring bodies apart while sharing a path.
  for(let pass=0;pass<4;pass++){
   for(const r of members){
    const w=positions[r.i],R=sqrt(w.x*w.x+w.z*w.z),a=sin(w.yaw),b=cos(w.yaw);
    const minR=.443+.065*max(0,-(w.x*a+w.z*b)/R);
    if(R<minR){w.x*=minR/R;w.z*=minR/R}
    for(let j=0;j<r.i;j++){
     const o=positions[j],q=members[j],e=sin(o.yaw),f=cos(o.yaw);
     if(abs(w.x-o.x)>.633||abs(w.z-o.z)>.633)continue;
     if(agile){
      // During a tight charge, steer along the centre line rather than swapping
      // contact normals as a snout passes another animal's haunch.
      const x=w.x-o.x,z=w.z-o.z,d=sqrt(x*x+z*z)||.00001;
      const R=.105*(q.size+r.size)+.09*(r.size*abs(a*x+b*z)+q.size*abs(e*x+f*z))/d;
      if(d<R){const k=.475*(R-d)/d;w.x+=x*k;w.z+=z*k;o.x-=x*k;o.z-=z*k}
      continue
     }
     for(const d of [-.09,.108])for(const h of [-.09,.108]){
      const dx=w.x+d*a*r.size-o.x-h*e*q.size,dz=w.z+d*b*r.size-o.z-h*f*q.size;
      const rr=.116*(q.size+r.size),dist=sqrt(dx*dx+dz*dz)||.0001;
      if(dist<rr){const k=.51*(rr-dist)/dist;
       w.x+=dx*k;w.z+=dz*k;o.x-=dx*k;o.z-=dz*k
      }
     }
    }
   }
  }
 }
 function frame(clip='idle',phase=0){
  const A=phase*tau;
  for(const r of members)target(r,clip,phase,A);
  separation(clip==='attack'||clip==='cast');
  for(const r of members){
   const {i,phi,size}=r,{x,z,yaw,pace,stand,hop,phase:gait}=positions[i];
   const tilt=A+phi,breath=cos(tilt*2.0)*.0042;
   const bounce=pace*.015*(.5+.5*cos(gait*2));
   const bodyLift=bounce+hop+breath;
   root.position.set(x,.0,z);root.rotation.y=yaw;root.scale.setScalar(size);root.updateMatrix();
   const upAngle=stand*.982+.018*sin(tilt)-pace*.077*sin(gait);
   // Keep the heel fixed as the chest rises.
   spine.rotation.set(-upAngle,.047*sin(gait)*pace,.032*cos(tilt)+.017*pace*cos(gait));
   spine.scale.set(1,1+breath*3.8,1-.068*pace*cos(gait*2));
   spine.position.set(0,.03+bodyLift+.021*stand,-.138).sub(hip.set(0,.03,-.138).applyQuaternion(spine.quaternion));
   spine.updateMatrix();world.multiplyMatrices(root.matrix,spine.matrix);
   torso.setMatrixAt(i,world);
   const scan=.29*sin(tilt)+.142*sin(tilt*3.0-.32),sniff=.061*sin(tilt*9)*(.3+.7*abs(sin(tilt)));
   const front=.088+.146*cos(tilt*2+1.4)+sniff;
   muzzle.position.set(0,.116,.097).applyMatrix4(spine.matrix);
   const chinClearance=(muzzle.position.y-.061)/.18;
   muzzle.rotation.set(min(chinClearance,front-.25*stand+.075*pace*sin(gait)),scan*(1-.44*pace),.092*sin(tilt*2));
   muzzle.updateMatrix();world.multiplyMatrices(root.matrix,muzzle.matrix);
   head.setMatrixAt(i,world);detail.setMatrixAt(i,world);
   const lid=.99*exp((cos(tilt+.53)-1)*113);
   peep.scale.set(1,1-lid,1);peep.position.set(0,.029*lid,0);peep.updateMatrix();
   eye.setMatrixAt(i,hinge.multiplyMatrices(world,peep.matrix));
   for(let j=0;j<4;j++){
    const fore=j<2,s=j%2===0?1:-1,f=j===0||j===3?1:-1;
    const lift=max(0,f*sin(gait))**1.2*pace,step=f*cos(gait)*pace;
    const dx=fore?.057:.069,dz=fore?.072:-.107;
    hip.set(s*dx,.118,dz).applyMatrix4(spine.matrix);
    toe.set(s*(dx+.016+.009*lift),.001+hop+lift*.052+max(0,step)*.011,dz+(fore?.034:-.029)+step*.078);
    if(fore){
     arm.set(.042*s,-.038,.065).add(hip);toe.lerp(arm,stand)
    }
    pad.position.copy(toe);pad.rotation.set(stand*(fore?.9:0)+.22*step,s*.18,.015*s);
    pad.scale.setScalar(fore?.88:1.08);pad.updateMatrix();
    pads.setMatrixAt(4*i+j,hinge.multiplyMatrices(root.matrix,pad.matrix));
    ankle.set(0,.017,0).add(toe);
    const l=arm.subVectors(hip,ankle).length();
    legSeg.position.copy(ankle);legSeg.quaternion.setFromUnitVectors(up,arm.normalize());
    legSeg.scale.set(fore?.026:.04,l*1.21,fore?.031:.061);
    legSeg.updateMatrix();knees.setMatrixAt(4*i+j,hinge.multiplyMatrices(root.matrix,legSeg.matrix))
   }
   shadow.position.set(0,.001,-stand*.079);
   shadow.scale.set(1-.35*hop,1,1-.325*stand);shadow.updateMatrix();
   shade.setMatrixAt(i,hinge.multiplyMatrices(root.matrix,shadow.matrix));
   swayTail(r,A,pace,gait,hop,.14*cos(phi));
  }
  for(const a of changes)a.instanceMatrix.needsUpdate=true;
  P.needsUpdate=finalNormal.needsUpdate=true
 }
 frame('idle',0);return frame
};
