// Player construction. A wall and its moving leaf share a single surface
// atlas. Geometry is shared across matching build stages, opacity is local.
const KeepJoinery=(()=>{
  const T=THREE,V=T.Vector3,{abs,min,max,sin,cos,PI,ceil,round}=Math;
  const oak=0x925e37,ash=0xbb8151,bark=0x754932,pitch=0x42291f,beam=0x5b3826,
    iron=0x403c3b,stud=0xbf9150,blue=0x336267,lime=0xc2a27b,earth=0x615049;
  const stone=[0x958574,0xa59881,0x827769,0x716960,0x887a6c],brick=[0xb66649,0xa45637,0x944734,0xab5c3f,0x874532,0xb26a4c],
    tile=[0xba592f,0xb04c35,0x9e4129,0xa9472f,0xb3543a],straw=[0xb88745,0xc49550,0xb48a4c,0xd3a55d];
  let atlas;
  function grain(){
    const rnd=GX.rng(32167),canvas=GX.cvs(512),g=canvas.getContext('2d');
    g.fillStyle='#e6e0d8';g.fillRect(0,0,512,512);
    // Split oak, porous fired clay, tied thatch, exposed end grain.
    for(let i=0;i<4;i++){
      g.save();g.translate(0,128*i);g.beginPath();g.rect(0,0,512,128);g.clip();
      for(let j=0;j<1800;j++){
        g.globalAlpha=.025+rnd()*.092;g.fillStyle=j%3?'#625044':'#fff';
        g.beginPath();g.ellipse(rnd()*512,rnd()*128,1+rnd()*(i===0?48:11),.44+rnd()*(i===1?7:2),0,0,2*PI);g.fill()
      }
      if(i===0||i===2)for(let j=0;j<(i?1400:470);j++){
        const x=rnd()*670-200,y=rnd()*174-23,r=rnd()*300,s=rnd()*(i?16:6);
        g.globalAlpha=.07+rnd()*.34;g.strokeStyle=j%2?'#fff':'#382318';g.lineWidth=.24+rnd()*(i?2.8:1.85);
        g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+r*.4,y+s,x+r*.63,y-.3*s,x+r,y+(rnd()-.5)*s);g.stroke()
      }
      if(!i)for(let j=0;j<4;j++){
        const x=rnd()*512,y=rnd()*128;
        for(let r=1;r<=7;r+=1.6){g.globalAlpha=.55-r*.04;g.beginPath();g.ellipse(x,y,4*r,r,0,0,PI*2);g.stroke()}
      }
      if(i===3)for(let r=2;r<87;r+=2+rnd()*4){
        g.globalAlpha=.4;g.lineWidth=.6+rnd()*2;g.strokeStyle='#75452d';
        g.beginPath();g.ellipse(245,61,4*r,r*(1+rnd()*.08),0,0,2*PI);g.stroke()
      }
      g.restore()
    }
    const m=new T.CanvasTexture(canvas);m.anisotropy=4;return m
  }
  function batch(seed){
    const p=[],rgb=[],uv=[],idx=[],col=new T.Color(),rng=GX.rng(seed);
    const pick=a=>a[Math.floor(rng()*a.length)];
    function quad(a,b,c,d,paint,k=1,id=0,bottom=1){
      const i=p.length/3;
      col.setHex(paint).multiplyScalar(k);
      const U=id===3?0:rng()*.42,W=id===3?1:.98-U;
      const v=1-(id+.944)*.25,t=v+.22;
      uv.push(U,v,U+W,v,U+W,t,U,t);
      let n=0;for(const q of [a,b,c,d]){
        const f=n++<2?bottom:1;
        p.push(...q);rgb.push(f*col.r,f*col.g,f*col.b)
      }
      idx.push(i,i+1,i+2,i+2,i+3,i)
    }
    // Long axis always follows the grain. Shape cross sections may be
    // squared, clipped at the arris or turned on a lathe.
    function spar(A,B,w,h,c,n=4,k=1,id=0){
      const a=new V(...A),b=new V(...B),L=b.clone().sub(a).normalize();
      const u=(abs(L.y)<.96?new V(0,1,0):new V(0,0,1));u.addScaledVector(L,-u.dot(L)).normalize();
      const v=L.clone().cross(u);
      const row=o=>Array.from({length:n},(_,j)=>{
        const r=(2*j+1)*PI/n,d=n===4?Math.SQRT1_2:.5;
        return o.clone().addScaledVector(u,d*cos(r)*h).addScaledVector(v,d*sin(r)*w).toArray()
      });
      const l=row(a),r=row(b);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        quad(l[j],r[j],r[i],l[i],c,k,id,n>4?.88:1)
      }
      if(n===4){
        quad(l[3],l[2],l[1],l[0],c,k*.89,id);quad(...r,c,k,id)
      }else for(let i=1;i<n-1;i+=2){
        quad(l[0],l[min(n-1,i+2)],l[i+1],l[i],ash,k,3);quad(r[0],r[i],r[i+1],r[min(i+2,n-1)],ash,k,3)
      }
    }
    function box(x,y,z,w,h,d,c,k=1,id=0){
      if(h>w&&h>d)spar([x,y-h/2,z],[x,y+h/2,z],w,d,c,4,k,id);
      else if(d>w)spar([x,y,z-d/2],[x,y,z+d/2],w,h,c,4,k,id);
      else spar([x-w/2,y,z],[x+w/2,y,z],d,h,c,4,k,id)
    }
    // Each exposed stone face is inset from the mortar bed and has a
    // highlighted upper lip and a shaded drip edge. No coplanar decals.
    function block(x,y,z,w,h,c,side,k=1){
      const corners=(e,q)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
        side?[x+(w/2-e)*i,y+(h/2-e)*j,z+side*q]:[x+(w/2-e)*i,y+q,z-(h/2-e)*j]);
      const a=corners(.004,0),b=corners(.011+rng()*.005,.014+.007*rng());
      quad(...b,c,k,1,.82);
      for(let i=0;i<4;i++)quad(a[i],a[(i+1)%4],b[(i+1)%4],b[i],c,k*[.53,.94,1.19,.84][i],1)
    }
    function geo(){
      const g=new T.BufferGeometry();
      for(const [name,array,size] of [['position',p,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(name,new T.Float32BufferAttribute(array,size));
      g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g
    }
    return {quad,spar,box,block,geo,pick,rng}
  }
  function foundation(m,depth,w){
    if(!depth)return;
    const rows=ceil(depth/.24),h=depth/rows;
    m.box(0,-depth/2,0,2.39,depth,w-.015,earth,1,1);
    for(let i=0;i<rows;i++)for(const s of [-1,1]){
      const n=i%2?5:6;
      for(let j=0;j<n;j++)m.block((j+.5)*2.4/n-1.2,-depth+(i+.5)*h,s*(w-.015)/2,2.4/n,h,m.pick(stone),s,.64+.39*(i+1)/rows);
      if(w>1)for(let j=0;j<n;j++)m.box(s*1.201,-depth+(i+.5)*h,(j+.5)*w/n-w/2,.024,h-.013,w/n-.01,m.pick(stone),.87,1)
    }
  }
  function floor(m,isBrick,f){
    const {box,block,pick,rng}=m;
    if(isBrick){
      const rows=round(f*12);
      if(rows)box(0,.098,-1.2+.1*rows,2.397,.196,.2*rows,earth,.96,1);
      for(let j=0;j<rows;j++)for(let i=0;i<6;i++){
        const x=-1+i*.4,z=-1.1+j*.2;
        if(((j>>1)+i)%2)block(x,.196,z,.4,.2,pick(brick),0,1.16);
        else if(j%2||j===rows-1)for(const s of [-1,1])block(x+.1*s,.196,z-(j%2?.1:0),.2,j%2?.4:.2,pick(brick),0,1.1)
      }
    }else{
      for(const x of [-1.085,0,1.085])box(x,.071,0,.133,.142,2.397,beam);
      for(const z of [-1.14,1.14])box(0,.072,z,2.393,.141,.11,bark);
      for(let i=0;i<round(f*10);i++){
        const z=-1.08+i*.24;
        box(0,.181,z,2.396,.078,.231,ash,.84+rng()*.24);
        for(const x of [-1.09,1.09])box(x,.22,z,.024,.005,.024,iron)
      }
    }
  }
  function steps(m,st,f){
    const R=SH.STEP,w=R.w,n=st.n,run=st.run,done=round(f*n);
    for(let i=n-done;i<n;i++){
      // Grounding uses the centre height of each run in SH.pieceBoxes.
      const y=-(i+.5)*R.rise,z=-run*.5+(i+.5)*R.run;
      m.box(0,y-.131,z-R.run*.36,w-.095,.153,.052,bark);
      for(const s of [-1,1])m.box(0,y-.029,z+s*.083,w,.058,.16,ash,.98+s*.068);
      m.box(0,y-.022,z+.159,w,.044,.026,oak);
      for(const s of [-1,1])m.box(s*(w/2-.124),y,z+.081,.023,.006,.023,iron)
    }
    for(const s of [-1,1]){
      const x=s*(w/2-.108);
      m.spar([x,-.183,-run/2],[x,-.183-R.rise*n,run/2],.138,.167,beam);
      for(let j=0;j<n;j+=3)m.box(x,-R.rise*(j+n)*.5-.23,-run/2+(j+.5)*R.run,.134,R.rise*(n-j)+.22,.144,bark)
    }
  }
  function wall(m,shape,isBrick,done,shut,f){
    const {box,spar,block,rng,pick}=m,door=shape==='doorway',win=shape==='window';
    const maxY=door?2.1:1.7,gap=door?.55:.45;
    const parts=y=>door&&y<2.1||win&&y>1.02&&y<1.7?[[-1.2,-gap],[gap,1.2]]:[[-1.2,1.2]];
    if(isBrick){
      const rows=round(f*15);
      for(let i=0;i<rows;i++){
        const y=i*.17+.085;
        for(const [l,r] of parts(y)){
          box((l+r)*.5,y,0,r-l,.17,.275,earth,1.4,1);
          const n=max(2,round((r-l)/.37)),w=(r-l)/n;
          for(let j=0;j<n+(i%2);j++){
            const a=max(l,l+w*(j-(i%2)*.5)),b=min(r,l+w*(j+1-(i%2)*.5));
            const color=pick(brick);
            for(const s of [-1,1])block((a+b)*.5,y,s*.1375,b-a,.17,color,s,i<2?.81:1.03)
          }
        }
      }
    }else{
      const rows=round(f*7);
      for(let i=0;i<rows;i++){
        const y=.17+i*.34;
        for(const [l,r] of parts(y)){
          const top=i===6&&door;
          spar([l,y+(top?.035:0),0],[r,y+(top?.035:0),0],.332,top?.286:.36,i%3?oak:bark,10,.84+.2*rng());
          box((l+r)*.5,y+(top?.03:0),0,r-l,top?.28:.34,.196,beam)
        }
      }
      for(const s of [-1,1])if(rows){
        const h=rows*.34;
        box(s*1.138,h*.5,0,.12,h,.352,beam);
        for(const t of [-1,1])for(const y of [.17,h-.17])box(s*1.138,y,.177*t,.042,.042,.012,iron)
      }
    }
    if(!done)return;
    box(0,isBrick?2.56:2.49,0,2.396,isBrick?.08:.22,.363,beam);
    if(!win&&!door)return;
    for(const s of [-1,1]){
      const low=door?0:1.02;
      box(s*(gap+.052),(low+maxY)*.5,0,.104,maxY-low,.368,beam);
      for(const t of [-1,1])box(s*(gap+.03),(low+maxY)*.5,.182*t,.029,maxY-low,.026,ash)
    }
    box(0,maxY+.082,0,2*gap+.366,.164,.392,isBrick?lime:beam,1,isBrick?1:0);
    for(const t of [-1,1])for(const s of [-1,1])box(s*(gap+.07),maxY+.082,t*.2,.042,.042,.013,iron);
    if(isBrick)box(0,maxY+.125,0,.204,.258,.406,lime,1.09,1);
    if(win){
      box(0,1.014,0,1.193,.088,.467,ash);
      for(const s of [-1,1]){
        const x=s*(shut?.225:.696),z=shut?.142:.209;
        for(const t of [-1,0,1])box(x+t*.146,1.365,z,.141,.636,.052,blue,1+t*.067);
        for(const y of [1.157,1.593]){
          box(x,y,z+.038,.435,.052,.024,iron);
          for(const t of [-1,1])box(x+.14*t,y,z+.054,.025,.024,.009,stud)
        }
        box(.481*s,1.34,.21,.056,.58,.067,beam);
        spar([x-s*.169,1.185,z+.035],[x+s*.169,1.567,z+.035],.027,.062,oak)
      }
    }
  }
  function leaf(m,gate){
    const {box,spar}=m,w=gate?1.4:1.1,h=gate?1.05:2.052;
    if(gate){
      for(const y of [.22,.56,.9])box(.7,y,0,1.367,.126,.076,ash);
      for(const x of [.085,1.315])box(x,.56,-.052,.108,.925,.055,bark);
    }else{
      for(let i=0;i<7;i++)box(.029+(i+.5)*.149,h/2+.016,0,.145,h,.081,i%3?ash:oak,.84+.22*m.rng());
      box(w*.5,h*.5+.016,0,1.05,h,.036,pitch)
    }
    for(const s of [-1,1]){
      const z=s*(gate?.082:.058);
      for(const y of [gate?.22:.34,gate?.9:1.76]){
        box(w/2,y,z,w-.073,.106,.04,bark);
        box(.286,y,z*1.38,.515,.056,.029,iron);
        box(.044,y,0,.052,.164,.209,iron);
        for(const x of [.12,.28,.48])box(x,y,z*1.6,.027,.027,.015,stud)
      }
      if(s<0||gate)spar([.116,gate?.27:.382,z],[w-.116,gate?.84:1.706,z],.038,.089,bark);
      const x=w-.166,y=gate?.9:1.03;
      box(x,y,z,.111,.191,.057,iron);box(x,y,z+s*.052,.064,.061,.079,stud);
      box(x,y-.029,z+s*.091,.041,.104,.029,stud)
    }
  }
  function fence(m,gate,f){
    const {box,spar}=m;
    for(const s of [-1,1]){
      const x=gate?.832:0;
      for(const p of [1.14,x]){
        if(!p&&s<0)continue;
        box(s*p,.503,0,.114,1.092,.141,bark);
        box(s*p,1.029,0,.13,.06,.152,ash);
        box(s*p,.964,0,.12,.047,.147,iron);
      }
      if(f>.34)spar([s*x,.383,.04],[s*1.2,.383,.04],.089,.088,oak,6);
      if(f>.65){
        spar([s*x,.84,.043],[s*1.2,.84,.043],.08,.091,ash,6);
        if(!gate)spar([s*x,.42,-.047],[s*1.134,.84,-.047],.061,.071,bark,6)
      }
    }
  }
  // Local x runs along the ridge. Sheet panels have the same flat walkable
  // top as the collision grid. Prefab widths and slopes follow houseRoof.
  // A roof laid square by square that has joined its neighbours into one pitched roof: shingles or tiles laid
  // course by course down whichever way the surface falls at each spot (the shape comes from RoofShape).
  function pitched(m,d,clay){
    const {quad,rng,pick}=m,F=RoofShape.field(d),n=8,paint=clay?tile:straw,id=clay?1:2,th=clay?.085:.16;
    const dx=(F.x1-F.x0)/n,dz=(F.z1-F.z0)/n;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=F.x0+i*dx,X=x+dx,z=F.z0+j*dz,Z=z+dz;
      const h00=F.hgt(x,z),h10=F.hgt(X,z),h11=F.hgt(X,Z),h01=F.hgt(x,Z);
      // a board under the covering, so no gap shows between courses
      quad([x,h00+.02,z],[X,h10+.02,z],[X,h11+.02,Z],[x,h01+.02,Z],beam,.87);
      const gx=(h10+h11-h00-h01)/2,gz=(h01+h11-h00-h10)/2,lip=th+(clay?.057:.085)+rng()*.021,c=pick(paint);
      // corners in order: uphill, downhill, downhill, uphill, always going the same way round
      const A=[x,h00,z],B=[X,h10,z],C=[X,h11,Z],D=[x,h01,Z];
      const P=abs(gx)>=abs(gz)?(gx>0?[B,A,D,C]:[D,C,B,A]):(gz>0?[C,B,A,D]:[A,D,C,B]);
      const up=(q,h)=>[q[0],q[1]+h,q[2]];
      quad(up(P[0],th),up(P[1],lip),up(P[2],lip),up(P[3],th),c,1,id,.81);
      quad(up(P[1],th*.4),up(P[2],th*.4),up(P[2],lip),up(P[1],lip),c,.61,id)
    }
    return 0
  }
  function roof(m,d,kit,clay,f){
    if(!kit&&f>=1&&typeof RoofShape!=='undefined'&&!SH.BUILDS[d.type]?.deck)return pitched(m,d,clay);
    const {spar,box,quad,rng,pick}=m;
    const shed=kit&&d.style==='shed',cross=kit&&!shed&&d.hd>d.hw;
    const a=kit?(cross?d.hd:d.hw)||2:1,b=kit?(cross?d.hw:d.hd)||2:1;
    const w=a*1.2+(kit?.25:.09),l=b*1.2+(kit?.25:.09),y=SH.WALL_H;
    const rise=kit?shed?1.1:clay?1.35:1.7:0,th=kit?(clay?.085:.16):.18;
    const start=kit&&!shed?0:-l,len=l-start;
    const height=z=>y+rise*(l-z)/len;
    const rows=round(len/(clay?.364:.427)),n=round(2*w/(clay?.287:.32));
    const paint=clay?tile:straw;
    for(const side of kit&&!shed?[-1,1]:[1]){
      const p=(x,z,h)=>[x,height(z)+h,side*z];
      for(let i=0;i<=a*2;i++){
        const x=(i/a-1)*(w-.102);
        spar(p(x,start,.055),p(x,l,.055),.132,.125,beam)
      }
      if(f>0){
        quad(p(-w,start,.082),p(w,start,.082),p(w,l,.082),p(-w,l,.082),beam,.87);
        for(const x of [-w+.045,w-.045])spar(p(x,start,th*.6),p(x,l,th*.6),.094,th,oak);
      }
      for(let j=rows-round(rows*f);j<rows;j++){
        const z=start+j*len/rows,end=z+len/rows;
        for(let i=0;i<n;i++){
          const x=-w+i*2*w/n,X=x+2*w/n,c=pick(paint);
          const lip=th+(clay?.057:.085)+rng()*.021;
          const zz=end+(kit?.029:0)+rng()*.012;
          const axis=(x1,x2,h1,h2)=>{
            quad(p(x1,z,h1),p(x1,zz,h2),p(x2,zz,h2),p(x2,z,h1),c,1,clay?1:2,.81);
            quad(p(x1,zz,th*.5),p(x2,zz,th*.5),p(x2,zz,h2),p(x1,zz,h2),c,.61,clay?1:2)
          };
          if(!clay)axis(x,X,th,lip);
          else{
            axis(x,X-.05,th,lip);
            for(const s of [-1,1])quad(p(X-.025+.025*s,z,th),p(X-.025+.025*s,zz,lip),p(X-.025,zz,lip+.037),p(X-.025,z,th+.037),c,1.07,1)
          }
        }
      }
      if(f>=1){
        spar(p(-w,l,th*.45),p(w,l,th*.45),.118,th+.082,beam);
        if(kit)for(const s of [-1,1]){
          const x=s*(w-.124);
          quad(p(x,start,.021),p(x,l,.021),[x,y-.01,l*side],[x,y-.01,start*side],oak,.84);
          spar([x,y,l*side],[x,y,start*side],.134,.17,beam);
          spar(p(x,start,.01),p(x,l,.01),.13,.16,beam);
          spar(p(x,start,.01),[x,y,start*side],.151,.148,beam);
          spar([x,y,start*side],p(x,start+len*.52,0),.104,.117,beam);
          spar(p(s*(w-.032),start,th+.056),p(s*(w-.032),l,th+.056),.109,.139,beam)
        }
      }
    }
    if(f>=1&&kit){
      if(shed)box(0,y+rise*.5,-l+.173,2*w-.173,rise,.127,bark);
      const parts=ceil(w*2/.51);
      for(let i=0;i<parts;i++){
        const x=-w+2*w*i/parts;
        spar([x,y+rise+th+.045,start],[x+2*w/parts,y+rise+th+.045,start],.263,.233,pick(paint),8,1,clay?1:2)
      }
    }
    return cross?-PI/2:0
  }
  const cache=new Map();
  function make(s,d,frac){
    const B=SH.BUILDS[s.type],shape=B?.shape;
    if(!['floor','doorway','window','wall','fence','gate','steps','roof','hroof'].includes(shape))return;
    const done=s.built,f=done?1:min(.994,max(0,frac||0)),kit=shape==='hroof',brick=B.mat==='brick';
    const st=d.steps||{n:2,run:.68},fd=d.fd>.04?d.fd+.06:0;
    const lay=shape==='roof'&&done&&!B.deck&&typeof RoofShape!=='undefined'?RoofShape.field(d).sig:'';
    const key=[s.type,done,f,d.shut||0,fd,st.n,st.run,d.hw,d.hd,d.style,d.rmat,lay].join('|');
    let rec=cache.get(key);
    if(!rec){
      const m=batch(2376+shape.charCodeAt(0)*23),gate=shape==='gate';
      let door=null,angle=0;
      if(!['roof','hroof','steps'].includes(shape))
        foundation(m,fd,shape==='floor'?2.4:gate||shape==='fence'?.16:.34);
      if(shape==='floor')floor(m,brick,f);
      else if(shape==='steps')steps(m,st,f);
      else if(shape==='roof'||kit)angle=roof(m,d,kit,kit?d.rmat==='tile':B.mat==='tile',f);
      else if(shape==='fence'||gate)fence(m,gate,f);
      else wall(m,shape,brick,done,d.shut,f);
      if(done&&(gate||shape==='doorway')){
        const b=batch(988);leaf(b,gate);door=b.geo()
      }
      const body=m.geo();
      if(!body.attributes.position.count){body.dispose();return}
      cache.set(key,rec={body,door,angle,n:0})
    }
    rec.n++;
    const root=new T.Group(),material=new T.MeshStandardMaterial({map:atlas??=grain(),roughness:.87,vertexColors:true,side:T.DoubleSide});
    root.name='Woodwright '+s.type;root.rotation.y=rec.angle;
    function append(g){
      const o=new T.Mesh(g,material);o.castShadow=o.receiveShadow=true;root.add(o);return o
    }
    // Slightly offset the overlapping eave lips on adjacent roof cells.
    // The slot indices are in the building's grid even after rotation.
    if(shape==='roof'){
      const cell=/r:(-?\d+):(-?\d+)$/.exec(s.slot||'');
      if(cell)root.position.y=.002*((Number(cell[1])&1)+2*(Number(cell[2])&1))
    }
    const tint=.984+.032*GX.rng((round(s.x*50)*7919+round(s.z*50)*4733)|0)();
    material.color.setScalar(tint);
    append(rec.body);
    const door=rec.door?append(rec.door):null;
    if(door)door.position.x=shape==='gate'?-.7:-.55;
    const source=s.obj.userData.mats?.[0];
    function update(){
      if(door)door.rotation.y=s.doorAng||0;
      if(source&&source.opacity!==material.opacity){
        material.opacity=source.opacity;material.transparent=source.transparent;material.depthWrite=source.depthWrite;
      }
    }
    update();
    return {root,update,keep:done?[]:s.obj.children.filter(o=>o.material===GHOST_MAT),
      dispose(){material.dispose();if(!--rec.n){rec.body.dispose();rec.door?.dispose();cache.delete(key)}}}
  }
  return {make}
})();
