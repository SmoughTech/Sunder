/* Djinn | Radiant court regalia. Each piece follows a Sunder body segment.
   The drawing dimensions are in millimetres. Local coordinates are converted
   to metres once, when the static surfaces are combined by material. */
(()=>{
  'use strict';
  const T=THREE, {sin,cos,abs,PI,pow,asin}=Math, tau=2*PI;
  const range=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
  const mix=(a,b,t)=>a+(b-a)*t;
  let palette;
  function materials(){
    let seed=387;
    const r=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    function texture(weave){
      const size=128, data=new Uint8Array(size*size*4);
      for(let y=0;y<size;y++){
        let g=175+r()*46;
        for(let x=0;x<size;x++){
          const k=(y*size+x)*4;
          const n=weave?(222-32*cos((y+x)*PI/2)-24*cos(x*PI/2)+r()*14-7):g+42*r()-18;
          data[k]=data[k+1]=data[k+2]=Math.min(255,n);data[k+3]=255;
        }
      }
      const tex=new T.DataTexture(data,size,size);tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
      tex.generateMipmaps=true;tex.needsUpdate=true;
      return tex;
    }
    const brushed=texture(false),silk=texture(true);
    const metal=(color,metalness=.68,roughness=.46,bumpScale=.00023)=>new T.MeshStandardMaterial({
      color,metalness,roughness,bumpMap:brushed,bumpScale,roughnessMap:brushed,side:T.DoubleSide
    });
    const velvet=(color)=>new T.MeshStandardMaterial({color,map:silk,bumpMap:silk,bumpScale:.00052,metalness:.13,roughness:.71,side:T.DoubleSide});
    return {
      night:metal(0x171636,.49,.52), ink:metal(0x353165,.55,.47),
      plum:metal(0x682254,.47,.43),gold:metal(0xd8a04b,.69,.48),
      shine:metal(0xffde8c,.68,.40),copper:metal(0x92502a,.62,.62),
      wine:velvet(0x84234f),deep:velvet(0x541d46),
      sun:new T.MeshStandardMaterial({color:0xffc350,emissive:0xff6009,emissiveIntensity:1.23,roughness:.19,metalness:.23,side:T.DoubleSide}),
      gleam:new T.MeshBasicMaterial({color:0xfff4ba,side:T.DoubleSide,toneMapped:false})
    };
  }
  window.djinnArmor=function(c,k){
    const {night,ink,plum,gold,shine,copper,wine,deep,sun,gleam}=palette||(palette=materials());
    const bins=new Map();
    let part=c.segs.torso;
    function stash(m,g){
      if(!part) return;
      if(!bins.has(part))bins.set(part,new Map());
      const slots=bins.get(part);
      if(!slots.has(m))slots.set(m,{p:[],n:[],uv:[],i:[]});
      const b=slots.get(m),o=b.p.length/3;
      for(const x of g.attributes.position.array)b.p.push(x*.001);
      for(const x of g.attributes.normal.array)b.n.push(x);
      for(const x of g.attributes.uv.array)b.uv.push(x);
      if(g.index)for(const x of g.index.array)b.i.push(o+x);
      else for(let j=0;j<g.attributes.position.count;j++)b.i.push(o+j);
      g.dispose();
    }
    function patch(m,U,V,fn,closed=false,us=1,vs=1){
      const p=[],uv=[],i=[],w=U+1;
      for(let v=0;v<=V;v++)for(let u=0;u<=U;u++){
        const a=u+v*w;
        p.push(...fn(u/U,v/V,u,v));uv.push(us*u/U,vs*v/V);
        if(u<U&&v<V)i.push(a,a+1,a+w,a+w,a+1,a+w+1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(i);g.computeVertexNormals();
      if(closed){
        const a=g.attributes.normal.array;
        for(let v=0;v<=V;v++)for(let j=0;j<3;j++){
          const k=3*v*w+j,b=k+3*U;
          a[k]=a[b]=(a[k]+a[b])/2;
        }
      }
      stash(m,g);
    }
    function thread(m,pts,radius=2,closed=false){
      const p=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),closed);
      stash(m,new T.TubeGeometry(p,Math.max(6,pts.length+1),radius,5,closed));
    }
    function pin(m,p,x=4,y=x,z=x,n=7){
      const g=new T.SphereGeometry(1,n,n<10?4:8);g.scale(x,y,z);g.translate(...p);stash(m,g);
    }
    function shell(m,rows,bend,n=36,rx=3,ry=1){
      patch(m,n,rows.length-1,(u,v,i,j)=>{
        const a=tau*u,[y,x,z=x,dz=0]=rows[j];
        return bend?bend(a,x,y,z,dz,v):[sin(a)*x,y,cos(a)*z+dz];
      },true,rx,ry);
    }
    const band=(m,y,x,z,h,bend,n=36)=>{
      const b=Math.min(2,h*.28);
      shell(m,[[y-h/2,x-3,z-3],[y-h/2+b,x,z],[y+h/2-b,x,z],[y+h/2,x-3,z-3]],bend,n);
    };
    // Faceted kite on a local surface. Decorations share the plate's curvature.
    function kite(m,f,x,y,w,h,angle=0,d=0,relief=5){
      const vertex=(a,b,c)=>f(x+a*cos(angle)+b*sin(angle),y+b*cos(angle)-a*sin(angle),d+c);
      for(const s of [-1,1])patch(m,1,2,(u,v)=>vertex(s*u*w*(1-abs(2*v-1)),h*(2*v-1),relief*(1-u)*(1-abs(2*v-1))));
    }
    function emblem(f,x,y,r){
      // Eight rays separated by dark channels, surrounding a raised amber cabochon.
      const point=(a,rad,offset)=>f(x+sin(a)*rad*r,y+cos(a)*rad*r,offset*r);
      patch(night,44,2,(u,v)=>point(tau*u,.64*v,.025),true);
      for(const [rr,z,col,t] of [[.615,.05,gold,.039],[.486,.05,copper,.022],[.282,.126,shine,.037]]){
        thread(col,range(31,u=>point(u*31/32*tau,rr,z)),r*t,true);
      }
      for(let j=0;j<8;j++){
        const a=j*PI/4,l=j%2?.782:1;
        for(const s of [-1,1])patch(s===-1?shine:gold,1,2,(u,v)=>{
          if(v===.5)return point(a+u*s*.309,.40,.075+.119*(1-u));
          return v===0?point(a,.176,.10):point(a,l,.074);
        });
      }
      pin(sun,f(x,y,r*.138),r*.245,r*.245,r*.166,16);
      pin(gleam,f(x-r*.03,y+r*.036,r*.295),r*.092,r*.092,r*.038,9);
      for(let j=0;j<8;j++)pin(shine,point((j+.5)*PI/4,.727,.044),r*.039);
    }
    // The breastplate is fluted towards the middle, with a narrow gold keel.
    const cuirass=[[55,157,118],[112,154,118],[182,160,123],[216,169,133],[258,177,140],[302,199,149],
      [346,216,161],[381,222,164],[415,223,160],[451,214,149],[477,204,136],[498,185,121],[519,143,103],[536,105,88]];
    const ridge=(a,y)=>5*pow(abs(cos(a)),22)+3*pow(.5+.5*cos(14*a),3)+2*sin(y/90);
    function plate(a,rx,y,rz,b=0){
      const f=ridge(a,y);
      return [sin(a)*(rx+.6*f),y,cos(a)*(rz+f+b)];
    }
    shell(night,cuirass,(a,x,y,z)=>plate(a,x,y,z),72,5,2);
    function face(x,y,d=0,back=1){
      let j=0;
      while(j<cuirass.length-2&&cuirass[j+1][0]<y)j++;
      const [y0,w0,r0]=cuirass[j],[y1,w1,r1]=cuirass[j+1],t=(y-y0)/(y1-y0);
      const a=asin(Math.min(.999,Math.max(-.999,x/mix(w0,w1,t))));
      return [x,y,back*(cos(a)*(mix(r0,r1,t)+ridge(a,y))+d)];
    }
    const chest=(x,y,d)=>face(x,y,d+7,1),spine=(x,y,d)=>face(x,y,d+7,-1);
    for(const f of [chest,spine]){
      for(const s of [-1,1]){
        // Overlapping curved chevrons step down from the shoulders towards the central star.
        for(let i=0;i<3;i++){
          const layer=(u,v,d=0)=>{
            const x=s*(8+u*(168-i*5));
            const y=193+45*i+28*v+92*u+67*u*u+10*sin(u*PI);
            return f(x,y,d+v*1.4+(1-u)*2);
          };
          patch(i===1?plum:ink,16,4,(u,v)=>layer(u,v));
          thread(i===1?copper:gold,range(14,u=>layer(u,.05,1)),i===1?2:3.2);
          if(i===1)for(let j=2;j<=7;j++)pin(gold,layer(j/8,.55,4),3.4);
        }
        for(let i=0;i<2;i++){
          const p=t=>f(s*(20+t*136),449-25*i+44*t+7*t*t,8);
          thread(i?copper:gold,range(13,p),i?2.5:5);
        }
        thread(gold,range(16,u=>f(s*(73+75*u),339+125*u-37*sin(u*PI),7)),4);
        for(let j=0;j<4;j++)kite(shine,f,s*(116+11*j),414+j*13,3.7,5.4,s*.65,8,2);
      }
      emblem(f,0,356,f===chest?108:89);
      kite(gold,f,0,229,13,26,0,10,6);
      kite(sun,f,0,229,6,16,0,17,1);
    }
    // Collar arches up from the central jewel to meet the back of the neck.
    const collar=(a,x,y,z)=>[x*sin(a),y-(41-.45*(y-487))*pow(Math.max(0,cos(a)),4),z*cos(a)];
    shell(plum,[[487,196,175],[498,180,167],[514,164,148],[532,135,126],[548,103,104],[549,85,82]],collar,48);
    band(shine,490,198,176,8,collar,52);
    band(gold,505,177,163,7,collar,48);
    band(gold,546,110,109,12,collar,48);
    for(let i=0;i<20;i++){
      const a=tau*i/20;pin(shine,collar(a,149,524,137),4.6);
    }
    // Flexible abdominal scales.
    for(let j=0;j<3;j++){
      const h=99+39*j,w=167+5*j,z=134+6*j;
      const flute=(a,x,y,r)=>[sin(a)*x,y-21*pow(abs(cos(a)),8)+4*sin(8*a),cos(a)*r];
      shell(j===1?night:ink,[[h-3,w-8,z-8],[h+3,w+2,z+2],[h+15,w,z],[h+51,w-6,z-5]],flute,48);
      band(gold,h+3,w+5,z+5,8,flute,48);
    }
    // Layered silk waist, brass plaques, sun buckle and falling pennants.
    const waist=(a,x,y,z)=>[sin(a)*x,y-13*cos(2*a)+4*sin(3*a),cos(a)*z];
    shell(deep,[[-67,169,144],[-55,182,149],[-10,195,154],[38,183,147],[87,169,135]],waist,46,4,2);
    for(let i=0;i<4;i++){
      const y=-56+i*28,w=[186,196,192,181][i],z=[154,163,161,151][i];
      const curve=(a,x,y,z)=>[x*sin(a),y-12*cos(2*a)+14*sin(a+.4*i)+4*sin(a*3),z*cos(a)];
      shell(i%2?wine:deep,[[y-1,w-8,z-8],[y+1,w,z],[y+18,w,z],[y+35,w-10,z-9]],curve,52);
      thread(i%2?gold:copper,range(47,t=>curve(t*tau*47/48,w+2,y+6,z+2)),2,true);
    }
    band(gold,74,181,151,18,waist,54);
    for(const direction of [1,-1]){
      for(const side of [-1,1]){
        const panel=(u,v,d=0)=>{
          const swing=32*v*v,fold=sin(u*2*PI+side*v*1.6)*9+sin(u*4*PI+v)*3;
          const x=side*(5+91*u+21*v)+swing;
          const y=-19-v*(234+74*(1-abs(2*u-1)))+u*v*45;
          const z=direction*(166+15*v+fold-21*u*u+d)-(direction>0?0:32*v);
          return [x,y,z];
        };
        patch(wine,18,11,(u,v)=>panel(u,v),false,2,4);
        for(const u of [.018,.955])thread(gold,range(10,v=>panel(u,v,2)),2.6);
        for(const v of [.905,.976])for(const s of [-1,1])thread(v>.93?shine:gold,range(9,u=>panel(.5+s*.5*u,v,2)),v>.93?3:2.2);
        for(const u of [.25,.75])thread(gold,[[.5,.28],[u,.54],[.5,.74]].map(a=>panel(...a,3)),2.4);
        thread(shine,[panel(.5,.39,4),panel(.5,.61,4)],2.6);
      }
      const buckle=(x,y,d)=>[x,y,direction*(166+d-.0011*x*x)];
      emblem(buckle,0,-8,65);
    }
    // Shoulder crowns: a gilded mantle curls up into three tongues of flame.
    // The main shell is a loft through ellipses normal to the shoulder span.
    for(const side of ['L','R']){
      const s=side==='L'?1:-1;
      const profile=[[113,485,85,19],[169,493,131,63],[208,490,137,86],[252,489,144,88],[292,492,137,74],[326,502,120,62],[352,519,99,53],[368,548,74,44],[381,578,54,35],[393,607,34,22],[405,630,19,12],[424,655,1,1]];
      const cap=(a,t,d=0)=>{
        const p=Math.min(profile.length-1,t*(profile.length-1)),i=Math.min(profile.length-2,Math.floor(p));
        const [x,y,rz,ry]=profile[i].map((v,j)=>mix(v,profile[i+1][j],p-i));
        const f=sin(t*PI)*4.3*pow(.5+.5*cos(a*8),2);
        return [s*(x-15*t*t*(1-t**6)*sin(a)),y+sin(a)*(ry+f+d),cos(a)*(rz+f+d)];
      };
      patch(ink,40,22,(u,v)=>cap(u*tau,v),true);
      for(const sideAngle of [0,PI]){
        const b=sideAngle===0?1:-1;
        for(let j=0;j<3;j++){
          const offset=t=>-.77+j*.59+.32*t+.10*sin(1.82*PI*t);
          const edge=(u,v,d=0)=>
            cap(sideAngle+b*(offset(u)+v*(.5+.12*sin(PI*u))),.06+.927*u,d);
          patch([night,plum,ink][j],26,5,(u,v)=>edge(u,v,2.8));
          thread(gold,range(28,t=>edge(t,.02,4)),j===1?4.6:3.7);
          if(j===1)thread(shine,range(21,t=>edge(t,.23,4)),1.9);
          if(j===0)for(let f=3;f<11;f++)pin(shine,edge(.065*f,.50,4),3.8);
        }
        thread(shine,range(21,t=>cap(sideAngle+b*(1.25+.2*t),.05+t*.94,3)),4.8);
        const jewel=(x,y,d)=>[s*(252+x),493+y,b*(152+d-.005*x*x-.008*y*y)];
        emblem(jewel,0,0,49);
      }
      // Sweep high at the back and glint at the front edges when viewed from above.
      for(const fluke of [0,1]){
        const shape=(u,v,depth=0)=>{
          const f=fluke===1;
          const x=202+157*u-39*u*u+(f?84:0)+24*v*sin(PI*u);
          const y=(f?456:532-60*pow(1-u,6))+(f?74:120)*u+(f?65:48)*u*u+v*(f?63:68)*pow(1-u,.68)+8*cos(u*PI*2);
          const z=(f?85:-64)+(f?-44:-64)*u+depth-16*sin(PI*v)*sin(PI*u);
          return [s*x,y,z];
        };
        patch(fluke?night:plum,14,5,(u,v)=>shape(u,v));
        for(const v of [0,.88,1])thread(v===.88?shine:gold,range(14,u=>shape(u,v)),v===.88?2:4);
        thread(copper,range(10,u=>shape(u,.38+.18*sin(2*PI*u))),3);
      }
      part=c.segs['uArm'+side];
      // Articulated scalloped lames above a bare stretch of skin.
      for(let j=0;j<2;j++){
        const y=100+j*42,r=107-j*14;
        const shape=(a,x,y,z)=>[x*sin(a)-s*13,y-11*sin(a)*s+5*cos(8*a),cos(a)*z];
        shell(j===1?ink:night,[[y-78,r-4],[y-57,r+3],[y-21,r+2],[y,r+3],[y+4,r-8]],shape,48);
        band(gold,y-1,r+5,r+5,9,shape,48);
        if(j===1)band(copper,y-17,r+5,r+5,5,shape,48);
      }
      part=c.segs['fArm'+side];
      const brace=(a,x,y,z,dz,v)=>{
        const f=pow(.5+.5*cos(10*a),2)*sin(v*PI)*6;
        return [sin(a)*(x+f),y,cos(a)*(z+f)];
      };
      shell(night,[[15,49],[22,70],[55,75],[75,72],[142,59],[202,46],[239,47],[243,37]],brace,50);
      for(let j=0;j<3;j++){
        const y=52+j*51,r=82-j*10;
        const fillet=(a,x,y,z)=>[sin(a)*x,y+19*pow(.5+.5*cos(a*4),2),cos(a)*z];
        shell(j===0?plum:ink,[[y-30,r-4],[y-24,r+2],[y+4,r],[y+22,r-1],[y+28,r-7]],fillet,44);
        band(gold,y+26,r+2,r+2,8,fillet,40);
        band(copper,y+14,r+2,r+2,4,fillet,40);
      }
      band(gold,46,86,86,24);
      band(shine,35,88,88,5);
      band(gold,211,55,55,38);
      band(plum,211,57,57,19);
      band(shine,228,57,57,6);
      for(let j=0;j<10;j++){
        const a=tau*j/10;
        pin(shine,[sin(a)*57,211,cos(a)*57],4);
      }
      for(const a of [0,PI/2,PI,-PI/2]){
        const side=(x,y,d)=>{
          const z=97-.181*y-.006*x*x+d;
          return [x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)];
        };
        kite(gold,side,0,115,23,59,0,3,6);
        kite(night,side,0,115,16,44,0,9,5);
        kite(sun,side,0,115,8,25,0,15,3);
      }
      part=c.segs.torso;
    }
    for(const [seg,slots] of bins)for(const [mat,b] of slots){
      const g=new T.BufferGeometry();
      for(const [name,a,d] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(a,d));
      g.setIndex(b.i);
      const mesh=new T.Mesh(g,mat);
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.name='Djinn | Radiant court armor';
      seg.add(mesh);
    }
  };
})();
