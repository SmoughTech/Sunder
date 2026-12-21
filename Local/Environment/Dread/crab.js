// One rigidly weighted shell, eight articulated legs and two separate pincers.
// Dimensions are in the native king crab's frame. All joints are posed locally.
const DreadCrab=(()=>{
 const T=THREE,V=T.Vector3,C=T.Color,PI=Math.PI,{sin,cos,abs,max,min}=Math;
 const Z=new V(0,0,1),sat=t=>min(1,max(0,t));
 const deep=0x121d29,ink=0x09131a,jade=0x176368,sea=0x338880,sky=0x78b4a1;
 const rust=0x943528,red=0xbc4630,coral=0xea7445,gold=0xd1a05d,ivory=0xe3d5ac;
 function make(b){
   const root=new T.Group(),bones=[],pos=[],col=[],ids=[],w=[],solid=[],lit=[];
   root.name='King Crab';
   root.scale.set(1.24,1.106,1.099);
   let part,faces=solid;
   function joint(name){
     part=new T.Bone();part.name=name;part.userData.slot=bones.length;
     bones.push(part);return part
   }
   function ring(n,m,fn){
     const start=pos.length/3;
     for(let j=0;j<=m;j++)for(let k=0;k<n;k++){
       const a=k*2*PI/n;
       fn(j,k,cos(a),sin(a));
       ids.push(part.userData.slot,0,0,0);w.push(1,0,0,0)
     }
     for(let j=0;j<m;j++)for(let k=0;k<n;k++){
       const a=start+j*n+k,h=start+j*n+(k+1)%n;
       faces.push(a,h,a+n,h,h+n,a+n)
     }
   }
   const color=new C(),u=new V(),v=new V(),axis=new V(),q=new T.Quaternion();
   function paint(c,d){color.set(c).multiplyScalar(d);col.push(color.r,color.g,color.b)}
   function hull(rows,n=12,x=0){
     ring(n,rows.length-1,(j,k,dx,dy)=>{
       const [z,y,a,h,c]=rows[j];
       pos.push(x+dx*a,y+dy*h,z);paint(c,.85+.23*dy+.034*cos(5*k))
     })
   }
   function bead(x,y,z,a,h,l,c,n=8,m=5){
     ring(n,m,(j,k,dx,dy)=>{
       const t=PI*j/m,r=sin(t);
       pos.push(x+r*dx*a,y+r*dy*h,z-cos(t)*l);paint(c,.87+.21*dy*r)
     })
   }
   function spur(A,B,r,h,c,d,n=7){
     u.fromArray(A);v.fromArray(B);axis.subVectors(v,u).normalize();
     q.setFromUnitVectors(Z,axis);
     ring(n,1,(j,k,dx,dy)=>{
       const t=j?h:r;axis.set(t*dx,t*dy,0).applyQuaternion(q).add(j?v:u);
       pos.push(axis.x,axis.y,axis.z);paint(j?d:c,.94+.12*dy)
     })
   }
   function barnacle(x,y,z,r){
     spur([x,y,z],[x,y+r,z],r,.66*r,0x856d4e,ivory,8);
     spur([x,y+r,z],[x,y+.71*r,z],.66*r,.38*r,ivory,deep,8);
     bead(x,y+.69*r,z,r*.41,r*.12,r*.41,ink,6,3)
   }
   const body=joint('Crowned carapace');
   hull([[-1.13,0,.02,.04,deep],[-1.02,.025,.62,.26,deep],[-.84,.04,.97,.38,jade],
     [-.44,.05,1.25,.5,jade],[-.05,.065,1.34,.57,sea],[.38,.055,1.21,.48,jade],
     [.67,.025,.91,.35,deep],[.83,-.03,.54,.22,deep],[.88,-.04,.06,.04,ink]],24);
   // Recessed pleats under the overhung lip of the dorsal shield.
   for(let i=0;i<5;i++)bead(0,-.204-i*.044,.53-i*.223,.91-i*.062,.19,.238,i%2?deep:jade,14,6);
   hull([[-1.08,.2,.05,.05,jade],[-.77,.355,.48,.19,sea],[-.54,.397,.56,.247,sea],
     [-.045,.433,.62,.292,jade],[.372,.404,.53,.23,jade],[.634,.312,.365,.16,sea],[.811,.23,.06,.07,gold]],16);
   for(const s of [-1,1]){
     hull([[-.927,.239,.028,.025,deep],[-.653,.319,.333,.176,jade],[-.27,.347,.54,.242,sea],
       [.088,.31,.63,.253,jade],[.365,.306,.54,.221,sea],[.544,.245,.416,.158,sky],
       [.605,.209,.306,.061,gold],[.622,.185,.045,.026,deep]],14,s*.734);
     for(let j=0;j<8;j++){
       const a=-1.12+j*.261,x=s*1.286*cos(a),z=1.004*sin(a),y=.196+.035*sin(4*a);
       spur([x*.89,y-.062,z*.89],[x*1.199,y+.109+.043*(j%2),z*1.24-.16],.158,.005,jade,j%3?sky:gold);
       bead(x,y,z,.129,.092,.115,j%3?sea:gold,7,4)
     }
     for(let j=0;j<3;j++){
       const z=.343-j*.351,x=s*(.436+j*.03);
       spur([x,.51,z+.126],[x+s*.118,.775,z-.22],.122,.004,jade,sky);
       spur([x,.58,z],[x+s*.027,.661,z-.081],.126,.082,gold,0xaa7230)
     }
     for(let j=0;j<6;j++)barnacle(s*(.754+.199*sin(j*4.4)),.5-.008*j,.2-.116*j,.038+.027*(1+cos(j*4)));
     // A triple crown of naturally ridged, gilt-tipped horns.
     spur([s*.305,.511,.04],[s*.442,.883,-.136],.178,.078,deep,sea);
     spur([s*.442,.883,-.136],[s*.51,1.066,-.233],.086,.003,gold,ivory);
     bead(s*.343,.17,.706,.151,.143,.15,jade);
     bead(s*.239,-.088,.771,.17,.119,.142,deep)
   }
   spur([0,.597,.002],[0,.936,-.13],.214,.113,jade,sea,10);
   spur([0,.926,-.127],[0,1.184,-.239],.121,.003,gold,ivory,10);
   bead(0,.277,.718,.176,.16,.095,gold,10);
   faces=lit;bead(0,.279,.784,.092,.115,.068,0xffba47,10);faces=solid;
   const sides=[];
   for(const s of [-1,1]){
     const legs=[];
     for(let j=0;j<4;j++){
       const thigh=joint('Merus'),size=j===3?.18:.154;
       bead(0,0,.08,.164,.154,.176,deep);
       hull([[0,0,.081,.09,ink],[.18,0,size,size,deep],[.39,.031,size*1.08,size*1.2,jade],
         [.79,.038,size,size,sea],[.849,.035,size,size,gold],[.899,.021,size,.13,jade],[1,0,.081,.08,deep]],9);
       spur([0,.124,.68],[0,.283,.943],.082,.004,jade,ivory);
       const shin=joint('Propodus');
       bead(0,0,0,.145,.146,.146,deep);
       hull([[0,0,.11,.102,deep],[.096,.015,.159,.163,red],[.244,.019,.168,.157,rust],
         [.687,.02,.105,.119,red],[.774,.017,.104,.12,gold],[.883,0,.078,.09,rust],[1,0,.058,.05,ink]],9);
       for(let k=0;k<2;k++)spur([0,.109,.203+k*.223],[0,.204,.352+k*.252],.063,.003,rust,coral);
       const tip=joint('Dactyl');
       hull([[-.118,0,.026,.023,deep],[0,0,.086,.086,deep],[.144,0,.108,.093,red],
         [.236,0,.101,.09,gold],[.377,.007,.084,.08,ink],[.764,.041,.049,.056,deep],[1,0,.009,.008,ivory]],8);
       legs.push({thigh,shin,tip})
     }
     const eye=joint('Eye stalk');
     spur([0,0,0],[s*.08,.234,.044],.098,.069,deep,sea);
     bead(s*.08,.238,.042,.148,.131,.127,ink,11,7);
     faces=lit;bead(s*.085,.225,.122,.1,.077,.071,0xffb328,10,6);faces=solid;
     bead(s*.084,.223,.192,.019,.059,.01,ink,8,4);
     bead(s*.11,.248,.192,.013,.011,.009,ivory,6,3);
     const jaw=joint('Feeding palp');
     bead(0,0,0,.134,.105,.14,rust);
     spur([0,0,.07],[-s*.073,-.176,.185],.086,.055,red,gold);
     spur([-s*.073,-.176,.185],[-s*.193,-.219,.167],.055,.002,ivory,ivory);
     const arm=joint('Shoulder');
     hull([[0,0,.119,.118,ink],[.2,0,.204,.226,deep],[.356,.024,.275,.293,jade],
       [.673,.03,.262,.308,sea],[.831,.021,.227,.22,gold],[1,0,.141,.14,deep]],12);
     for(let j=0;j<3;j++)spur([0,.215,.35+j*.17],[0,.46,.37+j*.243],.115,.003,jade,sky);
     const wrist=joint('Claw hinge');
     bead(0,0,0,.238,.229,.208,deep);
     hull([[0,0,.1,.117,ink],[.169,0,.228,.205,red],[.32,.031,.254,.289,rust],
       [.68,.042,.226,.24,coral],[.779,0,.211,.234,gold],[1,0,.168,.157,deep]],12);
     const palm=joint(s===1?'Crusher':'Cutter');
     hull([[-.133,0,.044,.069,deep],[.002,0,.235,.264,rust],[.138,.036,.312,.34,red],
       [.291,.046,.341,.37,red],[.445,.064,.288,.334,coral],[.556,.147,.205,.217,rust],
       [.699,.206,.146,.145,red],[.815,.185,.132,.131,ink],[.964,.086,.075,.101,deep],
       [1.038,-.046,.007,.009,ivory]],16);
     for(let j=0;j<5;j++){
       const z=.115+j*.106,y=.347+.055*sin(j*.797);
       spur([0,y-.073,z],[.035*s,y+.178-.015*j,z-.061],.093,.003,rust,coral);
       bead(.147*s,y-.048,z,.063,.066,.077,j%2?red:gold,7,4);
       bead(s*(.272-.017*j),.063+.044*j,z,.047,.073,.079,rust,7,4)
     }
     for(let j=0;j<4;j++){
       const z=.55+j*.092;
       spur([0,.124,z],[0,-.074-.048*(j%2),z+.04],.066,.016,gold,ivory)
     }
     const finger=joint('Movable pincer');
     hull([[-.091,0,.08,.064,deep],[0,0,.194,.166,rust],[.16,-.055,.175,.145,red],
       [.309,-.064,.136,.114,coral],[.43,-.052,.112,.095,ink],[.57,.004,.086,.076,deep],
       [.705,.135,.003,.005,ivory]],12);
     for(let j=0;j<4;j++)spur([0,-.033,.152+j*.105],[0,.099+(j%2)*.034,.177+j*.105],.058,.013,gold,ivory);
     sides.push({s,legs,eye,jaw,arm,wrist,palm,finger})
   }
   const g=new T.BufferGeometry();
   for(const [name,data,n] of [['position',pos,3],['color',col,3],['skinWeight',w,4]])
     g.setAttribute(name,new T.Float32BufferAttribute(data,n));
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
   g.setIndex(solid.concat(lit));g.computeVertexNormals();
   g.addGroup(0,solid.length,0);g.addGroup(solid.length,lit.length,1);
   g.boundingSphere=new T.Sphere(new V(0,1,0),3.74);
   const mats=[new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.24,skinning:true,side:T.DoubleSide}),
     new T.MeshStandardMaterial({vertexColors:true,roughness:.26,emissive:0xff6909,skinning:true})];
   const mesh=new T.SkinnedMesh(g,mats);
   mesh.castShadow=mesh.receiveShadow=true;
   mesh.add(...bones);mesh.bind(new T.Skeleton(bones));root.add(mesh);
   const a=new V(),e=new V(),k=new V(),p=new V(),x=new V(),y=new V(),z=new V(),up=new V(0,1,0),M=new T.Matrix4();
   function attach(out,X,Y,Z){return out.set(X,Y,Z).applyQuaternion(body.quaternion).add(body.position)}
   function link(node,A,B){
     z.subVectors(B,A);node.position.copy(A);node.scale.z=max(.001,z.length());
     z.normalize();x.crossVectors(up,z).normalize();y.crossVectors(z,x);
     node.quaternion.setFromRotationMatrix(M.makeBasis(x,y,z))
   }
   function update(seconds,dt,damageFraction=0){
     const t=seconds,alive=1-sat(b.fall||0),walk=alive*sat((b.speed||0)*.62);
     const ph=b.phase??b.ph??0,hurt=sat(damageFraction),beat=sin(t*(2.3+hurt*1.6))*alive;
     const roll=b.state==='dead'?min(PI,(b.deadT||0)*3):0;
     const sway=roll?0:min(1,b.speed||0),tilt=sin((b.ph||0)*2)*.03*sway;
     const bank=sin(b.ph||0)*.06*sway;
     const hit=b.bite>=0?sat(b.bite/.45):0;
     const cue=b.attackCue;
     const strike=max(sin(PI*hit)**4*alive,cue?.hit||0),wind=max(sin(PI*hit)*alive,cue?.wind||0);
     body.position.set(.041*walk*sin(ph),1.018+.032*beat+.049*walk*cos(ph*2)-.13*strike,wind*.114);
     body.rotation.set(.071*strike+.022*beat,.039*walk*sin(ph),.053*walk*sin(ph)+.019*beat);
     mats[1].emissiveIntensity=.53+hurt*.98+strike+.09*beat;
     for(const {s,legs,eye,jaw,arm,wrist,palm,finger} of sides){
       for(let j=0;j<4;j++){
         const {thigh,shin,tip}=legs[j],step=ph+j*(PI-.19)+(s<0?PI:0);
         const d=(j-1.88)*.66,lift=max(0,sin(step))*walk;
         const r=1.982-.28*d*d;
         attach(a,s*(.69-.085*d*d),-.102,d*.565);
         e.set(s*(r-.346+.061*lift),1.29+.083*lift-.061*d*d+.024*beat,d-.093*walk*cos(step));
         k.set(s*(r+.043),.49+.179*lift,1.197*d-.193*walk*cos(step));
         p.set(s*(r-.036+.059*lift),.023+.317*lift,1.31*d-.281*walk*cos(step));
         // Counter the native bob and roll only at the feet, keeping the
         // shell's momentum while a planted leg is bearing its weight.
         p.y+=(tilt*p.z*root.scale.z-bank*p.x*root.scale.x-abs(tilt))/root.scale.y;
         link(thigh,a,e);link(shin,e,k);link(tip,k,p)
       }
       attach(eye.position,.466*s,.222,.64);eye.rotation.set(.102*strike+.051*beat,.135*sin(t*1.61+s)*alive,0);
       attach(jaw.position,.219*s,-.103,.801);jaw.rotation.set(.109*beat,s*(.14*sin(t*7)*alive+.32*wind),0);
       const large=s>0,scale=large?1.104:.891,idle=sin(t*1.655+s)*alive;
       attach(a,.765*s,-.06,.396);
       e.set(s*(1.561+.156*wind),.902+.053*idle+.166*wind,.672+.18*strike);
       k.set(s*(1.333-.444*strike+.164*wind),(large?1.19:.89)+.108*idle+.296*wind-.46*strike,1.164+.566*strike-.107*wind);
       if(cue){
         const rear=cue.s==='slam'?.72:cue.s==='charge'?-.42:.34;
         e.y+=.5*rear*wind; k.y+=rear*wind+s*.34*cue.sweep;
         k.x+=s*(cue.s==='pulse'?.61*(strike-wind):.22*cue.turn);
         k.z+=.37*cue.kick
       }
       link(arm,a,e);link(wrist,e,k);
       palm.position.copy(k);palm.scale.set(scale,scale*(large?1.08:.86),scale);
       palm.rotation.set(-.203+.277*strike-.066*idle,-s*(.267+.084*idle+.069*strike),s*(.426-.29*strike));
       finger.position.set(0,-.133,.32).multiply(palm.scale).applyQuaternion(palm.quaternion).add(k);
       finger.scale.copy(palm.scale);finger.quaternion.copy(palm.quaternion);
       finger.rotateX(max(-.062,.311+.097*idle+.75*wind-1.143*strike))
     }
     // Native poseCrab rolls the scene root about its feet at death. While
     // rolling, find the lowest shell or leg vertex along the world up axis.
     if(roll>0&&roll<PI){
       const sr=sin(roll),cr=cos(roll),sx=sr*root.scale.x,sy=cr*root.scale.y;
       const xyz=g.attributes.position.array,index=g.attributes.skinIndex.array;
       let rise=0;
       for(const bone of bones)bone.updateMatrix();
       for(let i=0,j=0;i<xyz.length;i+=3,j+=4){
         const m=bones[index[j]].matrix.elements,X=xyz[i],Y=xyz[i+1],Z=xyz[i+2];
         const wx=X*m[0]+Y*m[4]+Z*m[8]+m[12],wy=X*m[1]+Y*m[5]+Z*m[9]+m[13];
         rise=max(rise,-sx*wx-sy*wy)
       }
       root.position.set(sr*rise,cr*rise,0)
     }else root.position.set(0,roll?-2.435:0,0)
   }
   update(0,0,0);
   return {root,update,dispose(){mesh.skeleton.dispose?.();g.dispose();for(const mat of mats)mat.dispose()}}
 }
 return {make}
})();
