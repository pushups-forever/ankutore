// 友達との通信。部屋の1人が親になり、全員のデータを中継する（WebRTC / PeerJS）。
// 親が抜けたら、残った人が同じコードで部屋を引き継ぐ。
const Net=(()=>{
  const PRE='minibr1-',MAX=8,ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const OPT=Object.assign({debug:0},window.MBR_BROKER||{}); // 自前の PeerServer を使うときは window.MBR_BROKER に設定
  const rnd=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>ABC[v%ABC.length]).join('');
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const me=rnd(12),states=new Map(),conns=new Map(),topics={};
  let peer=null,up=null,upSeen=0,role=null,code='',mine={},mineS='',gen=0,hostId='',dirty=new Set(),flushT=0,onChange=()=>{},onStatus=()=>{};
  const put=(c,m)=>{try{if(c&&c.open)c.send(m);}catch(e){}};
  const busy=c=>c.dataChannel&&c.dataChannel.bufferedAmount>65536;
  const status=(s,x)=>onStatus(s,x);
  const change=(left=[])=>onChange({left:left.map(peer=>({peer})),peers:[...states].map(([peer,presence])=>({peer,presence}))});
  const deliver=(i,k,d)=>{if(states.has(i)&&Object.hasOwn(topics,k))topics[k]({peer:i,data:d});};
  const okState=s=>s&&typeof s==='object'&&!Array.isArray(s)&&JSON.stringify(s).length<2000;

  // ---- 親 ----
  function flush(force){
    const n=performance.now();if(!dirty.size||(!force&&n-flushT<45))return;flushT=n;
    const a=[...dirty].map(i=>[i,i===me?mine:states.get(i)]).filter(e=>e[1]);dirty.clear();
    for(const[i,c]of conns){if(busy(c)){a.forEach(e=>dirty.add(e[0]));continue;}const b=a.filter(e=>e[0]!==i);if(b.length)put(c,{t:'s',a:b});}
  }
  function relay(from,k,d){
    if(k==='hit'){const to=d&&d.t;if(to===me)deliver(from,k,d);else put(conns.get(to),{t:'e',i:from,k,d});return;}
    for(const[i,c]of conns)if(i!==from)put(c,{t:'e',i:from,k,d});
    if(from!==me)deliver(from,k,d);
  }
  function gone(id,c){
    if(conns.get(id)!==c)return;conns.delete(id);states.delete(id);dirty.delete(id);try{c.close();}catch(e){}
    for(const o of conns.values())put(o,{t:'l',i:id});change([id]);
  }
  function accept(c){
    let id=null;
    c.on('data',m=>{
      if(role!=='host'||!m||typeof m!=='object')return;c.seen=performance.now();
      if(!id){
        if(m.t!=='h'||typeof m.i!=='string'||!/^\w{12}$/.test(m.i)||m.i===me)return;
        if(!conns.has(m.i)&&conns.size>=MAX-1){put(c,{t:'full'});setTimeout(()=>c.close(),600);return;}
        id=m.i;const old=conns.get(id);conns.set(id,c);if(old)try{old.close();}catch(e){}
        states.set(id,okState(m.s)?m.s:{});dirty.add(id);
        put(c,{t:'w',a:[[me,mine],...[...states].filter(e=>e[0]!==id)]});flush(true);change();return;
      }
      if(m.t==='p'&&okState(m.s)){states.set(id,m.s);dirty.add(id);flush();change();}
      else if(m.t==='e'&&typeof m.k==='string')relay(id,m.k,m.d);
      else if(m.t==='b')gone(id,c);
    });
    c.on('close',()=>{if(id)gone(id,c);});c.on('error',()=>{});
  }
  function tryHost(cd,g){return new Promise(res=>{
    const p=new Peer(PRE+cd,OPT),end=r=>{clearTimeout(tm);if(r!=='ok')p.destroy();res(r);},tm=setTimeout(()=>end('net'),12000);let live=false;
    p.on('open',()=>{if(live)return;if(g!==gen)return end('stop');live=true;peer=p;role='host';p.on('connection',accept);end('ok');});
    p.on('error',e=>{
      if(!live)return end(e.type==='unavailable-id'?'taken':'net');
      if(peer===p&&e.type==='unavailable-id'&&!conns.size)enter(code,'recover'); // 休止中に別の人が親を引き継いでいた
    });
  });}

  // ---- 参加する側 ----
  function tryJoin(cd,g){return new Promise(res=>{
    const p=new Peer(PRE+'c-'+rnd(12),OPT);let done=false,c=null;
    const end=r=>{if(done)return;done=true;clearTimeout(tm);if(r!=='ok')p.destroy();res(r);},tm=setTimeout(()=>end(p.open?'timeout':'net'),14000);
    p.on('error',e=>end(e.type==='peer-unavailable'?'none':'net'));
    p.on('open',()=>{
      if(done||c)return;c=p.connect(PRE+cd,{reliable:true,serialization:'json'});
      c.on('open',()=>put(c,{t:'h',i:me,s:mine}));
      c.on('data',m=>{
        if(!m||typeof m!=='object')return;
        if(!done){
          if(m.t==='full')return end('full');if(m.t!=='w')return;
          if(g!==gen)return end('stop');
          peer=p;up=c;role='guest';upSeen=performance.now();hostId=m.a&&m.a[0]&&m.a[0][0];take(m.a);end('ok');put(c,{t:'p',s:mine});change();return;
        }
        if(up!==c)return;upSeen=performance.now();
        if(m.t==='s'){take(m.a);change();}else if(m.t==='e')deliver(m.i,m.k,m.d);else if(m.t==='l'){if(states.delete(m.i))change([m.i]);}else if(m.t==='b')lost(c);
      });
      c.on('close',()=>{if(!done)end('timeout');else lost(c);});c.on('error',()=>{});
    });
  });}
  function take(a){if(Array.isArray(a))for(const e of a)if(Array.isArray(e)&&typeof e[0]==='string'&&e[0]!==me&&okState(e[1])&&(states.size<MAX||states.has(e[0])))states.set(e[0],e[1]);}
  function lost(c){if(up===c&&role==='guest')enter(code,'recover');}

  function reset(bye){
    if(bye){put(up,{t:'b'});for(const c of conns.values())put(c,{t:'b'});}
    const p=peer,left=[...states.keys()];peer=up=role=null;conns.clear();states.clear();dirty.clear();
    if(p)setTimeout(()=>p.destroy(),bye?150:0);if(left.length)change(left);
  }
  // mode: create=新しい部屋 / join=コード入力 / link=招待リンク（空なら自分が親） / recover=復帰
  async function enter(cd,mode){
    const g=++gen;reset(mode!=='recover');code=cd;status(mode==='recover'?'recover':'connecting');
    const until=performance.now()+(mode==='recover'?100000:30000);let r='';
    if(mode==='recover')await wait(200+Math.random()*1200);
    while(g===gen){
      if(mode!=='create'){
        r=await tryJoin(cd,g);if(g!==gen)return;
        if(r==='ok')return status('in');
        if(r==='full'||(r==='none'&&mode==='join')||(r==='timeout'&&mode!=='recover'))break;
      }
      if(mode==='create'||r==='none'){
        r=await tryHost(cd,g);if(g!==gen)return;
        if(r==='ok'){change();return status('in');}
        if(r==='taken'&&mode==='create')cd=code=rnd(5);
      }
      if(performance.now()>until||(r==='net'&&mode!=='recover'))break;
      await wait(500+Math.random()*1500);
    }
    if(g===gen){gen++;code='';status('fail',r);}
  }
  setInterval(()=>{
    const n=performance.now();
    if(role==='host'){
      flush(true);for(const[i,c]of[...conns]){if(n-c.seen>9000)gone(i,c);else put(c,{t:'k'});}
      if(peer.disconnected&&!peer.destroyed)try{peer.reconnect();}catch(e){}
    }else if(role==='guest'){put(up,{t:'k'});if(n-upSeen>7000)lost(up);}
  },1000);
  addEventListener('pagehide',()=>{put(up,{t:'b'});for(const c of conns.values())put(c,{t:'b'});});
  addEventListener('pageshow',e=>{if(e.persisted&&code)enter(code,'recover');});
  return{
    me,get code(){return code;},get on(){return!!role;},get role(){return role;},get host(){return role==='host'?me:hostId;},
    listen(c,s){onChange=c;onStatus=s;},on_(k,f){topics[k]=f;},
    create(){return enter(rnd(5),'create');},join(c){return enter(c,'join');},link(c){return enter(c,'link');},
    leave(){gen++;reset(true);code='';status('out');},
    clean:s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5),
    presence(s){const j=JSON.stringify(s);if(j===mineS)return;mine=s;mineS=j;if(role==='host'){dirty.add(me);flush();}else if(role==='guest'&&!busy(up))put(up,{t:'p',s});else mineS='';},
    emit(k,d){if(role==='host')relay(me,k,d);else if(role==='guest')put(up,{t:'e',k,d});},
  };
})();
