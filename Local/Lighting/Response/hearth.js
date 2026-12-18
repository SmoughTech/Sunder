// A settlement's masonry, casements and candleholders share one box batch.
// No meshes are attached to the native houses. Their existing roof and wall
// fade values control the matching additions, including the shadow pass.
const Hearth = (() => {
  const T=THREE, lights=[], sat=x=>Math.max(0,Math.min(1,x));
  const distance=(x,z)=>(x-G.camTarget.x)**2+(z-G.camTarget.z)**2;
  let town, veils, hot=false;

  function makeTown(place) {
    const stones=[], groups=[], stacks=[], panes=[], candles=[];
    function section(controller,seed) {
      const g={controller,seed,first:stones.length,end:stones.length,strength:1,heat:0};
      groups.push(g);
      return g;
    }
    function box(x,y,z,w,h,d,hex,heat=0) {
      stones.push({x,y,z,w,h,d,hex,heat});
      groups[groups.length-1].end=stones.length;
    }
    for (const h of place.houses) {
      const roof=Town.roofs.find(r=>r.h===h);
      if(!roof)continue;
      const smith=h.kind==='smithy', inn=h.kind==='tavern', forge=smith&&place===TOWN;
      const seed=h.cx*2.017+h.cz*5.71, along=h.w>=h.d;
      // Put the smith's flue over the existing forge. All other stacks sit
      // below the ridge so the stone flashing seals both versions of the roof.
      const rise=Math.tan(.62)*(Math.min(h.w,h.d)*.5+.35);
      const side=inn||Math.sin(seed*13)>0?1:-1, alongRoof=side*(Math.max(h.w,h.d)*.5-1.28);
      const x=h.cx+(forge?-1.9:along?alongRoof:.82);
      const z=h.cz+(forge?-1.5:along?-.82:alongRoof);
      const top=2.84+rise+(smith? .76:inn? .87:.59);
      const base=forge?2.57:2.15+rise;
      const g=section(roof,seed);
      const a=smith? .32:inn? .29:.24;
      const palette=smith?[0x534a41,0x61564a,0x4e4440]:[0x975941,0x83553e,0x714735];
      const rows=Math.ceil((top-base)/.185), step=(top-base)/rows;
      box(x,(base+top)*.5,z,2*a-.026,top-base,2*a-.026,0x402e22);
      for(let j=0;j<rows;j++) {
        const y=base+(j+.5)*step, cut=(j%2? .19:-.19)*a;
        for(const s of [-1,1]) {
          const w=a+s*cut-.012, pos=s*(a-.5*w);
          box(x+(j%2?pos:0),y,z+(j%2?0:pos),j%2?w:a*2,step-.014,j%2?a*2:w,palette[(j+(s+1)/2)%3]);
        }
      }
      box(x,top-.155,z,2*a+.077,.068,2*a+.077,0x53372b);
      box(x,top-.01,z,2*a-.035,.032,2*a-.035,0x100905);
      for(const s of [-1,1]){
        box(x+s*a,top+.053,z,.147,.14,2*a+.145,0x826955);
        box(x,top+.053,z+s*a,2*a-.147,.14,.147,0x735d4b);
      }
      stacks.push({x,y:top+.09,z,g,smith,inn});

      // Choose an actual timber bay, never a doorway or an open forge front.
      for(const wall of h.walls){
        const w=wall.x1-wall.x0,d=wall.z1-wall.z0,wide=w>d;
        const span=Math.max(w,d), bays=Math.max(1,Math.round(span/2.1));
        const midX=(wall.x0+wall.x1)*.5,midZ=(wall.z0+wall.z1)*.5;
        const nx=wide?0:Math.sign(midX-h.cx),nz=wide?Math.sign(midZ-h.cz):0;
        const fade=Town.faders.find(f=>f.box===wall);
        if(!fade || span<1.38)continue;
        for(let i=0;i<bays;i++){
          if(bays>1 && i!==(nx+nz>0?Math.floor(bays/2):Math.floor((bays-1)/2)))continue;
          const s=((i+.5)/bays-.5)*span;
          const x=midX+(wide?s:nx*(w/2+.044)),z=midZ+(wide?nz*(d/2+.044):s);
          const y=1.37, ww=inn? .98:smith? .70:.86;
          const g=section(fade,seed+nx*4.32+nz*7+i);
          g.lamp=inn?1.19:smith? .74:.68+.245*Math.sin(g.seed);
          const frame=(u,v,depth,width,height,thick,col,k=0)=>
            box(x+nz*u+nx*depth,y+v,z-nx*u+nz*depth,wide?width:thick,height,wide?thick:width,col,k);
          frame(0,0,.01,ww+.17,.99,.085,0x281a12);
          for(const t of [-1,1]) {
            frame(t*(ww/2+.028),0,.081,.078,.94,.118,0x644224);
            frame(0,t*.453,.083,ww+.23,.097,.145,0x775335);
            for(const v of [-1,1])
              frame(t*ww*.25,v*.197,.059,ww*.5-.015,.39,.028,0x211b16,(v===1? .82:1.12)*(t===1? .93:1.08));
          }
          frame(0,0,.087,.042,.84,.054,0x301f14);
          frame(0,0,.087,ww,.046,.055,0x40291a);
          frame(0,-.516,.14,ww+.27,.063,.31,0x4c3623);
          // The same opening on the inner face, with cool glass when seen
          // from inside the room. Shutters sit flush behind the table edge.
          const inner=-(wide?d:w)-.095;
          frame(0,0,inner,ww+.12,.98,.058,0x422b19);
          frame(0,0,inner-.041,ww,.82,.046,0x263744,.05);
          frame(0,0,inner-.079,.042,.86,.032,0x4c2a1c);
          frame(0,0,inner-.079,ww,.04,.032,0x402519);
          frame(0,-.48,inner-.092,ww+.21,.066,.173,0x623b26);
          panes.push({x:x+nx*.18,y,z:z+nz*.18,g,nx,nz,inn,power:0});
        }
      }
      if(inn){
        const g=section(null,seed);
        // Table heights follow Town.buildParts. No new walkable obstacles.
        for(const [dx,dz] of [[-1.5,-1.2],[1.2,1.2],[1.5,-1.4]]){
          const x=h.cx+dx,z=h.cz+dz;
          box(x,.807,z,.21,.034,.21,0x543520);
          box(x,.89,z,.075,.15,.075,0xe1b874,.23);
          box(x,.997,z,.035,.067,.035,0xffac32,3);
          candles.push({x,z,y:1.0,g,phase:x*.64+z*1.4});
        }
        const x=h.cx-h.w*.5;
        panes.push({x,y:1.25,z:h.cz,nx:-1,nz:0,g,inn:true,door:true,power:0});
      }
    }

    const geom=new T.BoxGeometry(1,1,1);
    const bits=new T.InstancedBufferAttribute(new Float32Array(stones.length*3),3);
    geom.setAttribute('hearth',bits.setUsage(T.DynamicDrawUsage));
    const brick=new T.MeshStandardMaterial({roughness:.89});
    const shadow=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
    for (const m of [brick,shadow]) {
      const original=m.onBeforeCompile;
      m.customProgramCacheKey=()=>m===brick?'hearth:stone:1':'hearth:shade:1';
      m.onBeforeCompile=function(sh,renderer) {
        original.call(this,sh,renderer);
        sh.vertexShader='attribute vec3 hearth; varying vec2 lit;\n'+sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n lit=vec2(hearth.x,hearth.y*hearth.z);');
        sh.fragmentShader='varying vec2 lit;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          // Screen-door fade preserves the depth of the original roof/wall.
          if(lit.x < .999 && lit.x <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))))) discard;
        `).replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          totalEmissiveRadiance+=vec3(1.42,.526,.082)*lit.y;
        `);
      };
    }
    const mesh=new T.InstancedMesh(geom,brick,stones.length);
    const mat=new T.Matrix4(),color=new T.Color();
    stones.forEach(({x,y,z,w,h,d,hex,heat},i)=>{
      mesh.setMatrixAt(i,mat.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,color.setHex(hex));
      bits.setXYZ(i,1,0,heat);
    });
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    mesh.customDepthMaterial=shadow;
    mesh.name='Hearth · flues, leaded casements and candles';
    scene.add(mesh);
    return {place,stacks,panes,candles,groups,mesh,bits,dispose(){
      scene.remove(mesh);mesh.dispose?.();geom.dispose();brick.dispose();shadow.dispose();
    }};
  }

  // Premultiplied smoke and additive firelight share a single draw. A zero
  // destination attenuation makes sparks and light pools purely additive.
  function makeVeils() {
    const capacity=448, g=new T.InstancedBufferGeometry(), quad=new T.PlaneGeometry(2,2);
    g.index=quad.index;g.setAttribute('position',quad.attributes.position);
    function field(name){
      const attr=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
      g.setAttribute(name,attr.setUsage(T.DynamicDrawUsage));return attr;
    }
    const at=field('centerRadius'),axis=field('axisMode'),energy=field('energy');
    const m=new T.ShaderMaterial({
      transparent:true,premultipliedAlpha:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
      uniforms:{detail:{value:GX.tex('detail')},fogRange:{value:new T.Vector2()}},
      vertexShader:`
        attribute vec4 centerRadius, axisMode, energy;
        varying vec2 q;
        varying vec4 tint;
        varying float mode;
        uniform vec2 fogRange;
        void main(){
          mode=axisMode.w; q=position.xy;
          vec2 n=axisMode.xy;
          vec2 p=q*centerRadius.w*vec2(1.,axisMode.z);
          vec4 eye=viewMatrix*vec4(centerRadius.xyz,1.);
          if(mode==1.) eye.xyz+=mat3(viewMatrix)*vec3(n.y*p.x+n.x*p.y,0.,-n.x*p.x+n.y*p.y);
          else if(mode==2.) eye.xyz+=mat3(viewMatrix)*vec3(n.y*p.x,p.y,-n.x*p.x);
          else eye.xy+=p;
          gl_Position=projectionMatrix*eye;
          tint=energy;
          tint.a*=1.-smoothstep(fogRange.x,fogRange.y,-eye.z);
        }`,
      fragmentShader:`
        uniform sampler2D detail;
        varying vec2 q; varying vec4 tint; varying float mode;
        void main() {
          float r=dot(q,q);
          if(mode>2.5 && mode<3.5){
            vec2 uv=mat2(.19,.09,-.09,.19)*q+vec2(.12,.21)*tint.g;
            float layers=texture2D(detail,uv).r*.65+texture2D(detail,uv*2.19).g*.35;
            float w=max(0.,1.-r+(.64*layers-.35));
            float a=tint.a*w*w*(1.-smoothstep(.57,1.,r));
            gl_FragColor=vec4(tint.r,tint.r*.98,tint.r*.93,1.)*a;
          } else {
            float mask=max(0.,1.-r);
            float profile=mode>3.5?mask:mask*mask;
            if(mode<.5)profile*=.23+.77*exp(-6.*r);
            gl_FragColor=vec4(tint.rgb*(tint.a*profile),0.);
          }
        }`
    });
    const mesh=new T.Mesh(g,m);
    mesh.frustumCulled=false;mesh.renderOrder=3;
    mesh.name='Hearth · plume and firelight';scene.add(mesh);
    let count=0;
    return {mesh,start(){count=0},
      add(x,y,z,radius,ratio,mode,alpha,nx=0,nz=1,r=1,b=.43,c=.105){
        if(alpha<.001 || count>=capacity)return;
        at.setXYZW(count,x,y,z,radius);
        axis.setXYZW(count,nx,nz,ratio,mode);
        energy.setXYZW(count,r,b,c,alpha);
        count++;
      },
      finish(){
        g.instanceCount=count;mesh.visible=count>0;
        if(count){m.uniforms.fogRange.value.set(scene.fog?.near||20,scene.fog?.far||80);
          at.needsUpdate=axis.needsUpdate=energy.needsUpdate=true;}
      }
    };
  }
  function flame(t,phase) {
    return .91+.06*Math.sin(t*4.34+phase)+.051*Math.sin(t*8.7+phase*3.1)+.025*Math.sin(t*17.83+phase*.5);
  }
  function fires(f,night,w) {
    const gl=Flames.mesh;
    if(!gl?.visible)return;
    const pos=Flames.aPos.array,size=Flames.aSz.array;
    // The game has already ordered this buffer by distance and removed
    // unlit torches and extinguished fires. Don't touch the light pool.
    for(let i=0;i<Math.min(gl.geometry.instanceCount,16);i++){
      const j=i*3,x=pos[j],y=pos[j+1],z=pos[j+2],h=size[j+1],r=size[j];
      const fall=sat((900-distance(x,z))/500);
      if(fall===0)continue;
      const seed=x*1.31+z*.77;
      const s=flame(f.time,seed)*fall;
      veils.add(x,y+.33*h,z,1.59*r,1,0,s*(.093+.143*night));
      // A broader grazing pool on the stone below a free-standing brazier.
      if(y>1.18&&y<1.26&&r>.32 && town?.mesh.visible)veils.add(x,.027,z,1.71,1,1,s*(.019+.085*night));
      for(let k=0;k<5;k++){
        const a=seed+k*2.39996, life=f.time*(.44+.083*k)+a, u=life-Math.floor(life);
        const v=u*u*.69*h, sweep=Math.sin(a+u*4.3)*r*.46;
        const px=x+w.x*w.k*v+w.z*sweep, pz=z+w.z*w.k*v-w.x*sweep;
        const alpha=Math.sin(Math.PI*u)*s*(.95-.58*f.rain);
        veils.add(px,y+h*(.31+u*(1.27+.27*Math.sin(2*a))),pz,.011+.013*r,1.74,4,alpha,0,1,1,.49+.37*(1-u),.20);
      }
    }
  }

  function houseEffects(f,night,w) {
    const {stacks,groups,bits,panes,candles}=town;
    for(const g of groups){
      const fade=sat(((g.controller?.fade??1)-.5)*2);
      g.strength=fade;
      g.heat=(.01+.86*night)*(g.lamp??1)*flame(f.time*.52,g.seed);
      for(let i=g.first;i<g.end;i++) {
        bits.array[i*3]=fade;
        bits.array[i*3+1]=g.heat;
      }
    }
    bits.needsUpdate=true;
    for(const p of stacks){
      const {x,y,z,g,inn,smith}=p;
      if(g.strength===0)continue;
      const wind=Math.min(2.8,w.k), seed=g.seed;
      const chimney=smith? .365:inn? .293:.131+.046*night;
      const tint=smith ? .45-.226*f.day*(1-f.rain) : .59+.245*f.day;
      for(let i=0;i<19;i++){
        // The oldest puffs begin high and move horizontally faster than
        // fresh plumes. Vary undulation at the source, then advect it.
        const life=f.time*(smith? .278:.239)+i/19+seed,u=life-Math.floor(life);
        const theta=f.time*1.44-u*6.45+seed*2.56;
        const drift=wind*u*(.56+3.32*u);
        const side=(.33*Math.sin(theta)+.189*Math.sin(2.18*theta+seed))*u;
        const px=x+w.x*drift+w.z*side, pz=z+w.z*drift-w.x*side;
        const height=1.42*u+2.92*(1-Math.exp(-u))/(1+wind*.4);
        const strength=chimney*g.strength*(1-u)*(1-.62*u)*sat(u*26)*(.94+.17*Math.sin(theta));
        veils.add(px,y+height,pz,.237+u*(1.15+.19*Math.sin(theta)),1.12,3,strength,0,1,tint,i+seed%15,0);
      }
    }
    for(const p of panes){
      const {x,y,z,g,inn,door,nx,nz}=p;
      const intensity=night*g.strength*flame(f.time*.52,g.seed)*(g.lamp??1)*.92;
      p.power=sat(intensity*(door? .94:.78));
      if(p.power<=.008)continue;
      // A shallow light wash along the plaster, then a broader pool under
      // the sill, oriented along the facade and its outward normal.
      if(!door)veils.add(x,y,z,1.04,.94,2,.23*intensity,nx,nz);
      veils.add(x+nx*.58,.025,z+nz*.58,door?1.24:.87,door?1.78:1.36,1,(door? .27:.153)*intensity,nx,nz);
      if(nx*(camera.position.x-x)+nz*(camera.position.z-z)>0)lights.push(p);
    }
    for(const p of candles){
      const {x,y,z,phase}=p;
      const glow=flame(f.time,phase)*(.28+night*.72);
      veils.add(x,y,z,.32,1,0,.57*glow);
      veils.add(x,y+.021,z,.026,2.2,4,.91,0,1,1,.8,.34);
      veils.add(x,.795,z,.495,1,1,.36*glow);
      veils.add(x,.019,z,1.55,1,1,.17*glow);
    }
    lights.sort((a,b)=>distance(a.x,a.z)-distance(b.x,b.z));
  }
  const near=p=>distance(p.cx,p.cz)<(p.half+60)**2;
  function update(f) {
    lights.length=0;
    const place=near(TOWN)?TOWN:FORTS_C.find(near);
    if(place&&Town.built&&place!==town?.place){
      town?.dispose();town=makeTown(place);
    }
    if(town)town.mesh.visible=!!place;
    if(!veils && !place && !Flames.mesh?.visible)return;
    if(!veils)veils=makeVeils();
    veils.start();
    const night=1-f.day*(1-.52*f.rain);
    if(place&&town)houseEffects(f,night,Weather.wind);
    fires(f,night,Weather.wind);
    veils.finish();
    if(!hot){if(town?.mesh.visible)renderer.shadowMap.needsUpdate=true;hot=true;}
  }
  function hide() {
    if(town)town.mesh.visible=false;
    if(veils)veils.mesh.visible=false;
    lights.length=0;
    if(hot){if(town)renderer.shadowMap.needsUpdate=true;hot=false;}
  }
  return {update,hide,lights};
})();
