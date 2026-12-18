'use strict';
window.LabRig=(()=>{
 const T=THREE,V=T.Vector3;
 const names={wristR:'Right wrist',wristL:'Left wrist',fingersR:'Right fingers',fingersL:'Left fingers',head:'Head',torso:'Torso',uArmR:'Right shoulder',fArmR:'Right elbow',uArmL:'Left shoulder',fArmL:'Left elbow',thighR:'Right hip',shinR:'Right knee',footR:'Right ankle',thighL:'Left hip',shinL:'Left knee',footL:'Left ankle',main:'Main hand',off:'Off hand'};
 const points={wristR:[45,94],wristL:[203,94],head:[124,22],torso:[124,84],uArmR:[98,43],fArmR:[70,67],uArmL:[150,43],fArmL:[178,67],thighR:[107,92],shinR:[94,120],footR:[92,151],thighL:[141,92],shinL:[154,120],footL:[156,151],main:[44,81],off:[204,81]};
 const paths=[['head','uArmL','fArmL','wristL','off'],['head','uArmR','fArmR','wristR','main'],['head','torso'],['torso','thighL','shinL','footL'],['torso','thighR','shinR','footR'],['uArmR','uArmL']];
 Object.assign(names,{carapace:'Carapace',abdomen:'Abdomen'});
 Object.assign(points,{carapace:[124,58],abdomen:[124,101]});paths.push(['carapace','abdomen']);
 for(let i=0;i<4;i++)for(const s of [-1,1]){
  const name='leg'+(i+1)+(s>0?'L':'R');
  names[name]=(s>0?'Left':'Right')+' leg '+(i+1);
  points[name]=[124+s*[54,87,90,63][i],[18,51,88,124][i]];
  paths.push(['carapace',name])
 }
 const neutral=[0,0,0,0,0,0,100],keys=Object.keys(names);
 function available(m){const c=m.c;return keys.filter(n=>n.startsWith('wrist')?!!m.hands:n==='main'?c.weaponObj:n==='off'?c.offObj||c.focus:c.segs[n]&&(!/^(thigh|shin|foot)/.test(n)||(m.id!=='djinn'&&!c.horse)))}
 function items(m){
  const {c}=m,a={wristR:m.hands?.R.root,wristL:m.hands?.L.root,...c.segs,main:c.weaponObj,off:c.offObj||c.focus,palmL:c.palmL,palmR:c.palmR};
  for(const k in a)if(!a[k])delete a[k];
  return a;
 }
 function edit(m,data){
  const {c}=m,a=items(m),bow=(m.gearFX?.def||c.mainDef)?.wtype==='bow',lat=bow?['wristL','palmL','main','off']:['wristL','palmL','off'],right=bow?['wristR','palmR']:['wristR','palmR','main'];
  const children={torso:['head','uArmL','fArmL','uArmR','fArmR',...lat,...right],uArmL:['fArmL',...lat],fArmL:lat,uArmR:['fArmR',...right],fArmR:right,thighL:['shinL','footL'],thighR:['shinR','footR'],shinR:['footR'],shinL:['footL']};
  for(const n of ['torso','head','uArmL','uArmR','fArmL','fArmR','thighL','thighR','shinL','shinR','footL','footR','main','off']){
   if(!data[n]||!a[n])continue;
   const [x,y,z,dx,dy,dz,scale]=data[n],q=new T.Quaternion().setFromEuler(new T.Euler(x*Math.PI/180,y*Math.PI/180,z*Math.PI/180,'YXZ'));
   const o=a[n],p=o.position;
   if(n==='main'||n==='off'){
     o.position.add(new V(dx,dy,dz).multiplyScalar(.01).applyQuaternion(o.quaternion));
     o.quaternion.multiply(q);o.scale.multiplyScalar(scale/100);
   }else{
     o.quaternion.premultiply(q);
     for(const d of children[n]||[]){
      const limb=a[d];if(!limb)continue;
      limb.position.sub(p).applyQuaternion(q).add(p);limb.quaternion.premultiply(q)
     }
   }
  }
 }
 function sample(m,id,phase,data={},dt=0){
  // Restore unedited transforms first. Some game segments have custom nonuniform scale.
  const a=m.rest||(m.rest=Object.values(items(m)).map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]));
  for(const [o,p,q,s] of a){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}
  m.stridePhase=phase;
  const seconds=phase*Creatures.info(m.id,id).seconds;
  if(m.spider){
    Skitter.sample(m,id,phase,seconds,dt,data);
    edit(m,data);m.refreshSilk?.();m.root.updateMatrixWorld(true);return
  }
  if(m.id==='gorgon')Gorgon.sample(m,id,phase,seconds,dt);
  else (m.id==='rat-king'?LabKing:m.id==='djinn'?LabSpirit:LabMotion).sample(m,id,phase);
  if(m.animate)m.animate(phase,id);
  if(m.gearFX&&window.StudioArmory)StudioArmory.pose(m,id,phase);
  if(m.hands){
    StudioFit.pose(m,id,phase);
    if(m.gait&&(id==='walk'||id==='run'))StudioGait.freeArms(m);
    StudioHands.pose(m,id,phase,data)
  }
  edit(m,data);
  if((m.hands||m.gear.arms)&&window.HDKit?.poseArmor)HDKit.poseArmor(m);
  m.root.updateMatrixWorld(true);
  if(m.serpents)m.serpents.pose(id,phase,seconds,dt);
  if(m.fitArmor)m.fitArmor();
  if(window.LowerGear?.pose&&(m.gear.legs||m.gear.feet))LowerGear.pose(m);
  if(m.tailMotion)m.tailMotion(id,phase,dt);
  if(m.cloth)m.cloth(id,phase,dt);
 }
 const ray=new T.Raycaster();
 function pick(m,cam,x,y){
  ray.setFromCamera({x,y},cam);
  const targets=new Map(),a=items(m);
  for(const n of available(m))targets.set(a[n],n);
  if(m.spider)for(const leg of m.spider.legs)for(const segment of leg.parts)targets.set(segment,leg.key);
  if(a.palmR)targets.set(a.palmR,'fArmR');if(a.palmL)targets.set(a.palmL,'fArmL');
  for(const hit of ray.intersectObjects(m.root.children,true)){
   if(!hit.object.isMesh)continue;
   for(let node=hit.object;node;node=node.parent)if(targets.has(node))return targets.get(node)
  }
 }
 function markers(m,camera,width,height){
  const o=items(m),coords={};
  for(const n of available(m)){
   const p=o[n].getWorldPosition(new V()).project(camera);
   coords[n]=[(.5+p.x*.5)*width,(.5-p.y*.5)*height]
  }
  return coords
 }
 function evaluate(track,tick){
  if(!track)return {};
  const f=track.keys||[];if(!f.length)return track.base;
  if(tick<=f[0].t)return f[0].pose;
  if(tick>=f[f.length-1].t)return f[f.length-1].pose;
  const r=f.findIndex(x=>x.t>=tick),a=f[r-1],b=f[r];if(tick===b.t)return b.pose;
  const u=(tick-a.t)/(b.t-a.t),p=u*u*(3-2*u),out={};
  for(const n of keys)if(a.pose[n]||b.pose[n]){
    const digit=n.startsWith('fingers'),A=a.pose[n]||(digit?[...b.pose[n].slice(0,6),0]:neutral),B=b.pose[n]||(digit?[...a.pose[n].slice(0,6),0]:neutral);
    out[n]=A.map((x,i)=>x+(B[i]-x)*p)
  }
  return out
 }
 return {items,names,points,paths,neutral,available,sample,pick,markers,evaluate};
})();
