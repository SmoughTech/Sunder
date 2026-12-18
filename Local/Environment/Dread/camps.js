// Bosses use native pivots rather than the hit-effect joints, several of
// which intentionally coincide. Keep the actual server pose and roll-over.
const DreadCamps=(()=>{
  const factory={
    minotaur:typeof DreadBull==='undefined'?null:DreadBull,
    treant:typeof DreadTreant==='undefined'?null:DreadTreant,
    giant:typeof DreadGiant==='undefined'?null:DreadGiant,
    centaur:typeof DreadWarlord==='undefined'?null:DreadWarlord,
    eye:typeof DreadEye==='undefined'?null:DreadEye,
    king_crab:typeof DreadCrab==='undefined'?null:DreadCrab
  };
  const rigs=new Map(),failed=new WeakSet(),masks=[],drawn=[];
  const state={active:0,errors:0,models:Object.keys(factory).filter(k=>!!factory[k])};
  let stamp=0,last=null;
  function hide(o){for(const g of o.groups)g.visible=false}
  function release(o){
    rigs.delete(o.b);hide(o);
    for(const g of o.groups)if(g.parent)g.parent.remove(g);
    try{o.art.dispose()}catch(e){state.errors++;console.warn('Boss cleanup',e)}
  }
  function finish(){
    while(masks.length){
      const layer=masks.pop(),node=masks.pop();node.layers.mask=layer
    }
    for(const o of drawn)hide(o);
    drawn.length=0
  }
  function reset(){
    finish();for(const o of rigs.values())release(o);
    state.active=0;last=null
  }
  function make(b){
    const attach=b.sp==='king_crab'?b.root:b.sp==='eye'?b.eyeG:b.body;
    const groups=[],stock=[];
    let art;
    function collect(node){
      if(node.userData?.dread===true){groups.push(node);return}
      if(node.isMesh)stock.push(node);
      if(node.children)for(const child of node.children)collect(child)
    }
    try{
      art=factory[b.sp].make(b);
      if(art.root){
        art.root.userData.dread=true;
        if(!art.root.parent)attach.add(art.root)
      }
      collect(attach);
      if(!groups.length||!stock.length)throw Error('Unknown boss hierarchy');
    }catch(e){
      groups.length=0;collect(attach);
      for(const node of groups)if(node.parent)node.parent.remove(node);
      art?.dispose?.();throw e
    }
    const o={b,groups,stock,art,last:null,high:Math.max(1,b.hp||0),serial:stamp};
    hide(o);rigs.set(b,o);return o
  }
  function begin(){
    const t=G.time;
    if(!Number.isFinite(t))return;
    if(t<last)reset();
    last=t;stamp++;state.active=0;
    for(const entry of Net.chars.values()){
      const b=entry?.c;
      if(!b||entry.asleep||(!b.monster&&b.sp!=='king_crab')||!Object.prototype.hasOwnProperty.call(factory,b.sp)||
        !factory[b.sp]||failed.has(b)||b.hiddenFx||b.fow||b.gone||!b.root?.visible||b.root.parent!==scene)continue;
      const d=Math.hypot(b.pos.x-G.camTarget.x,b.pos.z-G.camTarget.z);
      let o=rigs.get(b);
      if(d>(o?61:54))continue;
      try{
        if(!o)o=make(b);
        o.serial=stamp;
        const dt=o.last===null?0:Math.min(.1,Math.max(0,t-o.last));
        for(const g of o.groups)g.visible=true;
        if(o.last===null||dt>=(d<24?.000001:.041)){
          const hp=Number.isFinite(entry.hp)?entry.hp:Number.isFinite(b.hp)?b.hp:100;
          o.high=Math.max(o.high,hp,100);
          o.art.update(t,dt,Math.max(0,Math.min(1,1-hp/o.high)));o.last=t
        }
        drawn.push(o);
        for(const node of o.stock){
          masks.push(node,node.layers.mask);node.layers.mask=0
        }
        state.active++
      }catch(e){
        if(o)release(o);
        failed.add(b);state.errors++;console.warn('Original boss retained',b.sp,e)
      }
    }
    for(const o of rigs.values())if(o.serial!==stamp)release(o)
  }
  return {begin,finish,reset,status:()=>({...state,models:state.models.slice()})}
})();
