// The central crest replaces the eight-point pattern inside the plaza's
// existing limestone rim. Keep the original stonework intact under it.
// The same fitted joints and weathering relief are used by all eight cities.
const Inlay=(()=>{
  const T=THREE, side=512, PI=Math.PI, turn=2*PI, entries=new Map();
  let active=false, grain, normal, circle;
  function canvas(){
    const c=document.createElement('canvas');
    c.width=c.height=side;
    return c.getContext('2d',{willReadFrequently:true});
  }
  function bed(){
    // Small fitted stones in the field, radial voussoirs along the border.
    // Bake their height variation and the tangent normals only once.
    const c=canvas(),random=GX.rng(531864),noise=()=>random()+random()-1;
    const N=side,k=N/2;
    const path=(pts,col,w=0)=>{
      c.beginPath();
      for(const [x,y] of pts)c.lineTo(x,y);
      c.closePath();
      if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke()}
      else{c.fillStyle=col;c.fill()}
    };
    function stone(pts){
      const q=[],v=Math.round(157+noise()*48-(random()<.028?32:0));
      for(let i=0;i<4;i++){
        const a=pts[i], b=pts[(i+1)%4];
        const p=(s,chip=0)=>[a[0]*(1-s)+b[0]*s+chip*noise(),a[1]*(1-s)+b[1]*s+chip*noise()];
        q.push(p(.04+.14*random()));
        if(random()<.28){
          const s=.3+.38*random();
          q.push(p(s-.06),p(s,2.8),p(s+.08));
        }
        q.push(p(.97-.15*random()));
      }
      path(q,'rgb('+v+','+v+','+v+')');
      path(q,'rgba(0,0,0,.29)',1.38);
      if(random()<.1){
        const a=q[3],b=q[0];
        c.beginPath();c.moveTo(...a);
        c.lineTo((a[0]+b[0])/2+1.4*noise(),(a[1]+b[1])/2+2.5*noise());
        c.lineTo(b[0]*.72+a[0]*.28,b[1]*.72+a[1]*.28);
        c.strokeStyle='rgba(28,24,16,.52)';c.lineWidth=.82;c.stroke();
      }
    }
    c.fillStyle='#494949';c.fillRect(0,0,N,N);
    c.translate(k,k);c.lineJoin='round';
    c.save();c.beginPath();c.arc(0,0,k*.855,0,turn);c.clip();c.rotate(.37);
    // Stagger the joints and vary the run of each course. A damaged stone
    // has the same broken edge as its neighbour across the packing mortar.
    for(let i=-19;i<19;i++){
      const ordinate=(x,row)=>row*12+1.55*Math.sin(x*.041+row*.34)+.8*Math.sin(x*.093+row*.5);
      let a=-236+(i&1)*7;
      while(a<220){
        const b=a+15+noise()*6.5;
        stone([[a,ordinate(a,i)],[b,ordinate(b,i)],[b,ordinate(b,i+1)],[a,ordinate(a,i+1)]]);
        a=b;
      }
    }
    c.restore();
    for(const [lo,hi,n] of [[.855,.886,72],[.886,.982,64],[.982,1,52]]){
      const at=(i,r)=>[k*r*Math.sin((i-.5)*turn/n),-k*r*Math.cos((i-.5)*turn/n)];
      for(let i=0;i<n;i++)stone([at(i,lo),at(i+1,lo),at(i+1,hi),at(i,hi)]);
    }
    const raw=c.getImageData(0,0,N,N).data, h=new Float32Array(N*N), shade=new Int8Array(N*N);
    for(let i=0;i<h.length;i++)h[i]=raw[i*4]+noise()*13;
    const out=new Uint8Array(N*N*4);
    for(let i=N+1;i<h.length-N-1;i++){
      const x=(h[i-1]-h[i+1])/85,z=(h[i-N]-h[i+N])/85;
      const s=127/Math.sqrt(1+x*x+z*z);
      out[i*4]=128+s*x;out[i*4+1]=128-s*z;
      out[i*4+2]=128+s;out[i*4+3]=255;
      const value=(h[i]-155)*.48-(x+z)*11+noise()*14;
      shade[i]=Math.max(-90,Math.min(64,value));
    }
    grain=shade;
    normal=new T.DataTexture(out,N,N,T.RGBAFormat);
    normal.flipY=true;normal.minFilter=T.LinearMipmapLinearFilter;
    normal.magFilter=T.LinearFilter;normal.generateMipmaps=true;normal.needsUpdate=true;
    normal.name='Joint relief · town inlays';
    circle=new T.CircleGeometry(3.45,96);
  }

  // Pigments are mixed with the local stone so the heraldry reads at a
  // distance without overpowering the fires, players and banners above it.
  function tablet(style){
    if(!grain)bed();
    const c=canvas(),scale=side/200,v=style;
    const grey=0x403837, alabaster=0xd9c496, moss=0x46725e, slate=0x334552;
    const brass=0xbd8a49, iron=0x453236, amber=0xe1b15a;
    const paint=n=>'#'+n.toString(16).padStart(6,'0');
    const contour=(p,t,w=0)=>{
      c.fillStyle=paint(t);c.fill(p);
      if(w){
        c.save();c.translate(.34,.32);
        c.strokeStyle='rgba(243,224,190,.36)';c.lineWidth=w+.21;c.stroke(p);c.restore();
        c.strokeStyle='rgba(36,27,22,.64)';c.lineWidth=w;c.stroke(p);
      }
    };
    const line=(d,t,w)=>{
      c.lineWidth=w;c.strokeStyle=paint(t);c.stroke(new Path2D(d));
    };
    const shape=(d,t,w=.8)=>contour(new Path2D(d),t,w);
    const disc=(x,z,r,t,w=.8)=>{
      const p=new Path2D();p.arc(x,z,r,0,turn);contour(p,t,w);
    };
    const band=(r,t,w)=>{
      c.lineWidth=w;c.strokeStyle=paint(t);c.beginPath();c.arc(0,0,r,0,turn);c.stroke();
    };
    const around=(n,fn)=>{
      for(let i=0;i<n;i++){
        c.save();c.rotate(turn*i/n);fn(i);c.restore();
      }
    };
    const mirror=fn=>{
      c.save();fn();c.scale(-1,1);fn();c.restore();
    };
    c.translate(side/2,side/2);c.scale(scale,scale);
    c.lineJoin='round';c.lineCap='round';
    const grounds={town:0x784432,nw:0xa79b8a,se:0xb9ab8d,c:0x374f73,ne:0x403638,wm:0x395044,ws:0x92553c,isle:0x426666};
    disc(0,0,102,grey);disc(0,0,98.5,v.roof);
    around(32,i=>shape('M-9.4 -97.7L0 -88.7L9.4 -97.7Z',i%2?v.trim:v.stone,.38));
    around(16,()=>shape('M-3.9 -93.5L0 -97.4L3.9 -93.5L0 -89.1Z',v.metal,.6));
    disc(0,0,88.7,v.trim);
    disc(0,0,85.4,grounds[v.id]);
    band(82,v.metal,1.3);
    if(v.id==='town'){
      // A wreath of barley around Hearthwick's well. The open centre and
      // the broad paired ears remain visible while the camera turns.
      around(20,i=>{
        shape('M-6 -45L0 -65L7 -45L0 -39Z',i%2?brass:amber);
        shape('M0 -44L0 -65L7 -45Z',0x996435,.5);
      });
      disc(0,0,46,v.trim);disc(0,0,42,v.metal);disc(0,0,37,v.wood);
      mirror(()=>{
        line('M-13 77 C26 60 61 58 69 10 Q75 -41 15 -69',iron,4.9);
        line('M-13 77 C26 60 61 58 69 10 Q75 -41 15 -69',amber,2.6);
        for(let i=0;i<13;i++){
          c.save();c.rotate(.37+i*.191);
          shape('M0 -69 Q5 -80 18 -79 Q11 -69 0 -69Z',alabaster);
          shape('M0 -69 Q1 -59 14 -57 Q10 -66 0 -69Z',amber);
          c.restore();
        }
      });
      shape('M0 -81L9 -72L0 -63L-9 -72Z',amber);
      disc(0,69,6,v.trim);
    }
    if(v.id==='nw'){
      // Ravenhold, a raven displayed against an eclipsed moon.
      disc(0,-24,48,v.metal);disc(0,-24,43,v.roof);
      disc(0,-24,39,alabaster);
      mirror(()=>{
        shape('M2 -3 L27 -31 L76 -24 L56 -16 L77 -11 L53 -5 L77 2 L50 6 L71 16 L44 15 L61 29 L31 22 L47 42 L20 31 L7 19Z',0x292536,1.7);
        shape('M7 -1 L28 -25 L59 -23 L33 -12 L24 5 L10 11Z',v.cloth);
        for(let j=0;j<4;j++)line('M'+(31-3*j)+' '+(-6+j*7)+'l'+(27-2*j)+' '+(-7+5*j),0x706881,1.7);
      });
      shape('M-13 7Q-14 -9 -9 -24L-25 -31L-36 -28Q-31 -43 -17 -44Q1 -54 15 -36L27 -33L15 -27L17 -16L12 0L8 27L25 65L5 61L0 75L-5 61L-25 65L-8 27Z',0x252335,1);
      shape('M-9 1L0 9L10 1L0 42Z',v.roof);
      shape('M-7 -26L11 -34L0 -16Z',v.cloth,.4);
      disc(-11,-39,2.8,amber,.4);
    }
    if(v.id==='se'){
      // Dunmere, a rising tide and the setting sun.
      disc(24,-39,27,0xb46c36,1.5);
      disc(24,-39,21,0xd69338,.6);
      line('M5 -31L16 -31 M23 -25L54 -25 M-4 -39L10 -39',alabaster,2.1);
      shape('M-77 13Q-50 5 -46 -21Q-34 -63 -4 -62Q33 -61 28 -27Q0 -35 -2 -15Q-4 4 24 -1Q57 -11 71 -28Q81 4 65 31Q26 88 -37 64Q-74 44 -77 13Z',0x2d4d5c,1.5);
      shape('M-77 13Q-54 13 -46 -21Q-32 -66 2 -57Q25 -53 27 -27Q0 -38 -11 -23Q-26 7 3 15Q40 23 72 -21Q74 13 49 29Q-8 68 -77 13Z',v.roof,.7);
      shape('M-48 -15Q-40 -63 -4 -62Q33 -61 28 -27Q18 -33 15 -18Q12 -36 3 -33L6 -23Q-8 -43 -24 -17L-21 -30Q-35 -32 -48 -15Z',v.trim,1.35);
      shape('M-74 14Q-49 36 -12 33Q17 30 53 7Q26 38 -7 42Q-50 48 -74 14',0x88a795);
      shape('M-39 50Q12 62 56 24Q33 72 -39 50Z',v.trim);
      line('M-53 8Q-38 1 -28 -20 Q-31 -4 -22 9',0x9cb8a1,3.8);
      for(const [x,z,r] of [[-54,-30,5],[-38,-50,3],[-29,-65,4],[39,-18,5],[53,-27,2],[2,-13,3]])disc(x,z,r,alabaster);
    }
    if(v.id==='c'){
      // Kingsreach, a five-point circlet with a garnet cabochon.
      band(69,v.metal,1.5);
      shape('M-47 43L-66 -34L-38 -9L-35 -49L-15 -25L0 -59L15 -25L35 -49L38 -9L66 -34L47 43Q0 54 -47 43Z',brass,2.3);
      mirror(()=>{
        shape('M0 -59L17 -20L35 -49L39 -5L66 -34L47 18L0 23Z',v.trim,.9);
        shape('M12 0L32 -29L30 2L16 14Z',v.metal);
        shape('M40 5L56 -16L46 14Z',brass);
        disc(35,-49,5,v.metal);disc(66,-34,5,v.trim);
      });
      shape('M-48 22Q0 31 48 22L45 35Q0 44 -45 35Z',v.roof);
      shape('M0 -31L13 2L0 18L-13 2Z',0x922f29,1);
      shape('M0 -27L9 1L0 0Z',0xc66c48,.4);
      disc(0,-58,7,v.trim);
      for(let j=-2;j<=2;j++)disc(j*17,32-j*j*.75,4.2,v.trim);
      shape('M0 54L6 62L0 70L-6 62Z',v.metal);
    }
    if(v.id==='ne'){
      // Ashkeep, clinker, cinder and three curling tongues of flame.
      mirror(()=>{
        shape('M0 73L43 57L64 29L53 61Z',v.stone);
        shape('M0 74L46 55L18 77Z',v.trim);
      });
      shape('M-4 -79Q39 -55 30 -15Q44 -24 46 -42Q79 14 39 49Q3 84 -36 52Q-59 35 -58 3Q-57 -18 -42 -28Q-44 -12 -31 -4Q-34 -27 -14 -43Q-2 -55 -4 -79Z',v.cloth,1.6);
      shape('M1 -66Q24 -36 12 -9Q7 4 23 10Q38 4 44 -6Q56 28 34 46Q7 75 -29 50Q-50 32 -45 0Q-40 20 -22 18Q-30 0 -15 -16Q8 -40 1 -66Z',0xcb7133);
      shape('M-8 -10Q-10 11 13 23Q29 31 32 18Q38 60 1 60Q-32 58 -29 25Q-21 42 -10 34Q-21 16 -8 -10Z',amber);
      shape('M-2 26L15 47L1 58L-12 50Z',v.trim);
      shape('M-46 -44L-35 -60L-32 -39L-42 -31Z',v.metal);
      shape('M33 -62L39 -50L32 -43L29 -53Z',v.cloth);
      disc(-63,-21,3.3,amber);
    }
    if(v.id==='wm'){
      // Westmarch, elk antlers carved in opposite halves of one stone.
      mirror(()=>{
        shape('M3 -5C24 -18 66 -10 55 -54L49 -35L44 -56L36 -64L39 -37L28 -49Q26 -67 16 -72Q20 -46 9 -32Q23 -34 25 -43L30 -30L7 -17Z',v.trim,1.5);
        shape('M7 -11Q52 -21 70 -32Q76 -3 55 12L66 -17Q47 -12 15 -6Z',v.metal,.8);
        shape('M11 3Q38 -4 53 17Q33 23 15 17L18 32L4 63L0 70L0 -9Z',v.stone,1);
        shape('M7 12L16 18L10 19L6 32L0 42L0 -9L7 -5Z',v.trim,.4);
        shape('M16 9L37 14L23 9Z',v.wood);
        shape('M6 11L19 10L11 16Z',grey);
        shape('M14 35L4 58L23 47L31 26L23 30L27 18L18 27Z',v.metal);
        shape('M37 19L44 36L30 45L35 35L32 29Z',moss);
      });
      shape('M-6 44L0 40L6 44L5 49L0 53L-5 49Z',grey);
      shape('M0 -28L6 -16L0 -7L-6 -16Z',v.metal);
    }
    if(v.id==='ws'){
      // Sandhold, ochre tesserae around a watchful solar eye.
      disc(0,0,77,v.roof);
      around(12,()=>{
        shape('M-9 -41L0 -79L9 -41Z',v.trim);
        shape('M0 -41L0 -79L9 -41Z',v.metal,.4);
        shape('M8 -42L16 -61L22 -38Z',iron);
        disc(18,-67,3.3,v.stone);
      });
      disc(0,0,46,iron);disc(0,0,41,v.metal);
      disc(0,0,36,v.trim);
      shape('M-38 0Q0 -43 38 0Q0 44 -38 0Z',v.roof,1.5);
      shape('M-33 0Q0 -29 33 0Q0 30 -33 0Z',v.stone);
      disc(0,0,16,iron);disc(0,0,11,v.cloth);disc(0,0,7,iron);
      disc(-5,-6,3,v.trim,.35);
      for(const s of [-1,1])disc(0,29*s,3.3,v.metal);
    }
    if(v.id==='isle'){
      // Saltmoor, a navigator's rose. The red compass point faces north.
      disc(0,0,64,v.trim);disc(0,0,58,v.roof);
      around(32,i=>line('M0 -69V'+(i%4?'-65':'-59'),v.stone,1.3));
      band(50,v.stone,1.2);
      around(8,i=>{
        const d=i%2?55:80;
        shape('M-15 -19L0 -'+d+'L15 -19L0 1Z',i%2?v.metal:i?v.trim:0xb44b37,1.4);
        shape('M0 -'+d+'L15 -19L0 1Z',i%2?slate:i?v.stone:0x703328,.9);
      });
      disc(0,0,19,v.trim);disc(0,0,14,slate);disc(0,0,8,v.metal);disc(0,0,4,v.trim);
    }
    // Worn aggregate and discolouration at hand-cut joints. All details
    // are prefiltered with the material's mip chain for the far camera.
    const image=c.getImageData(0,0,side,side),d=image.data;
    const sand=[134,122,101];
    for(let i=0,j=0;i<d.length;i+=4,j++){
      const tone=(d[i]+d[i+1]*2+d[i+2])*.25;
      const worn=.14+Math.max(0,grain[j]-8)*.003;
      const joint=grain[j]*(grain[j]>0?.89:Math.min(1,.35+tone*.006));
      for(let k=0;k<3;k++){
        const pigment=.87*d[i+k]+.13*tone;
        d[i+k]=pigment+(sand[k]-pigment)*worn+joint-4;
      }
    }
    c.putImageData(image,0,0);
    const map=new T.CanvasTexture(c.canvas);
    map.anisotropy=4;
    map.name='Stone tablet · '+v.id;
    return new T.MeshStandardMaterial({map,normalMap:normal,normalScale:new T.Vector2(.45,.45),
      roughness:.94,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-1});
  }
  function town(place,roots,style){
    if(entries.has(place)||!style)return;
    const material=tablet(style),mesh=new T.Mesh(circle,material),group=new T.Group();
    group.position.set(place.cx,0,place.cz);
    group.name='Heraldry · '+place.id;
    mesh.name='Paving · heraldry '+place.id;
    mesh.rotation.x=-PI*.5;mesh.position.y=.0107;
    mesh.receiveShadow=true;group.add(mesh);
    group.visible=active;
    entries.set(place,{group,material});scene.add(group);
  }
  function remove(place){
    const e=entries.get(place);if(!e)return;
    scene.remove(e.group);
    e.material.map.dispose();e.material.dispose();
    entries.delete(place);
  }
  function enable(on){
    active=!!on;
    for(const e of entries.values())e.group.visible=active;
  }
  return {town,remove,enable};
})();

