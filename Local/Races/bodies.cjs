'use strict';
// Used by the local simulation and by mouse targeting in the renderer.
// Body is the native physics skeleton. The solid radius is for navigation.
// Combat volumes are separate, in actor coordinates (+Z forward, metres).
// Exclude hair, effects, trailing coil tips and the tips of the spider's legs.
function install(S){
 const plans={
   djinn:{
     body:{sc:1.04,torso:1.08,arm:1.14,wide:1.28,girth:1.12,leg:1.09},
     radius:.34,
     zones:[
       ['head',0,1.70,0,.185,.211,.185],
       ['torso',0,1.245,0,.336,.394,.247],
       ['thigh',0,.623,0,.207,.495,.208]
     ]
   },
   'rat-king':{
     body:{sc:.91,leg:.79,torso:1.10,arm:1.21,head:1.17,wide:1.49,girth:1.28,hunch:.18},
     radius:.42,
     zones:[
       ['head',0,1.281,.138,.225,.252,.308],
       ['torso',0,.884,0,.426,.432,.417],
       ['thigh',0,.373,0,.324,.376,.306]
     ]
   },
   arachnid:{
     body:{sc:.90,leg:.39,torso:.741,arm:1.03,wide:1.44,girth:1.15,hunch:.20},
     radius:.524,
     zones:[
       ['head',0,.624,.616,.348,.266,.295],
       ['torso',0,.617,.162,.48,.31,.462],
       ['torso',0,.706,-.598,.54,.472,.648],
       ['thighL',.49,.403,-.06,.244,.29,.642],
       ['thighR',-.49,.403,-.06,.244,.29,.642]
     ]
   },
   gorgon:{
     body:{sc:1.08,leg:1.155,torso:1.15,wide:.99,arm:1.04},
     radius:.365,
     zones:[
       ['head',0,1.889,.035,.187,.225,.199],
       ['torso',0,1.442,0,.284,.441,.232],
       ['thigh',0,.809,0,.263,.49,.276],
       ['shin',0,.316,-.19,.324,.322,.498],
       ['shin',0,.18,-.777,.247,.203,.565]
     ]
   }
 };
 for(const [id,p] of Object.entries(plans)){
   S.BODY[id]=p.body;
   S.RACES[id].scale=S.raceH(id,false);
   p.top=Math.max(...p.zones.map(z=>z[2]+z[5]));
 }
 // Find the *first* surface crossed, even by arrows travelling farther
 // than a whole body in one tick. Transform the ray once per character.
 function sweep(plan,x,y,z,yaw,p0,p1,pad=0){
   const sn=Math.sin(yaw),cs=Math.cos(yaw),ox=p0.x-x,oz=p0.z-z;
   const vx=p1.x-p0.x,vy=p1.y-p0.y,vz=p1.z-p0.z;
   const a=cs*ox-sn*oz,b=p0.y-y,c=sn*ox+cs*oz;
   const dx=cs*vx-sn*vz,dz=sn*vx+cs*vz;
   let nearest=Infinity,zone;
   for(const [key,cx,cy,cz,rx,ry,rz] of plan.zones){
     const X=(a-cx)/(rx+pad),Y=(b-cy)/(ry+pad),Z=(c-cz)/(rz+pad);
     const i=dx/(rx+pad),j=vy/(ry+pad),k=dz/(rz+pad);
     const A=i*i+j*j+k*k,B=X*i+Y*j+Z*k,C=X*X+Y*Y+Z*Z-1;
     const disc=B*B-A*C;
     if(disc<0||A<1e-13)continue;
     const t=C<=0?0:(-B-Math.sqrt(disc))/A;
     if(t<0||t>1||t>=nearest)continue;
     nearest=t;
     const side=a+dx*t;
     zone=key==='thigh'||key==='shin'?key+(side>0?'L':'R'):key;
     if(key==='torso'&&Math.abs(side)>.77*rx&&cy>1&&cy<=1.5)
       zone='uArm'+(side>0?'L':'R')
   }
   if(!zone)return null;
   return {t:nearest,x:p0.x+vx*nearest,y:p0.y+vy*nearest,z:p0.z+vz*nearest,zone}
 }
 // Keep melee's original reach and cone, but let a strike catch the
 // nearest part of a long body, including the rear abdomen or tail.
 function melee(plan,t,attacker,fx,fz,limit,reach){
   const sn=Math.sin(t.yaw),cs=Math.cos(t.yaw);
   let best=Infinity;
   for(const [,x,,z,rx,,rz] of plan.zones){
     const dx=t.x+sn*z+cs*x-attacker.x,dz=t.z+cs*z-sn*x-attacker.z;
     const dist=Math.hypot(dx,dz);
     if(dist<1e-5||(dx*fx+dz*fz)<dist*limit)continue;
     const along=(cs*dx-sn*dz)/dist,across=(sn*dx+cs*dz)/dist;
     const radius=1/Math.hypot(along/rx,across/rz);
     best=Math.min(best,Math.max(.01,dist-radius+.3))
   }
   return best<=reach?best:null
 }
 S.playBodies={plans,sweep,melee};
 return S
}
module.exports={install};

