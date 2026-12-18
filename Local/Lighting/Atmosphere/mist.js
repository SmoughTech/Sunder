// A local map of the air just above the terrain. The right half stores the
// particles' scatter colour, the left half stores the ground and moisture.
// Use one filtered texture and no extra geometry, including over the sea.
const RiverMist = (() => {
  const T=THREE, N=72, STEP=3.5, SIZE=N*STEP, WL=SH.WL;
  const uniform=(value)=>({value});
  const uniforms={
    mistField:uniform(null),
    mistOrigin:uniform(new T.Vector2()),
    mistDrift:uniform(new T.Vector4()),
    mistSky:uniform(new T.Vector4()),
    mistAir:uniform(new T.Vector4())
  };
  // sRGB scatter, humidity, persistent haze, dry dust, water vapour.
  const profiles={
    meadow:  [199,217,216, .09,.06,0,1],
    plains:  [221,214,188, .14,.09,.13,1],
    forest:  [155,205,193, .34,.31,0,1],
    swamp:   [166,201,170, .53,.66,0,1],
    taiga:   [171,201,221, .28,.25,0,.94],
    snow:    [202,222,247, .14,.42,0,.72],
    badlands:[245,174,110, .03,.37,1,.82],
    ash:     [198,149,127, .04,.56,.87,.75],
    isle:    [156,216,222, .19,.22,0,.85],
    sea:     [147,197,216, .06,.18,0,.39],
    fae:     [192,164,237, .45,.59,0,.87],
    tide:    [235,216,178, .16,.24,.07,.87]
  };
  const air=SH.BIOMES.map(b=>profiles[b.id] || profiles.meadow);
  let terrain=null,centreX=0,centreZ=0;
  const D=N+6, H=new Float32Array(D*D), water=new Float32Array(D*D);
  const profile=new Uint8Array(D*D);
  const sat=x=>Math.min(1,Math.max(0,x));
  function survey(x,z) {
    const land=SH.terrain();
    if(!land)return false;
    // The same world samples are reused on either side of a refresh.
    if(land===terrain && Math.abs(x-centreX)<30 && Math.abs(z-centreZ)<30)return true;
    const cell=12*STEP;
    const nextX=Math.round(x/cell)*cell,nextZ=Math.round(z/cell)*cell;
    const dx=(nextX-centreX)/STEP,dz=(nextZ-centreZ)/STEP;
    const moving=land===terrain && Math.abs(dx)<D && Math.abs(dz)<D;
    centreX=nextX;centreZ=nextZ;
    const ox=centreX-SIZE*.5,oz=centreZ-SIZE*.5;
    uniforms.mistOrigin.value.set(ox,oz);
    if(!uniforms.mistField.value){
      const tex=new T.DataTexture(new Uint8Array(N*N*8),2*N,N,T.RGBAFormat);
      tex.name='Sunder · lowland air';
      tex.magFilter=tex.minFilter=T.LinearFilter;
      uniforms.mistField.value=tex;
    }
    const tex=uniforms.mistField.value, data=tex.image.data;
    // Preserve the overlapping source samples. A normal crossing needs
    // only twelve fresh rows or columns, even at full camera zoom.
    const left=Math.max(0,-dx),right=Math.min(D,D-dx);
    if(moving)for(let n=0;n<D;n++){
      const j=dz<0?D-n-1:n;
      if(j+dz<0 || j+dz>=D)continue;
      const a=(j+dz)*D+dx+left,b=a+right-left,c=j*D+left;
      H.copyWithin(c,a,b);water.copyWithin(c,a,b);profile.copyWithin(c,a,b);
    }
    for(let j=0,k=0;j<D;j++)for(let i=0;i<D;i++,k++) {
      if(moving&&i>=left&&i<right&&j+dz>=0&&j+dz<D)continue;
      const wx=ox+(i-2.5)*STEP,wz=oz+(j-2.5)*STEP;
      const h=SH.terrainH(wx,wz);
      H[k]=Math.max(WL,h);
      water[k]=sat((WL+.35-h)*1.7);
      profile[k]=SH.biomeAt(wx,wz);
    }
    // Match the bank even where a tributary cuts a narrow gorge. Broad
    // hollows collect mist, exposed ridges shed it, sharp biome edges blend.
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const k=(j+3)*D+i+3,t=(2*j*N+i)*4,p=t+4*N,h=H[k];
      const hill=(H[k-3]+H[k+3]+H[k-3*D]+H[k+3*D])*.25;
      const basin=sat((hill-h-.13)*.45);
      const wet=(water[k-2]+water[k+2]+water[k-2*D]+water[k+2*D])*.125+
          (water[k-1]+water[k+1]+water[k-D]+water[k+D])*.125;
      const b=profile[k],C=air[b],L=air[profile[k-2]],R=air[profile[k+2]],A=air[profile[k-2*D]],B=air[profile[k+2*D]];
      const fog=C[3]*.4+.15*(A[3]+B[3]+L[3]+R[3]);
      const dust=C[5]*.4+.15*(A[5]+B[5]+L[5]+R[5]);
      const vapour=C[6]*.4+.15*(A[6]+B[6]+L[6]+R[6]);
      const bank=sat(wet*.78+water[k]*.37)*sat(1-(h-WL)*.33);
      const pool=fog+.26*basin*(1-dust)+bank*vapour*.89;
      data[t]=Math.min(255,Math.round((h-WL)*5));
      data[t+1]=Math.round(sat(pool)*255);
      data[t+2]=Math.round(255*(C[4]*.4+.15*(A[4]+B[4]+L[4]+R[4])));
      data[t+3]=Math.round(255*dust);
      for(let m=0;m<3;m++)data[p+m]=Math.round(.4*C[m]+.15*(A[m]+B[m]+L[m]+R[m]));
      data[p+3]=Math.round(bank*255);
    }
    tex.needsUpdate=true;
    terrain=land;
    return true;
  }
  function prepare(f) {
    const target=G.camTarget;
    const live=survey(target.x,target.z);
    const a=ease((f.hour-3.8)/2.15)*(1-ease((f.hour-6.65)/3.35));
    const breeze=sat((f.strength-.55)*.85), storm=sat(f.weather*1.55);
    const sunrise=a*[1,.86,1.08,.83][Weather.season]*(1-.39*breeze)*(1-.68*storm);
    const eddy=f.time*.086;
    uniforms.mistDrift.value.set(f.driftX*.129,f.driftZ*.129,Math.sin(eddy),Math.cos(eddy*.73));
    uniforms.mistSky.value.set(f.day,f.gold,f.moon,storm);
    uniforms.mistAir.value.set(sunrise,breeze,sat(Weather.cover||0),live?1:0);
  }
  function release() {
    uniforms.mistField.value?.dispose();
    uniforms.mistField.value=null;terrain=null;
  }
  const glsl=`
    uniform sampler2D mistField;
    uniform vec2 mistOrigin;
    uniform vec4 mistDrift, mistSky, mistAir;

    vec3 lowMist(vec3 col,vec3 world,float z,float shadow,float sunlit) {
      if(mistAir.w<.5 || z>115.)return col;
      float level=${WL.toFixed(3)};
      // outdoorAir already intersected the ray with the water's surface.
      vec3 ray=airEye-world;
      vec2 uv=clamp((world.xz-mistOrigin)/${SIZE.toFixed(1)},.01,.99);
      vec4 field=texture2D(mistField,vec2(.5*uv.x,uv.y));
      vec4 vapor=texture2D(mistField,vec2(.5+.5*uv.x,uv.y));
      float ground=level+field.x*51.;
      float above=max(0.,world.y-ground);
      if(above>4.8)return col;
      float dawn=mistAir.x, breeze=mistAir.y, frost=mistAir.z;
      float day=mistSky.x, amber=mistSky.y, storm=mistSky.w;
      float dust=field.w*(1.-storm)*(1.-frost);
      float air=field.z*(.042+.045*dust*breeze+.022*storm);
      float dew=dawn*field.y;
      float steep=clamp(length(ray)/max(.25,ray.y),1.,2.1);
      // Two gently shearing slices through the low layer. Only the distance
      // above the visible surface contributes, keeping roofs and heads clear.
      vec2 stepXZ=ray.xz/max(1.,ray.y);
      vec2 p=world.xz-mistDrift.xy;
      vec3 body=texture2D(airNoise,(p+stepXZ*.48+mistDrift.zw*.8)*.0098).rgb;
      vec2 bend=(body.gb-.5)*6.8;
      vec2 w=p+stepXZ*1.17+bend+mistDrift.zw*.7-mistDrift.xy*.18;
      vec2 flow=texture2D(airNoise,vec2(w.x*.016+w.y*.011,w.y*.045-w.x*.024)).gb;
      float stripe=smoothstep(.246,.76,.52*body.r+.38*flow.x+.1*flow.y);
      float top=.86+1.06*stripe+.36*vapor.a;
      float low=1.-smoothstep(.04,top,above);
      float suspended=1.-smoothstep(.12,3.5+1.2*dust,above);
      float bank=dew*low*(.043+.333*stripe);
      float veil=air*suspended*(.45+stripe);
      float amount=min(.49,(bank+veil)*(.62+.38*steep))*smoothstep(1.8,5.,z);
      vec3 sky=mix(vapor.rgb,vec3(.83,.87,.89),.54*dew+.28*storm);
      sky*=mix(vec3(.23,.30,.43)*(.75+.25*mistSky.z),vec3(1.),day);
      sky=mix(sky,sky*vec3(1.12,.982,.882),amber*(1.-storm));
      sky*=1.-.21*shadow-.29*storm+.094*sunlit;
      return mix(col,sky,amount);
    }
  `;
  return {uniforms,glsl,prepare,release};
})();
