// One reusable material for the whole network. Ribbon UVs are (across 0..1,
// distance in metres). The other two attributes carry paving and end coverage.
const TrailFinish=(()=>{
  const T=THREE, span=11.6;
  const mixer=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Each sett has its own tone, height above the bed and resistance to wear.
  // Bake all three as data so even the rolled arrises mip smoothly at altitude.
  function coursing(){
    const c=document.createElement('canvas'), rand=mixer(367);
    c.width=512;c.height=1024;
    const g=c.getContext('2d');
    g.fillStyle='#430900';g.fillRect(0,0,c.width,c.height);
    g.scale(c.width/4.4,c.height/span);g.translate(2.2,0);
    const wobble=()=>rand()+rand()+rand()-1.5;
    function block(x,y,r,b,border){
      const width=r-x,height=b-y;
      const chip=()=>Math.min(width*.27,height*.24,.021+.08*rand()**2);
      const joint=()=>.006+.016*rand();
      const pts=[[x+chip(),y+joint()],[r-chip(),y+joint()],[r-joint(),y+chip()],
        [r-joint(),b-chip()],[r-chip(),b-joint()],[x+chip(),b-joint()],
        [x+joint(),b-chip()],[x+joint(),y+chip()]];
      if(rand()<.28){
        const i=(rand()*4|0)*2, p=pts[i],q=pts[i+1],f=.24+rand()*.38;
        const at=(k,h=0)=>[p[0]+(q[0]-p[0])*k+((x+r)*.5-p[0])*h,
          p[1]+(q[1]-p[1])*k+((y+b)*.5-p[1])*h];
        pts.splice(i+1,0,at(f),at(f-.016,.14),at(f+.17));
      }
      const lum=(border?129:119)+wobble()*21, set=200+wobble()*30, hold=30+rand()*210;
      const ring=(inset,tone,level,offset=0)=>{
        g.beginPath();
        for(const [u,v] of pts)
          g.lineTo(u+(x+r-u*2)*inset/width+offset,v+(y+b-v*2)*inset/height+offset);
        g.closePath();g.fillStyle='rgb('+Math.round(tone)+','+Math.round(level)+','+Math.round(hold)+')';g.fill();
      };
      ring(0,lum-32,54);
      ring(.012,lum+19,set*.76,.007);
      ring(.031,lum,set);
    }
    const joints=count=>Array.from({length:count+1},(_,i)=>span*(i+(i&&i<count?wobble()*.22:0))/count);
    const rows=joints(30);
    for(let i=0;i<rows.length-1;i++) {
      const n=5+Math.floor(rand()*3);
      let x=-1.428;
      for(let j=1;j<=n;j++){
        const r=1.428*((j+(j<n?wobble()*.25:0))*2/n-1);
        if(r-x>.23 && rand()<.065 && (j===1||j===n)) {
          const cut=rows[i]*.53+rows[i+1]*.47;
          block(x,rows[i],r,cut);block(x,cut,r,rows[i+1]);
        }else block(x,rows[i],r,rows[i+1]);
        x=r;
      }
    }
    for(const sign of [-1,1]){
      const s=joints(19);
      for(let i=0;i<s.length-1;i++){
        const side=1.72+.047*wobble();
        block(sign>0?1.428:-side,s[i],sign>0?side:-1.428,s[i+1],true);
      }
    }
    const t=new T.CanvasTexture(c);
    t.encoding=T.LinearEncoding;t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    return t;
  }
  // Tileable fields at three scales, with the last channel for loose gravel.
  function loam(){
    const n=256,d=new Uint8ClampedArray(n*n*4),rand=mixer(154);
    for(let channel=0;channel<3;channel++){
      const s=[8,32,256][channel],m=s-1,grid=Float32Array.from({length:s*s},()=>rand()*255);
      for(let y=0,k=channel;y<n;y++){
        const v=y*s/n, j=v|0, h=(v-j)**2*(3-2*(v-j)), a=j*s, b=((j+1)&m)*s;
        for(let x=0;x<n;x++,k+=4){
          const u=x*s/n,i=u|0,l=(i+1)&m, f=(u-i)**2*(3-2*(u-i));
          d[k]=(grid[a+i]*(1-f)+grid[a+l]*f)*(1-h)+(grid[b+i]*(1-f)+grid[b+l]*f)*h;
        }
      }
    }
    for(let i=0;i<610;i++){
      const cx=rand()*n,cy=rand()*n,r=1+3.5*rand()**3,slant=rand()-.5,stretch=1+rand();
      const tint=rand()>.48?195+rand()*60:rand()*66+88;
      for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r*1.3);x<=cx+r*1.3;x++){
        const a=(x-cx+(y-cy)*slant)/r,b=(y-cy)*stretch/r,k=(((y&255)*n)+(x&255))*4+3;
        if(a*a+b*b<1.08-rand()*.2)d[k]=(a+b>.7?42:tint);
      }
    }
    const t=new T.DataTexture(new Uint8Array(d.buffer),n,n,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=2;
    t.needsUpdate=true;
    return t;
  }
  const paint=`
    uniform sampler2D trField;
    varying vec4 trGeom;
    vec4 trailSurface(out float rise) {
      float t=vUv.y;
      float p=clamp(trGeom.z,0.,1.);
      vec2 world=trGeom.xy;
      vec3 patchA=texture2D(trField,world*.032).rgb-.5;
      vec3 patchB=texture2D(trField,world*.121).rgb-.5;
      vec4 sand=texture2D(trField,world*.259);
      vec3 q=sand.rgb-.5;
      float fine=texture2D(trField,world*.81).b-.5;
      float clods=q.x*.45+q.y*.30+patchB.y*.25;
      float x=(vUv.x-.5)*4.4;
      // Two wheels follow the same drawbar. Their cuts wander a little
      // independently where one side runs across soft ground.
      vec2 axle=texture2D(trField,vec2(.46,t*.039)).rg-.5;
      float center=axle.x*.364+axle.y*.069;
      float lane=x-center;
      float track=abs(lane)-.754+.102*patchB.x+.046*q.x+.026*q.y;
      float pressure=clamp(.57+patchA.y*.81+patchB.y*.64+q.x*.53,.07,1.);
      float width=.137+.074*patchB.x+.047*q.x+.031*q.y;
      float rut=(1.-smoothstep(.022,width,abs(track)))*pressure;
      float lip=(1.-smoothstep(.0,.097,abs(abs(track)-width)))*pressure;
      float wash=1.-smoothstep(.05,.51,abs(track)+.14*clods);
      float cut=1.-smoothstep(.011,.10,abs(track+.215+patchA.x*.35+q.x*.042));
      float grit=clamp(.69+.65*patchB.y+.44*q.x-.49*rut,.04,1.);
      float chips=smoothstep(.034,.12,sand.a)*grit;
      float rock=chips*(sand.a-.46);
      float verge=smoothstep(.98,1.75,abs(lane)+.5*clods);
      float grass=smoothstep(.16,.53,patchA.y*.44+patchB.x*.54+clods+.145)
        *(1.-smoothstep(.07,.54,abs(lane)+clods*.24));
      float light=.126*patchA.x+.094*patchB.x+.126*clods+.096*q.z+.077*fine;
      // Hooves churn the centre, iron wheels compact the ruts. Raise the
      // crumbled lips, with a narrow second cut in places.
      float clay=.041*wash-.154*rut+.051*lip-.11*cut*(.54-patchB.x);
      vec3 earth=vec3(.567,.452,.318)+light+clay+rock*.33;
      earth-=vec3(.169,.102,.047)*verge+vec3(.128,.056,.069)*grass;
      earth+=vec3(-.018,.01,.046)*chips;
      float mud=-.036*rut+.008*lip-.014*cut+.013*clods+.013*chips+.003*q.z;
      // The graded bed narrows into the countryside. Individual setts
      // disappear into the sand before the entire stone course gives way.
      vec2 paved=vec2(vUv.x,t/${span})+patchB.xy*vec2(.008,.004)+q.xy*vec2(.003,.001);
      vec3 stone=texture2D(map,paved).rgb;
      float shoulder=smoothstep(1.418,1.447,abs(x));
      float life=.76*p+.33*stone.b+.208*patchB.x+.21*clods-.066*abs(x);
      float face=smoothstep(.416,.492,life)*smoothstep(.035,.161,stone.g)*smoothstep(.07,.23,p);
      float inner=1.-smoothstep(1.66,1.735,abs(x)+q.x*.041);
      float bed=inner*smoothstep(.30,.94,p);
      float hue=.058*(stone.b-.53)+.029*shoulder;
      vec3 tile=vec3(0.,-.029,-.079)+vec3(hue,.19*hue,-.57*hue)
        +stone.r+.68*light-.08*(1.-p)+.11*rock;
      vec3 rgb=mix(earth,vec3(.271,.221,.162)+.55*light,bed);
      rgb=mix(rgb,tile,face);
      rise=mix(mud,.042*stone.g+.004*q.z,face);
      float edge=abs(x-mix(center,0.,p))+.41*patchA.y+.62*clods+.176*q.z-.20*chips;
      float a=1.-smoothstep(.985+.497*p,1.84+.247*p,edge);
      a*=1.-grass*(1.-p)*.32;
      a=max(a,face);
      a*=1.-smoothstep(2.01,2.197,abs(x));
      a*=clamp(trGeom.w*(1.+(1.-trGeom.w)*clods*2.),0.,1.);
      // Packed colour values above are in artist (sRGB) space.
      rgb=clamp(rgb,.04,1.);
      return vec4(rgb*rgb*(.71+.29*rgb),a);
    }
  `;
  const relief=`
    {
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 rx=cross(dy,normal),ry=cross(normal,dx);
      float det=dot(dx,rx)*(gl_FrontFacing?1.:-1.);
      float w=.48*(1.-smoothstep(16.,45.,vViewPosition.z));
      normal=normalize(max(abs(det),1e-9)*normal-sign(det)*w*(dFdx(trHeight)*rx+dFdy(trHeight)*ry));
    }
  `;
  function make(){
    const field=loam();
    const material=new T.MeshStandardMaterial({
      map:coursing(),transparent:true,alphaTest:.027,depthWrite:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,roughness:.977
    });
    material.name='Cart tracks and wayside paving';
    const base=material.onBeforeCompile;
    material.customProgramCacheKey=()=> 'sunder-country-road-1';
    material.onBeforeCompile=function(sh,renderer){
      base.call(this,sh,renderer);
      sh.uniforms.trField={value:field};
      sh.vertexShader='attribute float paving, fade; varying vec4 trGeom;\n'+sh.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntrGeom=vec4((modelMatrix*vec4(position,1.)).xz,paving,fade);');
      sh.fragmentShader=sh.fragmentShader
        .replace('#include <map_pars_fragment>','#include <map_pars_fragment>\n'+paint)
        .replace('#include <map_fragment>','float trHeight; diffuseColor*=trailSurface(trHeight);');
      if(renderer.capabilities.isWebGL2)sh.fragmentShader=sh.fragmentShader
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief);
    };
    material.addEventListener('dispose',()=>{field.dispose();material.map.dispose()});
    return material;
  }
  return {make};
})();
