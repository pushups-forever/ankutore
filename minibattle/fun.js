// このゲームだけの遊び: でかさ、おもしろアイテム、ハプニング、レベルとミッション。
// index.html の本体と同じ場所の変数や関数（you, bots, peers, mesh など）を使う。

// ================= でかさ =================
// 倒すとでかくなる。でかいほど打たれ強く、着地で地面をゆらせるが、当たりやすくて入口を通れない。やられると元にもどる。
const BIG=2.4,KING=1.55;
let gMul=1,spMul=1,kingE=null,kingN='',stompT=0;
const szOf=e=>e.sz||1;
function sizeGoal(e){
  let t=(e.base||1)+(e.pudT>0?.7:0);
  if(EV.on&&EV.k===4)t=t>1.15?.6:2; // でかチビ逆転
  if(e.tinyT>0)t=.5;
  return clamp(t,.5,2.6);
}
function stepSize(e,dt){
  e.pudT=Math.max(0,(e.pudT||0)-dt);e.tinyT=Math.max(0,(e.tinyT||0)-dt);e.slipT=Math.max(0,(e.slipT||0)-dt);
  e.sz=szOf(e)+(sizeGoal(e)-szOf(e))*Math.min(1,dt*7);
}
const resetSize=e=>{e.base=1;e.sz=1;e.pudT=e.tinyT=e.slipT=e.boxT=0;};
const armor=e=>Math.pow(szOf(e),1.3); // でかいほどダメージが小さくなる
function grow(e,a){e.base=Math.min(BIG,(e.base||1)+a);puff(V(e.x,e.y+1.2*szOf(e),e.z),0xffd23f,10,3,.09,.6);if(e===you)fsnd.grow();}
// 倒した相手が王様だったら一気にでかくなる
function growFrom(e,foe){const k=foe&&szOf(foe)>=KING;grow(e,k?.6:.22);return k;}
const crown=new THREE.Group();
function stepKing(t){
  let b=null;for(const e of[...(you.alive&&!you.air?[you]:[]),...bots,...act().filter(p=>p.alive&&!p.air)])if(szOf(e)>=KING&&(!b||szOf(e)>szOf(b)+(b===kingE?.12:0)))b=e;
  const n=b?(b===you?myName():b.name):'';
  if(n!==kingN){kingN=n;if(b){feed(b===you?'きみが でか王だ！':`${n} が でか王になった！ 倒すと一気にでかくなれる`,b===you);if(b===you){track('king');fsnd.king();}}}
  kingE=b;crown.visible=!!b&&!b.boxT&&!b.bx&&state==='play';if(b){const s=szOf(b);crown.position.set(b.x,b.y+(b===you?2.25:2.75)*s+Math.sin(t*3)*.06,b.z);crown.rotation.y=t*1.5;crown.scale.setScalar(.8*s);}
}
// でかい人が着地すると、まわりの地面がゆれる
function stomp(v){
  if(you.sz<1.45||v>-6||stompT>0)return;stompT=.6;const r=2.2*you.sz,d={k:2,x:you.x,y:you.y,z:you.z,r,d:Math.round(15*you.sz)};
  blast(d,'me');send('bm',net_(d));
}

// ================= アイテム =================
const ITEMS=[
  {e:'🐔',n:'ニワトリ爆弾',d:'敵を追いかけて ばくはつする'},
  {e:'🍌',n:'バナナ',d:'ふんだ人は すべってころぶ'},
  {e:'📦',n:'木箱に変身',d:'12秒かくれる。撃つと元にもどる'},
  {e:'🐭',n:'ちび玉',d:'当たると ちびになる'},
  {e:'🍮',n:'でかプリン',d:'12秒でかくなって 体力も回復'},
  {e:'🔀',n:'いれかえ',d:'ねらった敵と 場所を入れかえる'},
  {e:'🎪',n:'トランポリン',d:'のると 空まで飛べる'}];
let item=-1,things=[],thingId=0;
const net_=d=>Object.fromEntries(Object.entries(d).map(([k,v])=>[k,typeof v==='number'?Math.round(v*100)/100:v]));
function giveItem(k){item=Number.isInteger(k)?k:Math.random()*ITEMS.length|0;itemUI();}
function itemUI(){const b=$('item'),i=ITEMS[item];b.innerHTML=i?`<span>${i.e}</span><em>${i.n}</em>`:'<span class="no">?</span><em>なし</em>';b.classList.toggle('has',!!i);b.setAttribute('aria-label',i?i.n+'を使う':'アイテムなし');if(i)restart(b.firstChild);}
function useItem(){
  if(state!=='play'||!you.alive||you.air||you.slipT>0)return;if(item<0){say('アイテムがない。チェストか、敵を倒すともらえる');snd.empty();return;}
  const k=item,fx_=Math.sin(you.yaw),fz=Math.cos(you.yaw),id=++thingId,s=you.sz;
  if(k===5){const e=swapTarget();if(!e){say('ねらった方向に 敵がいない');snd.empty();return;}swapWith(e);}
  else if(k===2){you.boxT=12;say('木箱に変身！ じっとしていれば ばれない',2.5);puff(V(you.x,you.y+.8,you.z),0xb98a4e,14,3,.1,.5);snd.wall();}
  else if(k===4){you.pudT=12;you.hp=Math.min(100,you.hp+50);fsnd.grow();puff(V(you.x,you.y+1,you.z),0xffe066,16,3,.1,.6);}
  else{
    const d=k===0?{x:you.x+fx_*s,y:you.y+.4,z:you.z+fz*s,vx:fx_*7,vy:4,vz:fz*7}
      :k===3?(()=>{const p=V(you.x,you.y+1.5*s,you.z).addScaledVector(dir,.6*s);return{x:p.x,y:p.y,z:p.z,vx:dir.x*24,vy:dir.y*24+3,vz:dir.z*24};})()
      :k===1?{x:you.x-fx_*.9*s,y:you.y,z:you.z-fz*.9*s,vx:-fx_*3.5,vy:4,vz:-fz*3.5}
      :{x:you.x+fx_*2.4*s,y:you.y,z:you.z+fz*2.4*s,vx:0,vy:0,vz:0};
    if(k===4||k===6)d.y=floorAt({x:d.x,y:you.y+.5,z:d.z,sz:1});
    const n=k===1?3:1;for(let i=0;i<n;i++){const q={...d,k,i:id*4+i};if(n>1){const a=(i-1)*.7,c=Math.cos(a),z=Math.sin(a);q.vx=d.vx*c-d.vz*z;q.vz=d.vx*z+d.vz*c;}addThing(q,'me');send('it',net_(q));}
    if(k===0)fsnd.cluck();else if(k===6)fsnd.boing();else snd.jump();
  }
  item=-1;itemUI();track('item');
}
// 真ん中に一番近い敵（壁ごしでもよい）
function swapTarget(){let b=null,q=.6;for(const e of targets()){if(e.air)continue;const dx=e.x-you.x,dz=e.z-you.z,l=Math.hypot(dx,dz);if(l>70||l<1.5)continue;const a=Math.abs(angDiff(Math.atan2(dx,dz),you.yaw))+l*.002;if(a<q){q=a;b=e;}}return b;}
function swapWith(e){
  const a={x:you.x,y:you.y,z:you.z},b=e.id?{x:e.tx,y:e.ty,z:e.tz}:{x:e.x,y:e.y,z:e.z};
  for(const p of[a,b]){tracer(V(p.x,p.y,p.z),V(p.x,p.y+7,p.z),0xd08aff,.3,.5);ring(p.x,p.y+.08,p.z,2.4,0xd08aff);}
  Object.assign(you,b,{vy:0});prot=Math.max(prot,.6);if(e.id)send('sw',net_({t:e.id,...a}));else{Object.assign(e,a,{vy:0,scan:.9,tg:null,see:0});}
  fsnd.swap();say(`${e.name} と 場所を入れかえた！`,2);track('swap');
}

// ---- 置いた物と投げた物 ----
const LIFE=[7,40,0,3,0,0,22];
function model(k){
  const g=new THREE.Group(),w=mat(0xffffff),r=mat(0xe8402f),y=mat(0xffb020),K=mat(0x1b2029),ball=(r_,m,x,yy,z)=>mesh(new THREE.SphereGeometry(r_,12,9),m,x,yy,z,g);
  if(k===0){
    ball(.3,w,0,.42,0).scale.set(.9,.9,1.15);ball(.19,w,0,.78,.2);for(const x of[-.07,.07])ball(.03,K,x,.83,.37);
    const b=mesh(new THREE.ConeGeometry(.06,.16,6),y,0,.77,.43,g);b.rotation.x=Math.PI/2;for(let i=0;i<3;i++)ball(.06,r,0,.97-i*.02,.27-i*.08);ball(.05,r,0,.67,.37);
    for(const x of[-1,1]){const q=ball(.17,w,x*.27,.45,-.02);q.scale.set(.4,.8,1.2);g[x<0?'wl':'wr']=q;g[x<0?'ll':'lr']=mesh(box(.05,.22,.05),y,x*.11,.12,0,g);}
    mesh(box(.2,.26,.06),w,0,.62,-.34,g).rotation.x=-.6;const f=ball(.05,mat(0xff5a2a,{emissive:col(0xff5a2a)}),0,1.12,.12);g.fuse=f;
  }else if(k===1){for(let i=0;i<4;i++){const a=i*Math.PI/2,o=mesh(new THREE.ConeGeometry(.09,.42,6),mat(0xffd93b),Math.cos(a)*.16,.1,Math.sin(a)*.16,g);o.rotation.set(Math.sin(a)*1.25,0,-Math.cos(a)*1.25);}mesh(new THREE.CylinderGeometry(.05,.09,.2,6),mat(0xe8bd20),0,.2,0,g);}
  else if(k===3){ball(.17,mat(0xb06bff,{emissive:col(0x7a2fe0)}),0,0,0);for(const x of[-1,1])ball(.08,mat(0xd7b0ff,{emissive:col(0x7a2fe0)}),x*.13,.13,0);}
  else{mesh(new THREE.CylinderGeometry(1.1,1.1,.1,20),mat(0x2b3d8f),0,.42,0,g);mesh(new THREE.TorusGeometry(1.1,.1,8,24),mat(0xff4f8b),0,.42,0,g).rotation.x=Math.PI/2;for(let i=0;i<6;i++){const a=i/6*6.283;mesh(box(.09,.42,.09),w,Math.cos(a)*1.05,.2,Math.sin(a)*1.05,g);}}
  scene.add(g);return g;
}
const dropThing=t=>{scene.remove(t.m);t.m.traverse(o=>{if(o.isMesh)o.geometry.dispose();});const i=things.indexOf(t);if(i>=0)things.splice(i,1);};
function clearThings(){for(const t of[...things])dropThing(t);}
function addThing(d,own){
  if(things.length>=48){const o=things.find(t=>t.own==='rain')||things[0];dropThing(o);}
  const t={...d,own,m:model(d.k),t:LIFE[d.k],age:0,c:0,ground:false};t.m.position.set(t.x,t.y,t.z);things.push(t);return t;
}
const mineLike=t=>t.own==='me'||typeof t.own==='object'||t.own==='rain'; // このスマホで結果を決める物
function foeOf(t){let b=null,q=45;const L=[...(t.own!=='me'&&you.alive&&!you.air&&!you.boxT?[you]:[]),...(t.own==='me'||match.br?bots.filter(e=>e!==t.own&&!e.air):[]),...act().filter(p=>p.alive&&!p.air&&!p.bx&&p.id!==t.own)];
  for(const e of L){const l=Math.hypot(e.x-t.x,e.z-t.z)+Math.abs(e.y-t.y)*2;if(l<q){q=l;b=e;}}return b;}
function stepThings(dt){
  stompT-=dt;
  for(const t of[...things]){
    t.t-=dt;t.age+=dt;const m=t.m;
    if(t.k===0){
      if(t.own==='rain'){t.y-=17*dt;m.rotation.y+=dt*7;const f=floorAt({x:t.x,y:t.y+.6,z:t.z});if(t.y<=f+.1){boomThing(t,3,26);continue;}}
      else{
        if((t.c-=dt)<=0){t.c=.3;t.foe=foeOf(t);}
        const e=t.foe,g=t.ground;if(g&&t.age>.4){const a=e?Math.atan2(e.x-t.x,e.z-t.z):t.yaw||0;t.yaw=(t.yaw??a)+angDiff(a,t.yaw??a)*Math.min(1,dt*6);const sp=e?8.6:3;t.vx=Math.sin(t.yaw)*sp;t.vz=Math.cos(t.yaw)*sp;}else if(t.yaw===undefined)t.yaw=Math.atan2(t.vx,t.vz);
        const ok=moveBody(t,t.vx*dt,t.vz*dt,.25);fall(t,dt);if(!ok&&t.ground)t.vy=8.5;if((t.cl=(t.cl||.2)-dt)<=0){t.cl=R(.35,.7);fsnd.cluck(Math.hypot(t.x-you.x,t.z-you.z));}
        if(mineLike(t)&&(t.t<=0||e&&t.age>.3&&Math.hypot(e.x-t.x,(e.y-t.y)*.7,e.z-t.z)<.8+.5*szOf(e))){boomThing(t,4,58);continue;}
        m.rotation.y=t.yaw;const s=Math.sin(t.age*26);m.ll.rotation.x=s*.8;m.lr.rotation.x=-s*.8;m.wl.rotation.z=-.3-Math.abs(s)*.6;m.wr.rotation.z=.3+Math.abs(s)*.6;m.fuse.scale.setScalar(1+Math.abs(Math.sin(t.age*(t.t<2?22:9)))*1.2);
      }
    }else if(t.k===3){
      const v=V(t.vx,t.vy,t.vz),l=v.length();v.divideScalar(l);const q=cast(V(t.x,t.y,t.z),v,l*dt+.15,mineLike(t)?targets():[]);t.vy-=14*dt;
      if(q.who||q.t<l*dt+.14||t.t<=0){if(mineLike(t)){t.x+=v.x*q.t;t.y+=v.y*q.t;t.z+=v.z*q.t;boomThing(t,3.6,8);continue;}}else{t.x+=v.x*l*dt;t.y+=v.y*l*dt;t.z+=v.z*l*dt;}
      m.rotation.x+=dt*9;puff(V(t.x,t.y,t.z),0xc08aff,1,.6,.05,.35);
    }else if(t.k===1){
      if(!t.ground){moveBody(t,t.vx*dt,t.vz*dt,.15);fall(t,dt);}
      const near=e=>Math.hypot(e.x-t.x,e.z-t.z)<.35+.4*szOf(e)&&Math.abs(e.y-t.y)<.5;
      if(t.ground&&t.age>.5){let hit=null;
        if(you.alive&&!you.air&&!(you.slipT>0)&&(t.own!=='me'||t.age>2.5)&&near(you)){slip(you);const p=peers.get(t.own);hurt(8,p||(typeof t.own==='object'?t.own:null),p&&p.id);hit=you;send('bn',{i:t.i,o:t.own==='me'?Net.me:t.own});}
        else for(const b of bots)if(b!==t.own&&!b.air&&!(b.slipT>0)&&near(b)){slip(b);if(t.own==='me'){track('slip');land(b,8,false,V(b.x,b.y+1,b.z));}hit=b;break;}
        if(hit){dropThing(t);continue;}}
    }else if(t.k===6){
      const top=e=>Math.hypot(e.x-t.x,e.z-t.z)<1.2&&e.y<t.y+.6&&e.y>t.y-.3&&(e.vy||0)<=.1;t.sq=Math.max(0,(t.sq||0)-dt*3);m.scale.y=1-t.sq*.4;
      for(const e of[...(you.alive&&!you.air?[you]:[]),...bots.filter(b=>!b.air)])if(top(e)){e.y=t.y+.55;e.vy=17;e.ground=false;t.sq=1;fsnd.boing(Math.hypot(t.x-you.x,t.z-you.z));if(e===you)track('jump');}
    }
    m.position.set(t.x,t.y,t.z);if(t.t<=(mineLike(t)?0:-1.5))dropThing(t);
  }
}
function slip(e){e.slipT=1.3;fsnd.slip(Math.hypot(e.x-you.x,e.z-you.z));puff(V(e.x,e.y+.3,e.z),0xffe066,8,2.4,.07,.5);if(e===you){btn.ads=false;say('バナナで すべった！',1.4);}else if(e.tg)e.tg=null;}
function boomThing(t,r,d){const q={k:t.k===3?1:0,x:t.x,y:t.y,z:t.z,r,d};if(t.own==='me')send('bm',net_({...q,i:t.i}));dropThing(t);blast(q,t.own);}
// ばくはつ。own = 'me' / ボット / 友達のid / 'rain'
function blast(q,own){
  const c=V(q.x,q.y+.5,q.z),far=Math.hypot(q.x-you.x,q.z-you.z),peer=typeof own==='string'?peers.get(own):null;
  ring(q.x,q.y+.1,q.z,q.r,[0xffb040,0xc08aff,0xffffff][q.k]);
  if(q.k===0){puff(c,0xffffff,14,5,.13,.9);puff(c,0xff8a2a,14,6,.16,.5);muzzle(c);flash.intensity=6;fsnd.boom(far);}else if(q.k===1){puff(c,0xc08aff,26,4.5,.12,.8);fsnd.shrink(far);}else{puff(V(q.x,q.y+.1,q.z),0xcdb27c,18,4.5,.13,.6);fsnd.stomp(far);}
  if(far<14)shake=Math.min(1.6,shake+(q.k===1?.3:1.4)*(1-far/14));
  const src=own==='rain'?{name:'空のニワトリ',x:q.x,z:q.z}:own;
  const dist=e=>Math.hypot(e.x-q.x,(e.y+.6*szOf(e)-q.y-.4)*.8,e.z-q.z)-.35*szOf(e),dmg=l=>Math.round(q.d*(1-.6*clamp(l/q.r,0,1)));
  if(own!=='me'&&you.alive&&!you.air){const l=dist(you);if(l<q.r){if(q.k===1&&prot<=0)shrink(you);if(q.k===2&&you.ground&&prot<=0)you.vy=6;hurt(dmg(l),peer||(typeof src==='object'?src:null),peer&&peer.id);}}
  if(!peer)for(const b of[...bots]){if(b===own||b.air)continue;const l=dist(b);if(l>=q.r)continue;if(q.k===1){shrink(b);if(own==='me')track('tiny');}if(q.k===2)b.vy=6;
    if(own==='me'){if(q.k===0)track('chick');land(b,dmg(l),false,V(b.x,b.y+1.2*szOf(b),b.z));}else if(own==='rain')botHurt(b,dmg(l),null,true);else if(match.br)botHurt(b,dmg(l),own);}
  if(own==='me'&&q.k<2)for(const p of act())if(p.alive&&!p.air&&dist(p)<q.r)track(q.k?'tiny':'chick');
}
function shrink(e){e.tinyT=9;if(e===you)say('ちびにされた！ 小さいうちは すばしっこい',2.4);}
// ---- 木箱に変身 ----
function setBox(h,on){
  if(on&&!h.bx){const g=h.bx=new THREE.Group(),p=into;h.g.add(g);into=g;crate(0,0,1.25);into=p;}
  if(h.bx)h.bx.visible=on;h.body.visible=!on;
}
const unbox=()=>{if(you.boxT>0){you.boxT=0;puff(V(you.x,you.y+.7,you.z),0xb98a4e,12,3,.1,.5);}};
// ---- 友達から届く分 ----
function funNet(){
  const P=(d,a)=>({x:num(d.x,-62,62),y:num(d.y,-1,95),z:num(d.z,-62,62),...a});
  Net.on_('it',m=>{const p=peers.get(m.peer),d=m.data;if(!p||!d||state!=='play'||![0,1,3,6].includes(d.k))return;addThing(P(d,{k:d.k,i:num(d.i,0,1e9),vx:num(d.vx,-30,30),vy:num(d.vy,-30,30),vz:num(d.vz,-30,30)}),m.peer);});
  Net.on_('bm',m=>{const p=peers.get(m.peer),d=m.data;if(!p||!d||state!=='play'||![0,1,2].includes(d.k))return;const t=things.find(t=>t.own===m.peer&&t.i===d.i);if(t)dropThing(t);blast(P(d,{k:d.k,r:num(d.r,0,6),d:num(d.d,0,60)}),m.peer);});
  Net.on_('bn',m=>{const d=m.data;if(!d||state!=='play')return;const o=d.o===Net.me?'me':d.o,t=things.find(t=>t.k===1&&t.own===o&&t.i===d.i);if(t){dropThing(t);if(o==='me'){track('slip');say('バナナに かかった！',1.5);}}});
  Net.on_('sw',m=>{const p=peers.get(m.peer),d=m.data;if(!p||!d||d.t!==Net.me||state!=='play'||!you.alive||you.air)return;Object.assign(you,P(d),{vy:0});prot=Math.max(prot,.6);ring(you.x,you.y+.08,you.z,2.4,0xd08aff);fsnd.swap();say(`${p.name} に 場所を入れかえられた！`,2);publish();});
}

// ================= ハプニング =================
// 時計で決めるので、部屋の全員に同じものが同時に起きる。45秒ごとに18秒間
const EVS=[
  {e:'🌙',n:'月の重力',d:'ふわふわ 高くとべる！'},{e:'🐔',n:'ニワトリの雨',d:'空から ニワトリ爆弾！'},{e:'⚡',n:'超スピード',d:'みんな 足がはやい！'},
  {e:'🎁',n:'おたからラッシュ',d:'チェストが ぜんぶ復活！'},{e:'🔄',n:'でかチビ逆転',d:'でかい人は ちびに、ちびは でかく！'},{e:'🔥',n:'うちまくり',d:'弾が へらない！'}];
const EV={k:-1,on:false,left:0,s:-1},EV_T=45,EV_ON=18;let rainT=0;
function eventAt(now){const s=Math.floor(now/1000/EV_T),t=now/1000-s*EV_T;return{s,k:(s*5+Math.floor(s/6))%6,on:t>=5&&t<5+EV_ON,soon:t<5?5-t:0,left:5+EV_ON-t};}
function stepEvent(dt){
  const f=window.MBR_EV,q=f===undefined?eventAt(Date.now()):f===null?{s:0,k:0,on:false,soon:0}:{s:1e6+f,k:f,on:true,soon:0,left:9};
  if(q.soon&&EV.s!==q.s){EV.s=q.s;feed('まもなく ハプニング…！');fsnd.alarm();}
  if(q.on&&!(EV.on&&EV.k===q.k)){EV.k=q.k;EV.on=true;const v=EVS[q.k];$('evb').innerHTML=`<b>${v.e} ${v.n}</b><span>${v.d}</span>`;$('evb').hidden=false;restart($('evb'));EV.show=3;fsnd.event();if(q.k===3)for(const c of chests)c.open=0;rainT=.5;}
  if(!q.on&&EV.on){EV.on=false;}
  if((EV.show-=dt)<=0)$('evb').hidden=true;
  gMul=EV.on&&EV.k===0?.32:1;spMul=EV.on&&EV.k===2?1.6:1;
  const c=$('evc'),t=EV.on?`${EVS[EV.k].e} ${EVS[EV.k].n} ${Math.ceil(q.left)}`:'';if(c.textContent!==t){c.textContent=t;c.hidden=!t;}
  if(EV.on&&EV.k===1&&(rainT-=dt)<=0){rainT=.5;const a=R(0,6.283),r=R(2,17);addThing({k:0,x:clamp(you.x+Math.cos(a)*r,-56,56),y:you.y+26,z:clamp(you.z+Math.sin(a)*r,-56,56),vx:0,vy:0,vz:0},'rain');}
}
const freeAmmo=()=>EV.on&&EV.k===5;

// ================= レベルとミッション =================
const UNLOCK={10:2,11:3,12:5,13:7,14:10}; // キャラ番号: 必要なレベル
const MIS=[['kill',5,'敵を5人たおす'],['chest',4,'チェストを4こ開ける'],['item',5,'アイテムを5回使う'],['king',1,'でか王になる'],['chick',2,'ニワトリ爆弾を2回当てる'],['slip',2,'バナナで2人ころばせる'],['swap',2,'いれかえを2回使う'],['tiny',2,'ちび玉で2回ちびにする'],['play',3,'3試合あそぶ'],['stomp',1,'でか王をたおす'],['head',3,'ヘッドショットで3回たおす'],['jump',3,'トランポリンで3回とぶ']];
const XP={kill:20,chest:5,item:4,king:20,stomp:40,win:80,play:25};
const today=()=>{const d=new Date();return d.getFullYear()*1e4+(d.getMonth()+1)*100+d.getDate();};
let prog={xp:0,day:0,m:[]},mxp=0,lv0=1;
const level=x=>{let l=1,n=80;while(x>=n){x-=n;l++;n=80+l*30;}return{l,x,n};};
const canWear=c=>level(prog.xp).l>=(UNLOCK[c]||0);
function savePg(){try{localStorage.setItem('mbr_pg',JSON.stringify(prog));}catch(e){}}
function rollDay(){const t=today();if(prog.day===t)return;prog.day=t;let s=t%2147483647;const L=MIS.map((_,i)=>i);prog.m=[0,1,2].map(()=>{s=s*16807%2147483647;return{i:L.splice(s%L.length,1)[0],n:0};});savePg();}
function loadPg(){try{const q=JSON.parse(localStorage.getItem('mbr_pg'));if(q&&Number.isFinite(q.xp)&&q.xp>=0){prog.xp=q.xp;if(Array.isArray(q.m)&&q.m.length===3&&q.m.every(m=>MIS[m.i]&&Number.isFinite(m.n))){prog.m=q.m;prog.day=q.day;}}}catch(e){}rollDay();}
function addXp(n){prog.xp+=n;mxp+=n;}
function track(k){
  if(XP[k])addXp(XP[k]);
  for(const m of prog.m){const[t,n,x]=MIS[m.i];if(t!==k||m.n>=n)continue;m.n++;if(m.n>=n){addXp(60);feed(`ミッション達成！ ${x}`,true);fsnd.king();}}
  savePg();
}
function lvUI(){rollDay();const q=level(prog.xp),d=prog.m.filter(m=>m.n>=MIS[m.i][1]).length;$('lvb').innerHTML=`<b>Lv.${q.l}</b><i><u style="width:${q.x/q.n*100}%"></u></i><span>ミッション ${d}/3</span>`;[...$('chs').children].forEach((b,i)=>{const ok=canWear(i);b.disabled=!ok;b.textContent=ok?CH[i]:`🔒Lv.${UNLOCK[i]}`;});}
function lvPanel(){
  lvUI();const q=level(prog.xp);$('lvt').textContent=`レベル ${q.l}`;$('lvn').textContent=`あと ${q.n-q.x} で レベル ${q.l+1}`;
  $('mis').innerHTML=prog.m.map(m=>{const[,n,x]=MIS[m.i];return`<div class="${m.n>=n?'ok':''}"><span>${x}</span><b>${m.n>=n?'✔':m.n+' / '+n}</b></div>`;}).join('');
  $('unl').innerHTML=Object.entries(UNLOCK).map(([c,l])=>`<span class="${q.l>=l?'ok':''}">Lv.${l} ${CH[c]}</span>`).join('');$('lvp').hidden=false;
}
function resultXp(){const q=level(prog.xp),up=q.l>lv0,nw=Object.entries(UNLOCK).filter(([c,l])=>l>lv0&&l<=q.l).map(([c])=>CH[c]);
  $('xpr').innerHTML=`<div><b>Lv.${q.l}${up?' にアップ！':''}</b><span>+${mxp} けいけんち</span></div><i><u style="width:${q.x/q.n*100}%"></u></i>${nw.length?`<p>新しいスキン「${nw.join('」「')}」が使える！</p>`:''}`;if(up)fsnd.king();lvUI();}

// ================= 新しいスキン =================
function headgear2(ch,hd,up,am,skin,T){
  const{ball,cone,cyl,w,k}=T,eye=(x,y,z,r=.03)=>{ball(r,k,x,y,z);ball(r*.35,w,x+r*.3,y+r*.35,z+r*.8);};
  if(ch===10){ // にわとり
    ball(.185,w,0,.01,0).scale.set(1,1.1,1);const b=cone(.06,.15,mat(0xffb020),0,-.01,.22,hd,8);b.rotation.x=Math.PI/2;for(let i=0;i<4;i++)ball(.055,mat(0xe8402f),0,.21-i*.012,.09-i*.075);ball(.045,mat(0xe8402f),0,-.1,.18).scale.set(.8,1.5,.7);for(const x of[-.075,.075])eye(x,.05,.155);
    for(const x of[-1,1]){const q=ball(.2,w,x*.33,.25,-.12,up);q.scale.set(.3,1.1,.9);q.rotation.z=x*.35;}for(let i=0;i<3;i++){const q=ball(.12,am,(i-1)*.11,.08,-.42,up);q.scale.set(.5,1.6,.5);q.rotation.x=-.6;}
  }else if(ch===11){ // プリン
    cyl(.16,.22,.3,mat(0xffdf7a,{roughness:.35}),0,-.01,0,hd,22);cyl(.165,.17,.07,mat(0x7a3d12,{roughness:.2}),0,.155,0,hd,22);for(let i=0;i<7;i++){const a=i/7*6.283;ball(.035,mat(0x7a3d12,{roughness:.2}),Math.cos(a)*.165,.11-(i%3)*.02,Math.sin(a)*.165).scale.y=1.7;}
    ball(.05,mat(0xe8203a,{roughness:.2}),0,.24,0);cyl(.006,.006,.12,mat(0x3f8a3a),.02,.31,0);for(const x of[-.075,.075])eye(x,-.01,.19);mesh(new THREE.TorusGeometry(.03,.009,6,12,Math.PI),k,0,-.06,.205,hd,false).rotation.z=Math.PI;for(const x of[-.13,.13])ball(.028,mat(0xff9a9a),x,-.05,.165).scale.z=.4;
  }else if(ch===12){ // カッパ
    const g=mat(0x58b85a);ball(.18,g,0,0,0).scale.set(1,1.05,1);const b=ball(.09,mat(0xffc93c),0,-.05,.15);b.scale.set(1.1,.45,1);for(const x of[-.07,.07]){ball(.045,w,x,.05,.14);eye(x,.05,.165,.024);}
    for(let i=0;i<12;i++){const a=i/12*6.283,q=cone(.05,.16,mat(0x25402b),Math.cos(a)*.15,.11,Math.sin(a)*.15,hd,5);q.rotation.set(Math.sin(a)*2.3,0,-Math.cos(a)*2.3);}cyl(.11,.09,.035,w,0,.185,0);cyl(.095,.095,.01,mat(0x58c8f0,{roughness:.1}),0,.205,0);
    const s=ball(.3,mat(0x3f7a45,{flatShading:true}),0,.24,-.24,up);s.scale.set(1,1.15,.5);
  }else if(ch===13){ // テレビ
    mesh(box(.42,.34,.3),am,0,.03,0,hd);mesh(box(.34,.26,.03),k,-.01,.03,.15,hd);const s=mat(0x8ff0ff,{emissive:col(0x3fb8d8)});for(const x of[-.075,.075])mesh(box(.04,.08,.02),s,x,.06,.168,hd,false);mesh(box(.14,.025,.02),s,0,-.035,.168,hd,false);
    for(const x of[-1,1]){const q=cyl(.008,.008,.26,mat(0xc9d2dc),x*.07,.31,0);q.rotation.z=-x*.45;ball(.025,mat(0xff4f6a),x*.127,.425,0);}
  }else{ // たこ
    const o=mat(0xf0506a);ball(.23,o,0,.09,-.02).scale.set(1,1.1,1);for(const x of[-.08,.08]){ball(.055,w,x,.04,.18);eye(x,.04,.22,.028);}cyl(.05,.035,.1,mat(0xff8a9a),0,-.06,.23).rotation.x=Math.PI/2;
    for(let i=0;i<8;i++){const a=i/8*6.283+.4;if(Math.sin(a)>.6)continue;const q=seg(hd,V(Math.cos(a)*.15,-.08,Math.sin(a)*.15),V(Math.cos(a)*.27,-.26,Math.sin(a)*.25),.05,.03,o);}mesh(box(.34,.05,.34),w,0,.21,-.02,hd).scale.set(1,.7,1);ball(.05,mat(0xe8203a),0,.21,.17);
  }
}

// ================= 音 =================
const near_=(d=0)=>1/(1+d*.09);
const fsnd={
  cluck(d){const v=.22*near_(d);tone(v,.05,R(900,1100),1500,'sawtooth');tone(v,.09,1400,700,'sawtooth',.06);},
  boom(d){const v=near_(d);nz(1.3*v,.55,1800,90);tone(1.1*v,.4,140,32,'triangle');tone(.3*v,.25,1500,500,'sawtooth',.05);},
  shrink(d){const v=near_(d);for(let i=0;i<5;i++)tone(.3*v,.12,700+i*260,1000+i*300,'square',i*.05);},
  grow(){for(let i=0;i<5;i++)tone(.32,.14,150+i*45,240+i*70,'square',i*.055);},
  stomp(d){const v=near_(d);nz(1.1*v,.35,500,60);tone(1.2*v,.35,95,30,'sine');},
  slip(d){tone(.4*near_(d),.4,1500,280,'sine');nz(.4*near_(d),.12,700,200);},
  boing(d){const v=.5*near_(d);tone(v,.22,130,620,'triangle');tone(v*.6,.2,620,300,'triangle',.2);},
  swap(){tone(.35,.18,400,1300,'triangle');tone(.35,.18,1300,400,'triangle',.12);},
  king(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(.34,.17,f,f,'square',i*.09));},
  alarm(){for(let i=0;i<3;i++)tone(.25,.12,880,880,'square',i*.22);},
  event(){[392,523,659,1047].forEach((f,i)=>tone(.35,.2,f,f*1.02,'sawtooth',i*.07));}};

// ================= 本体から呼ばれるところ =================
function funStart(){clearThings();resetSize(you);item=-1;mxp=0;lv0=level(prog.xp).l;kingE=null;kingN='';EV.on=false;EV.k=-1;$('evb').hidden=$('evc').hidden=true;track('play');giveItem();}
function funSpawn(){resetSize(you);if(item<0)giveItem();}
function funStop(){clearThings();gMul=spMul=1;crown.visible=false;EV.on=false;$('evb').hidden=$('evc').hidden=true;resetSize(you);me.g.scale.setScalar(1);setBox(me,false);}
function funStep(dt){
  stepEvent(dt);stepSize(you,dt);if(you.boxT>0&&(you.boxT-=dt)<=0){you.boxT=.001;unbox();}for(const b of bots)stepSize(b,dt);stepThings(dt);stepKing(time);
  const s=$('szm'),t=`×${you.sz.toFixed(1)}`;if(s.lastChild.textContent!==t){s.lastChild.textContent=t;s.className=you.sz>=KING?'big':you.sz<.8?'tiny':'';s.firstChild.style.transform=`scale(${clamp(.55+you.sz*.35,.7,1.45)})`;}
}
// 自分の見た目（update の中で毎フレーム）
function funPose(h,e){h.g.scale.setScalar(szOf(e));setBox(h,(e.boxT||0)>0||!!e.bx);if(e.slipT>0){h.body.rotation.x=-1.35;h.body.position.y=.25;h.g.rotation.y+=e.slipT*9;}}
function funKill(foe){
  if(growFrom(you,foe)){track('stomp');say('でか王を たおした！ 一気にでかくなった！',2.5);}
  if(item<0)giveItem();track('kill');if(headK)track('head');
}
function botItem(b,dt,e){ // ボットもときどきニワトリやバナナを使う
  b.itT=(b.itT??R(6,18))-dt;if(b.itT>0)return;b.itT=R(12,24);const fx_=Math.sin(b.yaw),fz=Math.cos(b.yaw);
  if(Math.random()<.5)addThing({k:0,x:b.x+fx_,y:b.y+.4,z:b.z+fz,vx:fx_*7,vy:4,vz:fz*7,i:-1},b);else addThing({k:1,x:b.x-fx_,y:b.y,z:b.z-fz,vx:-fx_*3,vy:4,vz:-fz*3,i:-1},b);
}
function funInit(){
  const g=mat(0xffc93c,{roughness:.25,metalness:.5,emissive:col(0x9a6a00)});mesh(new THREE.CylinderGeometry(.24,.2,.14,14,1,true),g,0,0,0,crown).material.side=THREE.DoubleSide;for(let i=0;i<6;i++){const a=i/6*6.283;mesh(new THREE.ConeGeometry(.07,.2,6),g,Math.cos(a)*.22,.15,Math.sin(a)*.22,crown);}crown.visible=false;scene.add(crown);
  funNet();lvUI();$('lvb').onclick=lvPanel;$('lvok').onclick=()=>$('lvp').hidden=true;$('lvp').onclick=e=>{if(e.target===$('lvp'))$('lvp').hidden=true;};
  $('item').onclick=()=>{if(!touch)useItem();};
}
