'use strict';
// Heraldry faces +Z. The original hand sockets, torch light and spell origins
// stay in item space. Dimensions below are millimetres at human scale.
window.PlayArcana=({root,id,base,d,T,metal,mat,add,cyl,box,gem,path,plate,grip})=>{
 const {PI,sin,cos,sqrt}=Math,tau=PI*2,signs=[-1,1],front=[PI/2,0,0];
 const {paint,wood,grain,leather,black,wrap,edge,face,shade,gold,brass}=mat;
 const mm=p=>p.map(x=>x*.001);
 const form=(m,a,b,r,s=r,n=12)=>cyl(m,s*.001,r*.001,(b-a)*.001,[0,(b+a)*.0005,0],[0,0,0],n);
 const inset=(m,pts,t,z,b=0)=>plate(m,pts.map(mm),t*.001,z*.001,b*.001);
 const stone=(m,p,sz,rot=[0,0,0])=>gem(m,mm(sz),mm(p),rot);
 const wire=(m,pts,r,n=6)=>path(m,pts.map(mm),r*.001,n);
 const circle=(m,r,t,p,rot=[0,0,0],n=32)=>add(new T.TorusGeometry(.001*r,.001*t,6,n),m,mm(p),rot);
 const disc=(m,r,z,t,n=36)=>cyl(m,.001*r,.001*r,.001*t,[0,0,z*.001],front,n);
 const pin=(m,x,y,z,r)=>stone(m,[x,y,z],[r,r,r*.6]);
 const mirror=(points,s)=>points.map(([x,y])=>[x*s,y]);
 function aura(color,y,size,opacity){
   const glow=glowSprite(color,size*.001);
   // The native sprite shares the game's texture. Keep our lifetime separate.
   glow.material.map=glow.material.map.clone();glow.material.map.needsUpdate=true;
   glow.material.opacity=opacity;glow.position.y=y*.001;glow.userData.dynamic=true;
   root.add(glow);
 }
 function handleMounts(){
   // The leather grip itself belongs to the studio hand fitter.
   for(const s of signs){
     box(leather,mm([90,44,12]),mm([0,s*92,40]),[0,0,0]);
     for(const x of [-30,30])pin(brass,x,s*92,33,7);
   }
 }
 function round(){
   const red=metal==='iron'?paint(0x9f241f,.47,.12):mat.accent;
   const scarlet=metal==='iron'?paint(0xe45332,.32,.19):mat.jewel;
   // Plank edges follow the inside of the rolled rim. Channels run all the way
   // across the reverse, visible above and below the strap.
   disc(black,302,58,30,48);
   for(let i=-3;i<=3;i++){
     const x=i*81,a=x-39,b=x+39;
     const top=p=>sqrt(286*286-p*p);
     const plank=[[a,-top(a)],[a,top(a)],[x,top(x)],[b,top(b)],[b,-top(b)],[x,-top(x)]];
     inset(i%2?wood:grain,plank,35,59,1);
     for(let j=0;j<3;j++){
       const k=x-24+21*j+sin(i*5+j)*5,h=top(k)-8,sy=h*(.77-.16*j),dy=-h*(.91-.18*((i+j+6)%3));
       inset(i%2?grain:wood,[[k,dy],[k+3,dy*.6],[k+2,15],[k+4,sy*.43],[k+1,sy],[k,sy*.28],[k-2,6]],1,77.4);
     }
   }
   // Section of a raised iron binding, folded over onto the back.
   const profile=[[267,42],[267,83],[273,90],[303,90],[314,79],[314,41],[304,33],[273,33],[267,42]];
   const rim=new T.LatheGeometry(profile.reverse().map(([r,z])=>new T.Vector2(r*.001,z*.001)),48);
   rim.rotateX(PI/2);add(rim,shade);
   circle(brass,270,4,[0,0,87],undefined,48);
   circle(edge,306,4,[0,0,87],undefined,48);
   circle(brass,305,3,[0,0,35],undefined,48);
   // Compass rose. The four iron-backed arms echo the old painted cross.
   for(let j=0;j<8;j++){
     const a=tau*j/8,short=j%2,h=short?202:267,w=short?31:50;
     const radial=pts=>pts.map(([x,y])=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)]);
     inset(short?shade:brass,radial([[-w,71],[-w*.38,h-63],[-w*.52,h-51],[0,h],[w*.52,h-51],[w*.38,h-63],[w,71]]),7,81,2);
     inset(short?gold:red,radial([[-w*.82,75],[-w*.25,h-58],[0,h-17],[w*.25,h-58],[w*.82,75]]),4,87,1);
     if(!short)inset(scarlet,radial([[0,89],[-w*.65,91],[-w*.17,h-58],[0,h-25]]),1,90.3);
   }
   for(let j=0;j<24;j++){
     const a=tau*j/24,x=287*cos(a),y=287*sin(a);
     pin(j%3?face:gold,x,y,91,j%3?7:11);
     if(!(j%3))pin(brass,x,y,32,8);
   }
   disc(black,116,94,10);disc(brass,108,99,10);
   circle(gold,105,4,[0,0,105]);circle(shade,84,5,[0,0,106]);
   for(let j=0;j<12;j++)pin(edge,94*cos(tau*j/12),94*sin(tau*j/12),105,6);
   const dome=new T.SphereGeometry(1,20,7,0,tau,0,PI/2);
   dome.scale(.082,.049,.082);dome.rotateX(PI/2);add(dome,face,[0,0,.104]);
   circle(brass,36,4,[0,0,149],undefined,20);
   stone(gold,[0,0,153],[29,29,13]);handleMounts();
 }
 function kite(){
   const blue=metal==='iron'?paint(0x214387,.38,.28):mat.accent,navy=paint(0x112447,.55,.17);
   const ivory=metal==='iron'?paint(0xffebbc,.33,.31):edge;
   const sapphire=metal==='iron'?paint(0x1669a4,.18,.51,0x093b71,.36):mat.jewel;
   const half=[[0,271],[95,253],[163,247],[216,252],[222,166],[219,42],
     [206,-64],[177,-166],[135,-258],[77,-346],[0,-429]];
   const outline=half.concat(mirror(half.slice(1,-1).reverse(),-1));
   const panel=(m,k,t,z,b)=>inset(m,outline.map(([x,y])=>[x*k,(y+62)*k-62]),t,z,b);
   panel(shade,1,27,57,7);panel(brass,.968,10,78,3);
   panel(navy,.936,8,85,2);panel(gold,.848,5,91,1.2);panel(blue,.824,5,94,1);
   // Gilt sword with winged crossguard. Feather lengths follow the taper
   // of the shield and keep the insignia legible from the game camera.
   for(const s of signs){
     for(const [x,y]of half.slice(1,-1)){
       const X=x*.897,Y=(y+62)*.897-62;
       pin(gold,s*X,Y,90,7);
     }
     inset(navy,mirror([[20,189],[70,151],[73,-115],[20,-254]],s),2,98);
     for(let j=0;j<4;j++){
       const y=68-38*j,w=174-12*j;
       const plume=[[18,y-25],[56,y+8],[w-23,y+63-j*6],[w,y+85-j*5],
         [w-8,y+48-j*6],[w-36,y+13-j*6],[53,y-26],[32,y-38]];
       inset(brass,mirror(plume,s),6,102,1.4);
       inset(ivory,mirror([[35,y-24],[66,y+8],[w-27,y+53-j*6],[w-9,y+66-j*6],
         [w-18,y+42-j*6],[w-42,y+14-j*6],[62,y-17]],s),3,108);
     }
     inset(gold,mirror([[8,-225],[36,-173],[63,-141],[41,-206],[8,-266]],s),4,101,1);
   }
   inset(brass,[[-37,95],[-27,-183],[0,-341],[27,-183],[37,95]],9,112,3);
   inset(edge,[[-26,60],[-16,-183],[0,-304],[16,-183],[26,60]],5,121,1);
   inset(face,[[0,51],[24,56],[15,-181],[0,-296]],2,124);
   inset(brass,[[-15,60],[-12,158],[-26,177],[0,216],[26,177],[12,158],[15,60]],7,110,2);
   inset(gold,[[0,162],[-14,178],[0,202],[14,178]],3,116,1);
   for(const s of signs){
     inset(gold,mirror([[13,52],[43,82],[118,126],[145,117],[95,80],[53,64],[29,32]],s),7,128,2);
   }
   inset(shade,[[0,4],[-52,67],[0,135],[52,67]],12,136,2);
   inset(gold,[[0,14],[-44,67],[0,124],[44,67]],7,145,2);
   stone(sapphire,[0,68,149],[36,48,23]);
   // Raised rear stiffeners terminate behind the keeper straps.
   for(const s of signs){
     box(wood,mm([317,31,14]),mm([0,s*92,39]),[0,0,0]);
     for(const x of [-143,143])pin(brass,x,s*92,31,8);
   }
   handleMounts();
 }
 function wand(){
   const school=id.slice(5);
   const [hard,light,dark]={
     heal:[0x0ebb80,0xacffcd,0x123831],
     frost:[0x3a9bdd,0xcbfcff,0x143355],
     storm:[0x8854d1,0xfad0ff,0x312045],
     force:[0xa7aee9,0xf7fbff,0x25254a],
     fire:[0xdc3510,0xffc85e,0x541916]
   }[school];
   const cold=school==='frost'||school==='storm';
   const mount=cold?face:brass,trim=cold?edge:gold;
   const enamel=paint(dark,.26,.41),jewel=paint(hard,.17,.34,hard,.39);
   const spark=paint(light,.2,.18,light,.72);
   // A hexagonal stone with a sharply cut cap and unequal facets.
   function shard(x,y,z,w,h,lean=0,twist=0){
     const vertex=(g,m)=>{g.rotateY(twist);g.rotateZ(lean);g.translate(...mm([x,y,z]));
       const flat=g.toNonIndexed();flat.computeVertexNormals();add(flat,m);g.dispose()};
     const band=(m,a,b,r,s)=>{
       const g=new T.CylinderGeometry(s*.001,r*.001,(b-a)*.001,6,1,true);
       g.translate(0,(b+a)*.0005,0);vertex(g,m)
     };
     band(jewel,0,h*.25,0,w*.84);band(jewel,h*.25,h*.72,w*.84,w);
     band(spark,h*.72,h,w,0);
   }
   grip(-.071,.046,.015,leather,wrap);
   form(enamel,45,231,12,15,9);
   for(const y of [-73,47,211]){
     form(mount,y-7,y+7,19,19);form(trim,y-2,y+2,20,20);
   }
   form(mount,-95,-78,11,19);stone(jewel,[0,-96,0],[12,15,12]);
   // A pair of chased metal strips rises from the ferrule to the socket.
   for(const side of signs){
     const strip=[];
     for(let j=0;j<=10;j++){
       const a=.41+j*.25,r=12+j*.23;strip.push([side*cos(a)*r,55+j*15,side*sin(a)*r])
     }
     wire(trim,strip,2.1,5);
     inset(mount,[[-7,219],[-9,181],[0,141],[9,181],[7,219]],4,side*13,1);
     stone(jewel,[0,184,side*16],[6,15,4]);
   }
   form(mount,217,252,14,28);form(trim,238,241,24,25);
   form(enamel,248,258,28,28);form(trim,256,261,29,29);
   for(let i=0;i<6;i++)stone(jewel,[26*sin(tau*i/6),249,26*cos(tau*i/6)],[5,9,5]);
   if(school==='fire'){
     // A caged ember with three separate tongues of bronze.
     shard(0,246,0,26,117,-.08,.49);
     for(let i=0;i<3;i++){
       const angle=i*tau/3;
       const ribbon=[[17,240,0],[39,269,.15],[43,299,.61],[35,321,1.1],[34,342,1.69]].map(([r,y,a])=>[r*cos(a+angle),y,r*sin(a+angle)]);
       wire(mount,ribbon,6.2,7);stone(trim,ribbon[4],[7,17,7]);
       stone(jewel,ribbon[2],[10,16,10]);
     }
   }else if(school==='frost'){
     shard(0,246,0,23,130,0,.34);
     for(const s of signs){
       shard(s*13,253,0,15,87,-s*.42,.34);
       shard(s*5,245,s*12,11,62,-s*.74,1.2);
       inset(trim,mirror([[4,233],[30,259],[45,258],[29,288],[15,264]],s),10,0,1.3)
     }
   }else if(school==='heal'){
     // Emerald bud and paired leaves, with fine raised midribs on both sides.
     stone(jewel,[0,305,0],[29,47,25]);stone(spark,[0,342,0],[10,17,11]);
     for(const s of signs){
       const leaf=mirror([[9,244],[40,264],[54,295],[52,325],[40,345],[39,312],[21,289],[9,266]],s);
       inset(mount,leaf,10,0,2);
       inset(trim,mirror([[9,246],[43,254],[58,273],[28,268]],s),10,0,1);
       for(const k of signs)wire(trim,[[s*14,253,k*7],[s*40,286,k*7],[s*46,319,k*7]],2.5);
       inset(trim,[[-14,251],[0,237],[14,251],[13,269],[0,301],[-13,269]],5,s*22,1);
       stone(jewel,[0,264,26*s],[8,17,5])
     }
   }else if(school==='storm'){
     // Cranked conductor forks guard a captive bolt.
     for(const s of signs){
       const fork=mirror([[5,248],[24,240],[57,288],[40,288],[51,330],[26,362],[35,309],[22,307],[37,280]],s);
       inset(shade,fork,13,0,2);
       for(const z of [-9,9])inset(trim,mirror([[23,253],[50,284],[37,284],[45,331],[32,345],[40,304],[30,304],[42,280]],s),2,z);
       stone(jewel,[s*42,284,0],[9,10,12])
     }
     inset(jewel,[[-14,255],[5,297],[-14,295],[10,357],[1,313],[20,314],[5,255]],16,0,1.6);
     stone(spark,[0,303,0],[13,18,14])
   }else{
     // Intersecting brass meridians around a white opal.
     circle(mount,52,5.5,[0,307,0],[0,0,0],28);
     circle(trim,45,3.5,[0,307,0],[.35,1.22,.4],28);
     circle(trim,41,3,[0,307,0],[1.14,0,-.41],28);
     stone(jewel,[0,307,0],[30,32,30]);
     for(const s of signs){
       stone(spark,[0,307,24*s],[13,18,8]);
       stone(trim,[52*s,307,0],[13,12,11])
     }
     stone(trim,[0,359,0],[11,19,11])
   }
   root.userData.focusTip={x:0,y:.313,z:0};
   root.userData.rightHand=-.01;
   aura(d.color||light,313,181,.38);
 }
 function torch(){
   form(wood,-118,370,19,16,9);grip(-.077,.068,.019,leather,wrap);
   for(const y of [-115,-83,75,281,339]){
     form(shade,y-6,y+6,23);form(brass,y-1,y+2,24)
   }
   for(let i=0;i<6;i++){
     const a=i*tau/6,r=18;
     wire(grain,[[r*cos(a),80,r*sin(a)],[r*cos(a+.08),135,r*sin(a+.08)],
       [17*cos(a),214,17*sin(a)],[16*cos(a-.06),282,16*sin(a-.06)]],1.2,4)
   }
   form(black,318,356,19,27);form(shade,354,378,28,45,10);
   form(brass,371,379,46,46);form(black,375,409,36,42,10);
   for(let i=0;i<8;i++){
     const p=i*tau/8;
     wire(shade,[[31,361],[43,382],[50,431],[54,450]].map(([r,h])=>[r*cos(p),h,r*sin(p)]),6,6);
     stone(brass,[53*cos(p),420,53*sin(p)],[6,7,6])
   }
   circle(shade,49,6,[0,420,0],front,24);circle(brass,49,3,[0,412,0],front,24);
   // A single dynamic mesh. Each ring bends farther from its base, so heat
   // ripples through the three tips while the coals stay inside the basket.
   const xyz=[],rgb=[];
   const tongue=(rings,rot)=>{
     const n=9,point=([y,r,x,hex],i)=>{
       const a=i*tau/n,c=new T.Color(hex).multiplyScalar(1.5+.14*cos(3*a));
       xyz.push(.001*(r*cos(a)+x*cos(rot)),y*.001,.001*(r*sin(a)+x*sin(rot)));
       rgb.push(c.r,c.g,c.b)
     };
     for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
       const u=rings[j-1],v=rings[j];
       point(u,i);point(v,i);point(u,i+1);point(v,i);point(v,i+1);point(u,i+1)
     }
   };
   tongue([[391,36,0,0xd63d0b],[424,43,0,0xff8c14],[454,35,3,0xffed95],[496,21,-6,0xffb026],[533,11,12,0xff7619],[582,0,1,0xe74111]],.19);
   for(const a of [0,2.2,4.2])tongue([[412,11,16,0xff5b0f],[443,16,31,0xffbb2c],[471,12,35,0xff7514],[520+12*cos(a),0,49,0xdb3f10]],a);
   const g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(xyz,3);
   pos.setUsage(T.DynamicDrawUsage);g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   const fire=add(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true}));
   fire.userData.dynamic=true;fire.castShadow=false;fire.frustumCulled=false;
   fire.onBeforeRender=()=>{
     const t=G.time,dx=.013*sin(t*10)+.009*sin(t*17),dz=.014*cos(t*12),dy=.015*sin(t*16);
     for(let i=0;i<xyz.length;i+=3){
       const k=Math.max(0,(xyz[i+1]-.422)/.16);
       pos.setXYZ(i/3,xyz[i]+dx*k*k,xyz[i+1]+dy*k,xyz[i+2]+dz*k*k)
     }
     pos.needsUpdate=true
   };
   root.userData.flame=new T.Vector3(0,.55,0);aura(0xff8a32,498,531,.73)
 }
 if(base==='shield_round')round();
 else if(base==='shield_kite')kite();
 else if(id==='torch')torch();
 else wand()
};
