'use strict';
// End-to-end regression: the fully patched local game and a real WebSocket.
// The ephemeral test world does not open, read or write the player's saves.
const assert=require('node:assert/strict');
const net=require('node:net');
const WS=require('../node_modules/ws');
const local=require('../Local/Races/server.cjs');
const S=local.shared();
const account='SunderMigrationTest001', fresh='SunderMigrationTest002';
const pass='local-test-pass';
const names=Array.from({length:8},(_,i)=>'Archive '+(i+1));
const failures=[];
const reserve=net.createServer();
reserve.listen(0,'127.0.0.1',()=>{
  const {port}=reserve.address();
  reserve.close(()=>{
    const game=local.load().start({seed:6244,port:{host:'127.0.0.1',port},adminCode:pass,
      log(...args) { if (/error/i.test(args.join(' '))) {console.error(...args);failures.push(args);} },
      onListening(){run(game,port).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>game.stop());}
    });
  });
});
async function run(game,port) {
  const w=game.world;
  w.accounts={[account]: names.slice(),[fresh]:names.slice().map(n=>n+'b')};
  w.progress={};
  for (const name of Object.values(w.accounts).flat()) {
    w.progress[name]={lvl:4, xp:5, attrs:{}, race:'human', cls:'fighter', cards:['bulwark','bulwark','bloodthirst'],draws:2,pts:3};
    w.profiles[name]={inv:[{id:'silver_coin',n:23},{id:'card_marathon',n:99},
      {id:'card_zeal',n:7},{id:'card_marathon',n:13},{id:'card_bulwark',n:2}],equip:{}};
  }
  const connect=async acct=>{
    const ws=new WS('ws://127.0.0.1:'+port);
    await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject);});
    function request(m,type,filter=()=>true){
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{ws.removeListener('message',on);reject(Error('Timed out waiting for '+type+' after '+m.t+'/'+m.op));},5000);
        function on(data){
          const msg=JSON.parse(data);
          if(msg.t===type&&filter(msg)){clearTimeout(timer);ws.removeListener('message',on);resolve(msg);}
        }
        ws.on('message',on);
        ws.send(JSON.stringify(m));
      });
    }
    return {ws,request,list:await request({t:'hello',acct,protocol:S.PROTOCOL},'chars')};
  };
  const {request,list,ws}=await connect(account);
  assert.equal(list.max,1);
  assert(list.choose);
  assert.equal(list.list.length,8);
  const name=names[3];
  const blocked=await request({t:'play',name},'chars');
  assert(blocked.err);
  const chosen=await request({t:'chooseHero',name},'chars');
  assert.equal(chosen.list.length,1);
  assert.equal(chosen.list[0].name,name);
  assert.equal(w.accounts[account].length,8);
  assert.equal(names.filter(key=>w.progress[key].retired).length,7);
  assert.equal(w.profiles[names[0]].inv[0].n,23);
  const refused=await request({t:'create',name:'Extra',race:'elf',cls:'rogue'},'chars');
  assert(refused.err);
  const play=await request({t:'play',name},'prog');
  assert.equal(play.packs,2);
  assert.deepEqual(play.cards,['bulwark']);
  const hero=[...w.chars.values()].find(c=>c.name===name);
  const count=id=>game._debug.invCount(hero,id);
  function collection(actor) {
    const stacks=actor.inv.filter(item=>item?.id==='card_stack');
    assert.equal(stacks.length,1);
    assert(!actor.inv.some(item=>item&&S.ITEMS[item.id]?.card));
    const contents={};
    for(const item of stacks[0].inv){
      assert(S.ITEMS[item.id]?.card);
      assert(!(item.id in contents),'No duplicate rows within Loose Cards');
      contents[item.id]=item.n;
    }
    return contents;
  }
  const migrated={card_marathon:112,card_zeal:7,card_bulwark:3,card_bloodthirst:1};
  assert.deepEqual(collection(hero),migrated);
  assert.equal(hero.inv.filter(Boolean).length,3,'Coin, sealed packs and a single collection');
  assert.equal(hero.inv[0].id,'silver_coin');
  assert.equal(hero.inv[1].id,'card_stack','Migration retains the first occupied card position');
  assert.equal(count('card_bloodthirst'),1);
  assert.equal(count('card_bulwark'),3);
  assert.equal(count('silver_coin'),23);
  await request({t:'cmd',text:pass},'con');
  const bumped=await request({t:'cmd',text:'levelup 6'},'prog',p=>p.lvl===10);
  assert.equal(bumped.packs,8);
  assert.equal(bumped.pts,9);
  assert.equal(count('card_pack'),8);
  const action=(op,rest={})=>request({t:'lvl',op,...rest},'prog');
  const {pack}=await action('packOpen');
  assert.equal(pack.ids.length,5);
  assert.equal(count('card_pack'),7);
  for (const i of [2,0,3,1,4]) await action('packFlip',{i,token:pack.token});
  const claimed=await action('packClaim',{token:pack.token});
  assert.equal(claimed.pack,null);
  const expected={...migrated};
  for(const id of pack.ids)expected['card_'+id]=(expected['card_'+id]||0)+1;
  assert.deepEqual(collection(hero),expected);
  const swapped=await action('deckSwap',{id:'bloodthirst',out:'bulwark'});
  assert.deepEqual(swapped.cards,['bloodthirst']);
  assert(swapped.mods.leech>=.08);
  const removed=await action('deckRemove',{id:'bloodthirst'});
  assert.deepEqual(removed.cards,[]);
  const added=await action('deckAdd',{id:'bulwark'});
  assert.deepEqual(added.cards,['bulwark']);
  assert.deepEqual(collection(hero),expected,'Swap, remove and re-add conserve every loose card');
  const capped=await request({t:'cmd',text:'levelup 100'},'prog',p=>p.lvl===60);
  assert.equal(capped.packs,57);
  assert.equal(capped.pts,59);
  const bank=[...w.chars.values()].find(q=>q.vendor==='town');
  assert(bank);
  hero.shopId=bank.id;
  hero.x=bank.x;hero.z=bank.z;
  const savedCards=await request({t:'shop',id:bank.id,op:'vaultDeposit',item:'card_marathon'},'shop');
  const row=savedCards.vault.find(q=>q.id==='card_marathon');
  assert.equal(row.have,expected.card_marathon-1);
  assert.equal(row.stored,1);
  assert(!savedCards.vault.some(q=>q.id==='card_stack'||q.id==='card_pack'));
  expected.card_marathon--;
  for (const prefix of ['book_','scroll_']) {
    const item=Object.keys(S.ITEMS).find(id=>id.startsWith(prefix));
    assert(item);
    assert.equal(game._debug.invAdd(hero,item,2),0);
    const saved=await request({t:'shop',id:bank.id,op:'vaultDeposit',item,all:true},'shop');
    assert.equal(saved.vault.find(q=>q.id===item).stored,2);
    assert.equal(count(item),0);
    await request({t:'shop',id:bank.id,op:'vaultWithdraw',item,all:true},'shop');
    assert.equal(count(item),2);
    hero.inv=hero.inv.map(q=>q?.id===item?null:q);
  }
  const pack2=(await action('packOpen')).pack;
  await action('packFlip',{i:3,token:pack2.token});
  await request({t:'tosel'},'chars');
  assert.deepEqual(collection(w.profiles[name]),expected,'Profile preserves the nested collection');
  const rejoined=await request({t:'play',name},'prog');
  assert.equal(rejoined.lvl,60);
  assert.deepEqual(rejoined.pack.ids,pack2.ids);
  assert.deepEqual(rejoined.pack.up,[3]);
  assert.equal(rejoined.packs,56);
  assert.deepEqual(rejoined.cards,['bulwark']);
  const again=[...w.chars.values()].find(c=>c.name===name);
  assert.deepEqual(collection(again),expected,'Existing stack survives migration on the next login');
  assert.equal(again.prog.cardBank.card_marathon,1);
  assert.equal(game._debug.invCount(again,'card_pack'),56);
  for(const i of [0,1,2,4])await action('packFlip',{i,token:pack2.token});
  const after=await action('packClaim',{token:pack2.token});
  assert.equal(after.pack,null);
  for(const id of pack2.ids)expected['card_'+id]=(expected['card_'+id]||0)+1;
  assert.deepEqual(collection(again),expected);
  ws.close();
  const clean=await connect(fresh);
  const choice=await clean.request({t:'chooseHero',fresh:true},'chars');
  assert.equal(choice.list.length,0);
  const created=await clean.request({t:'create',name:'FreshHero',race:'gorgon',cls:'mage'},'chars');
  assert.equal(created.list.length,1);
  assert.equal(created.list[0].race,'gorgon');
  const newProg=await clean.request({t:'play',name:'FreshHero'},'prog');
  assert.equal(newProg.packs,0);
  assert.equal(newProg.lvl,1);
  clean.ws.close();
  assert.deepEqual(failures,[]);
  console.log('Integrated WebSocket passed: 7 archives, new hero, level 4 to 60, migrated loose cards, swaps, banked cards, books and scrolls, reconnect during reveal.');
}
