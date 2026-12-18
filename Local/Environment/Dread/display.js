// Material masks exist only while the gameplay camera is drawing.
// Other cameras, menus, shadow snapshots and previews retain their own models.
(()=>{
  const pipeline=DreadStage;
  let running=false,shown=false,wasOn=false;
  const render=renderer.render;
  renderer.render=function(world,view){
    if(running||world!==scene||view!==camera)return render.apply(this,arguments);
    const on=settings.enabled&&pipeline.flags.enabled&&G.player&&Net.chars;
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
  const attach=()=>{
    const wild=panel.querySelector('[name="wildlife"]');
    if(!wild||shown)return;
    const grid=wild.closest('label')?.parentElement;
    if(!grid)return;
    const label=document.createElement('label'),check=document.createElement('input'),key=document.createElement('small');
    check.id='local-monsters';check.type='checkbox';check.name='monsters';check.checked=pipeline.flags.enabled;
    check.style.accentColor='#ebcc8b';
    label.style.cssText='display:flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;white-space:nowrap;grid-column:span 2';
    key.textContent='Alt + M';key.style.color='var(--dim)';
    label.title='Compare nearby monsters with their original models in Enhanced environment mode';
    label.append(check,document.createTextNode('Monsters'),key);
    check.onchange=()=>enable(check.checked);
    select.style.width='136px';
    check.style.margin='0';
    label.style.fontSize='12px';
    select.parentNode.appendChild(label);shown=true
  };
  window.addEventListener('keydown',e=>{
    if(!e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.code!=='KeyM'||e.target?.isContentEditable||
      /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return;
    e.preventDefault();e.stopImmediatePropagation();
    enable(!pipeline.flags.enabled)
  },true);
  attach();
  if(!shown)window.addEventListener('DOMContentLoaded',attach,{once:true});
  const enable=on=>{pipeline.enable(on);if(!on)DreadCamps.reset()};
  globalThis.PlayMonsters=Object.freeze({enable,status:()=>({...pipeline.status(),bosses:DreadCamps.status()}),
    reset:()=>{pipeline.reset();DreadCamps.reset()}});

})();
