// Only presentation lives here. Character.pose, orient, prediction, the
// camera and all combat/physics inputs have already run before this pass.
const playHD=(()=>{
 const T=THREE,V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0);
 const original=renderWorld,drawDoll=dollRenderer.render,originalRefresh=refreshDoll;
 const origin=new V(),rotation=new Q(),inverse=new Q(),pool=new Map(),failed=new Map();
 const lens=new T.Frustum(),lensM=new T.Matrix4(),view=new T.Sphere(new V(),1.6);
 const cover=[],roots=[],active=new Set(),forms=['arachnid','djinn','rat-king','gorgon'];
 // A saved Studio outfit is an explicit, local appearance override. Never
 // replace the active weapon with a different class, or create a server item.
 const outfit=preference?.outfit;
 function applyLook(v){
   if(!outfit||!v)return;
   for(const k of Slots.slots){
     if(Slots.choices[k].some(x=>x.id===outfit[k]))v.gear[k]=outfit[k]
   }
   const catalog=StudioArmory.catalog(v.id),base=StudioArmory.base(outfit);
   for(const k of ['main','off']){
     if(v.gear[k]&&base[k]===v.gear[k]&&catalog[k].some(x=>x.id===outfit[k]))v.gear[k]=outfit[k]
   }
 }
 const stats={preference:outfit?'outfit':preference,enabled:preference!=='classic',builds:0,errors:0,current:null,doll:null,reason:'waiting',players:0};
 let lastT=0,now=0,notice;
 const timeStep=x=>Math.min(.083,Math.max(.001,x));
 const originalMeshes=a=>Object.values(a.segs).concat([a.horse?.root,a.weaponObj,a.offObj,a.cape?.mesh]);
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
 function release(key){
   const entry=pool.get(key);if(!entry)return;
   pool.delete(key);
   if(entry.smear){entry.smear.mesh.parent?.remove(entry.smear.mesh);entry.smear.mesh.geometry.dispose()}
   const {root}=entry.model;
   root.parent?.remove(root);
   const resources=new Set(),common=new Set([...Object.values(GEOS),...Object.values(MATS)]);
   const collect=(object,fn)=>object.traverse(n=>{
     if(n.geometry)fn(n.geometry);
     for(const mat of [n.material,n.customDepthMaterial,n.customDistanceMaterial].flat())if(mat){
       fn(mat);for(const t of [mat.map,mat.normalMap,mat.roughnessMap,mat.alphaMap,mat.bumpMap,mat.emissiveMap])if(t)fn(t)
     }
   });
   collect(root,o=>resources.add(o));
   for(const e of pool.values())collect(e.model.root,o=>resources.delete(o));
   for(const o of resources)if(!common.has(o))o.dispose?.()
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
    m.root.traverse(o=>{if(o.isMesh){
      o.receiveShadow=true;
      if(o.material && !o.material.transparent)o.castShadow=true
    }});
    stats.builds++;return m
   }finally{CHAR_ID=seq;G.time=time}
 }
 function get(key,data,skin,wait){
   const id=(skin||'match')+':'+data.key;
   let e=pool.get(key);
   if(e?.id!==id){
    if(wait&&budget<=0)return null;budget--;
    // If the full outfit cannot be built, build it without what is in the hands (the old weapon model stays in view),
    // and failing that the bare body. A person is never handed back to the old blocky model over a piece of kit.
    let m;
    try{m=make(data,skin)}catch(err){
      report(err);
      try{m=make({...data,quiver:false,gear:{...data.gear,main:'',off:''}},skin)}
      catch(err2){m=make({...data,quiver:false,chest2:'',legs2:'',gear:Object.fromEntries(Object.keys(data.gear).map(k=>[k,'']))},skin)}
    }
    if(e)release(key);
    e={id,model:m,clip:'idle',phase:0,age:now,custom:!!skin};
    pool.set(key,e)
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
 function follow(e,source,dt){
   const {model:m,phase,clip}=e,c=m.c;
   c.pos.set(0,0,0);c.vel.copy(source.vel).applyQuaternion(inverse);
   c.yaw=0;c.faceYaw=source.faceYaw-source.yaw;c.phase=source.phase;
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
    const stowed=source.armed===false||source.working||source.banding;
    if(stowed&&(m.gear.back||m.gear.torso)){
      const id=source.equip.main;
      const onBack=k==='offObj'?source.offDef?.shield:
        !['torch','flintlock_pistol'].includes(id)&&!SH.isKnife(id)&&source.mainDef?.wtype!=='wand';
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
   e.fitted=true;
   HDKit.poseArmor(m);m.root.updateMatrixWorld(true);m.fitArmor?.();
   if(m.gear.legs||m.gear.feet)LowerGear.pose(m);
   m.tailMotion?.(clip,phase,dt);m.cloth?.(clip,phase,Math.min(dt,.1))
 }
 function matches(c){
   if(!c||c.gone||!c.drawJ||!c.segs?.torso?.parent||!c.segs.torso.visible)return 'unavailable';
   if(c.fow||(c.hiddenFx&&c!==G.player))return 'stealth';   /* unseen: the old body is hidden too, so nothing is drawn at all */
   // A body that is knocked flying, cut up or dead keeps its Studio model: the model follows the same
   // bones the old body does, and a severed part is hidden on both. Nobody swaps bodies when they fall.
   return ''
 }
 function expose(e,source,target,hdOnly){
   const m=e.model;
   for(const o of originalMeshes(source)){
    if(!o)continue;
    if(!hdOnly&&o===source.weaponObj&&!m.c.weaponObj)continue;
    if(!hdOnly&&o===source.offObj&&!m.c.offObj&&!m.c.focus)continue;
    hide(o)
   }
   roots.push(m);target.add(m.root);
   if(hdOnly&&source.carry&&m.c.weaponObj)m.c.weaponObj.visible=false
 }
 function avatar(c,dt,self,spare){
   const reason=matches(c);if(reason){if(self)stats.reason=reason;return}
   const v=PlayLoadout.read(c);if(!v||bad(v.key)){if(self)stats.reason='unmatched appearance';return}
   if(self)applyLook(v);
   const skin=forms.includes(c.race)?c.race:self&&stats.enabled&&!c.wolf&&forms.includes(preference)?preference:null;
   try{
     const e=get(c,v,skin,!self);
     // Too many new faces in one frame: this one is dressed on the next. Until then it is simply not drawn.
     if(!e){for(const o of originalMeshes(c))hide(o);return}
     const m=e.model;
     active.add(c);
     // Off screen there is nothing to dress: keep the model (so it need not be rebuilt) and leave it be.
     if(!self&&!e.custom){view.center.set(c.pos.x,(c.gyS||0)+1,c.pos.z);if(!lens.intersectsSphere(view)){smearOff(e);return}}
     {const d2=self?0:c.pos.distanceToSquared(G.player?.pos||c.pos);e.near=d2<81;e.far=d2>900}
     origin.set(c.pos.x,c.gyS||0,c.pos.z);rotation.setFromAxisAngle(up,c.yaw);inverse.copy(rotation).invert();
     // Posing a model (hands solving to the weapon, armour bending at the joints, cloth) is the dear part: a few
     // milliseconds a person. You are posed every frame. Everyone else is posed in turn, the nearest most often, for as
     // long as this frame can spare, and on the frames between they are drawn in the pose they last struck, carried
     // along with their body. A crowd then costs the same as a handful, and the picture keeps its frame rate.
     const step=c.frozen>0?0:dt;
     if(e.custom){
       m.root.position.setScalar(0);m.root.quaternion.identity();m.root.scale.setScalar(1);m.root.updateMatrixWorld(true);
       clock(e,c,step);
       PlayRaceMotion.pose(m,c,e.clip,e.phase,dt);
       if(c.race==='arachnid')m.root.scale.multiplyScalar(.72);   // the spider folk stood far too large beside everyone else
       origin.y+=c.airY||0;
       if(c.mountC)origin.y=c.drawJ.pelvis.y-.86;
     }else{
       e.wait=(e.wait||0)+step;
       const every=e.near?2:e.far?6:3,age=frameN-(e.posed??-99);
       if(self||!e.fitted||(age>=every&&spare!==false)||age>=every*5){
         const t0=performance.now();
         m.root.position.setScalar(0);m.root.quaternion.identity();m.root.scale.setScalar(1);m.root.updateMatrixWorld(true);
         clock(e,c,e.wait);follow(e,c,e.wait);e.wait=0;e.posed=frameN;
         (e.rest=e.rest||{p:new V(),q:new Q(),s:new V()}).p.copy(m.root.position);e.rest.q.copy(m.root.quaternion);e.rest.s.copy(m.root.scale);
         if(!self){spent+=performance.now()-t0;stats.posed++}
       }else{m.root.position.copy(e.rest.p);m.root.quaternion.copy(e.rest.q);m.root.scale.copy(e.rest.s)}
       if(c.missing.size)for(const side of ['L','R'])if(c.missing.has('arm'+side)||c.missing.has('fore'+side)){hide(m.hands?.[side]?.root);hide(m.c['palm'+side])}
     }
     m.root.position.applyQuaternion(rotation).add(origin);m.root.quaternion.premultiply(rotation);
     globalThis.PlayEnvironment?.crew?.fit(m.root,c,e.custom);
     if(!e.custom)smear(e,c);
     expose(e,c,c.scene,e.custom);stats.players++;
     if(c.charred)tint(m,'char');else if(c.frozen>0)tint(m,'ice');else if(c.hiddenFx)tint(m,'ghost');
     if(self)globalThis.PlayLighting?.contactPose?.(c,m);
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
   stats.players=0;stats.current=null;stats.reason='original';active.clear();budget=3;frameN++;spent=0;stats.posed=0;
   try{camera.updateMatrixWorld();lens.setFromProjectionMatrix(lensM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))}catch{}
   try{
     const p=G.player;
     PlayRaceFX.update(dt);
     if(p&&!p.gone){
      const t0=performance.now();
      if(stats.enabled||forms.includes(p.race))avatar(p,dt,true);
      const t1=performance.now();stats.selfMs=(stats.selfMs||0)*.95+(t1-t0)*.05;
      // Bound the cost of nearby players. NPCs, monsters, sleep culling
      // and the simulation remain wholly under the original client.
      let nearby=[];
      for(const e of Net.chars.values()){
       if(e.c===p||e.asleep||!(e.c instanceof Character))continue;
       const d=e.c.pos.distanceToSquared(p.pos);
       if(forms.includes(e.c.race))avatar(e.c,dt,false);
       // Everyone on screen wears the Studio models, at any distance: players first, then guards, bandits, townsfolk
       // and the dead. Those out of view cost nothing and keep their model ready for when they come back into it.
       else if(stats.enabled){
        view.center.set(e.c.pos.x,(e.c.gyS||0)+1,e.c.pos.z);
        if(!lens.intersectsSphere(view)){const pe=pool.get(e.c);if(pe){pe.age=now;smearOff(pe)}continue}
        nearby.push({d:e.look?.kind==='player'?d*.25:d,c:e.c})
       }
      }
      nearby.sort((a,b)=>a.d-b.d);nearby.length=Math.min(nearby.length,70);
      // Whoever has waited longest for a fresh pose, for how near they are, goes first. At least two are posed every frame.
      for(const n of nearby){const pe=pool.get(n.c);n.due=pe?.fitted?(frameN-(pe.posed??-99))/(pe.near?2:pe.far?6:3):99}
      nearby.sort((a,b)=>b.due-a.due);
      for(const {c} of nearby)avatar(c,dt,false,spent<SPARE||stats.posed<2);
      stats.othersMs=(stats.othersMs||0)*.95+(performance.now()-t1)*.05;stats.others=nearby.length;stats.posedAvg=(stats.posedAvg||0)*.95+stats.posed*.05
     }
     for(const [k,e] of pool)if(!active.has(k)){smearOff(e);if(now-e.age>4200||k!=='doll'&&k.gone)release(k)}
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
   if((!stats.enabled&&!custom)||view!==dollScene||!dollChar||!G.player)return drawDoll.apply(this,arguments);
   stats.doll=null;
   try{
    const p=G.player,v=PlayLoadout.read({race:p.race,wolf:p.wolf,app:p.app,isPlayer:true,equip:dollChar.equip});
    if(v&&!bad(v.key)){
      applyLook(v);
      const skin=custom?p.race:!p.wolf&&forms.includes(preference)?preference:null;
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
 function toggle(){
   stats.enabled=!stats.enabled;
   if(!notice){notice=document.createElement('div');notice.style='position:fixed;top:65px;left:50%;transform:translateX(-50%);border:1px solid #907044;background:#19160fee;color:#f0d79c;font:16px Georgia;padding:9px 16px;border-radius:4px;pointer-events:none;z-index:2147483646';document.body.append(notice)}
   notice.textContent=forms.includes(G.player?.race)?'Your race uses its own model. Other models '+(stats.enabled?'HD':'original'):(stats.enabled?(forms.includes(preference)?'Studio visual preview':'Studio HD'):'Original');
   notice.hidden=false;clearTimeout(toggle.timer);toggle.timer=setTimeout(()=>notice.hidden=true,1650)
 }
 // the F8 comparison key is removed for release; PlayHD.toggle() still switches models
 PlayStride.syncSteps((s,t)=>stats.enabled&&t===lastT&&active.has(s));
 // A severed part flies off as a piece of the Studio model, not of the old body underneath: copy the
 // model's own segments (with whatever armour is fitted to them, and the hand on a forearm) into the gib.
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
         const old=gib.segs[k];this.scene.remove(old);disposeMerged(old);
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
   now=performance.now();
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
 return Object.freeze({status:()=>({...stats}),toggle,createRaceModel,stage,probe,extent})
})();
Object.defineProperty(globalThis,'PlayHD',{value:playHD});

