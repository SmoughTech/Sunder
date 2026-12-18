// Damage reports only. All fragments are client-side, live outside Structs
// and expire even if the player walks away from a battle.
const KeepCollapse=(()=>{
  const T=THREE,V=T.Vector3,Q=T.Quaternion,{sin,cos,PI,hypot,max,min,sqrt,abs,floor}=Math;
  const X=new V(1,0,0),Y=new V(0,1,0),p=new V(),q=new Q(),size=new V(),mat=new T.Matrix4();
  const field=[],cloud=[],caps=[],batches=[],gravity=9.81;
  const woods=[0x694227,0x805234,0x754629,0x623d25,0x98603a,0x825531];
  const pale=[0xb18351,0xe3b777,0xc48f53,0xd9a25f],stone=[0x70695e,0x716c66,0x958a75,0x81796c];
  const tiles=[0x8f412e,0xb25d36,0xb05132,0x9a4a33],slate=[0x394350,0x495362,0x434c55,0x35404a];
  const woodDust=0xcaa775,brickDust=0xc08762,lime=0xb9b1a0;
  let R,rings=0,wisps,plume,seed;
  const pick=a=>a[floor(R()*a.length)],signed=()=>2*R()-1,unit=x=>min(1,max(0,x));
  function smooth(t){t=unit(t);return t*t*(3-2*t)}
  // Vertex-tinted end grain and worn bevels share the same draw as the timber.
  function profile(n,tip,bevel){
    const pos=[],rgb=[],v=(x,y,z,k)=>{pos.push(x,y,z);rgb.push(k,k,k)};
    function pt(i,j){
      const a=(i+.5)*2*PI/n,r=n===4?.70710678:.5;
      let w=r*(j===0||j===3?1-bevel:1),h=[-.5,-.5+.15*bevel,.5-.15*bevel,.5][j];
      if(tip&&j===3){w*=.06;h+=.036*sin(i)}
      if(tip&&j===2)h=.367+.022*sin(i);
      return [sin(a)*w,h,cos(a)*w]
    }
    for(let i=0;i<n;i++){
      for(let j=0;j<3;j++){
        const k=(j===1?.88+.135*cos(i*5):1.26)*(tip&&j===2?1.75:1);
        for(const [a,b] of [[i,j],[i+1,j],[i,j+1],[i+1,j],[i+1,j+1],[i,j+1]])v(...pt(a,b),k)
      }
      for(const j of [0,3]){
        const k=tip?1.84:1.18;
        v(0,j?.5:-.5,0,k);v(...pt(j?i:i+1,j),k);v(...pt(j?i+1:i,j),k)
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
    return g
  }
  function batch(g,m,capacity,name){
    const b=new T.InstancedMesh(g,m,capacity);
    b.name=name;b.count=0;b.frustumCulled=false;b.visible=false;
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);
    b.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    b.instanceColor.setUsage(T.DynamicDrawUsage);b.castShadow=b.receiveShadow=true;
    scene.add(b);batches.push(b);return b
  }
  function init(){
    if(batches.length)return;
    const m=new T.MeshStandardMaterial({roughness:.96,vertexColors:true});
    batch(profile(4,false,.08),m,384,'Broken beams');
    batch(profile(7,true,.13),m,236,'Fallen stakes');
    batch(profile(4,false,.21),m,220,'Brick fragments');
    batch(new T.DodecahedronGeometry(.51,0),new T.MeshStandardMaterial({roughness:.95,flatShading:true}),150,'Rubble');
    // Soft smoke generated in the fragment shader. Each sprite has its own
    // rotation and wind drift, no per-sprite draw or CPU texture upload.
    const g=new T.PlaneGeometry(1,1);
    plume=new T.InstancedBufferAttribute(new Float32Array(176*3),3);
    g.setAttribute('puff',plume);plume.setUsage(T.DynamicDrawUsage);
    const smoke=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{lighting:{value:new T.Color()}},
      vertexShader:`
        uniform vec3 lighting;
        attribute vec3 puff;
        varying vec2 coord;
        varying vec4 shade;
        void main(){
          coord=mat2(cos(puff.y),sin(puff.y),-sin(puff.y),cos(puff.y))*(uv*2.-1.);
          shade=vec4(lighting*instanceColor,puff.x);
          vec4 v=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          v.xy+=position.xy*puff.z;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        varying vec2 coord;
        varying vec4 shade;
        float h(vec2 u){vec3 p=fract(u.xyx*vec3(.1136,.1089,.0973));p+=dot(p,p.yxz+21.43);return fract((p.z+p.y)*p.x);}
        float noise(vec2 p){
          vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.)),f.x),f.y);
        }
        void main(){
          float t=dot(coord,coord);if(t>1.)discard;
          float n=noise(coord*4.)*.65+noise(coord*9.)*.24+noise(coord*23.)*.11;
          float a=shade.a*(1.-smoothstep(.03,.95,t+.42*(n-.5)))*(.42+.84*n);
          gl_FragColor=vec4(shade.rgb*(.72+.62*n),a);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`
    });
    wisps=batch(g,smoke,176,'Masonry dust');wisps.castShadow=wisps.receiveShadow=false;
  }
  function begin(s,d,e){
    const B=SH.BUILDS[s.type],target=G.camTarget;
    if(!B||!s.built||s.ship!=null||SH.BOATS[s.type]||B.prefab||s.type==='farm_plot'||
       !target||hypot(target.x-s.x,target.z-s.z)>min(72,45+B.r*2))return;
    init();
    R=GX.rng(((s.id*16807)^((G.time||0)*1531)^++rings)>>>0);
    seed=World.seed;
    const yaw=s.obj?.rotation.y??(SH.quarterTurn(s.type)?SH.towerRot(s.rot):s.rot||0);
    const C=cos(yaw),S=sin(yaw),a=Net.chars.get(e?.a)?.c?.pos;
    let dx=a?a.x-s.x:S,dz=a?a.z-s.z:C;
    const L=hypot(dx,dz)||1;dx/=L;dz/=L;
    const base=s.y??GH(s.x,s.z);
    const at=(x,y,z)=>new V(s.x+C*x+S*z,base+y,s.z-S*x+C*z);
    return {s,d,B,yaw,at,C,S,dx,dz,ax:a?.x??s.x+S*3,az:a?.z??s.z+C*3}
  }
  function dust(v,color,r,delay=0,height=.85,alpha=.48){
    if(cloud.length>=176)cloud.shift();
    const wind=Weather.wind,h=R()*PI*2,k=r*(.09+R()*.26);
    cloud.push({age:-delay,life:.65+R()*.69+r*.31,pos:v.clone(),d:new V(cos(h)*k+(wind?.x||0)*.21,height*(.4+.6*R()),sin(h)*k+(wind?.z||0)*.21),
      radius:r,color:new T.Color(color),alpha,turn:R()*6.28,speed:signed()*.69})
  }
  function launch(kind,pos,scale,hex,rotation,v,wait=0,heavy=true){
    if(field.length>=736)field.shift();
    const body={kind,pos,scale,color:new T.Color(hex),v,q0:rotation,wait,age:0,heavy,
      axis:new V(signed(),signed(),signed()).normalize(),speed:(heavy?1.2:7)*(1+R()*2),
      life:heavy?3.85+R()*1.55:1.1+R()*1.37};
    // Use the projected landing point on the actual terrain rather than the
    // origin height. Two iterations account for descending slopes and banks.
    let y=GH(pos.x,pos.z),t;
    for(let i=0;i<3;i++){
      t=(v.y+sqrt(v.y*v.y+2*gravity*max(.001,pos.y-y-scale.y*.44)))/gravity;
      y=GH(pos.x+t*v.x,pos.z+t*v.z)
    }
    const x=pos.x+t*v.x,z=pos.z+t*v.z;
    const normal=new V(GH(x-.18,z)-GH(x+.18,z),.36,GH(x,z-.18)-GH(x,z+.18)).normalize();
    body.contact=t;
    body.rest=new Q().setFromUnitVectors(Y,normal).multiply(new Q().setFromAxisAngle(Y,R()*PI*2));
    body.bounce=min(.38,.10+.19*t);
    field.push(body);
    return body
  }
  function chips(center,count,dx,dz,hard,delay=0,k=1){
    const palette=hard===2?tiles:hard?stone:pale;
    for(let i=0;i<count;i++){
      const w=(.026+R()*.046)*k,f=.63+R()*2.3;
      const v=new V(dx*f+signed()*1.8,.35+R()*3.18,dz*f+signed()*1.8);
      launch(hard?3:0,center.clone(),new V(w*(hard?1.64:2+R()*3.9),w*.65,w),pick(palette),
        new Q().setFromAxisAngle(Y,signed()*PI),v,delay+R()*.05,false)
    }
  }
  function hit(s,d,e){
    const info=begin(s,d,e);if(!info)return;
    const {B,at,dx,dz,C,S,ax,az}=info,rx=ax-s.x,rz=az-s.z;
    const brick=B.mat==='brick'||B.mat==='tile',hard=brick?2:s.type==='claim_tower'||/furnace|kiln/.test(s.type)?1:0;
    let h=min(B.h*.83,.86+.52*R()),center;
    if(B.pal){
      let best=Infinity;
      for(const l of SH.palPath(s.type,d?.bend||s.bend).logs){
        const v=at(l.x,h,l.z),dist=(v.x-ax)**2+(v.z-az)**2;
        if(dist<best){center=v;best=dist}
      }
      center.y=GH(center.x,center.z)+h
    }else if(B.piece==='edge'){
      const x=max(-1.11,min(1.11,C*rx-S*rz));center=at(x,h,S*rx+C*rz<0?-.17:.17)
    }else{
      const dist=SH.TOWERS[s.type]?SH.TOWERS[s.type].half/max(.1,abs(C*dx-S*dz),abs(S*dx+C*dz)):B.r*.82;
      center=at(0,h,0);center.x+=dx*dist;center.z+=dz*dist;
    }
    chips(center,hard?10:12,dx,dz,hard);
    for(let i=0;i<4;i++)dust(center,hard===2?brickDust:hard?lime:woodDust,.51+R()*.69,i*.032,.67,.41)
  }
  function beam(a,b,w,color,wait,boost=1,h=w){
    const delta=b.clone().sub(a),dir=delta.clone().normalize(),len=delta.length();
    return launch(0,a.clone().lerp(b,.5),new V(len,h,w),color,new Q().setFromUnitVectors(X,dir),
      new V(signed()*1.75*boost,R()*1.03,signed()*1.75*boost),wait)
  }
  function stake(base,dx,dz,len,width,color,wait,kind=1){
    const arc=1+signed()*.12;
    const b=launch(kind,base,new V(width,len,width),color,new Q(),new V(),wait);
    const y=GH(base.x+dx*len,base.z+dz*len);
    b.hinge={axis:new V(dz,0,-dx).normalize(),angle:Math.acos(max(-.72,min(.72,(y-base.y)/len))),
      dur:(.36+.26*sqrt(len))*arc,heel:width*.45};
    b.contact=b.hinge.dur;return b
  }
  function splitWall(i){
    const {s,B,at,C,S,dx,dz,yaw}=i,brick=B.mat==='brick';
    const off=-(dx*S+dz*C)>0?1:-1;
    const rows=B.h>2?8:3;
    for(let j=0;j<rows;j++){
      const count=brick?5:1+floor(R()*2),w=2.4/count;
      for(let n=0;n<count;n++){
        const x=-1.2+(n+.5)*w,y=(j+.5)*B.h/rows;
        if(B.shape==='window'&&abs(x)<.44&&y>1&&y<1.7)continue;
        if(B.shape==='doorway'&&abs(x)<.49&&y<2.08&&brick)continue;
        const k=off*(.5+2*R()),a=j*.027+R()*.09;
        launch(brick?2:0,at(x,y,0),new V(w-.013,B.h/rows-.012,brick?.282:.275),pick(brick?tiles:woods),new Q().setFromAxisAngle(Y,yaw),
          new V(S*k+1.6*signed(),R()*1.84,C*k+1.6*signed()),a)
      }
    }
    if(B.shape==='doorway')for(let j=-2;j<=2;j++)stake(at(j*.209,0,0),S*off,C*off,2.01,.14,pick(woods),R()*.23,0);
  }
  function palisade(i){
    const {s,B,at,C,S,d}=i;
    const L=SH.palPath(s.type,d?.bend||s.bend).logs,sign=d?.ins||s.ins||1;
    for(let j=0;j<L.length;j++){
      const l=L[j],base=at(l.x,0,l.z),side=R()>.14?sign:-sign;
      base.y=GH(base.x,base.z);
      const ang=Math.atan2(side*(C*l.nx+S*l.nz),side*(C*l.nz-S*l.nx))+.18*signed();
      const wait=.09*R()+min(.39,.026*j);
      stake(base,sin(ang),cos(ang),l.door?3.21:3.82+R()*.19,.28,pick(woods),wait);
      if(j%3===0){
        const other=L[min(j+3,L.length-1)],b=at(other.x,0,other.z);
        b.y=GH(b.x,b.z)+1.15;
        if(j+1<L.length)beam(base.clone().addScaledVector(Y,1.15),b,.112,pick(woods),wait);
        dust(base,lime,1.5+R(),wait+.82,.94,.31)
      }
    }
  }
  function releaseCap(c){
    scene.remove(c.mesh);c.mesh.geometry.dispose();c.mesh.material.dispose()
  }
  function detachCap(i,h){
    const {s,at}=i;
    let top;
    s.obj?.traverse(o=>{if(o.userData.keepCap)top=o.userData.keepCap===true?o:o.userData.keepCap});
    if(!top?.isMesh||Array.isArray(top.material))return false;
    if(caps.length>=4)releaseCap(caps.shift());
    s.obj.updateMatrixWorld(true);
    const mesh=new T.Mesh(top.geometry.clone(),top.material.clone());
    mesh.castShadow=mesh.receiveShadow=true;mesh.name='Falling roof';
    mesh.material.transparent=false;mesh.material.opacity=1;mesh.material.depthWrite=true;
    const pos=at(0,h,0),m=new T.Matrix4().makeTranslation(-pos.x,-pos.y,-pos.z).multiply(top.matrixWorld);
    mesh.geometry.applyMatrix4(m);mesh.position.copy(pos);scene.add(mesh);
    const dir=new V(-i.dx+.41*signed(),0,-i.dz+.41*signed()).normalize();
    const dt=sqrt(2*max(.05,h-1.45)/gravity);
    const cap={mesh,pos,dir,axis:new V(dir.z,0,-dir.x),time:0,until:dt+.28};
    caps.push(cap);
    return cap
  }
  function tower(i){
    const {at,s}=i,TW=SH.TOWERS[s.type],claim=s.type==='claim_tower',guard=s.type==='guard_post',H=TW?.half??1.14,D=TW?.deck??3.18;
    const base=claim?1.08:.04,top=D+(claim?2:1.05);
    for(const side of [-1,1]){
      for(const flank of [-1,1]){
        const x=side*(H-.115),z=flank*(H-.115);
        const angle=Math.atan2(x,z)+signed()*.46;
        const pin=at(x,0,z);pin.y=GH(pin.x,pin.z);
        stake(pin,sin(angle),cos(angle),D-.16,.24,pick(woods),R()*.26,0);
        beam(at(x,D,z),at(x,top,z),.19,pick(woods),.22+R()*.27);
        beam(at(x,base,z),at(-x,D-.19,z),.14,pick(woods),R()*.21);
        beam(at(x,base,z),at(x,D-.19,-z),.135,pick(woods),R()*.21);
        const rail=guard?.52:.96;
        if(flank===1)beam(at(x,D+rail,z),at(x,D+rail,-z),.115,pick(woods),.23+R()*.19);
        if(side===1)beam(at(x,D+rail,z),at(-x,D+rail,z),.115,pick(woods),.19+R()*.28);
        for(let j=0;j<8;j++){
          const a=H*(floor(j/2)+.5)/4;
          const v=at(j%2?x:a*side,D+rail*.5,j%2?a*flank:z);
          launch(0,v,new V(.22,rail*.97,.091),pick(woods),new Q().setFromAxisAngle(Y,i.yaw+(j%2?PI/2:0)),
            new V(1.56*signed(),R(),1.56*signed()),.22+R()*.23)
        }
      }
    }
    for(let j=0;j<11;j++){
      const z=(j-5)*H/5;
      beam(at(-H,D,z),at(H,D,z),H/5,pick(woods),.15+.024*j,.7,.114);
      if(j%2===0)dust(at(signed(),D-.7,z),woodDust,2.76,.38+.04*j,1.36,.36)
    }
    if(!claim&&!guard)return;
    if(claim)for(let j=0;j<30;j++){
      const angle=2*PI*j/30,a=sin(angle),b=cos(angle),w=.27+R()*.26;
      launch(3,at(a*1.27,R()*.83,b*1.27),new V(w*1.37,w*.76,w),pick(stone),new Q(),
        new V(a*(1+2*R()),1+3*R(),b*(1+2*R())),R()*.12)
    }
    const cap=detachCap(i,top),delay=cap?.until||.35;
    const drop=delay-.28,origin=at(0,top,0),rot=new Q();
    if(cap){
      origin.addScaledVector(cap.dir,1.36*drop);origin.y-=.5*gravity*drop*drop;
      rot.setFromAxisAngle(cap.axis,delay*.16+.44*drop*drop)
    }
    for(let j=0;j<42;j++){
      const x=1.68*signed(),z=1.68*signed();
      const v=new V(x,1.34-.75*max(abs(x),abs(z)),z).applyQuaternion(rot).add(origin);
      launch(2,v,new V(.36+R()*.32,.071,.32+R()*.16),pick(guard?tiles:slate),new Q().setFromAxisAngle(Y,PI*R()),
        new V(signed()*3,cap?-3.3-R()*3.1:R()*2,signed()*3),delay).hidden=!!cap;
      if(j%4===0)dust(v,lime,2.4+R()*1.8,delay-.08,.73,.57)
    }
    for(let j=0;j<14;j++)dust(at(signed()*1.75,.25,signed()*1.75),lime,2.81+R()*2,delay-.22+R()*.45,2.27,.53)
  }
  function fall(s,d,e){
    const i=begin(s,d,e);if(!i)return;
    const {B,at,dx,dz}=i,large=!!SH.TOWERS[s.type]||s.type==='guard_post';
    const brick=B.mat==='brick'||B.mat==='tile',hard=brick?2:(large||/kiln|stone|furnace|anvil/.test(s.type))?1:0;
    const tint=hard===2?brickDust:hard?lime:woodDust;
    if(large)tower(i);
    else if(B.pal)palisade(i);
    else if(B.piece==='edge'&&B.shape!=='steps')splitWall(i);
    else{
      const roof=B.shape==='roof'||B.shape==='hroof',R0=min(1.85,B.r),h=roof?2.73:0;
      const count=roof||hard?26:12;
      for(let j=0;j<count;j++){
        const w=.2+R()*.17;
        const v=at(R0*signed(),h+R()*min(2.3,B.h),R0*signed());
        launch(hard?2:0,v,new V(w*(hard?1.3:2.39),roof?.061:w*.57,w*.84),pick(hard===2?tiles:hard?stone:woods),new Q().setFromAxisAngle(Y,i.yaw),
          new V(1.4*signed(),R()*2,1.4*signed()),.18*R())
      }
    }
    chips(at(0,large?1.65:.54,0),large?38:18,dx,dz,hard,.01,1.36);
    const n=large?14:7;
    for(let j=0;j<n;j++){
      const a=j*PI*2/n,b=large?1.64:.66;
      dust(at(b*sin(a),.21,b*cos(a)),tint,1.3+1.25*R(),.32*R(),1.33,.45);
      if(j%2===0)dust(at(b*sin(a),.22,b*cos(a)),0x676356,1.4+2*R(),.4+R()*.44,1.92,.28)
    }
  }
  const twirl=new Q();
  function place(b,t){
    const {pos,v,scale,contact,hinge}=b;
    p.copy(pos);q.copy(b.q0);
    if(hinge){
      const n=unit(t/hinge.dur),u=max(0,t-contact);
      const bounce=max(0,1-u/.47)*.108*abs(sin(17*u));
      q.setFromAxisAngle(hinge.axis,hinge.angle*(.074*n+.926*n*n)-bounce);
      p.y+=hinge.heel;p.addScaledVector(size.copy(Y).applyQuaternion(q),scale.y*.5)
    }else if(t>0){
      const elapsed=max(0,t-contact),u=unit(elapsed/b.bounce);
      const slide=b.bounce*u*(1-u*.5)*.53;
      p.addScaledVector(v,min(contact,t)+slide);
      p.y-=.5*gravity*min(t,contact)**2;
      if(elapsed>0){
        const rebound=gravity*b.bounce**2*.5*u*(1-u);
        p.y=GH(p.x,p.z)+scale.y*.48+rebound
      }
      twirl.setFromAxisAngle(b.axis,b.speed*min(t,contact));
      q.premultiply(twirl);
      // Long beams turn onto a broad face before contact instead of
      // vibrating through the ground. Small slivers settle on the bounce.
      const align=scale.x>1?.79:.94;
      q.slerp(b.rest,smooth((t-contact*align)/max(.07,contact*(1-align)+b.bounce*.53)))
    }
    const mesh=batches[b.kind];if(mesh.count>=mesh.instanceMatrix.count)return;
    const f=smooth((b.life-b.age)/(b.heavy?.75:.52));
    if(f<1)p.y-=(1-f)*min(.25,scale.y*.25);
    size.copy(scale).multiplyScalar(max(.001,f));
    mesh.setMatrixAt(mesh.count,mat.compose(p,q,size));
    mesh.setColorAt(mesh.count++,b.color)
  }
  function reset(){
    for(const b of batches){b.visible=false;b.count=0}
    for(const cap of caps)releaseCap(cap);
    caps.length=cloud.length=field.length=0;rings=0;seed=undefined
  }
  function update(dt){
    if(!field.length&&!cloud.length&&!caps.length)return;
    if(World.seed!==seed){reset();return}
    dt=min(.18,max(0,dt||0));
    const target=G.camTarget;
    for(const m of batches)m.count=0;
    for(let j=caps.length-1;j>=0;j--){
      const c=caps[j],a=c.time+=dt,t=max(0,a-.28),o=c.mesh;
      o.position.copy(c.pos).addScaledVector(c.dir,1.36*t);o.position.y-=.5*gravity*t*t;
      o.quaternion.setFromAxisAngle(c.axis,a*.16+.44*t*t);
      if(a>=c.until){
        releaseCap(c);caps.splice(j,1)
      }
    }
    let k=0;
    for(const b of field){
      b.age+=dt;
      if(b.age>=b.life||target&&(b.pos.x-target.x)**2+(b.pos.z-target.z)**2>82**2)continue;
      field[k++]=b;
      if(b.age<b.wait&&(!b.heavy||b.hidden))continue;
      place(b,max(0,b.age-b.wait))
    }
    field.length=k;
    k=0;
    for(const c of cloud){
      c.age+=dt;
      if(c.age>=c.life)continue;
      cloud[k++]=c;if(c.age<0)continue;
      const u=c.age/c.life,idx=wisps.count++;
      p.copy(c.pos).addScaledVector(c.d,1-(1-u)**2);
      wisps.setMatrixAt(idx,mat.makeTranslation(p.x,p.y,p.z));wisps.setColorAt(idx,c.color);
      plume.setXYZ(idx,c.alpha*smooth(u*8)*(1-smooth((u-.16)/.84)),c.turn+c.speed*u,c.radius*(.18+1.16*sqrt(u)))
    }
    cloud.length=k;
    if(wisps.count){
      const dtint=wisps.material.uniforms.lighting.value,level=.48*sun.intensity;
      dtint.copy(hemi.color).multiplyScalar(.62*hemi.intensity);
      dtint.r+=.018+sun.color.r*level;dtint.g+=.024+sun.color.g*level;dtint.b+=.044+sun.color.b*level;
      plume.needsUpdate=true
    }
    for(const m of batches){
      m.visible=m.count>0;
      if(!m.visible)continue;
      m.instanceMatrix.updateRange.count=m.count*16;m.instanceColor.updateRange.count=m.count*3;
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
    }
  }
  return {hit,fall,update,reset}
})();
