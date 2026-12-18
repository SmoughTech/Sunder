'use strict';
// The existing Sea still owns the surface, wave displacement, day/night,
// weather, underwater visibility, boats and swimmers. Only shade river beds.
const Watercourse=(()=>{
 const T=THREE, N=256, half=N/2;
 const clamp=x=>Math.min(1,Math.max(0,x));
 let enabled=false,attached=null,noise,chart,origin,terrain,present=false;
 // Studio ripple spectrum. Mipmaps roll off the little facets at map scale.
 function spectrum(){
   const s=Float32Array.from({length:N},(_,i)=>Math.sin(i*2*Math.PI/N));
   const a=new Float32Array(N*N),b=new Float32Array(N*N);
   let seed=133;
   const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
   for(let k=0;k<44;k++){
     const h=rnd()*Math.PI,w=2+31*Math.pow(rnd(),1.8);
     const dx=Math.round(w*Math.cos(h)),dy=Math.round(w*Math.sin(h)),offset=rnd()*N|0;
     const v=k<28?a:b;
     for(let y=0;y<N;y++){
       const ph=y*dy+offset;
       for(let x=0;x<N;x++)v[y*N+x]+=s[(ph+x*dx)&255]/w
     }
   }
   const dst=new Uint8ClampedArray(N*N*4);
   for(let y=0;y<N;y++)for(let x=0;x<N;x++){
     const i=y*N+x;
     dst[i*4]=128+277*(a[y*N+((x+1)&255)]-a[y*N+((x-1)&255)]);
     dst[i*4+1]=128+277*(a[((y+1)&255)*N+x]-a[((y-1)&255)*N+x]);
     dst[i*4+2]=128+94*a[i];dst[i*4+3]=128+108*b[i]
   }
   const t=new T.DataTexture(new Uint8Array(dst.buffer),N,N,T.RGBAFormat);
   t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
   t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
   return t
 }
 // In metres, store signed depth, offsets from the E and S flowing
 // centerlines and the bank mask. Refresh only on a 48 m cell change.
 // Sampling the actual terrain also picks up western and island rivers.
 function survey(x,z){
   const land=SH.terrain();if(!land)return false;
   // Hysteresis prevents a player pacing at a cell boundary from
   // refreshing the chart on alternating steps.
   if(terrain===land&&Math.abs(x-origin.x-half)<32&&Math.abs(z-origin.y-half)<32)return present;
   const x0=48*Math.round(x/48)-half,z0=48*Math.round(z/48)-half;
   if(!chart){
     chart=new T.DataTexture(new Uint8Array(N*N*4),N,N,T.RGBAFormat);
     chart.magFilter=chart.minFilter=T.LinearFilter;
     origin=new T.Vector2()
   }
   const data=chart.image.data;
   // Shift the overlapping portion in-place. Read new bed heights only
   // for the strip of land the player is moving into.
   const dx=x0-origin.x,dz=z0-origin.y;
   if(terrain!==land||Math.abs(dx)>=N||Math.abs(dz)>=N)data.fill(0);
   else{
     const i0=Math.max(0,-dx),i1=Math.min(N,N-dx);
     for(let y=0;y<N;y++){
       const j=dz<0?N-1-y:y,row=j*N*4;
       if(j+dz<0||j+dz>=N){data.fill(0,row,row+N*4);continue}
       const source=row+4*(dz*N+dx);
       data.copyWithin(row+i0*4,source+i0*4,source+i1*4);
       if(i0>0)data.fill(0,row,row+i0*4);
       if(i1<N)data.fill(0,row+i1*4,row+N*4)
     }
   }
   origin.set(x0,z0);terrain=land;present=false;
   // Western extensions use the same centreline. Merge their ranges so
   // the join is continuous and only the two real ends taper out.
   const rivers=new Map();
   for(const r of [...(land.rivers||[]),...(land.wrivers||[]),...(land.masses||[]).flatMap(m=>m.rivers||[])]){
     const prev=rivers.get(r.f);
     rivers.set(r.f,prev?{...r,from:Math.min(r.from,prev.from),to:Math.max(r.to,prev.to)}:r)
   }
   // Keep the east-flowing centreline across north/south tributaries.
   // Its signed offset lets both ripples meet without stretching UVs.
   const eastLine=new Float32Array(N).fill(Infinity);
   const ordered=Array.from(rivers.values()).sort((a,b)=>(a.axis==='z')-(b.axis==='z'));
   for(const r of ordered)if(r.axis==='x'&&r.base+r.reach>z0&&r.base-r.reach<z0+N){
     for(let i=0;i<N;i++)if(x0+i>=r.from&&x0+i<=r.to)eastLine[i]=r.f(x0+i)
   }
   for(const r of ordered){
     const east=r.axis==='x',u=east?x0:z0,v=east?z0:x0;
     if(r.base+r.reach<v||r.base-r.reach>v+N)continue;
     const lo=Math.max(u,Math.ceil(r.from)),hi=Math.min(u+N-1,Math.floor(r.to));
     for(let t=lo;t<=hi;t++){
       const center=r.f(t),slope=r.f(t+.5)-r.f(t-.5);
       const width=(r.w+SH.noise(t/30,3,land.seed+5)*1.6)*Math.sqrt(1+slope*slope);
       const fade=clamp(Math.min(t-r.from,r.to-t)/9);
       const start=Math.max(v,Math.floor(center-width-3)),end=Math.min(v+N-1,Math.ceil(center+width+3));
       for(let j=start;j<=end;j++){
         const px=east?t:j,pz=east?j:t,k=4*((pz-z0)*N+px-x0);
         const inRange=Math.abs(px-x0-half)<96&&Math.abs(pz-z0-half)<96;
         if(data[k+(east?1:2)]){
           if(inRange&&data[k+3]&&data[k]>64)present=true;
           continue
         }
         const d=SH.waterDepth(px,pz),cross=j-center;
         // Stop shading where a river opens into deep ocean.
         const mask=clamp((width+2.8-Math.abs(cross))*.45)*fade*clamp((3.65-d)*1.09);
         data[k]=Math.round(64+Math.max(-64,Math.min(191,d*48)));
         if(east)data[k+1]=Math.round(128+cross*8);
         else{
           data[k+2]=Math.round(128+cross*8);
           data[k+1]=Math.max(0,Math.min(255,Math.round(128+(pz-eastLine[px-x0])*8)))
         }
         data[k+3]=Math.max(data[k+3],Math.round(255*mask));
         if(mask>0&&d>0&&inRange)present=true
       }
     }
   }
   chart.needsUpdate=present;
   return present
 }
 const header=`
   uniform sampler2D uRiverChart,uCurrent;
   uniform vec2 uRiverMin;
   void currentLayers(vec2 drift,float t,out vec4 broad,out vec4 rill,out vec4 silk){
     vec2 q=drift+vec2(.26*sin(.59*drift.y),.123*sin(.65*drift.x+.43*drift.y));
     broad=texture2D(uCurrent,q*vec2(.039,.074)-vec2(.025,.003)*t);
     rill=texture2D(uCurrent,q*vec2(.146,.39)-vec2(.141,-.008)*t+(broad.rg-.5)*.11);
     silk=texture2D(uCurrent,q*vec2(.52,1.21)+q.yx*vec2(.21,-.16)-vec2(.29,.015)*t+(rill.rg-.5)*.063);
   }
 `;
 const shade=`
   vec4 channel=texture2D(uRiverChart,(p-uRiverMin+.5)*(1./256.));
   if(channel.a>.003){
     // Both currents keep independent phase around a confluence. Compress
     // the ripples across each channel, then advect them along its bends.
     vec2 offset=(channel.gb*255.-128.)*.125;
     float east=1.-smoothstep(3.8,8.7,abs(offset.x))*smoothstep(.01,.21,channel.b);
     vec2 mainFlow=vec2(p.x,offset.x),branchFlow=vec2(p.y,offset.y);
     vec2 drift=east>0.?mainFlow:branchFlow;
     float h=max((channel.r*255.-64.)/48.+vWorld.y-(${SH.WL}),0.);
     float nearView=1.-smoothstep(18.,61.,distance(cameraPosition,vWorld));
     vec4 broad,rill,silk;
     currentLayers(drift,t,broad,rill,silk);
     if(east>0. && east<1.){
       vec4 b,r,s;
       currentLayers(branchFlow,t,b,r,s);
       broad=mix(b,broad,east); rill=mix(r,rill,east); silk=mix(s,silk,east);
     }
     float shimmer=pow(clamp(1.-abs(rill.b+broad.a-1.)*4.,0.,1.),4.);
     float glade=(broad.b-.5)*.29+(rill.b-.5)*.12+.23*shimmer*nearView;
     float thread=smoothstep(.56,.85,.33*broad.a+.51*rill.a+.16*silk.a);
     float glint=smoothstep(.748,.93,.36*silk.b+.28*rill.b+.18*broad.b+.18*silk.r);
     float farTint=smoothstep(.06,2.45,h);
     vec3 bed=mix(vec3(.098,.454,.363),vec3(.012,.137,.184),farTint);
     vec3 tint=uAmb*.71+uSunCol*(.44*max(uSunDir.y,0.)+.12);
     vec3 river=bed*tint*(.95+glade);
     river+=vec3(.056,.105,.094)*tint*thread+uSunCol*.46*glint*nearView;
     vec2 slope=(rill.rg-.5)*.23+(silk.rg-.5)*(.063*nearView)+(broad.rg-.5)*.21;
     slope=mix(slope.yx,slope,east)*(1.+uChop*.65);
     vec3 nn=normalize(N+vec3(slope.x,0.,slope.y));
     float sheen=pow(max(dot(nn,Hh),0.),94.);
     river+=uSunCol*sheen*.58*(1.-uNight*.65);
     river=mix(river,uSky,.12+.42*pow(1.-max(0.,dot(nn,V)),3.));
     float surf=clamp(rill.a*.5+silk.a*.29+broad.b*.21,0.,1.);
     float line=.158*(.12+surf+.31*sin(2.*t+drift.x*.93+broad.b*4.));
     float froth=(1.-smoothstep(.018,line+.069,h))*smoothstep(.19,.77,surf);
     froth+=.28*(1.-smoothstep(.0,.058,abs(h-line*1.56)))*smoothstep(.33,.73,surf);
     river=mix(river,vec3(.75,.883,.878)*tint,min(.72,froth)*(.47+.53*nearView));
     float volume=mix(.47,.944,1.-exp(-h*1.39));
     float strength=channel.a*(1.-.46*uChop)*(1.-smoothstep(53.,82.,distance(cameraPosition,vWorld)));
     col=mix(col,river,strength*.92);
     a=mix(a,max(volume,.69*froth)*(1.-.62*uDive),strength);
   }
 `;
 function detach(){
   if(!attached)return;
   const {mesh,base,coated}=attached;
   if(mesh.material===coated)mesh.material=base;
   coated.dispose();attached=null
 }
 function sync(){
   if(!Sea.mesh||!Sea.on)return;
   const mesh=Sea.mesh;
   if(mesh!==attached?.mesh)detach();
   if(!survey(mesh.position.x,mesh.position.z)){
     if(attached)mesh.material=attached.base;
     return
   }
   if(!attached){
     const base=mesh.material;
     const marker='gl_FragColor = vec4(col, a);';
     if(!base.fragmentShader?.includes(marker))return;
     noise??=spectrum();
     const coated=new T.ShaderMaterial({
       name:'Sunder river current',
       uniforms:{...base.uniforms,uRiverChart:{value:chart},uRiverMin:{value:origin},uCurrent:{value:noise}},
       vertexShader:base.vertexShader,
       fragmentShader:header+base.fragmentShader.replace(marker,shade+marker),
       transparent:true,depthWrite:false,fog:true
     });
     attached={mesh,base,coated}
   }
   mesh.material=attached.coated
 }
 const build=Sea.build,update=Sea.update;
 function rebuild(){detach();terrain=null;return build.apply(this,arguments)}
 function tick(){
   update.apply(this,arguments);
   try{sync()}catch(err){enable(false);console.warn('River material unavailable',err)}
 }
 function enable(on){
   if(enabled===!!on)return;
   enabled=!!on;
   if(enabled){
     Sea.build=rebuild;Sea.update=tick;
     if(Sea.mesh)sync()
   }else{
     Sea.build=build;Sea.update=update;detach();
     chart?.dispose();noise?.dispose();chart=noise=terrain=origin=null
   }
 }
 return {enable}
})();

