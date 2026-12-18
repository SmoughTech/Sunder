// Cosmetic wear sampled from the most recent authoritative hit points. Place
// the brush in object space so a damaged door carries its cuts as it swings.
const KeepScars=(()=>{
  const T=THREE,{min,max,sin,cos,abs,hypot}=Math;
  const maps=[];
  function stamp(stone){
    const id=stone?1:0;
    if(maps[id])return maps[id];
    const c=document.createElement('canvas');c.width=c.height=512;
    const g=c.getContext('2d'),R=GX.rng(stone?709:1033),tau=2*Math.PI;
    const soil=stone?'#312520':'#241711',edge=stone?'#e3aa7e':'#ffd394';
    g.translate(256,256);
    const haze=g.createRadialGradient(0,0,5,0,0,198);
    for(const [k,v]of [[0,.88],[.38,.52],[.76,.18],[1,0]])haze.addColorStop(k,'rgba(44,22,16,'+v+')');
    g.fillStyle=haze;g.fillRect(-256,-256,512,512);
    const path=(pts,color,x,y,width,alpha)=>{
      g.beginPath();g.moveTo(pts[0][0]+x,pts[0][1]+y);
      for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0]+x,pts[i][1]+y);
      g.globalAlpha=alpha;
      if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
      else{g.fillStyle=color;g.closePath();g.fill()}
    };
    function split(x,y,a,len,width,level){
      const pts=[[x,y]],n=5+Math.floor(R()*4);
      for(let i=0;i<n;i++){
        const an=a+(R()-.5)*(stone?1.42:.43);
        x+=len*cos(an)/n;y+=len*sin(an)/n;pts.push([x,y]);
        if(level&&i>0&&i<n-1&&R()<.31)split(x,y,an+(R()-.5)*1.8,len*.32,width*.48,0)
      }
      path(pts,soil,0,0,width*3,.44);
      path(pts,edge,1.3,2,width*1.05,.85);
      path(pts,'#140c0b',0,0,width,1);
    }
    for(let i=0;i<(stone?12:16);i++){
      const a=stone?tau*(i+R()*.4)/12:Math.PI*((i%2)+.5)+(R()-.5)*.32;
      split((R()-.5)*(stone?69:203),(R()-.5)*60,a,82+118*R(),1+5*R(),1)
    }
    for(let j=0;j<175;j++){
      const a=tau*R(),r=R()**.71,x=r*154*cos(a),y=r*126*sin(a)+x*.21;
      const w=3+(1-r)*R()*23,h=w*(stone?.8+R():1.52+R()*2.4);
      let chips=[[x-w,y+h*.66],[x-w*.76,y-h],[x+w,y-h*.6],[x+w*R(),y+h]];
      if(!stone)chips=[[x-w*.25,y+h*.55],[x-w*.16,y-h],[x+w*.41,y-h*.37],[x+w*.12,y+h]];
      path(chips,soil,-2,-3,0,.78);
      path(chips,R()>.39?edge:stone?'#b36844':'#b06c38',0,2,0,.71);
      path(chips,soil,2,-h*.18,0,.8)
    }
    const map=new T.CanvasTexture(c);maps[id]=map;return map;
  }
  const effect=`
    {
    vec2 siegeUV=vec2(dot(keepPoint.xz-strike.xy,strike.zw),keepPoint.y-fracture.y);
    float wear=fracture.x;
    float soot=fracture.z;
    float r=.18+1.16*sqrt(wear)+.22*soot;
    vec2 p=siegeUV*vec2(.52,.43)/r;
    float range=length(vec3(keepPoint.xz-strike.xy,keepPoint.y-fracture.y));
    float cover=(1.-smoothstep(.55*r,1.41*r,range))*(1.-smoothstep(.43,.5,max(abs(p.x),abs(p.y))));
    vec4 split=texture2D(cutPattern,p+.5);
    vec3 charred=vec3(.037,.014,.005);
    float stain=(.33*wear+.29*soot)*cover;
    diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.24*wear),charred,stain);
    vec3 raw=pow(split.rgb,vec3(1.85))*(.8-.48*soot);
    diffuseColor.rgb=mix(diffuseColor.rgb,raw,cover*split.a*min(1.,.72+.52*wear));
    }
  `;
  function aim(r,e){
    if(r.point)return;
    const s=r.s,p=Net.chars.get(e?.a)?.c?.pos,B=SH.BUILDS[s.type];
    const a=s.obj.rotation.y,c=cos(a),l=sin(a),x=(p?.x??s.x)-s.x,z=(p?.z??s.z)-s.z;
    const dx=x*c-z*l,dz=x*l+z*c;
    let X=0,Z=0,u=1,v=0,h=B.h<1.6?.65:1.29;
    if(B.pal){
      const path=SH.palPath(s.type,s.bend),a=path.logs;
      let near=a[a.length>>1],best=Infinity;
      if(hypot(x,z)<24&&p){
        for(const q of a){
          const d=(dx-q.x)**2+(dz-q.z)**2;
          if(d<best){best=d;near=q}
        }
      }
      X=near.x;Z=near.z;u=near.nz;v=-near.nx;
      h+=GH(s.x+c*X+l*Z,s.z-l*X+c*Z)-s.y;
    }else if(SH.TOWERS[s.type]||s.type==='guard_post'){
      const w=SH.TOWERS[s.type]?.half??.95;
      if(abs(dx)>abs(dz)){X=dx<0?-w:w;Z=dz<0?-w:w;u=0;v=1}
      else{Z=dz<0?-w:w;X=dx<0?-w:w}
    }else if(B.shape==='window')X=dx<0?-.67:.67;
    r.point={X,Z,u,v,h};
  }
  function apply(r){
    const parts=[],s=r.s,B=SH.BUILDS[s.type],point=r.point;
    const values=new T.Vector3(),mask={value:stamp(B.mat==='brick')};
    r.scars={parts,values};
    r.view.root.traverse(o=>{
      const mat=o.material;
      if(!o.isMesh||!mat?.isMeshStandardMaterial||/standard|pennant|crown/i.test(o.name))return;
      const old=o.material,coat=old.clone();
      const hinge=o.name==='Ironbound wicket';
      const door=hinge||((B.shape==='doorway'||B.shape==='gate')&&o.position.x<-.3);
      const x=door?(hinge?(B.pal.gate||2)*.5:-o.position.x):point.X;
      const info=new T.Vector4(x,door?0:point.Z,door?1:point.u,door?0:point.v);
      const fracture=door?new T.Vector3():values;
      const cacheKey=old.customProgramCacheKey()+'-stronghold-wear';
      coat.customProgramCacheKey=()=>cacheKey;
      coat.onBeforeCompile=function(shader,renderer){
        old.onBeforeCompile.call(this,shader,renderer);
        Object.assign(shader.uniforms,{strike:{value:info},fracture:{value:fracture},cutPattern:mask});
        shader.vertexShader='varying vec3 keepPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n keepPoint=position;');
        shader.fragmentShader='varying vec3 keepPoint;uniform vec4 strike;uniform vec3 fracture;uniform sampler2D cutPattern;\n'+shader.fragmentShader
          .replace('#include <color_fragment>','#include <color_fragment>\n'+effect);
      };
      o.material=coat;parts.push({o,old,coat,door,fracture});
    });
  }
  function clear(r){
    if(!r.scars)return;
    for(const {o,old,coat} of r.scars.parts){o.material=old;coat.dispose()}
    r.scars=null;
  }
  function update(r){
    if(r.health===1&&!r.s.burn){clear(r);return}
    if(!r.point)aim(r,r.hit);
    if(!r.scars)apply(r);
    const {values,parts}=r.scars;
    values.set(1-r.health,r.point.h,r.s.burn?1:0);
    for(const {old,coat,door,fracture} of parts){
      if(door)fracture.set(values.x,r.point.h<.9&&SH.BUILDS[r.s.type].shape==='gate'?.64:1.3,values.z);
      // Both the native cutaway system and the local tower use opacity.
      if(!SH.TOWERS[r.s.type]){
        coat.opacity=old.opacity;coat.transparent=old.transparent;coat.depthWrite=old.depthWrite;
      }
    }
  }
  return {aim,clear,update};
})();
