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
 // Focuses are held along +Y, with the staff grip spanning both hand targets.
 // The open rings leave a silhouette around the stone at overhead camera angles.
 function focus({root,id,d,T,mat,add,cyl,gem,path,grip}){
   const {paint,brass,gold,leather,bone,edge}=mat;
   const staff=id==='staff', orb=id==='crystal_ball';
   const ink=paint(0x2b1c38,.4,.22), wood=paint(0x532e23,.67,.12);
   const enamel=paint(orb?0x573095:staff?0x893429:0x125457,.25,.45);
   const crystal=paint(d.color,.14,.28,d.color,.56), highlight=paint(0xfff4d3,.15,.22,d.color,.85);
   const rod=(m,lo,hi,a,b=a,n=12)=>cyl(m,b,a,hi-lo,[0,(hi+lo)*.5,0],undefined,n);
   const hoop=(m,y,r,w,tilt=0,turn=0)=>add(new T.TorusGeometry(r,w,6,32),m,[0,y,0],[tilt,turn,0]);
   const lo=staff?-.43:-.112,hi=staff?.775:orb?.083:.286;
   rod(wood,lo,hi,staff?.021:.016,staff?.027:.011);
   const h=staff?.162:.062;
   grip(-h-.01,h,.022,leather,staff?mat.wrap:enamel);
   for(const y of [-h-.017,h+.007,lo+.012]){
     rod(brass,y-.01,y+.01,.025);
     rod(gold,y-.004,y+.004,.026);
   }
   gem(enamel,[.022,.036,.022],[0,lo-.014,0]);
   if(staff){
     for(const side of [-1,1]){
       const points=[];
       for(let i=0;i<=24;i++){
         const a=.19*i,r=.024+.003*i/24;
         points.push([side*r*cos(a),.18+.022*i,side*r*sin(a)]);
       }
       path(side===1?gold:mat.grain,points,.003,5);
     }
     rod(ink,.68,.75,.031,.041);
     for(const y of [.698,.716,.734])rod(gold,y,y+.006,.041);
     for(const y of [-.37,-.352,-.24,.21,.23])rod(brass,y,y+.009,.025);
   }
   const y=hi+(orb?.121:staff?.139:.067);
   if(orb){
     rod(brass,hi,hi+.035,.026,.084);rod(ink,hi+.027,hi+.041,.073,.093);
     rod(gold,hi+.035,hi+.044,.096);
     add(new T.SphereGeometry(.096,24,18),crystal,[0,y,0]);
     hoop(gold,y,.109,.006,1.19,0);hoop(brass,y,.118,.004,-.55,1.04);
     hoop(edge,y,.107,.002,1.44,0);
     for(let i=0;i<6;i++){
       const a=i*tau/6;
       gem(i%2?highlight:gold,[.012,.013,.011],[.109*cos(a),y+.109*sin(a)*cos(1.19),.109*sin(a)*sin(1.19)]);
     }
     gem(highlight,[.019,.012,.01],[-.035,y+.058,.067]);
   }else{
     const radius=staff?.125:.057;
     rod(brass,hi-.03,hi+.022,radius*.32,radius*.25);
     rod(gold,hi-.008,hi+.004,radius*.36);
     hoop(gold,y,radius,staff?.01:.005);
     hoop(enamel,y,radius*.87,staff?.007:.003);
     hoop(brass,y,radius*.83,staff?.005:.003,0,1.09);
     const shard=add(new T.OctahedronGeometry(1),crystal,[0,y,0],[0,.44,0]);
     shard.scale.set(radius*.43,radius*.81,radius*.43);
     for(const side of [-1,1]){
       const wing=[[.15,-1.08],[.73,-.77],[1.13,-.22],[1.17,.4],[.92,.95],[.52,1.26]];
       path(staff?bone:brass,wing.map(([x,h])=>[side*x*radius,y+h*radius,0]),staff?.01:.004);
       gem(staff?enamel:highlight,[radius*.17,radius*.25,radius*.18],[side*radius,y,0]);
     }
     gem(gold,[radius*.12,radius*.26,radius*.1],[0,y+radius,0]);
   }
   const aura=glowSprite(d.color,staff?.45:orb?.36:.21);
   aura.material.map=aura.material.map.clone();aura.material.map.needsUpdate=true;
   aura.material.opacity=.34;aura.position.y=y;aura.userData.dynamic=true;root.add(aura);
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
