'use strict';
// Lower gear follows the wearer's actual leg bones. The same material recipe is
// used for a human greave, a centaur's cannon guard and a serpent's lamellae.
window.LowerGear=(()=>{
 const T=THREE,{sin,cos,PI,min,max,pow,abs}=Math,tau=2*PI;
 const {paint,patch,ball,merge,curve,star}=Celestial;
 const {loft,band,path,pin,leaf,cone}=HDKit;
 const sat=x=>min(1,max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
 const group=(parent,entry)=>{const p=new T.Group();p.name=entry.name;parent.add(p);return p};
 const base=m=>m.id==='frogfolk'?'frog':Wardrobe.base(m.id);
 function palette(slot,id){
  if(!id)return null;
  const e=Slots.info(slot,id),o=e.owner||'',metal=!!e.metal||['sabatons','greaves','chitin_greaves','signature'].includes(e.kind);
  const hide=e.kind==='boots'||e.kind==='sandals'||e.kind==='pants_leather';
  const mat=(c,r=.41,v=.06,s=1)=>{const m=paint(c,r,v);m.side=T.DoubleSide;m.color.multiplyScalar(s);return m};
  const main=Wardrobe.cloth?Wardrobe.cloth(e.color,metal?'steel':'linen',metal?.328:hide?.645:.921,metal?.737:.018):mat(e.color);
  const shadow=main.clone();shadow.color.multiplyScalar(metal?.47:.669);
  const trim=mat(e.trim,metal?.297:.696,metal?.744:.045);
  const rim=metal?mat(0xd9dedc,.292,.827):trim;
  const accent=mat(e.accent,.451,metal?.311:.035),leather=mat(0x39251e,.68),stud=metal?rim:mat(0xdfbf84,.62);
  const thorn=['orc','werewolf','wolf-form','troglodyte','undead'].includes(o),wing=['elf','vampire','centaur','frog'].includes(o);
  const chitin=e.kind==='chitin_greaves'||o==='arachnid'||o==='reptilian'||o==='gorgon';
  return {...e,o,alloy:e.metal,metal,main,shadow,trim,rim,accent,leather,stud,thorn,wing,chitin,rag:e.kind==='rags'}
 }
 const sweep=(p,m,f,y0,y1,d=0,n=24,h=9)=>patch(p,m,n,h,(u,t)=>f(u*tau,mix(y0,y1,t),d),true);
 const hem=(p,m,fn,t,w=.003,n=30)=>path(p,m,u=>fn(u,t,.002),w,n,5);
 const stitches=(p,m,fn,n=19)=>{for(let i=0;i<n;i++)path(p,m,u=>fn((i+.09+.53*u)/n),.00155,3,4)};
 // Profiles in local segment space. +Y follows the bone, +Z points towards
 // the front of the knee. The frog and Rat King have asymmetrical haunches.
 function shape(m,side,thigh){
  const b=base(m),s=side==='L'?-1:1,classic=!Wardrobe.hd(m.id);
  if(b==='rat-king')return loft(thigh?
    [[-.1,.108,.119],[0,.176,.215],[.065,.189,.235],[.149,.172,.213],[.264,.129,.155],[.325,.115,.14]]:
    [[-.03,.11,.11],[.044,.109,.094],[.132,.092,.082],[.224,.074,.066],[.267,.07,.067]]);
  if(b==='frog'&&!classic)return loft(thigh?
    [[-.046,.04,.05],[.021,.106,.117,0,.005*s],[.113,.108,.128,.003,.01*s],[.195,.103,.115,.006,.009*s],[.286,.081,.092,.01],[.389,.069,.077,.005],[.436,.064,.071]]:
    [[-.048,.061,.06],[.021,.075,.081,-.013],[.118,.078,.09,-.024,.004*s],[.194,.065,.079,-.026],[.297,.052,.06,-.016],[.404,.048,.055]]);
  const factor=b==='undead'&&!classic?.83:b==='elf'?.958:b==='wolf-form'?1.09:1;
  const f=loft(thigh?
    [[-.04,.083,.084],[.014,.097,.099],[.11,.102,.107,-.006],[.21,.094,.101,-.008],[.34,.083,.089],[.423,.078,.084]]:
    [[-.047,.076,.079],[.01,.083,.084],[.122,.081,.086,-.014],[.22,.074,.079,-.012],[.333,.062,.07,-.006],[.411,.056,.063]]);
  return (a,y,d=0)=>{let v=f(a,y);const extra=classic?.008:0;
   return [v[0]*factor+sin(a)*(extra+d),y,v[2]*factor+cos(a)*(extra+d)]}
 }
 function greave(m,k,side,thigh){
  const b=base(m),rat=b==='rat-king',s=side==='L'?-1:1;
  const p=group(m.c.segs[(thigh?'thigh':'shin')+side],k);
  if(rat&&!thigh){
   // A rat knee is aimed from +Y straight down by the underlying rig. Its
   // otherwise free roll must not turn the poleyn into the back of the knee.
   const dir=new T.Vector3(),down=new T.Vector3(0,-1,0),turn=new T.Quaternion(),flip=new T.Quaternion(0,0,1,0);
   m.lowerUpdates.push(()=>{
    const q=p.parent.quaternion;dir.set(0,1,0).applyQuaternion(q);
    turn.setFromUnitVectors(down,dir);
    p.quaternion.copy(q).invert().multiply(turn).multiply(flip)
   })
  }
  const L=rat?(thigh?.291:.27):.41,form=shape(m,side,thigh),f=(a,t,d=0)=>form(a,t*L,d);
  const {o,metal,rag,main,shadow,trim,rim,accent,stud,leather,kind}=k;
  if(!metal){
   const skirt=kind==='kilt';
   if(thigh||!skirt&&!rag){
    const y0=thigh?-.028:-.012;
    const cloth=(u,t,d=0)=>{
      const a=tau*u,edge=rag?.721+.057*sin(a*5)+.019*sin(a*17)+.042*sin(a):skirt?.917+.036*cos(a*3):thigh?.986:.911;
      const ruch=.011*pow(sin(t*PI),2)*(.6+.37*sin(7*a+.76*t))+.003*cos(t*PI*5+.646*cos(a));
      const flute=skirt?.031*t+.011*t*sin(12*a):0;
      return f(a,mix(y0,edge,t),.002+ruch+flute+d)
    };
    patch(p,main,rag||skirt?56:31,16,cloth,true);
    hem(p,shadow,cloth,.986,.0045,rag||skirt?65:32);
    if(skirt){
     for(let j=0;j<16;j++){
      const stripe=(u,t)=>cloth((j+.32*u)/16,t,.002);
      patch(p,j%4?shadow:accent,3,9,stripe)
     }
     for(const v of [.4,.7,.86,.939])patch(p,v>.71?trim:shadow,48,2,(u,t)=>cloth(u,v+.027*t,.004),true)
    }else{
     path(p,shadow,t=>cloth(.25*s,t,.002),.0039,24);
     stitches(p,stud,t=>cloth(.25*s+.012,t,.004),16);
     if(thigh&&rag){
      const patchAt=(u,t,d=0)=>cloth(.09*s+.105*(u-.5)-.021*t,.457+.343*t+.042*u,.004+d);
      patch(p,shadow,10,7,patchAt);
      for(const a of [.052,.948]){stitches(p,trim,u=>patchAt(u,a,.003),5);stitches(p,trim,t=>patchAt(a,t,.003),6)}
      for(let i=0;i<13;i++){const v=cloth(i/13,1);curve(p,i%2?trim:shadow,[v,[v[0]-.003,v[1]+.013,v[2]],[v[0]+.004,v[1]+.022+.018*sin(i*3.7),v[2]-.003]],.0017,4,4)}
     }
     if(kind==='pants_leather'){
      for(const v of thigh?[.32,.477]:[.49,.757]){
       band(p,shadow,form,v*L,.028,.014,a=>.019*cos(a+.27*s));
       pin(p,stud,f(.53*s,v+.034,.02),.006)
      }
     }
    }
   }
   if(!thigh){
    if(rag||skirt){
     for(let j=0;j<4;j++){
      const wrap=(u,t)=>f(u*tau,.47+.101*j+.142*t+.058*cos(u*tau+j),.006+.002*j+.003*sin(t*PI));
      patch(p,j%2?shadow:main,24,4,wrap,true);hem(p,trim,wrap,.94,.00195,24)
     }
    }else{
     ball(p,main,[0,.002,0],[.082,.079,.083],14);
     band(p,shadow,form,L*.89,.039,.009,a=>.012*cos(a))
    }
   }
   merge(p);return
  }
  if(thigh){
   sweep(p,shadow,f,-.019,.991,.003);
   ball(p,shadow,[0,L*.96,0],rat?[.131,.12,.15]:[.082,.076,.084],14);
   for(const j of [.204,.597])band(p,leather,form,j*L,.033,.008,a=>.017*sin(a));
   const count=k.chitin?4:rat?3:2;
   for(let j=0;j<count;j++){
    const t0=rat?.112:.241;
    const segment=(u,t,d=0)=>{
     const a=(u-.5)*4.544+s*.39;
     const v=t0+(j+.21+1.44*t)*(.67-t0)/count+.052*t*cos(a)-.025*cos(a*2);
     return f(a,v,.011+(count-j)*.002+.009*sin(PI*t)+d)
    };
    patch(p,j%2?shadow:main,20,7,segment);
    hem(p,trim,segment,.958);
    for(const a of [.074,.92])pin(p,stud,segment(a,.714,.004),.0053)
   }
  }else{
   // Keep the knee boss on the shin so it folds over the upper plate.
   const R=rat?.147:.091;
   ball(p,shadow,[0,.009,0],[R,R*.96,R*1.02],15);
   const cap=(u,t,d=0)=>{
    const a=(u-.5)*3.837,delta=(t-.5)*2.598;
    const r=(R+.013+(rat?.011:0)+d)*cos(delta);
    return [r*sin(a),.009+R*sin(delta)+.028*sin(delta)*cos(a)**4,r*cos(a)+.013]
   };
   patch(p,main,20,10,cap);
   for(let v of [.133,.838])hem(p,trim,cap,v,.0036,21);
   for(const dir of [-1,1]){
    path(p,rim,t=>cap(.51+dir*(.061+.306*t),.393-.116*sin(t*PI),.002),.0023,12);
    path(p,trim,t=>cap(.51+dir*(.071+.281*t),.417+.173*t,.003),.0026,12)
   }
   for(let u of [.068,.932])pin(p,stud,cap(u,.48,.004),.0082);
   const plate=(u,t,d=0)=>{
    const a=tau*u,top=rat?.271:.184;
    return f(a,mix(top-.095*cos(a),.909-.052*cos(a),t),.008+.006*sin(t*PI)+d)
   };
   patch(p,shadow,26,9,plate,true);
   for(let v of [.051,.928])hem(p,trim,plate,v,.0043);
   const guard=(u,t,d=0)=>{
     const x=u-.5,a=x*(.364+.102*t);
     return plate(a,.047+.903*t-.079*abs(x),.008+.009*sin(u*PI)+.009*pow(sin(u*PI),12)*sin(t*PI)+d)
   };
   patch(p,main,19,11,guard);
   for(let v of [.057,.934])hem(p,trim,guard,v,.0033,18);
   for(let v of [.039,.961])path(p,rim,t=>guard(v,t,.002),.00267,15);
   path(p,rim,t=>guard(.5,t,.001),.0047,13);
   for(const dir of [-1,1]){
    path(p,trim,t=>guard(.5+dir*(.025+.295*pow(1-t,2)),.169+.631*t,.002),.0027,18);
    path(p,rim,t=>guard(.5+dir*(.054+.214*pow(1-t,2)),.267+.453*t,.002),.00171,12);
    pin(p,trim,guard(.5+.202*dir,.154,.006),.0051)
   }
   for(const v of [.207,.811]){
    const tab=(u,t,d=0)=>plate(.246+.508*u,v+.081*t+.012*sin(PI*u),.004+d);
    patch(p,leather,14,3,tab);hem(p,trim,tab,.087,.0024,14);
    for(const u of [.046,.954])pin(p,stud,tab(u,.473,.002),.0045)
   }
   const jewel=cap(.5,.506,.006);
   if(o||k.alloy==='star'){
    if(k.wing){
     for(const sign of [-1,1])for(let j=0;j<3;j++){
      const pt=guard(.5+sign*(.372-.078*j),.36-.127*j,.008);
      leaf(p,j%2?trim:accent,guard(.5+sign*.026,.56-.113*j,.008),pt,.012,[sign*.44,0,.97],.01)
     }
    }
    if(k.thorn){
     for(let j=0;j<3;j++){
      const a=s*.167,t=.189+.174*j;
      cone(p,o==='orc'?stud:trim,plate(a,t,.003),plate(a,t-.115,.057-.009*j),.015,.0004,7)
     }
    }
    if(k.chitin){
     for(let j=0;j<4;j++){
      const lam=(u,t,d=0)=>guard(u,.086+j*.183+t*.144+.086*sin(u*PI),.006+.005*sin(t*PI)+d);
      patch(p,j%2?main:accent,12,5,lam);hem(p,trim,lam,.969,.0025,12)
     }
    }
    if(!k.thorn&&!k.chitin)star(p,trim,jewel,.041,o==='dwarf'?.69:.51,.004,o==='human'||k.alloy==='star'?8:6);
    else ball(p,trim,jewel,[.027,.028,.009],11);
    ball(p,accent,[jewel[0],jewel[1],jewel[2]+.006],[.013,.017,.009],11)
   }else for(let u of [.16,.84])for(let v of [.121,.846])pin(p,stud,guard(u,v,.004),.005);
  }
  merge(p)
 }
 // Build shoes along the actual toe vector. Hoof, claw and webbed variants
 // leave the gripping portion exposed. All profiles meet the original sole.
 function shoe(m,k,side){
  const b=base(m),c=m.c,limb=c.segs['foot'+side],hd=Wardrobe.hd(m.id);
  const frog=b==='frog',rat=b==='rat-king',wild=rat||frog||b==='wolf-form'||b==='reptilian'||hd&&(b==='giant'||b==='troglodyte');
  const {kind,metal,rag,main,shadow,trim,rim,accent,stud,leather}=k;
  const sandals=kind==='sandals',wrap=rag||kind==='fiber_wraps',boots=kind==='boots';
  if(!wild&&!sandals&&!wrap)for(const child of limb.children)child.visible=false;
  const p=group(limb,k),sign=side==='L'?-1:1;
  if(rat)p.rotation.set(-PI/2,0,PI);
  const floor=rat?()=>-.064:!hd?y=>-.075:b==='halfling'?y=>-.0646+.341*y:y=>frog?-.056+.292*y:(-.074+.285*y*c.body.foot)*c.sc/limb.scale.z;
  const L=rat?.214:!hd?.17:wild?.167:.215,heel=rat?-.142:hd?-.078:-.061;
  const open=wrap||sandals;
  const r=rat?.106:frog?(open?.058:.068):!hd?.061:b==='undead'?.079:open?.065:.076;
  const z=rat?.16:frog?.1:hd?.117:.104;
  const profile=loft([[-1,.06,.36],[ -.901,.633,.71],[-.485,.929,.986],[0,.929,1],[.221,.866,.793],[.45,.964,.642],[.687,1.057,.586],[.825,1.013,.483],[.964,.665,.373],[1,.012,.247]]);
  const toe=wild?.724:1;
  function form(a,t,d=0){
    const y=t<0?-heel*t:t*L,h=profile(PI/4,t),w=h[0]*1.414,H=h[2]*1.414*z;
    const sn=sin(a),cs=cos(a),x=Math.sign(sn)*pow(abs(sn),.784),q=Math.sign(cs)*pow(abs(cs),.706);
    const shrink=wild?1:sat((1-t)/.048);
    const width=(r*w+d*shrink)*(1+.013*cos(PI*t));
    const bottom=floor(y)+.003+max(0,t-.66)**2*.037;
    return [x*width,y,bottom+H*.5+(H*.5+d*shrink)*q]
  }
  if(!wrap&&!sandals){
    // Quarter, vamp and inset toe. The open variant follows the metatarsals.
    sweep(p,metal?leather:main,form,-.99,toe,.002,28,16);
    const sole=(u,t,d=0)=>{
      const v=mix(-.99,toe,t),a=.5*PI+PI*u;
      const pt=form(a,v,.003+d),height=floor(pt[1]);
      pt[2]=height+.013+.011*cos(PI*2*u)*sat((1-v)/.08)+.004*max(0,v-.71);
      return pt
    };
    patch(p,shadow,19,22,sole);
    for(const t of [.001,.999])path(p,metal?trim:leather,u=>sole(t,u,.002),.0028,25);
    const strap=(u,t,d=0)=>form((u-.5)*3.197,.018+.266*t+.136*sin(PI*u),.006+d);
    patch(p,metal?shadow:leather,18,6,strap);
    hem(p,trim,strap,.047,.0027,17);
    const start=metal?.208:.525,end=wild?.758:.991,plates=metal?(k.chitin?4:3):1;
    for(let j=0;j<plates;j++){
      const cap=(u,t,d=0)=>{
        const x=u-.5,a=x*3.109,low=start+(end-start)*j/plates;
        const y=mix(low-.068*cos(a),start+(end-start)*(j+1)/plates+.009,t);
        const pt=form(a,y,(metal?.008:.004)+d+(plates-1-j)*.0016+.004*sin(t*PI));
        if(!wild&&j===plates-1){
          const v=sat((y-.823)/.177);
          pt[1]+=.009*v*v;
          pt[2]+=.003*v*cos(a)
        }
        return pt
      };
      patch(p,j%2?shadow:main,21,j===plates-1?11:6,cap);
      hem(p,metal?trim:shadow,cap,!wild&&j===plates-1?.619:.933,.0029,22);
      if(metal)for(const x of [.071,.929])pin(p,stud,cap(x,.574,.003),.0039)
    }
    if(boots)for(let j=0;j<4;j++){
      const t=-.21+.117*j;
      path(p,trim,u=>form((u-.5)*.95,t+.091*u,.012),.0029,9)
    }
    if(metal&&k.o){
      for(let i=-1;i<=1;i++)leaf(p,i===0?trim:accent,form(i*.117,.13,.022),form(i*.464,.54-.085*abs(i),.02),.011,[i*.286,0,1],.004);
    }
  }else{
    const bands=sandals?2:rag?4:5;
    for(let i=0;i<bands;i++){
      const a=sandals?(i===1?.561:.175):-.21+i*(rag?.188:.17);
      const strip=(u,t,d=0)=>{
        const rad=(u-.5)*4.046;
        const pt=form(rad,a+t*(sandals?.153:.223)+(i%2?1:-1)*(.139*sin(rad)),.003+d+.001*i);
        const y=pt[1],h=floor(y);
        const reach=sat(y/.158),clamp=sat(1.056-.33*reach);
        if(frog){pt[0]*=1+.236*reach;pt[2]=h+(pt[2]-h)*clamp}
        if(b==='halfling')pt[0]*=.946;
        const side=pow(abs((u-.5)*2),3);
        if(!sandals){
          pt[0]*=1-.253*side;
          pt[2]=max(h+.009,pt[2]-.007*side)
        }else pt[2]=mix(pt[2],h+.011,side);
        return pt
      };
      patch(p,i%2?shadow:main,24,5,strip);
      hem(p,sandals?trim:accent,strip,.91,.0022,24);
      if(sandals)pin(p,trim,strip(.465,.58,.005),.0072)
    }
    if(sandals){
      const footbed=(u,t)=>{
        const a=tau*u,v=-.989+(wild?.869:1)*1.984*t;
        const vtx=form(a,v,.009);vtx[2]=floor(vtx[1])+.009+.009*cos(a);return vtx
      };
      patch(p,shadow,19,19,footbed,true)
    }
  }
  // Let the cuff rotate with the ankle while the shin armor bends separately.
  const radius=rat?.096:!hd?.064:frog?.051:.066;
  const tube=boots?.056:wrap?.018:metal?.037:.003;
  const width=rat?.077:frog?.041:b==='undead'?.031:.052;
  const collar=(u,t,d=0)=>{
    const a=tau*u,q=mix(radius+.003,radius-.001,t)+d+.004*sin(t*PI);
    const y=q*cos(a)*1.078-.009*t;
    return [q*sin(a),y,floor(y)+z*(.427+.652*t)+tube*t-.011*cos(a)*t]
  };
  patch(p,wrap?main:sandals?leather:shadow,26,7,collar,true,true);
  patch(p,leather,26,3,(u,t)=>collar(u,1,-(radius-width+.018)*t),true);
  if(!wrap&&!sandals)patch(p,main,26,4,(u,t)=>collar(u,.642+.144*t,.002),true,true);
  hem(p,wrap?accent:trim,collar,.913,.0037);
  if(!wrap){
   for(let j=0;j<5;j++)pin(p,metal?rim:trim,collar(j/5,.57,.002),.0054);
   ball(p,trim,collar(.25*sign,.53,.006),[.006,.021,.02],8);
   ball(p,accent,collar(.25*sign,.53,.011),[.005,.012,.013],8)
  }
  merge(p)
 }
 // Front and back aprons bridge the pleated halves. The edges hang from
 // the two articulated thighs so the tartan opens naturally in a long stride.
 function bridge(m,k){
  const rat=m.id==='rat-king',group3=group(m.root,k),s=m.c.segs;
  const edges=[s.thighR,s.thighL],length=rat?.291:.41;
  for(const sign of [1,-1]){
   const at=(u,t,d=0)=>[u,t,d];
   patch(group3,k.main,24,12,at);
   for(let j=1;j<12;j++)patch(group3,j%3?k.shadow:k.accent,2,12,(u,t)=>at((j-.24+u*.48)/12,t,.0018));
   for(const v of [.293,.57,.838,.926]){
    patch(group3,v>.7?k.trim:k.shadow,24,2,(u,t)=>at(u,v+t*.027,.0039))
   }
   for(const v of [.015,.954])patch(group3,k.shadow,2,12,(u,t)=>at(v+u*.031,t,.002));
   // Behind the knees the cloth needs slightly less room.
   for(const mesh of group3.children)if(!mesh.userData.kilt){mesh.userData.kilt=true;mesh.scale.z=sign;mesh.position.z=sign*.012}
  }
  merge(group3);
  const work=group3.children.map(mesh=>{
    mesh.frustumCulled=false;
    const g=mesh.geometry,attr=g.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);g.attributes.normal.setUsage(T.DynamicDrawUsage);
    const rest=attr.array.slice();
    return {g,attr,rest}
  });
  const a=new T.Vector3(),b=new T.Vector3(),pt=new T.Vector3();
  const origin=[new T.Matrix4(),new T.Matrix4()];
  m.lowerUpdates.push(()=>{
   edges.forEach((bone,i)=>{bone.updateMatrix();origin[i].copy(bone.matrix)});
   for(const {g,attr,rest} of work){
    for(let j=0,i=0;j<attr.count;j++,i+=3){
      const u=rest[i],v=rest[i+1],d=rest[i+2],sign=Math.sign(d);
      const y=length*(.022+.91*v),r=rat?.208-.057*v:.117-.024*v;
      const z=sign*(r+.003+.008*sin(24*PI*u)*v)+d;
      const x=(.017+.022*v)*(rat?2:1);
      a.set(x,y,z).applyMatrix4(origin[0]);b.set(-x,y,z).applyMatrix4(origin[1]);
      if(rat){
       const w=edges[0].position,other=edges[1].position,f=length*v*.95;
       a.set(w.x-.076,w.y-f,w.z+z);b.set(other.x+.076,other.y-f,other.z+z)
      }
      pt.lerpVectors(a,b,u);
      pt.z+=sign*(rat?.151:.022)*sin(PI*u);pt.y-=(rat?.069:.012)*sin(PI*u)*v;
      attr.setXYZ(j,pt.x,pt.y,pt.z)
    }
    attr.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
   }
  })
 }
 // Serpent fittings and spirit cuffs use the moving skin as their binding
 // surface. Each vertex stores its four neighbouring samples and relief.
 // Position and shading then follow the live coil or the Djinn's wake.
 function bind(m,k,feet,updates){
   const spirit=m.id==='djinn',host=spirit?m.tail:m.root;
   const shell=spirit?host.children.find(o=>o.material?.uniforms?.shell?.value===0):m.coil.body;
   if(!shell)return;
   const attrs=shell.geometry.attributes,src=attrs.position.array,norm=attrs.normal.array;
   const cols=spirit?65:41,wrap=cols-1;
   const p=group(host,k),start=spirit?(feet?62:22):(feet?146:6),end=spirit?(feet?76:41):(feet?165:25);
   const {kind,metal,main,shadow,trim,accent,rag}=k;
   const offset=spirit?(feet?.011:.019):.006;
   function sheet(mat,at,n=32,r=6,loop=true){
     patch(p,mat,n,r,at,loop,!spirit)
   }
   const rows=metal?(k.chitin?5:3):kind==='sandals'?2:4;
   for(let j=0;j<rows;j++){
     const step=(end-start)/rows,jitter=rag?1.015:.214;
     const at=(u,t,d=0)=>{
       const a=u*tau;
       const twist=metal?-.95*cos(3*a+j*.133)-.4*cos(6*a):
         jitter*(.96*sin(7*a+1.41*j)+.62*sin(11*a))+.92*cos(2*a+j);
       const h=step*(kind==='sandals'?.416:spirit?.692:.925);
       return [u, start+j*step+h*t+twist*(feet?.61:1), offset+.0037*sin(t*PI)+d]
     };
     sheet(j%2?shadow:main,(u,t)=>at(u,t),40,8);
     for(const v of [.053,.81]){
       sheet(v<.1&&!metal?shadow:trim,(u,t)=>at(u,v+.114*t,.001+.0026*sin(t*PI)),40,3)
     }
     if(metal)for(let i=0;i<8;i++){
       const u0=i/8+(j%2?.0625:0);
       if(feet&&!spirit&&u0>.25&&u0<.75)continue;
       sheet(j%2?trim:accent,(u,t)=>{
         const a=tau*u,r=.022*(feet?1.58:1);
         return at(u0+r*sin(a)*t,.477+.296*cos(a)*t,.003+.006*(1-t))
       },8,3)
     }
   }
   if(metal&&!feet){
     // Raised lozenges on the front and sides, picked out in the set's colors.
     for(let i=0;i<5;i++){
       const x=(spirit?0:.5)+(i-2)*.134;
       const jewel=(u,t,d=0)=>{
         const a=.052*sin(t*PI)*(u-.5);
         return [x+a,start+1+(end-start-2)*t,offset+.008+.011*sin(u*PI)*sin(t*PI)+d]
       };
       sheet(trim,jewel,7,13,false);
       sheet(accent,(u,t)=>jewel(.21+.58*u,.18+.63*t,.002),7,9,false)
     }
   }
   merge(p);
   for(const obj of p.children){
     const geo=obj.geometry,pos=geo.attributes.position,arr=pos.array;
     obj.frustumCulled=false;obj.userData.dynamic=true;
     pos.setUsage(T.DynamicDrawUsage);geo.attributes.normal.setUsage(T.DynamicDrawUsage);
     const entries=new Float32Array(4*pos.count);
     for(let i=0;i<pos.count;i++){
       const x=((pos.getX(i)%1+1)%1)*wrap,y=pos.getY(i);
       const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
       entries[4*i]=(iy*cols+ix)*3;entries[4*i+1]=u;entries[4*i+2]=v;entries[4*i+3]=pos.getZ(i)
     }
     const delta=cols*3;
     updates.push(()=>{
       for(let i=0,j=0,w=0;i<pos.count;i++,j+=3,w+=4){
         const q=entries[w],u=entries[w+1],v=entries[w+2],d=entries[w+3];
         const a=(1-u)*(1-v),b=u*(1-v),c=(1-u)*v,e=u*v;
         for(let h=0;h<3;h++){
           const r=q+h,s=r+delta;
           const val=a*(src[r]+d*norm[r])+b*(src[r+3]+d*norm[r+3])+c*(src[s]+d*norm[s])+e*(src[s+3]+d*norm[s+3]);
           arr[j+h]=!spirit&&h===1?max(.0014,val):val
         }
       }
       pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere()
     })
   }
 }
 // Classic centaurs retain the game's rigid bone frames. The HD variant
 // builds its plates inside the deforming mesh in hd-equine.js.
 function classicHorse(h,k,feet){
   for(const limb of h.legs){
     const bone=feet?limb.hoof:limb.lo,p=group(bone,k);
     bone.geometry.computeBoundingBox();
     const r=bone.geometry.boundingBox.max.x+.005;
     const at=(u,t,d=0)=>{
       const a=u*tau,q=r+.008*sin(t*PI)+d;
       return [q*sin(a),feet?.064+.883*t:.173+.58*t+.046*cos(a),q*cos(a)]
     };
     patch(p,k.main,15,7,at,true);
     for(let v of [.035,.872])patch(p,k.trim,16,3,(u,t)=>at(u,v+.073*t,.002),true);
     for(let j=0;j<(k.metal?2:3);j++)patch(p,j%2?k.shadow:k.accent,16,4,(u,t)=>at(u,.212+.215*j+.132*t,.004),true);
     merge(p)
   }
 }
 function fit(m){
   const legs=palette('legs',m.gear.legs),feet=palette('feet',m.gear.feet);
   if(!legs&&!feet)return;
   if(m.c.horse){
     if(m.id==='centaur'){
       if(legs)classicHorse(m.c.horse,legs,false);
       if(feet)classicHorse(m.c.horse,feet,true)
     }
     return
   }
   if(m.coil||m.id==='djinn'){
     const updates=m.lowerUpdates=[];
     if(legs)bind(m,legs,false,updates);
     if(feet)bind(m,feet,true,updates);
     pose(m);return
   }
   m.lowerUpdates=[];
   for(const side of ['L','R']){
     if(legs){greave(m,legs,side,true);greave(m,legs,side,false)}
     if(feet)shoe(m,feet,side)
   }
   if(legs?.kind==='kilt')bridge(m,legs);
   pose(m)
 }
 function pose(m){if(m.lowerUpdates)for(const update of m.lowerUpdates)update()}
 return {fit,pose,palette}
})();

