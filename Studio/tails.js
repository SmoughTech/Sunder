'use strict';
// The tube's original circular rings define its centreline. A transported frame
// deforms the skin, dorsal scales, fur anchors, normals and anisotropic hair tangents.
window.StudioTails=(()=>{
 const T=THREE,V=T.Vector3,M=T.Matrix4,{sin,cos,exp,PI,max,min,asin,abs,floor}=Math,tau=2*PI;
 const clamp=(x,a=0,b=1)=>max(a,min(b,x)),lerp=(a,b,t)=>a+t*(b-a);
 const count=16;
 function bindMeshes(tail,tube,rest,scale,radiusScale){
   // Inverse transpose for normals through the torso's nonuniform scale.
   const nx=(scale.x/radiusScale)**2,ny=(scale.y/radiusScale)**2,nz=(scale.z/radiusScale)**2;
   const maps=[];
   const a=new V(),d=new V(),o=new V();
   function nearest(x,y,z){
     let dst=Infinity,best=0;
     for(let j=0;j<count;j++){
       const s=rest[j];d.subVectors(rest[j+1],s);
       a.set(x-s.x,y-s.y,z-s.z);
       const t=clamp(a.dot(d)/d.lengthSq()),dist=a.addScaledVector(d,-t).lengthSq();
       if(dst>dist){best=j+t;dst=dist}
     }
     return best
   }
   for(const obj of tail.children){
     if(!obj.isMesh)continue;
     const geom=obj.geometry,attr=geom.attributes,pos=attr.position,n=pos.count;
     const comb=attr.comb,span=new Float32Array(n);
     // One anchor per fur card keeps the ribbon's root and texture continuous.
     // Each dorsal spike is also carried as a unit so its spire stays sharp.
     const unit=comb&&n===764*6?6:obj!==tube&&n===19*40?40:1;
     for(let i=0;i<n;i+=unit){
       let v;
       if(obj===tube)v=attr.uv.getY(i)*count;
       else if(unit===40)v=(i/40+1)*count/20;
       else{
        o.fromBufferAttribute(pos,i);
        if(unit===6)o.lerp(a.fromBufferAttribute(pos,i+1),.5);
        v=nearest(o.x,o.y,o.z)
       }
       span.fill(v,i,i+unit)
     }
     for(const field of [pos,attr.normal,comb])if(field)field.setUsage(T.DynamicDrawUsage);
     maps.push({pos,norm:attr.normal,comb,n,span,P:pos.array.slice(),N:attr.normal.array.slice(),C:comb?.array.slice()});
     obj.frustumCulled=false;obj.userData.dynamic=true;
     geom.boundingSphere=new T.Sphere(new V(),2.3)
   }
   return (transforms,frame,inverse)=>{
     const world=frame.elements,local=inverse.elements;
     for(const part of maps){
      const {pos,norm,comb,n,span,P,N,C}=part;
      const p=pos.array,v=norm.array,u=comb?.array;
      for(let j=0,i=0,c=0;j<n;j++,i+=3,c+=4){
       const k=min(count-1,floor(span[j])),s=span[j]-k,a=transforms[k].elements,b=transforms[k+1].elements;
       const m0=lerp(a[0],b[0],s),m1=lerp(a[1],b[1],s),m2=lerp(a[2],b[2],s);
       const m4=lerp(a[4],b[4],s),m5=lerp(a[5],b[5],s),m6=lerp(a[6],b[6],s);
       const m8=lerp(a[8],b[8],s),m9=lerp(a[9],b[9],s),m10=lerp(a[10],b[10],s);
       const x=P[i],y=P[i+1],z=P[i+2];
       p[i]=m0*x+m4*y+m8*z+lerp(a[12],b[12],s);
       p[i+1]=m1*x+m5*y+m9*z+lerp(a[13],b[13],s);
       p[i+2]=m2*x+m6*y+m10*z+lerp(a[14],b[14],s);
       v[i]=nx*(m0*N[i]+m4*N[i+1]+m8*N[i+2]);
       v[i+1]=ny*(m1*N[i]+m5*N[i+1]+m9*N[i+2]);
       v[i+2]=nz*(m2*N[i]+m6*N[i+1]+m10*N[i+2]);
       if(u){
        // Under extreme edited poses, individual guard hair tips can reach
        // the floor first. Compress just those strands with a soft contact.
        const gap=.022-(world[1]*p[i]+world[5]*p[i+1]+world[9]*p[i+2]+world[13]);
        if(gap>0){
         const lift=gap*gap/(.022+gap);
         p[i]+=local[4]*lift;p[i+1]+=local[5]*lift;p[i+2]+=local[6]*lift
        }
        u[c]=m0*C[c]+m4*C[c+1]+m8*C[c+2];
        u[c+1]=m1*C[c]+m5*C[c+1]+m9*C[c+2];
        u[c+2]=m2*C[c]+m6*C[c+1]+m10*C[c+2]
       }
      }
      pos.needsUpdate=norm.needsUpdate=true;
      if(comb)comb.needsUpdate=true
     }
   }
 }
 // Rotation-minimizing parallel transport avoids twisting the pelt where the
 // spine straightens or changes curvature. +Z follows the tail from root to tip.
 function frames(points,out){
   const up=new V(0,1,0),right=new V(),prev=new V(),tangent=new V(),q=new T.Quaternion();
   for(let j=0;j<=count;j++){
    tangent.subVectors(points[min(count,j+1)],points[max(0,j-1)]).normalize();
    if(j)up.applyQuaternion(q.setFromUnitVectors(prev,tangent));
    right.crossVectors(up,tangent).normalize();up.crossVectors(tangent,right);
    out[j].makeBasis(right,up,tangent).setPosition(points[j]);
    prev.copy(tangent)
   }
 }
 function attach(model){
   const wolf=model.id==='wolf-form-hd';if(!wolf&&model.id!=='reptilian-hd')return null;
   const bones=model.c.segs,torso=bones.torso,tail=torso.getObjectByName('Tail');
   const tube=tail?.children.find(o=>o.isMesh&&o.geometry.attributes.position.count===363);
   if(!tube)return null;
   const rest=[],bind=[],pose=[],joints=[],points=[],at=tube.geometry.attributes.position;
   const len=new Float64Array(count+1),d=new V(),tmp=new V();
   const scale=torso.scale,radiusScale=(scale.x+scale.z)*.5;
   for(let j=0;j<=count;j++){
    const s=j/count,p=new V();
    for(let i=0;i<11;i++)p.add(tmp.fromBufferAttribute(at,22*j+i));
    rest.push(p.multiplyScalar(1/11));
    if(j)len[j]=d.subVectors(p,rest[j-1]).multiply(scale).length();
    const v=new V(),r=wolf?.004+(.056+.061*sin(PI*s))*(1-s**3):.005+.123*(1-s)**1.13;
    const radius=(r+(wolf?.033:.005))*radiusScale;
    joints.push({v,radius});points.push(v);bind.push(new M());pose.push(new M())
   }
   frames(rest,bind);
   for(const m of bind)m.invert();
   const deform=bindMeshes(tail,tube,rest,scale,radiusScale);
   const rootFrame=new M(),inverse=new M(),normalScale=new M();
   const yaw=new Float64Array(count+1),pitch=yaw.slice(),dy=yaw.slice(),dp=yaw.slice(),yawGoal=yaw.slice(),pitchGoal=yaw.slice();
   const root=new V(),lastRoot=new V(),vel=new V(),acc=new V(),perp=new V(),old=new M();
   let lastClip='',lastPhase=-1;
   const capsules=[];
   for(const side of ['L','R']){
    const thigh=bones['thigh'+side],shin=bones['shin'+side],heel=bones['foot'+side];
    for(const [from,to,r] of [[thigh,shin,.111],[shin,heel,.089]]){
      if(from&&to)capsules.push({a:from.position,b:to.position,v:new V(),r:r*radiusScale})
    }
   }
   // A muscular base sets carriage. The distal chain sees a travelling signal
   // with slower flexion in the heavy reptile and a quick terminal flick in the dog.
   function commands(clip,angle){
    const gait=clip==='run'||clip==='walk',run=clip==='run',wave=clip==='wave',jump=clip==='jump';
    const action=clip==='attack'||clip==='cast',guard=clip==='guard';
    const peak=.5-.5*cos(angle),active=action||guard||jump||wave?peak:0;
    const bodyYaw=-torso.rotation.y,lean=torso.rotation.x;
    for(let j=1;j<=count;j++){
     const t=(j-.5)/count,s=t*t,travel=angle-t*(wolf?1.52:1.96);
     let y,p;
     if(wolf){
      const flick=sin(4*angle-3.57*t+.47);
      const swing=sin(2*angle-1.69*t+.46+.28*sin(angle));
      y=.028+1.63*t+(.19+.7*t)*swing+.18*t*sin(angle-.39)+.18*s*flick;
      p=-.56-.38*sin(PI*t)+1.38*s+.107*sin(2*travel+.71)+.2*s*sin(3*angle-2.52*t);
      if(gait){
       y=(run?.295:.52)*sin(travel-.89)+(.31+.27*t)*sin(travel-2.8*t+.29)+(run?.32:.7)*s;
       p=(run?-.225:-.58)-.19*sin(PI*t)+(run?.486:1.05)*s+.144*sin(2*angle-2.7*t-.57)
      }else if(wave){
       y=lerp(y,(.67+.71*t)*sin(4*angle-1.38*t)+.12*t,active);
       p=lerp(p,-.34+.95*s+.092*sin(travel*4),active)
      }else if(jump||action||guard){
       y=lerp(y,(jump?.32:guard?.58:1.12)*sin(travel-.75)+.59*t,active);
       p=lerp(p,(jump?-.35-.34*sin(angle-1.2*t):guard?-.67:-.21)+.73*s,active)
      }
     }else{
      y=-.105-2.23*t**1.46+(.144+.32*t)*sin(travel+.74)+.28*s*sin(2*angle-2.62*t-.68);
      p=-.775-.17*sin(PI*t)+1.064*t**3+.075*sin(travel-.32)+.12*s*sin(2*travel);
      if(gait){
       y=(run?.43:.61)*sin(travel-.8)-.49*t*sin(travel-1.16*t+.81)-(run?.22:.83)*s;
       p=(run?-.37:-.644)-.192*sin(PI*t)+.588*t**3+.069*sin(2*travel)
      }else if(jump||action||guard||wave){
       y=lerp(y,-(guard?1.756:wave?1.994:1.122)*t**1.43+(action?.912:.438)*sin(travel-1.175),active);
       p=lerp(p,(jump?-.65-.38*sin(travel):guard?-.774:action?-.495:-.72)+.87*t**3,active)
      }
     }
     // Keep the base pointing behind the hips while the rest sweeps sideways.
     const freedom=wolf?.17+.83*clamp(t/.5):1;
     yawGoal[j]=clamp(y*freedom+bodyYaw*(1-.92*t),-2.63,2.63);
     pitchGoal[j]=clamp(p+(lean-(wolf?.12:.018))*(.85-.54*t),-1.17,1.063)
    }
   }
   // Solve fixed-length links as angular springs, forced in the frame of the
   // accelerating pelvis. Each link has an angular speed, inertia and bend limit.
   function integrate(h,initial){
    const g=wolf?5.34:8.97;
    for(let j=1;j<=count;j++){
     const t=(j-.5)/count;
     if(initial){
      yaw[j]=yawGoal[j];pitch[j]=pitchGoal[j];dy[j]=dp[j]=0
     }else{
      const omega=(wolf?13.1:10.1)+(wolf?37:29)*(1-t)**2;
      const a=yaw[j],b=pitch[j],ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
      const lateral=-(ca*acc.x+sa*acc.z);
      const vertical=-(acc.y+g)*cb+sb*(acc.x*sa-acc.z*ca);
      const lag=j>1?.19*(1-t*.56):0;
      const targetY=yawGoal[j]+lag*(yaw[j-1]-yawGoal[j-1]),targetP=pitchGoal[j]+lag*(pitch[j-1]-pitchGoal[j-1]);
      const mass=.67+t*.72,drag=1/(1+(wolf?1.46:1.62)*omega*h);
      dy[j]=(dy[j]+h*(omega*omega*(targetY-a)+mass*lateral))*drag;
      dp[j]=(dp[j]+h*(omega*omega*(targetP-b)+mass*vertical))*drag;
      yaw[j]+=h*dy[j];pitch[j]+=h*dp[j]
     }
     const limit=wolf?.282:.251;
     if(j>1){
      yaw[j]=clamp(yaw[j],yaw[j-1]-limit,yaw[j-1]+limit);
      pitch[j]=clamp(pitch[j],pitch[j-1]-limit,pitch[j-1]+limit)
     }
     // The longer guard hairs droop below the middle of the wolf's brush.
     const p=points[j],q=points[j-1],r=len[j],floorY=joints[j].radius+(wolf?.17:.01);
     // Anticipate a curved landing over several links instead of a sharp kink
     // at the first grounded joint. Lateral motion can still slide along the floor.
     const gap=(q.y-floorY)/r;
     const lower=max(asin(clamp(-gap,-1,1)),-.025-Math.acos(clamp(1-gap/(wolf?3.15:5.33))));
     if(pitch[j]<lower){
      pitch[j]=lower;dp[j]=max(0,-.05*dp[j]);dy[j]*=exp(-9*h)
     }
     const cx=cos(pitch[j])*r;
     p.set(q.x+cx*sin(yaw[j]),q.y+r*sin(pitch[j]),q.z-cx*cos(yaw[j]));
     if(j>=4){
      for(const cap of capsules){
       const u=clamp(tmp.subVectors(p,cap.a).dot(cap.v)/max(1e-7,cap.v.lengthSq()));
       perp.copy(cap.a).addScaledVector(cap.v,u);
       const rr=cap.r+joints[j].radius,dist=p.distanceToSquared(perp);
       if(dist<rr*rr){
        // Resolve shin or thigh contact toward the back along the nearest normal.
        d.subVectors(p,perp);d.z=min(-.001,d.z);d.normalize();
        p.copy(perp).addScaledVector(d,rr);d.subVectors(p,q).setLength(r);
        pitch[j]=max(lower,asin(clamp(d.y/r,-1,1)));yaw[j]=Math.atan2(d.x,-d.z);
        const horizontal=cos(pitch[j])*r;
        p.set(q.x+horizontal*sin(yaw[j]),q.y+r*sin(pitch[j]),q.z-horizontal*cos(yaw[j]));
        dy[j]*=.75;dp[j]*=.75
       }
      }
     }
    }
   }
   function tick(clip,phase,dt=0){
    rootFrame.multiplyMatrices(torso.matrix,tail.matrix);
    if(!dt&&lastPhase===phase&&lastClip===clip&&old.equals(rootFrame)
       &&capsules.every(cap=>cap.v.equals(tmp.subVectors(cap.b,cap.a))))return;
    const turn=phase-lastPhase,step=turn>.5?turn-1:turn<-.5?turn+1:turn;
    const reset=!(dt>0&&dt<=.20&&lastPhase>=0&&abs(step)<.32&&lastClip===clip);
    root.setFromMatrixPosition(rootFrame);points[0].copy(root);
    for(const cap of capsules)cap.v.subVectors(cap.b,cap.a);
    if(reset){
      acc.set(0,0,0);vel.set(0,0,0);
      commands(clip,tau*phase);integrate(1/120,true)
    }else{
      const count=max(1,Math.ceil(120*dt)),h=dt/count;
      d.subVectors(root,lastRoot).divideScalar(max(.0001,dt)).clampLength(0,6.5);
      tmp.copy(vel);vel.lerp(d,1-exp(-22*dt));
      acc.subVectors(vel,tmp).divideScalar(max(.0001,dt)).clampLength(0,22);
      for(let sub=1;sub<=count;sub++){
       points[0].lerpVectors(lastRoot,root,sub/count);
       commands(clip,tau*(phase-step*(1-sub/count)));
       integrate(h,false)
      }
    }
    old.copy(rootFrame);lastPhase=phase;lastClip=clip;lastRoot.copy(root);
    inverse.copy(rootFrame).invert();
    // Map frames into tail-local space, then apply the rest-to-pose rotation.
    // A uniform in-plane scale keeps round sections round on broad characters.
    normalScale.makeScale(radiusScale,radiusScale,radiusScale);
    frames(points,pose);
    for(let j=0;j<=count;j++)pose[j].multiply(normalScale).multiply(bind[j]).premultiply(inverse);
    deform(pose,rootFrame,inverse);tick.revision++
   }
   tick.joints=joints;tick.revision=0;
   return tick
 }
 return {attach}
})();
