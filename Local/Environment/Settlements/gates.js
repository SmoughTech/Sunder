// The same four open paths and eight tower collision boxes as the base game.
// Mirror the original paired guard stations in one shared geometry per shape.
// No extra lights, collision volumes, navigation points or server state.
const Gateworks=(()=>{
  const T=THREE, places=new Map(), {cos,sin,PI}=Math, turn=2*PI;
  const iron=0x342b2a, shade=0x292124, brass=0xe2a956;
  const lit={value:0};
  let active=false;

  // Bake local-space faces. Alternating hand-cut ashlar, painted timber,
  // laid shingles and ironwork share the game's grain, shadow and snow shader.
  function mason(seed){
    const points=[],tints=[],fires=[],idx=[],c=new T.Color();
    let part=0;
    const rand=GX.rng(seed);
    let ca=1,sa=0;
    function orient(i){ca=cos(i*PI/2);sa=sin(i*PI/2)}
    function face(p,q,r,s,color,k=1,fire=0){
      c.setHex(color).multiplyScalar(k);
      const a=points.length/3;
      for(const [x,y,z] of s?[p,q,r,s]:[p,q,r]){
        points.push(x*ca+z*sa,y,z*ca-x*sa);
        tints.push(c.r,c.g,c.b);fires.push(fire,part);
      }
      idx.push(a,a+1,a+2);
      if(s)idx.push(a,a+2,a+3);
    }
    // Raked beams use a local angle about their front normal.
    function block(x,y,z,w,h,d,col,k=1,angle=0,fire=0){
      const X=cos(angle)*w*.5,Y=sin(angle)*w*.5,A=-sin(angle)*h*.5,B=cos(angle)*h*.5;
      const v=(a,b,f)=>[x+a*X+b*A,y+a*Y+b*B,z+f*d*.5];
      const a=v(-1,-1,1),b=v(1,-1,1),c=v(1,1,1),e=v(-1,1,1);
      const p=v(-1,-1,-1),q=v(1,-1,-1),r=v(1,1,-1),s=v(-1,1,-1);
      face(a,b,c,e,col,k,fire);face(q,p,s,r,col,k,fire);
      face(p,a,e,s,col,k*.87,fire);face(b,q,r,c,col,k*.87,fire);
      face(e,c,r,s,col,k*1.04,fire);face(a,p,q,b,col,k*.56,fire);
    }
    function rail(a,b,z,w,d,col,k=1){
      const dx=b[0]-a[0],dy=b[1]-a[1];
      block((b[0]+a[0])*.5,(b[1]+a[1])*.5,z,Math.hypot(dx,dy),w,d,col,k,Math.atan2(dy,dx));
    }
    // Radius is measured to the middle of a side, even for the square caps.
    function frustum(y0,y1,r0,r1,n,col,k=1,x=0,z=0,lid=true){
      function point(i,y,r){
        const a=(i-.5)*turn/n, R=r/cos(PI/n);
        return [x+sin(a)*R,y,z+cos(a)*R];
      }
      for(let i=0;i<n;i++){
        const a=point(i,y0,r0),b=point(i+1,y0,r0);
        const p=point(i,y1,r1),q=point(i+1,y1,r1);
        face(a,b,q,r1?p:null,col,k*(.9+.13*rand()));
        if(lid && r1)face([x,y1,z],p,q,null,col,k);
      }
    }
    function finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
      geo.setAttribute('gateLamp',new T.Float32BufferAttribute(fires,2));
      geo.setIndex(idx); geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
      return geo;
    }
    return {rand,face,block,orient,rail,frustum,finish,section:n=>{part=n}};
  }

  function tower(style,H) {
    const {id,wood,stone,trim,roof,cloth,metal}=style;
    const {block,frustum,orient,rail,face,rand,finish}=mason(57624);
    const timber=id==='town'||id==='wm', round=id==='se'||id==='isle'||id==='ws';
    const keep=id==='ne'||id==='c', high=id==='nw';
    const sides=round?8:4;
    const deck=H-.99, plinth=timber?.96:deck-.27;
    const skirt=timber?wood:stone;
    frustum(0,plinth,.728,.684,sides,stone,.44);
    const rows=Math.round(plinth/.335);
    const step=plinth/rows;
    // Mortar belongs to the core cylinder. Each course breaks in a different
    // place so a long avenue of matching gate towers never reads as a grid.
    if(round){
      for(let i=0;i<rows;i++){
        const r=.756-i*.004;
        frustum(i*step,(i+1)*step-.019,r,r-.004,8,(i===0||i===rows-1)?trim:stone,.82+rand()*.22,0,0,false);
      }
    }else for(let s=0;s<4;s++){
      orient(s);
      for(let i=0;i<rows;i++){
        const cx=i%2?.22:-.22,r=.75-.004*i;
        for(const t of [-1,1]){
          const w=r-t*cx;
          // Only expose the front faces of the flush stones.
          const a=cx+(t<0?-w:0)+.009,b=a+w-.018,y=i*step;
          const k=.78+rand()*.35;
          face([a,y,r],[b,y,r],[b,y+step-.018,r],[a,y+step-.018,r],stone,k);
        }
      }
      for(const t of [-1,1])block(t*.676,plinth*.5,.676,.148,plinth,.149,stone,.8);
    }
    orient(0);
    frustum(.035,.25,.804,.783,sides,stone,.73);
    frustum(plinth-.025,plinth+.089,.805,.78,sides,trim,.85);
    if(timber){
      block(0,(plinth+deck)*.5,0,1.18,deck-plinth,1.18,wood,.58);
      for(let j=0;j<4;j++){
        orient(j);
        const mid=(plinth+deck)*.5;
        for(const sign of [-1,1]) {
          block(.65*sign,mid,.646,.192,deck-plinth,.194,wood,.86);
          rail([-.57*sign,plinth+.16],[.57*sign,deck-.29],.624,.135,.104,wood,1.14);
        }
        block(0,mid,.67,.116,deck-plinth,.082,wood,1.18);
      }
    }else for(let j=0;j<4;j++){
      orient(j);
      // Deep-set arrowslit with a projecting sill and a cut lintel.
      block(0,1.815,.765,.298,.88,.065,stone,.71);
      block(0,1.81,.805,.087,.62,.024,shade,.33);
      block(0,1.913,.808,.214,.082,.027,shade,.35);
      block(0,1.421,.798,.38,.091,.13,trim,.84);
      block(0,2.231,.767,.36,.103,.123,trim,.9);
    }
    orient(0);
    frustum(deck-.30,deck-.07,.745,.98,sides,skirt,.70);
    frustum(deck-.08,deck+.086,1.008,1.008,sides,skirt,1.14);
    frustum(deck+.091,deck+.47,.935,.933,sides,skirt,.91);
    frustum(deck+.464,deck+.533,.976,.976,sides,timber?wood:trim,1.02);
    frustum(deck+.523,H+.028,.62,.62,sides,shade,.34);
    for(let j=0;j<4;j++){
      orient(j);
      const edge=round?.393:.846;
      for(const t of [-1,1]){
        block(t*edge,deck+.645,round?.86:.844,.116,1.106,.126,timber?wood:stone);
        block(t*edge*.79,deck+.303,.939,.10,.388,.052,metal,.71);
      }
      block(0,deck+.749,.625,.218,.356,.032,0x542c16,.56,0,1);
      block(0,deck+.75,.648,.03,.37,.034,iron);
      if(j%2===0){
        // Pennon ends stay well inside the original tower footprint.
        block(0,deck+.14,.999,.416,.67,.056,cloth);
        face([-.208,deck-.194,1.028],[0,deck-.413,1.028],[.208,deck-.194,1.028],null,cloth);
        block(0,deck+.177,1.035,.209,.209,.024,metal,1,PI/4);
        block(0,deck+.172,1.052,.099,.099,.018,cloth,.98,PI/4);
      }
    }
    orient(0);
    frustum(H-.071,H+.089,1.02,1.06,sides,iron);
    frustum(H+.063,H+.154,1.114,1.09,sides,metal,.93);
    const y=H+.15;
    if(keep){
      // Crowned blue barbicans and iron-toothed redoubts.
      const ash=id==='ne';
      frustum(y,y+.26,1.05,1.038,4,stone);
      for(let s=0;s<4;s++){
        orient(s);
        for(const xx of [-.872,0,.872]){
          const tall=xx!==0?.57:.39;
          block(xx,y+.228+tall*.5,.884,.335,tall,.338,stone,1.04);
          block(xx,y+.245+tall,.884,.367,.105,.374,ash?metal:trim,.97);
          if(ash)frustum(y+.30+tall,y+.65+tall,.15,0,4,iron,.94,xx,.884);
        }
      }
      orient(0);
      frustum(y+.24,y+.33,.76,.735,4,iron,.84);
      frustum(y+.33,y+(ash?.77:1.13),.73,.225,4,ash?cloth:roof);
      frustum(y+(ash?.77:1.13),y+(ash?.91:1.31),.25,.172,4,metal);
      if(!ash)frustum(y+1.3,y+1.89,.155,0,4,brass);
    }else if(id==='ws'){
      // Limewashed tambour and raised copper cap with a narrow neck.
      const rings=[[0,1.08],[.18,.949],[.36,.776],[.46,.777],[.68,.93],[.91,.97],[1.15,.9],[1.41,.65],[1.61,.292],[1.76,.108]];
      for(let i=1;i<rings.length;i++){
        const [a,r]=rings[i-1],[b,q]=rings[i];
        frustum(y+a,y+b,r,q,12,i<3?trim:i===3?metal:roof,i===3?1.1:.95);
      }
      frustum(y+1.69,y+1.9,.179,.157,8,metal);
      frustum(y+1.9,y+2.36,.09,0,8,metal);
    }else{
      const maritime=id==='isle', march=id==='wm';
      const n=maritime?12:sides;
      const h=high?2.27:march?1.74:maritime?.78:id==='se'?1.57:1.35;
      const base=maritime?y+.498:y;
      if(maritime){
        frustum(y,y+.46,.737,.776,8,roof,.88);
        for(let i=0;i<4;i++){
          orient(i);
          block(0,y+.232,.781,.423,.302,.052,0x6a4732,.54,0,.76);
          block(0,y+.241,.811,.048,.316,.04,metal);
        }
        orient(0);frustum(y+.407,y+.498,.956,.956,8,trim);
      }
      const radius=u=>.056+(maritime?.963:1.137)*Math.pow(1-u,high?1.63:march?1.28:1.045);
      const count=Math.ceil(h/.276);
      for(let i=0;i<count;i++){
        const a=i/count,b=(i+1)/count;
        const r=radius(a)+.037,q=radius(b);
        frustum(base+a*h-.014,base+b*h,r,q,n,roof,i%2?.96:1.095);
        frustum(base+a*h-.045,base+a*h-.014,r-.008,r,n,roof,.55);
      }
      if(high){
        for(let j=0;j<4;j++){
          orient(j);
          frustum(y-.1,y+.226,.117,.092,4,metal,.94,.962,.962);
          frustum(y+.22,y+1.02,.096,0,4,roof,.83,.962,.962);
        }
        orient(0);
      }
      frustum(base+h-.12,base+h+.038,.155,.12,6,metal);
      frustum(base+h+.04,base+h+(high?.56:.34),.1,0,6,metal,1.14);
    }
    return finish();
  }

  function crossing(style,H){
    const {block,frustum,face,rail,orient,finish}=mason(19842);
    const {id,wood,stone,trim,metal,cloth,roof}=style;
    const oak=id==='town'||id==='wm', high=id==='nw';
    const keep=id==='ne'||id==='c'||id==='ws';
    const y=H-(id==='town'?1.1:1.3);
    const head=oak?y+.41:y+.52;
    if(oak){
      // Two trusses leave the full road clear. Lower joints are tucked
      // against their guard towers, outside the centre of the gate.
      for(const t of [-1,1]){
        block(0,y,.43*t,5.16,.34,.223,wood,.82);
        block(0,head-.126,.419*t,5.04,.244,.23,wood,1.13);
        for(const a of [-1,1]){
          rail([a*1.29,y+.03],[a*2.42,y-.767],.42*t,.225,.193,wood);
          block(a*1.955,y+.036,t*.541,.104,.523,.071,iron);
          block(a*1.955,y+.09,t*.591,.091,.089,.037,metal,1,PI/4);
        }
      }
      for(let i=-3;i<=3;i++)block(i*.635,y+.021,0,.159,.17,1.324,wood,.84);
    }else{
      // Individual voussoirs. The crown of the arch gives a loaded rider
      // at least as much central headroom as the original crossbar.
      const half=2.49, rise=high?.956:id==='ws'?.841:.703, count=15;
      function bottom(x){
        const t=Math.abs(x/half);
        return y-.092-rise*(high?.56*t+.44*t*t:1-Math.sqrt(Math.max(0,1-t*t)));
      }
      for(let i=0;i<count;i++){
        const x0=half*(i/count*2-1)+.005,x1=half*((i+1)/count*2-1)-.005;
        const key=i===(count-1)/2;
        const h=head+(key?.08:0), depth=key?.646:.562, dy=key?-.112:0;
        const a=bottom(x0)+dy,b=bottom(x1)+dy;
        const col=key?metal:i%2?trim:stone;
        for(const t of [-1,1]){
          const z=t*depth, l=t>0?x0:x1,r=t>0?x1:x0, A=t>0?a:b,B=t>0?b:a;
          face([l,A,z],[r,B,z],[r,h,z],[l,h,z],col,.81);
          face([l,A,-z],[l,A,z],[l,h,z],[l,h,-z],col,.52);
        }
        face([x0,a,-depth],[x1,b,-depth],[x1,b,depth],[x0,a,depth],col,.58);
      }
      block(0,head-.098,0,5.024,.205,1.21,stone,.82);
      block(0,head+.024,0,5.024,.082,1.345,trim);
    }
    if(keep){
      const ash=id==='ne';
      for(let s=0;s<2;s++){
        orient(2*s);
        block(0,head+.166,.516,4.79,.231,.312,stone);
        for(let i=-3;i<=3;i++){
          const k=head+.273;
          block(i*.646,k+.18,.515,.342,.36,.317,stone,.93+.05*(i&1));
          block(i*.646,k+.38,.515,.394,.08,.373,id==='c'?trim:metal);
          if(ash)frustum(k+.413,k+.624,.081,0,4,iron,.95,i*.646,.515);
        }
      }
      orient(0);
      for(let i=-9;i<=9;i++)block(i*.226,head+.084,0,.218,.043,.728,wood,(i%3)*.045+.79);
    }else{
      // Sloping, overhanging eaves on the covered walk. The focus at
      // standard play zoom is on tile courses and a readable ridge.
      const dh=high?1.01:id==='wm'?.786:.644;
      for(let s=0;s<2;s++){
        orient(2*s);
        block(0,head-.006,.687,5,.144,.137,wood,.8);
        const v=(x,t,z=0)=>[x,head+dh*(1-t)+z,.845*t];
        for(let i=0;i<4;i++) {
          const t=i/4,u=t+.25;
          const r=(i===0?0:t-.022), n=14;
          for(let j=0;j<n;j++){
            const a=-2.429+j*4.858/n,b=a+4.858/n;
            const k=.81+((i*41+j*7)%13)/33;
            face(v(a,u,.051),v(b,u,.051),v(b,r),v(a,r),roof,k);
            face(v(a,u,-.035),v(b,u,-.035),v(b,u,.051),v(a,u,.051),roof,.37);
          }
        }
        for(const t of [-1,1]){
          const a=t*1.55;
          face(v(a-.035,1,.083),v(a+.035,1,.083),v(a+.035,0,.083),v(a-.035,0,.083),metal,.81);
          block(t*1.638,head+.005,.773,.095,.107,.168,metal);
        }
      }
      orient(0);
      block(0,head+.009,0,4.91,.065,1.486,wood,.57);
      block(0,head+dh+.016,0,4.92,.117,.197,id==='isle'?metal:wood);
      for(let j=-2;j<=2;j++)block(j*.832,head+dh+.023,0,.069,.134,.223,metal);
      if(id==='wm'||high)for(const s of [-1,1])rail([s*1.69,head+dh],[s*2.37,head+dh+.317],0,.121,.127,wood,1.17);
    }
    for(let i=0;i<2;i++){
      orient(2*i);
      const z=oak?.592:.71;
      // A hanging enamel boss and two small caged lanterns.
      block(0,y+.14,z,.558,.558,.075,metal,.91,PI/4);
      block(0,y+.14,z+.053,.438,.438,.063,cloth,.93,PI/4);
      block(0,y+.14,z+.096,.19,.19,.037,trim,.97,PI/4);
      for(const a of [-1,1]){
        block(a*1.798,y-.041,z,.081,.453,.166,iron);
        block(a*1.798,y-.26,z,.139,.25,.156,0x542c12,.98,0,1);
        block(a*1.798,y-.26,z+.077,.022,.27,.021,iron);
        for(const t of [-1,1])block(a*1.798,y-.26+t*.139,z,.21,.05,.215,metal);
      }
    }
    return finish();
  }

  // A ribbon of dressed blocks follows the exact sweep of the log colliders.
  // One draw covers all four arcs. Each strip still responds separately to
  // the native cutaway of the corresponding 27-log batch.
  function curtain(e,p,style){
    const rock=['c','ws','ne','nw'].includes(p.id), R=p.half;
    const {face,rand,finish,section}=mason(94581),{wood,trim,stone,metal}=style;
    const locals=Far.tagged.filter(o=>o.parent && Math.abs(o.userData.farC[0]-p.cx)<R+2 &&
      Math.abs(o.userData.farC[1]-p.cz)<R+2);
    const map=new Map(locals.map(o=>[o.material,o]));
    const faders=Town.faders.filter(f=>f.mats.length===2&&f.mats.every(m=>map.has(m)));
    const expected=p.arcs.reduce((n,[a,b])=>n+Math.ceil(Math.round((b-a)*R/.36)/27),0);
    if(faders.length!==expected||expected>16)return;
    const H=p.id==='town'?2.6:3.2;
    if(rock)for(const o of locals)e.logs.push([o,o.layers.mask]);
    let cursor=0;
    const point=(a,y,d)=>[(R+d)*cos(a),y,(R+d)*sin(a)];
    function band(a,b,y,h,d,col,k=1,cap=true,ends=false){
      const u=point(a,y,d),v=point(b,y,d),s=point(a,y+h,d),t=point(b,y+h,d);
      const m=point(a,y,-d),n=point(b,y,-d),q=point(a,y+h,-d),r=point(b,y+h,-d);
      face(v,u,s,t,col,k);face(m,n,r,q,col,k*.88);
      if(cap)face(s,q,r,t,col,k);
      if(ends){face(u,m,q,s,col,k*.65);face(n,v,t,r,col,k*.65)}
    }
    for(const [a,b] of p.arcs){
      const count=Math.round((b-a)*R/.36),da=(b-a)/count;
      for(let i=0;i<count;i+=27){
        section(++cursor);
        const size=Math.min(count-i,27);
        const n=Math.ceil(size/3),seg=size*da/n;
        for(let j=0;j<n;j++){
          const start=a+i*da+seg*j, end=start+seg;
          if(rock){
            band(start,end,-.02,H-.22,.211,stone,.39);
            for(let l=0;l<7;l++){
              // Offset alternate courses. Vary stone weight by block.
              const y=l*(H-.23)/7;
              const middle=start+seg*(l%2?.318:.682);
              for(const [x,z] of [[start,middle],[middle,end]]){
                band(x+.0005,z-.0005,y,(H-.23)/7-.018,.227,stone,.60+rand()*.31,false);
              }
            }
            band(start,end,.02,.232,.256,stone,.69);
            band(start,end,H-.37,.175,.315,stone,.98);
            band(start,end,H-.192,.064,.322,trim,.73);
            const l=start+seg*.21,r=end-seg*.21;
            band(l,r,H-.13,.473,.249,stone,.77+rand()*.17,true,true);
            band(l-.001,r+.001,H+.323,.098,.28,p.id==='ne'?metal:trim,.84,true,true);
          }else{
            band(start,end,.39,.139,.215,wood,.83);
            band(start,end,H-.55,.206,.225,wood,1.18);
            if(j%3===0){
              const z=start+seg*.5;
              band(z-.007,z+.007,.014,H-.16,.259,wood,.83,true,true);
              band(z-.0075,z+.0075,H-.624,.31,.276,metal,.61,true,true);
            }
          }
        }
      }
    }
    e.faders=faders;
    e.cuts={value:new Float32Array(16).fill(1)};
    e.wall=finish();
    const o=new T.Mesh(e.wall,paint({value:1},e.cuts));
    o.name='Curtain · '+p.id;o.castShadow=o.receiveShadow=true;
    e.group.add(o);
  }

  const noCuts={value:new Float32Array(16).fill(1)};
  function paint(alpha,cuts=noCuts){
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
    const stock=m.onBeforeCompile;
    m.onBeforeCompile=function(sh,r){
      stock.call(this,sh,r);
      sh.uniforms.gateOpacity=alpha;
      sh.uniforms.gateNight=lit;
      sh.uniforms.gateCuts=cuts;
      sh.uniforms.gateGrain={value:GX.tex('detail')};
      sh.vertexShader='attribute vec2 gateLamp; varying vec2 beacon; varying vec3 gateP; uniform float gateCuts[16];\n'+sh.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n gateP=position;beacon=vec2(gateLamp.x,gateLamp.y>0.?gateCuts[int(gateLamp.y)-1]:1.);');
      sh.fragmentShader='varying vec2 beacon; varying vec3 gateP; uniform sampler2D gateGrain; uniform float gateOpacity,gateNight;\n'+sh.fragmentShader
        .replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          // One coverage sample for every depth layer. The far side of a
          // battlement cannot fill the holes left for the player silhouette.
          float coverage=min(gateOpacity,beacon.y);
          if(coverage<.999 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>coverage)discard;
        `)
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          // Stains cross masonry joints. The small, separate grain prevents
          // brightly lit caps looking as if they were cast from plastic.
          vec2 surfaceUV=gateP.xz+vec2(.318,.617)*gateP.y;
          vec2 worn=texture2D(gateGrain,surfaceUV*.38).rg;
          float gateSpeckle=texture2D(gateGrain,surfaceUV*1.45).r;
          float patina=.72+.48*(worn.g-.5)+.50*(worn.r-.5)+.34*(gateSpeckle-.5);
          diffuseColor.rgb*=clamp(patina,.31,1.17)*mix(.66,1.,smoothstep(.02,.89,gateP.y));
          totalEmissiveRadiance+=vec3(2.3,.78,.119)*beacon.x*gateNight;
          vec3 toLamp=abs(gateP)-vec3(1.798,3.503,.68);
          float bounce=max(0.,1.-dot(toLamp,toLamp)*.89);
          totalEmissiveRadiance+=vec3(.61,.23,.033)*diffuseColor.rgb*bounce*gateNight;
        `);
    };
    m.customProgramCacheKey=()=>'sunder-gatehouse';
    return m;
  }

  // The engine folds a gate's single lintel into a mesh of unrelated props.
  // Identify all three corners of each of its triangles. Reindex a private
  // copy so the old bar cannot cover the avatar as the new arch fades.
  function lintels(entry,o,p,H) {
    const geo=o.geometry;
    if(!geo || !o.material?.isMeshStandardMaterial || o.isInstancedMesh)return;
    const y=H-(p.id==='town'?1.1:1.3), w=p.half;
    const near=(a,b)=>Math.abs(a-b)<.002;
    const dx=Math.abs(o.position.x-p.cx), dz=Math.abs(o.position.z-p.cz);
    if(geo.parameters?.width===5.4 && near(o.position.y,y) && near(Math.max(dx,dz),w)&&Math.min(dx,dz)<.002){
      entry.originals.push([o,o.visible]);return;
    }
    if(geo.index|| !o.material.vertexColors || !geo.boundingBox || o.position.lengthSq()!==0)return;
    const {min,max}=geo.boundingBox;
    if(min.x>p.cx+w+1||max.x<p.cx-w-1||min.z>p.cz+w+1||max.z<p.cz-w-1||min.y>y-.169||max.y<y+.169)return;
    const pos=geo.attributes.position;
    function corner(i){
      if(!near(Math.abs(pos.getY(i)-y),.175))return false;
      const u=Math.abs(pos.getX(i)-p.cx), v=Math.abs(pos.getZ(i)-p.cz);
      return near(Math.min(u,v),2.7)&&near(Math.abs(Math.max(u,v)-w),.2);
    }
    const ids=[];
    for(let i=0;i<pos.count;i+=3)if(!corner(i)||!corner(i+1)||!corner(i+2))ids.push(i,i+1,i+2);
    if(ids.length===pos.count)return;
    if(!ids.length){entry.originals.push([o,o.visible]);return}
    const copy=geo.clone();
    copy.setIndex(ids);
    entry.replaced.push({o,geo,copy});
  }
  function display(e,on){
    e.group.visible=on;
    for(const [log,mask] of e.logs)log.layers.mask=on?0:mask;
    for(const [node,shown] of e.originals)node.visible=!on&&shown;
    for(const {o,geo,copy} of e.replaced)o.geometry=on?copy:geo;
  }

  function town(place,roots,style){
    if(!style||places.has(place))return;
    const towers=place.boxes.filter(b=>b.kind==='tower');
    if(towers.length!==8)return;
    const faders=towers.map(b=>Town.faders.find(f=>f.box===b));
    if(faders.some(f=>!f))return;
    const materials=new Set(faders.flatMap(f=>f.mats));
    const H=towers[0].h;
    const group=new T.Group(), top=tower(style,H), arch=crossing(style,H);
    group.name='Gateworks';group.position.set(place.cx,0,place.cz);
    const e={group,originals:[],logs:[],replaced:[],parts:[],top,arch};
    // Merged tower posts are in world coordinates, even for a remote fort.
    for(const o of [...scene.children,...Park.children]){
      if(materials.has(o.material))e.originals.push([o,o.visible]);
      else if(o.isMesh)lintels(e,o,place,H);
    }
    const add=(name,geo,x,z,angle,controller)=>{
      const alpha={value:1};
      const mesh=new T.Mesh(geo,paint(alpha));
      mesh.name=name+' · '+place.id;
      mesh.position.set(x-place.cx,0,z-place.cz);
      mesh.rotation.y=angle;
      mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
      const b=geo.boundingBox;
      const wide=angle===0;
      const hx=wide?b.max.x:b.max.z,hz=wide?b.max.z:b.max.x;
      e.parts.push({alpha,controller,x,z,hx,hz,y0:b.min.y,y1:b.max.y});
    };
    for(const f of faders){
      const b=f.box,x=(b.x0+b.x1)*.5,z=(b.z0+b.z1)*.5;
      add('Watchtower',top,x,z,Math.abs(x-place.cx)>Math.abs(z-place.cz)?PI*.5:0,f);
    }
    for(const sign of [-1,1]){
      add('Gatehouse',arch,place.cx+sign*place.half,place.cz,PI*.5,null);
      add('Gatehouse',arch,place.cx,place.cz+sign*place.half,0,null);
    }
    curtain(e,place,style);
    places.set(place,e);
    display(e,active);scene.add(group);
  }
  function remove(place){
    const e=places.get(place);
    if(!e)return;
    display(e,false);scene.remove(e.group);
    for(const m of e.group.children)m.material.dispose();
    for(const r of e.replaced)r.copy.dispose();
    e.wall?.dispose();e.top.dispose();e.arch.dispose();places.delete(place);
  }
  function enable(on){
    active=!!on;
    for(const e of places.values())display(e,active);
  }
  // Clip the sight line against the raised portion of each structure. The
  // extra height of a spire is outside the original tower's fade volume.
  function blocked(b,p) {
    if(Math.abs(b.x-p.x)>11||Math.abs(b.z-p.z)>11)return false;
    const h=p.y+1.04;
    const dx=camera.position.x-p.x || .00001,dz=camera.position.z-p.z || .00001,dy=camera.position.y-h;
    if(dy<.01)return false;
    const x=(b.x-p.x)/dx,z=(b.z-p.z)/dz;
    const rx=(b.hx+.31)/Math.abs(dx),rz=(b.hz+.31)/Math.abs(dz);
    return Math.max(0,x-rx,z-rz,(b.y0-h-.36)/dy)<Math.min(1,x+rx,z+rz,(b.y1-h+.48)/dy);
  }
  function update(){
    if(!active)return;
    const p=me()?.pos;
    const night=G.night||0;
    lit.value=(.023+.89*night+.16*(Weather.rain||0))*(.978+.022*sin(G.time*6.71));
    for(const [place,e] of places){
      if(e.group.parent!==scene || Math.abs(G.camTarget.x-place.cx)>130 || Math.abs(G.camTarget.z-place.cz)>130)continue;
      if(e.cuts)for(let i=0;i<e.faders.length;i++)e.cuts.value[i]=e.faders[i].fade;
      for(const b of e.parts){
        const fade=p&&blocked(b,p) ? .125 : 1;
        b.alpha.value=Math.min(fade,b.controller?.fade??1);
      }
    }
  }
  return {town,remove,enable,update};
})();

