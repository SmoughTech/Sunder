// Studio already bakes rigid decorations into their parent's local space.
// Pack compatible finishes together once, after fitting and dye selection.
// Keep one draw per joint/texture, with each vertex's original PBR values.
const PlaySurfaces=(()=>{
 const T=THREE,base=T.MeshStandardMaterial.prototype,identity=new T.Matrix4();
 function key(o){
   if(!o.userData.liveSolid||!o.visible||!o.frustumCulled||o.children.length||
      o.userData.dynamic||o.renderOrder||o.customDepthMaterial||o.customDistanceMaterial)return;
   const g=o.geometry,m=o.material;
   if(m?.type!=='MeshStandardMaterial'||!m.visible||m.transparent||m.opacity!==1||
      m.onBeforeCompile!==base.onBeforeCompile||m.customProgramCacheKey!==base.customProgramCacheKey||
      m.emissive.getHex()||m.vertexColors||m.flatShading||m.wireframe||m.polygonOffset||
      !m.depthWrite||!m.depthTest||!m.colorWrite||m.alphaTest||m.skinning||m.morphTargets||
      m.normalMap||m.bumpMap||m.roughnessMap||m.metalnessMap||m.emissiveMap||m.envMap||
      m.lightMap||m.displacementMap||m.alphaMap||m.aoMap||m.clippingPlanes)return;
   if(!g.index||g.attributes.position.usage!==T.StaticDrawUsage||g.groups.length||
      g.drawRange.count!==Infinity||Object.keys(g.attributes).length!==3||
      !g.attributes.normal||!g.attributes.uv)return;
   if(o.matrixAutoUpdate)o.updateMatrix();
   if(!o.matrix.equals(identity))return;
   return [m.map?.id,m.side,m.shadowSide,m.userData.grain,m.userData.noSnow,m.fog,m.toneMapped,m.dithering].join('/')
 }
 function finishShader(shader,renderer){
   base.onBeforeCompile.call(this,shader,renderer);
   shader.vertexShader='attribute vec2 finish; varying vec2 vFinish;\n'+
     shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish;');
   shader.fragmentShader='varying vec2 vFinish;\n'+shader.fragmentShader
     .replace('#include <roughnessmap_fragment>','float roughnessFactor = vFinish.x;')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor = vFinish.y;')
 }
 function pack(parent,list){
   let n=0,count=0;
   for(const {geometry:g} of list){n+=g.attributes.position.count;count+=g.index.count}
   const geo=new T.BufferGeometry(),index=n>=65535?new Uint32Array(count):new Uint16Array(count);
   for(const [name,size] of [['position',3],['normal',3],['uv',2],['color',3],['finish',2]]){
     geo.setAttribute(name,new T.BufferAttribute(new Float32Array(n*size),size))
   }
   const {color,finish}=geo.attributes;
   let first=0,at=0;
   for(const o of list){
     const {geometry:g,material:m}=o,a=g.attributes;
     for(const name of ['position','normal','uv'])geo.attributes[name].array.set(a[name].array,first*a[name].itemSize);
     for(let i=0;i<g.index.count;i++)index[at++]=first+g.index.array[i];
     for(let i=first;i<first+a.position.count;i++){
       color.setXYZ(i,m.color.r,m.color.g,m.color.b);
       finish.setXY(i,m.roughness,m.metalness)
     }
     first+=a.position.count
   }
   geo.setIndex(new T.BufferAttribute(index,1));
   const mat=list[0].material.clone();
   mat.color.setRGB(1,1,1);mat.vertexColors=true;mat.onBeforeCompile=finishShader;
   const mesh=new T.Mesh(geo,mat);
   mesh.castShadow=mesh.receiveShadow=true;
   // The originals have never been submitted. Their materials and textures
   // may still be shared with other rigs. Only the packed mesh joins the pool.
   for(const o of list)parent.remove(o);
   parent.add(mesh)
 }
 function batch(root){
   const groups=new Map();
   root.traverse(o=>{
     if(!o.isMesh||!o.parent)return;
     const k=key(o);if(k===undefined)return;
     const id=o.parent.id+'/'+k;
     if(!groups.has(id))groups.set(id,[]);
     groups.get(id).push(o)
   });
   for(const list of groups.values())if(list.length>1)pack(list[0].parent,list)
 }
 return {batch}
})();
