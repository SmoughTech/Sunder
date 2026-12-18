'use strict';
// Native ground is sampled, never rewritten. Nearby cuts form the lower
// envelope of a single height field shared by collision, aiming and art.
function excavationField(S){
  const {floor,abs,hypot,max,min,sqrt}=Math;
  const base=S.terrainH,edges=new Map(),byId=new Map(),bins=new Map(),all=[];
  const maxRadius=2.35,maxHits=4;
  const span=S.HEX*sqrt(3)*.5;
  const cell=(i,j)=>i*16384+j;
  function radius(p){return .99+.34*p.hits}
  function reset(pits=[]){
    edges.clear();byId.clear();bins.clear();all.length=0;
    for(const pit of pits)put(pit)
  }
  function put(pit){
    const old=byId.get(pit.id);
    if(old){Object.assign(old,pit);return old}
    if(!edges.has(pit.key))edges.set(pit.key,S.hexCenter(...pit.key.split(',').map(Number)));
    byId.set(pit.id,pit);all.push(pit);
    for(let i=floor((pit.x-maxRadius)/8);i<=floor((pit.x+maxRadius)/8);i++)
      for(let j=floor((pit.z-maxRadius)/8);j<=floor((pit.z+maxRadius)/8);j++){
        const k=cell(i,j);let a=bins.get(k);
        if(!a)bins.set(k,a=[]);
        a.push(pit)
      }
    return pit
  }
  function depth(x,z){
    if(!all.length)return 0;
    const a=bins.get(cell(floor(x/8),floor(z/8)));if(!a)return 0;
    let down=0;
    for(const p of a){
      const dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz,r=radius(p);
      if(d2>=r*r)continue;
      // Even the rim fades to zero at a hex edge. No portion of a cut
      // changes the physical floor on a neighbouring player's land.
      const o=edges.get(p.key),u=abs(x-o.x),v=abs(z-o.z);
      const inside=span-max(u,.5*u+.8660254037844386*v);
      if(inside<=0)continue;
      const t=max(0,(sqrt(d2)-.33)/(r-.33));
      const profile=1-t*t*(3-2*t);
      down=max(down,p.depth*profile*min(1,inside/.38))
    }
    return down
  }
  function height(x,z){return base(x,z)-depth(x,z)}
  function near(x,z,r){
    const candidates=r<=maxRadius?(bins.get(cell(floor(x/8),floor(z/8)))||[]):all;
    return candidates.filter(p=>(p.x-x)**2+(p.z-z)**2<=r*r)
  }
  function aim(x,z,ax,az,yaw){
    const dx=ax-x,dz=az-z,len=hypot(dx,dz);
    if(!Number.isFinite(len)||len<.05){ax=x+Math.sin(yaw)*1.55;az=z+Math.cos(yaw)*1.55}
    else if(len>1.95){ax=x+dx*1.95/len;az=z+dz*1.95/len}
    const key=S.hexKeyAt(ax,az);
    let pit=null,best=1.16;
    for(const p of near(ax,az,best)){
      const d=hypot(p.x-ax,p.z-az);
      if(d<best&&p.key===key&&hypot(x-p.x,z-p.z)<=2.48){pit=p;best=d}
    }
    return {x:pit?.x??ax,z:pit?.z??az,key,pit}
  }
  function cut(id,q,yaw){
    const hits=min(maxHits,(q.pit?.hits||0)+1);
    return put({id,x:q.x,z:q.z,key:q.key,yaw:q.pit?.yaw??yaw,hits,depth:[0,.4,.94,1.55,2.2][hits],open:hits===maxHits})
  }
  function mouth(x,z,r=.76){
    const a=bins.get(cell(floor(x/8),floor(z/8)));if(!a)return null;
    for(const p of a)if(p.open&&(x-p.x)**2+(z-p.z)**2<r*r)return p;
    return null
  }
  return {height,base,depth,radius,near,reset,put,aim,cut,mouth,maxRadius,maxHits,list:()=>all}
}
if(typeof module!=='undefined'&&module.exports)module.exports={create:excavationField};
