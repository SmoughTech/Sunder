/* Shared scalar field for the excavation test. Positive is rock. The same
   half-metre lattice and ordered brush history are used on both sides. */
(function(root, build){
  'use strict';
  const api = build();
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DeepRock = api;
})(globalThis, function(){
  'use strict';
  const {abs,min,max,sqrt,floor,imul,sin} = Math;
  const SIZE=8, H=.5, N=16, S=N+2, V=N+1, NV=V*V*V, BASE=-23.5;
  const BAND=.625, ROUND=.12, PAD=BAND+ROUND;
  const mix=(a,b,u)=>a+(b-a)*u;
  function step(x){return x<=0?0:x>=1?1:x*x*(3-2*x)}
  function smin(a,b,k){const h=max(0,k-abs(a-b));return min(a,b)-h*h*(.25/k)}
  function smax(a,b,k){return -smin(-a,-b,k)}
  function hash(x,z,s){
    let v=imul(x,0x9e3779b1)^imul(z,0x85ebca6b)^s;
    v=imul(v^(v>>>16),0x7feb352d);
    v=imul(v^(v>>>15),0x846ca68b);
    return ((v^(v>>>16))>>>0)/4294967296;
  }
  function noise(x,z,s){
    const i=floor(x),j=floor(z),u=step(x-i),v=step(z-j);
    return mix(mix(hash(i,j,s),hash(i+1,j,s),u),mix(hash(i,j+1,s),hash(i+1,j+1,s),u),v);
  }
  function seedCode(seed){
    if(Number.isFinite(seed)) return seed|0;
    let n=2166136261;for(const c of String(seed))n=imul(n^c.charCodeAt(0),16777619);
    return n;
  }

  // Each cell has twelve directed edges between the eight binary xyz corners.
  // The crossing lists are reused for every active cell of every chunk.
  const edges=Array.from({length:256},(_,mask)=>{
    const out=[];
    for(let p=0;p<8;p++)for(let bit=1;bit<=4;bit*=2)
      if(!(bit&p)&&((mask>>p)^(mask>>(p+bit)))&1)out.push(p,p+bit);
    return out;
  });
  const offsets=[0,1,S,S+1,S*S,S*S+1,S*S+S,S*S+S+1];
  const rgb=new Float32Array(256);
  for(let i=0;i<256;i++){
    const t=i/255;
    rgb[i]=t<=.04045?t/12.92:((t+.055)/1.055)**2.4;
  }
  const pigments={
    grass:[0x515e37,0x899356],soil:[0x563d30,0xa5754a],
    stone:[0x4e515c,0x9a9487],iron:[0x552f23,0xd67e45],
    copper:[0x724432,0xf3a35e],crystal:[0x14636c,0x72eee0],
    bedrock:[0x343341,0x58515b]
  };
  function create(seed,workings=false){
    const key=seedCode(seed),rooms=[],passages=[];
    // Flat landing and a steep, broken face across the north end of the
    // meadow. The shoulder wraps the first chamber without making a skylight.
    function surface(x,z){
      if(workings)return 11;
      const ax=abs(x),front=step((ax-2)*.24);
      if(ax<=7.8&&z>=2&&z<=10)return 0;
      const rim=step((max(ax,abs(z+3))-26)/19);
      const wav=noise(x*.11+9,z*.11-3,key);
      const fine=noise(x*.32,z*.32,key+1);
      const upland=step(max((ax-4)*.15,(z-10)*.12,(-18-z)*.16))*
        step(max((ax-7.8)*.32,(2-z)*.28,(z-10)*.28));
      const prairie=upland*(.36+2*wav+.45*fine+1.4*noise(x*.045,z*.045,key+13));
      const peak=rim*(1.4+5.4*noise(x*.076,z*.076,key+8));
      const joints=noise(x*.61+.9,z*.46,key+82)-.5;
      const shelves=.74*sin(x*1.7+z*.58)+1.26*joints+.3*sin(3.4*x-z*2.3);
      const edge=(front*(wav-.5)*2.7+(.21+.79*step((ax-.5)*.44))*shelves)*step((2-z)*.48);
      const face=step((2-z+edge)*.25)*step((z+18+edge)*.24);
      const span=step((13.1+2.4*(wav-.5)-ax)/6.2);
      const top=6.16+1.28*(wav-.45)+.54*(fine-.5)+.21*sin(.54*x+.51*z)+.44*joints;
      return mix(prairie+peak,top,face*span);
    }

    // Nearby sweeps and edits are selected by small, fixed spatial bins. A
    // packed key covers thousands of metres on either side of the test area.
    function bin(x,y,z){return x+y*2048+z*4194304}
    const caveBins=new Map(),brushBins=new Map(),nodes=new Map();
    function node(p){
      let n=nodes.get(p);
      if(!n){n={x:p.x,y:p.y,z:p.z,arms:[]};nodes.set(p,n)}
      return n;
    }
    function register(table,q,x0,y0,z0,x1,y1,z1){
      for(let k=floor(z0/4);k<=floor(z1/4);k++)
        for(let j=floor(y0/4);j<=floor(y1/4);j++)
          for(let i=floor(x0/4);i<=floor(x1/4);i++){
            const k0=bin(i,j,k),list=table.get(k0);
            if(list)list.push(q);else table.set(k0,[q]);
          }
    }
    function room(x,y,z,rx,rz,h){
      const q={x,y,z,rx,rz,h};
      rooms.push(q);
      const field={...q,scale:min(rx,rz),isRoom:true,node:node(q)};
      register(caveBins,field,x-rx-3,y-2,z-rz-3,x+rx+3,y+h+4,z+rz+3);
      return q;
    }
    function link(a,b,r=1.72,h=2.8){
      if(a.y<b.y){const temp=a;a=b;b=temp}
      passages.push({a,b,r,h});
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
      const q={a,r,h,dx,dy,dz,inv:1/(dx*dx+dz*dz),isRoom:false,start:node(a),end:node(b)};
      const inv=sqrt(q.inv);
      q.start.arms.push({x:dx*inv,z:dz*inv,s:dy*inv});
      q.end.arms.push({x:-dx*inv,z:-dz*inv,s:-dy*inv});
      const pad=r+2;
      register(caveBins,q,min(a.x,b.x)-pad,min(a.y,b.y)-2,min(a.z,b.z)-pad,
        max(a.x,b.x)+pad,max(a.y,b.y)+h+2,max(a.z,b.z)+pad);
    }
    if(workings){
      // A mining level is solid rock. Every gallery is one the miners cut,
      // apart from one or two small sealed pockets far from the lift.
      const pick=n=>hash(n,53,key^0x51f3);
      const first=pick(1)*6.2831853,count=pick(2)<.5?1:2;
      for(let i=0;i<count;i++){
        const a=first+i*3.14159265*(.62+.76*pick(3)),far=17+6.5*pick(4+i);
        room(Math.cos(a)*far,0,Math.sin(a)*far,2.5+.8*pick(6+i),2.5+.8*pick(8+i),3+.6*pick(10+i));
      }
      // The shaft landing is free of geode dressing and never needs the sun.
      room(0,0,6,3.9,4,4.9);rooms.pop();
    }else{
      room(0,0,-7,4.5,4.5,4.35);
      const east=room(16,-5,-11,4.8,4,3.9),west=room(-15,-6,-8,4.5,4,4.6);
      for(const side of [-1,1]){
        const p={x:side*9,y:-1.7,z:-7.5};
        link({x:side*3,y:0,z:-7},p,1.68);
        link(p,side>0?east:west,1.78);
      }
      // Seeded branches wind back under the meadow at several different levels.
      // A passage is a rounded arch swept along a graded longitudinal section.
      let serial=0;
      const rand=()=>hash(++serial,17,key);
      function gallery(x,y,z){
        return room(x+(rand()-.5)*4,y,z+(rand()-.5)*4,
                    3.5+rand()*2.45,3.6+rand()*2.2,3.8+rand()*1.9);
      }
      function bend(a,b){
        const mid={x:(a.x+b.x)*.5+(rand()-.5)*4,y:(a.y+b.y)*.5,z:(a.z+b.z)*.5+(rand()-.5)*4};
        link(a,mid,1.45+.69*rand(),2.7+.75*rand());
        link(mid,b,1.53+.66*rand(),2.85+.54*rand());
      }
      const e1=gallery(24,-10,1),w1=gallery(-23,-11,6);
      const e2=gallery(13,-15,15),w2=gallery(-11,-16,18);
      const depth=gallery(1,-21,7);
      bend(east,e1);bend(west,w1);bend(e1,e2);bend(w1,w2);bend(e2,depth);bend(w2,depth);
      const north=gallery(-1,-16,-26),low=gallery(-1,-21,-13);
      const nw=gallery(-18,-11,-24),ne=gallery(18,-11,-26);
      bend(east,ne);bend(west,nw);bend(nw,north);bend(ne,north);
      link(north,low,1.84,3.16);
      bend(depth,low);
      const outer=gallery(-25,-20,-6);
      const elbow={x:-27,y:-15,z:-19};
      link(nw,elbow);link(elbow,outer);
      const fork={x:-24,y:-18,z:26};
      link(outer,fork);link(fork,w2);
    }

    // Share a continuous fan of grades at each junction. Simply unioning a
    // horizontal room with a sloping sweep cuts an unclimbable cliff across
    // its mouth. Along an arm this reproduces its grade; away from the arms
    // the chamber settles back to its nominal floor.
    function grade(n,dx,dz,rad){
      if(rad<.0001)return n.y;
      let w=0,g=0;
      for(const a of n.arms){
        const c=(a.x*dx+a.z*dz)/rad;
        if(c<=0)continue;
        const b=c*c*c*c;
        w+=b;g+=b*a.s;
      }
      return n.y+rad*g/max(1,w);
    }
    function hollow(list,x,y,z){
      let air=4;
      for(let i=0;i<list.length;i++){
        const q=list[i];
        let d,f,k,ceiling;
        if(q.isRoom){
          f=q.y;
          if(y<f-4||y>f+q.h+3)continue;
          const u=(x-q.x)/q.rx,v=(z-q.z)/q.rz;
          d=(sqrt(u*u+v*v)-1)*q.scale;
          if(d>1.3)continue;
          const ox=x-q.x,oz=z-q.z;
          f=grade(q.node,ox,oz,sqrt(ox*ox+oz*oz));
          ceiling=max(q.y+q.h,f+2.74);
          k=.78;
        }else{
          const u=x-q.a.x,v=z-q.a.z;
          const t=max(0,min(1,(q.dx*u+q.dz*v)*q.inv));
          f=q.a.y+q.dy*t;
          if(y<f-3||y>f+q.h+3)continue;
          const px=u-q.dx*t,pz=v-q.dz*t;
          d=sqrt(px*px+pz*pz)-q.r;
          if(d>1.3)continue;
          const near=t<.5,dx=near?u:u-q.dx,dz=near?v:v-q.dz;
          const a=near?q.start:q.end,dist=sqrt(dx*dx+dz*dz);
          if(dist<3.6)f=mix(f,grade(a,dx,dz,dist),step((3.6-dist)/1.45));
          ceiling=f+q.h;
          k=.46;
        }
        if(d>1.3)continue;
        // Keep the walk surface quiet while breaking up walls and vaults.
        const n=noise(x*.56-y*.13,z*.56+y*.16,key+26)-.5;
        const roof=ceiling+.51*n;
        d+=.46*n+.094*sin(x*3.4+z*1.7+y*1.1);
        d=smax(d,f-y,.38);
        d=smax(d,y-roof,k);
        air=smin(air,d,.25);
      }
      return air;
    }
    function add(e){
      if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!Number.isFinite(e.z)||
          !Number.isFinite(e.r)||e.r<=0||e.r>32||max(abs(e.x),abs(e.y),abs(e.z))>3900)
        throw new RangeError('Invalid excavation brush');
      const {x,y,z,r,x2=x,y2=y,z2=z}=e,d=r+PAD;
      if(!Number.isFinite(x2)||!Number.isFinite(y2)||!Number.isFinite(z2)||
         max(abs(x2),abs(y2),abs(z2))>3900||max(abs(x2-x),abs(y2-y),abs(z2-z))>128)
        throw new RangeError('Invalid excavation sweep');
      const ux=x2-x,uy=y2-y,uz=z2-z,l2=ux*ux+uy*uy+uz*uz;
      const q={x,y,z,ux,uy,uz,inv:l2>1e-10?1/l2:0,r,fill:!!e.fill,d2:d*d,flat:!!e.flat};
      register(brushBins,q,min(x,x2)-d,min(y,y2)-d,min(z,z2)-d,
        max(x,x2)+d,max(y,y2)+d,max(z,z2)+d);
    }
    function sample(x,y,z,top,untouched=false){
      const id=bin(floor(x/4),floor(y/4),floor(z/4));
      const cuts=caveBins.get(id),changes=!untouched&&brushBins.get(id);
      let d=top-y;
      if(cuts&&d>-BAND)d=min(d,hollow(cuts,x,y,z));
      // Truncating outside the meshing band gives edits finite support and
      // makes a replay independent of which neighboring chunks are resident.
      d=max(-BAND,min(BAND,d));
      if(changes)for(let i=0;i<changes.length;i++){
        const q=changes[i];
        let dx=x-q.x,dy=y-q.y,dz=z-q.z;
        if(q.inv){
          const t=max(0,min(1,(dx*q.ux+dy*q.uy+dz*q.uz)*q.inv));
          dx-=t*q.ux;dy-=t*q.uy;dz-=t*q.uz;
        }
        const ds=dx*dx+dy*dy+dz*dz;
        if(ds>=q.d2)continue;
        const delta=q.flat&&!q.fill?max(sqrt(ds)-q.r,.14-q.r-dy):sqrt(ds)-q.r;
        d=q.fill?min(BAND,smax(d,-delta,ROUND)):max(-BAND,smin(d,delta,ROUND));
      }
      return max(d,min(BAND,BASE-y));
    }
    // Surface height never falls below the meadow. Underground collision
    // tests and cutaway masks can therefore skip the surface noise entirely.
    function density(x,y,z){return sample(x,y,z,y<=-BAND?0:surface(x,z))}

    function pristine(x,y,z){return sample(x,y,z,y<=-BAND?0:surface(x,z),true)}

    function geology(x,y,z,depth,slope){
      if(y<=BASE+.05)return 'bedrock';
      if(depth<.13&&depth>-.12&&slope>.759)return 'grass';
      if(depth<.76&&slope>.55&&depth>-.17)return 'soil';
      if(depth<-.17)return 'stone';
      // Valuable ore belongs to finite protruding nodes. Excavating host rock only yields stone.
      return 'stone';
    }
    function material(x,y,z){
      const top=surface(x,z);
      let ny=1;
      if(top-y<.76){
        const dx=surface(x+.2,z)-surface(x-.2,z),dz=surface(x,z+.2)-surface(x,z-.2);
        ny=.4/sqrt(.16+dx*dx+dz*dz);
      }
      return geology(x,y,z,top-y,ny);
    }
    function paint(x,y,z,ny,target,p){
      const dep=surface(x,z)-y,m=geology(x,y,z,dep,ny);
      const pair=pigments[m],a=pair[0],b=pair[1];
      const n=noise(x*.25+y*.17,z*.28-y*.38,key+30);
      const f=noise(x*1.34+y*.27,z*1.76+y*.9,key+31);
      const stripe=sin(y*5.3+x*.51+z*.69+n*2.2);
      const value=m==='grass'?.75*n+.25*f:min(1,max(0,.038+.41*n+.39*f+.093*stripe+.09*ny));
      const shade=m==='crystal'?1:m==='grass'?1:.74+.12*ny;
      for(let i=0;i<3;i++){
        const shift=(2-i)*8;
        target[p+i]=shade*rgb[(mix((a>>shift)&255,(b>>shift)&255,value)+.5)|0];
      }
    }

    // Local scratch. Mesh output owns compact slices so retired chunks can
    // be discarded without retaining any of the generator's working buffers.
    const field=new Float64Array(S*S*S),corner=new Float64Array(8),ids=new Uint16Array(NV);
    const position=new Float32Array(NV*3),normal=new Float32Array(NV*3),color=new Float32Array(NV*3);
    const index=new Uint16Array(N*N*N*18);
    let verts=0,count=0;
    function vertex(x,y,z,mask){
      const e=edges[mask];
      let u=0,v=0,w=0;
      for(let i=0;i<e.length;i+=2){
        const a=e[i],b=e[i+1],t=corner[a]/(corner[a]-corner[b]);
        u+=(a&1)+(b-a===1?t:0);
        v+=((a>>1)&1)+(b-a===2?t:0);
        w+=((a>>2)&1)+(b-a===4?t:0);
      }
      const inv=2/e.length;
      u*=inv;v*=inv;w*=inv;
      // Negative analytic gradient of the trilinear field. Identical corner
      // values in the halo produce exactly the same position and normal.
      const c=corner;
      let nx=mix(mix(c[0]-c[1],c[2]-c[3],v),mix(c[4]-c[5],c[6]-c[7],v),w);
      let ny=mix(mix(c[0]-c[2],c[1]-c[3],u),mix(c[4]-c[6],c[5]-c[7],u),w);
      let nz=mix(mix(c[0]-c[4],c[1]-c[5],u),mix(c[2]-c[6],c[3]-c[7],u),v);
      let len=sqrt(nx*nx+ny*ny+nz*nz);
      if(len<1e-8){nx=0;ny=1;nz=0;len=1}
      const i=verts++,p=i*3;
      x+=u*H;y+=v*H;z+=w*H;
      position[p]=x;position[p+1]=y;position[p+2]=z;
      normal[p]=nx/len;normal[p+1]=ny/len;normal[p+2]=nz/len;
      paint(x,y,z,ny/len,color,p);
      return i;
    }
    function ds(i,j){
      i*=3;j*=3;
      const x=position[i]-position[j],y=position[i+1]-position[j+1],z=position[i+2]-position[j+2];
      return x*x+y*y+z*z;
    }
    function quad(cell,u,v,out){
      const a=ids[cell],b=ids[cell-(out?u:v)],c=ids[cell-u-v],d=ids[cell-(out?v:u)];
      if(ds(a,c)<=ds(b,d)){
        index[count++]=a;index[count++]=b;index[count++]=c;
        index[count++]=a;index[count++]=c;index[count++]=d;
      }else{
        index[count++]=a;index[count++]=b;index[count++]=d;
        index[count++]=b;index[count++]=c;index[count++]=d;
      }
    }
    function mesh(cx,cy,cz){
      const x0=cx*SIZE-H,y0=cy*SIZE-H,z0=cz*SIZE-H;
      let solid=false,empty=false;
      for(let k=0;k<S;k++)for(let i=0;i<S;i++){
        const x=x0+i*H,z=z0+k*H,top=surface(x,z);
        let p=i+k*S*S;
        for(let j=0;j<S;j++,p+=S){
          let d=sample(x,y0+j*H,z,top);
          if(d>=0){solid=true;d=max(d,.00001)}
          else{empty=true;d=min(d,-.00001)}
          field[p]=d;
        }
      }
      if(!solid||!empty)return null;
      verts=0;count=0;
      for(let k=0;k<V;k++)for(let j=0;j<V;j++)for(let i=0;i<V;i++){
        const p=i+j*S+k*S*S,cell=i+j*V+k*V*V;
        let mask=0;
        for(let a=0;a<8;a++){
          const d=field[p+offsets[a]];corner[a]=d;
          if(d>0)mask|=1<<a;
        }
        if(mask===0||mask===255)continue;
        ids[cell]=vertex(x0+i*H,y0+j*H,z0+k*H,mask);
        // The chunk containing the low endpoint owns each face, including
        // boundary faces. Its one-cell negative halo supplies adjacent vertices.
        if(i&&j&&k){
          const out=mask&1;
          if(((mask>>1)&1)!==out)quad(cell,V,V*V,out);
          if(((mask>>2)&1)!==out)quad(cell,V*V,1,out);
          if(((mask>>4)&1)!==out)quad(cell,1,V,out);
        }
      }
      if(!count)return null;
      const end=verts*3;
      return {position:position.slice(0,end),normal:normal.slice(0,end),color:color.slice(0,end),index:index.slice(0,count)};
    }
    return {size:SIZE,surface,density,pristine,material,add,mesh,rooms,passages};
  }
  return {create};
});
