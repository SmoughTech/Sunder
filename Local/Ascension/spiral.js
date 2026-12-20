// Local Galaxy renderer. The spiral is a view of the progression graph.
// Positions here never change node ids, prerequisites, or saved allocations.
function createSunderSpiral(tree,glyphs){
  'use strict';
  const tau=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),pi=Math.PI;
  const base=i=>i*tau/6-pi/2;
  const curl=r=>2.95*(r-.17)/.815;
  /* The disc has real thickness: the arms rise and fall in long waves, and every star floats a little above or below its neighbours. */
  const height=(r,i)=>.085*Math.sin(7*r+i*1.9)*Math.min(1,r*3.2);
  /* Each arm keeps a hint of its own colour, pulled most of the way toward one cool starlight so the whole reads as a galaxy and not a colour wheel. */
  const mix=(a,b,k)=>'#'+[1,3,5].map(j=>Math.round(parseInt(a.substr(j,2),16)*(1-k)+parseInt(b.substr(j,2),16)*k).toString(16).padStart(2,'0')).join('');
  const cloudColors=['#ff6740','#52e6a1','#bc70ff','#459aff','#ffb334','#39cee9'].map(v=>mix(v,'#7f8cc8',.7));
  const inks=['#ff976b','#9df4b8','#da9bff','#88baff','#ffdc83','#85edff'].map(v=>mix(v,'#e4e9ff',.45));
  let seed=72103;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const bell=()=>(random()+random()+random()+random()-2)*.82;
  const plane=(r,a,h)=>({x:r*Math.cos(a),y:r*Math.sin(a),h});
  const paths=new Map(),arms=tree.arms.map((id,i)=>({
    id,i,ink:inks[i],color:cloudColors[i],label:tree.families[id].name.toUpperCase(),
    labelPos:plane(1.093,base(i)+curl(.987),0),
    emblem:new Path2D(glyphs[id]),points:[],links:[]
  }));
  // Keep branch centers ordered inside each arm. Bend paths together, leaving
  // gaps between neighboring arms and a little elevation across each trail.
  for(const s of Object.values(tree.stars)){
    if(s.race)continue;
    const arm=arms[tree.arms.indexOf(s.cls)],i=arm.i;
    const raw=Math.hypot(s.x,s.y),delta=Math.atan2(s.y,s.x)-base(i);
    const offset=Math.atan2(Math.sin(delta),Math.cos(delta));
    const ripple=.014*Math.sin(6*raw+2*i+offset*8)+.005*Math.sin(24*raw+9*offset);
    // Leave space between a focus star and its first skills. Keep the forks
    // evenly spaced in the disc plane, then ease back into the usual scatter.
    const fork=clamp(1-Math.abs(raw-.34)/.16,0,1);
    const gap=!s.branch?0:s.kind==='branch' ? .02 : .08*clamp((.985-raw)/.645,0,1);
    const r=raw+gap+(ripple*Math.min(1,(raw-.16)*3)+bell()*.0016)*(1-fork);
    const a=base(i)+curl(r)+offset*(s.branch ? .62+.26*fork:.78)+(.013*Math.sin(17*r+i)+bell()*.004)*(1-fork);
    const h=(height(r,i)+offset*.018*Math.cos(8*r)+bell()*(s.kind==='minor'||s.kind==='attr' ? .075:.036)*Math.min(1,raw*3.2))*(1-fork);
    const q={s,arm,pos:plane(r,a,h),phase:random()*tau,ink:arm.ink,
      major:['class','branch','keystone','orb'].includes(s.kind)};
    paths.set(s.id,q);arm.points.push(q);
  }
  for(const q of paths.values())for(const id of q.s.links){
    if(id>q.s.id&&paths.has(id))q.arm.links.push([q,paths.get(id)]);
  }
  // Clouds and distant stars are painted once, then moved as layers. Only
  // foreground suns and interactive points need individual projections.
  const surface=(w,h=w)=>{
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv.getContext('2d');
  };
  const stampCache=new Map();
  function stamp(color,star=false){
    const key=color+star;
    if(stampCache.has(key))return stampCache.get(key);
    const c=surface(96),g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,star?'#ffffff':color);
    g.addColorStop(.09,color+(star?'ef':'ec'));
    g.addColorStop(.34,color+(star?'45':'96'));
    g.addColorStop(.65,color+(star?'12':'30'));
    g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(0,0,96,96);
    if(star){
      c.translate(48,48);
      for(let i=0;i<4;i++){
        c.rotate(pi/2);
        c.beginPath();c.moveTo(-1.8,0);c.lineTo(0,47);c.lineTo(1.8,0);
        c.fillStyle=i%2?color+'bb':'#ffffffaa';c.fill();
      }
    }
    stampCache.set(key,c.canvas);return c.canvas;
  }
  function glow(c,img,x,y,r,alpha,ry=r){
    c.globalAlpha=alpha;c.drawImage(img,x-r,y-ry,2*r,2*ry);
  }
  /* Dust and gas with body: soft clouds strung along every arm at all heights, a swollen core, and loose suns above and below the plane.
     Each one is placed in space and drawn where it falls from the current view, so the disc has thickness when it is tilted or turned. */
  const clouds=[],motes=[];
  for(const arm of arms){
    const {i,color,ink}=arm;
    for(let j=0;j<190;j++){
      const t=random()**.8,r=.12+.92*t,a=base(i)+curl(r)+bell()*.09,wd=(.03+.085*t)*.7;
      clouds.push({x:Math.cos(a)*r+bell()*wd,y:Math.sin(a)*r+bell()*wd,h:bell()*(.04+.055*t)+height(r,i),
        s:.05+random()*.12,a:(.03+random()*.05)*(1.05-.5*t),img:stamp(random()<.16?'#dfe4ff':random()<.3?ink:color)});
    }
    /* brighter knots close along the spine of the arm */
    for(let j=0;j<70;j++){
      const r=.14+random()*.86,a=base(i)+curl(r)+bell()*.035;
      clouds.push({x:Math.cos(a)*r,y:Math.sin(a)*r,h:height(r,i)+bell()*.03,s:.018+random()*.035,a:.05+random()*.07,img:stamp(ink)});
    }
  }
  for(let j=0;j<190;j++){
    const r=Math.abs(bell())*.16,a=random()*tau;
    clouds.push({x:Math.cos(a)*r,y:Math.sin(a)*r,h:bell()*.075*Math.max(0,1-r*2.5),s:.04+random()*.08,a:.018+random()*.028,
      img:stamp(j%3===0?'#ffe6c0':j%3===1?'#f3d2ae':'#d9d0f4')});
  }
  for(let i=0;i<1500;i++){
    const arm=arms[i%6],loose=i%4===0,r=.07+random(),a=loose?random()*tau:base(arm.i)+curl(r)+bell()*.3;
    const p=plane(r,a,(loose?0:height(r,arm.i))+bell()*(loose ? .26:.13));
    motes.push({...p,phase:random()*tau,sz:.4+random()**4*1.9,arm,ink:i%5===0?'#f4f1ff':loose?'#cfd8f6':arm.ink});
  }
  let far=[],skySize=0;
  function backdrop(w,h){
    const side=Math.ceil(Math.hypot(w,h))+216;
    if(skySize>=side&&skySize<side*1.55)return;
    skySize=side;
    far=[0,1].map(layer=>{
      const c=surface(side);
      for(let i=0;i<side*side/(layer?1500:550);i++){
        const x=random()*side,y=random()*side,r=.4+random()**4*(layer?1.8:.9);
        c.fillStyle=i%7?'#c7deff':'#ffe1b7';c.globalAlpha=.19+random()*.65;
        c.fillRect(x,y,r,r);
        if(i%31===0)glow(c,stamp('#9fc7ff',true),x,y,3*random()+4,.55);
      }
      return c.canvas;
    });
  }
  function paintSky(c,cam,w,h,t,ox,oy,sc,frame,focused){
    const {spin,tilt,z}=cam;
    backdrop(w,h);
    c.globalAlpha=1;c.fillStyle='#030510';c.fillRect(0,0,w,h);
    const rad=Math.max(w,h);
    glow(c,stamp('#221841'),w*.32,h*.37,rad*.74,.56);
    glow(c,stamp('#112957'),w*.79,h*.68,rad*.66,.52);
    c.globalCompositeOperation='lighter';
    far.forEach((bg,i)=>{
      c.save();
      const k=.03+i*.055;
      c.globalAlpha=.81;
      c.translate(w*.5-78*Math.tanh(cam.x*z*k*4),h*.5-78*Math.tanh(cam.y*z*k*4));
      c.rotate(spin*(.075+i*.19));c.scale(1+.09*Math.log2(Math.max(1,z)),1+.09*Math.log2(Math.max(1,z)));
      c.drawImage(bg,-bg.width/2,-bg.height/2);
      c.restore();
    });
    c.globalCompositeOperation='lighter';
    const haze=Math.min(1,1/Math.pow(z,.7))*(focused ? .55:1);
    for(const q of clouds){
      const a=frame(q),r=q.s*sc*a.k,x=ox+sc*a.x,y=oy+sc*a.y;
      if(x<-r||x>w+r||y<-r||y>h+r)continue;
      glow(c,q.img,x,y,r,Math.min(1,q.a*haze*(.55+.45*a.k)));
    }
    for(const q of motes){
      const a=frame(q);
      const x=ox+sc*a.x,y=oy+sc*a.y;
      if(x<-20||x>w+20||y<-20||y>h+20)continue;
      const r=q.sz*a.k*Math.min(2,Math.sqrt(z)),flicker=.62+.29*Math.sin(q.phase+t*.0016);
      if(r>1.4)glow(c,stamp(q.ink,true),x,y,6*r,flicker*.68);
      c.globalAlpha=flicker;c.fillStyle=q.ink;c.fillRect(x-r*.5,y-r*.5,r,r);
    }
    const core=sc*.147;
    if(ox+core*2>0&&oy+core*2>0&&ox-core*2<w&&oy-core*2<h){
      const fade=Math.min(1,1.06/z)*(focused ? .62:1),breath=.91+.075*Math.sin(.0017*t);
      glow(c,stamp('#e2a27a'),ox,oy,core*1.84,.5*fade,core*1.23);
      glow(c,stamp('#ffde99'),ox,oy,core*.89,.91*fade,core*.63);
      glow(c,stamp('#fff4cb'),ox,oy,core*.45,breath*fade,core*.28);
      glow(c,stamp('#ffe5ad'),ox,oy,core*1.68,breath*.64*fade,core*.048);
      glow(c,stamp('#ffedbd',true),ox,oy,core*.61,breath*fade);
    }
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  }
  // Orthographic projection keeps neighboring stars equally selectable on
  // both sides of the disc. Depth changes light, size and parallax.
  function projection(cam){
    const cs=Math.cos(cam.spin),sn=Math.sin(cam.spin),ct=Math.cos(cam.tilt),st=Math.sin(cam.tilt);
    return p=>{
      const y=p.x*sn+p.y*cs;
      return {x:p.x*cs-p.y*sn,y:y*ct-p.h*st,k:1+(y*st+p.h*ct)*.26};
    };
  }
  function position(s,cam){
    return projection(cam)(paths.get(s.id).pos);
  }
  function size(w,h){
    return Math.max(1,Math.min((w-80)*.497,(h-110)*.658));
  }
  function initial(){return {x:0,y:0,z:1,spin:.24,tilt:.79};}
  function origin(w,h){return {x:w/2,y:h/2-14};}
  function turn(cam,original,spin,tilt){
    const {x,y}=original,a=spin-original.spin,ct=Math.cos(a),sn=Math.sin(a),ry=y/Math.cos(original.tilt);
    cam.spin=spin;cam.tilt=clamp(tilt,.08,1.27);
    cam.x=x*ct-ry*sn;
    cam.y=(x*sn+ry*ct)*Math.cos(cam.tilt);
  }

  function trace(c,x,y,r){
    c.beginPath();c.arc(x,y,r,0,tau);
  }
  function sun(c,x,y,r,n){
    c.beginPath();
    for(let i=0;i<2*n;i++){
      const a=pi*i/n,len=i%2?r*.36:r;
      c.lineTo(x+Math.sin(a)*len,y-Math.cos(a)*len);
    }
    c.closePath();c.fill();
  }
  // Try directly underneath first, then stagger neighbouring names while
  // keeping each star over its own caption. Other skills can label above.
  const below=[0,-.23,.23,-.42,.42].flatMap(dx=>[15,22,29,36,43].map(dy=>({dx,dy})))
    .sort((a,b)=>a.dy-b.dy+65*(Math.abs(a.dx)-Math.abs(b.dx)));
  const either=[{dx:0,dy:18},{dx:0,dy:-18}];
  function paintStars(c,A,w,h,time,ox,oy,sc,frame){
    const {z}=A.camera,overview=z<1.48&&!A.family,own=A.st.own;
    const pulse=.64+.34*Math.sin(.0036*time),mag=Math.sqrt(z);
    const titles=[],visible=A.dots=[],links=[[],[]];
    const focusRadius=clamp(3.3+9.8*(mag-1),3.3,22);
    const family=A.family||A.hoverFamily||A.sel?.cls;
    const detail=A.branch&&A.branch!=='trunk'?A.branch:null;
    for(const arm of arms){
      const active=!family||family===arm.id;
      for(const q of arm.points){
        const p=frame(q.pos),s=q.s;
        q.x=ox+sc*p.x;q.y=oy+sc*p.y;q.k=p.k;
        q.active=active&&(!detail||!s.branch||s.branch===detail);
        q.lit=own.has(s.id);q.highlight=A.sel===s||A.hover?.s===s;
        if(q.x<-28||q.x>w+28||q.y<-28||q.y>h+28)continue;
        q.can=!q.lit&&!A.block(s);
        visible.push(q);
      }
      // Group quiet segments into one stroke per arm. Put acquired and
      // selected paths over the nebula so their direction is always readable.
      c.beginPath();
      for(const edge of arm.links){
        const [a,b]=edge;
        if(a.x<0&&b.x<0||a.x>w&&b.x>w||a.y<0&&b.y<0||a.y>h&&b.y>h)continue;
        if(a.lit&&b.lit)links[1].push(edge);
        else if(a.highlight||b.highlight)links[0].push(edge);
        else if(!detail||a.active&&b.active){c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);}
      }
      c.lineWidth=overview ? .75:1.05;c.globalAlpha=active?(overview ? .16:family ? .64:.31):.07;
      c.strokeStyle=arm.ink;c.stroke();
    }
    for(let i=0;i<2;i++){
      c.beginPath();
      for(const [a,b] of links[i]){c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);}
      c.strokeStyle=i?'#ffd482':'#81ffed';c.globalAlpha=.22;c.lineWidth=5;c.stroke();
      c.globalAlpha=.94;c.lineWidth=1.6;c.stroke();
    }
    visible.sort((a,b)=>a.k-b.k || a.x-b.x);
    c.globalCompositeOperation='lighter';
    for(const q of visible){
      const {x,y,s,k,lit,can,highlight,active,major}=q;
      const tint=lit?'#ffe9a9':can?'#70ffef':q.ink;
      const focus=s.kind==='branch',landmark=focus||s.kind==='class';
      const r=q.radius=focus?focusRadius*k:Math.min(9.5,(s.kind==='class'?5.1:major?2.15:s.kind==='skill'||s.kind==='slot'?1.52:s.kind==='notable'?1.3:.81)*mag*k*(overview?1:1.24));
      const twinkle=.84+.16*Math.sin(time*.0021+q.phase);
      const brightness=(lit||highlight?1:can ? .7+pulse*.3:active?(family ? .98:.73):.24);
      if(lit||can||major||highlight||r>2.7){
        const size=(focus?2.4:lit||highlight?5.3:can?4.2:3.4)*r;
        glow(c,stamp(tint,lit||s.kind==='keystone'||s.kind==='class'),x,y,size,brightness*(lit||highlight ? .87:can ? .68:.5)*twinkle);
      }
      c.globalAlpha=brightness*twinkle;
      c.fillStyle=tint;
      if(focus){
        sun(c,x,y,r*.62,8);
        sun(c,x,y,r,4);
        c.fillStyle='#fff';sun(c,x,y,r*.72,4);
      }else if(s.kind==='keystone')sun(c,x,y,r*1.65,6);
      else if(s.kind==='skill'||s.kind==='slot')sun(c,x,y,r*1.55,4);
      else if(s.kind==='orb'&&r>3){
        trace(c,x,y,r);c.lineWidth=1.15;c.strokeStyle=tint;c.stroke();
        trace(c,x,y,r*.4);c.fill();
      }else{trace(c,x,y,r);c.fill();}
      if(!focus&&r>1.3){
        c.globalAlpha=brightness*(major ? .93:.6);c.fillStyle='#fff';
        trace(c,x,y,r*.45);c.fill();
      }
      const showName=landmark?(!family||family===s.cls):active&&(z>2&&s.kind==='keystone'||z>3.8&&s.kind==='orb'||z>5&&s.kind==='skill'||z>9&&can);
      if(!overview&&(highlight||showName)){
        // A caption must stay under the cursor between hover and click.
        const rank=landmark?(A.sel===s?8:active?7:6):highlight?5:can?4:major?3:lit?2:1;
        titles.push({q,landmark,rank});
      }
    }
    c.globalCompositeOperation='source-over';
    for(const q of visible){
      const rootStar=q.s.kind==='class';
      if(!q.highlight&&!q.lit&&!q.can&&!rootStar)continue;
      const {x,y,s}=q,rr=q.radius+2.35;
      if(rootStar){
        const radius=clamp(9.7*mag*q.k,7,20);
        c.save();c.translate(x,y);
        c.globalAlpha=q.active||q.highlight||q.lit?1:.64;
        c.strokeStyle=q.lit?'#ffdb8b':q.arm.ink;c.lineWidth=1.25;
        c.fillStyle='#0a1021';trace(c,0,0,radius);c.fill();c.stroke();
        if(q.can||q.lit||q.highlight){
          c.strokeStyle=q.lit?'#ffda88':q.can?'#7cfbe4':'#f9ecc5';c.lineWidth=1;
          trace(c,0,0,radius+(q.highlight?5:2.3));c.stroke();
        }
        c.scale(radius/20,radius/20);c.translate(-16,-16);
        c.lineWidth=2.4;c.lineJoin='round';c.lineCap='round';
        c.strokeStyle=q.lit?'#ffda88':q.arm.ink;c.stroke(q.arm.emblem);
        c.restore();q.radius=radius;continue;
      }
      c.globalAlpha=q.highlight?1:q.lit ? .9:q.active ? .58+.4*pulse:.32;
      c.lineWidth=3;c.strokeStyle='#071123bb';trace(c,x,y,rr);c.stroke();
      c.lineWidth=q.highlight?1.5:1.1;
      c.strokeStyle=q.lit?'#ffd88a':q.can?'#75ffe9':'#fff2ca';
      trace(c,x,y,rr);c.stroke();
      if(q.highlight){
        c.globalAlpha=.84;
        c.strokeStyle='#ffedbc';c.lineWidth=1;
        for(let j=0;j<4;j++){
          const a=j*pi/2+time*.0004;
          c.beginPath();c.arc(x,y,rr+5,a,a+1.03);c.stroke();
        }
      }
    }
    c.globalAlpha=1;
    A.labels=[];
    if(overview){
      const wide=w>650;
      c.textBaseline='middle';c.textAlign='center';
      c.font=(wide?'bold 13px':'bold 11px')+' Georgia';
      c.letterSpacing=wide?'1.8px':'1px';
      for(const arm of arms){
        const p=frame(arm.labelPos),len=c.measureText(arm.label).width+22;
        const x=clamp(ox+p.x*sc,len*.5+6,w-len*.5-6),y=clamp(oy+p.y*sc,18,h-63);
        if(ox+p.x*sc<-36||ox+p.x*sc>w+36||oy+p.y*sc<-30||oy+p.y*sc>h+25)continue;
        const hot=A.hoverFamily===arm.id;
        glow(c,stamp('#03050f'),x,y,len*.98,.98,28);
        c.globalAlpha=family&&!hot&&family!==arm.id ? .62:1;
        c.fillStyle=hot?'#ffefd3':arm.ink;
        c.shadowColor='#000';c.shadowBlur=4;c.fillText(arm.label,x,y);
        c.shadowBlur=0;
        const dx=len*.22;
        c.lineWidth=.75;c.strokeStyle=c.fillStyle;c.beginPath();
        c.moveTo(x-dx,y+12);c.lineTo(x-5,y+12);c.moveTo(x+5,y+12);c.lineTo(x+dx,y+12);c.stroke();
        sun(c,x,y+12,hot?5:3,4);
        A.labels.push({x,y:y+3,w:len,family:arm.id});
      }
      c.letterSpacing='0px';
    }else{
      c.textAlign='center';c.textBaseline='middle';
      const titleFont='bold '+Math.round(clamp(11+2*mag,13,19))+'px Georgia';
      const taken=[];
      for(const {q,landmark} of titles.sort((a,b)=>b.rank-a.rank)){
        const text=q.s.kind==='orb'?'Orb  '+['','I','II','III','IV','V'][q.s.tier]:q.s.name;
        c.font=landmark?titleFont:'13px "Segoe UI"';
        const len=c.measureText(text).width+(landmark?10:16);
        for(const {dx,dy} of landmark?below:either){
          const x=clamp(q.x+dx*len,len/2+4,w-len/2-4);
          const y=q.y+Math.sign(dy)*q.radius+dy;
          if(y<12||y>h-39||taken.some(v=>Math.abs(v.x-x)<(len+v.w)*.5&&Math.abs(v.y-y)<24))continue;
          if(visible.some(v=>q!==v&&Math.abs(v.x-x)<len*.5+(landmark?v.radius:2)&&Math.abs(v.y-y)<v.radius+12))continue;
          c.globalAlpha=q.active||q.highlight||q.lit?1:.68;
          if(landmark){
            c.lineJoin='round';c.lineWidth=4;c.strokeStyle='#050918ec';c.strokeText(text,x,y);
            c.shadowColor='#020312';c.shadowBlur=5;
          }else{
            c.fillStyle='#060916df';c.fillRect(x-len/2,y-10,len,20);
          }
          c.fillStyle=q.highlight||q.lit?'#ffe4a9':q.can?'#90ffec':q.ink;c.fillText(text,x,y);
          c.shadowBlur=0;
          taken.push({x,y,w:len,s:q.s});break;
        }
      }
      A.labels.push(...taken);
    }
    c.globalAlpha=1;
    // The core opens the character's own constellation. The 17 heritage
    // stars continue to use their distinct silhouettes on the Heritage tab.
    if(ox>-45&&ox<w+45&&oy>-45&&oy<h+45){
      const r=clamp(sc*.048,8,33),hot=A.hover?.race;
      c.strokeStyle=hot?'#ffffff':'#ffe6b9';c.lineWidth=hot?1.5:.9;
      c.fillStyle='#130f25';trace(c,ox,oy,r*.77);c.fill();c.stroke();
      c.fillStyle='#fff2c9';sun(c,ox,oy,r*.72,4);
      c.globalAlpha=.8;trace(c,ox,oy,r);c.stroke();
      c.globalAlpha=1;A.labels.push({x:ox,y:oy,w:r*1.9,race:true});
    }
  }
  function draw(c,A,w,h,t){
    const cam=A.camera||initial(),frame=projection(cam),center=origin(w,h);
    const scale=A.scale=size(w,h)*cam.z,ox=center.x-cam.x*scale,oy=center.y-cam.y*scale;
    c.save();
    paintSky(c,cam,w,h,t,ox,oy,scale,frame,!!A.family);
    paintStars(c,A,w,h,t,ox,oy,scale,frame);
    c.restore();
  }
  return {initial,origin,position,size,turn,draw};
}

