'use strict';
// One planner for the loopback host and desktop predictor. All inputs come from
// the seed. Picking up a rock, a chunk unloading or a visual toggle must never
// move a bridge under another character.
module.exports=function installTrails(S,survey) {
  if (S.trails) return S.trails;
  const {min,max,abs,round,hypot,sqrt}=Math, H=S.terrainH, WL=S.WL;
  const set=S.setTerrain, support=S.supportAt;
  let routes=[], crossings=new Map(), terrain=null;
  const cell=(x,z)=>Math.floor(x/32)*256+Math.floor(z/32);
  function bridge(x,z) {
    const list=crossings.get(cell(x,z));
    if(list) for(const b of list) {
      const u=x-b.x,v=z-b.z,d=u*b.dx+v*b.dz;
      if(abs(d)<=b.length*.5+.025 && abs(u*b.dz-v*b.dx)<=b.width*.5) return b;
    }
  }
  function level(b,x,z){
    const t=.5+((x-b.x)*b.dx+(z-b.z)*b.dz)/b.length;
    return b.y0+(b.y1-b.y0)*t+4*t*(1-t)*b.arch;
  }
  function deck(x,z,y) {
    const b=bridge(x,z);
    if(!b)return -Infinity;
    const h=level(b,x,z);
    return h<=y+S.CLIMB.step?h:-Infinity;
  }
  S.supportAt=function(x,z,y,candidates,base){
    const g=support(x,z,y,candidates,base);
    return crossings.size ? max(g,deck(x,z,y)) : g;
  };
  function rebuild(T){
    if(T===terrain)return;
    terrain=T;crossings.clear();routes=[];
    if(!T?.H || T.seed==null)return;
    const given=survey||globalThis.SunderSurvey;   // the live server sends its plan with the join message
    routes=given?.seed===T.seed?given.roads:plan(T);
    for(const r of routes)for(const b of r.bridges){
      const radius=b.length*.5+3;
      for(let i=Math.floor((b.x-radius)/32);i<=Math.floor((b.x+radius)/32);i++)
        for(let j=Math.floor((b.z-radius)/32);j<=Math.floor((b.z+radius)/32);j++){
          const k=i*256+j;
          if(!crossings.has(k))crossings.set(k,[]);
          crossings.get(k).push(b);
        }
    }
  }
  S.setTerrain=function(T){ const result=set(T);rebuild(T);return result };
  S.trails={routes:()=>routes,bridge,deck,level};

  // A one-metre survey of the world. Clearance is distance to a trunk, boulder,
  // structure or camp boundary. Reserve the two existing gate aprons at each end.
  function plan(T){
    const seed=T.seed, rng=S.rng((seed^0x6f6174)>>>0);
    const W=S.HALF-S.XMIN+1,N=W*(S.ZMAX+S.HALF+1);
    const off=S.HALF*W-S.XMIN, key=(x,z)=>off+z*W+x;
    const clear=new Uint8Array(N).fill(255);
    function avoid(x,z,r){
      const range=r+6;
      for(let j=max(-S.HALF,Math.ceil(z-range));j<=min(S.ZMAX,z+range);j++)
        for(let i=max(S.XMIN,Math.ceil(x-range));i<=min(S.HALF,x+range);i++){
          const k=key(i,j),d=sqrt((x-i)**2+(z-j)**2)-r;
          clear[k]=min(clear[k],max(0,round(d*32)));
        }
    }
    const towns={town:{id:'town',x:S.TC.x,z:S.TC.z,name:S.TOWN_NAME}};
    for(const p of S.FORTS)towns[p.id]=p;
    for(const gen of [S.genWorld,S.genWest,S.genMass]){
      const g=gen(seed);
      for(const t of g.trees) if(t.z<490||t.x>-200&&t.z>840)avoid(t.x,t.z,t.r);
      for(const r of g.rocks) if(r.z<490||r.x>-200&&r.z>840)avoid(r.x,r.z,r.s*.8);
    }
    for(const p of S.genPOIs(seed))avoid(p.x,p.z,8);
    for(const p of S.genWaystones(seed))avoid(p.x,p.z,3);
    for(const p of S.genHexes(seed))if(p.tower)avoid(p.tower.x,p.tower.z,3.5);
    for(const p of Object.values(towns))avoid(p.x,p.z,p.id==='town'?18:21);
    const clearance=(x,z)=>clear[key(round(x),round(z))]/32;
    // Cost and height are lazy so unexplored corners have no slope sampling cost.
    const costs=new Float32Array(N);
    function cost(x,z){
      const k=key(x,z);
      if(costs[k])return costs[k];
      const h=H(x,z),c=clear[k]/32;
      if(h<WL+.16)return costs[k]=Infinity;
      const a=H(x+1,z)-H(x-1,z),b=H(x,z+1)-H(x,z-1),sl2=(a*a+b*b)*.25;
      return costs[k]=1+sl2*5+max(0,2.35-c)**2*3.2+max(0,.35-h)*4+max(0,.9-c)*40+max(0,sl2-.4)*90;
    }
    const dirs=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
    const distance=(x,z)=>max(abs(x),abs(z))+.41421356237*min(abs(x),abs(z));
    // Straight bank-to-bank edges are the only way to cross open water.
    // Both ends rest on solid ground, leaving all of the original bed below.
    function landing(x,z,dx,dz,len) {
      const h=H(x,z);
      if(h<WL+.40||h>1.86||clearance(x,z)<2.05)return false;
      for(const side of [-1.85,-1,1,1.85]){
        const a=x+dz*side/len,b=z-dx*side/len,y=H(a,b);
        if(y<h-.16||y>h+.34||H(a-dx*.5,b-dz*.5)<h-.18)return false;
      }
      return true;
    }
    function span(x,z,dx,dz,len) {
      const start=H(x,z);
      if(!landing(x,z,dx,dz,len))return 0;
      let wet=0;
      for(let s=1;s*len<=30;s++){
        const u=x+dx*s,v=z+dz*s,h=H(u,v);
        if(h<WL+.10)wet++;
        if(!wet&&s*len>6)return 0;
        if(clearance(u,v)<1.85||h>2.2)return 0;
        if(h<WL+.45||s*len<9||wet<2||wet*len<s*len*.32)continue;
        if(abs(start-h)>s*len*.115)return 0;
        const a=H(u+dx,v+dz);
        if(a>WL+.25 && abs(a-h)<.58*len && clearance(u+dx,v+dz)>1.35&&landing(u,v,-dx,-dz,len))return s;
      }
      return 0;
    }
    function search(A,B,pad){
      const x0=max(S.XMIN+14,min(A.x,B.x)-pad),x1=min(S.HALF-14,max(A.x,B.x)+pad);
      const z0=max(-S.HALF+14,min(A.z,B.z)-pad),z1=min(S.ZMAX-10,max(A.z,B.z)+pad);
      const w=x1-x0+1,n=w*(z1-z0+1),id=(x,z)=>(z-z0)*w+x-x0;
      const score=new Float64Array(n).fill(Infinity),via=new Int32Array(n).fill(-1),done=new Uint8Array(n);
      const start=id(A.x,A.z),end=id(B.x,B.z),heap=[];
      function push(i,f){
        let k=heap.length;
        while(k){const j=(k-1)>>1;if(heap[j].f<=f)break;heap[k]=heap[j];k=j}
        heap[k]={i,f};
      }
      function pop(){
        const h=heap[0],t=heap.pop();let k=0;
        if(heap.length){
          while(2*k+1<heap.length){
            let c=2*k+1;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;
            if(t.f<=heap[c].f)break;
            heap[k]=heap[c];k=c;
          }
          heap[k]=t;
        }
        return h.i;
      }
      score[start]=0;push(start,0);
      while(heap.length){
        const i=pop();
        if(i===end){
          const p=[];
          for(let k=end;k>=0;k=via[k])p.push({x:x0+k%w,z:z0+Math.floor(k/w)});
          return p.reverse();
        }
        if(done[i])continue;done[i]=1;
        const x=x0+i%w,z=z0+Math.floor(i/w),h=H(x,z);
        for(let j=0;j<8;j++){
          const [dx,dz]=dirs[j],len=j<4?1:Math.SQRT2;
          let u=x+dx,v=z+dz;
          if(u<x0||u>x1||v<z0||v>z1)continue;
          const c=cost(u,v);
          let step=len*c;
          if(h<1.87 && (c===Infinity||H(u,v)<h-.012&&H(x+dx*4,z+dz*4)<WL+.1)){
            const s=span(x,z,dx,dz,len);
            if(s){
              u=x+dx*s;v=z+dz*s;
              if(u<x0||u>x1||v<z0||v>z1)continue;
              step=s*len*2.1+13;
            }
          }
          if(!Number.isFinite(step))continue;
          const k=id(u,v);if(done[k])continue;
          const bend=(via[i]>=0&&i-via[i]!==dz*w+dx) ? .68 : 0;
          const alt=score[i]+step+bend;
          if(alt>=score[k])continue;
          score[k]=alt;via[k]=i;
          push(k,alt+distance(B.x-u,B.z-v)*1.18);
        }
      }
      return null;
    }
    const result=[];
    const gate=(p,dir)=> {
      const [dx,dz]=dirs[dir],d=p.id==='town'?21:24;
      return {x:p.x+dx*d,z:p.z+dz*d,dx,dz};
    };
    const along=(p,d)=>({x:p.x+p.dx*d,z:p.z+p.dz*d});
    function road(a,da,b,db,coast){
      const from=towns[a],to=towns[b];
      const g0=gate(from,da),g1=coast||gate(to,db);
      const A=along(g0,5),B=coast||along(g1,5);
      const raw=search(A,B,76)||search(A,B,195);
      if(!raw)return;
      for(let i=4;i>=0;i--){raw.unshift(along(g0,i));if(!coast)raw.push(along(g1,i))}
      const bridges=[],points=[],props=[];
      const r={from:from.name,to:coast?'Coast':to.name,points,bridges,props,coast:!!coast};
      let cut=0, dist=0;
      function push(p) {
        const q=points[points.length-1];
        if(q)dist+=hypot(q.x-p.x,q.z-p.z);
        points.push({...p,d:dist});
      }
      for(let i=1;i<=raw.length;i++){
        const p=raw[i-1],q=raw[i];
        if(q&&hypot(p.x-q.x,p.z-q.z)<2)continue;
        let part=raw.slice(cut,i);
        for(let pass=0;pass<18;pass++)part=part.map((v,k)=>{
          if(!k||k===part.length-1)return v;
          const prev=part[k-1],next=part[k+1];
          const x=(prev.x+next.x+2*v.x)*.25,z=(prev.z+next.z+2*v.z)*.25;
          if(clearance(x,z)<1.55&&clearance(x,z)<clearance(v.x,v.z)||H(x,z)<WL+.12)return v;
          return {x,z};
        });
        for(const v of part)push(v);
        if(q){
          const length=hypot(q.x-p.x,q.z-p.z),dx=(q.x-p.x)/length,dz=(q.z-p.z)/length;
          const ends=v=>max(WL+.4,H(v.x,v.z)+.052);
          const style=(result.length+bridges.length)%2?'timber':'stone';
          const bridge={x:(p.x+q.x)*.5,z:(p.z+q.z)*.5,dx,dz,length,width:4,
            y0:ends(p),y1:ends(q),arch:min(1.14,length*(style==='stone'?.059:.044)),
            seed:Math.floor(rng()*2147483647),style,d:dist};
          bridges.push(bridge);
          points[points.length-1].span=bridge;
        }
        cut=i;
      }
      r.distance=dist;
      result.push(r);
    }
    road('town',3,'c',1);
    road('town',0,'se',2);
    road('town',2,'wm',1);
    road('wm',3,'ws',0);
    road('wm',0,'nw',2);
    road('nw',0,'c',3);
    road('c',0,'ne',2);
    road('ne',1,'se',3);
    // End at a real navigable shore, even when the island city relocates.
    for(const [id,dir] of [['se',1],['isle',3]]){
      const p=towns[id];if(!p)continue;
      const sign=dir===1?1:-1;
      let best=null,score=Infinity;
      for(let dx=-115;dx<=115;dx+=4){
        const x=p.x+dx;if(x>480)continue;
        for(let d=34;d<480;d++){
          const z=p.z+d*sign;
          if(H(x,z)>WL)continue;
          let water=0;for(let s=3;s<=70;s+=3)if(H(x,z+sign*s)<WL-.5)water++;
          if(water<17)continue;
          const end=z-sign*2,v=d+abs(dx)*.6;
          if(v<score&&clearance(x,end)>2&&H(x,end)>WL+.2){score=v;best={x,z:end}}
          break;
        }
      }
      if(best)road(id,dir,null,null,best);
    }
    // A sign measures actual distance along this track to its destination.
    // Keep the approach to each gate, the waterline and the walking lane clear.
    const marks=[],radius={sign:1.25,mile:.55,cart:2.2,shrine:1.55,ruin:3.5,tower:3.65};
    for(const [j,r] of result.entries()) {
      const {points,props,bridges,distance:D}=r;
      function place(kind,at,dir){
        const size=radius[kind],sign=kind==='sign';
        const samples=points.filter(p=>abs(p.d-at)<(sign?25:kind==='mile'?12:40))
          .sort((p,q)=>abs(p.d-at)-abs(q.d-at));
        let best,penalty=Infinity;
        for(const p of samples){
          if(p.d<5||D-p.d<5||bridges.some(b=>p.d>b.d-size-3&&p.d<b.d+b.length+size+3))continue;
          const i=points.indexOf(p),a=points[max(0,i-2)],b=points[min(points.length-1,i+2)];
          const angle=Math.atan2(b.x-a.x,b.z-a.z);
          for(const side of sign?[dir]:[dir,-dir])for(const extra of sign?[0,.85]:[0,1.5,3.5]){
            const offset=(size+1.86+extra)*side;
            const x=p.x+offset*Math.cos(angle),z=p.z-offset*Math.sin(angle),y=H(x,z);
            if(y<WL+.44||clearance(x,z)<size+.3||marks.some(m=>(m.x-x)**2+(m.z-z)**2<121))continue;
            let range=0;
            for(let i=0;i<8;i++){
              const [u,v]=dirs[i],k=size*(i<4?1:.707);
              range=max(range,abs(H(x+u*k,z+v*k)-y));
            }
            const loss=abs(p.d-at)+range*50+extra*2+(side===dir?0:1);
            if(range>max(.26,size*.16)||loss>=penalty)continue;
            if(result.some(rr=>rr.points.some(q=>abs(q.x-x)<=size+1.85&&(q.x-x)**2+(q.z-z)**2<(size+1.85)**2)))continue;
            best={kind,x,z,yaw:angle-side*Math.PI/2,seed:Math.floor(rng()*2147483647),
              name:dir>0?r.to:r.from,dist:dir>0?D-p.d:p.d};
            penalty=loss;
          }
        }
        if(best){marks.push(best);props.push(best)}
      }
      place('sign',9,1);place('sign',D-10,-1);
      if(D>145)place('shrine',max(39,D*.13),-1);
      if(D>315){
        place('cart',D*.33,1);
        place(j%2?'ruin':'tower',D*.59,-1);
        place('sign',D*.74,-1);
        place('sign',D*.78,1);
      }
      for(let d=75;d<D-45;d+=100)place('mile',d,rng()<.5?1:-1);
    }
    return result;
  }
  rebuild(S.terrain());
  return S.trails;
};
