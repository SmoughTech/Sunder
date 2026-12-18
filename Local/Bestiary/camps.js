// The studio builds only the attachment points used by each boss. No
// network or server state is created. The game and viewer share the art.
const BestiaryPose=(()=>{
  const T=THREE,parts={giant:DreadGiant,centaur:DreadWarlord,minotaur:DreadBull,
    eye:DreadEye,treant:DreadTreant,king_crab:DreadCrab};
  const {min,max,sin,cos,PI}=Math;
  const vector=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix3();
  const group=(p,x=0,y=0,z=0)=>{
    const n=new T.Group();n.position.set(x,y,z);p.add(n);return n
  };
  function make(key,style){
    if(!parts[key])return DreadForge.make(key,true,style);
    const horse=key==='centaur',crab=key==='king_crab',eye=key==='eye';
    const scale={minotaur:1.55,giant:2.45,treant:2.7,centaur:1.15}[key]||1;
    const root=new T.Group(),b={root,sp:key,seed:52,speed:0,bite:-1,phase:0,ph:0,t:0,castA:0,fall:0,alive:true,state:'active',deadT:0};
    if(eye)b.eyeG=group(root,0,2.1,0);
    if(!eye&&!crab){
      b.body=group(root);b.body.scale.setScalar(scale);
      b.hips=group(b.body,0,horse?1.15:.95);
      b.torso=group(b.hips,0,horse?.25:.1,horse?.62:0);
      b.neck=group(b.torso,0,horse?.68:.66);
      b.legs=[];b.arms=[];
      for(const z of horse?[.55,-.55]:[0])for(const sd of [-1,1]){
        const h=group(b.hips,sd*(horse?.2:.13),horse?-.15:-.05,z);
        b.legs.push({sd,front:z>0,h,k:group(h,0,horse?-.52:-.46)})
      }
      for(const sd of [-1,1]){
        const len=horse?.30:.36,sh=group(b.torso,.27*sd,.5,0),el=group(sh,0,-len,0);
        b.arms.push({sh,el,hand:group(el,0,-len*.95)})
      }
    }
    const kit=parts[key].make(b);
    if(kit.root)(eye?b.eyeG:root).add(kit.root);
    let count=0;
    const chunks=[],indices=[];
    root.traverse(node=>{
      if(!node.isMesh)return;
      const geo=node.geometry,att=geo.attributes,n=att.position.count;
      if(!att.normal)geo.computeVertexNormals();
      if(geo.index)for(const i of geo.index.array)indices.push(i+count);
      else for(let i=0;i<n;i++)indices.push(i+count);
      const desc={node,start:count,n,att};
      chunks.push(desc);count+=n
    });
    if(count>65535)throw Error('Too many vertices in '+key);
    const pos=new Float32Array(count*3),normals=new Float32Array(pos.length),color=new Float32Array(pos.length);
    function collect(hit){
      root.updateMatrixWorld(true);
      for(const {node,start,n,att} of chunks){
        const mat=Array.isArray(node.material)?node.material[0]:node.material;
        const tint=mat.color,em=mat.emissive,glow=em?mat.emissiveIntensity:0;
        const vis=node.visible;
        const bone=att.skinIndex;
        matrix.getNormalMatrix(node.matrixWorld);
        for(let i=0;i<n;i++){
          const k=3*(start+i);
          vector.fromBufferAttribute(att.position,i);
          normal.fromBufferAttribute(att.normal,i);
          if(bone){
            // The crab's articulated plates are fully weighted to one bone.
            const link=node.skeleton.bones[bone.getX(i)];
            vector.applyMatrix4(link.matrix);
            normal.transformDirection(link.matrix)
          }
          if(vis)vector.applyMatrix4(node.matrixWorld);else vector.set(0,-.03,0);
          vector.toArray(pos,k);
          normal.applyNormalMatrix(matrix).toArray(normals,k);
          const c=att.color,lit=mat.isMeshBasicMaterial?1.65:1;
          color[k]=lit*tint.r*(c?c.getX(i):1)+(glow?em.r*glow:0)+hit*.15;
          color[k+1]=lit*tint.g*(c?c.getY(i):1)+(glow?em.g*glow:0);
          color[k+2]=lit*tint.b*(c?c.getZ(i):1)+(glow?em.b*glow:0)
        }
      }
    }
    let last=0;
    function advance(action,time,damage){
      const phase=time*2*PI/1.2,move=action==='walk'?1:0;
      const attack=action==='attack',hurt=action==='hurt'?sin(PI*min(1,time/.75))*Math.exp(-time):0;
      const q=action==='death'?max(0,min(1,(time-.28)/1.13)):0,fall=q*q*(3-2*q);
      const cast=attack&&(eye||key==='treant')?sin(PI*time/2.4)**2:0;
      b.fall=fall;b.alive=fall===0;b.state=b.alive?'active':'dead';b.deadT=fall*PI/3;
      b.t=time;b.phase=b.ph=phase;b.castA=cast;b.casting=cast>.35;b.speed=move*2;
      const duration=crab?.45:.6;
      b.bite=attack&&!cast&&time>=.96&&time<=.96+duration?time-.96:-1;
      const u=b.bite/duration;
      const breath=sin(time*2*PI/5)*(1-fall)*(1-move);
      root.rotation.set(-hurt*.075,0,(crab?PI*fall:0)+hurt*.066,'YXZ');
      if(eye){
        b.eyeG.position.set(move*.22*sin(phase),2.1+.135*sin(phase*(move?1:.2))-1.46*fall,0);
        b.eyeG.rotation.set(.91*fall,move*.29*cos(phase),.14*sin(time*2))
      }else if(!crab){
        b.body.rotation.x=-fall*PI*.49;b.body.position.y=fall*.25*scale;
        b.legs.forEach(({h,k,sd,front},i)=>{
          const p=phase+(horse?((front?0:PI)+(sd>0?PI*.5:0)):i*PI);
          h.rotation.x=sin(p)*(horse?.6:.55)*move;k.rotation.x=max(0,(horse?1:-1)*cos(p))*(horse?.9:.8)*move
        });
        b.hips.position.y=(horse?1.15:.95)+(horse?.05:-.04)*Math.abs(sin(phase))*move+.007*breath;
        b.torso.rotation.y=sin(phase)*.12*move+.028*breath;
        b.torso.rotation.x=(horse?-.1:.08)+(u<0?0:horse?.4*sin(PI*u):u<.45?-.25*u/.45:.45*sin((u-.45)/.55*PI))-.15*cast-.02*breath;
        const [l,r]=b.arms,swing=sin(phase)*.4*move;
        l.sh.rotation.set(-swing-cast*2.6+.025*breath,0,-.15-cast*.3);l.el.rotation.x=-.3-cast*.4;
        // Ease back into guard after the native strike window ends.
        const v=attack&&time>=.96&&key!=='treant'?max(0,min(1,(time-.96-duration)/.52)):1;
        const recovery=v*v*(3-2*v);
        const a=u<0?swing*.6+.8-recovery:u<.45?-.2-2.6*u/.45:-2.8+3.6*min(1,(u-.45)/.2);
        r.sh.rotation.set(a-cast*2.4+.015*breath,0,.15+cast*.3);r.el.rotation.x=-.3-.2*recovery-cast*.3;
        r.hand.rotation.x=1.3;b.neck.rotation.x=-.1-cast*.3+.027*breath
      }
      kit.update(time,min(.075,max(0,time-last)),max(fall,damage));
      last=time;collect(hurt)
    }
    return {kind:key,normal:normals,pos,color,index:new Uint16Array(indices),advance,dispose:()=>kit.dispose()}
  }
  function demo(m,a,t,d){if(m.advance)m.advance(a,t,d);else DreadRig.demo(m,a,t,d)}
  return {make,demo}
})();
