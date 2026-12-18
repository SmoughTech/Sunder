// Bake the wooden frame, stonework, glazed openings and metal fittings into
// one opaque mesh. Only wind-powered or rotating parts need another draw.
const Craft=(()=>{
  const T=THREE, V=T.Vector3, {PI,sin,cos}=Math, turn=2*PI;
  const vec=(x,y,z)=>new V(x,y,z);
  const bronze=0x99632b, iron=0x352e25, shade=0x211b1b;
  function start(s,light){
    const {stone,trim,roof,wood,cloth,metal}=s;
    const pos=[],rgb=[],gain=[],color=new T.Color();
    const rng=GX.rng(48571+s.id.charCodeAt(0)*409);
    const polar=(x,z,r,y,a)=>[x+r*sin(a),y,z+r*cos(a)];
    function pt(p,k,e){pos.push(...p);rgb.push(color.r*k,color.g*k,color.b*k);gain.push(e)}
    function tri(a,b,c,paint,k=1,e=0){
      color.setHex(paint);pt(a,k,e);pt(b,k,e);pt(c,k,e)
    }
    function face(a,b,c,d,paint,k=1,e=0,top=1){
      color.setHex(paint);
      pt(a,k,e);pt(b,k,e);pt(c,k*top,e);pt(a,k,e);pt(c,k*top,e);pt(d,k*top,e)
    }
    function prism(A,B,paint,k=1,e=0){
      for(let j=0;j<4;j++)face(A[j],A[(j+1)%4],B[(j+1)%4],B[j],paint,k,e,1.06);
      face(B[0],B[1],B[2],B[3],paint,k*1.03,e);
      face(A[0],A[3],A[2],A[1],paint,k*.79,e)
    }
    function box(x,y,z,w,h,d,c,angle=0,k=1,e=0){
      const C=cos(angle),S=sin(angle);
      const row=v=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>
        [x+(i*C*w+j*S*d)*.5,v,z+(j*C*d-i*S*w)*.5]);
      prism(row(y-h*.5),row(y+h*.5),c,k,e)
    }
    function beam(a,b,w,c,d=w,taper=1){
      const start=vec(...a),end=vec(...b),axis=end.clone().sub(start).normalize();
      const u=(Math.abs(axis.y)<.93?vec(0,1,0):vec(0,0,1)).cross(axis).normalize().multiplyScalar(.5*w);
      const v=u.clone().cross(axis).normalize().multiplyScalar(.5*d);
      const edges=(p,t)=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>
        p.clone().addScaledVector(u,i*t).addScaledVector(v,j*t).toArray());
      prism(edges(start,1),edges(end,taper),c);
    }
    function lathe(x,z,n,rings,paint,phase=0,e=0,variation=0){
      for(let i=0;i<n;i++){
        const a=phase+i*turn/n,b=phase+(i+1)*turn/n;
        const p=(j,t)=>polar(x,z,rings[j][1],rings[j][0],t);
        for(let j=1;j<rings.length;j++){
          const tint=rings[j][2]??paint, k=(rings[j][3]??1)*(1+variation*(rng()-.5));
          if(!rings[j][1])tri(p(j-1,a),p(j-1,b),p(j,a),tint,k,e);
          else if(!rings[j-1][1])tri(p(j-1,a),p(j,b),p(j,a),tint,k,e);
          else face(p(j-1,a),p(j-1,b),p(j,b),p(j,a),tint,k,e);
        }
      }
    }
    function drum(y,h,r,c,n=12,x=0,z=0,top=r,phase=PI/n,e=0){
      lathe(x,z,n,[[y,0],[y,r,c,.66],[y+h,top],[y+h,0]],c,phase,e)
    }
    // Staggered, bevelled voussoirs with real mortar gaps between courses.
    function masonry(base,height,r,top,c=stone,n=16){
      const rows=Math.round(height/.295),step=height/rows;
      const rr=i=>r+(top-r)*i/rows;
      drum(base,height,r-.027,0x4b413b,24,0,0,top-.027);
      for(let i=0;i<rows;i++){
        const y=base+i*step,q=rr(i),m=rr(i+1),offset=(i%2)*PI/n;
        for(let j=0;j<n;j++){
          const a=j*turn/n+offset+.005,b=(j+1)*turn/n+offset-.005;
          const k=.75+rng()*.4;
          const p=(rad,h,t)=>polar(0,0,rad,y+h,t);
          face(p(q,.009,a),p(q,.009,b),p(m,step-.021,b),p(m,step-.021,a),c,k,0,1.08);
          face(p(m,step-.021,a),p(m,step-.021,b),p(m-.018,step-.007,b),p(m-.018,step-.007,a),c,k*1.07);
        }
      }
    }
    function gallery(y,r,h,n,c=wood){
      for(let i=0;i<n;i++){
        const p=(j,v)=>polar(0,0,r,y+v,j*turn/n+PI/n);
        beam(p(i,0),p(i,h+.06),.078,c);
        beam(p(i,h*.38),p(i+1,h*.38),.045,c);
        beam(p(i,h),p(i+1,h),.078,trim);
      }
    }
    function ports(y,r,h,w,n=8,c=trim,lit=.65){
      for(let i=0;i<n;i++){
        const a=turn*i/n;
        function block(u,v,d,width,height,paint,heat){
          box(sin(a)*(r+d)+cos(a)*u,y+v,cos(a)*(r+d)-sin(a)*u,width,height,.075,paint,a,1,heat);
        }
        block(0,0,.014,w+.09,h+.08,shade);
        block(0,0,.035,w-.042,h-.08,0x453226,lit);
        block(0,0,.082,.039,h,iron);
        block(0,-h*.5,.082,w+.21,.10,c);
        block(0,h*.5,.062,w+.12,.076,c);
      }
    }
    function spire(x,z,y,r,h,sides=8,c=roof,finial=metal){
      const phase=PI/sides;
      drum(y-.17,.16,r*.99,wood,sides,x,z,r,phase);
      const rows=Math.min(9,Math.max(3,Math.round(h/.33)));
      const rad=t=>r*(1-t)*(.78+.22*(1-t)**4);
      for(let i=0;i<rows;i++){
        const a=i/rows,b=(i+1)/rows,v=y+h*a;
        lathe(x,z,sides,[[v-.044,rad(a)],[v,rad(a)+.024,c,.69],
            [y+h*b,rad(b),c,.93]],c,phase,0,.25);
      }
      for(let i=0;i<sides;i++){
        const a=phase+turn*i/sides;
        const p=t=>polar(x,z,rad(t)+.025,y+h*t,a);
        beam(p(0),p(.27),.046,finial);
        beam(p(.27),p(1),.045,finial,.045,.58)
      }
      drum(y+h-.12,.26,.105,finial,8,x,z,.04)
    }
    function mesh(title){
      const g=new T.BufferGeometry();
      for(const [k,a,n] of [['position',pos,3],['color',rgb,3],['lamp',gain,1]]){
        g.setAttribute(k,new T.Float32BufferAttribute(a,n))
      }
      g.computeVertexNormals();g.computeBoundingSphere();
      const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
      const native=m.onBeforeCompile;
      m.onBeforeCompile=function(sh,r){
        native.call(this,sh,r);
        sh.uniforms.civicLight=light;
        sh.vertexShader='attribute float lamp; varying float vLamp;\n'+sh.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\n vLamp=lamp;');
        sh.fragmentShader='varying float vLamp; uniform float civicLight;\n'+sh.fragmentShader
          .replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.46,.54,.096)*vLamp*civicLight;');
      };
      m.customProgramCacheKey=()=>'sunder-town-lantern-1';
      const o=new T.Mesh(g,m);
      o.receiveShadow=o.castShadow=true;o.name=title;return o;
    }
    return {beam,box,lathe,face,tri,polar,drum,masonry,ports,gallery,spire,mesh};
  }
  return {start};
})();
