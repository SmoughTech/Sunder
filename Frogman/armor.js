/* Local Frogman study. All metalwork lives in the game's existing joint spaces.
   Dimensions below are millimetres, converted once as the meshes are batched. */
(function(){
  'use strict';
  const T=THREE, pi=Math.PI, tau=2*pi, sin=Math.sin, cos=Math.cos, abs=Math.abs;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  let finish;
  function finishes(){
    // Brushed rolling marks, scuffs and tessellated mail. Keep data maps linear.
    let seed=859687;
    const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
    function tile(n,draw) {
      const c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d');
      draw(ctx,n);const tex=new T.CanvasTexture(c);tex.encoding=T.LinearEncoding;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
    }
    const scuff=tile(256,(x,n)=>{
      const d=x.createImageData(n,n);for(let y=0;y<n;y++){
        const base=165+rnd()*45;
        for(let i=0;i<n;i++){const k=(y*n+i)*4,v=base+rnd()*57-31;
          d.data[k]=d.data[k+1]=d.data[k+2]=v;d.data[k+3]=255;}
      }x.putImageData(d,0,0);
      for(let i=0;i<120;i++){
        const u=rnd()*n,v=rnd()*n;x.strokeStyle=i%2?'#0007':'#FFF7';x.lineWidth=.25+rnd()*.75;
        x.beginPath();x.moveTo(u,v);x.lineTo(u+(rnd()-.5)*95,v+(rnd()-.5)*42);x.stroke();
      }
    });
    const chain=tile(256,(x,n)=>{
      x.fillStyle='#191919';x.fillRect(0,0,n,n);x.lineWidth=6;
      for(let j=-1;j<=17;j++)for(let i=-1;i<9;i++){
        const u=i*32+(j%2)*16,v=j*16,grad=x.createLinearGradient(0,v-11,0,v+10);
        grad.addColorStop(0,'#393939');grad.addColorStop(.24,'#cccccc');grad.addColorStop(.38,'#717171');grad.addColorStop(.82,'#333333');grad.addColorStop(1,'#888888');
        x.beginPath();x.ellipse(u,v,13,9,j%2?.45:-.45,0,tau);x.strokeStyle='#0a0a0a';x.lineWidth=9;x.stroke();x.strokeStyle=grad;x.lineWidth=5;x.stroke();
      }
    });
    const weave=tile(128,(x,n)=>{
      x.fillStyle='#d8d8d8';x.fillRect(0,0,n,n);
      for(let i=0;i<n;i+=3){x.fillStyle='#8888';x.fillRect(i,0,1,n);x.fillRect(0,i,n,1);}
      for(let i=0;i<2300;i++){x.fillStyle=rnd()<.5?'#0002':'#fff3';x.fillRect(rnd()*n,rnd()*n,1,3);}
    });
    const mat=(color,metalness,roughness,extra)=>new T.MeshStandardMaterial({
      color,metalness,roughness,side:T.DoubleSide,...extra
    });
    const worn={roughnessMap:scuff, bumpMap:scuff,bumpScale:.00045};
    return {
      steel:mat(0x465d73,.67,.54,worn),
      bright:mat(0x8294a1,.72,.49,worn),
      dark:mat(0x1d2d38,.55,.56,worn),
      gold:mat(0xd8a452,.68,.45,worn),
      bronze:mat(0x875333,.62,.56,worn),
      gem:mat(0x30ceb9,.36,.21,{emissive:0x096d68,emissiveIntensity:.55}),
      leather:mat(0x59291e,.03,.68,{bumpMap:weave,bumpScale:.00085}),
      cloth:mat(0x0b5d63,.02,.85,{map:weave,bumpMap:weave,bumpScale:.00034}),
      mail:mat(0x89929c,.58,.62,{map:chain,bumpMap:chain,bumpScale:.0019}),
    };
  }
  window.frogArmor=function(c,kit){
    const {steel,bright,dark,gold,bronze,gem,leather,cloth,mail}=finish||(finish=finishes());
    const bins=new Map();
    function push(seg,m,geo) {
      if(!seg) return;
      let b=bins.get(seg);if(!b) bins.set(seg,b=new Map());
      let a=b.get(m);if(!a) b.set(m,a={v:[],n:[],u:[],i:[]});
      const index=geo.index&&geo.index.array, offset=a.v.length/3;
      const at=geo.attributes;
      for(const f of at.position.array)a.v.push(f*.001);
      for(const f of at.normal.array)a.n.push(f);
      for(const f of at.uv.array)a.u.push(f);
      if(index)for(const i of index)a.i.push(offset+i);
      else for(let i=0;i<at.position.count;i++)a.i.push(offset+i);
      geo.dispose();
    }
    function grid(seg,m,n,k,point,closed=false,rx=1,ry=1){
      const vs=[],uv=[],ii=[],w=n+1;
      for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
        const q=j*w+i;vs.push(...point(i/n,j/k,j));uv.push(rx*i/n,ry*j/k);
        if(j<k&&i<n)ii.push(q,q+1,q+w,q+w,q+1,q+w+1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ii);geo.computeVertexNormals();
      if(closed) {
        const nm=geo.attributes.normal.array;
        for(let j=0;j<=k;j++)for(let d=0;d<3;d++){
          const a=j*w*3+d,b=a+3*n;nm[a]=nm[b]=(nm[a]+nm[b])*.5;
        }
      }
      push(seg,m,geo);
    }
    function bead(g,m,x,y,z,rx,ry=rx,rz=rx,detail=8){
      const geo=new T.SphereGeometry(1,detail,detail>10?10:5);geo.scale(rx,ry,rz);geo.translate(x,y,z);push(g,m,geo);
    }
    function line(g,m,p,r=2,closed=false){
      const path=new T.CatmullRomCurve3(p.map(a=>V(...a)),closed);
      push(g,m,new T.TubeGeometry(path,p.length>20?p.length:Math.ceil(p.length*2.5),r,6,closed));
    }
    const loop=(n,f)=>Array.from({length:n},(_,i)=>f(i*tau/n));
    const walk=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
    // Profile row = height, lateral radius, depth radius, forward offset, lateral offset.
    function sweep(g,m,rows,shape=null,n=36,rx=2,ry=1){
      grid(g,m,n,rows.length-1,(u,v,j)=>{
        const a=tau*u,[y,x,z=x,zc=0,xc=0]=rows[j];
        const p=[xc+sin(a)*x,y,zc+cos(a)*z];
        return shape?shape(p,a,v,j):p;
      },true,rx,ry);
    }
    function ring(g,m,y,x,z,h,zc=0,shape=null,n=32){
      const e=Math.min(h*.23,2.6);
      sweep(g,m,[[y-h/2,x-3,z-3,zc],[y-h/2+e,x,z,zc],[y+h/2-e,x,z,zc],[y+h/2,x-3,z-3,zc]],shape,n);
    }
    function taper(g,m,p,x,y,z,sign=1){
      // Raised pointed petal. The central fold breaks up highlights.
      grid(g,m,6,8,(u,v)=>{
        const w=(u*2-1)*sin(pi*v)**.82;
        return p(x+w*z+v*sign*y[1],y[0]+v*y[2],1.8+sin(pi*v)*(1-abs(2*u-1))*6);
      });
    }
    const torso=c.segs.torso;
    // The breastplate and ornaments share the same convex profile.
    const chest=[[143,155,114,4],[148,161,123,6],[198,168,138,8],[238,175,146,9],
      [295,189,151,10],[362,197,148,8],[410,196,142,5],[452,187,131,1],
      [488,170,122,-1],[516,146,114,-2],[532,119,100,-3]];
    const keel=(a,v)=>(3.8*Math.pow(abs(cos(a)),24)+3.8*Math.pow(.5+.5*cos(a*14),3))*(.35+.65*sin(v*pi));
    sweep(torso,steel,chest,([x,y,z],a,v)=>[x,y,z+cos(a)*keel(a,v)],84);
    function front(x,y,d=0){
      let i=0;while(i<chest.length-2&&chest[i+1][0]<y)i++;
      const row=chest[i],next=chest[i+1],t=(y-row[0])/(next[0]-row[0]);
      const at=k=>row[k]*(1-t)+next[k]*t,a=Math.asin(Math.max(-1,Math.min(1,x/at(1))));
      return [x,y,at(3)+(at(2)+keel(a,(i+t)/(chest.length-1)))*cos(a)+d];
    }
    // Gorget wraps behind the jaw. Scarf makes a small turquoise collar in the gaps.
    sweep(torso,cloth,[[471,168,126,0],[506,158,129,0],[530,151,122,0],[562,124,110,-4],[565,82,77,-4]],
      ([x,y,z],a,v)=>[x,y+6*sin(4*a+v*3)-11*cos(a),z],48);
    const collar=([x,y,z],a)=>[x,y-(cos(a)>0?36*cos(a)**4:0),z];
    sweep(torso,dark,[[474,185,147],[484,181,146],[509,167,142],[527,157,134],[529,152,131]],collar);
    ring(torso,gold,477,186,148,9,0,collar,48);
    ring(torso,bright,521,163,139,10,0,collar,48);
    // Water lily: inset enamel, three folded petals and a chalice.
    function badge(x,y,d){return front(x,y,d+6);}
    for(const side of [-1,1]){
      const curve=walk(17,t=>front(side*(7+149*t),258+166*t*t+24*t,5));
      line(torso,gold,curve,3.8);
      line(torso,bronze,walk(17,t=>front(side*(7+150*t),244+171*t*t+22*t,4)),2.4);
      for(const t of [.36,.61,.81,.95])bead(torso,gold,...front(side*(7+149*t),257+166*t*t+24*t,7),4.7);
      line(torso,bright,walk(13,t=>front(side*(112+54*t),338+116*t,5)),3.8);
      taper(torso,gold,badge,5*side,[334,71,57],17,side);
      taper(torso,bronze,badge,7*side,[342,37,74],14,side);
      line(torso,gold,walk(14,t=>badge(side*(1+72*t),313+34*t*t,4)),4.8);
    }
    taper(torso,gold,badge,0,[331,0,108],18);
    bead(torso,bronze,...front(0,314,12),19,24,9,16);
    bead(torso,gold,...front(0,314,17),17,22,8,16);
    bead(torso,gem,...front(0,314,23),12,16,7,16);
    line(torso,gold,[[0,274],[10,253],[0,237],[-10,253]].map(([x,y])=>front(x,y,6)),3.4,true);
    bead(torso,gold,...front(0,253,8),4.7,8.2,4,12);
    // Backplate, three flexible overlapping abdominal lames and protective hip skirt.
    for(const s of [-1,1]){
      line(torso,bright,[[s*18,245,-133],[s*37,294,-146],[s*78,397,-136],[s*111,466,-111]],4);
      line(torso,bronze,[[s*18,245,-137],[s*37,294,-150],[s*78,397,-140],[s*111,466,-115]],2);
      for(const y of [292,344,396,441]){
        const x=(y-238)*.51;
        bead(torso,gold,x*s,y,-front(x,y,5)[2]+(y>380?10:18),5);
      }
    }
    const rear=(x,y,d=0)=>{
      const [bx,by,bz]=front(x,y,d);
      return [bx,by,-bz+Math.max(-1,12-(y-362)*.101)];
    };
    for(const s of [-1,1]){
      taper(torso,gold,rear,4*s,[327,52,46],11,s);
      line(torso,bronze,walk(9,t=>rear(s*(1+53*t),312+23*t*t,5)),3.2);
    }
    taper(torso,gold,rear,0,[325,0,81],15);
    bead(torso,gold,...rear(0,311,8),9,12,5,12);
    for(let i=0;i<3;i++){
      const y=135+i*35,r=166+i*5,z=130+i*10;
      const chevron=([x,y,z],a)=>[x,y-18*Math.max(0,cos(a))**5,z];
      sweep(torso,i===2?steel:dark,[[y,r+5,z+5,8],[y+16,r+4,z+6,8],[y+44,r+1,z+8,8]],chevron);
      ring(torso,i===2?gold:bright,y+3,r+8,z+9,8,8,chevron,44);
    }
    sweep(torso,mail,[[-55,190,141],[4,193,140],[58,184,134],[118,164,116]],null,44,10,1.8);
    // A duck-tail surcoat with a walking split. Individual panels can overlap the thigh plates.
    for(const side of [-1,1])for(const back of [false,true]){
      const sign=back?-1:1;
      const panel=(u,v,d=0)=>{
        const wave=5*sin(u*2*pi+.3+v*.7)+4*sin(u*4*pi-v);
        const x=side*(2+13*v+u*(101-29*v)+v*v*8);
        const y=94-v*((back?454:395)+(1-u)*38)+sin(u*5+side)*3*v;
        // Turn out over the mail skirt before falling back against the thighs.
        const fz=back?139+21*(1-Math.exp(-10*v))-20*v*v:163+46*v;
        const z=sign*(fz+wave*(v+.5)+d-u*u*(32-17*v));
        return [x,y,z];
      };
      grid(torso,cloth,14,9,(u,v)=>panel(u,v),false,1,3);
      for(const u of [.014,.964])line(torso,gold,walk(12,v=>panel(u,v,1.5)),2.6);
      line(torso,gold,walk(13,u=>panel(u,.984,1.5)),3.8);
      line(torso,bronze,walk(13,u=>panel(u,.944,1.5)),2.1);
      for(const q of [-1,1])line(torso,gold,[[.50,.65],[.5+q*.26,.80],[.5,.91]].map(a=>panel(...a,2)),2.5);
      line(torso,gold,[[.50,.74],[.50,.88]].map(a=>panel(...a,3.6)),3.5);
    }
    const belt=([x,y,z],a)=>[x,y+8*sin(a)-11*cos(a),z];
    ring(torso,leather,100,188,163,72,7,belt,48);
    for(const y of [69,131])ring(torso,bronze,y,190,164,6,7,belt,48);
    for(let j=0;j<22;j++){
      const a=j*tau/22;
      if(Math.min(a,tau-a)<.36)continue;
      bead(torso,gold,...belt([189*sin(a),100,7+164*cos(a)],a),4.5);
    }
    bead(torso,bronze,0,88,169,58,44,15,20);
    bead(torso,dark,0,88,176,48,36,13,20);
    line(torso,gold,loop(26,a=>[49*sin(a),88+36*cos(a),182]),4.8,true);
    const knot=[[0,113,192],[23,88,190],[0,63,192],[-23,88,190]];
    line(torso,gold,knot,4.5,true);
    bead(torso,gem,0,88,192,10,12,7,12);
    for(const side of ['L','R']){
      // When looking down the bone, local +X points toward the right arm.
      const dir=side==='L'?-1:1;
      const upper=c.segs['uArm'+side],fore=c.segs['fArm'+side];
      const thigh=c.segs['thigh'+side],shin=c.segs['shin'+side];
      const shell=(p,a,v,off,n=8,depth=6)=>{
        const f=depth*Math.pow(.5+.5*cos(a*n),2.4)*sin(pi*v);
        return [p[0]+dir*off+sin(a)*f,p[1],p[2]+cos(a)*f];
      };
      const pinRow=(g,y,x,z,off,count,size,angle=pi)=>{
        for(let i=0;i<=count;i++){
          const a=angle*(2*i/count-1);
          bead(g,gold,x*sin(a)+dir*off,y,z*cos(a),size);
        }
      };
      // A narrow arming sleeve is visible at the elbow between the bell and the cuff.
      sweep(upper,mail,[[4,61],[51,61],[144,58],[224,53],[280,51]],null,24,4,2.5);
      sweep(fore,mail,[[-8,50],[54,53],[170,45]],null,24,4,2);
      // Graduated lames tuck into one another under a dished and fluted pauldron.
      for(let i=0;i<3;i++){
        const y=177-i*44,r=79+i*12,z=74+i*11,off=12+i*4;
        const lip=([x,y,z],a)=>[x+dir*off,y+10*sin(a)*dir-6*cos(2*a),z];
        sweep(upper,i===1?steel:dark,[[y-71,r-15,z-12],[y-41,r-7,z-4],
          [y-9,r,z],[y,r+2,z+1],[y+4,r-7,z-7]],lip,36);
        ring(upper,i===2?gold:bright,y-3,r+3,z+3,13,0,lip,36);
        for(let j=-2;j<=2;j++){
          const a=dir*(pi/2+j*.72);
          bead(upper,gold,...lip([sin(a)*(r-1),y-22,cos(a)*(z-1)],a),4.5);
        }
      }
      const dome=([x,y,z],a,v)=>shell([x,y+v*(14*sin(a)*dir-9*cos(2*a)),z],a,v,18,10,7);
      sweep(upper,steel,[[-85,.1,.1],[-82,37,34],[-71,66,61],[-54,84,81],
        [-29,100,99],[1,109,106],[29,112,110],[51,111,111],[59,110,110],[65,104,105]],dome,60);
      const lip=([x,y,z],a)=>[x+dir*18,y+14*sin(a)*dir-9*cos(2*a),z];
      ring(upper,bronze,61,116,116,17,0,lip,48);
      ring(upper,gold,62,117,117,10,0,lip,48);
      ring(upper,bright,45,115,115,6,0,lip,48);
      for(let j=-2;j<=2;j++){
        const a=dir*(pi/2+j*pi/5),p=[[-82,20],[-65,74],[-27,105],[5,115],[36,116]].map(([y,r],k)=>
          [dir*18+r*sin(a),y+k*.21*(14*sin(a)*dir-9*cos(2*a)),r*cos(a)]);
        line(upper,bright,p,3);bead(upper,gold,...p[4],5.7);
      }
      // Flower brooch on the front slope, facing the viewer.
      bead(upper,bronze,dir*34,8,107,27,28,9,16);
      line(upper,gold,loop(18,a=>[dir*34+22*sin(a),8+22*cos(a),115-2*dir*sin(a)]),3.4,true);
      bead(upper,gem,dir*34,8,116,12,13,7,12);
      // Elbow cap and flared vambrace.
      bead(upper,dark,dir*12,266,-13,60,59,55,14);
      bead(upper,bright,dir*27,265,-28,50,48,46,14);
      bead(upper,gold,dir*72,265,-29,10,10,10,10);
      sweep(fore,steel,[[17,61,62],[29,65,67],[53,63,64],[112,55,54],[157,48,47],[189,45,43]],
        (p,a,v)=>shell(p,a,v,0,8,5),48);
      ring(fore,gold,25,69,70,12);
      ring(fore,bright,41,66,68,7);
      ring(fore,dark,176,51,50,33);
      ring(fore,gold,188,53,52,9);
      sweep(fore,dark,[[189,46,45],[194,45,45],[198,35,34],[198,21,21],[192,18,18]],null,24);
      pinRow(fore,162,49,49,0,7,4,pi*.85);
      line(fore,bright,[[0,40,69],[0,89,64],[0,155,50]],3.5);
      // Cuisses and fauld, short at the inside of the leg so they do not meet.
      sweep(thigh,mail,[[-13,83,86],[46,87,89],[129,86,85],[203,82,83],[301,73,74],[402,62,64]],null,32,5,3.8);
      sweep(thigh,steel,[[183,84,89],[217,83,86],[265,79,81],[302,75,76],[339,72,72]],
        (p,a,v)=>shell(p,a,v,0,8,5),40);
      for(let i=0;i<3;i++){
        const y=110+49*i, r=97-i*4;
        const arc=([x,y,z],a)=>[x+dir*12,y+15*dir*sin(a)+8*cos(a),z];
        sweep(thigh,i===1?steel:dark,[[y-75,r-9,r-8],[y-26,r,r+4],[y,r+2,r+6],[y+5,r-5,r]],arc,32);
        ring(thigh,i===2?gold:bright,y,r+4,r+9,10,0,arc);
        for(const j of [-1,0,1]){const a=dir*(pi/2+j*1.14);
          bead(thigh,gold,...arc([sin(a)*(r+2),y-18,cos(a)*(r+6)],a),5);}
      }
      ring(thigh,leather,313,79,82,33);
      ring(thigh,bronze,300,80,85,7);
      ring(thigh,bronze,326,78,83,7);
      // Knee cops and raised crest. The pointed lower rim shades the fluted shin guard.
      sweep(shin,dark,[[-58,64,65],[-22,71,71],[32,72,71],[75,68,69],[103,65,65]],null,28);
      const knee=([x,y,z],a,v)=>shell([x,y+v*(24*cos(a)**8),z],a,v,0,8,7);
      sweep(shin,bright,[[-72,49,49],[-59,68,66],[-31,78,77,6],[0,82,82,10],
        [30,79,80,9],[51,75,76,6],[65,72,71,1]],knee,48);
      ring(shin,bronze,-59,70,70,13,0,([x,y,z],a)=>[x,y+3*cos(a)**8,z]);
      ring(shin,gold,62,77,78,12,3,([x,y,z],a)=>[x,y+22*cos(a)**8,z]);
      bead(shin,dark,0,8,95,23,28,6,14);
      line(shin,gold,[[0,-34,91],[22,5,97],[0,53,91],[-22,5,97]],3.3,true);
      bead(shin,gold,0,6,101,7,9,5,10);
      for(const k of [-1,1])bead(shin,gold,k*82,0,10,8);
      sweep(shin,steel,[[67,64,65],[99,70,71],[146,68,67],[230,57,55],[298,49,49],[341,48,49]],
        (p,a,v)=>shell(p,a,v,0,8,6),48,2,2);
      ring(shin,dark,110,73,73,24);
      ring(shin,gold,112,74,74,7);
      for(const y of [142,274]){
        const r=y===142?75:58;
        ring(shin,leather,y,r+2,r+2,15,0,([x,y,z],a)=>[x,y+sin(a)*dir*8,z]);
        bead(shin,bronze,dir*r,y+7,0,6,14,16);
        bead(shin,gold,dir*(r+5),y+7,0,5);
      }
      const ridge=[[0,82,72],[0,137,77],[0,200,67],[0,267,58],[0,324,51]];
      line(shin,bright,ridge,5);
      ring(shin,dark,324,53,53,31);
      ring(shin,bright,313,55,55,7);
      ring(shin,gold,338,55,55,10);
      sweep(shin,dark,[[338,48],[345,46],[347,36],[342,26]],null,24);
    }
    for(const [seg,materials] of bins)for(const [m,a] of materials){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(a.v,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(a.u,2));
      geo.setIndex(a.i);
      const mesh=new T.Mesh(geo,m);
      mesh.name='Frogman | lily plate';mesh.castShadow=mesh.receiveShadow=true;
      mesh.userData.frogArmor=true;
      seg.add(mesh);
    }
  };
})();
