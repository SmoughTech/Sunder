'use strict';
// A single set of model-space sockets and finishes for the HD wardrobe and game.
// The original item definition continues to own every stat and action.
window.PlayForge=(()=>{
 const T=THREE,tau=2*Math.PI;
 const {sin,cos}=Math;
 const blades=new Set(['greatsword','sword','cutlass','dagger','flint_knife','stone_knife','obsidian_dagger']);
 const tools={pick:'iron_pick',axe:'iron_axe',sword:'sword'};
 const finishes={
   // blade, polished bevel, recessed face, furniture, inlay, cabochon, light
   copper:   [0xd27e50,0xffd69f,0x723f32,0xf2ba77,0x56c9bb,0x37ffe4,.14],
   tin:      [SH.ORES.tin.col,0xf9fff7,0x65716e,0xbf9458,0x296557,0x7ad9b0,.09],
   bronze:   [0xc68e41,0xffdc8b,0x655034,0xf5c871,0x316f71,0x51dcc8,.15],
   iron:     [0x939eae,0xe1e8f2,0x455264,0xe4aa57,0x902d25,0xff5736,.14],
   steel:    [0xb6c9dc,0xf5ffff,0x455c76,0xf3bd6c,0x235f89,0x65ccff,.22],
   titanium: [0xd7d9e8,0xffffff,0x626283,0xffdc99,0x674671,0xe7a4ff,.19],
   mythril:  [0x65c5e4,0xd4ffff,0x246797,0xe7cc88,0x128fbe,0x61ffff,.67],
   dwarven:  [0xa7936e,0xf3d99c,0x4d3d34,0xffb64c,0x993008,0xff9426,.44],
   magmite:  [0xee6426,0xffd176,0x542334,0xc58b52,0xdd3a0c,0xff681d,.98],
   darksteel:[0x51476e,0xc8bdea,0x211e33,0xd6996b,0x843989,0xf680fa,.58],
   star:     [0xbdaff8,0xfcfaff,0x4a487f,0xfad276,0x455fe6,0x91edff,.87]
 };
 function palette(metal){
   const [face,edge,shade,gold,accent,gem,light]=finishes[metal]||finishes.iron;
   const paint=(color,rough=.5,metalness=.2,emissive=0,intensity=0)=>
      Celestial.paint(color,rough,metalness,emissive,intensity);
   return {
     paint,face:paint(face,.34,.59),edge:paint(edge,.21,.51),shade:paint(shade,.47,.54),
     black:paint(0x23202c,.47,.39),gold:paint(gold,.28,.62),brass:paint(0xb47539,.45,.58),
     wood:paint(0x773e23,.7,.04),grain:paint(0xb97742,.68,.03),
     leather:paint(0x3e2021,.74,.03),wrap:paint(0x975436,.58,.03),
     stone:paint(0x626675,.78,.07),bone:paint(0xead5af,.52,.06),
     accent:paint(accent,.42,.39,gem,light*.14),jewel:paint(gem,.15,.26,gem,light)
   }
 }
 function shape(id){
   const d=ITEMS[id];
   if(!d)return '';
   if(d.base)return d.base;
   if(!d.metal||!id.startsWith(d.metal+'_'))return id;
   const key=id.slice(d.metal.length+1);
   return tools[key]||key
 }
 // Along +Y, in metres. The grip solver and spell effects read the same
 // sockets on equipped, preview and inventory models.
 function focus({root,id,d,T,mat,add,cyl,gem,path,plate,grip}){
   const {paint,brass,gold,leather}=mat;
   const staff=id==='staff', orb=id==='crystal_ball';
   const wood=paint(0x4b2921,.64,.09),ink=paint(0x241932,.42,.32);
   const enamel=paint(orb?0x432676:staff?0x872713:0x075258,.32,.34);
   const bright=paint(0xffe7aa,.24,.53);
   const crystal=paint(staff?0xf78221:0x008c85,.16,.26,staff?0xe54500:0x00bdd2,.48);
   const light=paint(0xfff5d9,.2,.12,d.color,.76);
   const rod=(m,lo,hi,a,b=a)=>cyl(m,b,a,hi-lo,[0,(hi+lo)*.5,0]);
   const hoop=(m,y,r,w,tilt=0,turn=0)=>add(new T.TorusGeometry(r,w,6,36),m,[0,y,0],[tilt,turn,0]);
   const collar=(y,r)=>{
     rod(brass,y-.01,y+.01,r);
     rod(gold,y-.005,y+.005,r+.002);
   };
   const y=staff?1.135:orb?.222:.445;
   root.userData.focusTip={x:0,y,z:0};
   root.userData.rightHand=staff?.105:-.01;
   if(staff)root.userData.leftHand=-.115;
   // Narrow bronze ferrules clear both palms, even during the staff's backswing.
   const lo=staff?-.188:-.104,hi=staff?.169:.071;
   grip(lo+.014,hi,.022,leather,staff?mat.wrap:enamel);
   collar(lo+.012,.026);collar(hi+.008,.026);
   gem(enamel,[.024,.025,.024],[0,lo-.003,0]);
   rod(gold,lo-.028,lo-.015,.009,.021);
   if(orb){
     // A compass cradle, with one low equator and one oblique meridian.
     rod(ink,.085,.132,.024,.068);
     rod(brass,.096,.125,.038,.072);
     collar(.101,.043);
     hoop(gold,y-.092,.07,.008,Math.PI/2);
     const tilt=1.24,ring=.125;
     hoop(brass,y,ring,.006,tilt);
     hoop(bright,y,ring+.006,.0025,tilt);
     hoop(gold,y,.133,.0045,-.66,.9);
     for(const side of [-1,1]){
       const arm=[[.023,.092],[.092,.126],[.128,.175],[ring,y]];
       path(gold,arm.map(([x,h])=>[side*x,h,0]),.008);
       gem(enamel,[.019,.028,.021],[side*ring,y,0]);
       for(const f of [-1,1])gem(light,[.008,.012,.007],[side*ring,y,f*.016]);
     }
     for(let i=1;i<12;i++){
       if(i===6)continue;
       const a=i*tau/12;
       gem(i%3?gold:light,[.008,.013,.009],[ring*cos(a),y+ring*sin(a)*cos(tilt),ring*sin(a)*sin(tilt)]);
     }
     // The vortex is inside one opaque lens. Its rim and glint follow the
     // viewing angle even as the bearer turns the cradle during a channel.
     const lens=new T.ShaderMaterial({
       fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock:{value:0}},
       vertexShader:`
         varying vec3 n;
         #include <fog_pars_vertex>
         void main(){
           n=normalMatrix*normal;
           vec4 mvPosition=modelViewMatrix*vec4(position,1.);
           gl_Position=projectionMatrix*mvPosition;
           #include <fog_vertex>
         }`,
       fragmentShader:`
         varying vec3 n;
         uniform float clock;
         #include <fog_pars_fragment>
         void main(){
           vec3 N=normalize(n);
           vec2 p=N.xy;
           float r=length(p),az=atan(p.y,p.x+.00001),time=clock*1.45;
           float curl=3.*az+12.*r-time+sin(2.*az+4.*r+.55*time);
           float mist=.5+.5*cos(curl);
           float spark=pow(.5+.5*cos(curl+.7*sin(8.*r+time)),8.);
           vec3 color=mix(vec3(.025,.012,.135),vec3(.44,.089,.89),mist);
           color+=vec3(.27,.48,.92)*spark;
           color+=vec3(.13,.075,.21)*max(0.,N.y-N.x);
           color=mix(color,vec3(1.,.93,1.),1.-smoothstep(.035,.40,r));
           color=mix(color,vec3(.068,.032,.18),smoothstep(.67,.97,r));
           color+=vec3(.50,.64,.96)*pow(1.-max(0.,N.z),2.);
           color+=vec3(.32,.5,.92)*pow(max(0.,dot(N,normalize(vec3(.45,-.59,.37)))),38.);
           color+=vec3(1.5)*pow(max(0.,dot(N,normalize(vec3(-.54,.42,.61)))),540.);
           color+=vec3(1.5)*pow(max(0.,dot(N,normalize(vec3(-.42,.56,.58)))),125.);
           gl_FragColor=vec4(color,1.);
           #include <tonemapping_fragment>
           #include <encodings_fragment>
           #include <fog_fragment>
         }`
     });
     const sphere=add(new T.SphereGeometry(.11,32,20),lens,[0,y,0]);
     sphere.userData.dynamic=true;
     sphere.onBeforeRender=()=>{lens.uniforms.clock.value=G.time};
   }else{
     // The wand has a prismatic dart between three swept tines. The heavy
     // staff has two gilded flukes and a sunstone suspended in their opening.
     const neck=staff?.932:.313;
     rod(wood,hi,neck,.021,staff?.033:.014);
     rod(enamel,neck-.096,neck,.024,staff?.042:.026);
     collar(neck-.09,staff?.033:.022);
     collar(neck-.026,staff?.045:.027);
     if(staff){
       for(const side of [-1,1]){
         const points=[];
         for(let i=0;i<=30;i++){
           const a=i*.26,r=.022+.011*i/30;
           points.push([side*r*cos(a),.19+.022*i,side*r*sin(a)]);
         }
         path(side===1?gold:mat.grain,points,.0035,5);
       }
       for(const h of [.257,.705,.748])collar(h,h>.5?.034:.027);
       rod(brass,neck-.02,neck+.089,.045,.023);
       hoop(gold,y,.118,.012);
       hoop(brass,y,.113,.006,0,1.25);
       const wing=[[.015,.919],[.126,.975],[.194,1.074],[.202,1.18],[.168,1.272],[.09,1.326],
         [.126,1.222],[.142,1.129],[.113,1.047],[.032,1.003]];
       const channel=[[.053,.956],[.115,.989],[.18,1.079],[.187,1.176],[.155,1.258],[.123,1.288],
         [.155,1.205],[.16,1.125],[.123,1.037]];
       for(const side of [-1,1]){
         const mirror=pts=>pts.map(([x,h])=>[x*side,h]);
         plate(gold,mirror(wing),.048,0,.007);
         plate(enamel,mirror(channel),.053,0,.002);
         for(const face of [-1,1]){
           path(bright,mirror(wing.slice(0,6)).map(([x,h])=>[x,h,face*.018]),.006);
           gem(crystal,[.016,.032,.012],[side*.174,y,face*.026]);
         }
       }
       for(const face of [-1,1]){
         gem(enamel,[.034,.047,.024],[0,.967,face*.025]);
         gem(light,[.012,.029,.012],[0,.967,face*.044]);
       }
       gem(gold,[.02,.043,.021],[0,y+.123,0]);
     }else{
       for(const side of [-1,1]){
         const curl=[[.009,.106],[.017,.16],[.02,.218],[.024,.259],[.018,.291]];
         path(gold,curl.map(([x,h],i)=>[side*x*cos(i*.6),h,side*x*sin(i*.6)]),.003);
         gem(crystal,[.008,.021,.008],[0,.251,side*.024]);
       }
       for(let i=0;i<3;i++){
         const a=tau*i/3+.31;
         const wing=[[.012,.286],[.051,.338],[.076,.398],[.069,.451],[.047,.494]];
         const tine=wing.map(([r,h])=>[r*cos(a),h,r*sin(a)]);
         path(brass,tine,.01);
         path(bright,wing.map(([r,h])=>[(r+.008)*cos(a),h,(r+.008)*sin(a)]),.004);
         gem(gold,[.009,.027,.009],tine[4],[0,-a,.29]);
       }
       hoop(gold,.347,.055,.004,Math.PI/2);
     }
     // The cap, girdle and point have true flat-cut facets instead of smoothed
     // normals. Let the primary colour carry at game distance.
     const r=staff?.067:.043,h=staff?.102:.103;
     const cut=(m,start,end,base,top)=>{
       const g=new T.CylinderGeometry(top,base,end-start,6,1,true);
       const facets=g.toNonIndexed();facets.computeVertexNormals();g.dispose();
       add(facets,m,[0,y+(start+end)*.5,0],[0,.13,0]);
     };
     cut(crystal,-h,-.04,0,r*.74);
     cut(crystal,-.04,.03,r*.74,r);
     cut(light,.03,h,r,0);
     for(let i=0;i<3;i++){
       const a=tau*i/3+.13,x=sin(a)*r,z=cos(a)*r;
       path(light,[[x,y+.03,z],[x*.74,y-.04,z*.74],[0,y-h,0]],.0024,4);
     }
   }
   const aura=glowSprite(d.color,staff?.43:orb?.4:.26);
   aura.material.map=aura.material.map.clone();aura.material.map.needsUpdate=true;
   aura.material.opacity=.31;aura.position.y=y;aura.userData.dynamic=true;root.add(aura);
 }
 // Each forged head is drawn in its original weapon's frame. Rebase its
 // socket onto the chosen handle before merging the geometry for rendering.
 const seats={sword:.03,greatsword:.055,dagger:.02,spear:1.2,battleaxe:.40,
   execaxe:.47,mace:.348,warhammer:.56};
 const grips={
   hilt_1h:['sword',-.049],hilt_2h:['greatsword',-.026,-.17],dagger:['dagger',-.033],
   axe_1h:['axe',-.015],axe_2h:['execaxe',.108,-.099],
   spear_1h:['spear',-.015],spear_2h:['spear',-.012,.34]
 };
 function build(root,id){
   const d=ITEMS[id],item=SH.ITEMS[id],base=shape(id),metal=d.metal||item?.metal||'iron',mat=palette(metal);
   const assembly=item?.assembly?.kind==='weapon'?item.assembly:null;
   const handle=assembly?SH.ITEMS[assembly.handle].handle:item?.handle;
   const head=assembly?SH.ITEMS[assembly.head].head:item?.head;
   let offsetY=0;
   root.clear();
   root.name=d.name;
   root.userData={forge:id,shape:base,metal};
   function add(geometry,material,pos=[0,0,0],rotation=[0,0,0]){
      if(!geometry.attributes.normal)geometry.computeVertexNormals();
      const o=new T.Mesh(geometry,material);
      o.position.set(...pos);o.position.y+=offsetY;o.rotation.set(...rotation);root.add(o);
      return o
   }
   const cyl=(m,r1,r2,h,p,r,n=12)=>add(new T.CylinderGeometry(r1,r2,h,n),m,p,r);
   const box=(m,size,p,r)=>add(new T.BoxGeometry(...size),m,p,r);
   function gem(m,size,p,r){
      const g=add(new T.IcosahedronGeometry(1,0),m,p,r);g.scale.set(...size);return g
   }
   function path(m,points,radius,sides=6){
      const pts=points.map(p=>new T.Vector3(...p));
      const line=pts.length===2?new T.LineCurve3(...pts):new T.CatmullRomCurve3(pts);
      const steps=pts.length===2?1:Math.max(5,Math.ceil((pts.length-1)*(pts.length>12?1:2.4)));
      return add(new T.TubeGeometry(line,steps,radius,sides,false),m)
   }
   function plate(m,points,depth,z=0,b=0){
      const outline=new T.Shape(points.map(p=>new T.Vector2(...p)));
      const bevel=Math.min(depth*.425,b);
      const g=new T.ExtrudeGeometry(outline,{depth:depth-2*bevel,steps:1,
        bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
      return add(g.translate(0,0,z-depth/2+bevel),m)
   }
   function grip(lo,hi,radius,body=mat.leather,cord=mat.wrap){
      const len=hi-lo,rounds=Math.max(3,Math.round(len/(radius*1.17))),pts=[];
      cyl(body,radius,radius,len,[0,(hi+lo)*.5,0],undefined,12);
      for(let j=0;j<=rounds*11;j++){
        const a=tau*j/11;
        pts.push([cos(a)*radius,lo+len*j/(11*rounds),sin(a)*radius])
      }
      path(cord,pts,radius*.108,5)
   }
   const ctx={root,id,base,d,T,metal,mat,add,cyl,box,gem,path,plate,grip};
   if(handle||head){
     const meta=root.userData;
     if(handle){
       const [profile,rightHand,leftHand]=grips[handle],size=SH.HANDLES[handle];
       Object.assign(meta,{handle,rightHand,leftHand});
       const make=blades.has(profile)?PlayBlades:PlayHafts;
       make({...ctx,base:profile,part:'handle',size});
     }
     if(head){
       const profile=head==='battleaxe'?'axe':head,socket=handle?SH.HANDLES[handle].socket:0;
       meta.head=head;meta.tip=socket+SH.HEADS[head].length;
       offsetY=socket-seats[head];
       const make=blades.has(profile)?PlayBlades:PlayHafts;
       make({...ctx,base:profile,part:'head'});
       if(!handle){
         // A loose blade shows the tang that disappears into the grip.
         offsetY=0;
         if(blades.has(profile))box(mat.shade,[.019,.082,.009],[0,-.039,0]);
       }
     }
   }else{
     const make=['wand','staff','crystal_ball'].includes(base)?focus:blades.has(base)?PlayBlades:/^wand_|^shield_|^torch$/.test(base)?PlayArcana:
       ['bow','xbow','gun'].includes(d.wtype)?PlayRanged:PlayHafts;
     make(ctx)
   }
   if(!root.children.length)throw Error('Missing weapon shape '+id);
   Celestial.merge(root);
   root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
   return root
 }
 return {build,shape}
})();
