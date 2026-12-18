// The deck, soffit and edge masonry follow the same parabola as the local
// crossing surface. One baked mesh per bridge, including the lantern glass.
const SpanArt=(()=>{
  const {sin,cos,PI}=Math;
  const lamp={get value(){return .043+.91*(G.night||0)+.11*(Weather.rain||0)}};
  const iron=0x3e3732,bronze=0xb78042,oak=0x825432,tar=0x4a3226;
  const stone=0x918979,cap=0xc4b499,grout=0x574e44;

  function finish(m,timber,b){
    const base=m.onBeforeCompile;
    m.customProgramCacheKey=()=>timber?'sunder-oak-bridge':'sunder-arch-bridge';
    m.onBeforeCompile=function(sh,r){
      base.call(this,sh,r);
      sh.uniforms.spanGrain={value:GX.tex('detail')};
      sh.uniforms.spanGlass={value:new THREE.Vector4(b.width*.5,b.length*.5-(timber?.34:.62),
        b.y0+(timber?1.37:1),b.y1+(timber?1.37:1))};
      const pv='varying vec3 spanP;\n';
      sh.vertexShader=pv+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nspanP=position;');
      sh.fragmentShader=pv+'uniform sampler2D spanGrain; uniform vec4 spanGlass;\n'+sh.fragmentShader
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          vec2 spanUV=spanP.xz+vec2(.437,.291)*spanP.y;
          vec2 stain=texture2D(spanGrain,spanUV*.30).rg-.5;
          float flecks=texture2D(spanGrain,spanUV*${timber?'vec2(.29,2.17)':'1.15'}).r-.5;
          float wear=.98+.53*stain.r+.58*stain.g+.68*flecks;
          // Double wheel paths and dark damp courses just above the water.
          float travel=abs(abs(spanP.x)-.77)+stain.r*.34;
          float low=1.-smoothstep(-.47,-.04,spanP.y+.4*stain.g);
          diffuseColor.rgb*=wear*(.70+.29*smoothstep(.042,.32,travel));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.49,.35),low);
          // A short warm falloff on the deck, with no extra shadow passes.
          vec2 delta=abs(spanP.xz)-spanGlass.xy;
          float dy=spanP.y-(spanP.z<0.?spanGlass.z:spanGlass.w);
          float pool=max(0.,.91-.083*(dot(delta,delta)+dy*dy));
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.352,.082)*pool*pool*pool*civicLight;
        `);
    };
  }

  function make(b){
    const timber=b.style==='timber',L=b.length,W=b.width*.5,A=L*.5;
    const rand=GX.rng((b.seed^31714943)>>>0);
    const {lathe,face,tri,box,beam,mesh}=Craft.start({id:b.style},lamp);
    const h=z=>{
      const t=(z+A)/L;
      return b.y0+(b.y1-b.y0)*t+4*b.arch*t*(1-t);
    };
    function lantern(x,z,y){
      const n=6, a=PI/n;
      lathe(x,z,n,[[y,.162],[y+.105,.19],[y+.146,.159,bronze],
        [y+.48,.191],[y+.526,.253,iron],[y+.555,.26,bronze],
        [y+.705,.069,0x45514d],[y+.776,.084,bronze],[y+.853,0,bronze]],iron,a);
      lathe(x,z,n,[[y+.116,.165],[y+.493,.196]],0xf5be67,a,2.3);
      for(let i=0;i<n;i++){
        const q=a+i*PI*2/n;
        beam([x+.164*sin(q),y+.11,z+.164*cos(q)],[x+.199*sin(q),y+.5,z+.199*cos(q)],.026,iron);
      }
    }
    // Sweep one cut board or course from z0 to z1. Cross sections are
    // vertical even on sloped approaches so adjacent ends meet exactly.
    function slab(l,r,z0,z1,lo,hi,c,k=1,ends=true){
      const p=(x,y,z)=>[x,h(z)+y,z];
      const a=p(l,hi,z0),b=p(l,hi,z1),d=p(r,hi,z0),e=p(r,hi,z1);
      const u=p(l,lo,z0),v=p(l,lo,z1),w=p(r,lo,z0),f=p(r,lo,z1);
      face(a,b,e,d,c,k);
      face(u,w,f,v,c,.55*k);
      face(u,v,b,a,c,.82*k);
      face(f,w,d,e,c,.82*k);
      if(ends){face(w,u,a,d,c,.76*k);face(v,f,e,b,c,.76*k)}
    }

    function timberwork(){
      const n=Math.round(L/.295),dz=L/n;
      for(let j=0;j<n;j++){
        const p=j*dz-A+.004,q=p+dz-.008;
        const left=-W-rand()*.064,right=W+rand()*.064;
        const k=.72+rand()*.44;
        slab(left,right,p,q,-.143,-.012,tar,k);
        // Planed edges catch a line of sunlight, dark cut ends come and go.
        const l=left+.012,r=right-.012;
        const x=(a,t,v=0)=>[a,h(t)+v,t];
        face(x(l,p+.018),x(l,q-.018),x(r,q-.018),x(r,p+.018),0x926843,k);
        face(x(l,p,-.012),x(l,p+.018),x(r,p+.018),x(r,p,-.012),0x90613f,k*1.24);
        face(x(l,q-.018),x(l,q,-.012),x(r,q,-.012),x(r,q-.018),oak,k);
        for(const s of [-1,1]){
          const t=p+dz*(.32+rand()*.37),edge=s*(W-.035);
          tri(x(edge,t,.003),x(edge,t+.013,.003),x(edge-s*(.15+rand()*.63),t+.019,.003),tar,.89);
          const u=s*(W-.435),r=.029,v=p+dz*.49;
          face(x(u-r,v,.004),x(u,v+r,.004),x(u+r,v,.004),x(u,v-r,.004),iron);
        }
      }
      // Tarred subsurface under the plank seams, also closing the abutments.
      const beds=Math.ceil(L/.77);
      for(let j=0;j<beds;j++){
        slab(-W,W,-A+j*L/beds,-A+(j+1)*L/beds,-.184,-.052,tar,.84,j===0||j===beds-1);
      }
      const bays=Math.max(3,2*Math.round(L/6.3-.5)+1),step=(L-.68)/bays;
      for(const s of [-1,1]){
        const px=s*(W-.055);
        for(let i=0;i<=bays;i++){
          const z=-A+.34+i*step, y=h(z);
          const end=i===0||i===bays;
          const pole=end?1.08:.77, x=s*(W-.41);
          // Trestles under the outer stringers. The river stays open below.
          box(x,(y-3.12)*.5,z,.265,y+2.52,.285,tar);
          box(px,y+(pole-.42)*.5,z,.21,pole+.42,.21,oak);
          box(px,y+pole-.142,z,.233,.083,.233,iron);
          box(px,y+pole-.056,z,.242,.04,.242,bronze);
          box(px,y+pole+.023,z,.261,.09,.261,tar);
          box(px,y+.14,z,.24,.09,.245,iron);
          for(let n=-1;n<=1;n++){
            box(px,y+.559+n*.039,z,.242,.035,.241,0xac885f,.02*n);
          }
          if(end)lantern(px,z,y+pole+.065);
          if(s>0)box(0,y-.347,z,2*W+.31,.174,.238,tar);
          if(i===bays)continue;
          // Subdivide the main ribs for the short, strongly crowned spans.
          for(let j=0;j<3;j++){
            const a=z+step*j/3,b=a+step/3;
            slab(x-.105,x+.105,a,b,-.35,-.123,tar,.91,false);
          }
          beam([x,y-1.53,z],[x,h(z+step*.39)-.29,z+step*.39],.164,oak);
          beam([x,h(z+step)-1.53,z+step],[x,h(z+step*.61)-.29,z+step*.61],.164,oak);
          if(i===Math.floor(bays*.5))continue;
          const rope=t=>[px,h(z+step*t)+.565-.78*t*(1-t),z+step*t];
          for(let j=0;j<5;j++)beam(rope(j/5),rope((j+1)/5),.045,0xbaa077);
        }
      }
    }

    function archwork(){
      const bays=Math.max(1,Math.floor(L/8.7)),step=(L-1.24)/bays;
      // Elliptical open vaults. Individual radial voussoirs project beyond
      // the spandrels, with a larger keystone at each crown.
      for(let i=0;i<bays;i++){
        const c=-A+.62+step*(i+.5),a=step*.5-.38,n=2*Math.ceil(step*.89)+1;
        const ring=(j,x,d)=>{
          const t=PI*(j/n-.5),z=c+(a+(d? .29:0))*sin(t);
          return [x,-.77+(h(z)+.77-(d?.178:.49))*cos(t),z];
        };
        for(let j=0;j<n;j++){
          const r=j+.018,t=j+.982,key=j===(n-1)*.5;
          face(ring(j,-W,0),ring(j,W,0),ring(j+1,W,0),ring(j+1,-W,0),0x6c6253,.88);
          for(const s of [-1,1]){
            const x=s*W,u=x+s*(key?.103:.054),k=.82+rand()*.26;
            const l=ring(j,x,0),q=ring(j+1,x,0);
            face(l,q,[x,h(q[2])-.111,q[2]],[x,h(l[2])-.111,l[2]],stone,.75);
            const p=ring(r,u,0),b=ring(t,u,0),f=ring(t,u,1),g=ring(r,u,1);
            face(p,b,f,g,key?0xd8bd88:cap,k);
            face(g,f,ring(t,x,1),ring(r,x,1),cap,k*1.11);
            face(p,ring(r,x,0),ring(t,x,0),b,grout,.93);
          }
        }
      }
      for(let i=0;i<=bays;i++){
        const z=-A+.62+step*i,y=h(z);
        const end=i===0||i===bays;
        box(0,(y-3.25)*.5,z,W*2-.02,y+2.89,end?1.22:.755,grout);
        for(const s of [-1,1]){
          const x=s*W;
          box(x,(y-3.25)*.5,z,.59,y+2.89,.78,stone);
          for(let j=0;j<(y+.59)/.322;j++){
            box(x,y-.335-j*.322,z,.655,.303,.79,stone,0,.79+rand()*.39);
          }
          box(x,y-.172,z,.78,.207,.9,cap);
          box(x,y+.292,z,.555,.648,.645,stone);
          box(x,y+.594,z,.663,.119,.732,cap);
          box(x,y+.672,z,.503,.091,.572,grout);
          if(end)lantern(x,z,y+.713);
          else box(x,y+.787,z,.419,.156,.453,cap,PI*.25);
        }
      }
      // Broken coping along each edge, with space to dismount midspan.
      const courses=Math.round(L/.731),dz=L/courses;
      for(let j=0;j<courses;j++){
        const p=-A+j*dz,q=p+dz;
        slab(-W,W,p,q,-.181,-.019,grout,.96,j===0||j===courses-1);
        for(const s of [-1,1]){
          const x=s*W;
          slab(x-.197,x+.197,p+.009,q-.009,-.118,.059,cap,.86+rand()*.3);
          const gap=bays%2?0:step*.5;
          if(j===0||j===courses-1||Math.abs(Math.abs(p+dz*.5)-gap)<.86)continue;
          slab(x-.121,x+.121,p+.008,q-.008,.057,.337,stone,.84+rand()*.27);
          slab(x-.157,x+.157,p+.005,q-.005,.337,.416,cap,.87+rand()*.27);
        }
      }
      // Staggered setts. The inset edging matches the cream coping.
      const rows=Math.round(L/.36),r=L/rows,w=W-.196;
      for(let j=0;j<rows;j++){
        const z=-A+j*r,p=z+.009,q=z+r-.009;
        const band=.183,limit=w-band;
        for(const s of [-1,1]){
          const x=s*limit,u=s*w;
          const pt=(x,z)=>[x,h(z),z];
          const p0=pt(x,p),p1=pt(x,q),p2=pt(u,q),p3=pt(u,p);
          face(p0,p1,p2,p3,0x586965,.79+rand()*.31);
          if(j%3===1){
            const v=(a,t)=>[x+(u-x)*a,h(p+(q-p)*t)+.004,p+(q-p)*t];
            face(v(.5,.08),v(.1,.5),v(.5,.92),v(.9,.5),0xebbc74);
          }
        }
        let l=-limit;
        while(l<limit-.02){
          let right=l+(l===-limit&&j%2?.292:.491)+rand()*.136;
          if(right>limit-.218)right=limit;
          const u=l+.01,v=right-.01,k=.77+rand()*.32;
          const t=[u,h(p),p],b=[u,h(q),q],c=[v,h(q),q],d=[v,h(p),p];
          face(t,b,c,d,0xa59780,k);
          face([u,h(z)-.014,z],t,d,[v,h(z)-.014,z],cap,k);
          l=right;
        }
      }
    }
    if(timber)timberwork();else archwork();
    const group=new THREE.Group(),o=mesh(timber?'Timber bridge':'Stone bridge');
    group.name='Crossing';group.add(o);finish(o.material,timber,b);return group;
  }
  return {make};
})();
