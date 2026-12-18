'use strict';

// Offers refer to physical slots for ordinary items and to a single card type
// for loose cards. Recheck both offers before taking anything from either bag.
function tradeLayer() {
  function tradeSync(t) {
    const rows = name => t.off[name].map(({idx,id,n}) => ({idx,id,n}));
    for (const name of [t.a,t.b]) {
      const other = name===t.a ? t.b : t.a, me = playerNamed(name);
      if (me) send(me.client,{t:'trade',with:other,mine:rows(name),theirs:rows(other),
        okMine:t.ok[name],okTheirs:t.ok[other],revision:t.revision||0});
    }
  }
  function tradeClose(t, why) {
    for(const name of [t.a,t.b]){
      trades.delete(name);
      sendTo(name,{t:'trade',closed:1,why});
    }
  }
  function tradeOp(c,m) {
    const t = trades.get(c.name);
    if (!t) return;
    const A=playerNamed(t.a),B=playerNamed(t.b);
    if (m.op==='cancel' || !A || !B || !A.alive || !B.alive)
      return tradeClose(t,c.name+' cancelled the trade.');
    if (Math.hypot(A.x-B.x,A.z-B.z)>10)
      return tradeClose(t,'You are too far apart.');
    const valid = person => t.off[person.name].every(row => row.idx===undefined
      ? invCount(person,row.id)===row.available
      : JSON.stringify(person.inv[row.idx])===row.before);
    if (!valid(A)||!valid(B)) return tradeClose(t,'An offered item changed. Nothing was traded.');
    if (m.op==='offer') {
      const list=t.off[c.name];
      if (m.item!==undefined) {
        const id=m.item;
        if (!S.cardRules.isLoose(id)) return;
        const available=invCount(c,id);
        if (!Number.isSafeInteger(available)||available<=0) return;
        if (m.all===true&&m.available!==undefined&&available!==m.available)
          return tradeClose(t,'Your card count changed. Nothing was traded.');
        const n=m.all===true?available:1;
        const k=list.findIndex(q=>q.idx===undefined&&q.id===id);
        if (k<0) list.push({id,n,available});
        else if (list[k].n===n) list.splice(k,1);
        else list[k].n=n;
      } else {
        const idx=m.idx;
        if (!Number.isInteger(idx)||idx<0||idx>=c.inv.length) return;
        const q=c.inv[idx];
        if (!q||q.id==='card_stack'||S.cardRules.isLoose(q.id)) return;
        if (q.inv?.some(row=>collection(row)||looseCard(row?.id)))
          return c.msg('Remove loose cards from this backpack before trading it.','info','card');
        const k=list.findIndex(row=>row.idx===idx);
        if (k>=0) list.splice(k,1);
        else list.push({idx,id:q.id,n:q.n,before:JSON.stringify(q)});
      }
      t.revision=(t.revision||0)+1;
      t.ok[t.a]=t.ok[t.b]=false;
      return tradeSync(t);
    }
    if (m.op!=='accept') return;
    if (m.revision!==undefined&&m.revision!==(t.revision||0)) return tradeSync(t);
    t.ok[c.name]=true;
    if (!t.ok[t.a]||!t.ok[t.b]) return tradeSync(t);
    // Both parties must have room after their offered items have left. The
    // original bags remain untouched when even one item would overflow.
    const left=cardPreview(A),right=cardPreview(B);
    const take=(bag,rows)=>rows.map(({id,n,idx})=>{
      if(idx===undefined){invTake(bag,id,n);return {id,n};}
      const item=bag.inv[idx];bag.inv[idx]=null;return item;
    });
    const fromA=take(left,t.off[t.a]),fromB=take(right,t.off[t.b]);
    if (fromA.some(q=>invPut(right,q))||fromB.some(q=>invPut(left,q))) {
      t.ok[t.a]=t.ok[t.b]=false;
      tradeSync(t);
      for(const who of [A,B])who.msg('Not enough room in one of the bags. Nothing was traded.','bad');
      return;
    }
    cardCommit(A,left);cardCommit(B,right);
    tradeClose(t,'Trade complete.');
    A.msg('Traded with '+B.name+'.','good');B.msg('Traded with '+A.name+'.','good');
  }
}

module.exports=function patch(source){
  const first=source.indexOf('  function tradeSync(t) {');
  const end=source.indexOf('  function partySync() {',first);
  if(first<0||end<0||end-first>4500)throw Error('Review card trading integration');
  const layer=tradeLayer.toString();
  return source.slice(0,first)+layer.slice(layer.indexOf('{')+1,layer.lastIndexOf('}'))+source.slice(end);
};
