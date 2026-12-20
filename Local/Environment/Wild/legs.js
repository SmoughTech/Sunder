// A continuous skin from scapula or haunch through elbow, carpus/hock,
// cannon and fetlock. All four legs share a single dynamic draw.
const WildLegs=(()=>{
  const T=THREE,V=T.Vector3,{sqrt,max,min,sin,cos,PI,hypot,abs}=Math;
  const blend=(a,b,f)=>a+(b-a)*f;
  const tables=[7,11].map(n=>Array.from({length:n},(_,i)=>[cos(i*PI*2/n),sin(i*PI*2/n)]));
  function make(b,kit){
    const D=b.D,horse=b.sp==='horse',hare=D.hop,croc=b.sp==='lurker',bear=b.sp==='bear',
      pig=b.sp==='boar',cattle=b.sp==='cattle',paw=D.paw||hare,cat=b.sp==='lion';
    const radius=D.legT,bottom=D.legB,H=D.hipH;
    const baseColor=new T.Color(kit.legColor??D.legCol??D.cols[b.seed%D.cols.length]);
    const ash=b.sp==='ash_hound',snow=b.sp==='snow_wolf';
    const dark=baseColor.clone().multiplyScalar(.55),foot=new T.Color(kit.sockColor??(horse?0x32251e:dark.getHex()));
    const horn=new T.Color(ash?0xdb501d:snow?0xa8ced5:hare?foot.getHex():D.hoof||0x28201a);
    const geometry=new T.BufferGeometry(),mat=new T.MeshStandardMaterial({roughness:.89,vertexColors:true,side:T.DoubleSide});
    const mesh=new T.Mesh(geometry,mat);mesh.name='Muscle and pastern';mesh.frustumCulled=false;mesh.receiveShadow=mesh.castShadow=true;
    const indices=[],color=[],points=[],pale=baseColor.clone().lerp(foot,.46),pads=foot.clone().multiplyScalar(.81);
    const hip=new V(),bend=new V(),ankle=new V(),toe=new V(),knee=new V(),end=new V(),sh=new V();
    const ringCount=17,layout=[];
    let positions,normals,n,angles,detail;
    function vertex(c,s){
      color.push(c.r*s,c.g*s,c.b*s);
    }
    function strip(idx,count,around){
      for(let i=0;i<count-1;i++)for(let j=0;j<around;j++){
        const a=idx+i*around+j,b=idx+i*around+(j+1)%around;
        indices.push(a,b,b+around,a,b+around,a+around);
      }
    }
    // Feet are defined in coordinates of the sole. Blend the profile into a
    // horn wall for ungulates or individual digital pads and nails for paws.
    function pad(o,x,y,z,rx,ry,rz,tint,hard=false){
      const offset=color.length/3,N=detail?9:6,rows=hard?5:6;
      strip(offset,rows,N);
      for(let i=0;i<rows;i++){
        const a=i/(rows-1)*PI,v=hard?[1,.9,.05,0,0][i]:(1+cos(a))*.5,r=hard?[.13,.69,1,.92,.08][i]:max(.023,sin(a));
        for(let j=0;j<N;j++){
          const x1=cos(j*2*PI/N),z1=sin(j*2*PI/N);
          const m=hard?(i===0?1:i>2?-1:.22):cos(a);
          const size=1/sqrt(r*r+m*m);
          o.data.push(x+x1*rx*r,y+(2*v-1)*ry,z+z1*rz*r+(hard?(1-v)*rz*.38:0),
             r*x1*size,m*size,r*z1*size);
          vertex(tint,(hard&&i===1?1.29:1)*(.68+v*.32))
        }
      }
    }
    function build(near){
      detail=near;indices.length=color.length=layout.length=0;
      angles=tables[near?1:0];n=angles.length;
      for(let i=0;i<4;i++){
        const front=i<2,side=i%2?1:-1;
        const o={at:color.length/3,data:[]};layout.push(o);
        strip(o.at,ringCount,n);
        for(let u=0;u<ringCount;u++)for(let j=0;j<n;j++){
          const c=cattle&&front&&u<=7?dark:u<=7?baseColor:u<10?pale:u<15?foot:pads;
          vertex(c,(.93+.105*angles[j][0]*side)*(u===9?.84:u===16?.61:1));
        }
        if(paw){
          const w=bottom*(bear?1.28:cat?1.53:croc?1.21:1.42),len=hare&&!front?2.4:croc?1.6:1.27;
          pad(o,0,w*.63,w*.16,w*.97,w*.63,w*len,pads);
          const count=bear||croc?5:4;
          for(let j=0;j<count;j++){
            const u=(j/(count-1)-.5)*1.41,z=w*(len+.05-.34*u*u);
            pad(o,u*w,w*.38,z,w*.33,w*.37,w*.56,foot);
            if(detail&&!hare&&!cat)pad(o,u*w,w*.26,z+.5*w,w*.097,w*.11,w*.286,horn)
          }
        }else{
          const w=bottom*(horse?1.17:pig?1.04:1.18),l=bottom*1.15;
          if(horse)pad(o,0,l*.54,.12*w,w,l*.54,w*1.16,horn,true);
          else for(const side of [-1,1])pad(o,side*w*.46,l*.54,.12*w,w*.478,l*.54,w*1.29,horn,true)
        }
      }
      const attr=()=>new T.BufferAttribute(new Float32Array(color.length),3).setUsage(T.DynamicDrawUsage);
      geometry.dispose();geometry.setIndex(indices);geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
      geometry.setAttribute('position',positions=attr());geometry.setAttribute('normal',normals=attr());
    }
    for(let i=0;i<ringCount;i++)points.push(new V());
    const rx=new Float32Array(ringCount),rz=new Float32Array(ringCount);
    function row(i,a,b,t,x,z){
      points[i].lerpVectors(a,b,t);rx[i]=x;rz[i]=z;
    }
    function solve(f,a,i){
      const front=a.front,s=a.side,l=a.sole,flex=a.stance?0:sin(PI*a.swing);
      const thick=radius*(front?1.04:1.23)*(hare&&!front?1.24:1),muscle=thick*(horse?1.46:1.32);
      const narrow=bottom*(paw?1.12:.81);
      // Keep the distal limb under the carpus, even at full extension.
      hip.copy(a.hip);sh.copy(hip);
      sh.y+=min(D.bh*.82,H*.32);sh.z+=front?-.038*D.len:.014*D.len;
      sh.x+=s*D.bw*(cattle?-.05:.10);
      end.copy(l);end.z+=bottom*.34;end.y+=bottom*.5;
      toe.copy(l);toe.y+=bottom*(paw?1.76:1.58);
      ankle.copy(l);ankle.y+=bottom*(paw?2.12:2.17);
      ankle.z-=bottom*(.4+flex*.66);
      const dz=ankle.z-hip.z,dy=ankle.y-hip.y;
      // First segment runs backwards to a fore elbow and forward to a stifle.
      const ls=front?-1:1;
      bend.lerpVectors(hip,ankle,front?.255:.314);
      bend.z+=ls*H*(front?.068:.142)*(1+flex*.55);
      bend.x+=s*(croc?.185*H:.17*radius);
      const y=ankle.y-bend.y,z=ankle.z-bend.z,span=max(.00001,hypot(y,z));
      const mid=front?.535:.492;
      const restLen=H*(front?.697:.669)-bottom*1.68;
      const muscleBend=sqrt(max(0,restLen*restLen-span*span))*.385;
      const ext=clamp(muscleBend+H*(front?.014:.052),.015*H,H*(front?.158:.227));
      knee.lerpVectors(bend,ankle,mid);knee.z+=ls*ext*y/span;knee.y-=ls*ext*z/span;
      if(front&&flex>0){knee.z+=H*.109*flex;knee.y+=H*.097*flex}
      if(croc)knee.x+=s*H*.22;
      const spanB=front?.98:1.09;
      row(0,sh,hip,0,.075*thick,.074*muscle);
      row(1,sh,hip,.21,thick*.76,muscle*.69);
      row(2,sh,hip,.52,thick*1.02,muscle*.98);
      row(3,hip,bend,0,thick*spanB,muscle*1.06);
      row(4,hip,bend,.45,thick*.937,muscle*.96);
      row(5,hip,bend,.83,thick*.762,muscle*.73);
      row(6,bend,knee,0,thick*.697,muscle*.621);
      row(7,bend,knee,.26,thick*.653,muscle*.561);
      row(8,bend,knee,.69,narrow*.88+thick*.13,narrow+thick*.2);
      row(9,bend,knee,.912,narrow*1.1,narrow*1.14);
      row(10,knee,ankle,0,narrow*1.184,narrow*1.37);
      row(11,knee,ankle,.23,narrow*.87,narrow*1.04);
      row(12,knee,ankle,.75,narrow*.82,narrow*.92);
      row(13,knee,ankle,1,narrow*1.121,narrow*1.155);
      row(14,ankle,toe,1,narrow*.94,narrow*1.03);
      row(15,toe,end,.72,narrow*.92,narrow*.92);
      row(16,toe,end,1,narrow*.36,narrow*.36);
      let offset=layout[i].at;
      for(let k=0;k<ringCount;k++){
        const A=points[max(0,k-1)],B=points[min(ringCount-1,k+1)],p=points[k];
        const y1=B.y-A.y,z1=B.z-A.z,mag=max(.00001,hypot(y1,z1)),uy=z1/mag,uz=-y1/mag;
        const g=(rx[max(0,k-1)]-rx[min(ringCount-1,k+1)]) /mag,mul=1/sqrt(1+g*g);
        for(const [ax,az] of angles){
          positions.setXYZ(offset,p.x+ax*rx[k],p.y+uy*az*rz[k],p.z+uz*az*rz[k]);
          normals.setXYZ(offset++,ax*mul,(uy*az-uz*g)*mul,(uz*az+uy*g)*mul);
        }
      }
      const data=layout[i].data,cc=cos(a.toe),ss=sin(a.toe);
      for(let j=0;j<data.length;j+=6){
        positions.setXYZ(offset,l.x+data[j],l.y+data[j+1]*cc-data[j+2]*ss,l.z+data[j+2]*cc+data[j+1]*ss);
        normals.setXYZ(offset++,data[j+3],data[j+4]*cc-data[j+5]*ss,data[j+5]*cc+data[j+4]*ss);
      }
    }
    function update(f){
      if(detail!==f.near)build(f.near);
      for(let i=0;i<4;i++)solve(f,f.feet[i],i);
      positions.needsUpdate=normals.needsUpdate=true;
    }
    return {mesh,update,dispose(){geometry.dispose();mat.dispose()}};
  }
  return {make}
})();
