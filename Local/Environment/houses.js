// Local client only. Keep the original roof groups, their culling bounds and
// their opacity controller. A single batched skin takes the place of five draws.
const Houses = (() => {
  const T = THREE, vec = (x,y,z) => new T.Vector3(x,y,z);
  const towns = new Map();
  const STRAW = 0, TILE = 1, OAK = 2, LIME = 3;
  let active = false, regional = false, atlas, lime;

  // Four strips of material detail in a single shared canvas texture.
  // Value and silhouette carry most of the design at playing distance.
  function textures() {
    const rand = GX.rng(52341);
    const c = GX.cvs(512), ctx = c.getContext('2d');
    const gray = x => 'rgb(' + [x,x,x].join(',') + ')';
    const line = (x,y,w,h,shade,alpha,width) => {
      ctx.strokeStyle = gray(shade); ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+w,y+h);
      ctx.lineWidth = width; ctx.stroke();
    };
    ctx.fillStyle = '#d6d6d6'; ctx.fillRect(0,0,512,512);
    for (const id of [STRAW,TILE,OAK,LIME]) {
      ctx.save(); ctx.translate(0,id*128);
      ctx.beginPath(); ctx.rect(0,0,512,128); ctx.clip();
      // Low-frequency mottling. The eave shadows stay legible in the mipmaps.
      for(let i=0;i<1800;i++){
        ctx.fillStyle = i%3 ? '#595959' : '#fff';
        ctx.globalAlpha = .025 + .07*rand();
        ctx.beginPath(); ctx.ellipse(512*rand(),128*rand(),1+rand()*15,rand()*8,0,0,Math.PI*2); ctx.fill();
      }
      if(id===STRAW){
        for(let i=0;i<2000;i++){
          const x=512*rand(), y=215*rand()-85;
          line(x,y,rand()*8-4,25+110*rand(),i%2?255:55,.18+.35*rand(),.7+rand()*2.1);
        }
      }
      if(id===OAK){
        for(let i=0;i<650;i++) line(rand()*680-168,128*rand(),rand()*290,rand()*5-2,i%2?250:45,.1+.35*rand(),rand()*4);
      }
      if(id===TILE||id===STRAW){
        ctx.globalAlpha = 1;
        const grade = ctx.createLinearGradient(0,0,0,128);
        grade.addColorStop(0,'rgba(15,10,8,.78)'); grade.addColorStop(.14,'rgba(35,20,10,.38)');
        grade.addColorStop(.45,'rgba(60,40,20,.06)'); grade.addColorStop(.85,'rgba(255,244,219,.1)');
        grade.addColorStop(.95,'rgba(255,239,216,.36)'); grade.addColorStop(1,'rgba(0,0,0,.1)');
        ctx.fillStyle = grade; ctx.fillRect(0,0,512,128);
      }
      ctx.restore();
    }
    const wall = GX.cvs(256), wash = wall.getContext('2d');
    wash.drawImage(c,0,384,512,128,0,0,256,256);
    const shadow = wash.createLinearGradient(0,0,0,256);
    shadow.addColorStop(0,'rgba(34,20,5,.75)'); shadow.addColorStop(.28,'rgba(68,33,20,0)');
    shadow.addColorStop(.67,'rgba(55,33,16,0)'); shadow.addColorStop(1,'rgba(28,18,13,.63)');
    wash.fillStyle=shadow; wash.fillRect(0,0,256,256);
    atlas = new T.CanvasTexture(c); atlas.anisotropy = 4;
    lime = new T.CanvasTexture(wall);
  }

  function roofSkin(h,rand,plaster,index,style) {
    const along = h.w >= h.d, span = Math.min(h.w,h.d)*.5+.35;
    const depth = span+.26, half = Math.max(h.w,h.d)*.5+.55;
    const smith = h.kind==='smithy', inn = h.kind==='tavern', key=style?.id;
    const pitchOffset=h.kind==='barracks' && key ? {nw:.24,c:.17,ne:-.09,se:-.13,wm:.23,ws:-.12,isle:.03}[key]||0 : 0;
    const peak = Math.tan(.62)*span+.34+pitchOffset;
    const straw = !(smith||inn) && (!style||key==='town');
    const palette = h.kind==='barracks' ? [0x88683f,0x705839] : [0xac874f,0x796045,0x89704a,0xc1995f];
    let cover = smith ? 0x37414a : inn ? 0x81452f : palette[index%palette.length];
    if(style && !straw && !(key==='town'&&smith)){
      const paint=new T.Color(style.roof);
      // The open-sky probe intensifies metallic blue and teal at noon.
      // Pale limestone dust keeps the two maritime palettes distinct.
      if(key==='isle')paint.lerp(new T.Color(0x8caba6),.32);
      if(key==='c'||key==='se')paint.lerp(new T.Color(style.stone),.067);
      cover=paint.getHex();
    }
    const oak = 0x49301c, weathered = style?.wood||0x68452a;
    const verts=[], colors=[], coords=[];
    function quad(a,b,c,d,tint,id=OAK,k=1,offset=0,width=1) {
      const top = 1-(id+.045)*.25, bot = 1-(id+.955)*.25;
      const col = new T.Color(tint).multiplyScalar(k);
      // Keep the snow and sky-facing slope consistent on both sides.
      if(style && (id===TILE || id===STRAW) && (b.z-a.z)*(c.x-a.x)<(b.x-a.x)*(c.z-a.z)){
        [a,b,c,d]=[b,a,d,c];
      }
      for (const p of [a,b,c,a,c,d]) {
        verts.push(p.x,p.y,p.z); colors.push(col.r,col.g,col.b);
      }
      const u=offset,v=offset+width;
      coords.push(u,top,v,top,v,bot,u,top,v,bot,u,bot);
    }
    // Rafters, bargeboards, fascia, and the half-timbered gables.
    function beam(a,b,w,d,tint) {
      const dir=b.clone().sub(a).normalize();
      const side=dir.clone().cross(Math.abs(dir.y)<.95?vec(0,1,0):vec(0,0,1)).normalize();
      const up=side.clone().cross(dir).multiplyScalar(.5*d);
      side.multiplyScalar(.5*w);
      const corners = p => [p.clone().add(side).add(up),p.clone().sub(side).add(up),
        p.clone().sub(side).sub(up),p.clone().add(side).sub(up)];
      const A=corners(a),B=corners(b);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        quad(A[i],B[i],B[j],A[j],tint,OAK,i===0?1.12:.86);
      }
      quad(A[0],A[1],A[2],A[3],tint,OAK,.69);
      quad(B[3],B[2],B[1],B[0],tint,OAK,.69);
    }

    // Plane parallel to the original .62 radian pitch. Slightly curled straw
    // edges and staggered half-tiles keep neighboring slopes from reading as grids.
    const rows=Math.round(depth/(straw ? .50 : .345)), cols=Math.round(2*half/(straw ? .58 : .44));
    for(const s of [-1,1]){
      const point=(x,t,dy=0) => vec(x,peak+(.095-peak)*t+dy,s*depth*t);
      quad(point(-half,0,-.155),point(half,0,-.155),point(half,1,-.155),point(-half,1,-.155),0x26160c);
      for(let row=0;row<rows;row++){
        const t=row/rows, u=(row+1)/rows;
        let x=-half, seam;
        while(x < half-.001){
          let next=x+(2*half/cols)*(x===-half && row%2 ? .52 : .91+.18*rand());
          if(next>half-.17) next=half;
          const k=(straw ? .85 : .74)+rand()*(straw ? .26 : .45);
          const lip=(straw ? .022 : .007)*(rand()-.5);
          const lift=rand()*(straw ? .032 : .015);
          const gap=straw ? 0 : .005;
          const left=x+gap, right=next-gap, start=t-(row ? .025 : 0), end=u+lip;
          const z=(straw ? -.092 : -.075)+lift;
          const a=seam ? seam.top : point(left,start,z),b=point(right,start,z);
          const c=point(right,end,lift),d=seam ? seam.tip : point(left,end+.006*(rand()-.5),lift);
          const W=(right-left)*.46, U=(1-W)*rand();
          if(straw){
            // Share the previous bundle's actual edge. Subpixel cracks in the
            // straw otherwise turn into little flashing dots as the camera moves.
            const m=a.clone().lerp(b,.5); m.y+=.009;
            const n=d.clone().lerp(c,.5); n.y+=.018; n.z+=s*.037*rand();
            quad(a,m,n,d,cover,STRAW,k,U,W*.5);
            quad(m,b,c,n,cover,STRAW,k,U+W*.5,W*.5);
            const p=n.clone(); p.y-=.14;
            const bottom=point(right,end,-.13);
            quad(d,n,p,seam ? seam.bottom : point(left,end,-.13),cover,STRAW,k*.56,U,W*.5);
            quad(n,c,bottom,p,cover,STRAW,k*.56,U+W*.5,W*.5);
            seam={top:b,tip:c,bottom};
          } else {
            const edge=style&&(row===rows-2||row===0);
            // A fired clay or slate border holds the roof color at distance.
            const tone=edge ? (key==='ne'?0x893424:key==='isle'&&row===0?style.cloth:cover) : cover;
            quad(a,b,c,d,tone,TILE,k*(edge?1.18:1),U,W);
            quad(d,c,point(right,end,-.135),point(left,end,-.135),cover,TILE,k*.55,U,W);
          }
          x=next;
        }
      }
      beam(point(-half,1,-.16),point(half,1,-.16),.2,.20,oak);
      beam(point(-half,1,-.09),point(half,1,-.09),.225,.045,weathered);
      const x = s*(half-.31), end=(y,z)=>vec(x+s*.045,y,z);
      const width=span-.11;
      quad(vec(x,peak-.18,-.05),vec(x,peak-.18,.05),vec(x,0,width),vec(x,0,-width),plaster,LIME,.88);
      beam(end(.045,-width),end(.045,width),.18,.16,oak);
      beam(end(.02,0),end(peak-.1,0),.15,.16,oak);
      for(const f of [-1,1]){
        beam(end(.06,0),end(.51*peak,f*width*.52),.12,.125,weathered);
        beam(end(.04,f*.53*width),end(.52*peak,f*.53*width),.12,.13,oak);
        beam(vec(s*(half-.03),-.02,f*(depth+.035)),vec(s*(half-.03),peak-.055,0),.19,.28,oak);
        beam(vec(s*(half-.03),.127,f*(depth+.012)),vec(s*(half-.03),peak+.055,0),.205,.065,weathered);
      }
    }

    // Rounded ridge roll. The wider bands are visible from above even when
    // the entire settlement is in view.
    function roll(x1,x2,r,tint,id) {
      const at=(x,i) => vec(x,peak-.042+r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4));
      for(let i=0;i<8;i++){
        quad(at(x1,i),at(x2,i),at(x2,i+1),at(x1,i+1),tint,id);
      }
      for(let i=0;i<3;i++){
        quad(at(x1,0),at(x1,1+2*i),at(x1,2+2*i),at(x1,3+2*i),tint,id,.66);
        quad(at(x2,0),at(x2,1+2*i),at(x2,2+2*i),at(x2,3+2*i),tint,id,.66);
      }
    }
    const bands=Math.round(half*1.95);
    roll(-half-.1,half+.1,.174,straw?cover:weathered,straw?STRAW:OAK);
    for(let i=0;i<=bands;i++){
      const x=(2*i/bands-1)*(half-.025), d=i===0||i===bands ? .105 : .044;
      roll(x-d,x+d,.194,straw?oak:0x1f1916,OAK);
    }
    // All profiles below are expressed in roof space. The post at zero is
    // the roof ridge. The courtyard eave is on +Z, except for the two south
    // cottages. Chimneys run on the other slope in the forts. The tavern and
    // armories keep an open center for their full-height civic landmarks.
    function architecture(){
      const {trim,metal,wood,stone}=style;
      const sides=[-1,1], shadow=0x231c1b;
      const pitch=(peak-.095)/depth;
      const head=key==='se'||key==='isle' ? trim : key==='ne'?0x893424:metal;
      const color=key==='town'?0x92603b:key==='wm'?0x966431:head;
      // Regional verge timbers, coping and ridge posts.
      for(const s of sides){
        const x=s*(half-.012);
        const end=(z,y,over=0)=>vec(x+over*s,y,z);
        for(const r of sides){
          const eave=end(r*depth,.19), crown=end(0,peak+.118);
          if(key==='ws'||key==='ne'){
            const w=depth/5, rise=(peak-.095)/5;
            for(let i=0;i<5;i++){
              const a=i*w,b=(i+1)*w+.006;
              const y=peak+.15-i*rise;
              beam(end(r*a,y-.32),end(r*b,y-.32),.32,.65,stone);
              beam(end(r*a,y+.073),end(r*(b+.035),y+.073),.384,.132,key==='ne'?0x6d5146:trim);
            }
          }else{
            beam(eave,crown,key==='c'?.282:.15,key==='c'?.14:.079,color);
          }
        }
        if(key==='wm'||key==='nw'){
          // Interlocked carved rafters or a pair of swept raven wings.
          for(const r of sides){
            const tip=end(r*.45,peak+.56);
            beam(end(-r*1.05,peak-.68),tip,.13,.16,wood);
            if(key==='nw'){
              beam(tip,end(r*.66,peak+.85),.17,.105,metal);
              beam(end(r*.25,peak+.44),end(r*.3,peak+.73),.15,.081,metal);
            }
          }
        }
        if(key==='isle'||key==='c'){
          beam(end(0,peak-.19),end(0,peak+.47),.125,.125,metal);
          beam(end(0,peak+.36),end(0,peak+.51),.22,.22,trim);
        }
        const edge=(u,y,d=depth)=>vec(u,y,s*d);
        beam(edge(-half,.095),edge(half,.095),.125,.079,color);
        if(!straw){
          const cap=key==='wm'?wood:key==='nw'?0x5e6383:color;
          roll(s*(half-.39),s*(half-.12),.219,cap,OAK);
        }
      }
      if(inn||smith)return;

      // The face sits proud of the last tile course. Sloping side cheeks
      // meet the existing tiles, keeping one uninterrupted roof silhouette.
      const facing=h.door==='n'?-1:1;
      function dormer(x,radius,rise,kind){
        const front=depth-.28, base=peak-pitch*front-.058;
        const y=base+.77;
        const top=y+rise;
        const pt=(u,v,z=front)=>vec(x+u,v,facing*z);
        const block=(a,b,v,d,height,tint)=>beam(pt(a,v,d),pt(b,v,d),.105,height,tint);
        const post=(u,a,b,width,paint)=>beam(pt(u,a,front+.057),pt(u,b,front+.057),width,.11,paint);
        const back=(v)=>(peak-v)/pitch-.085;
        const jamb=key==='c'||key==='ws'?trim:wood;
        const cheek=key==='ne'?0x493b31:plaster;
        for(const s of sides){
          const a=pt(s*radius,base), b=pt(s*radius,y);
          quad(a,b,pt(s*radius,y,back(y)),pt(s*radius,base,front-.10),cheek,LIME);
          post(s*radius,base,y+.018,.118,jamb);
        }
        quad(pt(-radius,y),pt(radius,y),pt(radius,base),pt(-radius,base),shadow,LIME);
        block(-radius-.10,radius+.10,base+.064,front+.079,.122,jamb);
        block(-radius-.055,radius+.055,y,front+.052,.117,jamb);
        const louvers=kind==='shed'||kind==='vent';
        if(louvers){
          for(let j=0;j<4;j++){
            const v=base+.196+j*.151;
            block(-radius,radius,v,front+.025,.072,kind==='vent'?0x866350:wood);
          }
          for(const r of [-.46,.46])post(r*radius,base+.06,y,.085,jamb);
        }else{
          for(const r of sides){
            const dx=r*radius*.52,w=radius*.32;
            const a=dx-w,b=dx+w;
            quad(pt(a,y-.11,front+.012),pt(b,y-.11,front+.012),
              pt(b,base+.16,front+.012),pt(a,base+.16,front+.012),key==='town'?0x563525:0x3c4246,LIME);
          }
          post(0,base+.063,y,.088,jamb);
          block(-radius,radius,y-.312,front+.036,.055,jamb);
        }
        if(kind==='shed'||kind==='vent'){
          const w=radius+.16, roofY=y+.12, rear=back(top);
          for(let i=0;i<4;i++){
            const q=(side,r,t)=>pt(side*w,roofY+(top-roofY)*t+r,front+.205+(rear-front-.205)*t);
            const a=i*.25,b=a+.25;
            const count=Math.ceil(w*4);
            for(let j=0;j<count;j++){
              const at=k=>k===0?-1:k===count?1:2*(k-.5*(i%2))/count-1;
              const u=at(j), v=at(j+1);
              quad(q(u,-.02,b),q(v,-.02,b),q(v,.024,a),q(u,.024,a),cover,TILE,.88+.31*rand());
            }
            quad(q(-1,.024,a),q(1,.024,a),q(1,-.048,a),q(-1,-.048,a),oak,OAK);
          }
          block(-w,w,roofY-.026,front+.202,.122,color);
          for(const s of sides){
            // Vertical cheeks taper to the intersection of the two roofs.
            const u=s*(radius-.014);
            quad(pt(u,y,front),pt(u,roofY,front),pt(u,top,rear),pt(u,y,back(y)),cheek,LIME);
            beam(pt(s*w,roofY,front+.23),pt(s*w,top,rear),.098,.117,wood);
          }
          return;
        }
        const w=radius+.145;
        const faceY=y+.074, crown=top+.074;
        quad(pt(-radius,y),pt(radius,y),pt(.016,top),pt(-.016,top),cheek,LIME);
        post(0,y,top,.084,wood);
        for(const s of sides){
          // A pair of short gables return to the main pitch.
          const a=pt(s*w,faceY,front+.19),b=pt(0,crown,front+.19);
          const rear=u=>back(lerp(crown,faceY,u))-.062;
          const n=kind==='gable'?3:4;
          const line=(u,z,dy)=>pt(s*w*u,lerp(crown,faceY,u)+dy,z);
          for(let j=0;j<n;j++){
            const p=j/n, q=(j+1)/n;
            const start=front+.20;
            const l=(r,t,dy)=>line(r,lerp(start,rear(r),t),dy);
            const count=Math.ceil((start-rear(q))/.47);
            for(let k=0;k<count;k++){
              const a=k/count,b=(k+1)/count;
              quad(l(p,a,-.021),l(p,b,-.021),l(q,b,.018),l(q,a,.018),cover,straw?STRAW:TILE,.88+.32*rand());
            }
            quad(l(q,0,.018),l(q,1,.018),l(q,1,-.034),l(q,0,-.034),oak,OAK);
          }
          beam(a,b,.103,.112,color);
          beam(a,line(1,rear(1),0),.12,.103,wood);
        }
        const crownTone=key==='town'?weathered:metal;
        beam(pt(0,crown+.035,front+.24),pt(0,crown+.035,back(crown)),.124,.121,crownTone);
        if(kind==='lancet')beam(pt(0,crown-.16,front+.20),pt(0,crown+.32,front+.20),.09,.089,crownTone);
      }
      switch(key){
        case 'town': dormer(0,.55,.40,'gable');break;
        case 'se': dormer(0,1.44,.58,'shed');break;
        case 'ne': for(const s of sides)dormer(s*1.69,.87,.63,'vent');break;
        case 'wm': dormer(0,.91,.63,'gable');break;
        case 'ws': dormer(0,1.09,.38,'shed');break;
        case 'nw': for(const s of sides)dormer(s*1.66,.59,.79,'lancet');break;
        case 'c': for(const s of sides)dormer(s*1.69,.78,.64,'lancet');break;
        case 'isle': for(const s of sides)dormer(s*1.83,.78,.51,'gable');break;
      }
    }
    if(style)architecture();
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
    geo.computeVertexNormals();
    return geo;
  }
  function roofMesh(h,geo){
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({map:atlas,vertexColors:true,roughness:.96,side:T.DoubleSide}));
    mesh.name='Sunder roof · '+h.kind;
    mesh.castShadow=true; mesh.receiveShadow=true;
    if(h.w<h.d) mesh.rotation.y=Math.PI/2;
    return mesh;
  }

  function display(entry,on) {
    for(const {node,visible} of entry.sources) node.visible=visible&&!on;
    entry.skin.visible=on;
    const local=on && regional && entry.local;
    entry.skin.geometry=local || entry.plain;
    for(const {material,color,map,tint,timber,scale} of entry.walls) {
      if(on) material.color.setHex(local ? entry.wash : tint); else material.color.copy(color);
      // Keep the existing timber texture and geometry, temper the bright bark
      // highlights that used to break up long posts at full playing distance.
      if(scale) timber.normalScale.copy(scale).multiplyScalar(on ? .23 : 1);
      if(material.map!==(on?lime:map)){
        material.map=on?lime:map;
        material.needsUpdate=true;
      }
    }
  }
  function town(place,roots,style) {
    if(!place.houses || towns.has(place)) return;
    if(!atlas) textures();
    const entries=[];
    towns.set(place,entries);
    for(const r of Town.roofs){
      const h=r.h;
      if(!place.houses.includes(h)) continue;
      const seed=Math.round(h.cx*29113)^Math.round(h.cz*7591),rand=GX.rng(seed);
      const washes=[0xdbc396,0xcfb28d,0xcebfa9,0xd5bc91];
      const tint=h.kind==='smithy'?0x908576:washes[Math.floor(rand()*washes.length)];
      const walls=[];
      for(const f of Town.faders){
        if(!h.walls.includes(f.box)) continue;
        const [material,,timber]=f.mats;
        walls.push({material,map:material.map,color:material.color.clone(),tint,
          timber,scale:timber?.normalScale?.clone()});
      }
      const index=place.houses.indexOf(h);
      const plain=roofSkin(h,rand,tint,index),skin=roofMesh(h,plain);
      const wash=!style||style.id==='town' ? tint :
        new T.Color(style.stone).lerp(new T.Color(style.trim),h.kind==='smithy'?.13:.48).getHex();
      const local=style?roofSkin(h,GX.rng(seed^0x45d9f3b),wash,index,style):null;
      const sources=r.roof.children.map(node=>({node,visible:node.visible}));
      for(const key of ['opacity','transparent','depthWrite']) skin.material[key]=r.mats[0][key];
      r.roof.add(skin);
      r.mats.push(skin.material);
      const entry={r,skin,sources,walls,plain,local,wash};
      entries.push(entry);
      display(entry,active);
    }
  }
  function enable(on) {
    active=!!on;
    for(const entries of towns.values()) for(const e of entries) display(e,active);
  }
  function identity(on){
    if(regional===!!on)return;
    regional=!!on;
    for(const entries of towns.values())for(const entry of entries)display(entry,active);
  }
  function remove(place) {
    for(const entry of towns.get(place)||[]) {
      display(entry,false);
      const {r,skin}=entry;
      r.roof.remove(skin);
      const index=r.mats.indexOf(skin.material);
      if(index!==-1) r.mats.splice(index,1);
      entry.plain.dispose();
      entry.local?.dispose();
      skin.material.dispose();
    }
    towns.delete(place);
  }
  return {town,enable,remove,identity};
})();
