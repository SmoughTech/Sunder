// A single landmark grows from an existing roof in each settlement. All
// dimensions below are in metres above the plaza grade. Keep the smoke flue
// on the other side of the ridge, including on regenerated islands.
const Landmarks=(()=>{
  const {PI,sin,cos,abs,hypot}=Math, tau=2*PI;
  const entries=new Map();
  const dark=0x282121, iron=0x3d3835, oak=0x855032, gilt=0xe0a550;
  let active=false;

  function build(p,s){
    const {stone,wood,roof,trim,metal,cloth}=s;
    const lamp={value:0};
    const work=Craft.start(s,lamp);
    const {beam,box,drum,lathe,ports,gallery,spire,polar,masonry}=work;
    const parts=[];
    let height=9,radius=1.64,rotor=null;
    const mount=(model,pos)=>{
      rotor=model.mesh('Moving landmark · '+s.id);
      rotor.position.set(...pos);rotor.position.y-=2.5;
      parts.push(rotor);
    };
    function posts(y,h,r,w,n=8,c=wood){
      for(let i=0;i<n;i++){
        const a=i*tau/n+PI/n;
        const x=r*sin(a),z=r*cos(a);
        box(x,y+h*.5,z,w,h,w,c,a);
        box(x,y+.08,z,w+.09,.16,w+.09,metal,a);
        box(x,y+h-.14,z,w+.11,.18,w+.11,trim,a);
      }
    }
    function lip(y,r,n=8,m=metal){
      lathe(0,0,n,[[y-.24,r*.79],[y-.10,r*.95,wood],[y-.085,r,dark],[y,r,m],
        [y+.025,r*.98,trim],[y+.025,0,wood]],wood,PI/n)
    }
    function needle(x,z,h,b,c){
      lathe(x,z,8,[[h,.055*b],[h+.06*b,.13*b],[h+.18*b,.145*b],
        [h+.24*b,.067*b],[h+.47*b,.068*b],[h+.74*b,0]],c);
    }
    // Hearthwick. A working timber belfry and a big bronze bell, hung
    // clear of both the carved knee braces and the eight-sided tiled cap.
    if(s.id==='town'){
      height=9.53;
      drum(3.55,1.57,1.10,wood,8,0,0,1.19);
      lip(5.17,1.50);
      posts(5.19,1.94,1.22,.155,8);
      for(let i=0;i<8;i++){
        const at=(t,h)=>polar(0,0,1.21,h,(i+t)*tau/8+PI/8);
        for(const d of [-1,1])beam(at(0,6.46),at(.45*d,7.04),.12,oak);
      }
      lip(7.06,1.56,8,trim);
      spire(0,0,7.14,1.77,1.66,8,roof,metal);
      needle(0,0,8.84,1.03,gilt);
      beam([-.94,6.86,0],[.94,6.86,0],.18,wood);
      const bell=Craft.start(s,lamp);
      bell.lathe(0,0,20,[[-1.47,.08],[-1.43,.19],[-1.26,.14],[-1.21,.072],
        [-1.11,.056],[-1.106,.72,dark],[-1.02,.76,gilt],[-.95,.65],
        [-.79,.56],[-.41,.448],[-.34,.475,gilt],[-.27,.437],
        [-.125,.31],[-.122,.11],[-.025,.12]],0xb37a35);
      mount(bell,[0,6.87,0]);
    }
    // Ravenhold. High pointed dormers flank the needle. A split-wing
    // weathercock sits above the last finial.
    if(s.id==='nw'){
      height=11.72;
      masonry(3.48,2.79,1.25,1.15);
      ports(5.41,1.15,.88,.33,8,trim);
      lip(6.38,1.39,8,trim);
      spire(0,0,6.57,1.42,3.98,8,roof,iron);
      for(let i=0;i<4;i++){
        const a=i*PI/2+PI/4;
        const x=1.26*sin(a),z=1.26*cos(a);
        drum(4.39,2.04,.32,stone,8,x,z,.37);
        drum(6.39,.24,.42,trim,8,x,z,.42);
        spire(x,z,6.73,.57,1.88,8,0x29314a,metal);
      }
      needle(0,0,10.41,1,metal);
      const bird=Craft.start(s,lamp);
      bird.drum(-.03,.27,.235,dark,7);
      bird.box(0,.21,.18,.30,.23,.35,iron);
      bird.beam([0,.21,.27],[0,.16,.58],.18,metal,.11,.06);
      for(const d of [-1,1]){
        const wing=(x,y,z)=>[d*x,y,z];
        for(let i=0;i<5;i++){
          const u=i/5;
          bird.beam(wing(.09,.09,.19-u*.36),wing(.75,.30,.29-u*.64),.18,iron,.075);
          bird.beam(wing(.75,.30,.29-u*.64),wing(1.34-.24*u,.58-.17*u,.17-u*.91),.19,0x20212c,.075,.18);
        }
      }
      mount(bird,[0,11.04,0]);
    }
    // Dunmere. Canvas sails are sewn around four timber spars on a
    // slightly inclined axle. Integrate the wind instead of rescaling time.
    if(s.id==='se'){
      height=10.66;radius=2.03;
      lathe(0,0,12,[[3.33,1.44],[5.25,1.23,stone],[7.47,.97,trim]],trim,PI/12,0,.12);
      lip(5.36,1.66,12);gallery(5.39,1.55,.59,12);
      ports(6.47,1.07,.57,.37,6,wood);
      lip(7.39,1.21,12);
      spire(0,0,7.51,1.45,1.55,12,roof,wood);
      const a=Craft.start(s,lamp),hubY=7.15;
      beam([0,hubY-.26,0],[0,hubY,1.77],.28,iron);
      for(let k=0;k<4;k++){
        const A=k*PI/2;
        const pt=(x,y,z)=>[x*cos(A)-y*sin(A),x*sin(A)+y*cos(A),z];
        a.beam(pt(0,.04,0),pt(0,3.28,0),.125,wood,.105,.7);
        a.beam(pt(.25,.82,0),pt(.71,3.12,-.08),.055,oak);
        for(let j=0;j<8;j++){
          const inner=.78+j*.293,out=inner+.276;
          const q=(t,edge)=>pt((.117+.185*t)*edge,t,-.042*edge+.047*sin(3*t));
          const c=(j===1||j===6)?cloth:[0xe1c492,0xf0dfb2,0xdac495][j%3];
          a.face(q(inner,.055),q(inner,1),q(out,1),q(out,.055),c);
          a.beam(pt(-.084,inner,.016),q(inner,1.09),.033,wood);
        }
        a.beam(pt(-.04,3.18,0),pt(.769,3.18,-.06),.061,wood);
      }
      a.beam([0,0,-.15],[0,0,.185],.427,wood);
      a.beam([0,0,.179],[0,0,.27],.22,metal,.22,.87);
      mount(a,[0,hubY,1.71]);rotor.rotation.x=-.17;
    }
    // Kingsreach. A pale stone crown with blue corner turrets and a
    // gilded centre lantern. The parapet is visible from high above.
    if(s.id==='c'){
      height=10.69;
      masonry(3.36,2.97,1.37,1.36);
      ports(5.46,1.35,.86,.46,8,trim,.57);
      lip(6.46,1.73,12,trim);
      for(let j=0;j<16;j++){
        const a=tau*j/16;
        box(1.54*sin(a),6.64,1.54*cos(a),.345,.41,.25,stone,a);
        box(1.54*sin(a),6.86,1.54*cos(a),.37,.08,.28,trim,a);
      }
      drum(6.39,1.16,.88,stone,8);
      ports(7.08,.815,.51,.28,8,metal,1.15);
      spire(0,0,7.71,1.20,2.27,8,roof);
      needle(0,0,10,.96,gilt);
      for(let i=0;i<4;i++){
        const x=i%2?1.04:-1.04,z=i<2?1.04:-1.04;
        drum(4.36,2.96,.42,stone,10,x,z,.467);
        drum(7.19,.16,.509,metal,10,x,z);
        spire(x,z,7.46,.72,1.56,8,roof);
      }
    }
    // Ashkeep. The hearth can be seen between the black ribs even by day.
    if(s.id==='ne'){
      height=9.3;
      masonry(3.37,2.41,1.423,1.17);
      lip(5.81,1.5,8,iron);
      drum(5.83,1.07,1.05,0xc73e14,12,0,0,.93,0,1.47);
      posts(5.8,1.13,1.27,.14,12,iron);
      lathe(0,0,12,[[6.94,1.48],[7.16,1.53,iron],[7.25,1.39,metal],[8.13,.885,stone],
        [8.23,1,iron],[8.43,1.02,metal],[8.49,.73,iron],[8.19,.7,dark]],iron,PI/12,0,.18);
      drum(8.13,.075,.72,0xc13010,16,0,0,.72,0,.74);
      const coals=GX.rng(139);
      for(let j=0;j<48;j++){
        const a=tau*j*.618034,r=.568*Math.sqrt(j/48),h=.07+coals()*.079;
        box(sin(a)*r,8.207+h*.34,cos(a)*r,.118+coals()*.11,h,.142,0x602412,a,1,coals()**3*.73);
      }
      for(let i=-2;i<=2;i++){
        const z=i*.241,l=Math.sqrt(.754*.754-z*z);
        beam([-l,8.426,z],[l,8.426,z],.062,dark,.072);
      }
      for(let i=0;i<8;i++){
        const a=tau*i/8;
        beam(polar(0,0,1.47,7.06,a),polar(0,0,1.01,8.32,a),.16,iron);
        beam(polar(0,0,1.01,8.32,a),polar(0,0,1.35,9.27,a),.21,iron,.24,.06);
      }
    }

    // Westmarch. A stave hall with stacked green gables, carved lintels
    // and a forked antler crest that reads against the roof from above.
    if(s.id==='wm'){
      height=9.85;radius=2.02;
      box(0,5.02,0,2.26,2.22,1.99,wood);
      for(const d of [-1,1]){
        for(let i=-4;i<=4;i++){
          box(i*.246,5.27,d,.19,1.39,.112,i%2?oak:wood);
          box(d*1.14,5.33,i*.224,.12,1.52,.214,i%2?wood:oak);
        }
        box(0,5.01,d*1.036,2.37,.14,.17,trim);
        box(0,5.54,d*1.075,.845,.653,.062,dark);
        for(const u of [-1,0,1])box(.235*u,5.52,d*1.126,.176,.49,.05,0x453322,0,1,.72)
      }
      for(let level=0;level<2;level++){
        const y=level?7.27:5.82,w=level?1.45:1.94,d=level?.86:1.28,h=level?1.16:1.51;
        for(const v of [-1,1]){
          const P=(u,t)=>[u*w*v,y+h*(1-u),t*d];
          work.tri([-w,y,v*d],[w,y,v*d],[0,y+h,v*d],wood);
          beam([0,y,v*(d+.04)],[0,y+h,v*(d+.04)],.118,trim);
          for(let j=0;j<6;j++){
            const l=j/6,r=(j+1)/6;
            work.face(P(l,-1.06),P(l,1.06),P(r,1.06),P(r,-1.06),j%2?roof:0x35513c);
            beam(P(r,-1.06),P(r,1.06),.062,0x24372c);
          }
          for(const sign of [-1,1]){
            beam([0,y+h,v*d*1.08],[sign*w,y,v*d*1.08],.159,oak);
            beam([sign*w,y,v*d*1.08],[sign*w*1.17,y+.28,v*d*1.08],.176,trim,.176,.32);
          }
        }
        beam([0,y+h,-d*1.11],[0,y+h,d*1.11],.185,metal);
      }
      for(const d of [-1,1]){
        const at=(x,y)=>[d*x,y,.967];
        const branch=[[.0,8.32],[.71,8.6],[1.32,8.84],[1.77,9.46],[1.84,9.94]];
        for(let i=1;i<branch.length;i++)beam(at(...branch[i-1]),at(...branch[i]),.23-.031*i,trim,.195-.022*i,i===4?.095:.73);
        for(const [x,y] of [[.61,8.55],[1,8.72],[1.51,9.13]]){
          beam(at(x,y),at(x-.08,y+.38),.147,trim,.14,.8);
          beam(at(x-.08,y+.38),at(x-.29,y+.68),.116,trim,.109,.07);
        }
      }
      needle(0,0,8.52,1.02,metal)
    }
    // Sandhold. A shaded arcade under a ribbed copper dome.
    if(s.id==='ws'){
      height=9.56;
      masonry(3.48,1.57,1.31,1.24);
      lip(5.12,1.57,12);
      drum(5.13,1.19,1.06,0x653321,12);
      ports(5.68,1.04,.87,.34,12,metal,.95);
      posts(5.13,1.14,1.39,.14,12,trim);
      lip(6.43,1.59,12,trim);
      drum(6.46,.31,1.47,cloth,24);
      drum(6.74,.08,1.57,metal,24);
      const rings=[[6.81,1.45],[6.92,1.56],[7.21,1.53],[7.63,1.33],[7.97,1.01],[8.31,.57],[8.59,.235],[8.8,0]];
      lathe(0,0,24,rings,0xc27c32,0,0,.18);
      for(let i=0;i<12;i++){
        const rib=([y,r])=>polar(0,0,r+.014,y,i*tau/12);
        for(let j=1;j<rings.length;j++)beam(rib(rings[j-1]),rib(rings[j]),.061,gilt)
      }
      needle(0,0,8.71,1.25,gilt)
    }
    // Saltmoor. Alternating lime and sea-glass bands, a hooded rotating
    // light and exposed gallery. It glows without changing the light pool.
    if(s.id==='isle'){
      height=10.13;
      for(let j=0;j<5;j++){
        const r=1.26-j*.082;
        drum(3.47+j*.764,.766,r,j%2?cloth:stone,16,0,0,r-.082)
      }
      for(let j=0;j<3;j++){
        const a=j*1.47,r=1.14-.101*j;
        box(sin(a)*r,4.95+.95*j,cos(a)*r,.22,.49,.085,dark,a)
      }
      lip(7.42,1.49,16,trim);gallery(7.42,1.43,.552,16,iron);
      posts(7.47,1.24,.912,.081,8,iron);
      drum(7.46,.19,.904,metal);
      const lens=Craft.start(s,lamp);
      for(let k=0;k<7;k++)lens.drum(7.67+.136*k,.103,.62+.045*cos(k*.9),0xf9b769,12,0,0,.61,0,1.52);
      for(let i=-3;i<=3;i++){
        const a=PI+i*.401;
        lens.box(sin(a)*.713,8.135,cos(a)*.713,.299,.988,.09,i%2?iron:wood,a)
      }
      mount(lens,[0,0,0]);
      spire(0,0,8.94,1.19,.83,12,roof,metal);
      needle(0,0,9.72,.83,metal)
    }
    const main=work.mesh('Landmark · '+p.id);
    main.position.y=-2.5;
    parts.push(main);
    return {height,radius,parts,lamp,rotor};
  }

  function town(p,roots,s){
    if(!s||entries.has(p))return;
    const home=p.id==='town';
    const h=p.houses.find(h=>h.kind===(home?'tavern':'smithy'));
    const cover=Town.roofs.find(r=>r.h===h);
    if(!cover)return;
    const e=build(p,s),sign=sin((h.cx*2.017+h.cz*5.71)*13)>0?1:-1;
    const x=home?0:-sign*.54,z=home?-.812:0;
    Object.assign(e,{cover,x:h.cx+x,z:h.cz+z,opacity:1,t:NaN,angle:.46});
    for(const o of e.parts){
      o.position.x+=x;o.position.z+=z;
      cover.roof.add(o);o.visible=active;
    }
    entries.set(p,e);
  }
  function remove(p){
    const e=entries.get(p);
    if(!e)return;
    for(const o of e.parts){
      o.parent?.remove(o);o.geometry.dispose();o.material.dispose();
    }
    entries.delete(p);
  }
  function enable(on){
    active=!!on;
    for(const e of entries.values()){
      for(const o of e.parts)o.visible=active;
    }
  }
  // The stock house fades up to 4.6 m. Also test the segment from the
  // player's shoulders to the live camera against the taller silhouette.
  function blocked(e,c){
    if(!c?.pos)return false;
    const eye=camera.position,foot=c.pos;
    const dx=eye.x-foot.x,dz=eye.z-foot.z,dy=eye.y-foot.y-1.;
    if(dy<.1)return false;
    const a=clamp((3.33-foot.y-1)/dy,0,1),b=clamp((e.height-foot.y-.73)/dy,0,1);
    const t=clamp(((e.x-foot.x)*dx+(e.z-foot.z)*dz)/Math.max(.01,dx*dx+dz*dz),a,b);
    return hypot(foot.x+t*dx-e.x,foot.z+t*dz-e.z)<e.radius+.43;
  }
  function update(){
    if(!active)return;
    const t=Sea.t(),g=G.camTarget,w=Weather.wind,c=me();
    for(const [p,e] of entries){
      const near=abs(e.x-g.x)<108&&abs(e.z-g.z)<108;
      if(!near){for(const o of e.parts)o.visible=false;e.t=NaN;continue}
      const dt=t-e.t>.5 || t<e.t ? NaN : clamp(t-e.t,0,.1);e.t=t;
      const target=blocked(e,c)?.045:1;
      e.opacity=Number.isFinite(dt)?lerp(e.opacity,target,1-Math.exp(-dt*15)):target;
      if(abs(e.opacity-target)<.005)e.opacity=target;
      const opacity=Math.min(e.opacity,e.cover.fade);
      for(const o of e.parts){
        o.visible=opacity>.06;
        o.material.opacity=opacity;
        o.material.transparent=opacity<.998;
        o.material.depthWrite=opacity>.95;
        o.castShadow=opacity>.64;
      }
      const night=G.night||0;
      e.lamp.value=p.id==='ne'?.76+.132*sin(t*8)+.064*cos(t*17):.043+night*.85;
      const rotor=e.rotor;
      if(!rotor)continue;
      if(p.id==='se'){
        if(Number.isFinite(dt))e.angle+=dt*clamp(.11+w.k*.39,.135,1.09);
        rotor.rotation.z=e.angle;
      }else if(p.id==='nw'){
        rotor.rotation.y=Math.atan2(w.x,w.z)+PI;
      }else if(p.id==='isle'){
        rotor.rotation.y=t*.73;
      }else{
        const hour=timeOfDay(),toll=Math.min(abs(hour-6),abs(hour-18));
        rotor.rotation.z=.43*sin(t*2.73)*(1-ease(toll/.18));
      }
    }
  }
  return {town,remove,enable,update};
})();
