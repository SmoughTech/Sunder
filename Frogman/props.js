/* Sunder | Frogman wardrobe, water-lily regalia.
   Static artwork is batched by finish once, then cloned onto the game's
   existing animated hand groups. No game item or combat data is changed. */
(() => {
  "use strict";
  const T = THREE, TAU = 2 * Math.PI, V = (x,y,z) => new T.Vector3(x,y,z);
  const gold = 0xd6a454, gilt = 0xf3d491, bronze = 0x85532b, shade = 0x462f28;
  const steel = 0x8093a3, ink = 0x243440, night = 0x101c24, silver = 0xc5d4db;
  const turquoise = 0x32d5c0, teal = 0x086661, hide = 0x663835;
  const cache = {};

  // Small variations in the lacquer, engraved rays and oxidised edges.
  function surface(kind) {
    let seed = 12334;
    const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    const n = kind === 'enamel' ? 512 : 128, data = new Uint8Array(n*n*4);
    const clamp = x => Math.min(255,Math.max(0,x));
    for (let j=0; j<n; j++) for (let i=0;i<n;i++) {
      const k = 4*(j*n+i), x = (i/n-.5)*2, y = (j/n-.5)*2;
      const mottling = Math.sin(19*x + 1.5*Math.cos(31*y)) * Math.sin(23*y + 1.8*Math.sin(21*x));
      let v = 233 + 17*(rand()-.5) + 4*mottling + 6*Math.sin(72*y+Math.sin(x*14));
      if (kind === 'enamel') {
        const r=Math.hypot(x,y), a=Math.atan2(y,x), age=rand();
        const line = Math.pow((Math.cos(52*a + 2.3*Math.sin(r*5))+1)*.5,16);
        const f = 0.67 + 0.13*Math.sin(r*8-1.7) + .09*mottling + .14*y + .2*(rand()-.5);
        const soot = Math.min(1,Math.max(0,(r-.805)*8));
        const fleck = age>.994 ? 68 : 0;
        data[k]=clamp(11*f+8*line+fleck);
        data[k+1]=clamp((112*f+20*line+fleck)*(1-.53*soot));
        data[k+2]=clamp((122*f+20*line+fleck)*(1-.56*soot));
      } else {
        if(kind === 'leather') v = 201+Math.sin(19*x+Math.sin(4*y)*3)*13+Math.sin(117*x + Math.sin(9*y)*4)*11 + 34*(rand()-.5);
        if(rand()>.994) v*=.67;
        data[k]=data[k+1]=data[k+2]=clamp(v);
      }
      data[k+3]=255;
    }
    const m=new T.DataTexture(data,n,n,T.RGBAFormat);
    m.encoding = T.sRGBEncoding; m.wrapS=m.wrapT=T.RepeatWrapping;
    m.magFilter=T.LinearFilter; m.minFilter=T.LinearMipmapLinearFilter;
    m.generateMipmaps=true; m.anisotropy=4; m.needsUpdate=true;
    return m;
  }
  function finishes() {
    if (cache.mats) return cache.mats;
    const fleck=surface('metal'), leather=surface('leather'), enamel=surface('enamel');
    function finish(map,metalness,roughness,extra={}) {
      return new T.MeshStandardMaterial({vertexColors:true,map,metalness,roughness,side:T.DoubleSide,...extra});
    }
    return cache.mats={
      alloy:finish(fleck,.56,.34),
      bright:finish(fleck,.48,.23),
      lacquer:finish(enamel,.25,.34),
      hide:finish(leather,.04,.71),
      jewel:finish(null,.24,.14,{emissive:0x127d75,emissiveIntensity:.78})
    };
  }
  function workshop(name) {
    const bins={}, materials=finishes();
    const vec=V(), norm=V(), mat4=new T.Matrix4(), mat3=new T.Matrix3();
    const group = new T.Group(); group.name=name; group.scale.setScalar(.001);
    function put(type,col,geometry,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1) {
      const color=new T.Color(col);
      const bin=bins[type] || (bins[type]={position:[],normal:[],uv:[],color:[],index:[]});
      const offset=bin.position.length/3;
      mat4.makeRotationFromEuler(new T.Euler(rx,ry,rz)); mat4.scale(V(sx,sy,sz)); mat4.setPosition(x,y,z);
      mat3.getNormalMatrix(mat4);
      if(!geometry.attributes.normal) geometry.computeVertexNormals();
      const p=geometry.attributes.position, n=geometry.attributes.normal, uv=geometry.attributes.uv;
      for(let i=0; i<p.count; i++) {
        vec.fromBufferAttribute(p,i).applyMatrix4(mat4);
        norm.fromBufferAttribute(n,i).applyMatrix3(mat3).normalize();
        bin.position.push(vec.x,vec.y,vec.z); bin.normal.push(norm.x,norm.y,norm.z);
        bin.color.push(color.r,color.g,color.b);
        if(type==='lacquer') bin.uv.push(.5+vec.x/508,.5+vec.y/508);
        else if (uv) bin.uv.push(uv.getX(i),uv.getY(i));
        else bin.uv.push((vec.x+vec.z*.35)/247, (vec.y+vec.z*.62)/313);
      }
      if (geometry.index) for(const i of geometry.index.array) bin.index.push(i+offset);
      else for(let i=0; i<p.count; i++) bin.index.push(i+offset);
      geometry.dispose();
    }
    function done(){
      for(const [key,b] of Object.entries(bins)){
        const g=new T.BufferGeometry();
        for(const channel of ['position','normal','uv','color']) g.setAttribute(channel,new T.Float32BufferAttribute(b[channel],channel==='uv'?2:3));
        g.setIndex(b.index); g.computeBoundingSphere();
        const m=new T.Mesh(g,materials[key]); m.name=name+' / '+key;
        m.castShadow=m.receiveShadow=true; group.add(m);
      }
      return group;
    }
    function grid(type,col,h,w,f) {
      const pos=[],index=[];
      for(let j=0;j<=h;j++)for(let i=0;i<=w;i++) {
        pos.push(...f(j/h,i/w));
        if(i<w && j<h){ const a=j*(w+1)+i,b=a+w+1; index.push(a,b,b+1,a,b+1,a+1); }
      }
      const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);put(type,col,g);
    }
    function ring(col,r,t,z,type='alloy',x=0,y=0) {
      put(type,col,new T.TorusGeometry(r,t,8,r>150?96:32),x,y,z);
    }
    function disk(type,col,ri,ro,zi,zo,a=0,b=TAU,n=96) {
      grid(type,col,1,n,(u,v)=>{ const t=a+(b-a)*v,r=ri+(ro-ri)*u; return [r*Math.cos(t),r*Math.sin(t),zi+(zo-zi)*u]; });
    }
    function bead(col,x,y,z,r,ratio=.72,type='bright') {
      put(type,col,new T.SphereGeometry(1,10,6),x,y,z,0,0,0,r,r,r*ratio);
    }
    function line(type,col,pts,r,n=12) {
      const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)));
      put(type,col,new T.TubeGeometry(path,n,r,6,false));
    }
    // A cut lozenge with a sloping crown, polished facets and a raised face.
    function gem(type,col,x,y,z,w,h,d,angle=0) {
      const c=Math.cos(angle),s=Math.sin(angle),p=(a,b,crown)=>[x+a*w*c-b*h*s,y+a*w*s+b*h*c,z+crown*d];
      const rim=[[0,1],[-1,0],[0,-1],[1,0]];
      for(let i=0;i<4;i++) {
        const q=rim[i], t=rim[(i+1)%4];
        grid(type,col,1,1,(u,v)=>p((q[0]*(1-u)+t[0]*u)*(1-v*.64),(q[1]*(1-u)+t[1]*u)*(1-v*.64),v*.8));
        grid(type,col,1,1,(u,v)=>p((q[0]*(1-u)+t[0]*u)*.36*(1-v),(q[1]*(1-u)+t[1]*u)*.36*(1-v),.8+.2*v));
      }
    }
    return {put,done,grid,ring,disk,bead,line,gem};
  }

  function lilyShield() {
    const {put,done,grid,ring,disk,bead,line,gem}=workshop('Water-lily round shield');
    const face=(x,y)=>120-.00053*(x*x+y*y);
    // Bowed enamel field with interrupted, bright-edged steel bands.
    for(let i=0;i<9;i++){
      const r=.1+i*28, R=r+28;
      disk('lacquer',0xffffff,r,R,face(r,0),face(R,0));
    }
    disk('alloy',night,249,280,87,81);
    disk('alloy',ink,254,274,90,84);
    disk('alloy',bronze,274,286,84,86);
    disk('bright',silver,284,289,86,92);
    disk('alloy',steel,289,302,92,91);
    disk('bright',silver,302,313,91,80);
    disk('alloy',ink,313,315,80,67);
    disk('alloy',steel,315,315,67,52);
    disk('alloy',ink,315,308,52,44);
    ring(gold,250,5.5,88); ring(gilt,239,1.7,91);
    ring(gold,276,3.2,87); ring(night,290,1.7,92);
    ring(ink,312,2.2,76); ring(gold,315,1.8,61);
    for(let k=0;k<32;k++) {
      const a=k*TAU/32,b=a+TAU/32,s=Math.sin(a),c=Math.cos(a);
      disk('alloy',k%2 ? 0x90a2ad : 0x697d90,291,302,92.6,92,a+.003,b-.003,4);
      if(k%4===0) {
        gem('bright',gold,264*c,264*s,88,12,18,9,a);
        gem('jewel',teal,264*c,264*s,95,6.5,11,5,a);
        disk('alloy',gold,286,303,95,94,a-.012,a+.012,2);
      } else {
        bead(night,264*c,264*s,87,6.7,.65,'alloy');
        bead(k%2?gold:gilt,264*c,264*s,90,4.8);
      }
    }
    // The petals are folded ribbons with a pronounced raised vein and a
    // shadow under the rolled edge. A quadratic centreline curves each one.
    function petal(pts,width,lift,edge,lit,low,spine) {
      const [p,q,r]=pts;
      function xyz(t,k,bias=0){
        const v=1-t,dx=(q[0]-p[0])*v+(r[0]-q[0])*t,dy=(q[1]-p[1])*v+(r[1]-q[1])*t;
        const l=Math.hypot(dx,dy),h=Math.sin(t*Math.PI),w=width*(Math.pow(Math.max(h,0),.89)+.009);
        const x=p[0]*v*v+q[0]*2*t*v+r[0]*t*t+dy/l*k*w;
        const y=p[1]*v*v+q[1]*2*t*v+r[1]*t*t-dx/l*k*w;
        return [x,y,face(x,y)+lift+(1-Math.abs(k))*h*16+bias];
      }
      for(const side of [-1,1]){
        grid('alloy',shade,18,1,(t,v)=>xyz(t,side,v*lift-lift-2));
        grid('bright',edge,18,1,(t,v)=>xyz(t,side*(1-v*.15),1.3*v));
        grid('alloy',side>0?lit:low,18,2,(t,v)=>xyz(t,side*(.85-v*.81)));
        grid('bright',spine,18,1,(t,v)=>xyz(t,side*v*.04,.5));
      }
    }
    for(const s of [-1,1]) {
      petal([[s*13,-59],[s*109,-15],[s*197,83]],46,11,gilt,0xe9b965,0xb57937,gilt);
      petal([[s*5,-109],[s*128,-101],[s*190,-18]],22,8,gilt,gold,bronze,gilt);
      const curl=[[s*35,-127],[s*82,-149],[s*125,-129],[s*119,-111],[s*103,-110]];
      line('bright',gold,curl.map(([x,y])=>[x,y,face(x,y)+6]),4);
      bead(gilt,103*s,-110,face(103,-110)+6,6);
      for(let i=0;i<3;i++){
        const x=(86+21*i)*s,y=150-i*18;
        bead(gilt,x,y,face(x,y)+4,6-i);
      }
      gem('bright',gold,165*s,-79,face(165,-79)+3,6,12,4,-s*.52);
    }
    petal([[0,-61],[0,78],[0,210]],55,15,gilt,0xffda84,0xca8c45,gilt);
    petal([[0,-26],[0,64],[0,162]],17,31,bronze,0x159580,0x074747,turquoise);
    gem('bright',gold,0,-158,face(0,-158)+4,13,41,8);
    gem('bright',gilt,0,-212,face(0,-212)+4,4,7,4);
    // Raised cabochon, four polished claws.
    bead(shade,0,-59,123,49,.55,'alloy');
    ring(bronze,43,7,138,'alloy',0,-59);
    ring(gilt,39,3,146,'bright',0,-59);
    put('bright',night,new T.CylinderGeometry(36,38,6,16),0,-59,146,Math.PI/2);
    put('jewel',turquoise,new T.IcosahedronGeometry(1,1),0,-59,148,0,.3,0,31,31,20);
    for(let i=0;i<4;i++)bead(gilt,Math.cos(i*TAU/4)*33,-59+Math.sin(i*TAU/4)*33,149,6);
    // Rear shell visible during turntable inspection.
    disk('hide',0x8c5640,1,271,78,42);
    disk('alloy',ink,266,309,42,44);
    ring(bronze,299,5,43); ring(steel,273,4,41);
    for(let k=0;k<12;k++){
      const a=k*TAU/12, s=Math.sin(a), c=Math.cos(a);
      bead(gold,c*286,s*286,41,5);
      line('alloy',shade,[[c*99,s*99,64],[c*187,s*187,53],[c*270,s*270,42]],2.3,4);
    }
    ring(bronze,115,7,61);
    for(const s of [-1,1]) {
      put('hide',hide,new T.BoxGeometry(190,26,22),0,s*94,55);
      for(const i of [-1,1])bead(gold,i*77,s*94,42,6.6);
      put('alloy',bronze,new T.BoxGeometry(31,23,61),0,s*87,23);
    }
    put('hide',hide,new T.CylinderGeometry(15,16,168,12),0,0,0);
    return done();
  }

  function lilySword() {
    const {put,done,grid,ring,bead,line,gem}=workshop('Water-lily arming sword');
    // Pearl facets framing a tarnished, gold-inlaid central stripe.
    const levels=[[42,28,6],[108,33,8],[164,30,7.5],[552,24,6],[647,21,5.5],[702,13,4],[748,.3,.2]];
    for (const sign of [-1,1]) for (const s of [-1,1]) {
      const bands=[
        [0,.14,.6,.6,0x435869,'alloy'],
        [.14,.22,.6,.92,0x78949f,'alloy'],
        [.22,.72,.92,.63,sign*s>0?0xe2edf4:0x9dbacb,'bright'],
        [.72,.96,.63,.13,0xf0f8ff,'bright'],
        [.96,1,.13,0,0xc3dde2,'bright']
      ];
      for (let k=1;k<levels.length;k++) {
        const [y0,w0,d0]=levels[k-1],[y1,w1,d1]=levels[k];
        for (const [a,b,h,i,color,finish] of bands)
          grid(finish,color,1,1,(u,v)=>[s*(w0+(w1-w0)*u)*(a+(b-a)*v),y0+(y1-y0)*u,sign*(d0+(d1-d0)*u)*(h+(i-h)*v)]);
      }
      line('bright',gold,[[s*7,119,sign*8],[s*8,163,sign*7.5],[s*7,303,sign*7]],1.15,6);
    }
    for(const s of [-1,1]){
      const z=s>0?1:-1;
      for(let i=0;i<3;i++)gem(i===1?'jewel':'bright',i===1?turquoise:gilt,0,154+i*30,s*6.5,4,10,z*2);
      gem('bright',gold,0,109,s*7,10,30,z*4);
    }
    // Lacquered grip, braided gilt cord and a matching cabochon.
    put('hide',hide,new T.CylinderGeometry(16,17,141,14),0,-49,0);
    for(let i=0;i<=9;i++) put('alloy',i%3===0?bronze:shade,new T.TorusGeometry(16.1,2,6,16),0,-108+i*14,0,1.57,.13);
    for (const y of [-112,15]) put('bright',gold,new T.CylinderGeometry(19,19,10,16),0,y,0);
    put('alloy',gold,new T.IcosahedronGeometry(1,0),0,-137,0,0,0,.57,26,32,23);
    for(const s of [-1,1]) gem('jewel',teal,0,-137,s*21,11,18,s*6);

    // Swept lily leaves, scalloped edges and a turquoise centre.
    const curve=[[0,57,24,22],[28,54,22,18],[55,49,15,14],[82,52,13,12],[105,66,11,9],[125,96,.7,1]];
    for (const side of [-1,1]){
      const pt=(p,v,d)=>[side*p[0],p[1]+p[2]*v,p[3]*d];
      for(let k=1;k<curve.length;k++){
        const a=curve[k-1], b=curve[k];
        for(const s of [-1,1]){
          for (const [v,h,P,Q,C] of [[-1,-.71,0,.76,bronze],[-.71,-.42,.76,.93,gilt],[-.42,.38,.93,1,teal],[.38,.68,1,.85,gold],[.68,1,.85,0,gilt]]) {
            grid('alloy',C,1,1,(u,w)=>pt(u===0?a:b,v+(h-v)*w,s*(P+(Q-P)*w)));
          }
        }
      }
      for (const s of [-1,1]){
        line('bright',gold,[[side*11,47,s*19],[side*33,69,s*17],[side*39,89,s*9],[side*28,116,s*8]],4,10);
        line('bright',gilt,curve.map(p=>pt(p,-.31,s*1.03)),2.1,10);
        bead(gold,side*79,52,s*12,4);
      }
    }
    put('alloy',bronze,new T.CylinderGeometry(33,30,42,10),0,52,0,Math.PI/2);
    for(const s of [-1,1]) {
      gem('bright',gilt,0,54,s*19,33,51,s*10);
      gem('alloy',night,0,54,s*25,22,36,s*9);
      gem('jewel',turquoise,0,54,s*29,16,29,s*8);
    }
    return done();
  }

  window.frogProps=function frogProps(c,kit) {
    if(c.weaponObj && (!c.equip || c.equip.main==='sword')) {
      if(!cache.sword) cache.sword=lilySword();
      c.weaponObj.add(cache.sword.clone());
    }
    if(c.offObj && (!c.equip || c.equip.off==='shield_round')) {
      if(!cache.shield) cache.shield=lilyShield();
      c.offObj.add(cache.shield.clone());
    }
  };
})();

