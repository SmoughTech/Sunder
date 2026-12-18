'use strict';
window.DeepView=(()=>{
  const T=THREE,{min,max,abs,floor,round,sin,cos,PI,hypot}=Math;
  let strataPixels;
  function stonePattern(){
    // A tile of fractured shale. Distances to two adjacent mineral grains
    // give a continuous fissure network and bevelled edges, even at seams.
    const N=512, count=9;
    if(!strataPixels){
      const out=strataPixels=new Uint8Array(N*N*4);
      let state=98176;
      function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
      const offsets=Array.from({length:count**2},()=>[.18+.64*rand(),.18+.64*rand(),.43+.4*rand()]);
      for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++){
        const u=2*PI*i/N,v=2*PI*j/N;
        const x=i*count/N+.088*sin(u*3+v*3)+.023*cos(v*13+u*6)+.009*sin(u*20-v*51);
        const y=j*count/N+.185*sin(u+v*2)+.046*sin(u*5-v*4)+.012*cos(u*39+v*11);
        let near=10,next=10,light=0,dx=0,dy=0;
        for(let z=floor(y)-1;z<=floor(y)+1;z++)for(let q=floor(x)-1;q<=floor(x)+1;q++){
          const o=offsets[(q+count)%count+count*((z+count)%count)];
          const a=x-q-o[0],b=y-z-o[1],d=a*a+b*b;
          if(d<near){next=near;near=d;light=o[2];dx=a;dy=b}
          else if(d<next)next=d
        }
        const seam=Math.sqrt(next)-Math.sqrt(near),grain=rand();
        const lip=1-min(1,seam*7),edge=1-min(1,seam*35);
        const relief=light+.09*grain-.12*dx+.11*dy+lip*(dy*.47-dx*.22-.18)-edge*.25;
        out[k++]=clamp(relief*255,4,255);out[k++]=min(1,seam*6)*255;out[k++]=light*255;out[k++]=255
      }
    }
    const t=new T.DataTexture(strataPixels,N,N,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;
    return t
  }
  // opts.dark: no sky or fill light, the cut faces answer only to lamps.
  // opts.plain: the strike point is one ring, with no halo or guide line.
  function create(rock,origin={x:0,y:0,z:0},opts={}){
    const offset=new V3(origin.x,origin.y,origin.z),group=new T.Group();
    group.name='Subterranean terrain';group.position.copy(offset);scene.add(group);
    const keep={
      background:scene.background,fog:scene.fog,sun:sun.color.clone(),hemi:hemi.color.clone(),
      shadowAuto:renderer.shadowMap.autoUpdate,shadowDirty:renderer.shadowMap.needsUpdate,
      ground:hemi.groundColor.clone(),sunPower:sun.intensity,hemiPower:hemi.intensity,
      sunAt:sun.position.clone(),target:sun.target.position.clone()
    };
    const disposables=[],add=o=>{group.add(o);disposables.push(o);return o};
    scene.fog=new T.Fog(0xbfc9bb,16,35);
    scene.background=new T.Color(0xbfc9bb);
    const day=scene.background.clone(),night=new T.Color(0x091219);
    const sight=DeepSight.create(rock,{wide:!!opts.dark});
    const {N,span,rgba}=sight.state;
    const map=new T.DataTexture(rgba,N,N,T.RGBAFormat);
    map.magFilter=map.minFilter=T.LinearFilter;
    const masks={
      deepMap:{value:map}, deepActor:{value:new V3()},
      deepFrame:{value:new T.Vector4(0,0,1/span,0)},deepBase:{value:offset},
      deepLamp:{value:Array.from({length:8},()=>new T.Vector4())},deepDark:{value:opts.dark?1:0}
    };
    // The same elevation field drives the cut-stone contour, terrain
    // clipping, and visibility of props on the walkable side of a wall.
    const cutFunctions=`
      uniform sampler2D deepMap;
      uniform vec3 deepActor, deepBase;
      uniform vec4 deepFrame;
      uniform vec4 deepLamp[8];
      uniform float deepDark;
      // The cut faces are drawn unlit. In a dark working they take their
      // brightness from the nearest lamps: xyz in local metres, w the reach.
      float deepLit(vec3 q){
        if(deepDark<.5)return 1.;
        float sum=0.;
        for(int i=0;i<8;i++){
          vec4 l=deepLamp[i];
          if(l.w>0.){
            float f=clamp(1.-distance(q,l.xyz)/l.w,0.,1.);
            sum+=f*f;
          }
        }
        return min(1.,sum);
      }
      vec4 deepSample(vec2 pos){
        return texture2D(deepMap,(pos-deepFrame.xy)*deepFrame.z+.5);
      }
      float deepHeight(vec4 t){ return dot(t.rg,vec2(63.75,0.2490234375))-28.; }
      float deepRim(vec2 pos){
        vec2 arm=pos-deepActor.xz;
        vec2 dir=cameraPosition.xz-deepBase.xz-deepActor.xz;
        float k=dot(arm,normalize(dir+vec2(.0001)));
        float side=length(arm-k*normalize(dir+vec2(.0001)));
        float near=1.-smoothstep(.44,1.62,side);
        float front=smoothstep(-.2,.44,k)*(1.-smoothstep(.8,2.4,k));
        return 1.58-.98*near*front;
      }
    `;
    const terrainCut=`
      if(deepFrame.w>.5){
        vec4 t=deepSample(stratum.xz);
        float relative=stratum.y-deepHeight(t);
        if(t.a<.019||relative>deepRim(stratum.xz)||relative<-1.44)discard;
      }`;
    const blocks=new Map(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:.015});
    const root=add(new T.Group());root.name='Strata';
    // Project the grain in world space, so newly exposed stone has the same
    // strata across edits and chunk boundaries. Vertex colours carry the ore.
    const noise=new Uint8Array(128*128*4);
    let s=37693;
    for(let k=0;k<noise.length;k+=4){
      s=Math.imul(s,1664525)+1013904223>>>0;
      noise[k]=noise[k+1]=noise[k+2]=s>>>24;noise[k+3]=255
    }
    const tex=new T.DataTexture(noise,128,128,T.RGBAFormat);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
    const slate=stonePattern();
    material.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,masks);
      sh.uniforms.grain={value:tex};
      sh.uniforms.slate={value:slate};
      sh.vertexShader='varying vec3 stratum,rockFace;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stratum=position; rockFace=normal;');
      sh.fragmentShader=cutFunctions+'varying vec3 stratum,rockFace;uniform sampler2D grain,slate;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        ${terrainCut}
        vec2 grd=stratum.xz+stratum.y*vec2(.311,.813);
        float wide=texture2D(grain,grd*.031).x;
        float fine=texture2D(grain,grd*.207).x;
        float bands=stratum.y*17.0+stratum.x*.78+stratum.z*.92+wide*2.;
        float line=smoothstep(.72,.985,sin(bands))*(1.-smoothstep(.25,2.,fwidth(bands)));
        vec3 w=rockFace*rockFace; w*=w; w/=max(.0001,dot(w,vec3(1.)));
        vec3 st=stratum*vec3(.111,.197,.116);
        st.y+=stratum.x*.011-stratum.z*.009+wide*.008;
        vec3 rockTile=texture2D(slate,st.zy).rgb*w.x+texture2D(slate,st.xz).rgb*w.y+texture2D(slate,st.xy).rgb*w.z;
        float broken=1.-smoothstep(.57,.92,rockFace.y);
        float value=mix(1.,.235+rockTile.x*1.05+rockTile.y*.079,broken);
        diffuseColor.rgb*=(.762+.204*wide+.261*fine-.076*line)*value;
        diffuseColor.rgb+=max(0.,rockTile.z-.67)*broken*.024;
      `);
    };
    function build(x,y,z){
      const key=x+','+y+','+z,old=blocks.get(key);
      if(old){old.geometry.dispose();root.remove(old);blocks.delete(key)}
      const a=rock.mesh(x,y,z);
      if(!a)return;
      const geo=new T.BufferGeometry();
      for(const n of ['position','normal','color'])geo.setAttribute(n,new T.BufferAttribute(a[n],3));
      geo.setIndex(new T.BufferAttribute(a.index,1));geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,material);
      mesh.matrixAutoUpdate=false;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);blocks.set(key,mesh)
    }
    function refresh(e){
      const r=e.r+1.32,S=rock.size;
      const lo=k=>floor((min(e[k],e[k+'2']??e[k])-r)/S),hi=k=>floor((max(e[k],e[k+'2']??e[k])+r)/S);
      for(let x=max(-5,lo('x'));x<=min(4,hi('x'));x++)
        for(let y=max(-3,lo('y'));y<=min(1,hi('y'));y++)
          for(let z=max(-5,lo('z'));z<=min(4,hi('z'));z++)build(x,y,z);
      sight.invalidate();shadow=true
    }
    for(let i=-5;i<5;i++)for(let k=-5;k<5;k++)for(let j=-3;j<2;j++)build(i,j,k);
    const capMat=new T.ShaderMaterial({
      side:T.DoubleSide,
      uniforms:{...masks,grain:{value:tex}},
      vertexShader:cutFunctions+`
        varying vec2 stoneXZ;
        varying vec3 capPoint;
        void main(){
          stoneXZ=position.xz+deepFrame.xy;
          vec3 point=position;
          point.y=deepHeight(deepSample(stoneXZ))+deepRim(stoneXZ)-.014;
          capPoint=vec3(stoneXZ.x,point.y,stoneXZ.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
        }`,
      fragmentShader:cutFunctions+`
        varying vec2 stoneXZ;
        varying vec3 capPoint;
        uniform sampler2D grain;
        void main(){
          vec4 sampleA=deepSample(stoneXZ);
          float a=max(sampleA.b,1.-sampleA.a);
          if(a<.427)discard;
          vec2 uv=stoneXZ;
          float grit=texture2D(grain,uv*.23).r;
          float g=texture2D(grain,uv*.018).r;
          float vein=sin(uv.y*6.4+uv.x*2.5+g*2.3);
          float edge=1.-smoothstep(.45,.89,a);
          vec3 c=vec3(.065,.088,.103)*(.65+g*.56+grit*.22+vein*.08);
          c+=edge*vec3(.145,.131,.094)+vec3(.13,.095,.063)*(1.-smoothstep(.455,.51,a));
          c=mix(c,vec3(.028,.044,.052),(1.-deepDark)*smoothstep(6.,15.,length(stoneXZ-deepActor.xz)));
          gl_FragColor=vec4(c*deepLit(capPoint),1.);
        }`
    });
    const width=span*(N-1)/N;
    const surface=new T.PlaneGeometry(width,width,N-1,N-1);
    surface.rotateX(-PI/2);
    const cap=add(new T.Mesh(surface,capMat));
    cap.frustumCulled=false;cap.visible=false;cap.renderOrder=1;
    // A slit can already be open at eye height while the floor on the far
    // side is still unreachable. Fold a second copy of the cut face down
    // behind each exposed lip so the player sees shaded rock in that slit
    // instead of the back of the scene. The same connected mask retracts
    // both surfaces on the exact frame a through passage becomes walkable.
    const lipMat=new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{...masks,slate:{value:slate}},
      vertexShader:cutFunctions+`
        varying vec3 rockPos;
        varying float facing;
        void main(){
          vec2 xz=position.xz+deepFrame.xy;
          vec4 a=deepSample(xz);
          float edge=max(a.b,1.-a.a);
          facing=smoothstep(.58,.91,edge);
          float y=deepHeight(a)+mix(-.48,deepRim(xz)-.035,facing);
          rockPos=vec3(xz.x,y,xz.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,y,position.z,1.);
        }`,
      fragmentShader:cutFunctions+`
        varying vec3 rockPos;
        varying float facing;
        uniform sampler2D slate;
        void main(){
          if(facing<.002||facing>.998)discard;
          vec2 uv=vec2(rockPos.x*.11+rockPos.z*.12,rockPos.y*.197+rockPos.z*.022);
          float grit=texture2D(slate,uv).r;
          vec3 rock=mix(vec3(.095,.093,.095),vec3(.21,.183,.165),sin(facing*3.14));
          gl_FragColor=vec4(rock*(.52+grit*.85)*deepLit(rockPos),1.);
        }`
    });
    const lip=new T.Mesh(surface,lipMat);lip.frustumCulled=false;cap.add(lip);
    const patched=new Map();
    // Accessory shaders retain the original wind, animated vertices,
    // instance transforms and emissive passes. Read their final view-space
    // coordinates, so matching faces remain registered even on moving props.
    function patch(mat){
      if(!mat||patched.has(mat)||mat===material||mat===capMat||mat===lipMat||mat.depthTest===false)return;
      const compile=mat.onBeforeCompile,cache=mat.customProgramCacheKey,key=cache.call(mat);
      patched.set(mat,{compile,cache});
      mat.customProgramCacheKey=()=>key+'|deep-sight-prop';
      mat.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        const vert='#include <clipping_planes_vertex>',frag='#include <clipping_planes_fragment>';
        if(!shader.vertexShader.includes(vert)||!shader.fragmentShader.includes(frag))return;
        Object.assign(shader.uniforms,masks);
        shader.vertexShader='varying vec3 minePoint;uniform vec3 deepBase;\n'+shader.vertexShader.replace(vert,vert+
          '\n minePoint=(mvPosition.xyz*mat3(viewMatrix))+(cameraPosition-deepBase);\n');
        shader.fragmentShader='varying vec3 minePoint;\n'+cutFunctions+shader.fragmentShader.replace(frag,frag+`
          if(deepFrame.w>.5){
            vec4 a=deepSample(minePoint.xz);
            float h=minePoint.y-deepHeight(a);
            if(a.a<.78||a.b>.69||h>2.64||h<-.88)discard;
            if(a.b>=.427&&h>deepRim(minePoint.xz)-.05)discard;
            // Cut the foreground silhouette of any tall prop crossing the
            // sight line, rather than dropping the complete room's batch.
            vec3 aim=deepActor+vec3(0.,.77,0.);
            vec3 ray=normalize(cameraPosition-deepBase-aim);
            vec3 arm=minePoint-aim;
            float f=dot(ray,arm);
            if(f>.08 && length(arm-ray*f)<.515)discard;
          }`);
      };
      mat.needsUpdate=true
    }
    // Vault meshes and lights are created lazily as a chamber is reached.
    // Check only this group, never the exterior game scene or character rig.
    const baseUpdate=group.updateMatrixWorld;
    group.updateMatrixWorld=function(force){
      baseUpdate.call(this,force);
      this.traverseVisible(o=>{
        const m=o.material;
        if(m){if(Array.isArray(m)){for(const i of m)patch(i)}else patch(m)}
      })
    };
    let cut=false,shade=0,delay=0,shadow=true,t=0,lastMap=-1;
    function sectionAt(p,on){
      cap.visible=on;
      masks.deepFrame.value.w=on?1:0;
      if(!on)return;
      const s=sight.query(p);
      if(lastMap!==s.revision){
        cap.position.set(s.x,0,s.z);
        masks.deepFrame.value.set(s.x,s.z,1/span,1);
        map.needsUpdate=true;lastMap=s.revision
      }
      masks.deepActor.value.set(p.x,p.y,p.z)
    }
    const lamp=add(new T.PointLight(0xffae56,1,8.6,1.7));
    const side=add(new T.DirectionalLight(0x94cfff,.27));side.position.set(6,7,-8);side.target=group;
    const glow=add(new T.PointLight(0xd1efff,0,4,2));
    const lanterns=add(new T.Group());
    const cast=[0,1].map(()=>add(new T.PointLight(0xff9432,0,6.4,1.7)));
    const lanternWood=new T.MeshStandardMaterial({color:0x422619});
    const hot=new T.MeshBasicMaterial({color:0xffc05a,toneMapped:false}),lanternStem=new T.CylinderGeometry(.039,.058,1.17,6);
    const flame=new T.OctahedronGeometry(.138);
    function mark(list){
      lanterns.clear();
      for(const l of list){
        const o=new T.Group();o.position.set(l.x,l.y,l.z);
        const rod=new T.Mesh(lanternStem,lanternWood),tip=new T.Mesh(flame,hot);
        rod.position.y=.47;tip.position.y=1.12;tip.scale.y=1.93;
        o.add(rod,tip);lanterns.add(o)
      }
    }
    function ring(r,width,color){
      const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.9,depthTest:false,depthWrite:false,toneMapped:false});
      const obj=add(new T.Mesh(new T.RingGeometry(r-width,r,48),mat));obj.renderOrder=1001;return obj
    }
    const pointer=ring(.181,.027,0xffdb94),halo=ring(.254,.010,0xffdb94);
    const dots=add(new T.Line(
      new T.BufferGeometry().setFromPoints([new V3(),new V3()]),
      new T.LineDashedMaterial({color:0xffd994,transparent:true,opacity:.63,dashSize:.092,gapSize:.122,depthTest:false,depthWrite:false,toneMapped:false})
    ));
    dots.renderOrder=1000;dots.frustumCulled=false;
    const tmp=new V3(),from=new V3(),to=new V3();
    function cursor(p,a,visible){
      const valid=!!a?.ok;
      pointer.visible=halo.visible=dots.visible=visible&&!!a;
      if(!visible||!a)return;
      if(opts.plain)halo.visible=false;
      const {x,y,z}=a.point;
      pointer.position.set(x,y+.018,z);pointer.quaternion.copy(camera.quaternion);
      halo.position.copy(pointer.position);halo.quaternion.copy(camera.quaternion);
      halo.scale.setScalar(1+.09*sin(t*4));
      const color=!valid?0xb9b6a0:a.edit.fill?0x91e2d4:0xffcb71;
      pointer.material.color.setHex(color);halo.material.color.setHex(color);
      pointer.material.opacity=valid?.97:.51;halo.material.opacity=valid?.62:.23;
      const pos=dots.geometry.attributes.position;
      from.set(p.x,p.y+.82,p.z);to.set(x,y+.018,z);
      const len=from.distanceTo(to);
      dots.visible=len>1.36&&!opts.plain;
      if(dots.visible){
        tmp.copy(from).lerp(to,.78/len);pos.setXYZ(0,tmp.x,tmp.y,tmp.z);
        tmp.copy(to).lerp(from,.32/len);pos.setXYZ(1,tmp.x,tmp.y,tmp.z);
        pos.needsUpdate=true;dots.computeLineDistances();dots.material.opacity=valid?.58:.32
      }
    }
    function update(dt,p,torch,always){
      t+=dt;
      const depth=max(0,rock.surface(p.x,p.z)-p.y);
      tmp.copy(camera.position).sub(offset);tmp.x-=p.x;tmp.y-=p.y;tmp.z-=p.z;tmp.normalize();
      let blocked=false,roof=false;
      for(let i=.1;i<11;i+=.27){
        const y=p.y+1.06+tmp.y*i;
        if(rock.density(p.x+tmp.x*i,y,p.z+tmp.z*i)>.012)blocked=true;
        if(rock.density(p.x,y,p.z)>.03)roof=true;
        if(blocked&&roof)break
      }
      const sensed=sight.query(p);
      if(blocked||roof||sensed.near<1.97)delay=.34;else delay=max(0,delay-dt);
      cut=always||delay>0;
      sectionAt(p,cut);
      shade+=((roof?1:clamp(depth*.19,0,.81))-shade)*(1-Math.exp(-dt*6));
      scene.background.copy(day).lerp(night,shade);scene.fog.color.copy(scene.background);
      const distance=tmp.copy(camera.position).sub(offset).distanceTo(from.set(p.x,p.y,p.z));
      scene.fog.near=distance+1.5-shade*1.75;scene.fog.far=distance+18-4.7*shade;
      // A dark working fades with its lamps alone, never with distance.
      if(opts.dark){scene.fog.near=1e5;scene.fog.far=2e5}
      hemi.intensity=.91-.50*shade;hemi.color.setHex(0xe4eeff);hemi.groundColor.setHex(0x544835);
      side.intensity=.31-.1*shade;
      sun.intensity=1.82-1.72*shade;sun.color.setHex(0xffedce);
      sun.target.position.set(p.x,p.y,p.z).add(offset);sun.position.set(p.x-9,p.y+18,p.z+9).add(offset);
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=shadow||Math.floor(t*1000/40)!==Math.floor((t-dt)*1000/40);
      shadow=false;
      if(torch)lamp.position.copy(torch);else lamp.position.set(p.x,p.y+1.1,p.z);lamp.position.y+=.2;
      lamp.intensity=(.62+shade*2.38)*(1+.043*sin(22*t)+.059*sin(t*9.51));
      glow.position.set(p.x,p.y+1.94,p.z+1.35);glow.intensity=.29+shade*.49;
      const byDist=lanterns.children;
      for(const o of byDist){
        const q=o.position;
        o.userData.d=(q.x-p.x)**2+(q.y-p.y)**2+(q.z-p.z)**2;
        o.children[1].scale.y=1.75+.43*sin(16*t+q.x)
      }
      byDist.sort((a,b)=>a.userData.d-b.userData.d);
      cast.forEach((l,i)=>{
        const mark=byDist[i];l.intensity=mark?2.25+.17*sin(14*t+i*4):0;
        if(mark){l.position.copy(mark.position);l.position.y+=1.25}
      });
      return {cut,shade,depth,roof,visibleCells:sensed.open,room:sensed.room}
    }
    function lamps(list){
      const slots=masks.deepLamp.value;
      for(let i=0;i<slots.length;i++){
        const l=list[i];
        if(l)slots[i].set(l.x,l.y,l.z,l.r);else slots[i].set(0,0,0,0)
      }
    }
    function dispose(){
      scene.remove(group);
      for(const [mat,old] of patched){mat.onBeforeCompile=old.compile;mat.customProgramCacheKey=old.cache;mat.needsUpdate=true}
      patched.clear();
      for(const obj of disposables){group.remove(obj);obj.geometry?.dispose();obj.material?.dispose()}
      for(const m of blocks.values())m.geometry.dispose();
      for(const v of [material,lipMat,tex,map,slate,lanternWood,hot,lanternStem,flame])v.dispose();
      scene.background=keep.background;scene.fog=keep.fog;
      sun.position.copy(keep.sunAt);sun.target.position.copy(keep.target);
      sun.intensity=keep.sunPower;hemi.intensity=keep.hemiPower;
      sun.color.copy(keep.sun);hemi.color.copy(keep.hemi);hemi.groundColor.copy(keep.ground);
      renderer.shadowMap.autoUpdate=keep.shadowAuto;renderer.shadowMap.needsUpdate=keep.shadowDirty;
    }
    return {mark,cursor,refresh,update,lamps,dispose,group,camera:sight.camera,visible:sight.covers,get count(){return blocks.size}}
  }
  return {create}
})();
