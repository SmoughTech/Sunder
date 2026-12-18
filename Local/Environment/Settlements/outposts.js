// Mercenaries occupy four destructible guard posts per fort. Fit the little
// shingle roofs to existing, intact posts only during the world draw. The
// built/ruined models, claim flags and their materials stay under game control.
const Outposts=(()=>{
  const cache=new Map(), posts=[], touched=[];
  let last, count=-1, checked=-1;
  function cap(s){
    if(cache.has(s.id))return cache.get(s.id);
    const {box,face,beam,mesh}=Craft.start(s,{value:0});
    const rng=GX.rng(s.id.charCodeAt(0)*811+9), {cos,sin,PI}=Math;
    const pigment=new THREE.Color(s.roof);
    for(let f=0;f<4;f++){
      const a=PI*.5*f+PI*.5;
      // The native cone is already rotated 45 degrees on the post.
      const P=(u,t,v=0)=>{
        const angle=a-PI*.25,C=cos(angle),S=sin(angle);
        return [1.46*t*(u*C+S),.65-1.305*t+v,1.46*t*(C-u*S)];
      };
      beam(P(-1,1,-.045),P(1,1,-.045),.153,s.wood);
      beam(P(-1,1,-.08),P(-1,0,.024),.105,s.wood);
      beam(P(-1,1,.018),P(-1,0,.054),.092,s.metal);
      for(let j=1;j<=6;j++){
        const hi=j/6,lo=(j-1)/6,n=Math.max(2,j*2);
        for(let k=0;k<n;k++){
          const x=k*2/n-1,y=(k+1)*2/n-1;
          const tint=pigment.clone().multiplyScalar(.81+.33*rng()).getHex();
          face(P(x,hi,.022),P(y,hi,.022),P(y,lo,-.027),P(x,lo,-.027),tint,1,0,.77);
          face(P(x,hi,-.037),P(y,hi,-.037),P(y,hi,.022),P(x,hi,.022),tint,.55);
        }
      }
    }
    box(0,.615,0,.205,.139,.205,s.metal);
    const roof=mesh('Post roof · '+s.id);
    cache.set(s.id,roof);
    return roof;
  }
  function prepare(){
    const c=G.camTarget;
    const p=FORTS_C.find(f=>Math.abs(f.cx-c.x)<100&&Math.abs(f.cz-c.z)<100);
    if(!p)return;
    const t=Sea.t();
    if(p!==last || count!==Structs.map.size || t<checked || t-checked>1){
      posts.length=0;checked=t;last=p;count=Structs.map.size;
      for(const actor of Structs.map.values()){
        if(actor.type!=='guard_post'||!actor.built||
           !p.guardPosts.some(q=>Math.abs(q.x-actor.x)<.15&&Math.abs(q.z-actor.z)<.15))continue;
        const o=actor.obj.children.find(m=>m.geometry?.parameters?.radius===1.95 && m.position.y===4.95);
        if(o)posts.push({o,actor,geo:o.geometry,mat:o.material});
      }
    }
    for(const item of posts){
      if(Structs.map.get(item.actor.id)!==item.actor || !item.actor.built)continue;
      const current=cap(Districts[p.id]);
      item.o.geometry=current.geometry;item.o.material=current.material;
      touched.push(item);
    }
  }
  function restore(){
    for(const {o,geo,mat} of touched){
      o.geometry=geo;o.material=mat;
    }
    touched.length=0;
  }
  return {prepare,restore};
})();
