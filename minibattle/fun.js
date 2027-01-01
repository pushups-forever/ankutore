// このゲームだけの遊び: おもしろアイテム、ハプニング、レベルとミッション。
// index.html の本体と同じ場所の変数や関数（you, bots, peers, mesh など）を使う。

// ================= 体の状態 =================
let gMul=1,spMul=1;
const resetBody=e=>{e.slowT=e.slipT=e.boxT=0;};
const stepBody=(e,dt)=>{e.slowT=Math.max(0,(e.slowT||0)-dt);e.slipT=Math.max(0,(e.slipT||0)-dt);};
const slowMul=e=>e.slowT>0?.45:1;

// ================= アイテム =================
const ITEMS=[
  {e:'💣',n:'ニワトリ爆弾',d:'投げると 敵を追いかけて 爆発する'},
  {e:'🍌',n:'バナナ',d:'置くと、ふんだ敵が すべってころぶ'},
  {e:'📦',n:'木箱に変身',d:'12秒かくれる。撃つと元にもどる'},
  {e:'🍯',n:'ネバネバ玉',d:'当たると 足がおそくなる'},
  {e:'🍮',n:'プリン',d:'体力と シールドが 満タンになる'},
  {e:'🔀',n:'いれかえ',d:'ねらった敵と 場所を入れかえる'},
  {e:'🎪',n:'トランポリン',d:'のると 空まで飛べる'},
  {e:'🪝',n:'フックショット',d:'ねらった所へ ビューンと飛ぶ'},
  {e:'💨',n:'おならジェット',d:'くさいガスを出して 大ジャンプ'}];
let item=-1,things=[],thingId=0,cardT=0,warnT=0,booms=[];
const net_=d=>Object.fromEntries(Object.entries(d).map(([k,v])=>[k,typeof v==='number'?Math.round(v*100)/100:v]));
function giveItem(k){item=Number.isInteger(k)?k:Math.random()*ITEMS.length|0;itemUI();cardT=5;}
function itemUI(){const b=$('item'),i=ITEMS[item];b.innerHTML=i?`<span>${i.e}</span><em>${i.n}</em><u></u>`:'<span class="ar">➤</span><em></em>';b.classList.toggle('has',!!i);b.setAttribute('aria-label',i?i.n+'を使う':'アイテムなし');if(i)restart(b.firstChild);}
// 手に入れたとき: 何か、どうなるか、どう使うかを出す。使い方に慣れるまで（3回使うまで）は出したままにする
let used=0;try{used=+localStorage.getItem('mbr_used')||0;}catch(e){}
const isTouch=()=>document.body.classList.contains('touch');
function itemCard(dt){
  const i=ITEMS[item],live=you.alive&&!you.air&&state==='play',on=!!i&&live&&$('evb').hidden&&(cardT>0||used<3&&!isTouch());if(on)cardT-=dt;const b=$('itc'),k=on?item+1:0;
  if(itemCard.k!==k){itemCard.k=k;b.hidden=!on;if(on){b.innerHTML=`<span>${i.e}</span><div><b>${i.n}</b><p>${i.d}</p><em>${isTouch()?'<kbd class="y">黄色いボタン</kbd>':'<kbd>F</kbd>キー'}で使う</em></div>`;restart(b);}}
  // アイテムがないとき: 一番近い宝箱への矢印ときょり
  if(!i&&live){let c=null,q=1e9;for(const e of chests)if(!e.open){const l=Math.hypot(e.x-you.x,e.z-you.z)+Math.abs(e.y-you.y)*4;if(l<q){q=l;c=e;}}
    const s=$('item'),t=c?`宝箱 ${Math.hypot(c.x-you.x,c.z-you.z)|0}m${c.y-you.y>2?' ↑上':c.y-you.y<-2?' ↓下':''}`:'敵をたおす';if(s.lastChild.textContent!==t)s.lastChild.textContent=t;if(c)s.firstChild.style.transform=`rotate(${-90-angDiff(Math.atan2(c.x-you.x,c.z-you.z),you.yaw)*57.3}deg)`;s.firstChild.style.opacity=c?1:.3;}
  const g=used<3&&live&&$('evb').hidden&&!i?'宝箱を開けると アイテムがもらえる！ 矢印の方へ 行こう':'';if($('hint').textContent!==g){$('hint').textContent=g;$('hint').hidden=!g;}
}
// 爆弾の目印。赤い円の中にいると爆発にまきこまれる
const zoneM=new THREE.MeshBasicMaterial({color:0xff2a1a,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}),zoneL=new THREE.MeshBasicMaterial({color:0xff3a22,transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide});
const bombM=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#ff3a22';g.beginPath();g.moveTo(64,4);g.lineTo(124,112);g.lineTo(4,112);g.closePath();g.fill();g.lineWidth=7;g.lineJoin='round';g.strokeStyle='#fff';g.stroke();g.fillStyle='#16181f';g.beginPath();g.arc(61,80,23,0,7);g.fill();g.fillRect(68,50,13,14);g.strokeStyle='#ffd23f';g.lineWidth=5;g.beginPath();g.moveTo(76,50);g.quadraticCurveTo(80,38,90,44);g.stroke();
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,fog:false,sizeAttenuation:false});})();
function bombZone(g,r){const z=new THREE.Group();g.add(z);const a=new THREE.Mesh(new THREE.CircleGeometry(r,36),zoneM),b=new THREE.Mesh(new THREE.RingGeometry(r-.16,r,48),zoneL),c=new THREE.Mesh(new THREE.RingGeometry(r-.1,r,40),zoneL);for(const o of[a,b,c]){o.rotation.x=-Math.PI/2;z.add(o);}c.position.y=.01;const s=new THREE.Sprite(bombM);s.scale.setScalar(.07);s.position.y=1.9;s.renderOrder=9;g.add(s);g.zone=z;g.wave=c;g.icon=s;}
function stepZone(t,f){const m=t.m,q=1-(t.age*1.6%1);m.zone.position.y=f-t.y+.07;m.wave.scale.setScalar(Math.max(.05,q));m.icon.scale.setScalar(.07+.012*Math.sin(t.age*12));}
function bombWarn(dt){
  let n=99;if(you.alive&&!you.air)for(const t of things)if(t.k===0&&t.own!=='me'&&t.r){const l=Math.hypot(t.x-you.x,t.z-you.z)+(t.own==='rain'?0:Math.abs(t.y-you.y)*1.5);if(l<t.r+2)n=Math.min(n,l);}
  const on=n<99&&state==='play';if($('bw').hidden===on)$('bw').hidden=!on;if(on&&(warnT-=dt)<=0){warnT=.16+n*.05;tone(.22,.07,1250,1250,'square');}
}
function useItem(){
  if(state!=='play'||!you.alive||you.air||you.slipT>0)return;if(item<0){say('アイテムがない。宝箱か、倒した敵のバッグで もらえる');snd.empty();return;}
  const k=item,fx_=Math.sin(you.yaw),fz=Math.cos(you.yaw),id=++thingId;
  if(k===5){const e=swapTarget();if(!e){say('ねらった方向に 敵がいない');snd.empty();return;}swapWith(e);}
  else if(k===7){const c=cast(eye,dir,62,targets()),d=c.t-eye.distanceTo(V(you.x,you.y+1.5,you.z));if(c.t>=61.9||d<2){say('とどかない。かべや地面を ねらおう');snd.empty();return;}const p=eye.clone().addScaledVector(dir,c.t);you.hook={x:p.x,y:p.y,z:p.z,t:2.2};you.vy=0;snd.wall();fsnd.swap();track('hook');}
  else if(k===2){you.boxT=12;say('木箱に変身！ じっとしていれば ばれない',2.5);puff(V(you.x,you.y+.8,you.z),0xb98a4e,14,3,.1,.5);snd.wall();}
  else if(k===4){you.hp=you.sh=100;say('プリンで 満タン！',1.4);fsnd.grow();puff(V(you.x,you.y+1,you.z),0xffe066,16,3,.1,.6);}
  else{
    if(k===8){you.vy=16;you.ground=false;you.kx=fx_*13;you.kz=fz*13;fsnd.fart();track('fart');}
    const d=k===8?{x:you.x,y:you.y+.6,z:you.z,vx:0,vy:0,vz:0}:k===0?{x:you.x+fx_,y:you.y+.4,z:you.z+fz,vx:fx_*7,vy:4,vz:fz*7}
      :k===3?(()=>{const p=V(you.x,you.y+1.5,you.z).addScaledVector(dir,.6);return{x:p.x,y:p.y,z:p.z,vx:dir.x*24,vy:dir.y*24+3,vz:dir.z*24};})()
      :k===1?{x:you.x-fx_*.9,y:you.y,z:you.z-fz*.9,vx:-fx_*3.5,vy:4,vz:-fz*3.5}
      :{x:you.x+fx_*2.4,y:you.y,z:you.z+fz*2.4,vx:0,vy:0,vz:0};
    if(k===6)d.y=floorAt({x:d.x,y:you.y+.5,z:d.z});
    const n=k===1?3:1;for(let i=0;i<n;i++){const q={...d,k,i:id*4+i};if(n>1){const a=(i-1)*.7,c=Math.cos(a),z=Math.sin(a);q.vx=d.vx*c-d.vz*z;q.vz=d.vx*z+d.vz*c;}addThing(q,'me');send('it',net_(q));}
    if(k===0)fsnd.cluck();else if(k===6)fsnd.boing();else if(k!==8)snd.jump();
  }
  item=-1;itemUI();track('item');used++;try{localStorage.setItem('mbr_used',used);}catch(e){}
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
const LIFE=[7,40,0,3,0,0,22,0,7];
function model(k){
  const g=new THREE.Group(),w=mat(0xffffff),r=mat(0xe8402f),y=mat(0xffb020),K=mat(0x1b2029),ball=(r_,m,x,yy,z)=>mesh(new THREE.SphereGeometry(r_,12,9),m,x,yy,z,g);
  if(k===0){
    ball(.3,w,0,.42,0).scale.set(.9,.9,1.15);ball(.19,w,0,.78,.2);for(const x of[-.07,.07])ball(.03,K,x,.83,.37);
    const b=mesh(new THREE.ConeGeometry(.06,.16,6),y,0,.77,.43,g);b.rotation.x=Math.PI/2;for(let i=0;i<3;i++)ball(.06,r,0,.97-i*.02,.27-i*.08);ball(.05,r,0,.67,.37);
    for(const x of[-1,1]){const q=ball(.17,w,x*.27,.45,-.02);q.scale.set(.4,.8,1.2);g[x<0?'wl':'wr']=q;g[x<0?'ll':'lr']=mesh(box(.05,.22,.05),y,x*.11,.12,0,g);}
    mesh(box(.2,.26,.06),w,0,.62,-.34,g).rotation.x=-.6;const f=ball(.05,mat(0xff5a2a,{emissive:col(0xff5a2a)}),0,1.12,.12);g.fuse=f;
  }else if(k===1){for(let i=0;i<4;i++){const a=i*Math.PI/2,o=mesh(new THREE.ConeGeometry(.09,.42,6),mat(0xffd93b),Math.cos(a)*.16,.1,Math.sin(a)*.16,g);o.rotation.set(Math.sin(a)*1.25,0,-Math.cos(a)*1.25);}mesh(new THREE.CylinderGeometry(.05,.09,.2,6),mat(0xe8bd20),0,.2,0,g);}
  else if(k===3){ball(.17,mat(0xffb020,{emissive:col(0xa05a00)}),0,0,0);for(const x of[-1,1])ball(.08,mat(0xffd870,{emissive:col(0xa05a00)}),x*.13,.13,0);}
  else{mesh(new THREE.CylinderGeometry(1.1,1.1,.1,20),mat(0x2b3d8f),0,.42,0,g);mesh(new THREE.TorusGeometry(1.1,.1,8,24),mat(0xff4f8b),0,.42,0,g).rotation.x=Math.PI/2;for(let i=0;i<6;i++){const a=i/6*6.283;mesh(box(.09,.42,.09),w,Math.cos(a)*1.05,.2,Math.sin(a)*1.05,g);}}
  if(k===8){g.clear();for(let i=0;i<7;i++){const a=i*2.4,o=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),gasM);o.position.set(Math.cos(a)*(i?1.5:0),.5+i%3*.7,Math.sin(a)*(i?1.5:0));o.scale.setScalar(1.1+i%3*.35);g.add(o);}}
  scene.add(g);return g;
}
const gasM=new THREE.MeshBasicMaterial({color:0x9fcf3a,transparent:true,opacity:.3,depthWrite:false});
const dropThing=t=>{scene.remove(t.m);t.m.traverse(o=>{if(o.isMesh)o.geometry.dispose();});const i=things.indexOf(t);if(i>=0)things.splice(i,1);};
function clearThings(){for(const t of[...things])dropThing(t);}
function addThing(d,own){
  if(things.length>=48){const o=things.find(t=>t.own==='rain')||things[0];dropThing(o);}
  const t={...d,own,m:model(d.k),t:LIFE[d.k],age:0,c:0,ground:false};t.m.position.set(t.x,t.y,t.z);if(t.k===0){t.r=own==='rain'?3:4;bombZone(t.m,t.r);}things.push(t);return t;
}
const mineLike=t=>t.own==='me'||typeof t.own==='object'||t.own==='rain'; // このスマホで結果を決める物
function foeOf(t){let b=null,q=45;const L=[...(t.own!=='me'&&you.alive&&!you.air&&!you.boxT?[you]:[]),...(t.own==='me'||match.br?bots.filter(e=>e!==t.own&&!e.air):[]),...act().filter(p=>p.alive&&!p.air&&!p.bx&&p.id!==t.own)];
  for(const e of L){const l=Math.hypot(e.x-t.x,e.z-t.z)+Math.abs(e.y-t.y)*2;if(l<q){q=l;b=e;}}return b;}
function stepThings(dt){
  for(const b of[...booms]){b.t+=dt;const q=Math.min(1,b.t/.4);b.o.scale.setScalar(Math.max(.1,b.r*Math.sqrt(q)));b.o.material.opacity=.6*(1-q);if(q>=1){scene.remove(b.o);b.o.geometry.dispose();b.o.material.dispose();booms.splice(booms.indexOf(b),1);}}
  itemCard(dt);bombWarn(dt);
  for(const t of[...things]){
    t.t-=dt;t.age+=dt;const m=t.m;
    if(t.k===0){
      if(t.own==='rain'){t.y-=17*dt;m.rotation.y+=dt*7;const f=floorAt({x:t.x,y:t.y+.6,z:t.z});stepZone(t,f);if(t.y<=f+.1){boomThing(t,3,26);continue;}}
      else{
        if((t.c-=dt)<=0){t.c=.3;t.foe=foeOf(t);}
        const e=t.foe,g=t.ground;if(g&&t.age>.4){const a=e?Math.atan2(e.x-t.x,e.z-t.z):t.yaw||0;t.yaw=(t.yaw??a)+angDiff(a,t.yaw??a)*Math.min(1,dt*6);const sp=e?8.6:3;t.vx=Math.sin(t.yaw)*sp;t.vz=Math.cos(t.yaw)*sp;}else if(t.yaw===undefined)t.yaw=Math.atan2(t.vx,t.vz);
        const ok=moveBody(t,t.vx*dt,t.vz*dt,.25);fall(t,dt);if(!ok&&t.ground)t.vy=8.5;if((t.cl=(t.cl||.2)-dt)<=0){t.cl=R(.35,.7);fsnd.cluck(Math.hypot(t.x-you.x,t.z-you.z));}
        if(mineLike(t)&&(t.t<=0||e&&t.age>.3&&Math.hypot(e.x-t.x,(e.y-t.y)*.7,e.z-t.z)<.8+.5)){boomThing(t,4,58);continue;}
        stepZone(t,floorAt(t));m.rotation.y=t.yaw;const s=Math.sin(t.age*26);m.ll.rotation.x=s*.8;m.lr.rotation.x=-s*.8;m.wl.rotation.z=-.3-Math.abs(s)*.6;m.wr.rotation.z=.3+Math.abs(s)*.6;m.fuse.scale.setScalar(1+Math.abs(Math.sin(t.age*(t.t<2?22:9)))*1.2);
      }
    }else if(t.k===3){
      const v=V(t.vx,t.vy,t.vz),l=v.length();v.divideScalar(l);const q=cast(V(t.x,t.y,t.z),v,l*dt+.15,mineLike(t)?targets():[]);t.vy-=14*dt;
      if(q.who||q.t<l*dt+.14||t.t<=0){if(mineLike(t)){t.x+=v.x*q.t;t.y+=v.y*q.t;t.z+=v.z*q.t;boomThing(t,3.6,8);continue;}}else{t.x+=v.x*l*dt;t.y+=v.y*l*dt;t.z+=v.z*l*dt;}
      m.rotation.x+=dt*9;puff(V(t.x,t.y,t.z),0xffc040,1,.6,.05,.35);
    }else if(t.k===1){
      if(!t.ground){moveBody(t,t.vx*dt,t.vz*dt,.15);fall(t,dt);}
      const near=e=>Math.hypot(e.x-t.x,e.z-t.z)<.35+.4&&Math.abs(e.y-t.y)<.5;
      if(t.ground&&t.age>.5){let hit=null;
        if(you.alive&&!you.air&&!(you.slipT>0)&&(t.own!=='me'||t.age>2.5)&&near(you)){slip(you);const p=peers.get(t.own);hurt(8,p||(typeof t.own==='object'?t.own:null),p&&p.id);hit=you;send('bn',{i:t.i,o:t.own==='me'?Net.me:t.own});}
        else for(const b of bots)if(b!==t.own&&!b.air&&!(b.slipT>0)&&near(b)){slip(b);if(t.own==='me'){track('slip');land(b,8,false,V(b.x,b.y+1,b.z));}hit=b;break;}
        if(hit){dropThing(t);continue;}}
    }else if(t.k===8){ // ガスの中にいると少しずつ減る
      m.rotation.y+=dt*.5;m.scale.setScalar(Math.min(1,t.age*3)*(t.t<1?Math.max(.05,t.t):1));const inn=e=>Math.hypot(e.x-t.x,e.z-t.z)<2.9&&Math.abs(e.y+.8-t.y)<2.6;
      if((t.c-=dt)<=0){t.c=.6;if(t.own!=='me'&&you.alive&&!you.air&&inn(you)){const p=peers.get(t.own);hurt(7,p||null,p&&p.id);say('くさい！！',.8);}if(t.own==='me')for(const b of[...bots])if(!b.air&&inn(b))land(b,7,false,V(b.x,b.y+1.3,b.z));}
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
  ring(q.x,q.y+.1,q.z,q.r,q.k?0xffc040:0xffb040);
  if(q.k===0){puff(c,0xffffff,14,5,.13,.9);puff(c,0xff8a2a,14,6,.16,.5);muzzle(c);flash.intensity=6;fsnd.boom(far);}else{puff(c,0xffc040,26,4.5,.12,.8);fsnd.sticky(far);}
  if(far<14)shake=Math.min(1.6,shake+(q.k===1?.3:1.4)*(1-far/14));
  {const o=new THREE.Mesh(new THREE.SphereGeometry(1,18,12),new THREE.MeshBasicMaterial({color:q.k?0xffc040:0xff7a1c,transparent:true,opacity:.6,depthWrite:false}));o.position.copy(c);scene.add(o);booms.push({o,r:q.r,t:0});}
  const src=own==='rain'?{name:'空のニワトリ',x:q.x,z:q.z}:own;
  const dist=e=>Math.hypot(e.x-q.x,(e.y+.2-q.y)*.8,e.z-q.z)-.35,dmg=l=>Math.round(q.d*(1-.6*clamp(l/q.r,0,1)));
  if(own!=='me'&&you.alive&&!you.air){const l=dist(you);if(l<q.r){if(q.k===1&&prot<=0)glue(you);hurt(dmg(l),peer||(typeof src==='object'?src:null),peer&&peer.id);}}
  if(!peer)for(const b of[...bots]){if(b===own||b.air)continue;const l=dist(b);if(l>=q.r)continue;if(q.k===1){glue(b);if(own==='me')track('sticky');}
    if(own==='me'){if(q.k===0)track('chick');land(b,dmg(l),false,V(b.x,b.y+1.2,b.z));}else if(own==='rain')botHurt(b,dmg(l),null,true);else if(match.br)botHurt(b,dmg(l),own);}
  if(own==='me')for(const p of act())if(p.alive&&!p.air&&dist(p)<q.r)track(q.k?'sticky':'chick');
}
function glue(e){e.slowT=5;if(e===you)say('ネバネバで 足がおそい！',2);}
// ---- 木箱に変身 ----
function setBox(h,on){
  if(on&&!h.bx){const g=h.bx=new THREE.Group(),p=into;h.g.add(g);into=g;crate(0,0,1.25);into=p;}
  if(h.bx)h.bx.visible=on;h.body.visible=!on;
}
const unbox=()=>{if(you.boxT>0){you.boxT=0;puff(V(you.x,you.y+.7,you.z),0xb98a4e,12,3,.1,.5);}};
// ---- 友達から届く分 ----
function funNet(){
  const P=(d,a)=>({x:num(d.x,-HALF-4,HALF+4),y:num(d.y,-1,95),z:num(d.z,-HALF-4,HALF+4),...a});
  Net.on_('it',m=>{const p=peers.get(m.peer),d=m.data;if(!p||!d||state!=='play'||![0,1,3,6,8].includes(d.k))return;addThing(P(d,{k:d.k,i:num(d.i,0,1e9),vx:num(d.vx,-30,30),vy:num(d.vy,-30,30),vz:num(d.vz,-30,30)}),m.peer);});
  Net.on_('bm',m=>{const p=peers.get(m.peer),d=m.data;if(!p||!d||state!=='play'||![0,1].includes(d.k))return;const t=things.find(t=>t.own===m.peer&&t.i===d.i);if(t)dropThing(t);blast(P(d,{k:d.k,r:num(d.r,0,6),d:num(d.d,0,60)}),m.peer);});
  Net.on_('bn',m=>{const d=m.data;if(!d||state!=='play')return;const o=d.o===Net.me?'me':d.o,t=things.find(t=>t.k===1&&t.own===o&&t.i===d.i);if(t){dropThing(t);if(o==='me'){track('slip');say('バナナに かかった！',1.5);}}});
  Net.on_('lg',m=>{const d=m.data;if(!d||!peers.get(m.peer))return;const o=d.o===Net.me?'me':d.o,b=bags.find(b=>b.own===o&&b.i===d.i);if(b)rmBag(b);});
  Net.on_('sw',m=>{const p=peers.get(m.peer),d=m.data;if(!p||!d||d.t!==Net.me||state!=='play'||!you.alive||you.air)return;Object.assign(you,P(d),{vy:0});prot=Math.max(prot,.6);ring(you.x,you.y+.08,you.z,2.4,0xd08aff);fsnd.swap();say(`${p.name} に 場所を入れかえられた！`,2);publish();});
}

// ================= 倒した相手の持ち物 =================
// 倒れた人は青いバッグを落とす。ふむと、武器とアイテムをうばえる
let bags=[],bagN=0;
const bagL=new THREE.MeshBasicMaterial({color:0x4ab4ff,transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide,fog:false}),bagIcon={};
function bagSprite(k){if(!bagIcon[k]){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#14233f';g.beginPath();g.arc(64,64,60,0,7);g.fill();g.fillStyle='#4ab4ff';g.beginPath();g.arc(64,64,52,0,7);g.fill();g.font='66px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(k<0?'🎒':ITEMS[k].e,64,69);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;bagIcon[k]=new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,fog:false,sizeAttenuation:false});}return new THREE.Sprite(bagIcon[k]);}
function dropBag(e,l,own,i){
  if(bags.length>=14)rmBag(bags[0]);const bagB=mat(0x2f7df0,{emissive:col(0x0c3a8a)}),bagD=mat(0x1b3f86),g=new THREE.Group(),y=floorAt({x:e.x,y:e.y+.4,z:e.z});g.position.set(e.x,y,e.z);scene.add(g);
  mesh(box(.75,.7,.5),bagB,0,.4,0,g);mesh(box(.79,.24,.54),bagD,0,.66,0,g);mesh(box(.5,.3,.14),bagD,0,.28,.3,g);mesh(box(.12,.14,.06),mat(0xffd23f),0,.56,.3,g);
  const b=mesh(new THREE.CylinderGeometry(.3,.5,2.6,14,1,true),bagL,0,1.4,0,g,false),s=bagSprite(l.t);s.position.y=1.75;s.scale.setScalar(.075);s.renderOrder=8;g.add(s);bags.push({g,x:e.x,y,z:e.z,w:l.w,t:l.t,n:e.name||'敵',own,i,life:40,age:0});
}
function rmBag(b){scene.remove(b.g);b.g.traverse(o=>{if(o.isMesh)o.geometry.dispose();});const i=bags.indexOf(b);if(i>=0)bags.splice(i,1);}
function clearBags(){for(const b of[...bags])rmBag(b);}
const botLoot=()=>({w:Math.random()*3|0,t:Math.random()*ITEMS.length|0});
// 自分が倒れたとき: 持ち物を全部落として、友達にも知らせる
function myLoot(){const l={w:own[2]?2:own[1]?1:0,t:item,i:++bagN};dropBag({x:you.x,y:you.y,z:you.z,name:myName()},l,'me',l.i);own=[true,false,false];wp=0;setGun(me,0);item=-1;itemUI();return l;}
function stepBags(dt){
  for(const b of[...bags]){
    b.life-=dt;b.age+=dt;b.g.rotation.y+=dt*1.5;b.g.children[5].position.y=1.75+Math.sin(b.age*4)*.1;if(b.life<=0){rmBag(b);continue;}
    if(!you.alive||you.air||b.age<.5||Math.hypot(b.x-you.x,b.z-you.z)>1.5||Math.abs(b.y-you.y)>1.6)continue;
    const got=[];if(b.w&&!own[b.w]){own[b.w]=true;mag[b.w]=W[b.w].mag;pick(b.w);got.push(W[b.w].n);}if(b.t>=0&&item<0){giveItem(b.t);got.push(ITEMS[b.t].n);b.t=-1;}
    if(!got.length&&b.t>=0){if(!b.said){b.said=1;say('アイテムは 1つだけ。今のを使うと 拾える',1.6);}continue;} // アイテムがいっぱいなら残しておく
    mag=W.map(w=>w.mag);you.sh=Math.min(100,you.sh+25);snd.chest();puff(V(b.x,b.y+.6,b.z),0x4ab4ff,18,3,.09,.7);track('loot');
    say(got.length?`${b.n} の ${got.join(' と ')} を うばった！`:`${b.n} の 弾と シールドを うばった！`,2.6);send('lg',{o:b.own==='me'?Net.me:b.own,i:b.i});rmBag(b);
  }
}

// ================= ハプニング =================
// 時計で決めるので、部屋の全員に同じものが同時に起きる。45秒ごとに18秒間
const EVS=[
  {e:'🌙',n:'月の重力',d:'ふわふわ 高くとべる！'},{e:'🐔',n:'ニワトリの雨',d:'空から ニワトリ爆弾！'},{e:'⚡',n:'超スピード',d:'みんな 足がはやい！'},
  {e:'🎁',n:'おたからラッシュ',d:'チェストが ぜんぶ復活！'},{e:'👀',n:'まる見え',d:'みんなの場所が 地図にうつる！'},{e:'🔥',n:'うちまくり',d:'弾が へらない！'}];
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
  if(EV.on&&EV.k===1&&(rainT-=dt)<=0){rainT=.5;const a=R(0,6.283),r=R(2,17);addThing({k:0,x:clamp(you.x+Math.cos(a)*r,2-HALF,HALF-2),y:you.y+26,z:clamp(you.z+Math.sin(a)*r,2-NORTH,HALF-2),vx:0,vy:0,vz:0},'rain');}
}
const freeAmmo=()=>EV.on&&EV.k===5;

// ================= レベルとミッション =================
const UNLOCK={10:2,11:3,12:5,13:7,14:10}; // キャラ番号: 必要なレベル
const MIS=[['kill',5,'敵を5人たおす'],['chest',4,'チェストを4こ開ける'],['item',5,'アイテムを5回使う'],['hook',2,'フックショットを2回使う'],['chick',2,'ニワトリ爆弾を2回当てる'],['slip',2,'バナナで2人ころばせる'],['swap',2,'いれかえを2回使う'],['sticky',2,'ネバネバ玉を2回当てる'],['play',3,'3試合あそぶ'],['win',1,'1位になる'],['head',3,'ヘッドショットで3回たおす'],['jump',3,'トランポリンで3回とぶ'],['fart',2,'おならジェットを2回使う'],['mall',1,'モールか学校であそぶ'],['loot',3,'倒した相手の持ち物を3回うばう']];
const XP={kill:20,chest:5,item:4,win:80,play:25};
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
  fart(){tone(.6,.5,120,58,'sawtooth');tone(.4,.45,95,48,'square',.03);nz(.5,.5,500,120);},
  boom(d){const v=near_(d);nz(1.3*v,.55,1800,90);tone(1.1*v,.4,140,32,'triangle');tone(.3*v,.25,1500,500,'sawtooth',.05);},
  sticky(d){const v=near_(d);for(let i=0;i<3;i++)tone(.45*v,.16,300-i*50,120,'sine',i*.07);nz(.5*v,.2,600,150);},
  grow(){for(let i=0;i<5;i++)tone(.32,.14,150+i*45,240+i*70,'square',i*.055);},
  slip(d){tone(.4*near_(d),.4,1500,280,'sine');nz(.4*near_(d),.12,700,200);},
  boing(d){const v=.5*near_(d);tone(v,.22,130,620,'triangle');tone(v*.6,.2,620,300,'triangle',.2);},
  swap(){tone(.35,.18,400,1300,'triangle');tone(.35,.18,1300,400,'triangle',.12);},
  king(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(.34,.17,f,f,'square',i*.09));},
  alarm(){for(let i=0;i<3;i++)tone(.25,.12,880,880,'square',i*.22);},
  event(){[392,523,659,1047].forEach((f,i)=>tone(.35,.2,f,f*1.02,'sawtooth',i*.07));}};

// ================= 本体から呼ばれるところ =================
function funStart(){clearThings();clearBags();resetBody(you);item=-1;mxp=0;lv0=level(prog.xp).l;EV.on=false;EV.k=-1;$('evb').hidden=$('evc').hidden=true;track('play');if(G.floors)track('mall');giveItem();you.hook=null;you.kx=you.kz=you.ivx=you.ivz=0;G.dark=undefined;G.ph=undefined;
  if(G.tip){$('evb').innerHTML=`<b>${MAPS[mapI].n}</b><span>${G.tip}</span>`;$('evb').hidden=false;restart($('evb'));EV.show=5;}}
function funSpawn(){resetBody(you);you.hook=null;you.kx=you.kz=0;you.flyT=0;if(item<0)giveItem();}
function funStop(){clearThings();clearBags();for(const b of booms)scene.remove(b.o);booms=[];$('itc').hidden=$('bw').hidden=$('hint').hidden=true;$('hint').textContent='';itemCard.k=0;gMul=spMul=1;EV.on=false;$('evb').hidden=$('evc').hidden=true;resetBody(you);setBox(me,false);}
function funStep(dt){
  stepEvent(dt);stepBody(you,dt);stepHook(dt);if(you.boxT>0&&(you.boxT-=dt)<=0){you.boxT=.001;unbox();}for(const b of bots)stepBody(b,dt);stepThings(dt);stepBags(dt);
}
// 自分の見た目（update の中で毎フレーム）
function funPose(h,e){setBox(h,(e.boxT||0)>0||!!e.bx);if(e.slipT>0){h.body.rotation.x=-1.35;h.body.position.y=.25;h.g.rotation.y+=e.slipT*9;}}
// フックショット: 引っぱられている間は落ちない
function stepHook(dt){
  const h=you.hook;if(!h)return;if(!you.alive||you.air){you.hook=null;return;}h.t-=dt;const dx=h.x-you.x,dy=h.y-you.y-.9,dz=h.z-you.z,l=Math.hypot(dx,dy,dz),v=Math.min(30*dt,l)/(l||1);
  const ox=you.x,oz=you.z,oy=you.y;moveBody(you,dx*v,dz*v);if(freeAt(you.x,you.y+dy*v,you.z,.25,1.5)||dy<0)you.y=Math.max(floorAt(you),you.y+dy*v);you.vy=0;you.ground=false;
  tracer(V(you.x,you.y+1.2,you.z),V(h.x,h.y,h.z),0xffe9a0,.03,.04);const mv=Math.hypot(you.x-ox,you.y-oy,you.z-oz);h.s=mv<.04?(h.s||0)+dt:0;if(l<1.3||h.t<=0||h.s>.12){you.hook=null;you.vy=9.5;you.kx=dx/(l||1)*5;you.kz=dz/(l||1)*5;}
}
function funKill(foe){
  track('kill');if(headK)track('head');
}
function botItem(b,dt,e){ // ボットもときどきニワトリやバナナを使う
  b.itT=(b.itT??R(6,18))-dt;if(b.itT>0)return;b.itT=R(12,24);const fx_=Math.sin(b.yaw),fz=Math.cos(b.yaw);
  if(Math.random()<.5)addThing({k:0,x:b.x+fx_,y:b.y+.4,z:b.z+fz,vx:fx_*7,vy:4,vz:fz*7,i:-1},b);else addThing({k:1,x:b.x-fx_,y:b.y,z:b.z-fz,vx:-fx_*3,vy:4,vz:-fz*3,i:-1},b);
}
function funInit(){
  funNet();lvUI();$('lvb').onclick=lvPanel;$('lvok').onclick=()=>$('lvp').hidden=true;$('lvp').onclick=e=>{if(e.target===$('lvp'))$('lvp').hidden=true;};
  $('item').onclick=()=>{if(!touch)useItem();};
}
