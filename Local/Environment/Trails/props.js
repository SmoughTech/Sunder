// The sunburst and red pilgrim ties repeat along the old post roads. The
// district builder bakes each landmark in a single draw. Only painted
// lettering needs a second mesh, with separate UVs for travellers returning.
const TrailArt=(()=>{
  const T=THREE,{PI,sin,cos}=Math,turn=2*PI;
  const timber=0x72482c,cedar=0x9d6436,oak=0x855334,pale=0xc6945a,
    iron=0x423c38,bronze=0xaa733d,gold=0xe6b563,dark=0x38251c,
    stone=0x918878,cap=0xc3ad8a,moss=0x6f7742,brick=0x995539;
  const scarf=[0xad3b27,0x9e3922,0x873428];
  function lettering(group,rng,{name,dist}){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
    const c=canvas.getContext('2d'),d=Number.isFinite(dist)&&dist>0;
    const paint=c.createLinearGradient(0,0,0,128);
    paint.addColorStop(0,'#492819');paint.addColorStop(.22,'#703e24');
    paint.addColorStop(.8,'#62361e');paint.addColorStop(1,'#371e16');
    c.fillStyle=paint;c.fillRect(0,0,512,128);
    for(let i=0;i<90;i++){
      const x=rng()*650-125,y=rng()*128;
      c.strokeStyle=i%3?'#2e140f44':'#f7bf5b30';
      c.lineWidth=rng()*2;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+63,y+rng()*10-5,x+158,y-2);c.stroke();
    }
    c.textBaseline='middle';c.textAlign='center';
    c.font='bold '+(d?63:70)+'px Georgia,serif';
    c.shadowColor='#241411';c.shadowBlur=2;c.shadowOffsetY=3;
    c.fillStyle='#ffecbe';c.fillText(String(name||'Kingsreach'),256,d?46:68,479);
    if(d){
      c.font='bold 39px Georgia,serif';c.fillStyle='#ffcf77';
      c.fillText(Math.max(1,Math.round(dist))+' m',256,101,210);
      c.fillRect(40,99,119,3);c.fillRect(353,99,119,3);
    }
    const texture=new T.CanvasTexture(canvas);
    texture.encoding=T.sRGBEncoding;texture.anisotropy=4;
    const g=new T.BufferGeometry(),pos=[],uv=[];
    for(const side of [1,-1]){
      for(const [x,y] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
        pos.push(-.067+side*(x-.5)*1.61,1.69+y*.406,side*.108);
        uv.push(x,y);
      }
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const m=new T.MeshStandardMaterial({map:texture,roughness:.94,emissiveMap:texture,emissive:0x545454});
    const panel=new T.Mesh(g,m);panel.receiveShadow=true;panel.name='Destination';
    group.add(panel);
  }

  function make(kind,seed,options={}){
    const g=new T.Group(),rng=GX.rng(seed),cloth=scarf[Math.floor(rng()*3)];
    const w=Craft.start(Districts.town,{value:1});
    const {tri,face,box,beam,drum,polar,lathe}=w;
    const shade=()=>.77+.42*rng();
    // Three-dimensional sector in an arbitrary plane. Used for wheel rims,
    // curved stone courses, bronze haloes and the heads of arched windows.
    function wedge(p,a,b,r,R,y,z,c,k=1){
      const arc=h=>[p(r,h,a),p(R,h,a),p(R,h,b),p(r,h,b)];
      const A=arc(y),B=arc(z);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(A[i],A[j],B[j],B[i],c,k*(i===3?.78:1),0,1.06);
      }
      face(...A,c,k*.8);face(...B,c,k*1.06);
    }
    function ring(p,r,R,y,z,n,c){
      for(let i=0;i<n;i++){
        const a=turn*i/n,b=turn*(i+1)/n;
        for(const h of [y,z])face(p(r,h,a),p(R,h,a),p(R,h,b),p(r,h,b),c);
        for(const t of [r,R])face(p(t,y,a),p(t,y,b),p(t,z,b),p(t,z,a),c,t===r?.69:.94);
      }
    }
    function sun(x,y,z,r,c){
      const p=(d,h,a)=>[x+d*sin(a),y+d*cos(a),z+h];
      const edge=(t,a)=>p(t*r,0,a);
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        tri(edge(.55,a-.22),edge(j%2?.76:1,a),edge(.55,a+.22),c);
        for(const side of [-1,1]){
          const middle=[x,y,z+side*.086*r];
          tri(edge(.533,a-.22),edge(.533,a+.22),middle,c,1.15);
          tri(edge(.533,a+.22),edge(.533,a+PI/4-.22),middle,bronze);
        }
      }
      ring(p,r*.48,r*.57,-.042*r,.042*r,16,c);
    }
    function chipped(x,y,z,size){
      const a=rng()*turn,r=size*.43;
      const c=[stone,cap,0x716957,0x817c69,0xaaa18b][Math.floor(5*rng())];
      lathe(x,z,5,[[y-.20,r],[y+.035,r*1.15],[y+size*.48,r*.82],[y+size*.49,0,rng()<.34?moss:c]],c,a,0,.26);
    }
    function ties(y,r){
      for(let i=0;i<3;i++)drum(y+i*.037,.039,r+.005*sin(i*2),i===2?0xd79a54:cloth,8);
      for(const s of [-1,1]){
        const p=(x,v,t)=>[x*s,v,t];
        const a=p(r*.6,y+.06,.04),b=p(.175,y-.14,.015),c=p(.24,y-(s>0?.21:.34),.013);
        face(a,[a[0],a[1]+.073,a[2]], [b[0]+s*.065,b[1]+.034,b[2]],b,cloth);
        tri(b,[b[0]+s*.065,b[1]+.034,b[2]],c,cloth);
      }
    }
    if(kind==='sign'){
      lathe(0,0,8,[[-.48,.158],[.12,.147,stone],[.21,.135,iron],[.26,.115,bronze],
        [.98,.108,oak],[1.02,.112,iron],[1.08,.114,iron],
        [1.66,.094,cedar],[2.18,.104,timber],[2.26,.117,iron],
        [2.32,.089,bronze],[2.39,.105,gold],[2.57,0,bronze]],oak,PI/8,0,.2);
      ties(1.15,.119);
      for(const s of [-1,1])beam([0,1.37,0],[s*.47,1.69,0],.083,timber);
      box(-.13,1.892,0,1.89,.486,.2,timber);
      box(-.99,1.892,0,.11,.515,.224,iron);
      for(const side of [-1,1]){
        const p=(x,y)=>[x,y,side*.101];
        tri(p(.745,1.517),p(1.216,1.892),p(.745,2.267),cedar);
        const q=(x,y)=>[x,y,side*.117];
        for(const t of [-1,1]){
          const edge=1.892+.219*t;
          box(-.08,edge,side*.105,1.681,.024,.017,gold);
          box(-.992,1.892+.135*t,side*.115,.052,.052,.018,bronze);
          beam(q(.824,1.892+.21*t),q(1.089,1.892),.024,gold,.04);
        }
      }
      for(const v of [1.517,2.267]){
        face([.745,v,-.102],[.745,v,.102],[1.216,1.892,.102],[1.216,1.892,-.102],bronze);
        face([.745,v,-.101],[.745,v,.101],[.745,1.892,.101],[.745,1.892,-.101],timber);
      }
      lettering(g,rng,options);
    }else if(kind==='mile'){
      lathe(0,0,6,[[-.44,.354],[.104,.315],[.19,.263,cap],[.52,.239],[.55,.26,brick],
        [.632,.255,cloth],[.67,.252,gold],[.72,.233,cap],[.83,.177],[.851,0,cap]],stone,PI/6,0,.28);
      for(const d of [-1,1]){
        box(0,.37,d*.215,.214,.235,.021,0x655740);
        sun(0,.37,d*.229,.108,gold);
      }
    }
    if(kind==='cart'){
      // The far wheel has come off. Rack, axle and shafts settle towards
      // that corner, while the near wheel still bears the empty bed.
      const wheel=(p,fell)=>{
        const n=18,count=fell?13:n;
        for(let i=0;i<count;i++){
          const a=i*turn/n,b=(i+1)*turn/n;
          wedge(p,a,b,.501,.589,-.052,.052,i%2?oak:cedar,shade());
          face(p(.593,-.058,a),p(.593,.058,a),p(.593,.058,b),p(.593,-.058,b),iron);
          for(const side of [-.057,.057]){
            face(p(.563,side,a),p(.593,side,a),p(.593,side,b),p(.563,side,b),iron);
          }
          if(!(i%2))beam(p(.057,0,a),p(.519,0,a),.053,pale,.044,.8);
        }
        ring(p,.033,.109,-.115,.119,10,oak);
        for(const h of [-.116,.079])ring(p,.1,.123,h,h+.037,10,iron);
        beam(p(0,-.133,0),p(0,.144,0),.115,bronze,.115,.83);
      };
      const q=(x,v,z)=>[x,.565+v+(z-.78)*.26-(x+.29)*.082,z];
      const pt=(x,h,z)=>q(x,.205+h,z);
      wheel((r,h,a)=>[-.29+r*sin(a),.565+r*cos(a)-h*.26,.78+r*cos(a)*.26+h],false);
      wheel((r,h,a)=>[.07+r*sin(a),.114+h+.184*r*cos(a),-1.327+r*cos(a)-.184*h],true);
      beam(q(-.29,0,-.77),q(-.29,0,.79),.157,dark);
      for(let i=0;i<=6;i++){
        const z=-.519+i*.173;
        beam(q(-1.2,.131,z),q(.708,.131,z),.164,[oak,cedar,timber][i%3],.074);
      }
      for(const s of [-1,1]){
        const z=.613*s;
        beam(q(-1.225,.078,z),q(.76,.078,z),.116,timber,.137);
        const end=[1.934,.026,s*.534];
        beam(q(.575,.066,z),end,.104,oak,.099,.74);
        beam([1.731,s>0?.108:.063,s*.549],end,.087,iron,.09,.93);
        for(let i=0;i<3;i++){
          const y=i*.171+.078,chip=i===2||s<0&&i===1,x=.2+rng()*.38;
          const a=pt(-1.141,y,z),b=pt(chip?x:.676,y,z);
          beam(a,b,.07,i%2?cedar:oak,.15);
          if(chip){
            beam(pt(x-.039,y+.044,z),pt(x+.139,y+.067,z),.069,cedar,.06,.16);
            beam(pt(x-.039,y-.025,z),pt(x+.08,y-.056,z),.061,pale,.053,.12);
          }
          if(i===0)beam(pt(.64,y,-.612),pt(.64,y,.612),.075,timber,.137);
          beam(pt(-1.104,y,-.62),pt(-1.104,y,.62),.084,oak,.152);
        }
        const side=z+s*.063;
        for(const x of [-1.064,-.658,.472]){
          const high=x>.33&&s<0?.164:.555;
          beam(pt(x,-.153,side),pt(x,high,side),.087,timber);
          beam(pt(x,high-.064,side),pt(x,high+.002,side),.097,iron);
          for(let i=0;i<3&&i*.17<high;i++){
            const [a,b,c]=pt(x,.079+i*.17,side+s*.048);
            box(a,b,c,.039,.043,.021,bronze);
          }
        }
      }
      // Banding on the last lidded keg and a second leaking cask beside it.
      for(const [x,z,h,r] of [[-.69,-.28,.476,.286],[-1.52,.25,-.06,.31]]){
        lathe(x,z,11,[[h,.81*r],[h+.085,.88*r,iron],[h+.11,.904*r],
          [h+.13,.957*r,iron],[h+.17,.989*r,iron],[h+.31,r],[h+.494,.958*r],
          [h+.535,.93*r,iron],[h+.576,.854*r],[h+.62,.86*r,iron],
          [h+.62,.74*r,cedar],[h+.591,.729*r,timber],[h+.591,0,oak]],cedar,.14,0,.36);
        for(const i of [-1,0,1])box(x,h+.595,z+i*.11,.33,.009,.01,dark);
        drum(h+.597,.017,.037,timber,8,x+.055,z-.074);
      }
      beam([.84,.03,.117],[1.47,.023,1.237],.154,pale,.072,.73);
      beam([1.04,.09,.884],[1.449,.022,.477],.108,timber,.063);
      for(let i=0;i<9;i++){
        const x=-1.035-rng()*.578,z=.589+.555*rng();
        lathe(x,z,5,[[-.039,.069],[.047,.083],[.111,.033],[.10,0]],i%3?0xbd4221:0xe39937,i);
      }
    }
    if(kind==='shrine'){
      const [verdigris,shadeTile,deep]=rng()<.74?[0x39736b,0x35675f,0x224547]:[0x435f75,0x36506a,0x242e3b];
      // A bronze sun hangs free between a pair of carved stone jambs.
      lathe(0,0,8,[[-.5,1.146],[.046,1.14],[.071,1.08,cap],[.086,.946],
        [.192,.94],[.225,.875,cap],[.225,.747],[.318,.747],[.352,.722,cap],[.356,0]],stone,PI/8,0,.22);
      for(const x of [-.555,.555]){
        lathe(x,0,8,[[.32,.216],[.514,.216],[.554,.182,cap],[.62,.177,bronze],
          [.69,.151],[1.51,.125,cap],[1.564,.149,bronze],[1.63,.154],[1.746,.243,cap],[1.86,.244]],stone,PI/8,0,.23);
        for(const s of [-1,1])beam([x,1.53,s*.058],[x,1.881,s*.539],.076,timber);
      }
      box(0,1.865,0,1.622,.141,1.11,timber);
      box(0,1.947,0,1.71,.066,1.192,bronze);
      beam([0,1.89,0],[0,1.641,0],.039,gold);
      sun(0,1.227,0,.44,gold);
      ring((r,h,a)=>[r*sin(a),1.227+r*cos(a),h],.397,.438,-.035,.035,24,bronze);
      // Four overlapping courses of glazed hip tiles, with raised hips.
      const roof=(i,n,x)=>[x*(1.072-i*.224),1.945+i*.205+(x?(.02*(4-i)):0),n*(.767-i*.164)];
      for(const s of [-1,1]){
        for(let i=0;i<4;i++){
          const p=(j,n,x)=>roof(j,n,x);
          const sheet=(a,b,c,d)=>{
            const tint=i%2?verdigris:shadeTile;
            face(a,b,c,d,tint,.83,0,1.17);
            const under=([x,y,z])=>[x,y-.058,z];
            face(a,b,under(b),under(a),deep);
          };
          sheet(p(i,s,-1),p(i,s,1),p(i+.93,s,1),p(i+.93,s,-1));
          sheet(p(i,-1,s),p(i,1,s),p(i+.93,1,s),p(i+.93,-1,s));
          for(const n of [-1,1])beam(p(i,n,s),p(i+1,n,s),.068,bronze);
        }
        for(const n of [-1,1]){
          const [x,y,z]=roof(0,n,s);
          lathe(x,z,6,[[y-.041,.049],[y+.036,.074],[y+.176,0]],gold);
        }
      }
      lathe(0,0,8,[[2.687,.296],[2.768,.199],[2.824,.088,gold],[2.932,.121],
        [3,.087,gold],[3.249,0]],bronze,PI/8);
      box(0,.445,0,.716,.183,.504,stone);
      box(0,.566,0,.808,.081,.57,cap);
      box(0,.461,.26,.34,.112,.038,cloth);
      for(let i=0;i<5;i++){
        const x=(i-2)*.134,z=i%2?.17:.06,h=.68+rng()*.13;
        drum(.605,h-.605,.045,0xecdbb0,8,x,z);
        lathe(x,z,6,[[h,.021],[h+.047,.028],[h+.122,0]],0xffb65d,0,1.46);
      }
      for(const d of [-1,1]){
        const x=d*.88,z=.606;
        lathe(x,z,9,[[-.1,.103],[.173,.185],[.29,.122],[.309,.127,gold],[.365,.094],
          [.401,.105],[.401,.079,cap],[.297,0,dark]],brick,0,0,.2);
        for(let j=0;j<6;j++){
          const a=j*turn/6,h=.59+.18*rng();
          const p=[x+sin(a)*.159,h,z+cos(a)*.159];
          beam([x,.318,z],p,.015,moss);
          const [u,v,t]=p;
          lathe(u,t,5,[[v-.044,0],[v,.072],[v+.042,.041],[v+.032,0,gold]],j%2?0xeebd6b:0xd75232,a);
        }
      }
    }
    if(kind==='tower'){
      // Foundations are buried far enough to follow a gentle hillside.
      // Alternate half courses around a breach facing the approach. A
      // surviving arrow loop is framed by full-depth cut sandstone.
      const pitch=turn/20,step=.331;
      const p=(r,h,a)=>polar(0,0,r,h,a);
      const rows=[0,0,1,2,4,5,8,11,14,13,16,16,15,12,9,8,4,2,1,0];
      for(let i=-1;i<16;i++){
        const inner=1.786-Math.max(0,i)*.009;
        for(let j=0;j<20;j++){
          const a=(j+(i%2?.5:0))*pitch,b=a+pitch,mid=(a+b)*.5;
          const index=Math.floor(mid/pitch+.001)%20;
          const n=rows[index];
          if(i>=n || i>=6&&i<11&&Math.abs(mid-PI)<pitch*.92)continue;
          const y=i*step,R=inner+(i<1?.695:i===1||i===11?.609:.52)+rng()*.039;
          const tint=i===11||i===1?cap:i===n-1&&rng()<.44?0x78805b:stone;
          wedge(p,a+.003,b-.003,inner,R,y-.008,y+step-.014,tint,shade());
          // Recessed mortar closes the hairline slits under bright sky.
          if(i<n-1){
            const t=inner+.19;
            face(p(t,y-.01,a-.001),p(t,y-.01,b+.001),p(t,y+step,b+.001),p(t,y+step,a-.001),0x514c46);
          }
          if(i===n-1&&rng()<.69){
            wedge(p,a+.015,b-.025,inner+.032,R-.046,y+step-.014,y+step+.018,moss,shade());
          }
        }
      }
      const arch=(r,h,a)=>[r*sin(a),2.97+r*cos(a),h];
      for(const d of [-1,1]){
        for(let j=0;j<3;j++)box(d*.456,2.16+j*.327,-1.974,.251,.311,.718,cap,0,shade());
        box(d*.591,2.579,-1.866,.306,1.313,.573,stone,d*.27);
      }
      box(0,1.955,-1.928,1.689,.148,.776,cap);
      for(let j=-4;j<=4;j++){
        const a=(j-.5)*PI/9,b=(j+.5)*PI/9;
        wedge(arch,a+.009,b-.009,.337,j===0?.704:.616,-2.316,-1.616,cap,shade());
      }
      // Broken joists and hanging, forked remnants of the old standard.
      for(let j=0;j<4;j++){
        const x=.794-j*.628;
        beam([x,3.808,-2.279],[x,3.808,-.417+rng()*.88],.137,timber,.146,.83);
      }
      beam([-1.769,3.931,-.899],[.938,3.864,-1.416],.195,oak,.078,.69);
      beam([.452,2.596,-1.293],[1.753,2.596,-1.393],.091,timber);
      beam([.536,2.597,-1.304],[.536,2.798,-1.874],.079,iron);
      for(let i=0;i<6;i++){
        const a=.57+i*.14,b=a+.14;
        const bend=x=>-.971+.118*cos(x*13);
        const bottom=x=>.615+.75*(1-Math.abs(x-.99)*2)+.096*cos(19*x);
        const panel=(x)=>[[x,2.584,-1.293-.074*(x-.45)],[x,2.262,-1.088+.096*cos(x*13)],
          [x,1.989,bend(x)],[x,bottom(x),bend(x)+.203]];
        const A=panel(a),B=panel(b);
        for(let j=0;j<3;j++)face(A[j],B[j],B[j+1],A[j+1],j===1?0xc78d3a:cloth,shade());
      }
      for(let i=0;i<36;i++){
        const a=i*2.4,r=i%3?2.507+rng()*.658:.55+rng()*.822;
        chipped(r*sin(a),-.014,r*cos(a),.264+rng()*.446);
      }
      beam([-.221,.056,2.045],[-1.763,1.02,.131],.169,timber,.188,.625);
      beam([-.993,.134,1.436],[-2.475,.072,1.683],.125,cedar,.066,.82);
    }
    if(kind==='ruin'){
      // A little raised floor survives between incomplete wall courses.
      // Offset tile edges and a half-buried rosette mark the former centre.
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        if(Math.abs(i)+Math.abs(j)>3&&rng()<.58)continue;
        box(i*.474,-.165+rng()*.024,j*.474,.466,.393,.464,(i+j)%2?stone:0x988069,.04*rng(),shade());
      }
      for(let i=0;i<12;i++){
        const a=i*turn/12,b=(i+1)*turn/12;
        const p=(r,h,t)=>polar(0,0,r,h,t);
        wedge(p,a+.012,b-.012,.548,.782,.042,.091,i%2?0x4c655b:brick);
        tri(p(.103,.092,a-.11),p(.528,.092,a),p(.103,.092,a+.11),cap);
      }
      drum(.052,.045,.119,bronze,12);
      for(const s of [-1,1]){
        for(let i=0;i<6;i++){
          const t=i*.669-1.672;
          const count=[3,3,2,2,1,1][i]+(s<0&&i<2?2:0);
          for(let j=-1;j<count;j++){
            const x=s*1.973,z=t+j%2*.11;
            box(x,j*.258+.074,z,.484,.246,.652,j===count-1&&i%2?0x797a59:stone,rng()*.033,shade());
          }
          if(i<2||i>3||s<0){
            for(let j=-1;j<(s<0?2:1);j++){
              box(t,j*.26+.072,s*1.937,.648,.246,.439,stone,rng()*.047,shade());
            }
          }
        }
      }
      for(let i=0;i<4;i++){
        const x=(i%2?1:-1)*1.376,z=i<2?-1.436:1.429;
        const h=[2.304,1.562,.72,.445][i];
        box(x,.224,z,.675,.481,.68,stone);
        lathe(x,z,8,[[.451,.314],[.518,.332,cap],[.583,.287],[.621,.254,cap],
          [h+.176,.198],[h+.183,0,cap]],stone,PI/8,0,.226);
        if(i===0){
          lathe(x,z,8,[[h,.214],[h+.048,.242],[h+.117,.266],[h+.169,.315,cap]],stone);
          box(x,h+.218,z,.698,.125,.691,cap);
          box(x+.135,h+.383,z,.926,.208,.605,0x79815d,.08);
          box(x,h+.013,z+.269,.244,.278,.046,dark);
          sun(x,h+.013,z+.301,.125,gold);
        }
        if(i<2)drum(.807,.112,.253,bronze,8,x,z,.247,PI/8);
      }
      beam([1.333,1.622,-1.337],[1.416,.15,.686],.308,cap,.391,.662);
      for(let i=0;i<24;i++){
        const a=turn*i*.382,r=2.5+rng()*.631;
        chipped(r*sin(a),-.018,r*cos(a),.234+rng()*.398);
      }
    }
    g.name='Old road · '+kind;
    g.add(w.mesh(g.name));return g;
  }
  return {make};
})();
