'use strict';
// Local walking surface for the cutaway. Each pixel has its own floor. An
// unopened room directly below a path cannot be exposed by a horizontal cut.
(function(root){
  const {round,min,max,abs,hypot,exp}=Math;
  const H=.375,limit=42;
  const sat=v=>max(0,min(1,v));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const none=999;
  // opts.wide: one fixed window over a whole 62 m working, with no range
  // limit. Every connected passage stays uncovered however far the miner
  // walks, so only the lighting decides what can be seen.
  function create(rock,opts={}){
    const wide=!!opts.wide,N=wide?179:113,M=N*N,L=(N-1)/2,span=N*H;
    const offsets=[1,-1,N,-N];
    const d=rock.density;
    const rgba=new Uint8Array(M*4);
    const height=new Float32Array(M),cache=new Float32Array(M);
    const roofed=new Uint8Array(M);
    const queue=new Uint16Array(M),steps=new Uint8Array(M),reach=new Uint8Array(M);
    const state={N,span,rgba,x:0,z:0,near:99,room:0,open:0,revision:0};
    let sx=Infinity,sz=Infinity,sy=Infinity,cx=0,cz=0,dirty=true,reset=true;
    let xPan=0,zPan=0,zoomPan=0,offY=0,lastY=Infinity;
    // Refine an SDF contact along world up. Check the ankle, trunk and
    // crown independently so a thin lip or a peephole won't flood a room.
    function contact(i,x,y,z){
      if(abs(cache[i]-y)<.4)return cache[i];
      const dy=d(x,y,z);
      if(dy>.365||dy<-.555)return none;
      let h=y+dy;
      const adjust=d(x,h,z);
      if(abs(adjust)>.016)h+=adjust;
      if(h-y>.372||h-y<-.545||
         d(x,h+.425,z)>-.087||d(x,h+1.11,z)>-.145||
         d(x,h+1.745,z)>-.025||d(x,h-.115,z)<.015)return none;
      cache[i]=h;
      roofed[i]=Number(rock.surface(x,z)-h>1.87&&
        (d(x,h+2.64,z)>.03||d(x,h+3.55,z)>.03||d(x,h+4.9,z)>.03||d(x,h+6.3,z)>.03));
      return h
    }
    // A wide window also follows open air over a ledge. Seen from above,
    // a pit and the floor around it are one space: stepping down into a
    // hole must not cover the gallery it was dug from, and the miner in the
    // gallery can see the bottom of the hole. Results are kept per cell and
    // direction until the rock changes.
    const ledgeFrom=wide?new Float32Array(M*4).fill(none):null,ledgeTo=wide?new Float32Array(M*4):null;
    function settle(j,x,z,air,solid){
      for(let n=0;n<7;n++){
        const mid=(air+solid)*.5;
        if(d(x,mid,z)>0)solid=mid;else air=mid
      }
      cache[j]=air;roofed[j]=1;
      return air
    }
    function ledge(j,k,nx,nz,h,x,z){
      const slot=j*4+k;
      if(abs(ledgeFrom[slot]-h)<.04)return ledgeTo[slot];
      ledgeFrom[slot]=h;
      let found=none;
      if(d(nx,h+.5,nz)<0&&d(nx,h+1.2,nz)<0){
        // The neighbour is open at knee and chest height: its floor is lower.
        let y=h;
        for(let n=0;n<72&&d(nx,y,nz)<0;n++)y-=.25;
        if(d(nx,y,nz)>=0)found=settle(j,nx,nz,y+.25,y)
      }else for(let y=h+.5;y<h+9;y+=.25){
        // Climb the face while this side is still open. The neighbour's
        // floor is where its rock gives way to standing room.
        if(d(x,y+.9,z)>0)break;
        if(d(nx,y,nz)<0){
          if(d(nx,y+.9,nz)<0&&d(nx,y+1.6,nz)<0)found=settle(j,nx,nz,y,y-.25);
          break
        }
      }
      return ledgeTo[slot]=found
    }
    // Grid cells are fixed in the world. Recenter only when the moving
    // player nears the window boundary and retain stair heights between steps.
    function rebuild(p){
      sx=round(p.x/H);sz=round(p.z/H);sy=p.y;
      if(reset||!wide&&max(abs(sx-cx),abs(sz-cz))>10){
        cx=wide?0:sx;cz=wide?0:sz;cache.fill(none);reset=false;
        if(wide)ledgeFrom.fill(none);
      }
      const left=(cx-L)*H,front=(cz-L)*H;
      state.x=cx*H;state.z=cz*H;
      const first=L+sx-cx+N*(L+sz-cz);
      steps.fill(255);
      let start=contact(first,sx*H,p.y,sz*H);
      if(start===none){
        // A jump or a falling player still gets the floor beneath the feet.
        for(let delta=.26;delta<=2&&start===none;delta+=.34)start=contact(first,sx*H,p.y-delta,sz*H);
        if(start===none)start=p.y
      }
      let used=1,weight=0,area=0,focusX=0,focusZ=0,nearest=99;
      queue[0]=first;steps[first]=0;height[first]=start;
      for(let at=0;at<used;at++){
        const i=queue[at],ix=i%N,iz=(i/N)|0,x=left+ix*H,z=front+iz*H;
        const h=height[i],next=steps[i]+1,dx=x-p.x,dz=z-p.z;
        const radius2=dx*dx+dz*dz;
        if(roofed[i]){
          nearest=min(nearest,(next-1)*H);
          if(radius2<64){
            const w=1-radius2/64;
            focusX+=w*dx;focusZ+=w*dz;weight+=w;
            if(radius2<36)area+=H*H
          }
        }
        if(wide){if(ix<2||ix>N-3||iz<2||iz>N-3)continue}
        else if(next>limit||radius2>209||next>19&&!roofed[i]&&nearest>4)continue;
        for(let k=0;k<4;k++){
          const j=i+offsets[k];if(steps[j]!==255)continue;
          const nx=x+(k===0?H:k===1?-H:0),nz=z+(k===2?H:k===3?-H:0);
          let f=contact(j,nx,h,nz);
          if(f===none&&wide)f=ledge(j,k,nx,nz,h,x,z);
          if(f===none)continue;
          // Distance no longer fades a wide window: hold the count below it.
          steps[j]=wide?min(next,limit-8):next;height[j]=f;queue[used++]=j
        }
      }
      state.open=used;
      state.near=nearest;
      state.room=sat((area-17)/49);
      const factor=weight?min(.83/max(.001,hypot(focusX/weight,focusZ/weight)),.42)/weight:0;
      state.pullX=focusX*factor;state.pullZ=focusZ*factor;
      // Extend each floor beneath the wall on its own side. Dilated cells
      // cannot join components. Deeper layers never become fog cutouts.
      reach.set(steps);
      let begin=0;
      // Carry the contours beyond the visible rim. A sudden return to
      // player height would form a knife edge across a downward ramp.
      for(let band=1;band<=18;band++){
        const end=used;
        for(let at=begin;at<end;at++){
          const i=queue[at],h=height[i];
          for(let k=0;k<4;k++){
            const j=i+offsets[k];
            if(steps[j]!==255||k===0&&i%N===N-1||k===1&&i%N===0)continue;
            steps[j]=100+band;reach[j]=reach[i];height[j]=h;queue[used++]=j
          }
        }
        begin=end;
      }
      for(let i=0,k=0;i<M;i++,k+=4){
        const n=steps[i];
        let level=start,mask=255,visibility=0;
        if(n!==255){
          level=height[i];
          if(n<=limit){
            mask=0;
            // Interpolate signed distance on both sides of a wall. Starting
            // every accessible pixel at zero made the rim follow grid steps.
            if(steps[i+1]>limit||steps[i-1]>limit||steps[i+N]>limit||steps[i-N]>limit){
              const sd=d(left+(i%N)*H,level+1.58,front+((i/N)|0)*H);
              mask=max(0,min(108,148+218*sd));
            }
            visibility=255*sat((limit-n+1)/8)
          }else{
            const b=n-100;
            if(b>3)level=lerp(level,start,(b-3)/15);
            else{
              const x=left+(i%N)*H,z=front+((i/N)|0)*H;
              const sd=d(x,level+1.58,z);
              // Keep the exposed face as a half metre of wall. The other
              // side of a closed wall is always capped, including cavities.
              mask=max(b===1?99:b===2?152:227,min(255,148+218*sd));
              visibility=min(255-(b-1)*61,255*sat((limit-reach[i]+1)/8));
            }
          }
        }
        const v=round((level+28)*1024);
        rgba[k]=v>>8;rgba[k+1]=v&255;rgba[k+2]=mask;rgba[k+3]=visibility
      }
      state.revision++;dirty=false
    }
    function query(p){
      if(dirty||abs(sx-p.x/H)>.88||abs(sz-p.z/H)>.88||abs(sy-p.y)>.37)rebuild(p);
      return state
    }
    function covers(x,y,z){
      const gx=round(x/H)-cx+L,gz=round(z/H)-cz+L;
      if(gx<0||gx>=N||gz<0||gz>=N)return false;
      const i=gx+N*gz;
      return steps[i]<=102&&abs(y-height[i]-1)<1.85
    }
    function camera(dt,p,t,zoom){
      // Follow the original tracking target gently. Give connected space
      // room as the player approaches a threshold, retaining manual zoom.
      const s=query(p),active=sat(1-s.near/3.1);
      const k=1-exp(-dt*3.8),w=active*sat((zoom-.46)/.38);
      if(abs(lastY-p.y)>3){xPan=zPan=zoomPan=offY=0}
      lastY=p.y;
      xPan=lerp(xPan,w*s.pullX,k);zPan=lerp(zPan,w*s.pullZ,k);
      offY=lerp(offY,-.15*w,k);
      zoomPan=lerp(zoomPan,(.095+.123*s.room)*w,k);
      return {x:t.x+xPan,y:t.y+offY,z:t.z+zPan,zoom:zoom+zoomPan}
    }
    function invalidate(){dirty=reset=true}
    return {query,covers,camera,invalidate,state}
  }
  const api={create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.DeepSight=api
})(globalThis);
