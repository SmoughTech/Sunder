// Build visual segment frames from copies of the stock IK solution.
// Gameplay poses never receive the studio's scripted motion.
const DreadRig=(()=>{
  const {min,max,sin,cos,hypot,abs,PI,exp}=Math;
  const sat=x=>min(1,max(0,x)),clamp=(x,l,h)=>min(h,max(l,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const add=(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const norm=(a,alt=[0,1,0])=>{const k=hypot(...a);return k>.00001?[a[0]/k,a[1]/k,a[2]/k]:alt};
  function pose(m,J,time,drive){
    const kind=m.kind,ab=kind==='abomination',og=kind==='ogre',gh=kind==='ghost',king=kind==='boss';
    const d=sat(drive.damage||0),death=sat(drive.dead||0),hit=drive.hit||0,move=drive.move||0,
      attack=drive.attack||0,wind=drive.wind||0,activity=(1-death)*(1-death),t=time+(drive.offset||0);
    const core=sub(J.neck,J.pelvis),scale=clamp(hypot(...core)/.59,.32,5),
      Y=norm(core),across=sub(J.shL,J.shR),Z=norm(cross(across,Y),drive.forward||[0,0,1]),
      X=norm(cross(Y,Z),[1,0,0]),width=clamp(hypot(...across)/.46,scale*.79,scale*1.34);
    const breath=activity*(.5+.5*sin(t*(gh?1.62:ab?3.17:og?2.25:2.64))),
      wave=activity*(sin(t*3.1)*.018+move*.107*sin(t*7.1)+hit*.2-attack*.085),
      hurt=hit*activity,weight=og||ab?1.36:1;
    const frames={};
    function basis(name,p,x=X,y=Y,z=Z,w=width,h=scale,l=scale){
      frames[name]={p,x,y,z,w,h,l}
    }
    function tilt(name,anchor,a,w=width,h=scale,l=scale){
      const u=cos(a),v=sin(a);
      const y=add([Y[0]*u,Y[1]*u,Y[2]*u],Z,v),z=cross(X,y);
      basis(name,anchor,X,y,z,w,h,l)
    }
    const strain=activity*(.023*wind-.016*attack+breath*.012);
    basis('body',J.pelvis,X,Y,Z,width*(1+strain*.72),scale,scale*(1+strain));
    basis('belly',add(J.pelvis,Y,-scale*wave*.14),X,Y,Z,width,scale,scale*(1+strain*1.4));
    if(ab)tilt('graft',J.pelvis,.076*sin(t*3.27)*activity+.173*attack-.126*wind,width,scale,scale);
    tilt('chain',J.pelvis,-wave*weight,width,scale,scale);
    tilt('skirt',J.pelvis,wave*(gh?1.65:.64));
    tilt('cloak',J.pelvis,Math.max(-.13,wave*.63)+.093*move+.037*sin(t*2.2)*activity);
    // Avoid rotating the spine, hips or the roots of either weapon.
    const crown=J.headTop?sub(J.headTop,J.neck):Y;
    const look=norm(crown,Y),nod=activity*(.021*sin(t*3)+.15*attack-.086*wind-.12*hurt)+.18*death;
    const side=activity*(ab?.201+.07*sin(t*2.7):.023*sin(t*1.51));
    const hy=norm(add(add(add(Y,look,.36),Z,nod),X,side),Y);
    const hz=norm(cross(X,hy),Z),hx=norm(cross(hy,hz),X);
    const head=add(J.neck,Z,(og?.068:ab?.076:gh?.013:.029)*scale);
    const hs=scale*(1-.21*death*(gh?1:0));
    basis('head',head,hx,hy,hz,hs,hs,hs);
    basis('jaw',add(head,hy,-scale*(.003+activity*(.006*breath+.049*attack+.021*wind+.014*hurt+(ab?.022:0))+.023*death)),hx,hy,hz,hs,hs,hs);
    for(let i=0;i<3;i++){
      const v=d>=(.21+i*.268)?1:0;
      basis('wound'+i,J.pelvis,X,Y,Z,width*v,scale*v,scale*v);
    }
    for(const side of ['L','R']){
      function segment(name,a,b,len){
        const dir=sub(a,b),u=norm(dir,Y),front=norm(cross(X,u),Z),right=norm(cross(u,front),X);
        basis(name+side,a,right,u,front,scale,hypot(...dir)/len,scale)
      }
      const sh=J['sh'+side],el=J['el'+side],hand=J['ha'+side],
        hip=J['hip'+side],kn=J['kn'+side],ankle=J['ft'+side],toe=J['to'+side];
      segment('upper',sh,el,.28);segment('fore',el,hand,.28);
      const fore=frames['fore'+side];
      basis('hand'+side,hand,fore.x,fore.y,fore.z,scale,scale*(drive.grip?.57:1),scale);
      if(!gh){
        segment('thigh',hip,kn,.41);segment('shin',kn,ankle,.41);
        const along=toe?sub(toe,ankle):Z.slice();
        if(!death)along[1]*=.12;
        const fz=norm(along,Z),fx=norm(cross(death?Y:[0,1,0],fz),X);
        basis('foot'+side,ankle,fx,norm(cross(fz,fx),Y),fz,scale,scale,scale)
      }
    }
    const {rest,base,dir,pos,normal,color}=m;
    const spectral=gh?1+.143*sin(t*3.6)+.26*attack:1;
    for(const g of m.groups){
      const r=frames[g.name],{p,x,y,z,w,h,l}=r;
      const flutter=activity*(g.name==='cloak'?.09:g.name==='skirt'?(gh?.125:.016):0);
      const pulse=activity*(g.name==='body'&&ab?.014:g.name==='belly'?.015:0);
      for(let i=g.start;i<g.end;i+=3){
        let a=rest[i]*w,b=rest[i+1]*h,c=rest[i+2]*l;
        if(flutter){
          const amp=max(0,-rest[i+1])*flutter*scale;
          a+=amp*sin(t*2.74+rest[i]*5+rest[i+1]*4);
          c+=amp*(sin(t*3.36+rest[i]*9+rest[i+1]*4.73)-move*1.5);
        }
        if(pulse)c+=pulse*scale*max(0,rest[i+2])*sin(t*5.32+rest[i+1]*8);
        pos[i]=p[0]+x[0]*a+y[0]*b+z[0]*c;
        pos[i+1]=p[1]+x[1]*a+y[1]*b+z[1]*c;
        pos[i+2]=p[2]+x[2]*a+y[2]*b+z[2]*c;
        const nx=dir[i],ny=dir[i+1],nz=dir[i+2];
        normal[i]=x[0]*nx+y[0]*ny+z[0]*nz;
        normal[i+1]=x[1]*nx+y[1]*ny+z[1]*nz;
        normal[i+2]=x[2]*nx+y[2]*ny+z[2]*nz;
        const nick=d>.05&&sin(53*rest[i]+27*rest[i+2]+30*rest[i+1])>1.105-.39*d;
        const dark=spectral*(1-.27*death-.14*d)*(nick?.77:1);
        color[i]=base[i]*dark+hurt*.17+(nick&&!gh?.05:0);
        color[i+1]=base[i+1]*dark;color[i+2]=base[i+2]*dark
      }
    }
    return m
  }
  const heights={captain:1.06,ogre:1.49,abomination:1.52,skeleton:1.06,zombie:1.02,ghost:1.11,boss:1.35};
  function ease(a,b,t){const v=sat((t-a)/(b-a));return v*v*(3-2*v)}
  function sample(kind,action,seconds,dmg=0){
    const t=seconds,walking=action==='walk',attacking=action==='attack',fall=action==='death',
      og=kind==='ogre',ab=kind==='abomination',gh=kind==='ghost',zom=kind==='zombie',big=ab||og,
      weight=heights[kind],power=action==='hurt'?sin(PI*sat(t/.59))*exp(-t*1.45):0;
    const phi=2*PI*t/1.2,full=attacking?t%2.4:0,clock=ab?.955:og?1.12:gh?1.27:zom?.88:.969;
    const wind=ease(.07,clock-.13,full)*(1-ease(clock-.13,clock+.17,full));
    const strike=ease(clock-.14,clock+.218,full)*(1-ease(clock+.28,clock+.93,full));
    const down=fall?ease(.12,1.63,t):0;
    const step=walking?sin(phi):0,bob=walking?.034*abs(cos(phi)):0;
    const sway=walking?.036*step:ab?.017*sin(t*4):0;
    const width=og?.297:ab?.306:zom?.198:.229;
    const base=(gh?1.113+.046*sin(t*2.58):.902-bob)+.009*sin(t*2.49)-.12*wind-.095*strike-.11*power-.22*down;
    const lean=(zom?.177:ab?.093:og?.046:.01)+.19*strike-.093*wind-.124*power;
    const turn=(walking?.116*step:0)+(wind*.29-strike*.32)*(ab?-1:1);
    const J={pelvis:[sway,base,.03*step],neck:[sway-(ab?.066:0),base+.588-lean*.26,lean+.04]};
    J.headTop=add(J.neck,[.015*sin(t*1.6),.3,.04],1);
    for(const s of [-1,1]){
      const k=s===1?'L':'R',lead=ab?s===-1:s===1;
      const hip=J['hip'+k]=[s*.116+sway,base-.016,-s*step*.045],
        lift=walking?max(0,cos(phi)*s):0;
      const foot=J['ft'+k]=[s*(big?.203:.151),.075+.124*lift,.029+step*.277*s+.09*strike*s-.031*s];
      J['to'+k]=add(foot,[s*.026,-.047,.167],1);
      const axis=sub(foot,hip),mid=add(hip,axis,.5),d=hypot(...axis);
      J['kn'+k]=add(mid,norm(cross([1,0,0],norm(axis))),-sqrtSafe(.41*.41-d*d*.25));
      const sh=J['sh'+k]=[sway+s*width,base+.485-lean*.177+(ab?-s*.073:0)+.013*s*step,lean*.71+s*turn];
      const swing=-step*s*.47+(zom?.916:gh?.475:.053)+.077*sin(t*2.9+s);
      const angle=swing+(lead?2.565:1.09)*wind+(lead?1.39:1.23)*strike+power*.723+.49*down;
      const reach=(ab&&lead?1.18:1);
      const offset=s*(.114+.043*wind+.018*sin(t*1.63)+.058*down);
      const el=J['el'+k]=add(sh,[offset,-.261*reach*cos(angle),.261*reach*sin(angle)],1);
      J['ha'+k]=add(el,[s*(.019-.108*strike),-.277*reach*cos(angle+.27),.277*reach*sin(angle+.27)],1)
    }
    if(down){
      const a=(gh?.44:1.56)*ease(.4,1.51,t),y=J.pelvis[1],h=mix(y,gh?-.19:.183,down)+.026*sin(t*18)*down*exp(-max(0,t-1.5)*6);
      for(const key of Object.keys(J)){
        const q=J[key],b=q[1]-y,z=q[2];q[1]=max(gh?-2:.064,h+b*cos(a)+z*sin(a));q[2]=z*cos(a)-b*sin(a)
      }
    }
    if(down&&!gh){
      // Rest each forearm and heel separately after the knockdown.
      for(const side of ['L','R']){
        const s=side==='L'?1:-1,land=ease(s>0?.91:.82,s>0?1.85:1.65,t);
        for(const n of ['el','ha','kn','ft','to']){
          const q=J[n+side],arm=n==='el'||n==='ha',knee=n==='kn',foot=n==='ft';
          if(arm){
            const hand=n==='ha';
            q[0]=mix(q[0],s*(width+(hand?.354:.176)),land);
            q[1]=mix(q[1],hand?.086:.101,land);
            q[2]=mix(q[2],hand?(s>0?-.071:-.61):-.312,land)
          }else{
            q[0]+=land*s*(knee?.104:.116);
            q[1]=mix(q[1],knee?(s>0?.294:.113):foot?.085:.238,land);
            q[2]=mix(q[2],knee?.374:foot?.758:.793,land)
          }
        }
      }
    }
    for(const key of Object.keys(J))J[key]=J[key].map(x=>x*weight);
    return {J,drive:{move:walking?1:0,damage:max(dmg,down),wind,attack:strike,dead:down,hit:power}}
  }
  function sqrtSafe(v){return Math.sqrt(max(0,v))}
  function demo(m,action,t,dmg){const f=sample(m.kind,action,t,dmg);return pose(m,f.J,t,f.drive)}
  return {pose,sample,demo};
})();
