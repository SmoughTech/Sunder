'use strict';
window.Creatures=(()=>{
 const roster=[
  {id:'arachnid',name:'Arachnid',description:'A copper-kneed tarantula with eight walking legs and a silk snare.',category:'HD'},
  {id:'gorgon',name:'Gorgon',description:'A serpent queen with a living crown and a petrifying gaze.',category:'HD'}
 ];
 const labels={
  arachnid:[['Idle',4.7],['Stalk',1.12],['Scuttle',.56],['Leap',1.53],['Bite',1.22],['Threat',2.88],['Weave',3.31],['Signal',2.91]],
  gorgon:[['Idle',5.6],['Slither',1.99],['Surge',1.03],['Spring',1.99],['Strike',1.44],['Guard',2.7],['Gaze',3.6],['Beckon',3.51]]
 };
 const data={};
 for(const {id} of roster){
  data[id]={};
  LabMotion.clips.forEach(({id:clip},i)=>{
    const [name,seconds]=labels[id][i];
    data[id][clip]={id:clip,name,seconds}
  })
 }
 function info(id,clip){
  const spec=id==='rat-king'?LabKing.clips[clip]:data[id]?.[clip]||LabMotion.clips.find(x=>x.id===clip);
  if(spec&&(clip==='walk'||clip==='run')&&id?.endsWith('-hd')){
    const seconds=window.StudioGait?.seconds?.(id,clip);
    if(seconds)return {...spec,seconds}
  }
  return spec
 }
 const signs={
  arachnid:'M9 10Q6 7 6 4L3 3M8 12 4 9 1 10M8 14 4 15 2 18M10 16 7 19 7 22M15 10Q18 7 18 4L21 3M16 12 20 9 23 10M16 14 20 15 22 18M14 16 17 19 17 22M12 7C7 7 7 16 12 17C17 16 17 7 12 7ZM10 7Q12 2 14 7',
  gorgon:'M15 6Q9 3 9 9C9 12 15 12 15 16C15 20 3 20 4 16C5 13 19 13 20 17C21 22 10 22 6 21M12 4Q18 1 18 7L14 7M19 7 22 9',
  trail:'M18 3C4 2 3 8 12 11S19 19 5 21M15 1 19 3 15 6',
  walk:'M5 4Q9 3 11 7L9 12 6 12 4 8ZM6 15 9 15M14 10Q19 8 20 13L18 18H15L13 14ZM15 21H18',
  run:'M2 7H10M1 12H7M2 17H10M11 12H22L17 6M22 12 17 18',
  attack:'M3 4Q12 8 21 4L19 12 15 20 14 9 10 9 9 20 5 12Z',
  guard:'M12 2Q17 5 21 5L20 13Q19 18 12 22Q5 18 4 13L3 5Q7 5 12 2ZM12 7V15M8 11H16',
  wave:'M4 19Q8 14 6 8M9 21Q13 15 11 5M14 22Q19 18 17 7M16 2Q21 2 22 7',
  jump:'M3 19C3 -2 21 -2 21 19M16 15 21 20 23 14M1 22H7',
  silk:'M12 1V23M1 12H23M4 4 20 20M4 20 20 4M12 4 18 6 20 12 18 18 12 20 6 18 4 12 6 6ZM12 8 16 12 12 16 8 12Z',
  gaze:'M2 12Q12 -1 22 12Q12 25 2 12ZM12 8Q16 12 12 16Q8 12 12 8ZM12 1V4M5 4 6 6M19 4 18 6'
 };
 function icon(id,clip){
  const shape=signs[clip==='idle'?id:clip==='walk'&&id==='gorgon'?'trail':clip==='cast'?id==='gorgon'?'gaze':'silk':clip];
  return '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.55"><path d="'+shape+'"/></svg>'
 }
 return {info,roster,icon}
})();
