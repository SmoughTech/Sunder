/* Djinn character study | The Gloaming and the Sun Dial.
   Art attached to the local preview rig. No player or item state is changed. */
(() => {
  'use strict';
  const T=THREE, pi=Math.PI, TAU=2*pi, {sin,cos,abs,pow}=Math;
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const gold=0xd6a14d, high=0xffe095, low=0x8b4d28, silver=0xe2eefb;
  const night=0x201e45, purple=0x41417e, wine=0x6d2056, fire=0xffab39, hot=0xfff3ad;
  const cache={};
  function group(parent,name) {
    const g=new T.Group();g.name=name;if(parent)parent.add(g);return g;
  }
  // One draw per finish on each independently animated component.
  function studio(label) {
    const model=group(null,label),batches=new Map(),q=V(),n=V();
    model.scale.setScalar(.001);
    function add(kind,c,g,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0) {
      if(!batches.has(kind))batches.set(kind,{p:[],n:[],c:[],ix:[]});
      const b=batches.get(kind),base=b.p.length/3,tint=new T.Color(c);
      const mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).scale(V(sx,sy,sz)).setPosition(x,y,z);
      const nm=new T.Matrix3().getNormalMatrix(mat);
      if(!g.attributes.normal)g.computeVertexNormals();
      const pos=g.attributes.position,normal=g.attributes.normal;
      for(let i=0;i<pos.count;i++){
        q.fromBufferAttribute(pos,i).applyMatrix4(mat);n.fromBufferAttribute(normal,i).applyMatrix3(nm).normalize();
        b.p.push(q.x,q.y,q.z);b.n.push(n.x,n.y,n.z);b.c.push(tint.r,tint.g,tint.b);
      }
      if(g.index)for(const i of g.index.array)b.ix.push(base+i);
      else for(let i=0;i<pos.count;i++)b.ix.push(base+i);
      g.dispose();
    }
    function finish(){
      if(!cache.paint) {
        const solid=(metalness,roughness)=>new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,metalness,roughness});
        cache.paint={gilt:solid(.66,.31),glass:solid(.34,.22),pearl:solid(.51,.24),
          light:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})};
        for(const m of Object.values(cache.paint)) { m.userData.grain=.11; m.userData.noSnow=true; }
      }
      for(const [kind,b] of batches){
        const geo=new T.BufferGeometry();
        for (const [name,src] of [['position',b.p],['normal',b.n],['color',b.c]])geo.setAttribute(name,new T.Float32BufferAttribute(src,3));
        geo.setIndex(b.ix);geo.computeBoundingSphere();
        const ob=new T.Mesh(geo,cache.paint[kind]);ob.name=label+' / '+kind;
        ob.castShadow=ob.receiveShadow=kind!=='light';model.add(ob);
      }
      return model;
    }
    function ribbon(kind,c,count,fn){
      const p=[],ind=[];
      for(let i=0;i<=count;i++){
        p.push(...fn(i/count,0),...fn(i/count,1));
        const j=i*2;if(i<count)ind.push(j,j+1,j+2,j+2,j+1,j+3);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ind);add(kind,c,g);
    }
    function bead(kind,c,x,y,z,r,depth=r) {
      add(kind,c,new T.SphereGeometry(1,10,6),x,y,z,r,r,depth);
    }
    function ring(kind,c,x,y,z,r,d,count=36) {
      add(kind,c,new T.TorusGeometry(r,d,7,count),x,y,z);
    }
    function stroke(kind,c,pts,r,count=12){
      add(kind,c,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),count,r,6,false));
    }
    // Faceted eight-point medallion. Adjacent triangles catch the sky and key light differently.
    function sun(x,y,z,r,d,rot=0,steps=8,color=gold,shine=high,kind='gilt'){
      const p=[],ind=[];
      for(let j=0;j<2*steps;j++){
        const a=pi*j/steps+rot,radius=j%2?.41*r:j%4?.77*r:r;
        p.push(x+radius*cos(a),y+radius*sin(a),z,x,y,z+d);
      }
      p.push(p[0],p[1],z);
      for(const offset of [0,1]){
        ind.length=0;
        for(let j=offset;j<2*steps;j+=2)ind.push(2*j,2*j+2,2*j+1);
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ind);add(kind,offset?color:shine,g);
      }
    }
    return {add,finish,ribbon,bead,ring,stroke,sun};
  }

  function crescent(){
    const {add,finish,ribbon,bead,ring,stroke,sun}=studio('Gloaming | crescent');
    // An asymmetric crescent of pearl, moonlit violet and bright gold.
    // All decorative bands are parameterized on the same surface to avoid intersections.
    function profile(t){
      const u=1-t, tip=pow(Math.max(0,1-t*t*t*t),.68);
      return [22*sin(pi*t)-110*t*t*t,74+666*t,(38+13*sin(pi*t)+9*Math.exp(-((t-.7)**2)*120))*tip+.05,10*tip+.06];
    }
    function point(t,j,z,side=1,offset=0) {
      const [x,y,w,h]=profile(t);return [x+w*j,y,side*(h*z+offset)];
    }
    const bands=[
      [-1,-.89,.0,.24,0xe9f7ff,'pearl'],[-.89,-.73,.24,.46,0x98aec9,'pearl'],
      [-.73,-.63,.46,.55,high,'gilt'],[-.63,-.56,.55,.62,low,'gilt'],
      [-.56,-.16,.62,1.02,night,'glass'],[-.16,.015,1.02,1.0,purple,'glass'],
      [.015,.11,1.,.92,gold,'gilt'],[.11,.61,.92,.58,0x8396bd,'pearl'],
      [.61,.91,.58,.25,silver,'pearl'],[.91,1,.25,0,0xf8fafc,'pearl']
    ];
    for(const s of [-1,1]){
      for(const [lo,hi,a,b,color,kind] of bands)ribbon(kind,color,45,(t,v)=>point(t,v?hi:lo,v?b:a,s));
      ribbon('light',fire,38,(u,v)=>{
        const t=.075+u*.865;
        return point(t,-.218+(v-.5)*.115*pow(sin(u*pi),.45),1.04,s,.2)
      });
      ribbon('light',hot,30,(u,v)=>point(.11+u*.786,-.203+(v-.5)*.04*sin(u*pi),1.05,s,.3));
      for(const a of [-1,1])ribbon('gilt',a<0?gold:high,22,(u,v)=>{
        const t=.029+u*.33;
        return point(t,-.22+a*sin(pi*u)*.245+(v-.5)*.054,1.055-.15*sin(pi*u),s,.5);
      });
      for(let i=0;i<4;i++) {
        const t=.12+i*.07, [x,y,z]=point(t,-.212,1.11,s);
        sun(x,y,z,9-1.1*i,s*1.8,.09,4,fire,hot,'light');
      }
      const [x,y,z]=point(.70,-.205,1.10,s);
      sun(x,y,z,12,2*s,.47,8,fire,hot,'light');
    }

    // A constellation of raised stars and folded, upturned enamel plumes.
    for(const side of [-1,1]){
      const curve=(u,v,d,face)=>{
        const r=1-u;
        const x=side*(u*128-6*sin(u*pi)), y=81-19*sin(u*pi*.94)+u*u*u*53;
        const w=(23+12*pow(sin(1.23*pi*u),2))*pow(r,.64)+.05;
        return [x,y+w*v,(16*pow(r,.78)+.1)*d*face];
      };
      for(const face of [-1,1]){
        for(const [lo,hi,a,b,color,m] of [[-1,-.8,0,.72,low,'gilt'],[-.8,-.58,.72,.87,high,'gilt'],[-.58,0,.87,1,night,'glass'],[0,.45,1,.89,wine,'glass'],[.45,.66,.89,.84,gold,'gilt'],[.66,1,.84,0,high,'gilt']]) {
          ribbon(m,color,27,(u,v)=>curve(u,v?hi:lo,v?b:a,face));
        }
        stroke('gilt',gold,[[19*side,87,face*14],[49*side,109,face*12],[63*side,141,face*7],[58*side,158,face*3]],3,12);
        stroke('gilt',high,[[18*side,92,face*16],[42*side,120,face*13],[40*side,173,face*6]],2.2,10);
        sun(70*side,71,face*11,13,3*face,.24,4,high,gold);
        bead('light',fire,70*side,71,face*14,3);
      }
    }
    add('gilt',low,new T.CylinderGeometry(37,37,32,16),0,79,0,1,1,1,pi/2);
    for(const s of [-1,1]){
      sun(0,79,s*17,66,s*16,0,8,gold,high);
      sun(0,79,s*22,46,s*14,pi/8,8,night,purple,'glass');
      ring('gilt',gold,0,79,s*33,19,4);
      ring('gilt',high,0,79,s*36,15,1.5);
      bead('light',fire,0,79,s*34,13,8);
      sun(0,79,s*41,12,s*3,0,4,hot,0xffffff,'light');
    }
    add('glass',night,new T.CylinderGeometry(18,16,144,16),0,-13,0);
    for(let j=0;j<10;j++)add('gilt',j%3===0?gold:purple,new T.TorusGeometry(17,1.9,6,16),0,-72+j*13,0,1,1,1,pi*.5,.2);
    for(const y of [-85,49])add('gilt',gold,new T.CylinderGeometry(20,21,10,16),0,y,0);
    add('gilt',gold,new T.OctahedronGeometry(1,0),0,-108,0,23,34,23,0,.45);
    for(const s of [-1,1])sun(0,-106,s*18,18,4*s,0,4,hot,fire,'light');
    return finish();
  }

  function zodiac(which){
    const {add,ring,bead,sun,stroke,finish}=studio('Astrolabe | '+which);
    if(which==='horizon'){
      ring('gilt',gold,0,0,0,109,5.4,80);
      ring('gilt',high,0,0,0,98.5,1.75,80);
      for(let j=0;j<56;j++){
        const a=j*TAU/56,x=cos(a),y=sin(a);
        if(j%7===0) {
          const r=j%14===0?24:17;
          for(const s of [-1,1]){
            sun(108*x,108*y,s*3,r,8*s,a);
            bead('light',hot,108*x,108*y,s*11,r*.185);
          }
        } else {
          add('gilt',j%2===0?gold:high,new T.BoxGeometry(j%2===0?11:7,2.25,4),104*x,104*y,0,1,1,1,0,0,a);
        }
      }
    }else if(which==='meridian'){
      for(const r of [81,88])ring('gilt',r===81?low:high,0,0,0,r,2.3,64);
      for(let j=0;j<12;j++){
        const a=j*TAU/12;
        bead('gilt',gold,84*cos(a),84*sin(a),0,5.5);
        if(j%3===0)bead('light',hot,84*cos(a),84*sin(a),0,4,7);
      }
    } else {
      ring('gilt',high,0,0,0,72,2.75,48);
      for(let j=0;j<4;j++){
        const a=j*TAU/4;
        const p=(q,r)=>[r*cos(q+a),r*sin(q+a),0];
        stroke('gilt',gold,[p(-.32,72),p(0,91),p(.32,72)],2.4);
        bead('light',fire,...p(0,91),3.8);
      }
    }
    return finish();
  }

  function flare(kind){
    if(cache[kind])return cache[kind];
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');
    ctx.translate(128,128);
    if(kind==='aureole'){
      const g=ctx.createRadialGradient(0,0,0,0,0,127);
      for(const [s,a] of [[0,1],[.17,.97],[.28,.67],[.42,.30],[.62,.12],[.84,.03],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+a+')');
      ctx.fillStyle=g;ctx.fillRect(-128,-128,256,256);
    }else{
      for(let i=0;i<4;i++){
        const g=ctx.createLinearGradient(0,0,125,0);g.addColorStop(0,'white');g.addColorStop(1,'rgba(255,255,255,0)');
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,18);ctx.quadraticCurveTo(7,1,126,0);ctx.quadraticCurveTo(7,-1,0,-18);ctx.fill();
        ctx.rotate(pi/2);
      }
    }
    return cache[kind]=new T.CanvasTexture(canvas);
  }
  function aura(parent,type,color,size,strength) {
    const mat=new T.SpriteMaterial({map:flare(type),color,transparent:true,opacity:strength,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    const ob=new T.Sprite(mat);ob.scale.setScalar(size);parent.add(ob);return ob;
  }

  function solarFire(parent,r){
    const mat=new T.ShaderMaterial({
      uniforms:{seconds:{value:0}},
      vertexShader:'varying vec3 vP, vN; void main(){ vP=position; vN=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader:`
      uniform float seconds;
      varying vec3 vP, vN;
      void main() {
        float t=seconds;
        vec3 p=vP*4.8;
        for(int j=0;j<3;j++)p+=.64*sin(1.5*p.yzx+1.35*cos(p.zxy*1.8+t*.67)+t);
        float s=.5+.5*sin(p.x-p.z+sin(3.*p.y));
        float f=pow(clamp(abs(normalize(vN).z),0.,1.),.73);
        float fil=pow(s,6.);
        vec3 c=mix(vec3(1.,.28,.025),vec3(1.,.72,.10),clamp(.46*f+s*.76,0.,1.));
        c=mix(c,vec3(1.,1.,.87),clamp(.88*fil+f*f*.74,0.,1.));
        c+=vec3(.24,.43,.23)*pow(1.-f,4.);
        gl_FragColor=vec4(c,1.);
      }`
    });
    const sphere=new T.Mesh(new T.SphereGeometry(1,30,20),mat);
    sphere.scale.setScalar(r);parent.add(sphere);return sphere;
  }
  window.djinnProps=function djinnProps(c,k){
    const armored=!!k.armored;
    if(armored&&c.weaponObj){
      if(!cache.sabre)cache.sabre=crescent();
      c.weaponObj.add(cache.sabre.clone());
    }
    if(!c.focus)return;
    const g=group(c.focus,armored?'Solar astrolabe':'Solar ember');
    const sun=solarFire(g,armored?.049:.023);
    const blaze=aura(g,'aureole',0xff780b,armored?.355:.196,.97);
    const star=aura(g,'glints',0xffed99,armored?.236:.156,.96);
    star.position.z=.004;
    let horizon,meridian,orbit;
    if(armored) {
      const ring=name=>{
        if(!cache[name])cache[name]=zodiac(name);
        const m=cache[name].clone();g.add(m);return m;
      };
      horizon=ring('horizon');meridian=ring('meridian');orbit=ring('orbit');
    }
    const motes=group(g,'Embers');
    const pos=[],colors=[];
    for(let i=0;i<32;i++){
      pos.push(0,0,0);
      const v=new T.Color(i%3===0?hot:i%3===1?fire:0xff7524);
      colors.push(v.r,v.g,v.b);
    }
    const sparks=new T.BufferGeometry();
    sparks.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    sparks.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const dust=new T.Points(sparks,new T.PointsMaterial({
      size:2.8,sizeAttenuation:false,vertexColors:true,toneMapped:false,transparent:true,opacity:.86,
      blending:T.AdditiveBlending,depthWrite:false
    }));
    dust.frustumCulled=false;motes.add(dust);
    const tails=[];
    if(!armored){
      for(let j=0;j<3;j++){
        const path=[];
        for(let s=0;s<=22;s++){
          const x=s/22,a=x*3.8+j*TAU/3,r=.031+x*.024;
          path.push(V(r*cos(a),x*.101-.045,r*sin(a)));
        }
        const geo=new T.TubeGeometry(new T.CatmullRomCurve3(path),22,.0018,5,false);
        const arc=new T.Mesh(geo,new T.MeshBasicMaterial({
          color:j===1?high:0xff9922,transparent:true,depthWrite:false,toneMapped:false,opacity:.76,blending:T.AdditiveBlending
        }));
        g.add(arc);tails.push(arc);
      }
    }
    c.updateFocus=function(t){
      const wave=.5+.5*sin(t*2.64);
      g.position.y=.008*sin(1.76*t);
      sun.material.uniforms.seconds.value=t;
      sun.scale.setScalar(armored?.048+.0025*wave:.019+.004*wave);
      star.material.rotation=.12*sin(.77*t);star.material.opacity=.71+.25*wave;
      blaze.material.opacity=.84+.15*wave;
      if(armored){
        horizon.rotation.set(.22*sin(t*.57),.24*cos(t*.67),-t*.12);
        meridian.rotation.set(.96+.18*sin(.8*t),.45*cos(.5*t),t*.47);
        orbit.rotation.set(.36*cos(t*.55),1.12+.31*sin(t*.72),-.63*t);
      }
      tails.forEach((tail,i)=>{tail.rotation.y=-1.72*t;tail.rotation.z=.24*cos(1.5*t+.3*i);});
      const pts=sparks.attributes.position;
      for(let i=0;i<pts.count;i++){
        const u=(i*.618+t*(.24+.04*(i%4)))%1;
        const a=i*2.4+t*(.87+.075*(i%5))+u*.36;
        const r=(armored?.063:.023)+(.04+.01*sin(i*.77))*sin(pi*u);
        pts.setXYZ(i,cos(a)*r,(u-.5)*(armored?.135:.118),sin(a)*r);
      }
      pts.needsUpdate=true;
    };
    c.updateFocus(0);
  };
})();
