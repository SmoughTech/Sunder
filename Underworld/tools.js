'use strict';
// Aiming and reach are expressed in local metres. Pure math so the same cuts
// can be replayed against density in the desktop tests without a renderer.
(function(root){
  const {hypot,abs,min,max,round}=Math;
  const clamp=(n,a,b)=>min(b,max(a,n)),snap=n=>round(n*1000)/1000;
  function plan(rock,p,d,mode,fill=false){
    const {x,z}=p,y=p.y,dx=d.x,dz=d.z,grade=[0,-.365,.365,0][mode],r=1.42;
    const floor=mode===0&&Number.isFinite(p.gradeY)&&abs(p.gradeY-y)<.63?p.gradeY:round(y*5)/5;
    const target=(s,h)=>({x:x+s*dx,y:h,z:z+s*dz});
    const D=(s,h)=>rock.density(x+s*dx,h,z+s*dz);
    const denied=(msg,t=target(2,y+.2))=>({point:t,ok:false,msg});
    const reach=3.25;
    let first=Infinity,pt,edit;
    function plane(s){return floor+grade*s}
    if(!p.grounded)return denied('Find your footing');
    if(fill||mode===3){
      // Sculpt the first surface along the line from the hand to the cursor.
      const slope=clamp(-1.28/Math.max(.37,d.range),-2.6,-.04);
      const amt=fill?.84:.88,step=.087/hypot(1,slope);
      for(let s=.12;s<=reach+.01;s+=step){
        const h=y+1.15+s*slope;
        if(D(s,h)>0){first=s;pt=target(s-step*.46,h-slope*step*.46);break}
      }
      if(!pt)return denied('Aim at nearby ground');
      edit={...pt,r:amt,fill};
    }else{
      // Test both shin and head clearance so that an overhang or a low lip
      // can be removed even if the central ray reaches an empty chamber.
      for(let s=.23;s<=reach+.01;s+=.095){
        const h=plane(s);
        for(const off of [1.06,.52,1.77,.21,2.06]){
          if(D(s,h+off)>.027){
            first=s;pt=target(s,h+off);
            break
          }
        }
        if(pt)break
      }
      if(!pt){
        for(let s=-.22;s<=.22;s+=.055){
          if(D(s,y+1.94)>.002){first=max(.04,s);pt=target(first,y+1.94);break}
        }
      }
      if(!pt){
        if(mode===0){
          // A level cut in open air has no wall to strike. Leave the floor
          // intact even if the mouse remains held after a breakthrough.
          return denied('No wall in reach',target(2.25,y+.03))
        }
        return denied(grade>0?'Aim uphill or into rock':'Move closer to the slope',target(2.25,y+.03))
      }
      if(mode===1&&first<.92)first=.92;
      const s=max(.1,first-.92),t=min(first+.19,reach);
      const a=target(s,plane(s)+r-.14),b=target(t,plane(t)+r-.14);
      edit={...a,x2:b.x,y2:b.y,z2:b.z,r,flat:true,fill:false};
    }
    const {x:X,y:Y,z:Z}=pt,f=rock.density,u=.13;
    let nx=f(X-u,Y,Z)-f(X+u,Y,Z),ny=f(X,Y-u,Z)-f(X,Y+u,Z),nz=f(X,Y,Z-u)-f(X,Y,Z+u);
    const length=hypot(nx,ny,nz);
    if(length<.01){nx=-dx;ny=0;nz=-dz}else{nx/=length;ny/=length;nz/=length}
    const normal={x:nx,y:ny,z:nz};
    if(fill){
      edit.x+=nx*.29;edit.y+=ny*.29;edit.z+=nz*.29;
      const h=clamp(edit.y,y+.24,y+1.66);
      if(hypot(edit.x-x,edit.y-h,edit.z-z)<edit.r+.52)return denied('Stand farther back',pt);
      if(edit.y+edit.r>10)return denied('Above survey limit',pt)
    }
    if(min(edit.y,edit.y2??edit.y)-edit.r < -23.62||pt.y< -23.32)return denied('Bedrock',pt);
    if(max(abs(edit.x),abs(edit.z),abs(edit.x2||0),abs(edit.z2||0))>31)return denied('Edge of survey',pt);
    const kind=rock.material(X,Y,Z);
    if(kind==='bedrock')return denied('Bedrock',pt);
    edit.kind=kind;
    for(const k in edit)if(typeof edit[k]==='number')edit[k]=snap(edit[k]);
    return {point:pt,ok:true,normal,edit,kind}
  }
  // Item prompts and the authoritative pickup must agree when two floors
  // overlap or a narrow pillar separates the player from a loose piece.
  function canTake(rock,p,item){
    const dx=item.x-p.x,dy=item.y-p.y,dz=item.z-p.z;
    if(abs(dy)>1.55)return false;
    const count=Math.max(3,Math.ceil(hypot(dx,dy-.73,dz)/.12));
    for(let k=1;k<count;k++){
      const t=k/count;
      if(rock.density(p.x+dx*t,p.y+.83+(dy-.73)*t,p.z+dz*t)>.015)return false
    }
    return true
  }
  // One strike wherever the pick is aimed. Ground between the miner and
  // the pointer, right up to the boots, is dug out as a bowl so a working
  // can go down. A rock face is cut as a level, walkable heading.
  function strike(rock,p,d){
    const spot=plan(rock,p,d,3,false);
    if(spot.ok&&spot.point.y<p.y+.34)return spot;
    const heading=plan(rock,p,d,0,false);
    if(heading.ok||!spot.ok)return heading;
    return spot
  }
  const tools={plan,strike,canTake};
  if(typeof module!=='undefined'&&module.exports)module.exports=tools;else root.DeepTools=tools
})(globalThis);
