// Only presentation lives here. Character.pose, orient, prediction, the
// camera and all combat/physics inputs have already run before this pass.
const playHD=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0);
 const original=renderWorld,drawDoll=dollRenderer.render,originalRefresh=refreshDoll;
 const origin=new V(),rotation=new Q(),inverse=new Q(),pool=new Map(),failed=new Map();
 const lens=new T.Frustum(),lensM=new T.Matrix4(),view=new T.Sphere(new V(),1.6);
 const cover=[],roots=[],active=new Set(),forms=['arachnid','djinn','rat-king','gorgon'];
 const stats={pending:0,builds:0,forges:0,errors:0,current:null,doll:null,reason:'waiting',players:0};
 let lastT=0,now=0;
 const timeStep=x=>Math.min(.083,Math.max(.001,x));
 function hide(o){if(o?.visible){cover.push(o);o.visible=false}}
 // Burnt, frozen or cloaked: the same model, drawn for this frame in one plain material and handed its own back afterwards.
 const fxMats={},swaps=[];let budget=0,frameN=0,spent=0;const SPARE=4.5;
 function fxMat(kind,skinned){
   const k=kind+(skinned?'s':'');
   return fxMats[k]||(fxMats[k]=new T.MeshStandardMaterial(kind==='char'?{color:0x17130f,roughness:.96,metalness:0,skinning:skinned}:
     kind==='ice'?{color:0xa8d8ff,roughness:.18,metalness:.1,emissive:0x16324a,skinning:skinned}:
     {color:0x9db2cc,transparent:true,opacity:.4,depthWrite:false,skinning:skinned}))
 }
 function tint(m,kind){m.root.traverse(o=>{if(o.isMesh&&o.material){swaps.push(o,o.material);o.material=fxMat(kind,!!o.isSkinnedMesh)}})}
 const bad=key=>{const t=failed.get(key);if(t===undefined)return false;if(now-t>6000){failed.delete(key);return false}return true};
 function restore(){
   for(let i=0;i<swaps.length;i+=2)swaps[i].material=swaps[i+1];swaps.length=0;
   for(const o of cover)o.visible=true;
   for(const m of roots)m.root.parent?.remove(m.root);
   cover.length=roots.length=0
 }
 // A blade crosses its whole arc in about a seventh of a second, which is only a handful of frames however fast the
 // machine is. Sweep a pale ribbon through the space the edge has just passed, curved between the frames that were
 // actually drawn, so the eye reads one stroke and not a few separate poses.
 const SMEAR={life:.14,max:20,sub:6,mat:null};
 function smearTip(w){
   if(w.userData.smearTip)return w.userData.smearTip;
   w.updateWorldMatrix(true,true);
   const inv=new T.Matrix4().copy(w.matrixWorld).invert(),rel=new T.Matrix4(),v=new T.Vector3();let y=0;
   w.traverse(o=>{
     const g=o.geometry;if(!g?.attributes?.position)return;
     if(!g.boundingBox)g.computeBoundingBox();
     const b=g.boundingBox;rel.multiplyMatrices(inv,o.matrixWorld);
     for(let i=0;i<8;i++){v.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).applyMatrix4(rel);if(v.y>y)y=v.y}
   });
   return w.userData.smearTip=y>.05?y:.6
 }
 function smearOff(e){if(e?.smear){e.smear.mesh.visible=false;e.smear.pts.length=0}}
 function smear(e,c){
   const swinging=c.combat.st==='strike'&&c.state==='active'&&c.wtype()==='melee';
   let s=e.smear;
   if(!s){
     if(!swinging)return;
     SMEAR.mat=SMEAR.mat||new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
       vertexShader:'attribute float fade;varying float vFade;void main(){vFade=fade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
       fragmentShader:'varying float vFade;void main(){gl_FragColor=vec4(1.0,0.98,0.94,vFade);}'});
     const n=(SMEAR.max-1)*SMEAR.sub+1,g=new T.BufferGeometry(),idx=[];
     g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*6),3));
     g.setAttribute('fade',new T.BufferAttribute(new Float32Array(n*2),1));
     for(let i=0;i<n-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
     g.setIndex(idx);
     const mesh=new T.Mesh(g,SMEAR.mat);mesh.frustumCulled=false;mesh.renderOrder=4;mesh.visible=false;
     s=e.smear={mesh,pts:[],b:new T.Vector3(),d:new T.Vector3()}
   }
   const t=now/1000,P=s.pts;
   if(swinging){
     const C=e.model.c,w=c.atkLeft&&C.offObj?.visible&&c.dualOff?.()?C.offObj:C.weaponObj;
     if(w?.visible){
       const y=smearTip(w);w.updateWorldMatrix(true,false);
       const b=new T.Vector3(0,y*.38,0).applyMatrix4(w.matrixWorld),tip=new T.Vector3(0,y,0).applyMatrix4(w.matrixWorld);
       if(P.length&&P[P.length-1].tip.distanceToSquared(tip)>9)P.length=0;   // teleported: do not draw a ribbon across the map
       P.push({b,tip,d:tip.clone().sub(b),t});if(P.length>SMEAR.max)P.shift()
     }
   }
   while(P.length&&t-P[0].t>SMEAR.life)P.shift();
   if(P.length<2){s.mesh.visible=false;return}
   if(s.mesh.parent!==c.scene)c.scene.add(s.mesh);
   const pos=s.mesh.geometry.attributes.position,col=s.mesh.geometry.attributes.fade;let n=0;
   const put=(A,B,f)=>{
     s.b.lerpVectors(A.b,B.b,f);
     const la=A.d.length(),lb=B.d.length();
     s.d.lerpVectors(A.d,B.d,f).setLength(la+(lb-la)*f);   // turn the edge about the hand, so the ribbon bows outward instead of cutting the corner
     const age=(t-(A.t+(B.t-A.t)*f))/SMEAR.life,a=Math.max(0,1-age)**1.6*.46;
     pos.setXYZ(n*2,s.b.x,s.b.y,s.b.z);pos.setXYZ(n*2+1,s.b.x+s.d.x,s.b.y+s.d.y,s.b.z+s.d.z);
     col.setX(n*2,0);col.setX(n*2+1,a);n++
   };
   for(let i=0;i<P.length-1;i++)for(let j=0;j<SMEAR.sub;j++)put(P[i],P[i+1],j/SMEAR.sub);
   put(P[P.length-2],P[P.length-1],1);
   pos.needsUpdate=col.needsUpdate=true;s.mesh.geometry.setDrawRange(0,(n-1)*6);s.mesh.visible=true
 }
 // A rig owns its meshes but can share finishes and textures with many others.
 // Count each use as it joins/leaves the pool, including detached hand props.
 // Releasing one outfit must not walk every other player in the scene.
 const users=new WeakMap(),spares=new Map();
 function resources(root,delta){
   const freed=delta<0?new Set():null;
   function visit(o){
     if(!o)return;
     const n=(users.get(o)||0)+delta;
     if(n>0)users.set(o,n);
     else{users.delete(o);freed.add(o)}
   }
   function material(m){
     if(!m)return;
     if(Array.isArray(m)){m.forEach(material);return}
     visit(m);
     visit(m.map);visit(m.normalMap);visit(m.roughnessMap);visit(m.alphaMap);visit(m.bumpMap);visit(m.emissiveMap)
   }
   root.traverse(o=>{
     if(o.isInstancedMesh)visit(o);
     visit(o.geometry);material(o.material);material(o.customDepthMaterial);material(o.customDistanceMaterial)
   });
   // Hand silhouettes created after registration belong to this rig alone.
   if(freed?.size){
     for(const o of Object.values(GEOS))freed.delete(o);
     for(const o of Object.values(MATS))freed.delete(o);
     for(const o of freed)o.dispose?.()
   }
 }
 function dropProps(pair){
   if(pair.weaponObj)resources(pair.weaponObj,-1);
   if(pair.offObj)resources(pair.offObj,-1)
 }
 function discard(e){
   if(e.smear){e.smear.mesh.parent?.remove(e.smear.mesh);e.smear.mesh.geometry.dispose()}
   const {root}=e.model;
   root.parent?.remove(root);
   resources(root,-1);
   for(const pair of e.props.values())dropProps(pair)
 }
 function release(key){
   const e=pool.get(key);
   if(e){pool.delete(key);discard(e)}
   for(const [other,owner] of spares)if(owner===key){spares.delete(other);discard(other)}
 }
 // Keep recent armor fits separate per wearer and per view. The entire
 // crowd shares two spare slots. Especially large sculpted forms get one
 // previous fit per local view. The title scene does not need any spares.
 function park(key,e){
   if(key!=='doll'&&key!==G.player&&!key.net){discard(e);return}
   smearOff(e);
   e.smear?.mesh.parent?.remove(e.smear.mesh);
   const local=key==='doll'||key===G.player;
   let room=local&&e.custom?1:2;
   for(const [other,owner] of [...spares].reverse()){
     if(local?owner!==key:owner==='doll'||owner===G.player)continue;
     if(--room<=0){spares.delete(other);discard(other)}
   }
   spares.set(e,key)
 }
 // The four sculpted forms bypass the humanoid hair/skin builder. Their
 // pigments use the same saved app.skin field in the world and the creator.
 // Studio materials are shared: clone only surfaces we are about to recolor.
 const pigments={
   djinn:new Map([[0x395dbe,1],[0x1f3474,.4]]),
   'rat-king':new Map([[0x584b48,1],[0x655450,1],[0x70605a,1.2],[0x948079,1.65],[0x302832,.36]]),
   gorgon:new Map([[0x65ac90,1],[0x408c75,.68],[0x20776b,.47],[0x317d6e,.51],[0x234644,.27]])
 };
 const silks={
   djinn:new Map([[0x81204c,1],[0x481d4e,.43]]),
   'rat-king':new Map([[0x871b35,1],[0x86152b,1],[0x510f22,.44],[0xa22032,1.35],[0x8f1735,.88]]),
   gorgon:new Map([[0x462759,.65],[0x7d416e,1]])
 };
 function pigment(model,id,value,dye){
   const spider=id==='arachnid',palette=pigments[id];
   if(!Number.isInteger(value)||(!spider&&!palette))return;
   const tint=new T.Color(value),recolored=new Map();
   function surface(mat){
     if(!mat?.color)return mat;
     if(recolored.has(mat))return recolored.get(mat);
     const cloth=Number.isInteger(dye)?silks[id]?.get(mat.color.getHex()):undefined;
     const strength=palette?.get(mat.color.getHex());
     if(strength==null&&cloth==null&&!spider)return mat;
     const copy=mat.clone();
     copy.customProgramCacheKey=mat.customProgramCacheKey;
     copy.onBeforeCompile=mat.onBeforeCompile;
     if(spider){
       // The coat uses per-vertex colour. A luminance-normalised filter keeps
       // the detailed blue undercoat visible even with a dark silk swatch.
       const peak=Math.max(tint.r,tint.g,tint.b,.001);
       copy.color.setRGB(.18+.98*tint.r/peak,.18+.98*tint.g/peak,.18+.98*tint.b/peak);
     }else if(cloth!=null)copy.color.setHex(dye).multiplyScalar(cloth);
     else copy.color.copy(tint).multiplyScalar(strength);
     recolored.set(mat,copy);
     return copy
   }
   model.root.traverse(o=>{
     if(!o.isMesh||!o.material||spider&&!o.geometry?.attributes?.strand)return;
     o.material=Array.isArray(o.material)?o.material.map(surface):surface(o.material)
   })
 }
 function make(data,skin){
   // The portrait builder uses Character to obtain its anatomy. Its temporary
   // character is never allowed to consume a gameplay ID or advance game time.
   const seq=CHAR_ID,time=G.time;
   try{
    const m=skin?Wardrobe.make(skin,data.gear):PlayLoadout.make(data);
    if(skin===data.id) pigment(m,skin,data.app.skin,data.app.dye);
    m.root.name='Studio '+m.id;
    prepare(m.root);
    stats.builds++;return m
   }finally{CHAR_ID=seq;G.time=time}
 }
 function prepare(root){
   PlaySurfaces.batch(root);
   root.traverse(o=>{if(o.isMesh){
     o.receiveShadow=true;
     if(o.material&&!o.material.transparent)o.castShadow=true
   }})
 }
 // Ordinary bodies use independent weapon sockets. Keep the fitted body,
 // hands, hair and clothing in place, even on the first use of a new tool.
 // Sculpted forms bind their props into their own anatomy during construction.
 function changeHands(key,e,data,id){
   const m=e.model,c=m.c,{main,off}=data.gear;
   let pair=e.props.get(id);
   if(pair)e.props.delete(id);
   else{
     const rep=StudioArmory.base(data.gear);
     pair={weaponObj:rep.main?c.handSocket(rep.main):null,offObj:rep.off?c.handSocket(rep.off):null};
     try{
       const rig={id:m.id,c:pair,gear:data.gear};
       StudioArmory.attach(rig);
       pair.gearFX=rig.gearFX;
       for(const o of [pair.weaponObj,pair.offObj])if(o)prepare(o)
     }catch(err){
       pair.weaponObj?.parent?.remove(pair.weaponObj);pair.offObj?.parent?.remove(pair.offObj);
       throw err
     }
     for(const o of [pair.weaponObj,pair.offObj])if(o)resources(o,1);
     stats.forges++
   }
   const {weaponObj,offObj}=c;
   weaponObj?.parent?.remove(weaponObj);offObj?.parent?.remove(offObj);
   e.props.set(e.id,{weaponObj,offObj,gearFX:m.gearFX});
   // Room for the hotbar locally, one alternate for each remote wearer.
   if(e.props.size>(key===G.player||key==='doll'?7:1)){
     const [old,unused]=e.props.entries().next().value;
     e.props.delete(old);dropProps(unused)
   }
   c.weaponObj=pair.weaponObj;c.offObj=pair.offObj;
   c.equip.main=main||null;c.equip.off=off||null;
   m.gear.main=main;m.gear.off=off;m.gearFX=pair.gearFX;
   m.fitProfile=m.contacts=m.liveString=null;
   // LabRig restores portrait transforms from object references. Never
   // restore a removed prop or record a posed wrist as the new rest pose.
   if(m.rest)m.rest=m.rest.filter(([o])=>o!==weaponObj&&o!==offObj);
   for(const o of [c.weaponObj,c.offObj])if(o){
     if(!o.parent)m.root.add(o);
     o.visible=true;
     if(m.rest)m.rest.push([o,new V(),new Q(),new V().setScalar(c.sc)])
   }
   smearOff(e);e.fit=null;e.id=id;e.fitted=false
 }
 function get(key,data,skin,wait){
   const id=(skin||'match')+':'+data.key,body=skin?id:data.body;
   if(key==='doll'&&pool.has(key)&&pool.get(key).wearer!==G.player)release(key);
   const prev=pool.get(key);
   if(prev?.id===id){prev.age=now;return prev}
   let e=prev?.body===body?prev:null;
   if(!e)for(const [saved,owner] of spares){
     if(key===owner&&saved.body===body){e=saved;break}
   }
   if(!e||e.id!==id&&!e.props.has(id)){
     if(wait&&budget<=0){stats.pending++;return null}
     budget--
   }
   if(e&&e.id!==id){
     try{changeHands(key,e,data,id)}
     catch(err){report(err);e=null}
   }
   if(!e){
     // A malformed item can be omitted without replacing the character.
     let m,valid=true;
     try{m=make(data,skin)}catch(err){
       report(err);valid=false;
       try{m=make({...data,quiver:false,gear:{...data.gear,main:'',off:''}},skin)}
       catch(err2){m=make({...data,quiver:false,chest2:'',legs2:'',gear:Object.fromEntries(Object.keys(data.gear).map(k=>[k,'']))},skin)}
     }
     resources(m.root,1);
     e={id,body:valid?body:null,model:m,props:new Map(),custom:!!skin};
     if(key==='doll')e.wearer=G.player
   }
   if(prev!==e){
     spares.delete(e);
     e.clip=prev?.clip||'idle';e.phase=prev?.phase||0;e.wait=0;e.fitted=false;
     pool.set(key,e);
     if(prev)park(key,prev)
   }
   e.age=now;return e
 }
 // Character creation uses the same wardrobe as inventory, with an
 // isolated pose clock. It never consumes a gameplay character ID.
 function createRaceModel(id,app={}){
   const v=PlayLoadout.read({race:id,isPlayer:true,app,equip:{}});
   if(!v)throw Error('Unavailable character model: '+id);
   const owner={},e=get(owner,v,forms.includes(id)?id:null);
   e.age=Infinity;
   const m=e.model;
   return {
     root:m.root,
     sample(clip,phase,dt){
       const time=G.time,seq=CHAR_ID;
       try{LabRig.sample(m,clip,phase,{},dt)}
       finally{G.time=time;CHAR_ID=seq}
     },
     release(){release(owner)}
   }
 }
 function point(to,from){return to.copy(from).sub(origin).applyQuaternion(inverse)}
 // When the tip would drag from a hip or shoulder, sling the full weapon
 // across the back, centering the actual shaft and head between the shoulders.
 const slingAxis=new V(),slingTip=new V();
 function sling(c,o,off,shield){
   const {handle,tip}=o.userData,H=SH.HANDLES[handle];
   if(!H||tip<=(off||SH.isKnife(o.userData.forge) ? .74 : 1.42))return false;
   slingAxis.copy(c._tu).multiplyScalar(.575).addScaledVector(c._rT,off?-.818:.818).normalize();
   o.position.addVectors(c.joints.shL,c.joints.shR).multiplyScalar(.5)
     .addScaledVector(c._fT,-(off?.32:shield?.27:.18)*c.sc)
     .addScaledVector(c._tu,-.20*c.sc)
     .addScaledVector(slingAxis,.5*(H.length-H.socket-tip)*c.sc);
   orientTo(o,o.position,slingTip.copy(o.position).add(slingAxis),c._fT);
   return true
 }
 function segment(a,b){
   point(a.position,b.position);a.quaternion.copy(inverse).multiply(b.quaternion);
   a.scale.copy(b.scale);a.visible=b.visible
 }
 function local(a,b){a.position.copy(b.position);a.quaternion.copy(b.quaternion);a.scale.copy(b.scale)}
 function syncHorse(a,b){
   segment(a.root,b.root);a.root.updateMatrix();
   local(a.body,b.body);
   for(let i=0;i<b.legs.length;i++)for(const k of ['up','lo','hoof'])local(a.legs[i][k],b.legs[i][k])
 }
 function clock(e,c,dt){
   const speed=Math.hypot(c.vel.x,c.vel.z),combat=c.combat,st=combat.st;
   const progress=Math.max(0,Math.min(1,combat.t/Math.max(combat.dur,.01)));
   const walk=speed>.18&&!c.mountC&&!c.sleeping;
   let clip=walk?(speed>=4.5?'run':'walk'):'idle',phase;
   if(st==='windup'||st==='strike'||st==='recover'){
     clip='attack';phase=st==='windup'?.29*progress:st==='strike'?.29+progress*.4:.69+.31*progress
   }else if(st==='block')clip='guard';
   else if(c.drawing){clip='attack';phase=.29+.28*(c.drawAmt||0)}
   else if(c.castT>0)clip='cast';
   else if(c.airY>.06&&!c.mountC)clip='jump';
   if(e.clip!==clip)e.phase=0;
   e.clip=clip;
   const moving=clip==='walk'||clip==='run',m=e.model;
   const stride=m.spider?Skitter.distance(clip):m.id==='gorgon'?GorgonCoil.distance(clip):m.c.horse?.studioStride?.(clip==='run')||m.strideDistance;
   e.phase=phase??((e.phase+dt*(moving?speed/(stride||(clip==='run'?3.3:1.9)):1/Creatures.info(m.id,clip).seconds))%1)
 }
 function follow(e,source,dt,yaw,resetCloth){
   const {model:m,phase,clip}=e,c=m.c;
   c.pos.set(0,0,0);c.vel.copy(source.vel).applyQuaternion(inverse);
   c.yaw=0;c.faceYaw=source.faceYaw-yaw;c.phase=source.phase;
   for(const k of ['_f','_tu','_fT','_rT','bladeDir','aimDirW','bowUp'])c[k].copy(source[k]).applyQuaternion(inverse);
   for(const k of JOINTS){
    point(c.joints[k],source.joints[k]);
    if(c.drawJ!==c.joints)point(c.drawJ[k],source.drawJ[k])
   }
   // The old body stops moving the joints of a limb that has been cut off: they stay where the cut happened while
   // the owner runs on, and anything fitted between the stump and those joints (arm, hand, sleeve) would stretch
   // across the field. Fold every lost joint in to its stump.
   // Belt and braces: no joint of a person is ever metres from their own hips. One that is has been left behind somewhere.
   for(const J of c.drawJ!==c.joints?[c.joints,c.drawJ]:[c.joints])for(const k of JOINTS)if(J[k].distanceToSquared(J.pelvis)>12*c.sc*c.sc)J[k].copy(J.pelvis);
   if(source.missing.size)for(const piece of source.missing){
    const P=PIECES[piece];if(!P)continue;
    let n=0;for(const j of P.j){n++;for(const J of c.drawJ!==c.joints?[c.joints,c.drawJ]:[c.joints]){J[j].copy(J[P.cut]);J[j].y-=.015*n}}
   }
   if(c.horse&&source.horse)syncHorse(c.horse,source.horse);
   // Some studio cosmetics add secondary motion. Apply them before copying
   // native segments so that even the centaur's saddle never drives the avatar.
   m.animate?.(phase,clip);
   // A severed part has no segment on the source body any more: hide the model's own.
   // The model keeps its own copy of a lost limb, hidden, and the weapon and shoulder work still reads it (the shoulder
   // line runs through both upper arms). Left alone it was nudged a little every frame and wandered off, dragging a
   // two-handed weapon and the arm holding it out across the field. Pin every lost part to its stump, every frame.
   for(const k in c.segs){
    const o=c.segs[k];
    if(source.segs[k]){segment(o,source.segs[k]);continue}
    o.visible=false;
    let cut=null;for(const piece of source.missing){const P=PIECES[piece];if(P?.s.includes(k)&&(!cut||PIECES[piece].sub.length))cut=P.cut}
    const at=cut&&c.joints[cut];
    if(at){o.position.copy(at);o.quaternion.copy(c.segs.torso.quaternion)}
   }
   for(const k of ['weaponObj','offObj']){
    const a=c[k],b=source[k];
    if(!a)continue;
    if(!b){a.visible=false;continue}
    segment(a,b);
    // When an arm is cut off the old body stops carrying what that arm held (or what it steadied, for a two-handed
    // weapon): the thing hangs in the air where the cut happened. The model then reached for it, and its remaining arm
    // stretched across the field the farther its owner ran. Nothing is ever held farther off than an arm can reach.
    if(a.position.distanceToSquared(c.joints.neck)>2.9*c.sc*c.sc){
      const side=k==='offObj'?'L':'R';
      if(source.missing.has('arm'+side)||source.missing.has('fore'+side)){a.visible=false;continue}
      a.position.copy(c.joints['ha'+side])
    }
    const stowed=source.armed===false||source.working||source.banding||source.rope!=null;
    const slung=stowed&&sling(c,a,k==='offObj',source.offDef?.shield);
    if(stowed&&(m.gear.back||m.gear.torso)){
      const id=source.equip.main;
      const onBack=slung||(k==='offObj'?source.offDef?.shield:
        !['torch','flintlock_pistol'].includes(id)&&!SH.isKnife(id)&&source.mainDef?.wtype!=='wand');
      if(onBack){
        const pack=['satchel','backpack','explorer_pack'].includes(m.gear.back);
        const offset=pack?.214:m.gear.back?.097:.047;
        a.position.addScaledVector(c._fT,-offset*c.sc)
      }
    }
    if(k==='weaponObj'){
      a.userData.setDraw?.(!stowed&&source.drawing?source.drawAmt:0);
      a.userData.setLoaded?.(!stowed&&source.loaded)
    }
   }
   m.stridePhase=phase;
   PlayGrips.pose(m,source,clip,phase,dt);
   if(source.missing.size)for(const k in c.segs)if(!source.segs[k])c.segs[k].visible=false;
   HDKit.poseArmor(m);m.root.updateMatrixWorld(true);m.fitArmor?.();
   if(m.gear.legs||m.gear.feet)LowerGear.pose(m);
   m.tailMotion?.(clip,phase,dt);m.cloth?.(clip,phase,resetCloth?0:Math.min(dt,.1))
 }
 function matches(c){
   if(!c||c.gone||!c.drawJ||!c.segs?.torso?.parent||!c.segs.torso.visible)return 'unavailable';
   if(c.fow||(c.hiddenFx&&c!==G.player))return 'stealth';
   return ''
 }
 function expose(e,source,target,custom){
   const m=e.model;
   roots.push(m);target.add(m.root);
   if(custom&&source.carry&&m.c.weaponObj)m.c.weaponObj.visible=false
 }
 // Use apparent size at a reference viewport height so resolution changes
 // don't change the grip. Separate enter/leave thresholds avoid flicker
 // during camera shake or when two players circle one another.
 function handDetail(e,c){
   const hands=e.model.hands;
   if(!hands||c.preview||c.scene!==scene)return;
   const a=camera.matrixWorldInverse.elements;
   const depth=-(a[2]*origin.x+a[6]*(origin.y+1)+a[10]*origin.z+a[14]);
   const size=camera.projectionMatrix.elements[5]*540*(c.sc||1)/Math.max(.01,depth);
   const level=size>(e.detail===0?120:136)?0:size<(e.detail===2?65:58)?2:1;
   if(level===e.detail)return;
   e.detail=level;
   for(const hand of Object.values(hands))PlayHandDetail.set(hand,level)
 }
 // Give the short striking arc first use of spare animation time.
 function cadence(e,c){
   if(e.near&&(e.custom||c.attackCue||c.focusPose?.active||c.combat.st==='strike'))return 1;
   return e.near?2:e.far?6:3
 }
 function avatar(c,dt,self,spare,onDeck){
   const reason=matches(c);if(reason){if(self)stats.reason=reason;return}
   const v=PlayLoadout.read(c);if(!v||bad(v.key)){if(self)stats.reason='unmatched appearance';return}
   const skin=forms.includes(c.race)?c.race:null;
   try{
     const e=get(c,v,skin,!self);
     // Too many new faces in one frame: this one is dressed on the next. Until then it is simply not drawn.
     if(!e)return;
     const m=e.model;
     active.add(c);
     {const d2=self?0:c.pos.distanceToSquared(G.player?.pos||c.pos);e.near=d2<81;e.far=d2>900}
     // The predictor steers from the hull centre. Simulate clothing at the
     // actual seat so turning the cursor cannot swing the pins around the ship.
     const boat=!e.custom&&!c.horse&&c.mountC?.D?.boat&&!c.mountC.gone?c.mountC:null;
     const seat=boat&&globalThis.PlayEnvironment?.crew?.frame(c);
     let yaw=c.yaw;
     if(seat?.helm){
       origin.copy(seat.base);
       if(!c.seat&&c.armed===false)yaw=Math.atan2(seat.s,seat.co);
     }else if(boat){
       // Reduced water uses the native saddle, with no wave frame.
       origin.copy(c.drawJ.pelvis);
       origin.y-=SH.BOATS[boat.sp].deck ? .95 : .44;
     }else origin.set(c.pos.x,c.gyS||0,c.pos.z);
     rotation.setFromAxisAngle(up,yaw);inverse.copy(rotation).invert();
     // Refit on boarding or release, even if a remote pose would otherwise
     // be reused. Cloth in the old coordinates must not carry velocity across.
     const anchor=seat||boat,changed=anchor!==(e.anchor??null);
     // Accumulate elapsed motion between remote fits. The local player
     // always fits immediately. Custom rigs share the same time budget.
     const step=c.frozen>0?0:dt;
     e.wait=(e.wait||0)+step;
     const age=frameN-(e.posed??-99),every=cadence(e,c);
     if(self||changed||!e.fitted||c.preview||c.scene!==scene||(age>=every&&spare!==false)||age>=every*5){
       const t0=performance.now();
       m.root.position.setScalar(0);m.root.quaternion.identity();m.root.scale.setScalar(1);m.root.updateMatrixWorld(true);
       handDetail(e,c);
       clock(e,c,e.wait);
       if(e.custom){
         PlayRaceMotion.pose(m,c,e.clip,e.phase,Math.min(.1,e.wait),!e.fitted);
         if(c.race==='arachnid')m.root.scale.multiplyScalar(.72)
       }else follow(e,c,e.wait,yaw,changed);
       e.anchor=anchor;
       e.fitted=true;e.wait=0;e.posed=frameN;
       (e.rest=e.rest||{p:new V(),q:new Q(),s:new V()}).p.copy(m.root.position);e.rest.q.copy(m.root.quaternion);e.rest.s.copy(m.root.scale);
       if(!self){spent+=performance.now()-t0;stats.posed++}
     }else{m.root.position.copy(e.rest.p);m.root.quaternion.copy(e.rest.q);m.root.scale.copy(e.rest.s)}
     if(e.custom){
       origin.y+=c.airY||0;
       if(c.mountC)origin.y=c.drawJ.pelvis.y-.86
     }else if(c.missing.size)for(const side of ['L','R'])if(c.missing.has('arm'+side)||c.missing.has('fore'+side)){hide(m.hands?.[side]?.root);hide(m.c['palm'+side])}
     m.root.position.applyQuaternion(rotation).add(origin);m.root.quaternion.premultiply(rotation);
     globalThis.PlayEnvironment?.crew?.fit(m.root,c,e.custom);
     // Keep emitters on the fitted prop after the crew and race transforms.
     const tool=m.c.weaponObj;
     if(c.focusPose&&tool?.visible&&tool.userData.focusTip){
       const tip=c.focusTip??=new V();
       tool.updateWorldMatrix(true,false);
       tool.localToWorld(tip.copy(tool.userData.focusTip))
     }else if(c.focusTip)c.focusTip=null;
     if(c.pourUntil>G.time&&tool?.visible&&tool.userData.spout){
       const tip=c.pourSpout??=new V();
       tool.updateWorldMatrix(true,false);
       tool.localToWorld(tip.fromArray(tool.userData.spout))
     }else if(c.pourSpout)c.pourSpout=null;
     if(!e.custom)smear(e,c);
     expose(e,c,c.scene,e.custom);stats.players++;
     if(c.charred)tint(m,'char');else if(c.frozen>0)tint(m,'ice');else if(c.hiddenFx)tint(m,'ghost');
     if(!e.far&&!onDeck&&c.scene===scene&&!c.preview)globalThis.PlayLighting?.contactPose?.(c,m);
     if(self){stats.current=m.id;stats.reason=''}
   }catch(err){failed.set(v.key,now);release(c);report(err);if(self)stats.reason='fit failed'}
 }
 function report(err){
   stats.errors++;console.error('Studio model fallback',err?.stack||err)
 }
 // The server keeps placement secret. Only the caster sees the confirmation
 // when their own cooldown starts. Everyone sees the silk when the web trips.
 const originalYou=Abil.onYou;
 Abil.onYou=function(m){
   const before=this.slots?.[1],after=m.ab?.[1];
   const result=originalYou.call(this,m);
   if(after?.[0]==='web_snare'&&before?.[0]===after[0]&&G.player?.race==='arachnid'&&
      after[1]>SH.ABIL.web_snare.cd-1&&after[1]-before[1]>1){
     this.fx({k:'abil',id:Net.myId,a:'web_snare'})
   }
   return result
 };
 const originalFX=Abil.fx;
 Abil.fx=function(e){
   if(PlayRaceFX.event(e)){
     PlayRaceMotion.cast?.(Net.chars.get(e.id)?.c || (e.id===Net.myId?G.player:null),e.a);
     return
   }
   return originalFX.call(this,e)
 };
 function world(){
   const dt=timeStep(G.time-lastT);lastT=G.time;now=performance.now();
   stats.players=0;stats.current=null;stats.reason='waiting';stats.pending=0;active.clear();budget=Preload.entering?6:3;frameN++;spent=0;stats.posed=0;
   try{camera.updateMatrixWorld();lens.setFromProjectionMatrix(lensM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))}catch{}
   try{
     const p=G.player;
     PlayRaceFX.update(dt);
     if(p&&!p.gone){
      const t0=performance.now();
      avatar(p,dt,true);
      const t1=performance.now();stats.selfMs=(stats.selfMs||0)*.95+(t1-t0)*.05;
      // Cull before fitting any race. Prioritize nearby players in crowds.
      const nearby=[];
      for(const e of Net.chars.values()){
       const c=e.c;
       if(c===p||e.asleep||!(c instanceof Character))continue;
       view.center.set(c.pos.x,(c.gyS||0)+1,c.pos.z);
       view.radius=forms.includes(c.race)||c.horse?3.5:1.6;
       if(!lens.intersectsSphere(view)){
         const previous=pool.get(c);
         if(previous){previous.age=now;smearOff(previous)}
         continue
       }
       if(globalThis.PlayMonsters?.owns?.(c,e.look))continue;
       const d=c.pos.distanceToSquared(p.pos);
       nearby.push({d:e.look?.kind==='player'?d*.25:d,c,onDeck:e.dkS||e.dk})
      }
      nearby.sort((a,b)=>a.d-b.d);nearby.length=Math.min(nearby.length,70);
      // Whoever has waited longest for a fresh pose, for how near they are, goes first. At least two are posed every frame.
      for(const n of nearby){const pe=pool.get(n.c);n.due=pe?.fitted?(frameN-(pe.posed??-99))/cadence(pe,n.c):99}
      nearby.sort((a,b)=>b.due-a.due);
      for(const {c,onDeck} of nearby)avatar(c,dt,false,spent<SPARE||stats.posed<2,onDeck);
      stats.othersMs=(stats.othersMs||0)*.95+(performance.now()-t1)*.05;stats.others=nearby.length;stats.posedAvg=(stats.posedAvg||0)*.95+stats.posed*.05
     }
     // Closing the bag for a few seconds must not destroy its shaders.
     // The portrait belongs to this character until logout or replacement.
     for(const [k,e] of pool)if(!active.has(k)){
       smearOff(e);
       if(k==='doll'?e.wearer!==p||!p||p.gone:k.gone||now-e.age>4200)release(k)
     }
   }catch(err){restore();report(err)}
   const deck=globalThis.PlayEnvironment?.crew;
   try{deck?.begin();return original()}finally{deck?.end();restore()}
 }
 // In this multiplayer client Net.app can remain empty while the player's
 // appearance is already on G.player. Fill only the portrait's standby rig.
 let standbyKey='';
 function portrait(){
   const p=G.player,y=Net.you;
   if(Net.app||!y||!p){standbyKey='';return originalRefresh()}
   const key=JSON.stringify([Net.myId,p.race,p.wolf,p.app,y.equip,y.missing]);
   if(dollChar&&standbyKey===key)return;
   const seq=CHAR_ID,time=G.time,yaw=dollChar?dollChar.yaw:.4;
   try{
     const actor=new Character({scene:dollScene,preview:true,team:'player',name:'doll',isPlayer:true,
       pos:new V(),yaw,equip:{...y.equip},race:p.race,wolf:p.wolf,...p.app});
     if(actor.body.horse){actor.makeHorse();actor.rebuild()}
     if(y.missing?.length){actor.missing=new Set(y.missing);actor.rebuild()}
     actor.combatT=1e9;actor.snap();
     dollChar?.dispose();dollChar=actor;standbyKey=key
   }catch(err){report(err);return originalRefresh()}finally{CHAR_ID=seq;G.time=time}
 }
 function inventory(view,cam){
   const custom=forms.includes(G.player?.race);
   if(view!==dollScene||!dollChar||!G.player)return drawDoll.apply(this,arguments);
   stats.doll=null;
   try{
    const p=G.player,v=PlayLoadout.read({race:p.race,wolf:p.wolf,app:p.app,isPlayer:true,equip:dollChar.equip});
    if(v&&!bad(v.key)){
      const skin=custom?p.race:null;
      const e=get('doll',v,skin),m=e.model;
      m.root.position.setScalar(0);m.root.rotation.set(0,0,0);m.root.updateMatrixWorld(true);
      LabRig.sample(m,'idle',(G.time*.25)%1,{},.016);
      if(!custom)for(const piece of dollChar.missing){for(const k of PIECES[piece]?.s||[])hide(m.c.segs[k]);if(/^(arm|fore)/.test(piece)){hide(m.hands?.[piece.slice(-1)]?.root);hide(m.c['palm'+piece.slice(-1)])}}
      // Fit the rotating preview to the bag's 248 x 380 view, independent
      // from the gameplay camera and the player's actual world position.
      if(!e.fit){
       const box=new T.Box3().setFromObject(m.root),size=box.getSize(new V());
       const wide=Math.hypot(size.x,size.z);
       e.fit={scale:Math.min(1,1.96/size.y,1.53/Math.max(wide,.01)),y:(box.max.y+box.min.y)*.5}
      }
      const scale=e.fit.scale;m.root.scale.setScalar(scale);
      m.root.rotation.y=dollChar.yaw;m.root.position.y=.86-e.fit.y*scale;
      expose(e,dollChar,dollScene,e.custom);stats.doll=m.id
    }
   }catch(err){restore();release('doll');report(err)}
   try{return drawDoll.apply(this,arguments)}finally{restore();const m=pool.get('doll')?.model;if(m)m.root.scale.setScalar(1)}
 }
 PlayStride.syncSteps((s,t)=>t===lastT&&active.has(s));
 // Copy fitted armour and hands onto the detached segment.
 const sever0=Character.prototype.sever;
 Character.prototype.sever=function(piece){
   const e=pool.get(this),before=G.gibs.length,ok=sever0.apply(this,arguments);
   try{
     if(ok&&e&&!e.custom&&G.gibs.length>before){
       const gib=G.gibs[G.gibs.length-1],S=e.model.c.segs;let swapped=false;
       e.model.root.updateMatrixWorld(true);
       for(const k in gib.segs){
         const src=S[k];if(!src)continue;
         const copy=src.clone(true);copy.visible=true;
         const side=k.slice(-1),hand=k.startsWith('fArm')&&e.model.hands?.[side]?.root;
         if(hand&&!hand.isSkinnedMesh){
           const h=hand.clone(true),rel=new T.Matrix4().copy(src.matrixWorld).invert().multiply(hand.matrixWorld);
           rel.decompose(h.position,h.quaternion,h.scale);h.visible=true;copy.add(h)
         }
         this.scene.remove(gib.segs[k]);
         this.scene.add(copy);gib.segs[k]=copy;swapped=true
       }
       // the copies share the model's geometry: take them off the scene when the gib goes, but free nothing
       if(swapped)gib.dispose=function(){for(const k in this.segs)this.scene.remove(this.segs[k]);this.segs={}}
     }
   }catch(err){report(err)}
   return ok
 };
 // Draw a few posed characters of some other scene with the Studio models (the title card). An armless one keeps its body and loses the arms.
 function stage(list,dt,draw){
   now=performance.now();budget=list.length;
   try{
     for(const it of list){
       avatar(it.c,dt,false);
       const e=pool.get(it.c);
       if(e&&it.armless){
         const C=e.model.c,S=C.segs;
         for(const o of [S.uArmL,S.fArmL,S.uArmR,S.fArmR,C.palmL,C.palmR])hide(o);
         e.model.root.traverse(o=>{if(/arm|hand|palm|finger|wrist|sleeve|glove|bracer/i.test(o.name||''))hide(o)})
       }
     }
     return draw()
   }finally{restore()}
 }
 renderWorld=world;refreshDoll=portrait;dollRenderer.render=inventory;
 // For the checks: can this look be dressed, and with what was it dressed?
 function probe(look){
   const seq=CHAR_ID,time=G.time;
   try{
     const v=PlayLoadout.read(look);if(!v)return 'no model';
     let step='full';
     try{make(v,null)}catch(err){step='no weapon: '+String(err?.message).slice(0,50);
       try{make({...v,quiver:false,gear:{...v.gear,main:'',off:''}},null)}catch(err2){step='bare body: '+String(err2?.message).slice(0,50);
         make({...v,quiver:false,chest2:'',legs2:'',gear:Object.fromEntries(Object.keys(v.gear).map(k=>[k,'']))},null)}}
     const eq=look.equip||{},dropped=[];
     for(const k of ['head','chest','hands','legs','feet','back'])if(eq[k]&&!Object.values(v.gear).includes(eq[k]))dropped.push(eq[k]);
     if(eq.main&&v.gear.main!==eq.main)dropped.push(eq.main);if(eq.off&&v.gear.off!==eq.off&&!ITEMS[eq.main]?.twoH)dropped.push(eq.off);
     return step+(dropped.length?' (left off: '+dropped+')':'')
   }catch(err){return 'FAILED '+String(err?.message).slice(0,60)}finally{CHAR_ID=seq;G.time=time}
 }
 // For the checks: how far does anything drawn on each model reach from its owner, and which part reaches farthest?
 function extent(){
   const out=[],v=new V(),box=new T.Box3();
   for(const [k,e] of pool){
     if(k==='doll'||!k.pos)continue;
     let far=0,what='';e.model.root.updateMatrixWorld(true);
     e.model.root.traverse(o=>{
       if(!o.isMesh||!o.geometry)return;
       for(let q=o;q;q=q.parent)if(!q.visible)return;
       if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
       box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
       for(const c of [box.min,box.max]){const d=Math.hypot(c.x-k.pos.x,c.z-k.pos.z);if(d>far){far=d;what='';for(let q=o;q&&q!==e.model.root.parent;q=q.parent)what+=(q.name||q.type)+'['+q.position.length().toFixed(1)+(q.isSkinnedMesh?',skinned':'')+'] < ';const bb=o.geometry.boundingBox;what+=' geometry box '+bb.min.length().toFixed(1)+'/'+bb.max.length().toFixed(1)}}
     });
     out.push({name:k.name,far:+far.toFixed(2),inView:active.has(k),state:k.state,what})
   }
   return out
 }
 return Object.freeze({status:()=>({...stats,spares:spares.size}),buildWeapon:id=>PlayForge.build(new T.Group(),id),
   buildWearable:PlayWearables.build,createRaceModel,stage,probe,extent})
})();
Object.defineProperty(globalThis,'PlayHD',{value:playHD});

