// Dress NPCs for the gameplay camera. Preview scenes have their own rigs.
(()=>{
  const pipeline=DreadStage;
  let running=false,wasOn=false;
  const render=renderer.render;
  renderer.render=function(world,view){
    if(running||world!==scene||view!==camera)return render.apply(this,arguments);
    const on=pipeline.flags.enabled&&G.player&&Net.chars;
    if(!on){
      if(wasOn){pipeline.reset();DreadCamps.reset();wasOn=false}
      return render.apply(this,arguments)
    }
    running=wasOn=true;
    try{
      try{pipeline.begin();DreadCamps.begin()}catch(e){DreadCamps.finish();pipeline.finish();pipeline.issue(null,e);pipeline.flags.enabled=false}
      return render.apply(this,arguments)
    }finally{
      DreadCamps.finish();pipeline.finish();running=false
    }
  };
  globalThis.PlayMonsters=Object.freeze({owns:pipeline.owns,status:()=>({...pipeline.status(),bosses:DreadCamps.status()}),
    reset:()=>{pipeline.reset();DreadCamps.reset()}});

})();
