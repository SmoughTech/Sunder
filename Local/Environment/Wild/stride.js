// Foot markers stay in world space through stance. Body, leg and head positions
// are returned in the animal's own coordinates, independent of network motion.
const WildStride=(()=>{
  const T=THREE,V=T.Vector3,Q=T.Quaternion;
  const {sin,cos,abs,atan2,min,max,PI,hypot,exp,sqrt}=Math,TAU=2*PI;
  const mix=(x,y,a)=>x+(y-x)*a;
  const sat=a=>min(1,max(0,a));
  function ease(a,b,x){const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
  // Touchdown time measured in cycles. Change lead on a curve.
  const walk=[0,.5,.76,.26],trot=[0,.5,.5,0],canter=[0,.76,.76,.51],
    gallop=[0,.865,.615,.465],bound=[0,.046,.51,.46],hop=[0,.024,.476,.46],
    stalk=[0,.5,.66,.16],amble=[0,.5,.875,.375];
  const v=new V(),inv=new Q(),eul=new T.Euler(0,0,0,'YXZ');
  function create(b){
    const D=b.D,species=b.sp,H=D.bird?.22:D.hipH,L=D.bird?.3:D.len;
    return {body:new V(),rotation:new Q(),neck:new V(),skull:new V(),nose:new V(),
      cycle:(b.seed*.618033989)%1,phase:b.phase||0,time:-1,run:0,speed:0,turn:0,lead:false,
      last:new V(),yaw:b.rYaw,velocity:new V(),look:0,slope:0,bank:0,
      H,L,horse:species==='horse',elk:species==='elk',deer:species==='deer'||species==='goat',
      boar:species==='boar',bear:species==='bear',cat:species==='lion',low:species==='lurker',
      feet:b.legs.map((l,i)=>({side:l.side,front:l.front,hip:new V(),sole:new V(),from:new V(),point:new V(),
        center:new V(),target:new V(),swing:0,stance:true,offset:walk[i],landed:false,angle:b.rYaw,
        homeX:l.side*(D.bird?.05:D.bw*(species==='lurker'?1.44:D.hop?.8:D.paw?.61:.54)),
        homeZ:D.bird?0:L*(l.front?.331:-.342)}))};
  }
  function update(b,f,dt){
    const D=b.D,t=G.time||0,r=b.root,p=r.position,yaw=b.rYaw,k=b.ks||1;
    const {H,L,horse,elk,deer,bear,cat,low,boar,feet}=f,fly=D.bird,cattle=b.sp==='cattle';
    const C=cos(yaw),S=sin(yaw),dx=p.x-f.last.x,dz=p.z-f.last.z,dist=hypot(dx,dz);
    const reset=f.time<0||t<f.time||t-f.time>.26||dist>max(.9,dt*19)||abs(p.y-f.last.y)>1.35;
    const h=reset?0:min(.11,max(0,dt));
    const diff=atan2(sin(yaw-f.yaw),cos(yaw-f.yaw));
    const measured=h>0?min(12,dist/h):0;
    const smooth=reset?1:1-exp(-16*h);
    const ts=reset?0:diff/max(.008,h);
    f.turn=mix(f.turn,clamp(ts,-4,4),smooth);
    if(h>0)f.velocity.lerp(v.set(dx/h,0,dz/h),smooth);
    else if(reset)f.velocity.copy(b.vel);
    const speed=f.speed=mix(f.speed,reset?b.speed||0:measured,smooth);
    f.last.copy(p);f.time=t;f.yaw=yaw;
    const active=b.state!=='dead'&&!b.sleeping;
    const move=active?ease(.03,.56*sqrt(k),speed):0;
    const trotW=ease(horse?1.62:1.32,horse?2.98:2.22,speed/k);
    const canterW=ease(horse?3.14:2.49,horse?4.58:3.7,speed/k);
    const fast=ease(horse?5.28:4,horse?6.87:5.72,speed/k);
    f.run=canterW;
    const gaitSpeed=fly?.38:D.hop?.84:D.stride*mix(mix(.9,1.28,trotW),1.8+.44*fast,canterW);
    const cadence=fly?min(6,speed/.4):D.hop?min(4.6,(1.7+speed*.5)*move):min(3.9,speed/max(.1,k*gaitSpeed));
    if(abs(f.turn)>.29&&f.cycle<.12)f.lead=f.turn>0;
    const duty=fly?.49:D.hop?.27:low?.61:mix(mix(.65,.48,trotW),.38-.1*fast,canterW);
    const stride=min(gaitSpeed,speed/max(.01,cadence*k));
    const reach=min(.67*H,stride*duty*.5)*move;
    const nextCycle=f.cycle+h*cadence;
    f.cycle=nextCycle%1;const phi=f.phase=f.cycle*TAU;
    const bite=f.bite=active&&b.bite>=0?sin(PI*sat(b.bite/.45)):0;
    const graze=f.graze=active&&!f.rider&&!(D.pred||cat)?sat(b.graze||0)*(1-move):0;
    const rest=!!b.sleeping,fall=b.fall||0;
    const ground=GH(p.x,p.z);
    // Use the authoritative support plane on bridges, raised pens and floors.
    const plane=abs(ground-p.y)>.12&&p.y>SH.WL+.025;
    const groundY=(x,z)=>plane?p.y:clamp(GH(x,z),p.y-H*k*.42,p.y+H*k*.42);
    const span=L*.335*k,width=(fly?.05:D.bw*.66)*k;
    const slope=atan2(groundY(p.x+S*span,p.z+C*span)-groundY(p.x-S*span,p.z-C*span),2*span);
    const bank=atan2(groundY(p.x+C*width,p.z-S*width)-groundY(p.x-C*width,p.z+S*width),2*width);
    f.slope=mix(f.slope,clamp(slope,-.46,.46),smooth);
    f.bank=mix(f.bank,clamp(bank,-.31,.31),smooth);
    const pounce=(cat?.25:low?.042:boar?.04:.12)*bite;
    const rear=bear?bite**1.45:0;
    const breath=sin(t*(low?1.92:fly?4:2.38)+b.seed);
    const flight=sin(phi-.94);
    const wave=mix(-cos(2*phi-.97),flight,canterW);
    const up=D.hop?.078*abs(sin(phi)):fly?.017*cos(2*phi):
      H*(wave*(.013+.017*trotW+.036*canterW)+canterW*(elk||deer?.054:cat?.043:.017));
    const creep=active&&D.pred&&!low&&!bear?(1-bite)*(1-canterW)*move:0;
    // Coil back over planted hind feet, then shift the shoulders forward.
    const cue=b.attackCue,brace=cue?.wind||0,lunge=cue?.hit||0;
    const pitch=(rest?0:f.slope)-.15*brace+.062*lunge-.058*creep+(.041*flight*canterW-.013*cos(phi)*move)*(bear?.6:1)
      +rear*.68+pounce*.29-.079*graze-(D.hop?.185*cos(phi)*move:0);
    const heel=f.bank-.029*clamp(f.turn*speed,-3,3)+(cattle?.037:.015)*move*cos(phi);
    f.body.set(0,(fly?.3:D.back)+(rest?-H*.5:up*move+H*.005*breath)+rear*.41+pounce*H-.025*H*graze,0);
    if(!rest)f.body.y-=H*.074*creep+(D.hop?.041*(1-move):0);
    if(cue){f.body.z=L*(.064*lunge-.076*brace);f.body.y-=H*(.22*brace-.04*lunge)}
    f.rotation.setFromEuler(eul.set(-pitch,0,heel,'YXZ'));
    inv.copy(r.quaternion).invert();
    let airborne=0;
    for(const a of feet)if(!a.stance)airborne++;
    for(let i=0;i<feet.length;i++){
      const a=feet[i],sign=a.side,front=a.front,j=f.lead?i^1:i;
      const initial=fly?walk[i]:D.hop?hop[i]:low||cat?stalk[i]:bear||cattle?amble[i]:walk[i];
      const quick=fly||D.hop||low?initial:mix(mix(initial,trot[i],trotW),
        deer||elk||cat?mix(gallop[j],bound[j],.82):mix(canter[j],gallop[j],fast),canterW);
      a.offset=reset?quick:mix(a.offset,quick,1-exp(-9*h));
      const phase=(f.cycle+1-a.offset)%1,travel=sat((phase-duty)/(1-duty));
      const originX=a.homeX,originZ=a.homeZ;
      a.hip.set(sign*(fly?.05:D.bw*(low?.81:bear?.56:.605)),fly?-.08:D.hipH-D.back,
        originZ+(front?1:-1)*.021*L+move*.042*L*sin(phase*TAU+.8)).applyQuaternion(f.rotation).add(f.body);
      a.center.set(originX,0,originZ).multiplyScalar(k).applyQuaternion(r.quaternion).add(p);
      const tx=a.center.x,tz=a.center.z;
      const ls=f.velocity.x+f.turn*(tz-p.z),lz=f.velocity.z-f.turn*(tx-p.x);
      const dl=hypot(ls,lz);
      const lead=reach*k/max(dl,.01);
      a.target.set(tx+ls*lead,0,tz+lz*lead);
      a.target.y=groundY(a.target.x,a.target.z);
      const spread=hypot(tx-a.point.x,tz-a.point.z)/(H*k);
      a.landed=false;
      if(reset||!active||travel===0)a.lifted=false;
      if(reset||!active){
        a.point.set(tx,groundY(tx,tz),tz);a.angle=yaw;a.stance=true;a.swing=0;
      }else{
        const turn=abs(atan2(sin(yaw-a.angle),cos(yaw-a.angle)));
        const planted=move<.19;
        const shuffle=planted&&airborne<1&&(spread>.131||turn>.48);
        if(a.stance&&(shuffle||(!a.lifted&&!planted&&travel>0&&travel<.85)||spread>.84)){
          a.from.copy(a.point);a.stance=false;airborne++;
          a.swing=0;a.short=planted||spread>.84;a.lifted=true;
        }
        if(!a.stance){
          const rate=a.short||planted?5.9:cadence/(1-duty);
          a.swing=min(1,max(a.swing+h*rate,a.short?0:travel||1));
          const u=a.swing,q=u*u*(3-2*u);
          a.point.lerpVectors(a.from,a.target,q);
          const stepH=fly?.048:D.lift*(a.short?.6:1+.63*canterW);
          a.point.y+=(stepH+min(H*.12,abs(a.target.y-a.from.y)*.44))*k*sin(u*PI);
          if(a.swing>=1){
            a.stance=true;a.landed=true;airborne--;a.angle=yaw;
          }
        }
      }
      a.sole.copy(a.point).sub(p).applyQuaternion(inv).multiplyScalar(1/k);
      const lift=front?rear*(.85+.2*sign)+pounce*.85:pounce*.5;
      a.sole.y+=lift;
      if(rear>0&&front)a.sole.z+=rear*(.28+.12*sign);
      if(rest||fall){
        a.sole.set(originX,fly?.08:rest?.035:H*.17,originZ+(front?.22:-.16)*H);
        a.landed=false
      }
      a.toe=(!a.stance?sin(a.swing*PI)*(.22+.28*canterW):0)-f.slope*.63;
    }
    if(fly){
      const peck=max(0,sin(t*9+b.seed))*.103*graze;
      f.neck.copy(f.body).add(v.set(0,.08,.08));
      f.skull.copy(f.body).add(v.set(0,.147-.185*graze-peck,.13+.065*graze+peck*.44));
      f.nose.copy(f.skull).add(v.set(0,-.012,.062));
      return;
    }
    const nod=.044*move*cos(phi-.45)+.012*breath;
    const poll=D.neckA-(D.neckA+(D.paw?.52:1.09))*graze+nod+.29*f.slope-.31*bite-.52*fall+.47*rear-.36*creep;
    const na=rest?.04:poll;
    const look=(.098*sin(t*.93+b.seed)+.053*sin(t*2.06+b.seed*.61))*(1-move)*(1-graze)+.09*f.turn;
    f.neck.set(0,D.bh*.41,D.len*.37).applyQuaternion(f.rotation).add(f.body);
    const reachHead=(low?.17:cat?.19:.125)*bite;
    const nz=D.neckL*cos(na)+reachHead;
    f.skull.set(nz*sin(look),D.neckL*sin(na),nz*cos(look)).add(f.neck);
    const headRest=D.hop?-.12:low?-.04:boar?-.32:D.paw?-.065:horse?-.91:cattle?-.69:-.52;
    const ha=mix(headRest+.3*f.slope+nod*.63-.15*bite,boar?-.62:-1.38,graze)+.34*rear;
    const headYaw=look*1.42;
    f.nose.set(sin(headYaw)*cos(ha),sin(ha),cos(headYaw)*cos(ha)).multiplyScalar(D.headL).add(f.skull);
    if(graze>.12){
      const wx=p.x+k*(C*f.nose.x+S*f.nose.z),wz=p.z+k*(C*f.nose.z-S*f.nose.x);
      const y=(groundY(wx,wz)-p.y)/k+D.headR*.54;
      const shift=clamp(y-f.nose.y,-D.neckL*.6,D.neckL*.8)*ease(.52,.99,graze);
      f.nose.y+=shift;f.skull.y+=shift;f.neck.y+=shift*.26;
    }
  }
  return {create,update};
})();
