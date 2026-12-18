// Paving artists' plan, measured in world metres from each town's well/standard.
// Each piece has a mortar joint, a chipped arris, a rolled edge and a cut face.
// Bake once per plan. Neither the stones nor their wear use the game's RNG.
const Paving = (() => {
  const tau = 2*Math.PI, polar = (a,r) => [Math.sin(a)*r, -Math.cos(a)*r];
  const mix = (a,b,t) => a+(b-a)*t, blend = (a,b,t) => a.map((v,i)=>mix(v,b[i],t));
  const range = t => Math.min(1,Math.max(0,t));
  const rgb = (c,v=0) => 'rgb('+c.map(i=>Math.round(i+v))+')';
  const limestone = [132,121,102], ashlar = [119,112,98], border = [153,134,104];
  const iron = [78,74,66], warm = [132,87,62], field = [119,107,88];
  function paint(plan) {
    const plaza = plan==='square', fort = plan==='fort';
    const radius = plaza ? 5.8 : fort ? 28 : 25, size = plaza ? 1024 : 2048;
    const canvas = document.createElement('canvas');
    canvas.width=canvas.height=size;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.translate(size/2,size/2);c.scale(size/(radius*2),size/(radius*2));
    c.lineJoin='round'; c.lineCap='round';
    let seed=plaza?3287:fort?57:404;
    const rand = () => ((seed=Math.imul(1664525,seed)+1013904223>>>0) / 4294967296);
    const noise = () => (rand()+rand()+rand()-1.5);
    function shape(pts,fill,width=0) {
      c.beginPath();
      c.moveTo(...pts[0]);
      for(let i=1;i<pts.length;i++) c.lineTo(...pts[i]);
      if(width){ c.lineWidth=width;c.strokeStyle=fill;c.stroke() }
      else { c.closePath();c.fillStyle=fill;c.fill() }
    }
    const len = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
    function block(pts,tint,light=0,cut=.055,joint=.017) {
      const mid=[0,1].map(k=>pts.reduce((v,p)=>v+p[k],0)/pts.length);
      const ring=[], n=pts.length;
      for(let i=0;i<n;i++) {
        const tip=pts[i], left=pts[(i+n-1)%n], right=pts[(i+1)%n];
        const a=blend(tip,left,Math.min(.33,(.21+rand())*cut/len(tip,left)));
        const b=blend(tip,right,Math.min(.33,(.21+rand())*cut/len(tip,right)));
        ring.push(a,b);
        if(rand()<.24){
          const p=blend(b,right,.22+rand()*.36), s=Math.min(.024,cut*.42);
          ring.push(p,blend(blend(p,right,.07),mid,s/Math.max(.1,len(p,mid))),blend(p,right,.15));
        }
      }
      const lux = light + noise()*17, heat=noise()*10;
      const col = [tint[0]+heat,tint[1]+heat*.28,tint[2]-heat*.48];
      const inset = d => ring.map(p=>blend(p,mid,Math.min(.42,d/Math.max(.04,len(p,mid)))));
      shape(ring,rgb([60,52,41],light*.32));
      const rim=inset(joint);
      shape(rim,rgb(col,lux-28));
      const offset=.014;
      shape(rim.map(([x,z])=>[x+offset,z+offset]),rgb(col,lux+26));
      const face = inset(joint+.037);
      shape(face,rgb(col,lux));
      // Fractures terminate inside a stone, never across the grout.
      if(rand()<.084) {
        const a=face[Math.floor(rand()*face.length)], b=blend(a,mid,.5);
        shape([a,[b[0]+.03,b[1]-.02],b,blend(mid,face[(rand()*face.length)|0],.31)],'rgba(45,35,24,.38)',.009);
      }
    }
    function course(r0,r1,num,tint,phase=0,rough=.02) {
      let a=phase;
      for(let i=0;i<num;i++) {
        const b=phase+tau*(i+1+(i===num-1?0:noise()*.164))/num;
        const w=r1+noise()*rough;
        const arc = [[a,r0],[(a+b)*.5,r0],[b,r0],[b,w],[(a+b)*.5,w],[a,w]];
        block(arc.map(([t,r])=>polar(t,r)),tint,0,.031,.014);
        a=b;
      }
    }
    function square() {
      c.fillStyle='#564c3b'; c.beginPath();c.arc(0,0,5.5,0,tau);c.fill();
      const ring = [
        [0,.95,13,iron],[.95,1.32,16,border],[1.32,1.73,20,ashlar],
        [1.73,2.18,24,ashlar],[2.18,2.59,30,ashlar],[2.59,3.02,34,ashlar],
        [3.02,3.42,39,ashlar],[3.42,3.6,48,border],[3.6,3.94,68,iron],
        [3.94,4.4,50,limestone],[4.4,4.83,56,limestone],[4.83,5.06,84,warm],
        [5.06,5.55,64,border]];
      ring.forEach(([a,b,n,t],i)=>course(a,b,n,t,i%2?Math.PI/n:0,b>5.5?.077:.012));
      // Inlaid split-stone wind rose, chipped and bedded like the other courses.
      for(let i=0;i<8;i++){
        const a=i*tau/8, end=i%2?2.62:3.41;
        for(const side of [-1,1]) {
          const tip=polar(a,end),root=polar(a,1.29), wing=polar(a+side*.36,1.63);
          const cuts=i%2?2:3;
          for(let j=0;j<cuts;j++){
            const t=j/cuts,u=(j+1)/cuts;
            const pts=[blend(root,tip,t),blend(wing,tip,t),blend(wing,tip,u)];
            if(j+1<cuts) pts.push(blend(root,tip,u));
            block(pts,side>0?iron:border,0,.022,.011);
          }
        }
        const r=3.77;
        block([polar(a-.055,r),polar(a,r+.17),polar(a+.055,r),polar(a,r-.17)],border,4,.012,.008);
      }
    }
    // Quadratic corner fillets, sampled by distance. Adjacent courses share a
    // transverse line so the joints fan out naturally on the outside of a bend.
    function path(knots,width,kind='lane',exit=false){
      const route=[knots[0]];
      for(let i=1;i<knots.length-1;i++){
        const b=knots[i],a=blend(knots[i-1],b,.5),d=blend(b,knots[i+1],.5);
        for(let j=0;j<21;j++) {
          const t=j/20;
          route.push(blend(blend(a,b,t),blend(b,d,t),t));
        }
      }
      route.push(knots.at(-1));
      const dist=[0];
      for(let i=1;i<route.length;i++)dist.push(dist[i-1]+len(route[i-1],route[i]));
      const max=dist.at(-1);
      function pos(v){
        let i=1;
        while(i<dist.length-1 && v>dist[i])i++;
        return blend(route[i-1],route[i],(v-dist[i-1])/(dist[i]-dist[i-1]));
      }
      const landing=kind==='landing', main=kind==='main'||landing, steps=kind==='step';
      const wear = v=>exit?range((v-max+5.9)/5.9):0;
      function P(s,x) {
        // The first courses fan into the two lanes arriving at a side gate.
        if (landing && s<1.9) {
          const t=(1-s/1.9)**2;
          s+=t*(Math.abs(x)*.33-.68);
          x*=1+.09*t;
        }
        const [a,b]=pos(s),[x0,y0]=pos(s-.22),[x1,y1]=pos(s+.22);
        const r=x*(1-wear(s)*.27)/Math.hypot(x1-x0,y1-y0);
        return [a+(y1-y0)*r,b-(x1-x0)*r];
      }
      // Crumbled shoulders and bits of broken setts along the verge.
      const side=width*.5, inside=side-(main?.34:steps?.01:.18);
      for(let s=0;s<max;s+=.085) {
        for(let sign of [-1,1]) {
          const r=rand()**2*.073+.015;
          const [a,b]=P(s,sign*(side+rand()**3*.5-.04));
          c.fillStyle=rgb([104,91,66],noise()*33);
          c.beginPath();c.ellipse(a,b,r,r*.74,rand()*tau,0,tau);c.fill();
        }
      }
      for(let s=0;s<max;) {
        let t=Math.min(max,s+(steps?.48:.397)+noise()*.099);
        if(max-t<.22)t=max;
        const erosion=wear(s);
        const count=Math.max(1,Math.round(inside*2/(.62+noise()*.13)));
        let x=-inside;
        for(let i=1;i<=count;i++) {
          const y=i===count?inside:mix(-inside,inside,(i+noise()*.31)/count);
          const lane=Math.abs((x+y)*.5)/inside;
          const chipped = steps || !main && rand()<.14 || rand()<erosion*.62;
          const broken = erosion**2*(.54+lane);
          if(rand()>broken){
            const o=chipped?.054:.006;
            const v=main?Math.sin(lane*Math.PI*1.5)*8-lane*9:0;
            const quad=[P(s+rand()*o,x),P(s+rand()*o,y),P(t-rand()*o,y),P(t-rand()*o,x)];
            if(rand()<.043) {
              const a=blend(quad[0],quad[1],.34),b=blend(quad[2],quad[3],.34);
              block([quad[0],a,b,quad[3]],field,v-9,.053);
              block([a,quad[1],quad[2],b],rand()<.3?warm:limestone,v-5,.046);
            } else block(quad,main?ashlar:steps?limestone:field,
              v-erosion*23,chipped?.116:.061,chipped?.035:.021);
          }
          x=y;
        }
        s=t;
      }
      if(steps)return;
      for(const sign of [-1,1])for(let s=0;s<max;) {
        let t=Math.min(max,s+(main?.69:.54)+noise()*.15);
        if(max-t<.25)t=max;
        const erosion=wear(s);
        const edge=(side+noise()*.059)*sign,inner=inside*sign;
        if(rand()>(main?.014:.09)+erosion*1.21) {
          block([P(s,inner),P(s,edge),P(t,edge),P(t,inner)],main?border:warm,-12-erosion*24,.055,.017);
        }
        s=t;
      }
    }
    function streets(){
      const g=fort?26.75:23.75;
      for(const x of [-1,1]){
        if(!fort) {
          for(const z of [-1,1]){
            path([[x*7.7,z*4.44],[x*7.6,z*6.74]],1.43,'step');
            const split = z<0 ? [[x*3.3,-2.56],[x*5.75,-4.29]] :
              [[x*4.09,2.11],[x*5.63,3.39],[x*7.46,4.52]];
            path([...split,[x*10.65,z*4.52],[x*13.56,z*4.12],
              [x*14.18,z*1.65],[x*15.31,z*.72]],z<0?2.3:1.82);
          }
          path([[x*4.6,0],[x*(x>0?6.79:7.03),0]],2.72,'lane');
          path([[x*14.76,0],[x*g,0]],3.62,'landing',true);
          path([[0,x*4.1],[x*.24,x*10],[-x*.08,x*16],[0,x*19],[x*.44,x*g]],3.65,'main',true);
        }else{
          path([[x*3.48,2.9],[x*4.68,6.9],[x*4.68,13.88],[x*4.5,16.4],[x*1.49,17.41],[0,18.5]],2.1);
          path([[x*1.35,-5.37],[x*4.53,-6.7],[x*7.7,-6.7],[x*8,-8.15]],1.84);
          path([[x*8.3,-7.21],[x*8.6,-4.8],[x*7.8,-1.47]],1.37,'step');
          path([[x*4.06,0],[x*g,0]],3.64,'main',true);
        }
      }
      if(fort){
        path([[0,-4.22],[0,-g]],3.64,'main',true);
        path([[0,4.23],[0,9.08]],2.72);
        path([[0,16.86],[0,g]],3.64,'main',true);
      }
    }
    if(plaza)square();else streets();
    // Quarry flecks and soft stains in several octaves. All detail is baked
    // into the colour map, allowing ordinary mipmaps to filter it at altitude.
    const pixels=c.getImageData(0,0,size,size), d=pixels.data;
    const grid=Float32Array.from({length:65536},()=>noise());
    function value(x,z) {
      const i=x|0,j=z|0,a=(j&255)<<8,b=((j+1)&255)<<8,u=i&255,v=(i+1)&255;
      return mix(mix(grid[a+u],grid[a+v],x-i),mix(grid[b+u],grid[b+v],x-i),z-j);
    }
    const f=radius*2/size;
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const x=(i/4%size)*f,z=(i/4/size|0)*f;
      const patch = value(x*.94,z*.94)*13 + value(x*3.2,z*3.2)*8;
      const stain = patch+value(x*17,z*17)*12+noise()*15;
      const spot=stain+(rand()<.023?(rand()-.64)*72:0);
      d[i]+=spot; d[i+1]+=spot;d[i+2]+=spot-.23*patch;
    }
    c.putImageData(pixels,0,0);
    return canvas;
  }
  const stock=new Map(), entries=new Map();
  let active=false;
  function surface(plan,size,y) {
    if(!stock.has(plan)) {
      const map=new THREE.CanvasTexture(paint(plan));
      map.anisotropy=4;
      const material=new THREE.MeshStandardMaterial({map,roughness:.96,alphaTest:.42});
      stock.set(plan,new THREE.Mesh(new THREE.PlaneGeometry(size,size),material));
    }
    const mesh=stock.get(plan).clone();
    mesh.name='Paving · '+plan;
    mesh.rotation.x=-Math.PI/2;
    mesh.position.y=y;
    mesh.receiveShadow=true;
    return mesh;
  }
  function display(entry) {
    entry.group.visible=active;
    for(const [mesh,visible] of entry.originals)mesh.visible=visible && !active;
  }
  function town(p,roots) {
    if(entries.has(p))return;
    const originals=[];
    for(const o of roots) {
      if(!o.isMesh || !o.material?.map || Math.abs(o.position.x-p.cx)>.001 || Math.abs(o.position.z-p.cz)>.001)continue;
      const shape=o.geometry.parameters;
      if(shape && ((shape.width===4.6 && shape.height===2*p.half+14) || shape.radius===5.6))originals.push([o,o.visible]);
    }
    if(originals.length!==3)return;
    const home=p.id==='town';
    const group=new THREE.Group();
    group.position.set(p.cx,0,p.cz);
    group.add(surface(home?'town':'fort',home?50:56,.0065),surface('square',11.6,.009));
    const entry={group,originals};
    entries.set(p,entry);display(entry);scene.add(group);
  }
  function remove(p) {
    const entry=entries.get(p);
    if(!entry)return;
    for(const [o,v] of entry.originals)o.visible=v;
    scene.remove(entry.group);entries.delete(p);
  }
  function enable(on) {active=!!on;for(const e of entries.values())display(e)}
  return {town,remove,enable,count:()=>entries.size};
})();
