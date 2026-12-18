// Shaft landing. The original movement controller owns the walkable floor.
// All geometry is in workings coordinates, including the occlusion checks.
window.WorkLift=(()=>{
  'use strict';
  const T=THREE, {sin,cos,PI,hypot,min,max,abs}=Math, tau=2*PI;

  // One indexed batch per assembly. A winch that obscures the player can
  // fade independently of the floor, the other upright and the lantern.
  function batch(){
    const pos=[],nor=[],rgb=[],ix=[];
    function part(g,col,x,y,z){
      const off=pos.length/3,c=new T.Color(col);
      const a=g.attributes.position.array;
      for(let i=0;i<a.length;i+=3){
        pos.push(a[i]+x,a[i+1]+y,a[i+2]+z);
        rgb.push(c.r,c.g,c.b)
      }
      const n=g.attributes.normal.array;
      for(let i=0;i<n.length;i++)nor.push(n[i]);
      if(g.index)for(const i of g.index.array)ix.push(off+i);
      else for(let i=0;i<a.length/3;i++)ix.push(off+i);
      g.dispose()
    }
    function box(x,y,z,w,h,d,col,angle=0){
      part(new T.BoxGeometry(w,h,d).rotateY(angle),col,x,y,z)
    }
    function rod(x,y,z,X,Y,Z,r,col,faces=8,upper=r,depth=0){
      const v=new T.Vector3(X-x,Y-y,Z-z);
      const g=depth?new T.BoxGeometry(r,v.length(),depth):new T.CylinderGeometry(upper,r,v.length(),faces);
      const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
      g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(rot));
      part(g,col,(x+X)/2,(y+Y)/2,(z+Z)/2)
    }
    function ring(x,y,z,R,r,c,plane='xz',sides=16){
      const geo=new T.TorusGeometry(R,r,4,sides);
      if(plane==='xz')geo.rotateX(PI/2);
      if(plane==='yz')geo.rotateY(PI/2);
      part(geo,c,x,y,z)
    }
    function finish(parent,name,luminous=false){
      const g=new T.BufferGeometry();
      for(const [attr,a] of [['position',pos],['normal',nor],['color',rgb]])g.setAttribute(attr,new T.Float32BufferAttribute(a,3));
      g.setIndex(ix);g.computeBoundingSphere();
      const material=luminous?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
        new T.MeshStandardMaterial({vertexColors:true,roughness:.73,metalness:.12});
      const mesh=new T.Mesh(g,material);mesh.name=name;
      mesh.castShadow=mesh.receiveShadow=!luminous;
      parent.add(mesh);
      return mesh
    }
    return {part,box,rod,ring,finish}
  }
  const iron=0x373941,rim=0x787675,oak=0x87512d,heart=0x57331f,
        brass=0xd79848,chine=0xedbf70,shadow=0x32201a,verdigris=0x285656;

  function landing(parent){
    const {box,rod,part,finish}=batch();
    const board=[0x815237,0x73472f,0x563929,0x87583e,0x683f2a,0x674128,0x9d6d45];
    box(0,-.142,6.65,3.03,.173,3.03,shadow);
    for(let i=0;i<14;i++){
      const z=5.22+i*.217,wide=3.04-.14*max(0,abs(i-6.5)-5);
      box(0,-.023,z,wide,.089,.205,board[(i*3+(i>>1))%board.length]);
      box(0,.019,z-.093,wide-.014,.009,.016,0xa97750);
      for(let k=0;k<3;k++){
        const w=.19+.53*(.5+.5*cos(i*19+k*16));
        const x=1.02*sin(i*22+k*9);
        box(x,.022,z-.054+k*.053,w,.002,.012,k===2?0x9b6843:0x4b2e1e,.02*sin(i+k))
      }
      if(i%3===1){
        const x=.87*cos(i*1.33);
        const knot=new T.RingGeometry(.028,.036,8);
        knot.rotateX(-PI/2);knot.scale(2.71,1,1);
        part(knot,shadow,x,.025,z);
        box(x,.024,z,.084,.003,.021,shadow)
      }
    }
    for(const s of [-1,1]){
      box(1.254*s,.026,6.65,.086,.023,3.05,iron);
      box(1.37*s,.023,6.65,.118,.002,2.85,0x4d3022);
      box(1.277*s,.039,6.65,.009,.006,3.02,rim);
      for(let i=0;i<7;i++)box(1.254*s,.044,5.24+.429*i,.036,.017,.036,brass,PI/4);
      // Forged corners and a small diamond-shaped location mark at the bow.
      box(0,.026,6.65+s*1.5,2.69,.029,.069,iron);
      for(const z of [5.42,7.99])box(s*1.118,.044,z,.083,.022,.56,iron,(z<6?-1:1)*s*PI/4)
    }
    box(0,.037,5.43,.441,.019,.441,brass,PI/4);
    box(0,.05,5.43,.39,.013,.39,verdigris,PI/4);
    for(const s of [-1,1])rod(0,.061,5.275,s*.141,.061,5.46,.022,chine,5);
    rod(0,.06,5.31,0,.06,5.59,.022,chine,5);
    for(const s of [-1,1]){
      box(s*.689,.03,5.297,.267,.014,.066,iron);
      for(const d of [-1,1])box(s*.689+.091*d,.042,5.30,.03,.016,.048,brass)
    }
    return finish(parent,'Oak lift landing')
  }

  function upright(parent,s){
    const {box,rod,finish}=batch(),x=1.355*s,z=7.56,h=s<0?1.98:1.55;
    box(x,.585,z,.229,1.97,.218,heart);
    box(x,h/2,z,.209,h,.206,oak);
    box(x-.078,.89,z+.114,.023,1.712,.012,0xc08243);
    for(const y of [.12,.46,1.08,h-.138]){
      box(x,y,z,.272,.111,.265,iron);
      box(x,y+.059,z,.278,.021,.271,rim);
      box(x,y,z+.145,.047,.047,.03,brass,PI/4)
    }
    // Inclined foot braces, set back from both boarding edges.
    for(const a of [-1,1]){
      rod(x,.076,z+a*.579,x,.79,z,.117,oak,4,.11,.115);
      box(x,.088,z+a*.53,.173,.093,.181,iron);
      box(x,.137,z+a*.53,.058,.018,.062,brass)
    }
    box(x,h,z,.31,.102,.31,iron);
    box(x,h+.061,z,.255,.035,.244,brass);
    if(s<0){
      rod(x+.053,1.83,z+.085,-1.841,1.83,6.775,.127,oak,4,.127,.15);
      rod(x,1.31,z,-1.689,1.818,7.034,.075,heart,4,.075,.076);
      box(-1.792,1.834,6.85,.183,.19,.08,iron,.55);
      box(-1.792,1.934,6.85,.078,.017,.067,brass,.55)
    }
    return finish(parent,s<0?'Lantern upright':'Drive post')
  }

  function windlass(parent){
    const {rod,ring,box,finish}=batch();
    const z=7.78,y=.583;
    rod(-1.44,y,z,1.44,y,z,.095,iron,10);
    for(const s of [-1,1]){
      box(s*1.35,y,7.687,.25,.27,.368,iron);
      box(s*1.35,y,7.873,.104,.123,.031,brass);
      rod(s*.79,y,z,s*.95,y,z,.287,heart,14);
      rod(s*.887,y,z,s*.946,y,z,.32,iron,14);
      ring(s*.905,y,z,.32,.017,brass,'yz');
      // The lifting cables run above the drum on either side, never
      // across the player or the view towards the excavation face.
      rod(s*.728,y,z-.254,s*.728,1.245,z-.254,.036,0xbe8546);
      rod(s*.728,1.245,z-.254,s*1.292,1.46,z-.254,.036,0xcf9654);
      box(s*.732,1.217,z-.239,.089,.097,.102,iron);
      rod(s*.915,y,z,s*1.31,y,z,.117,brass,10);
      for(const x of [1.033,1.214])rod(s*x,y,z,s*(x+.036),y,z,.157,iron,10)
    }
    rod(-.8,y,z,.8,y,z,.239,heart,16);
    // A single continuous helix with alternating rope lay highlights.
    const helix=new T.Curve();
    helix.getPoint=(t,v=new T.Vector3())=>v.set(-.81+1.62*t,y+.232*cos(20*tau*t),z+.232*sin(20*tau*t));
    const rope=new T.TubeGeometry(helix,220,.044,5,false);
    const pos=rope.attributes.position.array;
    // Four wraps on each outer side use tarred line.
    const col=new T.Color();
    const weights=[];
    for(let i=0;i<pos.length;i+=3){
      const x=abs(pos[i]);
      col.setHex(x>.671?0x8b5832:0xc18a4d);
      col.multiplyScalar(.96+.07*cos(175*pos[i]));
      weights.push(col.r,col.g,col.b)
    }
    const motor=finish(parent,'Windlass and braces');
    rope.setAttribute('color',new T.Float32BufferAttribute(weights,3));
    const cable=new T.Mesh(rope,motor.material);
    cable.name='Wound hemp cable';cable.castShadow=cable.receiveShadow=true;
    parent.add(cable);
    return motor
  }

  function gear(parent){
    const {box,rod,ring,finish}=batch(),x=1.351,y=1.736,z=7.56;
    rod(x,.622,z,x,y+.075,z,.069,iron,8);
    rod(x,y-.066,z,x,y+.069,z,.131,brass,10);
    ring(x,y,z,.275,.041,brass,'xz',24);
    ring(x,y+.039,z,.263,.014,chine,'xz',24);
    for(let i=0;i<18;i++){
      const a=i*tau/18,dx=cos(a),dz=sin(a);
      box(x+.323*dx,y,z+.323*dz,.093,.079,.053,brass,-a);
      if(i%3===0)rod(x,y,z,x+dx*.259,y,z+dz*.259,.029,brass,5)
    }
    rod(x,y+.069,z,x,y+.105,z,.073,iron,6);
    box(x-.184,y+.126,z,.426,.055,.068,brass);
    rod(x-.347,y+.103,z,x-.347,y+.319,z,.043,heart,8);
    rod(x-.347,y+.282,z,x-.347,y+.329,z,.047,chine,8);
    return finish(parent,'Bronze handwheel')
  }

  function lamp(parent){
    const g=new T.Group();g.position.set(-1.792,1.774,6.86);parent.add(g);
    const {rod,ring,finish}=batch();
    ring(0,-.049,0,.068,.013,brass,'xy',10);
    rod(0,-.227,0,0,-.095,0,.187,iron,8,.061);
    rod(0,-.25,0,0,-.217,0,.181,brass);
    rod(0,-.516,0,0,-.479,0,.171,brass);
    rod(0,-.565,0,0,-.516,0,.101,iron,8,.169);
    for(let i=0;i<6;i++){
      const a=i*tau/6,x=.137*cos(a),z=.137*sin(a);
      rod(x,-.497,z,x,-.239,z,.013,iron,4)
    }
    const frame=finish(g,'Oil lantern');
    const glass=batch();
    glass.rod(0,-.48,0,0,-.249,0,.119,0xffb33f,8,.126);
    glass.rod(0,-.439,0,0,-.302,0,.127,0xffeea9);
    const core=glass.finish(g,'Amber glass',true);
    const light=new T.PointLight(0xffab57,1.26,5.3,1.75);
    light.position.set(.107,-.31,-.166);g.add(light);
    return {g,light,frame,core}
  }
  // opts.surface: the same lift standing in the open as a pit-head. It gets
  // a head frame for the ropes to hang from and a dark shaft mouth for the
  // car to sink into, in place of the roof and rock floor of the landing.
  function create(group,rock,opts={}){
    const surface=!!opts.surface;
    const base=new T.Group();base.name='Return lift';group.add(base);
    // The oak deck is the car. It hangs on four ropes and leaves through the
    // roof; a stone counterweight beside the drive post runs the other way.
    const car=new T.Group();car.name='Lift car';base.add(car);
    landing(car);
    const lines=[];
    if(!surface){
      const {rod,finish}=batch();
      for(const sx of [-1,1])for(const z of [5.36,7.94])rod(sx*1.2,.04,z,sx*1.2,6.4,z,.026,0xbe8546,5);
      finish(car,'Hoist ropes')
    }
    const weight=new T.Group();weight.name='Counterweight';base.add(weight);
    weight.position.set(surface?1.62:1.93,.3,surface?6.2:7.1);
    {
      const {box,rod,finish}=batch();
      box(0,0,0,.36,.52,.36,0x5d5b5a);
      for(const y of [-.17,.17])box(0,y,0,.4,.06,.4,iron);
      box(0,.29,0,.1,.07,.1,brass);
      if(!surface)rod(0,.3,0,0,6,0,.022,0xbe8546,5);
      finish(weight,'Stone counterweight')
    }
    if(surface){
      const {box,finish}=batch();
      // Four corner posts carry a square frame over the deck.
      for(const sx of [-1,1])for(const z of [5.12,8.18]){
        box(sx*1.62,1.5,z,.2,3.62,.2,oak);
        for(const y of [.14,1.6,3.05])box(sx*1.62,y,z,.25,.1,.25,iron);
        box(sx*1.62,3.11,z,.26,.02,.26,rim)
      }
      for(const z of [5.12,8.18])box(0,3.38,z,3.56,.2,.24,heart);
      for(const sx of [-1,1]){
        box(sx*1.62,3.38,6.65,.24,.2,3.3,heart);
        box(sx*1.2,3.2,6.65,.14,.14,3.2,oak);
        for(const z of [5.36,7.94])box(sx*1.2,3.11,z,.2,.06,.2,brass)
      }
      // A timber kerb around the mouth of the shaft.
      for(const z of [5.0,8.3])box(0,-.14,z,3.56,.3,.22,heart);
      for(const sx of [-1,1])box(sx*1.67,-.14,6.65,.22,.3,3.08,heart);
      finish(base,'Head frame and kerb');
      const mouth=new T.Mesh(new T.BoxGeometry(3.14,.02,3.14),new T.MeshBasicMaterial({color:0x020202}));
      mouth.name='Shaft mouth';mouth.position.set(0,-.245,6.65);base.add(mouth);
      const hemp=new T.MeshStandardMaterial({color:0xbe8546,roughness:.9});
      const strand=()=>{const m=new T.Mesh(new T.CylinderGeometry(.026,.026,1,5),hemp);m.castShadow=true;base.add(m);return m};
      for(const sx of [-1,1])for(const z of [5.36,7.94]){const m=strand();m.position.set(sx*1.2,0,z);lines.push(m)}
      const tether=strand();tether.position.set(1.62,0,6.2);lines.push(tether)
    }
    const stretch=(m,top,low)=>{m.position.y=(top+low)/2;m.scale.y=Math.max(.01,top-low)};
    // The lever stands at the front of the landing, clear of the deck.
    const leverPost=new T.Group();leverPost.name='Lift lever';leverPost.position.set(-1.72,0,5.3);base.add(leverPost);
    const handle=new T.Group();handle.position.y=.32;leverPost.add(handle);
    {
      const a=batch();
      a.box(0,.16,0,.2,.32,.3,iron);a.box(0,.33,0,.24,.03,.34,brass);
      a.finish(leverPost,'Lever quadrant');
      const b=batch();
      b.rod(0,0,0,0,.78,0,.03,iron,6);b.rod(0,.74,0,0,.9,0,.045,oak,6);b.box(0,.91,0,.06,.03,.06,brass);
      b.finish(handle,'Lever handle')
    }
    let throwAt=.5;
    const l=upright(base,-1),r=upright(base,1),drum=windlass(base),wheel=gear(base),lantern=lamp(base);
    let time=0;
    const eye=new T.Vector3(),local=new T.Vector3();
    const fade=(mesh,opacity)=>{
      const m=mesh.material;
      const blend=opacity<.999;
      if(m.transparent!==blend){m.transparent=blend;m.depthWrite=!blend;m.needsUpdate=true}
      m.opacity=opacity
    };
    // motion.car: height of the deck above the landing, or null while the
    // car is at the pit-head. motion.here: the car rests at this landing.
    function update(dt,p,motion={car:0,here:true}){
      time+=dt;
      car.visible=motion.car!=null;
      car.position.y=motion.car||0;
      weight.position.y=motion.weight!=null?motion.weight:.3+.72*(2.6-(motion.car==null?2.6:motion.car));
      if(surface){
        const deck=motion.car==null?-2.4:motion.car;
        for(let i=0;i<4;i++)stretch(lines[i],3.13,deck+.04);
        stretch(lines[4],3.28,weight.position.y+.3)
      }
      throwAt+=((motion.here?-.5:.5)-throwAt)*(1-Math.exp(-dt*9));
      handle.rotation.x=throwAt;
      // The lift and its lantern stay in place however far or deep the
      // miner goes. Only the lantern's own reach limits what it shows.
      base.visible=true;
      lantern.g.rotation.z=.061*sin(time*2.04)+.013*sin(time*2.79);
      lantern.light.intensity=1.23+.083*sin(time*16.03)+.046*sin(time*9.4);
      if(typeof camera==='undefined'||!camera.position)return;
      eye.copy(camera.position);group.worldToLocal(eye);
      const h=eye.y-(p.y+.82);
      function visibility(x,z,y,w){
        local.set(x-p.x,y-p.y-.82,z-p.z);
        const t=h>.001?max(0,local.y/h):0;
        const shift=hypot(local.x-t*(eye.x-p.x),local.z-t*(eye.z-p.z));
        return .13+.87*min(1,max(0,(shift-w)/.39))
      }
      const left=visibility(-1.35,7.56,1.45,.41),right=visibility(1.35,7.56,1.45,.45);
      const glow=visibility(-1.792,6.87,1.4,.39);
      fade(l,left);fade(r,right);fade(wheel,right);
      fade(drum,visibility(max(-1.16,min(p.x,1.16)),7.77,1.03,.45));
      fade(lantern.frame,glow);fade(lantern.core,glow)
    }
    function dispose(){
      group.remove(base);
      const materials=new Set();
      base.traverse(m=>{if(m.isMesh){m.geometry.dispose();materials.add(m.material)}});
      materials.forEach(m=>m.dispose())
    }
    return {update,dispose,lantern:lantern.light}
  }
  return {create}
})();
