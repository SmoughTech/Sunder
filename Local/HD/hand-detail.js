// The full Studio mesh is also the source for the two smaller silhouettes.
// Keep the wrist frame (including its left-hand reflection) and the cuff
// joint. Only the geometry inside the wrist changes with viewing distance.
const PlayHandDetail=(()=>{
 const T=THREE,poses=StudioHands.presets;
 const support=[54,51,57,62,67,12],wide=[82,59,60,61,62,3],string=[53,58,66,48,36,13];
 function preset(curl,grip,far){
   if(grip){
     if(far)return poses.Grip;
     if(curl[0]<70)return curl[4]<52?string:support;
     return curl[2]<69?wide:poses.Grip
   }
   if(far)return poses.Relax;
   if(curl[2]>69)return poses.Fist;
   if(curl[5]>53)return curl[2]<12?poses.Open:poses.Cast;
   return poses.Relax
 }
 // Sample the original local coordinates, including the finger bends at
 // the knuckles. All surfaces share one indexed mesh and one draw.
 function bake(h,far){
   const {digits,thenar,membranes,steel,polish,claw,nails,bone,palm}=h.source;
   const skin=h.dead?bone.color:palm.color,plate=polish.color;
   const positions=[],colors=[],indices=[],v=new T.Vector3();
   function vertex(p,color,shade=1){
     positions.push(p.x,p.y,p.z);
     colors.push(color.r*shade,color.g*shade,color.b*shade)
   }
   function grid(cols,rows,point,wrap=true){
     const start=positions.length/3;
     for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
       point(x,y);
       if(y===rows-1||(!wrap&&x===cols-1))continue;
       const a=start+y*cols+x,b=start+y*cols+(x+1)%cols;
       indices.push(a,b,a+cols,b,b+cols,a+cols)
     }
   }
   function sample(mesh,stride,height,cols,rows,armored){
     const attr=mesh.geometry.attributes;
     grid(cols,rows,(x,y)=>{
       const i=Math.round(height*y/(rows-1))*stride+Math.round(stride*x/cols);
       const metal=armored&&x>cols*.25&&x<cols*.75&&y>1&&y<rows-1;
       vertex(v.fromBufferAttribute(attr.position,i),metal?plate:skin,metal?1:attr.color?.getY(i)??1)
     })
   }
   if(h.palmMesh)sample(h.palmMesh,72,58,far?6:12,far?7:12,steel);
   else{
     // Separate metacarpals leave the spaces between skeletal fingers open.
     for(const d of h.fingers)if(!d.thumb)grid(5,3,(x,y)=>{
       const a=x*2*Math.PI/5,r=y===1?6:9;
       vertex(v.set(d.a.x*(.6+.2*y)+Math.sin(a)*r,y*d.a.y*.5,Math.cos(a)*r),skin)
     })
   }
   const rings=far?[0,4,12,21,26,31]:[0,4,7,10,12,14,17,19,21,23,26,28,31];
   const sides=far?4:8,attr=digits.geometry.attributes;
   for(const d of h.fingers){
     grid(sides,rings.length,(x,y)=>{
       const row=rings[y],ring=d.frames[row],i=ring.start+x*ring.local.length/sides;
       v.fromBufferAttribute(attr.position,i);
       const dorsal=x>sides*.25&&x<sides*.75;
       let color=steel&&dorsal?plate:skin;
       if(h.frog&&row>=26){
         v.sub(ring.P).multiplyScalar(1.52).add(ring.P);
         if(row===31)v.addScaledVector(v.clone().sub(d.points[2]).normalize(),d.rad*.7);
         color=pad
       }else if(claw>=4&&row>=28){
         v.addScaledVector(v.clone().sub(d.points[2]).normalize(),row===31?claw:claw*.36);
         color=nails.color
       }
       vertex(v,color,h.dead?1:attr.color.getY(i))
     })
   }
   if(thenar)sample(thenar,20,12,far?4:8,far?3:5,false);
   for(const g of membranes)grid(4,4,(x,y)=>vertex(v.fromBufferAttribute(g.attributes.position,y*3*13+x*4),web),false);
   const geo=new T.BufferGeometry();
   geo.setIndex(indices);
   geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   geo.computeVertexNormals();geo.computeBoundingSphere();
   return geo
 }
 const pad=new T.Color(0xb6cc64),web=new T.Color(0x93b448);
 function mesh(parent,name,geometry,material){
   const o=new T.Mesh(geometry,material);
   o.name=name;o.castShadow=o.receiveShadow=true;parent.add(o);
   return o
 }
 function prepare(h){
   const original=h.update,full=h.root.children.filter(o=>o!==h.cuff&&o.visible);
   const {steel,piece}=h.source;
   const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,
     roughness:steel?.42:.67,metalness:steel?.42:0});
   material.userData.grain=.001;
   let band;
   if(h.cuff){
     full.push(...h.cuff.children.filter(o=>o.visible));
     const wrap=new T.MeshStandardMaterial({color:steel?0x262832:h.glove?0x4a3023:piece.color,roughness:.7});
     band=mesh(h.cuff,'Wrist silhouette',new T.CylinderGeometry(33,44,39,8),wrap);
     band.position.y=-7.5
   }
   // Each finite preset is baked at most once per hand and level. Keep the
   // inactive meshes on the rig for disposal, tinting and detached arm clones.
   const cache=[null,new Map(),new Map()];
   const state={level:0,full,band,current:null};
   h.update=(curl,grip)=>{
     if(!state.level)return original(curl,grip);
     const far=state.level===2,shape=preset(curl,grip,far),bank=cache[state.level];
     let next=bank.get(shape);
     if(next===state.current)return;
     if(!next){
       original(shape,grip);
       next=mesh(h.root,'Hand silhouette',bake(h,far),material);
       bank.set(shape,next)
     }
     if(state.current)state.current.visible=false;
     state.current=next;next.visible=true
   };
   return state
 }
 function set(hand,level){
   if(!hand.source||level===(hand.detail?.level||0))return;
   const state=hand.detail??=prepare(hand);
   state.level=level;
   for(const o of state.full)o.visible=!level;
   if(state.band)state.band.visible=!!level;
   if(state.current){state.current.visible=false;state.current=null}
 }
 return {set}
})();
