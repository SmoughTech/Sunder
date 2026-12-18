// Disturbances live in the sea's own fragment shader. Its displaced world
// position follows each crest, while depth, hull masks and shore clipping
// remain native. Nothing here changes wave height, steering or buoyancy.
const Wakes = (() => {
  const T=THREE, cache=new WeakMap();
  const echoes=Array.from({length:7},()=>new T.Vector4());
  const hulls=[new T.Vector4(),new T.Vector4()], speeds=[new T.Vector4(),new T.Vector4()];
  const u={
    wakeEcho:{value:echoes},wakeHull:{value:hulls},wakeMotion:{value:speeds},
    echoCount:{value:0},hullCount:{value:0},wakeTime:{value:0},
    wakeBody:{value:new T.Vector4(0,0,0,0)}
  };
  const header=`
    uniform vec4 wakeEcho[7],wakeHull[2],wakeMotion[2];
    uniform int echoCount,hullCount;
    uniform float wakeTime;
    uniform vec4 wakeBody;
    float wakeGrain(vec2 p){
      vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    float wakeNoise(vec2 p){
      vec2 q=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(wakeGrain(q),wakeGrain(q+vec2(1,0)),f.x),
                 mix(wakeGrain(q+vec2(0,1)),wakeGrain(q+1.),f.x),f.y);
    }
    // A staggered field of bubbles stays behind in the world while the
    // crest moves through. Ease the small scale down at high zoom.
    float wakeFroth(vec2 p,float px){
      vec2 q=p+vec2(.044,-.058)*wakeTime;
      float billow=wakeNoise(q*5.6);
      float fine=wakeNoise(p*18.8+billow*2.2+vec2(.73,.54)*wakeTime);
      float fade=1.-smoothstep(.035,.09,px);
      return smoothstep(.28,.78,mix(billow,fine,.51*fade));
    }
    float wakeBand(float d,float r){
      return 1.-smoothstep(.1*r,r,abs(d));
    }
    // Pair a trough and a crest, widening them when a ripple drops below
    // a pixel in size. Independent lifetimes keep the rain asynchronous.
    float wakeDrop(vec2 s,float time,float px){
      vec2 cell=floor(s);
      vec3 h=fract(cell.xyx*vec3(.1031,.1030,.0973));
      h+=dot(h,h.yzx+33.33);
      vec3 rn=fract((h.xxy+h.yzz)*h.zyx);
      float t=time*(1.46+.35*rn.z)+rn.x;
      float age=fract(t);
      vec2 o=fract(rn.yz+floor(t)*vec2(.618,.382));
      float d=length(fract(s)-.5-(o-.5)*.46)-(.02+.19*age);
      float w=.023+.65*px;
      float pair=wakeBand(d,w)-.63*wakeBand(d+w,w);
      float sheen=.68+.32*sin(22.*s.x-8.*s.y+rn.z);
      return pair*smoothstep(0.,.07,age)*(1.-age)*(.56+.44*rn.y)*sheen*.023/w;
    }
    // The two divergent ridges travel out from the bow. Bubbles break at
    // the shoulders and churn between the second pair behind the transom.
    float hullWake(vec2 p, vec4 boat, vec4 motion, float chop, float px, float t){
      vec2 q=p-boat.xy;
      float x=dot(q,vec2(boat.w,-boat.z)),z=dot(q,boat.zw);
      float L=motion.x,B=motion.y, aft=max(0.,-z-L);
      float run=motion.z*(4.7+L*1.9);
      if(z>L+.22 || aft>run || abs(x)>B*1.6+max(0.,L-z)*.54)return 0.;
      float k=(L-z)/L;
      float width=.079+.085*B+.47*px;
      float span=B*(1.-pow(max(0.,1.-max(0.,k)*1.41),2.));
      float ridge=span+max(0.,.27*(.47*L-z));
      float froth=wakeFroth(p,px);
      float foam=clamp(.42+.15*chop+.09*sin(x*8.+z*6.+t*4.1)+.47*(froth-.5),0.,1.);
      float line=abs(x)-ridge-.078*chop-.14*(froth-.35);
      float front=smoothstep(-.08,.13,k)*(1.-smoothstep(.32,2.1,k));
      float bow=wakeBand(line,1.7*width)*front;
      bow+=.37*wakeBand(line-2.4*width,width)*front;
      if(aft>.0){
        float side=abs(x-motion.w*aft*aft+.09*chop), fan=B*.73+.29*aft;
        float spread=width+aft*.068;
        float churn=(1.-smoothstep(.25*fan,fan+.2,side))*foam;
        float tail=.8*wakeBand(side-fan,spread)+.67*churn;
        bow+=tail*smoothstep(0.,.25,aft)*(1.-smoothstep(.01,1.,aft/run));
      }
      return motion.z*bow*(.03+.89*froth*froth)*(.16+.84*foam);
    }
  `;
  const disturb=`
    float wakeRange=distance(cameraPosition,vWorld);
    float wakePx=max(.003,length(fwidth(p))*.68);
    float wakeLight=0., wakeFoam=0.;
    if(uRain>.01 && wakeRange<46.){
      float splash=wakeDrop(p,wakeTime,wakePx)
          +.64*wakeDrop(mat2(.92,.39,-.39,.92)*p*1.34+7.,wakeTime*.91,wakePx*1.34);
      wakeLight+=splash*uRain*.37*(1.-smoothstep(17.,46.,wakeRange));
    }
    vec2 trail=p-wakeBody.xy;
    if(dot(trail,trail)<6.25 && dot(wakeBody.zw,wakeBody.zw)>.01){
      float speed=length(wakeBody.zw);
      vec2 heading=wakeBody.zw/speed;
      float back=.39-dot(trail,heading);
      float span=abs(dot(trail,vec2(-heading.y,heading.x)));
      float froth=wakeFroth(p,wakePx);
      float shoulder=.08+.36*back+.06*n1+.1*(froth-.5);
      float curl=wakeBand(span-shoulder,.1+.05*max(back,0.));
      float bubbles=.31*(1.-smoothstep(.06,max(.07,shoulder),span));
      float wash=smoothstep(.0,.3,back)*(1.-smoothstep(.31,2.3,back));
      wakeFoam+=speed*(curl+bubbles)*wash*(.09+.65*froth*froth);
    }
    for(int i=0;i<7;i++){
      if(i>=echoCount)break;
      vec4 pulse=wakeEcho[i];
      vec2 offset=p-pulse.xy;
      if(dot(offset,offset)>5.5)continue;
      float rr=length(offset);
      float d=rr-pulse.z+.027*n1;
      float w=.041+.66*wakePx+.015*pulse.z;
      float stepWave=wakeBand(d,w)-.74*wakeBand(d+w,w)+.47*wakeBand(d+w*2.2,w);
      float facing=.58+.42*dot(offset,vec2(.6,.8))/max(.01,rr);
      wakeLight+=stepWave*pulse.w*(.23+.079*n1)*facing;
      float bubbles=wakeBand(d+.07,w*1.95)*(.05+.35*lace);
      wakeFoam+=pulse.w*bubbles*(1.-smoothstep(.18,.75,pulse.z));
    }
    for(int j=0;j<2;j++){
      if(j>=hullCount)break;
      wakeFoam+=hullWake(p,wakeHull[j],wakeMotion[j],n1,wakePx,wakeTime);
    }
    float waveMask=(1.-smoothstep(48.,81.,wakeRange))*(1.-uDive)*smoothstep(.0,.14,vDepth);
    float crest=clamp(wakeFoam*.8+max(0.,wakeLight),0.,.88)*waveMask;
    col*=1.+max(-.44,min(0.,wakeLight))*waveMask;
    col=mix(col,vec3(.73,.91,.97)*(uAmb+uSunCol*.54),crest);
    a=max(a,crest);
  `;

  let drawn;
  function apply(mesh){
    const source=mesh.material;
    let coated=cache.get(source);
    if(!coated){
      const marker='gl_FragColor = vec4(col, a);';
      if(!source.fragmentShader.includes(marker))return;
      // Keep a few of the tiny native impacts between the larger rings.
      const body=source.fragmentShader.replace('uRain * 0.3','uRain * 0.06');
      coated=new T.ShaderMaterial({
        name:source.name+' · wakes',uniforms:{...source.uniforms,...u},
        vertexShader:source.vertexShader,fragmentShader:header+body.replace(marker,disturb+marker),
        depthTest:source.depthTest,depthWrite:source.depthWrite,transparent:source.transparent,
        side:source.side,fog:source.fog,blending:source.blending,lights:source.lights,toneMapped:source.toneMapped
      });
      cache.set(source,coated);
      const release=()=>{cache.delete(source);coated.dispose();source.removeEventListener('dispose',release)};
      source.addEventListener('dispose',release);
    }
    drawn={mesh,source,coated};
    mesh.material=coated;
  }
  function restore(){
    if(drawn && drawn.mesh.material===drawn.coated)drawn.mesh.material=drawn.source;
    drawn=null;
  }
  // Read the signed centreline offsets of the current art only when a
  // new ring is born. It can then drift downstream even if the player stops.
  function flow(w,x,z){
    w.vx=w.vz=0;
    const uniforms=Sea.mesh.material.uniforms;
    const chart=uniforms.uRiverChart?.value.image, corner=uniforms.uRiverMin?.value;
    if(!chart || !corner)return;
    const ix=Math.round(x-corner.x),iy=Math.round(z-corner.y);
    if(ix<1||iy<1||ix>=chart.width-1||iy>=chart.height-1)return;
    const k=(iy*chart.width+ix)*4, data=chart.data;
    if(!data[k+3])return;
    const east=data[k+1]&&(!data[k+2]||Math.abs(data[k+1]-128)<48);
    const j=k+(east?1:2),step=east?4:4*chart.width;
    if(!data[j-step]||!data[j+step])return;
    const slope=(data[j-step]-data[j+step])/16;
    const speed=(data[k+3]/255)*.65/Math.sqrt(1+slope*slope);
    w.vx=speed*(east?1:slope);w.vz=speed*(east?slope:1);
  }
  const pulses=echoes.map(()=>({energy:0}));
  let latest=0,clock=0,last,emitted=0,side=1,swimming=false,left=false,right=false;
  function emit(x,z,energy){
    const w=pulses[latest];latest=(latest+1)%pulses.length;
    w.x=x;w.z=z;w.energy=energy;w.start=emitted=clock;
    flow(w,x,z);
  }
  function player(f){
    const c=f.actor;
    u.wakeBody.value.set(0,0,0,0);
    if(!c?.pos||Net.deck||c.mountC?.D?.boat||c.hiddenFx||c.rag||Net.dive>.35||c.alive===false){
      swimming=false;return;
    }
    const {x,z}=c.pos, l=c.feet?.[0], r=c.feet?.[1];
    const foot=l?.t===1&&left?l:r?.t===1&&right?r:null;
    left=l?.t<1;right=r?.t<1;
    const deep=c.swimming||Net.swim;
    if(!deep && (c.groundY||0)+(c.airY||0)>SH.WL+.03){ swimming=false;return; }
    const depth=SH.waterDepth(x,z);
    if(depth<.04){swimming=false;return}
    const v=Math.hypot(c.vel?.x||0,c.vel?.z||0),since=clock-emitted;
    if(v>.25){
      const gain=Math.min(1/v,.44)*(deep?1:.38);
      u.wakeBody.value.set(x,z,c.vel.x*gain,c.vel.z*gain);
    }
    if(deep){
      // Native strokes alternate right and left once per half arm cycle.
      const phase=Math.sin(G.time*(v>.3?5:2.2))>0?1:-1;
      const hand=phase>0?c.joints?.haR:c.joints?.haL;
      if(!swimming)emit(x,z,.78);
      else if((phase!==side&&since>.24)||since>1.6){
        const use=hand&&Math.hypot(hand.x-x,hand.z-z)<1.15;
        emit(use?hand.x:x,use?hand.z:z,.36+.45*clamp(v/2,0,1));
      }
      side=phase;
    } else if(since>.11 && foot && Math.hypot(foot.cur.x-x,foot.cur.z-z)<1){
      emit(foot.cur.x,foot.cur.z,clamp(.36+.14*v,.4,.94));
    } else if(v>.3 && since>.39)emit(x,z,.57);
    swimming=deep;
  }
  const turns=new WeakMap();
  function vessels(f){
    // The two nearest underway hulls, with a damped turn rate to curve
    // the trailing foam in the direction the stern just came from.
    let count=0, nearest=Infinity;
    const ctr=G.camTarget;
    for(const e of Net.chars.values()){
      const c=e.c;
      if(!c?.D?.boat||c.state==='dead'||c.gone||c.root?.visible===false||c.fow||c.root?.parent===Park)continue;
      const B=SH.BOATS[c.sp];
      if(!B)continue;
      const dx=c.pos.x-ctr.x,dz=c.pos.z-ctr.z,dist=dx*dx+dz*dz;
      if(dist>68*68)continue;
      const yaw=c.rYaw??c.yaw,fx=Math.sin(yaw),fz=Math.cos(yaw);
      const speed=c.vel.x*fx+c.vel.z*fz;
      const target=Math.sqrt(clamp((speed-.12)/(B.run*.75),0,1));
      let m=turns.get(c);
      if(!m || Math.abs(f.time-m.last)>.4){
        m={yaw,last:f.time,intensity:target,bend:0};turns.set(c,m);
      }
      const t=f.dt;
      m.intensity+=(target-m.intensity)*Math.min(1,t*(speed>.25?3:1.75));
      const turn=Math.sin(yaw-m.yaw)/Math.max(.001,t);
      const bend=clamp(.42*turn/Math.max(1,speed),-.36/B.beam,.36/B.beam);
      m.bend+=(bend-m.bend)*Math.min(1,t*3);m.last=f.time;m.yaw=yaw;
      if(m.intensity<.025)continue;
      let slot=0;
      if(count){
        if(count===2 && dist>=(hulls[1].x-ctr.x)**2+(hulls[1].y-ctr.z)**2)continue;
        if(dist<nearest){ hulls[1].copy(hulls[0]);speeds[1].copy(speeds[0]); }
        else slot=1;
      }
      hulls[slot].set(c.pos.x,c.pos.z,fx,fz);
      speeds[slot].set(B.len*.5,B.beam*.5,m.intensity,m.bend);
      nearest=Math.min(nearest,dist);count=Math.min(2,count+1);
    }
    u.hullCount.value=count;
  }
  function hide(){
    restore();
    last=null;swimming=left=right=false;
    for(const w of pulses)w.energy=0;
    u.hullCount.value=u.echoCount.value=0;
  }
  function update(f){
    const mesh=Sea.mesh;
    if(!Sea.on||!mesh?.visible||!mesh.material?.isShaderMaterial||Net.dive>.45){
      if(last)hide();return;
    }
    const p=f.actor?.pos||G.camTarget;
    if(!last||f.actor!==last.actor||f.seed!==last.seed||Math.abs(f.time-last.time)>1||
       Math.abs(p.x-last.x)>3||Math.abs(p.z-last.z)>3){
      hide();last={actor:f.actor,seed:f.seed};emitted=clock;
    }
    last.time=f.time;last.x=p.x;last.z=p.z;
    clock+=f.dt;u.wakeTime.value=f.time%8192;
    player(f);vessels(f);
    let count=0;
    for(const w of pulses){
      if(!w.energy)continue;
      const age=clock-w.start,life=1.54;
      if(age>=life){w.energy=0;continue}
      const energy=w.energy*(1-age/life)**1.55*Math.min(1,age*14);
      echoes[count++].set(w.x+w.vx*age,w.z+w.vz*age,.055+age*(1.45-.25*age),energy);
    }
    u.echoCount.value=count;
    if(count||u.hullCount.value||f.rain>.01||u.wakeBody.value.z||u.wakeBody.value.w)apply(mesh);
  }
  return {update,hide,restore};
})();
