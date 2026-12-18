// The Watching Eye. All coordinates below are relative to the native eyeG.
// The parent still owns aim, travel, floating height, death roll and hit timing.
const DreadEye=(()=>{
  const {sin,cos,sqrt,min,max,abs,PI,hypot}=Math,TAU=2*PI;
  const mix=(a,b,s)=>a+(b-a)*s, sat=x=>min(1,max(0,x));
  const ease=x=>(x=sat(x),x*x*(3-2*x));
  const noise=n=>{const a=sin(n*238.94+71.3)*7467.72;return a-Math.floor(a)};
  function make(b){
    const T=THREE,root=new T.Group(),gaze=new T.Group(),meshes=[];
    root.name='Watching Eye';gaze.name='Ocular motion';root.add(gaze);
    const seed=(Number(b.seed)||17)%239;
    const shade=new T.Color();
    // Each material is drawn once. The moving sheets share a topology and
    // reuse their typed buffers, including the tube cross sections.
    function batch(){
      const p=[],c=[],ix=[];
      function v(x,y,z,col,k=1){
        shade.setHex(col);
        p.push(x,y,z);c.push(shade.r*k,shade.g*k,shade.b*k);
      }
      function span(rows,n,seam=true,reverse=false){
        const start=p.length/3;
        for(let j=0;j<rows;j++)for(let i=0;i<(seam?n:n-1);i++){
          const a=start+j*n+i,d=start+j*n+(i+1)%n;
          if(reverse)ix.push(a,d,a+n,d,d+n,a+n);
          else ix.push(a,a+n,d,d,a+n,d+n);
        }
        return start;
      }
      function finish(name,parent,moving,lit,roughness=.42){
        const g=new T.BufferGeometry();
        const pos=new T.Float32BufferAttribute(p,3);
        if(moving)pos.setUsage(T.DynamicDrawUsage);
        g.setAttribute('position',pos);
        g.setAttribute('color',new T.Float32BufferAttribute(c,3));
        g.setIndex(ix);
        const mat=lit?new T.MeshStandardMaterial({vertexColors:true,roughness,metalness:.025}):
          new T.MeshBasicMaterial({vertexColors:true});
        const m=new T.Mesh(g,mat);m.name=name;
        g.boundingSphere=new T.Sphere(new T.Vector3(),moving?2:.99);
        m.castShadow=lit;m.receiveShadow=lit;
        parent.add(m);meshes.push(m);
        function commit(){pos.needsUpdate=true;if(lit)g.computeVertexNormals()}
        if(!moving)commit();
        return {mat,a:pos.array,commit}
      }
      return {v,span,finish,p,ix}
    }
    // Parallel transport along each centre line keeps the hooks and their
    // coloured ventral stripes from flipping at a bend.
    function pipe(out,base,curve,n,m){
      let ux=1,uy=0,uz=0;
      let idx=base*3;
      for(let i=0;i<=n;++i){
        const k=i*4,a=max(k-4,0),d=min(k+4,n*4);
        let x=curve[d]-curve[a],y=curve[d+1]-curve[a+1],z=curve[d+2]-curve[a+2];
        const f=1/max(1e-8,hypot(x,y,z));x*=f;y*=f;z*=f;
        if(i===0&&abs(x)>.88){ux=0;uy=1}
        const h=x*ux+y*uy+z*uz;
        ux-=h*x;uy-=h*y;uz-=h*z;
        const l=1/max(1e-8,hypot(ux,uy,uz));ux*=l;uy*=l;uz*=l;
        const vx=y*uz-z*uy,vy=z*ux-x*uz,vz=x*uy-y*ux;
        for(let j=0;j<m;j++){
          const ang=TAU*j/m;
          const s=curve[k+3]*sin(ang),c=curve[k+3]*cos(ang);
          out[idx++]=curve[k]+ux*c+vx*s;
          out[idx++]=curve[k+1]+uy*c+vy*s;
          out[idx++]=curve[k+2]+uz*c+vz*s;
        }
      }
    }
    // Outer coat, limbal bruising and a branching ciliary blood supply.
    const coat=batch(),N=48,R=24;
    coat.span(R,N);
    for(let j=0;j<=R;++j){
      const a=.393+(PI-.398)*j/R;
      for(let i=0;i<N;++i){
        const q=TAU*i/N,u=noise(i+79*j);
        const pale=a<.55?0xb08b9c:a<.75?0xf2e3cf:a<.92?0xdec1b6:
          a<1.11?0xba807e:a<1.26?0x8d545b:0x421e38;
        coat.v(.75*sin(a)*cos(q),.75*sin(a)*sin(q),.75*cos(a),pale,.84+.16*u)
      }
    }
    function vessel(id,q,a,len,turn,rad,n){
      const curve=new Float32Array((n+1)*4);
      const base=coat.span(n,5,true,true);
      for(let j=0;j<=n;j++){
        const u=j/n,k=j*4,t=a-u*len,r=.751;
        const phi=q+turn*u+sin(id*3.7+u*11)*.019+.024*(noise(id+j)-.5);
        curve[k]=r*sin(t)*cos(phi);curve[k+1]=r*sin(t)*sin(phi);
        curve[k+2]=r*cos(t);curve[k+3]=rad*(1-.93*u);
        for(let l=0;l<5;l++)coat.v(0,0,0,l===2?0xb04854:0x84243f,.79+.21*noise(j+id))
      }
      pipe(coat.p,base,curve,n,5);
      return curve
    }
    for(let i=0;i<19;++i){
      const a=TAU*(i+.4*noise(i))/19,turn=(noise(i+9)-.5)*.36;
      const line=vessel(i,a,1.17,.47+noise(i+29)*.21,turn,.005+.007*noise(i+1),10);
      const q=Math.atan2(line[21],line[20]);
      vessel(30+i,q,Math.acos(line[22]/.751),.15+.12*noise(i+48),
             (i%2?1:-1)*.21,.0048,5)
    }
    const white=coat.finish('Sclera and capillaries',gaze,false,true,.245);
    // Radial fibres terminate in a dark rim. The aperture changes width
    // independently of gaze and the rigid eyeball.
    const lens=batch(),A=112;
    const rings=[0,.043,.087,.17,.29,.41,.54,.67,.81,.91,.955,1];
    const colors=[0xf2d9ff,0xd0acff,0x753fff,0x472080,0x7a3aa8,0x9a55d1,
      0x7a3aa8,0x6e42a5,0x3d2266,0x231637,0x120c23,0x432650];
    const radial=new Float32Array(A*3);
    lens.span(rings.length-1,A);
    for(let j=0;j<rings.length;++j)for(let i=0;i<A;++i){
      const u=rings[j],f=noise(i*3.92);
      if(j===0){
        radial[i*3]=cos(TAU*i/A);radial[i*3+1]=sin(TAU*i/A);
        radial[i*3+2]=.024*(noise(i+43)-.5)
      }
      const k=.51+.68*f+.35*noise(i*24+j);
      const ice=j>1&&j<8&&f>.91,amber=j>2&&j<6&&f<.067;
      lens.v(0,0,0,ice?0xbbacff:amber?0xe78c3f:colors[j],j<2?1:k)
    }
    const black=lens.p.length/3;
    for(let i=0;i<A;++i){
      lens.v(0,0,0,0x0a0413);
      lens.ix.push(black+A,black+i,black+(i+1)%A)
    }
    lens.v(0,0,.769,0x020108);
    // Two specular highlights on the cornea, with the main one clipped like
    // a reflection of the sky. Both sit inside the closing lids.
    for(const [x,y,w,h]of [[-.107,.163,.042,.020],[-.051,.201,.013,.010]]){
      const center=lens.p.length/3;
      for(let i=-1;i<16;i++){
        const dx=i<0?0:w*cos(TAU*i/16),dy=i<0?0:h*sin(TAU*i/16);
        const xx=x+dx,yy=y+dy+.27*dx;
        lens.v(xx,yy,sqrt(.782*.782-xx*xx-yy*yy),i<0?0xffffff:0xc3dcff);
        if(i>=0)lens.ix.push(center,center+1+i,center+1+(i+1)%16)
      }
    }
    const iris=lens.finish('Amethyst iris',gaze,true,false);
    function dilate(width,height){
      const a=iris.a;
      for(let i=0;i<A;i++){
        const x=radial[i*3],y=radial[i*3+1],d=radial[i*3+2];
        for(let j=0;j<rings.length;j++){
          const k=3*(j*A+i),r=rings[j],u=r+d*sin(PI*r);
          const xx=x*mix(width,.354,u),yy=y*mix(height,.354,u);
          a[k]=xx;a[k+1]=yy;a[k+2]=sqrt(.766*.766-xx*xx-yy*yy)+.006*sin(PI*u);
          if(j===0){
            const q=(black+i)*3;
            a[q]=xx;a[q+1]=yy;a[q+2]=a[k+2]
          }
        }
      }
      iris.commit()
    }
    // The lids wrap along meridians instead of scaling the whole eye flat.
    // The rolled wet margin slides over a second, heavier crest of scutes.
    const skin=batch(),S=51;
    const seams=[0,.012,.027,.045,.058,.079,.103,.128,.157,.188,.21,.246,
                 .286,.33,.391,.456,.524,.61,.69,.764,.84,.92,1];
    const rise=[.046,.067,.072,.049,.036,.051,.087,.102,.096,.069,.049,.061,
                 .078,.083,.061,.072,.044,.058,.073,.054,.063,.057,.05];
    const hide=[0x301429,0xaf5667,0xc97b7d,0x772738,0x38182b,0x65304a,0x71334d,
      0x71304a,0x492137,0x331730,0x24132b,0x5b334c,0x75455b,0x4e293e,
      0x34162d,0x4d233a,0x31152d,0x471a33,0x62263e,0x341129,0x511f36,0x43152b,0x32112b];
    const profiles=[];
    for(const dir of [1,-1]){
      const base=skin.span(seams.length-1,S,false,dir>0);
      for(let j=0;j<seams.length;j++){
        const wing=j>=5&&j<=9,fine=j>10;
        for(let i=0;i<S;i++){
          const s=2*i/(S-1)-1,x=sin(s*1.568),u=cos(s*1.568);
          const ridge=(1+cos(x*23+.8*sin(2*x)+seams[j]*3))*.5;
          const bump=u*(wing?ridge*ridge*(dir>0?.067:.023):fine?.016*sin(28*x+j):.002);
          const r=.75+mix(.048,rise[j]+bump,u);
          const hue=wing&&ridge>.51?(j===6?0xb38a75:j===7?0x9c6c62:0x492839):hide[j];
          skin.v(x*r,0,0,hue,(.78+.22*noise(i+j*29))*(.66+.34*u));
          profiles.push([3*(base+j*S+i),r*u,seams[j],dir,x,u])
        }
      }
    }
    // Each nerve grows through a ridged cuff that stays anchored as
    // its outer whip flexes.
    for(let i=0;i<7;i++){
      const a=TAU*i/7+.24,base=skin.span(6,12,true,true),line=[];
      for(let j=0;j<=6;j++){
        const u=j/6,r=.432+.134*u;
        line.push(r*cos(a),r*sin(a),-.537-.154*u,[.103,.168,.174,.145,.137,.119,.085][j]);
        for(let k=0;k<12;k++)skin.v(0,0,0,j===3?0x682c43:j===4?0x64263f:0x3d162b,.74+.31*noise(i+6*j+k))
      }
      pipe(skin.p,base,line,6,12)
    }
    const lids=skin.finish('Armoured nictitating lids',root,true,true,.456);
    function blink(open,hot,bite){
      const a=lids.a;
      for(let i=0;i<profiles.length;i++){
        const p=profiles[i],k=p[0],r=p[1],v=p[2],s=p[3],x=p[4],u=p[5];
        const lid=s>0?.81-.19*x*x+.096*abs(x):.63+.047*x*x;
        const edge=-.041+.09*x*x+.018*sin(x*6)+s*(open*(lid+.225*hot-.081*bite)*u-.008);
        const angle=mix(edge,s*PI,v);
        a[k+1]=r*sin(angle);a[k+2]=r*cos(angle)
      }
      lids.commit()
    }
    // Seven independent optic nerves spring from the rear of the socket.
    const cords=batch(),rays=[],steps=25,sides=9;
    for(let i=0;i<7;++i){
      const base=cords.span(steps,sides,true,true);
      const phi=TAU*i/7+.24;
      rays.push({base,x:cos(phi),y:sin(phi),phase:TAU*noise(i+seed),
        length:.81+.081*noise(i+17),curve:new Float32Array(4*(steps+1))});
      for(let j=0;j<=steps;++j)for(let s=0;s<sides;++s){
        const color=j>=23?0xd4a68f:j===22?0x301528:j===21?0xa87972:
          j%5===0?0x492038:s===0?0xb46372:s<3?0x893e56:s===5?0x3d1838:0x63263f;
        cords.v(0,0,0,color,.79+.21*noise(j*8+s+i*144))
      }
    }
    const tails=cords.finish('Seven living tendrils',root,true,true,.36);
    const pulseMesh=batch();
    const bands=[6,11,16,21];
    for(let i=0;i<7;i++)for(let g=0;g<bands.length;g++){
      pulseMesh.span(1,sides,true,true);
      for(let j=0;j<2*sides;j++)pulseMesh.v(0,0,0,j%3===1?0xf6cdff:0xa768f2)
    }
    const runes=pulseMesh.finish('Pulse along the optic nerves',root,true,false);
    function trail(t,w,hot,bite,fall){
      const out=tails.a,energy=runes.a;
      let at=0;
      for(let i=0;i<rays.length;i++){
        const {x,y,phase,base,length,curve}=rays[i];
        const pulse=sin(phase+t*2.9);
        let xx=.45*x,yy=.45*y,zz=-.55;
        for(let j=0;j<=steps;j++){
          const k=4*j,u=j/steps;
          if(j){
            // Advance by fixed arc length. Curl may change the projected
            // reach, but never stretches the flesh during a cast or impact.
            const bend=phase+u*6.1-t*3.1+w*.26;
            const sweep=.94+.27*pulse+.74*hot+.3*bite+.31*sin(bend);
            const twist=.71*sin(bend*.91)+.38*sin(phase-t*2+u*9.3)*u;
            const vx=x*sweep-y*twist;
            const vy=y*sweep+x*twist-.55*u*(1-.83*hot)+.11*cos(w+phase)*u;
            const vz=-.92+u*(.21+.71*sin(bend+1.2)+.39*bite)+.38*fall;
            const d=length/(steps*hypot(vx,vy,vz));
            xx+=d*vx;yy+=d*vy;zz+=d*vz
          }
          curve[k]=xx;curve[k+1]=yy;curve[k+2]=zz;
          const lump=(j%5===0?1.25:1)+.062*cos(t*4.1+phase-u*9);
          curve[k+3]=j===steps?.0004:(.092*(1-u)**1.07+.008)*lump*(1-.17*fall)
        }
        pipe(out,base,curve,steps,sides);
        for(let q=0;q<bands.length;q++){
          const j=bands[q],bulge=1.036+.17*hot+.06*sin(t*5+phase-j*.51);
          for(let k=0;k<2;k++)for(let s=0;s<sides;s++){
            const from=3*(base+j*sides+s),step=3*sides;
            const lerp=k?.41:.08;
            for(let m=0;m<3;m++){
              const core=mix(curve[4*j+m],curve[4*j+4+m],lerp);
              energy[at++]=mix(core,mix(out[from+m],out[from+step+m],lerp),bulge)
            }
          }
        }
      }
      tails.commit();runes.commit()
    }
    let prevDamage=0,flinch=0;
    function update(time,dt,damage){
      const t=Number.isFinite(time)?time:(b.t||0),p=b.phase||0;
      const down=sat(b.fall||0),wound=sat(damage||0);
      const charge=ease(b.castA||0)*(1-down);
      const bite=b.bite>0?sin(PI*sat(b.bite/.6)):0;
      flinch=max(flinch*Math.exp(-14*min(.1,max(0,dt||0))),sat(7*(wound-prevDamage)));
      prevDamage=wound;
      const age=t+seed*.371,beat=sin(age*4.27),alert=1-charge;
      const tBlink=age%4.91;
      const shut=(1-ease(abs(tBlink-.14)/.14))*alert*(1-bite);
      const open=(1-max(shut,.52*flinch))*(1-.97*ease(down));
      blink(open,charge,bite);
      const calm=open*alert*(1-.72*bite);
      gaze.rotation.set(.063*sin(age*.95)*calm,
        .117*Math.tanh(2.4*sin(age*1.47)+.45*cos(age*2.61))*calm,
        .086*sin(age*.77)-.11*charge);
      dilate(.115+.012*beat-.071*charge-.019*bite+.031*down,
        .165+.009*sin(age*2.37)+.019*charge-.012*bite);
      trail(age,p,charge,bite,down);
      white.mat.color.setRGB(1,.99-wound*.38-flinch*.16,.97-wound*.28);
      lids.mat.color.setRGB(1+flinch*.7,1-.33*wound,1-.2*wound);
      const drive=(1-down)*charge*(1.7+.27*sin(t*22));
      const life=1-.89*down;
      iris.mat.color.setRGB(life*(.97+drive*.81),life*(.92+drive*.95),life*(1.+drive));
      runes.mat.color.setRGB(.36+.8*drive,.21+.75*drive,.54+drive);
      runes.mat.color.multiplyScalar(life*(.9+.12*beat))
    }
    function dispose(){
      for(const mesh of meshes){mesh.geometry.dispose();mesh.material.dispose()}
      meshes.length=0
    }
    update(0,0,0);
    return {root,update,dispose}
  }
  return {make};
})();
