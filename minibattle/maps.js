// 新しいマップと、そのマップだけのしかけ。
// しかけの動きは時計から計算するので、部屋の全員に同じように見える。

const CLK=()=>Date.now()/1000;
// G = いまのマップのしかけ。buildMap のたびに作り直す
let G={};const MH=5; // モールの1階ぶんの高さ
const newG=()=>({dyn:[],far:[],step:[],pads:[],rides:[],hides:[],spawns:null,nav:null,floors:0,fh:MH,ice:null,lava:null,tip:''});
const dynGroup=(x=0,y=0,z=0)=>{const g=new THREE.Group();g.position.set(x,y,z);G.dyn.push(g);return g;};
const freeAt=(x,y,z,r,h=1.8)=>!around(x,z,r,o=>o.h>y+.26&&o.b<y+h);
const reserve=(x,z,w,d)=>solid(x,z,w,d,1);
const release=L=>{for(const o of L){const i=solids.indexOf(o);if(i>=0)solids.splice(i,1);}grid=null;};
// 上に向けてはね飛ばす床
function pad(x,z,y,w,d,v,c=0xff4f8b){G.pads.push({x,z,y,w,d,v});const m=mat(c,{emissive:col(c).multiplyScalar(.25)});m.userData.keep=1;const o=mesh(box(w,.12,d),m,0,0,0,dynGroup(x,y+.06,z));o.castShadow=false;return o;}

// ================= 巨大モール =================
const SHOP=[['ふくや','#e8508c'],['ほんや','#2f6fd0'],['おもちゃ','#f08a1c'],['スーパー','#2f9d55'],['フードコート','#d8342c'],['ゲーセン','#6a2fd8'],['かぐや','#9a6230'],['でんきや','#1c8fb8'],['くつや','#c43fb0'],['えいがかん','#b02038']];
const MALL=[[3,8,0,1,4, 3,2,0,7,4],[0,8,0,6,1, 0,0,8,1,2],[2,2,5,7,1, 6,6,2,0,7],[6,0,7,1,5, 5,8,3,6,2],[4,9,5,4,9, 4,5,9,2,4]];
function mall(){
  const fc=[0xe9e4da,0xdfe8ee,0xf0e2d2,0xe2ecdc,0xeadff0],wallC=mat(0xf4efe6),white=mat(0xfafafa),gold=mat(0xd9b45a),dark=mat(0x39404e),stepM=mat(0x8b93a3);
  ground(g=>{g.fillStyle='#e9e4da';g.fillRect(-110,-110,220,220);g.strokeStyle='rgba(120,110,90,.25)';g.lineWidth=.08;for(let i=-70;i<70;i+=2.5){g.beginPath();g.moveTo(i,-70);g.lineTo(i,70);g.moveTo(-70,i);g.lineTo(70,i);g.stroke();}
    g.fillStyle='#cfa76a';g.fillRect(-36,-.6,72,1.2);g.fillStyle='#d6e6ee';g.beginPath();g.arc(-25,0,6,0,7);g.arc(25,0,6,0,7);g.fill();},0xbfc8d0);
  const B=(x0,z0,x1,z1,y,c)=>{block((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,y,c,y-.3,'#cfc9bd');mesh(box(x1-x0-.02,.04,z1-z0-.02),white,(x0+x1)/2,y-.33,(z0+z1)/2);};
  // 外の壁と屋根
  for(const s of[-1,1]){block(0,s*40.2,100.8,.4,25,wallC);block(s*50.2,0,.4,80,25,wallC);}
  block(0,0,100.8,80.8,25.4,white,25);
  {const m=new THREE.MeshBasicMaterial({color:0xbfeaff,toneMapped:false}),o=mesh(new THREE.PlaneGeometry(70,17),m,0,24.97,0,into,false);o.rotation.x=Math.PI/2;for(let i=-7;i<=7;i++)mesh(box(.25,.12,17),white,i*5,24.93,0);}
  // 手すり（弾は通る）。gaps = あける所
  const rail=(x0,z0,x1,z1,y,gaps=[])=>{const al=x0!==x1,L=al?x1-x0:z1-z0,o=al?x0:z0;let p=0;const put=(a,b)=>{if(b-a<.15)return;const m=(a+b)/2+o,l=b-a,x=al?m:x0,z=al?z0:m;mesh(box(al?l:.1,.1,al?.1:l),gold,x,y+1.08,z);mesh(box(al?l:.05,.06,al?.05:l),white,x,y+.55,z);for(let i=0;i<=l;i+=2.5)mesh(box(.07,1.05,.07),white,al?m-l/2+i:x0,y+.52,al?z0:m-l/2+i);solid(x,z,al?l:.14,al?.14:l,y+1.1,y).thin=1;};
    for(const[a,b]of gaps){put(p,a-o);p=b-o;}put(p,L);};
  // 階ごとの色の帯と、ふきぬけの旗
  const FC=[0xf0503f,0x3a86e0,0x35b06a,0xffa52e,0x9a5ae0];for(let f=1;f<5;f++)for(const s of[-1,1]){mesh(box(72,.42,.08),mat(FC[f],{emissive:col(FC[f]).multiplyScalar(.35)}),0,f*MH-.12,s*8.96);mesh(box(.08,.42,18),mat(FC[f],{emissive:col(FC[f]).multiplyScalar(.35)}),s*35.96,f*MH-.12,0);}
  for(const x of[-29,-22,22,29])for(const s of[-1,1]){mesh(box(1.8,6,.06),mat(FC[(x+s+60)%5|0]),x,20.4,s*5);mesh(box(2,.12,.12),gold,x,23.4,s*5);mesh(box(.04,1.6,.04),gold,x,24.2,s*5);}
  for(let f=0;f<5;f++){const c=mat(new THREE.Color(FC[f]).lerp(new THREE.Color(0xffffff),.3).getHex());for(const s of[-1,1]){mesh(box(92,.04,2.6),c,0,f*MH+.02,s*12.4,into,false).receiveShadow=true;mesh(box(2.6,.04,22.2),c,s*42.6,f*MH+.02,0,into,false).receiveShadow=true;}}
  [[-25,0xff6b5e,0xffe27a],[25,0x4a9af0,0xffffff],[-9,0x4fc98a,0xffe27a]].forEach(([x,a,b],k)=>{const g=dynGroup(x,0,0),A=mat(a),C=mat(b);for(let i=0;i<10;i++)mesh(new THREE.SphereGeometry(2.3,4,14,i*Math.PI/5,Math.PI/5),i%2?A:C,0,3.6,0,g);mesh(new THREE.CylinderGeometry(1.05,.55,1.2,12,1,true),A,0,1.05,0,g);mesh(box(1.1,.8,1.1),mat(0xa9713c),0,-.5,0,g);for(const u of[-.45,.45])for(const v of[-.45,.45])mesh(box(.05,1.2,.05),gold,u,.3,v,g);batch(g,1);
    G.step.push((dt,t)=>{g.position.y=14+k*1.5+Math.sin(t*.5+k*2)*1.6;g.rotation.y=t*.15;});});
  const lamps=[],fs_={};
  for(let f=0;f<5;f++){
    const y=f*MH,fm=mat(fc[f]);
    if(f){B(-50,-40,50,-9,y,fm);B(-50,9,50,40,y,fm);B(-50,-9,-36,9,y,fm);B(36,-9,50,9,y,fm);for(const[a,b]of[[-4,4],[14,18],[-18,-14]])B(a,-9,b,9,y,fm);
      const G_=[[-18,-14],[-4,4],[14,18]];for(const s of[-1,1]){rail(-36,s*9,36,s*9,y,G_);rail(s*36,-9,s*36,9,y,[[-2.6,2.6]]);}
      // 橋の手すり: エスカレーターの口だけあける
      rail(4,-9,4,9,y,f<4?[[-5.6,-2.4]]:[]);rail(-4,-9,-4,9,y,f<4?[[2.4,5.6]]:[]);rail(14,-9,14,9,y,[[-5.6,-2.4]]);rail(-14,-9,-14,9,y,[[2.4,5.6]]);rail(18,-9,18,9,y);rail(-18,-9,-18,9,y);}
    // エスカレーター: 東は上り、西は下り
    if(f<4)for(const s of[-1,1]){const z=s*-4,w=3;for(let i=0;i<20;i++)block(s*(4.25+i*.5),z,.5,w,y+(i+1)*.25,stepM,y+Math.max(0,(i-3)*.25),'#8b93a3');
      for(const q of[-1,1]){const r=mesh(box(11.4,.14,.16),mat(s>0?0x2fae66:0xe0564a),s*9,y+3.35,z+q*1.5);r.rotation.z=s*Math.atan(.5);const k=mesh(box(11.2,.7,.06),white,s*9,y+2.95,z+q*1.5);k.rotation.z=s*Math.atan(.5);}
      G.esc=G.esc||[];G.esc.push({s,y,z});}
    // 店
    for(const s of[-1,1]){
      wallRun(-50,s*17,50,s*17,MH-.3,wallC,[0,1,2,3,4].flatMap(i=>[[i*20+4,5,'w'],[i*20+10,4,'d'],[i*20+16,5,'w']]),.3,y);
      for(const x of[-30,-10,10,30])wallRun(x,s<0?-40:17,x,s<0?-17:40,MH-.3,wallC,(x/20+f+(s>0?1:0))%2?[[s<0?4:19,2.4,'d']]:[],.25,y);
      for(let i=0;i<5;i++){const t=MALL[f][(s>0?5:0)+i],bx=-40+i*20;shop(t,bx,s,y,f*10+i);
        front(t,bx,s,y);for(const u of[-5,5])for(const v of[6,16])lamps.push([bx+u,y+MH-.38,s*(17+v)]);}
      for(let x=-42;x<=42;x+=14)lamps.push([x,y+MH-.38,s*13]);lamps.push([s*43,y+MH-.38,0]);
      // はしの広場
      for(const z of[-6,6]){plant(s*47.5,y,z);}block(s*48.6,0,1.4,2.2,y+2.1,[0xd8342c,0x2f6fd0,0x2f9d55,0xf08a1c,0x6a2fd8][f],y);block(s*45.5,s*-11,3.4,1,y+.5,0xa9713c,y);
      const win=mesh(new THREE.PlaneGeometry(24,3),new THREE.MeshBasicMaterial({color:0xa8dcff,toneMapped:false}),s*49.95,y+2.6,0,into,false);win.rotation.y=-s*Math.PI/2;
      sign(`${f+1}F`,s*35.6,y+3.7,0,3,1.5,'#39404e','#ffd23f',s*Math.PI/2,true);
    }
    for(const x of[-28,-9,9,28])for(const s of[-1,1]){block(x,s*15.6,2.4,.7,y+.5,0xa9713c,y);plant(x+2,y,s*15.6);}
  }
  for(const t in fs_){const q=sign(SHOP[t][0],0,0,0,9,1.25,SHOP[t][1],'#fff',0,true),im=new THREE.InstancedMesh(q.geometry,q.material,fs_[t].length),o=new THREE.Object3D();fs_[t].forEach((p,i)=>{o.position.set(p[0],p[1],p[2]);o.rotation.y=p[3];o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.frustumCulled=false;into.remove(q);into.add(im);}
  function front(t,bx,s,y){
    const c=new THREE.Color(SHOP[t][1]),z=s*16.8,F=mat(c.clone().multiplyScalar(.9).getHex()),L=mat(c.clone().lerp(new THREE.Color(0xffffff),.72).getHex());
    for(const a of[-1,1]){mesh(box(2.3,MH-.3,.1),L,bx+a*8.75,y+MH/2-.15,z);mesh(box(1.46,MH-.3,.1),L,bx+a*2.78,y+MH/2-.15,z);mesh(box(5.2,1,.12),F,bx+a*6,y+.5,z);mesh(box(4.6,.1,.5),gold,bx+a*6,y+1.02,z);
      for(let i=0;i<8;i++)mesh(box(.64,.1,1.5),i%2?white:F,bx+a*6-2.24+i*.64,y+2.9,z-s*.7).rotation.x=s*.42;}
    mesh(box(18.6,1.75,.1),F,bx,y+3.82,z);(fs_[t]||(fs_[t]=[])).push([bx,y+3.86,z-s*.09,s<0?0:Math.PI]);mesh(box(9.3,.08,.16),mat_(0xffe27a),bx,y+4.56,z-s*.06);mesh(box(9.3,.08,.16),mat_(0xffe27a),bx,y+3.18,z-s*.06);
  }
  function plant(x,y,z){mesh(new THREE.CylinderGeometry(.4,.3,.6,10),white,x,y+.3,z);const o=mesh(ico,leafs[1],x,y+1.15,z);o.scale.set(.7,.85,.7);solid(x,z,.7,.7,y+1.3,y);}
  // 1階の噴水とステージ
  for(const s of[-1,1]){const x=s*25;mesh(new THREE.CylinderGeometry(3.4,3.6,.6,24),white,x,.3,0);mesh(new THREE.CylinderGeometry(3.1,3.1,.1,24),mat(0x49b8e8,{emissive:col(0x1f6f98)}),x,.58,0);mesh(new THREE.CylinderGeometry(.5,.9,2.2,12),white,x,1.1,0);solid(x,0,5.6,5.6,.62);solid(x,0,1.4,1.4,2.2);}
  {const t=mesh(new THREE.ConeGeometry(2,6,8),leafs[0],9,3.6,4);mesh(new THREE.ConeGeometry(1.4,4,8),leafs[1],9,6.2,4);mesh(new THREE.CylinderGeometry(.4,.5,1,8),trunkM,9,.5,4);solid(9,4,1.6,1.6,5);}
  // 明かり（停電で消える）
  const lm=new THREE.MeshBasicMaterial({color:0xfffbe8,toneMapped:false}),im=new THREE.InstancedMesh(box(2.4,.06,1.1),lm,lamps.length),o=new THREE.Object3D();lamps.forEach((p,i)=>{o.position.set(...p);o.updateMatrix();im.setMatrixAt(i,o.matrix);});G.dyn.push(im);
  // ガラスのエレベーター（乗ると上下する）
  for(const s of[-1,1]){const g=dynGroup(s*33.4,0,0),c=mat(0xffd23f);mesh(box(5,.25,5),c,0,-.125,0,g);for(const a of[-2.35,2.35])for(const b of[-2.35,2.35])mesh(box(.12,3.2,.12),c,a,1.6,b,g);mesh(box(5,.12,5),c,0,3.2,0,g);{const x=g.position.x;g.position.x=0;batch(g,1);g.position.x=x;}
    for(const z of[-2.7,2.7])mesh(box(.3,25,.3),dark,s*35.7,12.5,z);
    G.rides.push({g,w:5,d:5,at:t=>{const q=(t+(s>0?0:20))%40,k=q<20?q:40-q,i=Math.min(4,Math.floor(k/4.4)),u=clamp((k-i*4.4-2.4)/2,0,1);return{x:s*33.4,z:0,y:Math.min(20,(i+(i<4?u*u*(3-2*u):0))*MH)+.02};}});}
  // 道順（ボットが階を移動するため）とスタート位置
  const N=[],id=(f,x,z)=>{const y=f*MH;let i=N.findIndex(n=>n.x===x&&n.z===z&&n.y===y);if(i<0){i=N.length;N.push({x,y,z,to:[]});}return i;},link=(a,b,one)=>{N[a].to.push(b);if(!one)N[b].to.push(a);};
  G.spawns=[];
  for(let f=0;f<5;f++){const X=[-40,-20,-16,0,16,20,40];for(const s of[-1,1]){const z=s*12.5;for(let i=0;i<6;i++)link(id(f,X[i],z),id(f,X[i+1],z));for(const x of[-40,-20,0,20,40]){link(id(f,x,z),id(f,x,s*19.5));G.spawns.push([x,f*MH,s*19.5]);for(const u of[-7,7])for(const v of[9,14.5,20])if(freeAt(x+u,f*MH,s*(17+v),.6))G.spawns.push([x+u,f*MH,s*(17+v)]);}for(const x of[-16,0,16])link(id(f,x,z),id(f,x,0));link(id(f,s*40,-12.5),id(f,s*42,0));link(id(f,s*40,12.5),id(f,s*42,0));G.spawns.push([s*42,f*MH,0]);}
    link(id(f,0,0),id(f,3,-4));link(id(f,0,0),id(f,-3,4));link(id(f,16,0),id(f,15.5,-4));link(id(f,-16,0),id(f,-15.5,4));if(f<4){link(id(f,3,-4),id(f+1,15.5,-4),1);link(id(f+1,-15.5,4),id(f,-3,4),1);}}
  G.nav=N;G.floors=5;
  // 停電: 60秒ごとに12秒間
  G.step.push((dt,t)=>{const q=t%60,off=q>40&&q<52;if(off!==G.dark){G.dark=off;if(state==='play'&&off){say('停電だ！ いまのうちに かくれろ',2.5);tone(.5,.6,300,40,'sawtooth');}if(state==='play'&&!off&&G.lit!==undefined)fsnd.boing(4);}
    G.lit=(G.lit??1)+((off?0:1)-(G.lit??1))*Math.min(1,dt*6);const m=MAPS[mapI];hemi.intensity=m.hemi[2]*(.13+.87*G.lit);sun.intensity=m.sun[1]*(.06+.94*G.lit);lm.color.setRGB(G.lit,G.lit*.98,G.lit*.9+.05);});
  G.step.push(dt=>{for(const e of[...(you.alive&&!you.air?[you]:[]),...bots])for(const k of G.esc){const a=e.x*k.s;if(a>3.9&&a<14.3&&Math.abs(e.z-k.z)<1.7&&e.y>k.y-.1&&e.y<k.y+MH+.4&&e.ground){moveBody(e,(k.s>0?1:1)*1.7*dt,0);break;}}});
  world.noShadow=true;G.tip='5階建て！ 服の中や クローゼットに かくれられる';
  const C=[];for(let f=0;f<5;f++)for(const s of[-1,1])for(const i of[0,2,4,1,3].slice(0,f%2?3:2)){const u=(i+f)%2?-8.4:8.4;let v=21;while(v>5&&!freeAt(-40+i*20+u,f*MH,s*(17+v),.75))v-=.7;C.push([-40+i*20+u,s*(17+v),f*MH]);}
  for(let f=0;f<5;f++)C.push([f%2?-45:45,f%2?7:-7,f*MH]);return C;
}
// 店の中。bx = 店のまん中、s = 北(-1)か南(1)、y = 床の高さ。入口から奥へ v 0〜23
function shop(t,bx,s,y,k){
  const Z=v=>s*(17+v),b=(u,v,w,d,h,c,lo=0)=>block(bx+u,Z(v),w,d,y+h,c,y+lo),m=(u,v,w,h,d,c,hy)=>mesh(box(w,h,d),typeof c==='number'?mat(c):c,bx+u,y+hy,Z(v)),K=[0xe8504a,0x3f8fd4,0xf2c53a,0x3fae86,0xb060d8,0xf08ab0],glow=c=>mat_(c);
  const[wc,lc]=[[0xf6b6cf,0xf3dbe4],[0x8fb4e0,0xc79a62],[0xffd24a,0x7fd0f0],[0x9fdcae,0xf2f4ee],[0xff9a6a,0xf7dfae],[0x3a2a6a,0x2a2348],[0xd9b98c,0xb98a58],[0x6fc4de,0x4a5568],[0xe3a6dc,0xf0e4f2],[0x6a1828,0x4a1420]][t];
  mesh(box(19.6,.05,22.6),mat(lc),bx,y+.03,Z(11.6),into,false).receiveShadow=true;mesh(box(19.7,MH-.35,.06),mat(wc),bx,y+MH/2-.17,Z(22.9),into,false);for(const a of[-1,1])for(const[v0,v1]of[[.3,2.6],[5.4,17.6],[20.4,22.9]])mesh(box(.06,MH-.35,v1-v0),mat(wc),bx+a*9.82,y+MH/2-.17,Z((v0+v1)/2),into,false);
  const counter=(u,v,c=0xa9713c)=>{b(u,v,4,1,1.05,c);m(u+1,v,.6,.4,.5,0x2b3038,1.25);};
  const goods=(u,v,w,h0)=>{for(let i=0;i<w/.7;i++)m(u-w/2+.4+i*.7,v,.5,.36,.8,K[(i*3+k+(h0*5|0))%6],h0);};
  const rack=(u,v,w=3.2)=>{m(u,v,w,.06,.06,0xb8c0c8,1.95);for(const a of[-1,1])m(u+a*w/2,v,.07,1.95,.9,0xb8c0c8,.97);for(let i=0;i<w/.3-1;i++)m(u-w/2+.25+i*.3,v,.17,1.5,.85+.15*(i%2),K[(i+k)%6],1.12);G.hides.push({x:bx+u,y,z:Z(v),w:w/2+.1,d:.55});};
  const closet=(u,v)=>{const c=[0x8a5a30,0xb8804a,0x6f7f95][(u+v+20)%3|0];for(const a of[-1,1])m(u+a*.8,v,.08,2.5,1.5,c,1.25);m(u,v+.72,1.6,2.5,.08,c,1.25);m(u,v,1.7,.1,1.5,c,2.5);m(u-.42,v-.74,.72,2.4,.06,c,1.22);m(u+.42,v-.74,.72,2.4,.06,c,1.22);m(u-.12,v-.79,.05,.3,.05,0xffd23f,1.2);m(u+.12,v-.79,.05,.3,.05,0xffd23f,1.2);G.hides.push({x:bx+u,y,z:Z(v),w:.75,d:.7});};
  if(t===0){for(const v of[5.5,10.5,15.5])for(const u of[-6.5,6.5])rack(u,v);rack(-2.9,8,1.8);rack(2.9,13,1.8);counter(0,20,0xf4c2d4);for(const u of[-3.2,3.2]){m(u,2.5,.5,.1,.5,0xffffff,.05);const o=mesh(new THREE.CylinderGeometry(.22,.16,.9,10),mat(K[(k+2)%6]),bx+u,y+1.25,Z(2.5));mesh(new THREE.SphereGeometry(.17,10,8),mat(0xf0e6dc),bx+u,y+1.95,Z(2.5));m(u,2.5,.12,.8,.12,0xf0e6dc,.45);solid(bx+u,Z(2.5),.5,.5,y+2,y);}closet(-8.6,20.5);closet(-6.6,20.5);}
  else if(t===1){for(const v of[6,10,14,18])for(const u of[-5.8,5.8]){b(u,v,6.6,.8,2.5,0x8a5a30);for(const h of[.5,1.2,1.9])for(let i=0;i<9;i++)m(u-2.9+i*.72,v,.6,.5,.86,K[(i*5+v+k)%6|0],h);}counter(0,21);}
  else if(t===2){for(const[u,v,h]of[[-6,6,1.5],[-6,7.6,3],[6,7,1.5],[6,16,3],[-5,15,1.5],[7.6,16,1.5]]){b(u,v,1.5,1.5,h,K[(u+v+30)%6|0]);}for(const[u,v,r]of[[-2.6,12,.9],[3,9,.7],[2.4,18,1]]){mesh(new THREE.SphereGeometry(r,16,12),mat(K[(v+k)%6|0]),bx+u,y+r,Z(v));solid(bx+u,Z(v),r*1.5,r*1.5,y+r*1.8,y);}pad(bx-6.5,Z(20),y,3.6,3.6,11);pad(bx+6,Z(12),y,2.6,2.6,11,0x36b8ff);counter(0,21.3,0xf2c53a);}
  else if(t===3){for(const u of[-7,-3.6,3.6,7]){b(u,12,1,13,1.7,0xdfe4ea);for(const h of[.5,1.15,1.72])for(let i=0;i<16;i++)m(u,6+i*.78,1.06,.34,.5,K[(i+h*4+k)%6|0],h);}for(const u of[-4,4])counter(u,3.4,0x2f9d55);b(0,21.5,12,1.4,1.9,0x9fd8f0);}
  else if(t===4){for(const v of[5,9.5,14])for(const u of[-6.5,-2.6,2.6,6.5]){if(Math.abs(u)<3&&v<6)continue;mesh(new THREE.CylinderGeometry(.9,.9,.08,16),mat(0xffffff),bx+u,y+.9,Z(v));m(u,v,.14,.9,.14,0x5a6472,.45);solid(bx+u,Z(v),1.3,1.3,y+.95,y);for(const a of[-1,1])m(u+a*1.25,v,.5,.5,.5,K[(k+v)%6|0],.25);}b(0,19,16,1,1.15,0xd8342c);for(const u of[-5.3,0,5.3]){m(u,22.4,4.6,1.1,.15,mat_([0xffb340,0xff6a5a,0x5ad08a][(u+6)/5|0]),3.1);}goods(0,19,14,1.35);}
  else if(t===5){for(const u of[-7.5,-4.6,4.6,7.5])for(const v of[6,11,16])for(const q of[0]){const c=K[(u+v+k+30)%6|0];b(u,v,1.3,1.1,2.1,0x232833);m(u,v-.57,1,.7,.05,mat_(c),1.5);m(u,v,1.34,.3,1.14,mat_(c),2.15);m(u,v-.75,1.1,.1,.5,0x8d97a1,1);}b(0,20,6,2.4,.9,0x2a8a50);for(const u of[-2.9,2.9])m(u,20,.2,.3,2.5,0x7a4a2c,1);}
  else if(t===6){for(const[u,v]of[[-6,7],[6,14]]){b(u,v,3,4.4,.7,0xf4f0ea);m(u,v+1.6,2.6,.25,.9,0xffffff,.82);m(u,v-.6,3.05,.1,3,K[(k+u+8)%6|0],.72);b(u,v+2.3,3.2,.2,1.5,0x8a5a30);}for(const[u,v]of[[6,6],[-6,15.5]]){b(u,v,3.6,1.3,.6,K[(k+v)%6|0]);b(u,v+.8,3.6,.4,1.3,K[(k+v)%6|0]);}closet(-8.6,20.5);closet(8.6,20.5);closet(6.4,20.5);closet(-3.4,13);closet(3.6,19);}
  else if(t===7){for(const v of[6,11,16])for(const u of[-6,6]){b(u,v,5.4,.7,.9,0x39404e);for(const a of[-1.7,0,1.7]){m(u+a,v,1.5,.95,.1,0x14171f,1.5);m(u+a,v-.06,1.36,.8,.05,mat_([0x49b8ff,0x7dffb0,0xff8ad0][(a+2+k)%3|0]),1.5);}}for(let i=0;i<4;i++)m(-6+i*4,22.6,3.4,2,.1,mat_([0x3f8fff,0xff6a9a,0x6affc0,0xffd24a][(i+k)%4]),2.4);counter(0,19,0x1c8fb8);}
  else if(t===8){for(const v of[6,10.5,15])for(const u of[-6.2,6.2]){b(u,v,5.6,.9,1.5,0xf4f0ea);for(const h of[.5,1.02,1.6])for(let i=0;i<7;i++){m(u-2.3+i*.77,v,.24,.2,.95,K[(i+k+h*3)%6|0],h);}}b(0,12,1.4,3,.55,0xc43fb0);counter(0,20.5,0xc43fb0);closet(8.6,20.5);}
  else{for(let r=0;r<6;r++)for(const u of[-5.6,5.6]){b(u,5+r*2.4,6.4,1,.55,0xb02038);b(u,5.45+r*2.4,6.4,.25,1.3,0x8a1428);}m(0,22.5,16,3.4,.1,mat_(0xfff4d8),2.5);sign('ニワトリ大作戦',bx,y+2.6,Z(22.35),12,2.2,'#20264a','#ffd23f',s<0?0:Math.PI,true);}
}
const glowC={};const mat_=c=>glowC[c]||(glowC[c]=mat(c,{emissive:col(c).multiplyScalar(.75)}));

// ================= 学校 =================
// 3階建ての校舎が中庭をぐるっと囲む。どの階も一周できて、屋上にも出られる
function deck(R,y,c,holes,ceil){let L=[R];for(const h of holes)L=L.flatMap(([a,b,e,f])=>{const x0=Math.max(a,h[0]),z0=Math.max(b,h[1]),x1=Math.min(e,h[2]),z1=Math.min(f,h[3]);return x0>=x1||z0>=z1?[[a,b,e,f]]:[[a,b,e,z0],[a,z1,e,f],[a,z0,x0,z1],[x1,z0,e,z1]].filter(q=>q[2]-q[0]>.02&&q[3]-q[1]>.02);});if(ceil){const M=mat(0xffffff,{emissive:new THREE.Color(.34,.33,.3)});for(const[a,b,e,f]of L)mesh(box(e-a,.05,f-b),M,(a+e)/2,y,(b+f)/2,into,false);return;}for(const[a,b,e,f]of L)slab((a+e)/2,(b+f)/2,e-a,f-b,y,c);}
const ROOM=['教室','おんがくしつ','りかしつ','としょしつ','ほけんしつ','きゅうしょくしつ','トイレ','しょくいんしつ','パソコンしつ','たいいくかん'];
// [北の5部屋, 南の5部屋, 西の2部屋, 東の2部屋]
const SCH=[[[0,7,0,2,0],[9,9,5,4,0],[6,0],[0,6]],[[0,1,0,8,0],[9,9,3,0,1],[0,6],[6,0]],[[2,0,3,0,8],[0,4,0,1,0],[6,0],[0,6]]];
function school(){
  ground(g=>{g.fillStyle='#d8c08c';g.fillRect(-110,-110,220,220);speck(g,5000,'rgba(255,245,210,.25)','rgba(110,80,40,.16)');g.fillStyle='#7fb35c';g.fillRect(-30,-24,60,32);g.fillRect(-110,-110,220,62);g.fillRect(-110,-110,62,220);g.fillRect(48,-110,62,220);
    g.fillStyle='#d9d3c4';for(const x of[-17.6,0,17.6])g.fillRect(x-1.6,-24,3.2,32);g.fillRect(-30,-9.6,60,3.2);g.beginPath();g.arc(0,-8,6,0,7);g.fill();g.fillRect(-3,28,6,70);
    g.strokeStyle='#fff';g.lineWidth=.25;g.strokeRect(-26,33,40,20);g.beginPath();g.moveTo(-6,33);g.lineTo(-6,53);g.stroke();g.beginPath();g.arc(-6,43,4,0,7);g.stroke();},0x86b562);
  const W=mat(0xf6eedb),I=mat(0xe8f0e2),H=3.5,fw=mat(0xcf9f63),co=mat(0xbfd6c8),rf=mat(0xc9cdd2),st=mat(0xb9bdc4),XS=[-35.2,-17.6,0,17.6,35.2];G.fh=FL;G.floors=4;
  plate(0,-34,88,20,fw,.05);plate(0,18,88,20,fw,.05);for(const s of[-1,1])plate(s*37,-8,14,32,fw,.05);
  const lampsS=[];
  // 階段: 西と東に1つずつ。階ごとに場所がずれる
  const stair=(f,s)=>{const q=f%2?[-5,1]:[-21,-15];return s<0?[q[0],1]:[q[1],-1];},hole=(f,s)=>{const q=f%2?[-5,1]:[-21,-15];return s<0?[-32.3,q[0],-30.15,q[1]]:[30.15,q[0],32.3,q[1]];};
  for(let f=0;f<3;f++){
    const y=f*FL,win=x=>[x+44,3.6,'w'],gym=i=>f<2&&i<2;
    for(const[z0,z1,z2,k]of[[-44,-29,-24,0],[28,13,8,1]]){
      wallRun(-44,z0,44,z0,H,W,XS.flatMap((x,i)=>k&&gym(i)?(f?[win(x-5),win(x+5)]:[]):[win(x-5.4),[x+44,3,!f&&i%2?'d':'w'],win(x+5.4)]).concat(k&&!f?[[17.6,5,'d']]:[]),.3,y);
      wallRun(-44,z1,44,z1,H,I,XS.flatMap((x,i)=>k&&gym(i)?(f?[win(x-4.5),win(x+4.5)]:[]):[[x+38.6,4,'w'],[x+44,3.2,'d'],[x+49.4,4,'w']]).concat(k&&!f?[[17.6,5,'d']]:[]),.2,y);
      wallRun(-44,z2,44,z2,H,W,[[11.5,4.6,'d'],[76.5,4.6,'d'],...[-25,-17.6,-9,0,9,17.6,25].map((x,i)=>[x+44,i%2?3.6:4,!f&&i%2?'d':'w'])],.3,y);
      for(let i=0;i<4;i++)if(!(k&&f<2&&i===0))wallRun(-26.4+i*17.6,Math.min(z0,z1),-26.4+i*17.6,Math.max(z0,z1),H,I,k&&f<2&&i===1?[]:[[k?4:11,2.6,'d']],.2,y);
      for(const s of[-1,1])wallRun(s*44,Math.min(z0,z2),s*44,Math.max(z0,z2),H,W,k?[[2.5,3,f?'w':'d'],[12.5,4,'w']]:[[7.5,4,'w'],[17.5,3,f?'w':'d']],.3,y);
    }
    for(const s of[-1,1]){wallRun(s*44,-24,s*44,8,H,W,[[5,3.4,'w'],[11,3.4,'w'],[21,3.4,'w'],[27,3.4,'w']],.3,y);wallRun(s*35,-24,s*35,8,H,I,[[8,3.2,'d'],[24,3.2,'d']],.2,y);wallRun(Math.min(s*35,s*44),-8,Math.max(s*35,s*44),-8,H,I,[],.2,y);
      wallRun(s*30,-24,s*30,8,H,W,[[4,3.4,'w'],[10,3.4,'w'],[16,3.4,f?'w':'d'],[22,3.4,'w'],[28,3.4,'w']],.3,y);const[z,dir]=stair(f,s);flight(s*31.2,z,y,false,dir,2,st);}
    const hs=[hole(f,-1),hole(f,1)],c=f===2?rf:fw;if(!f)hs.push([-43.85,13.15,-9,27.85]);for(const R of[[-44.2,-44.2,44.2,-23.85],[-44.2,7.85,44.2,28.2],[-44.2,-23.85,-29.85,7.85],[29.85,-23.85,44.2,7.85]])deck(R,y+H,c,hs);
    // 明るい天井と電灯
    for(const R of[[-43.8,-43.8,43.8,-24.2],[-43.8,8.2,43.8,27.8],[-43.8,-23.8,-30.2,7.8],[30.2,-23.8,43.8,7.8]])deck(R,y+H-.03,c,hs,1);
    for(const x of XS)for(const z of[-40,-33,17,24])if(!(z>0&&f===0&&x<-9))lampsS.push([x-4,y+H-.06,z],[x+4,y+H-.06,z]);for(let x=-40;x<=40;x+=10)for(const z of[-26.5,10.5])lampsS.push([x,y+H-.06,z]);for(const s of[-1,1])for(const z of[-20,-12,-4,4])lampsS.push([s*39.5,y+H-.06,z]);
    // 廊下の色、手洗い場、けいじ板
    for(const z of[-26.5,10.5])plate(0,z,87,4.4,co,y+.06);for(const s of[-1,1])plate(s*33.6,-8,2.6,31,co,y+.06);
    for(const x of[-22,13.2,-4.5]){const z=-24.55;block(x,z,3,.7,y+.95,0xdfe6ea,y);mesh(box(2.8,.5,.06),mat(0xbfe4f4),x,y+1.35,z+.33);for(const a of[-1,0,1])mesh(box(.07,.25,.3),mat(0x8d97a1),x+a*.9,y+1.1,z+.1);}
    for(const x of[-26.4,-8.8,8.8,26.4])for(const[z,q]of[[-28.86,1],[12.86,-1]]){mesh(box(2,1.2,.07),mat(0x3f7a5a),x,y+1.75,z);for(let i=0;i<4;i++)mesh(box(.36,.5,.04),mat([0xffe27a,0xff9a9a,0x9ad0ff,0xffffff][i]),x-.66+i*.44,y+1.75+(i%2?.12:-.1),z+q*.05);mesh(new THREE.CylinderGeometry(.13,.13,.55,10),mat(0xe03a2f),x+1.35,y+.32,z+q*.2);}
    const SC=SCH[f];XS.forEach((x,i)=>{room(SC[0][i],x,-29,0,y,f*20+i);if(!(f<2&&i<2))room(SC[1][i],x,13,2,y,f*20+i+5);});[-16,0].forEach((z,i)=>{room(SC[2][i],-35,z,1,y,f*20+10+i);room(SC[3][i],35,z,3,y,f*20+12+i);});
  }
  {const im=new THREE.InstancedMesh(box(2,.05,.5),new THREE.MeshBasicMaterial({color:0xfffbe8,toneMapped:false}),lampsS.length),o=new THREE.Object3D();lampsS.forEach((p,i)=>{o.position.set(...p);o.updateMatrix();im.setMatrixAt(i,o.matrix);});into.add(im);}
  // げた箱（中庭の入口）
  for(const x of[-5,5,-22.6,22.6])for(const z of[-27.7,11.9]){block(x,z,3,.6,1.9,0xa9713c);for(let i=0;i<5;i++)for(let j=0;j<3;j++)mesh(box(.46,.45,.06),mat((i+j)%3?0xf0e4cc:0x7fb0e0),x-1.16+i*.58,.4+j*.6,z+(z<0?.31:-.31));}
  // 体育館（2階分の高さ）
  {const x=-26.4,z=20.5,l=mat(0xffffff);plate(x,z,34.6,14.6,0xe0aa62,.07);for(const a of[[x,z,.12,14],[x,14,32,.12],[x,27,32,.12],[x-16,z,.12,13],[x+16,z,.12,13]])plate(...a,l,.09);
    for(const s of[-1,1]){mesh(box(.1,1.3,2),l,x+s*17,3.5,z);mesh(box(.3,.1,.1),mat(0x8d97a1),x+s*16.6,3.05,z);const r=mesh(new THREE.TorusGeometry(.36,.045,6,16),mat(0xe8602c),x+s*16.3,3.05,z);r.rotation.x=Math.PI/2;}
    block(x-14.8,z,4.5,9,1,0xa9713c);block(x-11.8,z+3.4,1.6,2,.5,0xa9713c);mesh(box(.1,4.4,12),mat(0xb02038),x-17.3,3.2,z);
    for(const[a,b]of[[-7,-4],[1,3.5],[6,-4],[10,4.2]]){for(let i=0;i<4;i++)mesh(box(2.4-i*.14,.33,1.1-i*.1),mat(i===3?0xffffff:0xc98d4c),x+a,.17+i*.33,z+b);solid(x+a,z+b,2.4,1.1,1.32);}pad(x+3.6,z-2,.06,3,3,12.5,0x36b8ff);pad(x-4,z+3,.06,3,3,12.5,0xffd23f);
    for(let i=0;i<5;i++){mesh(new THREE.SphereGeometry(.3,12,8),mat(0xe8762c),x+14+(i%3)*.5,.35,z-5.6+i*.3);}block(x+15,z+5.6,2.6,1.6,1.3,0x8d97a1);sign('たいいくかん',-26.4,3.1,12.86,4,.6,'#e7d3b0','#7a4a2c',Math.PI);}
  // 屋上
  {const y=3*FL;const P=(x0,z0,x1,z1)=>{const al=x0!==x1,L=al?x1-x0:z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;block(x,z,al?L:.3,al?.3:L,y+.95,0xf6eedb,y);};P(-44,-44,44,-44);P(-44,28,44,28);P(-44,-44,-44,28);P(44,-44,44,28);P(-30,-24,30,-24);P(-30,8,30,8);P(-30,-24,-30,8);P(30,-24,30,8);
    for(const[x,z]of[[-12,-35],[12,20]]){block(x,z,6,5,y+2.8,0xe6dfcd,y,'#e9dcc0');mesh(new THREE.CylinderGeometry(1.4,1.4,2.4,16),mat(0xe8eef2),x+9,y+1.7,z);solid(x+9,z,2.2,2.2,y+2.9,y);}for(const[x,z]of[[-30,-36],[28,-34],[-24,18],[34,16],[-38,-8],[38,0]])for(const a of[0,3])block(x+a,z,1.6,1.3,y+1.2,0xa9b0b8,y);for(const[x,z]of[[0,-28],[-10,12],[22,-40]])block(x,z,3.6,.7,y+1.2,0x7fb0e0,y);
    const c=mesh(new THREE.CylinderGeometry(1.7,1.7,.2,28),mat(0xffffff),0,y+2.3,-23.7);c.rotation.x=Math.PI/2;block(0,-24.1,5,.5,y+4.3,0xf6eedb,y+.95);for(const[w,h,a,b,r]of[[.13,1.1,0,.45,0],[.13,.8,.3,-.2,1.1]]){const o=mesh(box(w,h,.06),mat(0x222833),a,y+2.3+b,-23.56);o.rotation.z=r;}sign('ミニバトル小学校',0,y-.5,-23.8,11,1,'#2f6b4f','#fff');sign('ミニバトル小学校',0,y-.5,28.2,11,1,'#2f6b4f','#fff');}
  // 中庭: 大きい木、池、花だん、ベンチ
  {mesh(new THREE.CylinderGeometry(.7,1,5,10),trunkM,0,2.5,-14);for(const[a,b,c,r]of[[0,6.6,0,2.8],[-2,5.4,.6,2],[2,5.6,-.4,2.1],[0,5.4,1.8,1.8]])mesh(ico,leafs[(r*10|0)%2],a,b,-14+c).scale.setScalar(r);solid(0,-14,1.8,1.8,5);block(0,-14,5,5,.45,0xb9bdc4);
    for(const s of[-1,1]){mesh(new THREE.CylinderGeometry(3.2,3.4,.5,20),st,s*9,.25,-1,into);mesh(new THREE.CylinderGeometry(2.9,2.9,.1,20),mat(0x49b8e8),s*9,.48,-1);solid(s*9,-1,5.4,5.4,.52);for(const z of[-19,3]){block(s*24,z,5,1.6,.6,0xa9713c);for(let i=0;i<8;i++)mesh(ico,mat([0xff6a8a,0xffd23f,0xffffff,0xb58aff][i%4]),s*24-2.1+i*.6,.8,z+(i%2?.3:-.3)).scale.setScalar(.28);}block(s*9,-18,3.2,.8,.55,0xa9713c);block(s*23,-13,1.3,1.3,1.3,0xd9a866);block(s*23,-2.6,1.3,1.3,1.3,0xd9a866);}}
  // 校庭: プール、ゴール、ジャングルジム、校門
  {const x=34,z=43,b=0xe8edf0;for(const s of[-1,1]){block(x,z+s*8.2,13,.7,.55,b);block(x+s*6.2,z,.7,16,.55,b);}plate(x,z,11.7,15.7,0x2c8fc4,.05);const q=plate(x,z,11.7,15.7,new THREE.MeshStandardMaterial({color:col(0x58c8f0),transparent:true,opacity:.55,roughness:.1}),.42);q.receiveShadow=false;for(const a of[-2.9,0,2.9])mesh(box(.12,.1,15.4),mat(0xf0645a),x+a,.44,z);}
  for(const s of[-1,1]){const x=-6+s*20;for(const a of[-2.4,2.4]){block(x,43+a,.16,.16,2.3,0xffffff);}mesh(box(.16,.16,4.9),mat(0xffffff),x,2.3,43);}
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)mesh(box(.1,2.7,.1),mat(0xe0564a),-38+i*1.5,1.35,46+j*1.5);for(const y of[.9,1.8,2.7])for(let i=0;i<3;i++){mesh(box(3.1,.1,.1),mat(0x3f8fd4),-36.5,y,46+i*1.5);mesh(box(.1,.1,3.1),mat(0xffd23f),-38+i*1.5,y,47.5);}solid(-36.5,47.5,3,3,2.7);
  for(const s of[-1,1])block(s*4,74,1.3,1.3,2.6,0xb5563f);block(20,33,2,1.4,.9,0xa9b0b8);
  for(const[x,z]of[[-52,-50],[-52,-20],[-52,6],[-52,34],[52,-50],[52,-22],[52,4],[52,28],[-28,-52],[28,-52],[6,-53],[-48,54],[48,55],[-27,31.5],[20,54]]){tree(x,z);}
  for(const[x,z]of[[-20,40],[6,38],[12,48],[-30,52],[-10,-50],[16,-50],[50,-36],[-50,-34]]){crate(x,z,1.25);solid(x,z,1.25,1.25,1.25);}
  // 校舎のまわり: 自転車置き場、倉庫、うさぎ小屋、林
  for(const x of[-34,0,34]){for(const a of[-6,0,6])block(x+a,-63,.2,3,2.4,0x8d97a1);slab(x,-63,14,4,2.4,0x6fa8c8);for(let i=0;i<5;i++){for(const b of[-.5,.5]){const o=mesh(new THREE.TorusGeometry(.38,.05,6,14),mat(0x22262e),x-5+i*2.4,.42,-63+b);o.rotation.y=Math.PI/2;}mesh(box(.07,.5,1),mat([0xe0564a,0x3f8fd4,0xffd23f][i%3]),x-5+i*2.4,.75,-63);}}
  building(-62,54,9,9,2,mat(0xe7d3b0),mat(0xc79a62),0xb5563f);building(62,62,9,9,2,mat(0xcfe0e6),mat(0xc79a62),0x3f6fb5);sign('そうこ',-62,3.4,49.3,3,.7,'#e7d3b0','#7a4a2c',Math.PI);
  for(let i=0;i<5;i++)block(-6+(i-2)*9,64,5.5,1,.55,0xa9713c);scatterOut(34,1.2,(x,z)=>{if(Math.abs(x)<5&&z>0)return;tree(x,z);solid(x,z,.6,.6,3);});scatterOut(10,1.4,(x,z)=>{crate(x,z,1.25);solid(x,z,1.25,1.25,1.25);});
  // ボットの道順
  const N=[],id=(f,x,z)=>{const y=f*FL;let i=N.findIndex(n=>n.x===x&&n.z===z&&n.y===y);if(i<0){i=N.length;N.push({x,y,z,to:[]});}return i;},link=(a,b)=>{N[a].to.push(b);N[b].to.push(a);},run=L=>{for(let i=1;i<L.length;i++)link(L[i-1],L[i]);};
  for(let f=0;f<4;f++){
    for(const[z,v]of[[-26.5,-34],[10.5,18]]){run([-35.2,-33.6,-17.6,0,17.6,33.6,35.2].map(x=>id(f,x,z)));if(f<3)XS.forEach((x,i)=>{if(z>0&&f<2&&i<2)return;link(id(f,x,z),id(f,x,v));});}
    for(const s of[-1,1]){const Z=[-26.5,-22.4,-16,-13.6,-8,-6.4,0,2.4,10.5];run(Z.map(z=>id(f,s*33.6,z)));if(f<3){for(const z of[-16,0])link(id(f,s*33.6,z),id(f,s*39,z));const q=f%2?[-6.4,2.4]:[-22.4,-13.6],[a,b]=s<0?q:[q[1],q[0]];run([id(f,s*33.6,a),id(f,s*31.2,a),id(f+1,s*31.2,b),id(f+1,s*33.6,b)]);}}
  }
  for(const x of[-17.6,0,17.6]){const k=x?x:4;run([id(0,x,-26.5),id(0,x,-21),id(0,k,-8),id(0,x,5),id(0,x,10.5)]);}run([-33.6,-27,-17.6,4,17.6,27,33.6].map(x=>id(0,x,-8)));
  link(id(0,-26.4,10.5),id(0,-26.4,20.5));link(id(0,-26.4,10.5),id(0,-17.6,10.5));link(id(0,-26.4,10.5),id(0,-33.6,10.5));run([id(0,-26.4,20.5),id(0,-26.4,31),id(0,0,42),id(0,17.6,31),id(0,17.6,18)]);for(const s of[-1,1])run([id(0,s*17.6,-34),id(0,s*17.6,-48)]);
  G.nav=N;G.tip='3階建て！ ロッカーや トイレに かくれられる';G.home=[0,-4];edge(0xcdbb98,1.2);hills([0x6fae78,0x86bd86,0x7cb37c],14,26);
  const C=[];for(let f=0;f<3;f++){const y=f*FL+.05;XS.forEach((x,i)=>{if((i+f)%2)C.push([x+(f%2?-1:1)*7.6,-42.6,y]);else if(!(f<2&&i<2))C.push([x+(f%2?1:-1)*7.6,26.6,y]);});C.push([(f%2?-1:1)*42.6,f%2?-1:-15,y]);}
  C.push([-26.4,26.6,.05],[-41.2,20.5,1],[0,-5],[-12,-31.6,3*FL],[30,22,3*FL],[-36,-20,3*FL],[10,43],[-6,52],[-62,51.4,3.75],[62,59.4,3.75],[0,-58],[-66,-20],[66,-10],[-30,68],[40,31]);
  return C.map(([x,z,y=0])=>{for(const[a,b]of[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1.5,1.5],[-1.5,-1.5],[1.5,-1.5],[-1.5,1.5]])if(freeAt(x+a,y,z+b,.75))return[x+a,z+b,y];return null;}).filter(Boolean);
}
// 教室などの中身。u = 廊下にそった向き、v = 入口からの奥行き。まん中(u=0)は通り道
function room(t,cx,cz,r,y,k){
  const P=(u,v)=>r===0?[cx+u,cz-v]:r===2?[cx-u,cz+v]:r===1?[cx-v,cz+u]:[cx+v,cz+u],sw=r%2,big=!sw,K=[0x4d8fc9,0xe0705a,0x5fae76,0xe8b04a,0xb070d0];
  const b=(u,v,w,d,h,c,lo=0)=>{const[x,z]=P(u,v);block(x,z,sw?d:w,sw?w:d,y+h,c,y+lo);},m=(u,v,w,h,d,c,hy)=>{const[x,z]=P(u,v);return mesh(box(sw?d:w,h,sw?w:d),typeof c==='number'?mat(c):c,x,y+hy,z);},hide=(u,v,w,d)=>{const[x,z]=P(u,v);G.hides.push({x,y:y+.05,z,w:(sw?d:w)/2,d:(sw?w:d)/2});};
  // そうじロッカー（中に入れる）
  const locker=(u,v)=>{const c=0x9fb2c4;for(const a of[-1,1])m(u+a*.62,v,.07,2.1,1.2,c,1.05);m(u,v+.58,1.24,2.1,.07,c,1.05);m(u,v,1.3,.08,1.24,c,2.12);m(u-.32,v-.6,.58,2,.05,0xb6c6d6,1.03);m(u+.32,v-.6,.58,2,.05,0xb6c6d6,1.03);for(const a of[-.32,.32])for(const h of[1.6,1.72,1.84])m(u+a,v-.64,.34,.04,.03,0x5a6a7a,h);hide(u,v,1.3,1.3);};
  const desk=(u,v,c)=>{m(u,v,1.1,.07,.7,0xe0b070,.75);for(const a of[-.45,.45])m(u+a,v,.06,.72,.55,0x8d97a1,.37);b(u,v,1.1,.7,.78,mat(0xe0b070),.7);m(u,v-.72,.5,.06,.45,c,.45);m(u,v-.95,.5,.5,.05,c,.75);};
  {const n=t===0?`${y/FL+1|0}ねん ${k%5+1}くみ`:ROOM[t],[x,z]=P(big?3.4:2.9,-.35),s=sign(n,x,y+2.95,z,2.6,.5,'#ffffff','#24406b',[0,Math.PI/2,Math.PI,-Math.PI/2][r]);s.material.side=THREE.DoubleSide;G.far.push([s,s.position.clone()]);}
  const D=big?14.8:8.8;
  if(t===0){const M=big?[-5.8,-3.6,3.6,5.8]:[-5,-2.9,2.9,5],V=big?[4,6.6,9.2]:[2.6,5];for(const u of M)for(const v of V)if((u*3+v*5+k|0)%6)desk(u,v,K[k%5]);m(0,D-.1,big?7:5,1.5,.08,0x2f6b4f,1.75);m(0,D-.14,big?6.9:4.9,.07,.14,0xd9a866,.97);if(big)b(-2.6,12.6,1.9,.9,1.05,0xa9713c);locker(big?7.7:6.9,1.4);if(big)locker(-7.7,1.4);for(const u of big?[-6,6]:[6]){if(big){b(u,14.2,3,.6,1,0xc98d4c);for(let i=0;i<5;i++)m(u-1.1+i*.55,14.1,.34,.4,.3,K[(i+k)%5],1.2);}}}
  else if(t===1){b(-4.6,10.4,3.2,2,1.15,0x16181f);m(-4.6,11.2,3.2,.08,1.8,0x16181f,1.9).rotation[sw?'z':'x']=.7;m(-4.6,9.2,3,.1,.5,0xffffff,.95);b(-4.6,8,1.2,.6,.5,0x16181f);for(const[u,v,q,h]of[[4,11,.75,.9],[5.6,11.6,.55,1.1],[5,9.6,.55,.8]]){const[x,z]=P(u,v);mesh(new THREE.CylinderGeometry(q,q,h*.8,16),mat(0xd8342c),x,y+h*.5,z);mesh(new THREE.CylinderGeometry(q*1.02,q*1.02,.06,16),mat(0xffffff),x,y+h*.92,z);solid(x,z,q*1.7,q*1.7,y+h,y);}for(const u of[-6,-4.4,-2.8,2.8,4.4,6])for(const v of[3.4,5.4]){b(u,v,.6,.6,.5,K[(k+v)|0%5]||0x4d8fc9);}m(0,14.7,7,1.5,.08,0x2f6b4f,1.75);locker(7.7,1.4);b(-7.9,5,.8,5,2.1,0xa9713c);}
  else if(t===2){for(const u of[-5,5])for(const v of[3.8,7.6,11.2]){b(u,v,4.4,1.5,.95,0x39404e);m(u,v,4.5,.07,1.6,0xe8edf0,.97);for(let i=0;i<3;i++){const[x,z]=P(u-1.3+i*1.3,v);mesh(new THREE.ConeGeometry(.17,.4,10),mat_([0x4ad8ff,0x7dff9a,0xff7ae0][i]),x,y+1.2,z);}}{const q=mat(0xf4ecd8);m(-7.7,13.6,.2,1.1,.2,q,1);m(-7.7,13.6,.7,.7,.3,q,1.45);const[x,z]=P(-7.7,13.6);mesh(new THREE.SphereGeometry(.24,10,8),q,x,y+2.05,z);solid(x,z,.6,.6,y+2.2,y);}b(3,14.3,7,.7,2.2,0xc98d4c);for(let i=0;i<9;i++)m(-.1+i*.78,14,.4,.4,.5,mat_([0x4ad8ff,0xffc04a,0x7dff9a][i%3]),.7+i%2*.8);locker(7.7,1.4);}
  else if(t===3){for(const u of[-5.2,5.2])for(const v of[3.6,6.6,9.6]){b(u,v,5.6,.8,2.3,0x8a5a30);for(const h of[.5,1.15,1.8])for(let i=0;i<8;i++)m(u-2.45+i*.7,v,.55,.5,.86,K[(i*3+v+k|0)%5],h);}for(const u of[-4.5,4.5])b(u,12.8,4,1.6,.8,0xd9a866);locker(7.8,13.9);}
  else if(t===4){for(const u of[-6.4,6.4])for(const v of[4,8.6,12.6]){b(u,v,3.2,1.7,.6,0xffffff);m(u+(u<0?-1.2:1.2),v,.7,.2,1.2,0xbfe0f4,.7);m(u,v,1.8,.06,1.72,0x9ad0e8,.63);const q=mat(0xd8f0e6);m(u,v+1.15,3.6,2,.05,q,1.2);m(u-Math.sign(u)*1.95,v,.05,2,2.3,q,1.2);hide(u-Math.sign(u)*.3,v,3.4,2.1);}b(-3.4,13.6,2.4,.8,1.05,0xffffff);b(3.4,13.9,2,.6,2,0xffffff);m(3.4,13.55,.5,.14,.05,0xe03a2f,1.5);m(3.4,13.55,.14,.5,.05,0xe03a2f,1.5);}
  else if(t===5){for(const u of[-5.2,5.2])for(const v of[4,7.4]){b(u,v,5.4,1.2,.8,0xf4ead2);for(const q of[-1,1])b(u,v+q*1.05,5,.45,.45,K[k%5]);for(let i=0;i<4;i++)m(u-1.9+i*1.25,v,.7,.06,.5,0xff9a5a,.86);}b(-4.9,11,7.4,1.1,1.05,0xd0d8de);b(4.9,11,7.4,1.1,1.05,0xd0d8de);for(const u of[-6.5,-4.5,4.5,6.5]){const[x,z]=P(u,11);mesh(new THREE.CylinderGeometry(.42,.42,.6,14),mat(0xb8c0c8),x,y+1.35,z);}b(-5,14.2,6,.8,2.2,0xe8edf0);b(5,14.2,6,.8,2.2,0xe8edf0);}
  else if(t===6){const U=big?[-7,-5.2,-3.4,3.4,5.2,7]:[-6.4,-4.6,-2.8,2.8,4.6,6.4],v=D-1.3;for(const u of U){for(const a of[-.9,.9])b(u+a,v,.08,2.4,2.2,0x9fd0c8,.15);b(u,v+.7,.7,.9,.5,0xffffff);m(u,v+1.1,.7,.6,.25,0xffffff,.8);m(u-.45,v-1.2,.85,1.9,.05,0x6fb8ae,1.2);hide(u,v-.2,1.7,2.2);}for(const s of[-1,1]){b(s*4.5,2,.8,1.6,.95,0xffffff);m(s*5,2,.06,1,1.6,0xbfe4f4,1.7);}}
  else if(t===7){for(const u of[-4.6,4.6])for(const v of[4.4,9.4]){b(u,v,5.6,2.4,.8,0xb8c0c8);for(const a of[-1.8,0,1.8])for(const q of[-.6,.6]){m(u+a,v+q,.8,.5,.06,0x22283a,1.12);m(u+a+.7,v+q,.4,.24,.4,K[(a+q*3+k+9|0)%5],.92);}for(const a of[-1.8,1.8])for(const q of[-1.7,1.7])b(u+a,v+q,.6,.6,.5,0x3f4a5c);}b(-5.5,14.2,5,.7,1.9,0x9aa4b0);b(5.5,14.2,5,.7,1.9,0x9aa4b0);locker(7.8,1.4);}
  else if(t===8){for(const u of[-4.9,4.9])for(const v of[3.4,6.6,9.8]){b(u,v,6,1,.8,0xe8edf0);for(const a of[-2,0,2]){m(u+a,v,1.2,.75,.08,0x14171f,1.3);m(u+a,v-.06,1.08,.62,.04,mat_([0x49b8ff,0x7dffb0,0xffb04a][(a/2+1+k)%3|0]),1.3);b(u+a,v-1.1,.5,.5,.5,0xff8a3c);}}m(0,14.7,8,2,.08,mat_(0xf4f8ff),1.9);locker(7.8,13.9);locker(-7.8,13.9);}
}

// ================= 火山 =================
function volcano(){
  ground(g=>{g.fillStyle='#8a6a4a';g.fillRect(-110,-110,220,220);speck(g,6000,'rgba(255,220,170,.16)','rgba(40,15,5,.2)');
    for(let i=0;i<120;i++){let x=S(-HALF,HALF),z=S(-HALF,HALF);g.strokeStyle=i%3?'rgba(50,25,15,.6)':'rgba(255,110,30,.75)';g.lineWidth=S(.12,.35);g.beginPath();g.moveTo(x,z);for(let j=0;j<5;j++){x+=S(-3,3);z+=S(-3,3);g.lineTo(x,z);}g.stroke();}
    const q=g.createRadialGradient(0,0,HALF-10,0,0,HALF+12);q.addColorStop(0,'rgba(240,214,150,0)');q.addColorStop(1,'rgba(240,214,150,1)');g.fillStyle=q;g.fillRect(-110,-110,220,220);},0x2f9fc4);
  const R1=mat(0x6a4a3c,{flatShading:true}),R2=mat(0x7d5843),top=mat(0x6fa04a),st=mat(0xa08468),wood=mat(0xb5803f),rocks=[0x5a4238,0x705042].map(c=>mat(c,{flatShading:true}));
  const mesa=(x,z,w,d,h,y0=0)=>{block(x,z,w,d,h,R2,y0,'#a98a68');mesh(box(w+.3,.22,d+.3),top,x,h-.08,z);for(let i=0;i<(w+d)/3;i++){const a=i%4,u=S(-.5,.5),o=mesh(new THREE.DodecahedronGeometry(S(.5,1.1),0),rocks[i%2],x+(a<2?(a?1:-1)*w/2:u*w),y0+S(.2,(h-y0)*.7),z+(a<2?u*d:(a===2?1:-1)*d/2));o.rotation.set(S(0,3),S(0,3),0);}};
  // 1段目は中が洞くつ（十字の通り道）
  for(const a of[-1,1])for(const b of[-1,1])mesa(a*9.75,b*9.75,14.5,14.5,3.75);
  block(0,0,34,5,3.75,R2,3.15,'#a98a68');for(const s of[-1,1])block(0,s*9.75,5,14.5,3.75,R2,3.15,'#a98a68');mesh(box(34.3,.22,5),top,0,3.67,0);for(const s of[-1,1])mesh(box(5,.22,14.8),top,0,3.67,s*9.9);
  const gem=(x,z,c,k=1,y=0)=>{for(let i=0;i<4;i++){const o=mesh(new THREE.ConeGeometry(.22*k,(1.1+i*.25)*k,5),mat_(c),x+S(-.4,.4)*k,y+.5*k,z+S(-.4,.4)*k);o.rotation.set(S(-.5,.5),S(0,3),S(-.5,.5));}};
  for(const[x,z,c]of[[-2.1,6,0x4ad8ff],[2.1,-6,0xff7ae0],[6,2.1,0x7dff9a],[-6,-2.1,0xffc04a],[2.1,13,0x4ad8ff],[-2.1,-13,0xff7ae0],[13,-2.1,0xffc04a],[-13,2.1,0x7dff9a]])gem(x,z,c);
  for(const s of[-1,1])for(const[x,z]of[[0,s*16.9],[s*16.9,0]])for(let i=-3;i<=3;i++){const o=mesh(new THREE.DodecahedronGeometry(S(.5,.8),0),rocks[i&1],x?x:i*.95,Math.abs(i)>2?S(.3,2.6):3.35,x?i*.95:z);o.rotation.set(i,i*2,0);}mesa(0,0,21,21,7.5,3.75);mesa(0,0,9.4,9.4,11.25,7.5);
  for(const s of[-1,1]){flight(s*6,s*23,0,false,-s,3.2,st);flight(s*-5,s*16.5,3.75,false,-s,3,st);flight(s*2,s*10.7,7.5,false,-s,2.6,st);}
  // 火口: 乗ると噴火で空まで飛ぶ
  {const m=mat(0xff6a1c,{emissive:col(0xff5010)});mesh(new THREE.CylinderGeometry(2.6,2.6,.1,20),m,-1.6,11.3,0);for(let i=0;i<14;i++){const a=i/14*6.283,o=mesh(new THREE.DodecahedronGeometry(.75,0),rocks[i%2],-1.6+Math.cos(a)*2.9,11.35,Math.sin(a)*2.9);o.rotation.set(a,a*2,0);}G.pads.push({x:-1.6,z:0,y:11.25,w:4,d:4,v:30,fly:1});}
  const M=[[-38,0],[38,0],[-36,-36],[36,-36],[-36,36],[36,36],[0,-42],[0,42],[-74,-70],[72,-74],[-72,74],[74,72],[-76,0],[76,4],[-38,-76],[40,76]];
  M.forEach(([x,z],i)=>{const w=S(9,12),d=S(9,12);mesa(x,z,w,d,3.75);const e=Math.abs(z)>20?-Math.sign(z):1;flight(x-w/2+1.7,z+e*(d/2+6),0,false,-e,2.6,st);
    if(i>1){const q=3.75+2.6;mesh(box(5.4,.25,5),wood,x,q+.1,z);solid(x,z,5.4,5,q+.22,q);for(const a of[-2.3,2.3])for(const b of[-2.1,2.1]){mesh(new THREE.CylinderGeometry(.13,.13,2.6,7),wood,x+a,5.05,z+b);solid(x+a,z+b,.26,.26,q,3.75);}const r=mesh(new THREE.ConeGeometry(4.4,2.2,4),mat(0xd8b45a),x,q+1.3,z);r.rotation.y=Math.PI/4;block(x+1.2,z,1.2,1.2,4.9,0xa9713c,3.75);}});
  // つり橋
  for(const s of[-1,1]){slab(s*25,0,17,2.6,3.5,wood);for(const z of[-1.25,1.25])mesh(box(17,.08,.08),mat(0xe0c890),s*25,4.7,z);slab(0,s*27,2.6,21,3.5,wood);for(const x of[-1.25,1.25])mesh(box(.08,.08,21),mat(0xe0c890),x,4.7,s*27);}
  // 溶岩の滝と、山のひび
  const LV=mat(0xff7a1c,{emissive:col(0xff5a10)});for(const[x,z,a]of[[-7.5,0,1],[7.5,0,1],[2.5,0,0]])for(const s of[-1,1]){if(a&&s>0)continue;const k=Math.sign(x);
    if(a){mesh(box(.16,3.8,2),LV,k*4.78,9.4,0);mesh(box(5.9,.1,2.2),LV,k*7.6,7.53,0);mesh(box(.16,3.8,2.4),LV,k*10.6,5.65,0);mesh(box(6.5,.1,2.6),LV,k*13.7,3.8,0);}}
  // 遺跡: 柱と石の顔
  const STN=mat(0xb8ab94),ST2=mat(0x9a8f7c);
  const pillar=(x,z,h)=>{block(x,z,1.5,1.5,.5,ST2);mesh(new THREE.CylinderGeometry(.5,.58,h,10),STN,x,h/2+.4,z);solid(x,z,1,1,h+.4);if(h>3)block(x,z,1.5,1.5,h+.8,ST2,h+.35);};
  const face=(x,z,ry)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;into.add(g);const b=(w,h,e,c,a,y,q)=>mesh(box(w,h,e),c,a,y,q,g);b(2.4,4.4,2,STN,0,2.2,0);b(2.7,.7,2.4,ST2,0,4.3,0);b(2.5,.4,.4,ST2,0,3.35,1.1);b(.6,1.5,.7,STN,0,2.5,1.2);b(1.5,.3,.3,ST2,0,1.2,1.05);for(const s of[-1,1]){b(.5,.35,.1,mat_(0xff7a1c),s*.65,2.95,1.02);b(.3,1.6,.8,ST2,s*1.3,2.5,0);}solid(x,z,2.6,2.6,4.6);};
  for(const[x,z]of[[-27,-17],[27,17],[-27,17],[27,-17]]){const s=Math.sign(x),k=Math.sign(z);block(x,z,9,7,.5,ST2);pillar(x-3.6,z-2.6,4);pillar(x+3.6,z-2.6,s*k>0?4:1.6);pillar(x-3.6,z+2.6,s*k>0?2.2:4);pillar(x+3.6,z+2.6,4);if(s*k>0)block(x,z-2.6,8.6,1.2,5.3,STN,4.8);else block(x,z+2.6,8.6,1.2,2.8,STN,0);face(x+s*9,z+k*5,Math.atan2(-s,-k));}
  for(const[x,z,r]of[[-58,-40,.6],[58,42,-2.4],[-56,44,2.4],[60,-44,-.6],[20,-60,0],[-20,60,3.14]])face(x,z,r);
  // 恐竜のほね
  for(const[x,z,k]of[[-50,18,1],[50,-18,-1],[22,62,1],[-22,-60,-1]]){const bn=mat(0xf4ead2);for(let i=0;i<6;i++){const r=2.2-Math.abs(i-2)*.3,o=mesh(new THREE.TorusGeometry(r,.17,6,14,Math.PI),bn,x,.05,z+k*(i*1.7-4));}mesh(box(.4,.4,13),bn,x,2.3,z);mesh(box(1.6,1.3,2.2),bn,x,1.2,z+k*7.6);solid(x,z+k*7.6,1.6,2.2,1.9);for(const a of[-.45,.45])mesh(new THREE.SphereGeometry(.26,8,6),mat(0x2a1a14),x+a*1.7,1.4,z+k*7.9);}
  // 岩の足場（マグマのときの にげ場）
  const palm=(x,z,y=0)=>{for(let i=0;i<5;i++){const o=mesh(new THREE.CylinderGeometry(.16,.2,.95,7),trunkM,x+i*i*.05,y+.45+i*.85,z);o.rotation.z=-.1*i;}for(let i=0;i<7;i++){const a=i/7*6.283,o=mesh(new THREE.ConeGeometry(.34,2.3,4),leafs[i%2],x+.85+Math.cos(a)*1,y+4.35,z+Math.sin(a)*1);o.scale.z=.35;o.rotation.set(Math.sin(a)*1.9,-0,-Math.cos(a)*1.9);}};
  scatter(46,1.9,18,(x,z)=>{const w=S(2.2,3.4),h=S(2.5,3);mesh(box(w,.9,w),R2,x,.45,z);solid(x,z,w+.02,w+.02,.9);const q=w*.62;block(x,z,q,q,h,R1);block(x+q*.5+.55,z,1.1,q,1.75,R1);});
  {const y=3.86;for(const[x,z]of[[-14.5,-14.5],[14.5,14.5],[15,-9],[-15,9]])palm(x,z,y);for(const[x,z]of[[12,-15],[-12,15],[-15,-9],[15.3,9]]){const o=mesh(ico,leafs[0],x,y+.5,z);o.scale.set(1.1,.7,1.1);}}
  scatter(48,1,18,(x,z)=>{palm(x,z);solid(x,z,.5,.5,4);});scatter(24,1.3,18,(x,z)=>{crate(x,z,1.25);solid(x,z,1.25,1.25,1.25);});
  for(let i=0;i<26;i++){const a=i/26*6.283+S(-.1,.1),d=S(100,135);if(Math.max(Math.abs(Math.cos(a)*d),Math.abs(Math.sin(a)*d))<98)continue;const o=mesh(new THREE.DodecahedronGeometry(S(2,5),0),rocks[i%2],Math.cos(a)*d,0,Math.sin(a)*d);o.rotation.set(S(0,3),S(0,3),0);}
  for(let i=0;i<7;i++){const a=i/7*6.283,o=mesh(new THREE.ConeGeometry(S(18,30),S(20,44),7),mat(0x5f8f6a,{flatShading:true}),Math.cos(a)*230,6,Math.sin(a)*230,into,false);o.rotation.y=i;}
  // マグマ: 40秒ごとに上がってくる
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#ff5a10';g.fillRect(0,0,256,256);for(let i=0;i<90;i++){const x=S(0,256),y=S(0,256),q=S(8,34);g.fillStyle=i%3?'rgba(255,190,40,.5)':'rgba(140,20,0,.5)';for(const X of[x,x-256,x+256])for(const Y of[y,y-256,y+256]){g.beginPath();g.ellipse(X,Y,q,q*.6,1,0,7);g.fill();}}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(12,12);t.encoding=THREE.sRGBEncoding;const lv=mesh(new THREE.PlaneGeometry(HALF*2+4,HALF*2+4),new THREE.MeshBasicMaterial({map:t,toneMapped:false}),0,0,0,dynGroup(0,-1,0),false);lv.rotation.x=-Math.PI/2;
  const level=q=>{q%=40;return q<22?-1:q<25?-1+(q-22)/3*3.2:q<35?2.2:q<37.5?2.2-(q-35)/2.5*3.2:-1;};let burnT=0;
  G.step.push((dt,T)=>{const L=level(T),q=T%40;lv.parent.position.y=L;lv.visible=L>-.9;t.offset.set(T*.02%1,Math.sin(T*.5)*.05);
    if(state!=='play')return;const ph=q>17&&q<22?1:q>=22&&q<37?2:0;if(ph!==G.ph){G.ph=ph;if(ph===1){say('マグマが来るぞ！ 高い所へ にげろ！',3);fsnd.alarm();}if(ph===2)nz(1,1.6,300,70);}
    if(ph===1||ph===2&&q<26){if(Math.random()<dt*14){puff(V(-1.6+R(-1,1),12,R(-1,1)),Math.random()<.6?0xff7a1c:0xffc23a,5,11,.3,1.5);}if((G.sh=(G.sh||0)-dt)<0){G.sh=.5;nz(.4,.25,140,50);dip=Math.max(dip,.08);}}
    if(Math.random()<dt*6)puff(V(-1.6+R(-1,1),11.6,R(-1,1)),Math.random()<.5?0xff8a2a:0x5a5050,1,5,.3,1.6);
    burnT-=dt;if(you.alive&&!you.air&&you.y<L-.05&&burnT<=0){burnT=.7;you.vy=12;you.ground=false;puff(V(you.x,L,you.z),0xff8a2a,12,4,.13,.6);hurt(14,{name:'マグマ',x:you.x,z:you.z});nz(.7,.3,2500,500);}
    for(const b of[...bots])if(!b.air&&b.y<L-.05&&!((b.burn=(b.burn||0)-dt)>0)){b.burn=1;b.vy=12.5;b.ground=false;puff(V(b.x,L,b.z),0xff8a2a,6,3,.12,.5);botHurt(b,4,null,true);}});
  G.tip='ときどき 床が マグマになる！ 高い所へ にげろ';G.home=[0,25];
  return[[3.2,3,11.25],[-9,-9,7.5],[9,9,7.5],[-14,14,3.75],[14,-14,3.75],[-38,2,3.75],[38,-2,3.75],[-36,-34,3.75],[36,-34,3.75],[-36,34,3.75],[36,34,3.75],[2.5,-43,3.75],[2.5,43,3.75],[0,0],[-27,-17,.5],[27,17,.5],[-50,14],[50,-14],[-74,-68,3.75],[72,-72,3.75],[-72,76,3.75],[74,74,3.75],[-76,2,3.75],[76,6,3.75],[-40,-76,3.75],[40,78,3.75],[56,-62],[-56,62]].filter(([x,z,y=0])=>freeAt(x,y,z,.4));
}

// ================= 雪山 =================
function snow(){
  ground(g=>{g.fillStyle='#eef4fb';g.fillRect(-110,-110,220,220);for(let i=0;i<300;i++){g.fillStyle=i%2?'rgba(190,212,238,.3)':'rgba(255,255,255,.5)';g.beginPath();g.ellipse(S(-96,96),S(-96,96),S(2,9),S(1,5),S(0,3),0,7);g.fill();}
    g.fillStyle='#d4e4f4';g.beginPath();g.ellipse(0,0,19.5,15.5,0,0,7);g.fill();g.fillStyle='#8fd0ee';g.beginPath();g.ellipse(0,0,18,14,0,0,7);g.fill();g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=.14;for(let i=0;i<34;i++){const x=S(-14,14),z=S(-10,10);g.beginPath();g.moveTo(x,z);g.quadraticCurveTo(x+S(-3,3),z+S(-3,3),x+S(-6,6),z+S(-4,4));g.stroke();}
    g.fillStyle='#d4e4f4';g.beginPath();g.ellipse(64,62,17,14,0,0,7);g.fill();g.fillStyle='#8fd0ee';g.beginPath();g.ellipse(64,62,15.5,12.5,0,0,7);g.fill();
    g.fillStyle='rgba(150,180,215,.4)';for(const z of[-23,23])g.fillRect(-110,z-2.4,220,4.8);},0xe4edf7);
  const sn=mat(0xf6faff),rock=mat(0x8a97aa,{flatShading:true}),st=mat(0xc4d2e2),log=mat(0x9a6a40),ice=mat(0xa8e0f6,{roughness:.12,emissive:col(0x1f4a60)});
  G.ice=(x,z,y)=>y<.3&&((x*x/324+z*z/196)<1||((x-64)**2/240+(z-62)**2/156)<1);
  const cap=(x,z,w,d,h,y0=0)=>{block(x,z,w,d,h,rock,y0,'#b8c6d8');mesh(box(w+.4,.35,d+.4),sn,x,h-.15,z);};
  // 山
  cap(-38,-40,34,26,3.75);cap(-40,-43,24,18,7.5,3.75);cap(-43,-46,13,11,11.25,7.5);flight(-26,-27,0,false,-1,0,st);
  for(let i=0;i<15;i++){block(-15.4-i*.5,-38,.5,3.4,(i+1)*.25,st);block(-22.4-i*.4,-36.2,.4,3,3.75+(i+1)*.25,st,3.75);block(-30.6-i*.4,-46,.4,3,7.5+(i+1)*.25,st,7.5);}
  for(let i=0;i<9;i++){const o=mesh(new THREE.ConeGeometry(S(2,4),S(4,9),6),i%2?sn:rock,-57+S(0,4),S(1,4),-56+i*3.4);o.rotation.y=i;}
  // 山小屋と氷のとりで
  const wf=mat(0xc79a62);[[34,-38,9.4,9.4,0xa87448],[38,38,9.4,9,0xb5804f],[-38,38,9,9.4,0x9a6a40],[2,42,10,9,0xa87448],[42,2,9,9,0xb5804f],[72,-60,9.4,9.4,0xa87448],[76,-4,9,9,0x9a6a40],[36,76,10,9,0xb5804f],[-30,74,9,9.4,0xa87448],[-76,58,9.4,9,0x9a6a40],[-78,6,9,9,0xb5804f],[22,-76,10,9.4,0xa87448]].forEach(([x,z,w,d,c])=>building(x,z,w,d,2,mat(c),wf,0xf6faff));
  for(const[x,z]of[[8,-42],[-42,4],[62,36],[-58,-76]]){for(const[a,b,w,d]of[[-4,0,.9,9],[4,0,.9,9],[0,4,9,.9]])block(x+a,z+b,w,d,2.4,ice,0,'#8fd0ee');block(x-2.9,z-4,2.9,.9,1.4,ice);block(x+2.9,z-4,2.9,.9,1.4,ice);for(const a of[-4,4])for(const b of[-4,4]){mesh(new THREE.ConeGeometry(.8,1.6,4),ice,x+a,3.2,z+b);solid(x+a,z+b,1.2,1.2,3.2);}}
  const keep=[reserve(0,0,38,30),reserve(0,-23,182,7),reserve(0,23,182,7),reserve(64,62,32,26),reserve(-62,40,10,10),reserve(50,-44,10,10),reserve(-20,-37,14,8),reserve(-12,-43,24,6),reserve(24,-9,7,7),reserve(-27,8,10,10),reserve(25,11,10,10),reserve(-6,33,9,9)];
  const pine=(x,z)=>{const k=S(.9,1.4);mesh(new THREE.CylinderGeometry(.17*k,.28*k,1.4*k,7),trunkM,x,.7*k,z);for(let i=0;i<3;i++){mesh(new THREE.ConeGeometry((1.7-i*.42)*k,1.7*k,8),leafs[2],x,(1.9+i*1.05)*k,z);mesh(new THREE.ConeGeometry((1.3-i*.34)*k,1.1*k,8),sn,x,(2.27+i*1.05)*k,z);}};
  const man=(x,z)=>{const k=S(.9,1.3),B=(r,y)=>mesh(new THREE.SphereGeometry(r*k,14,10),sn,x,y*k,z);B(.8,.65);B(.55,1.65);B(.4,2.35);const n=mesh(new THREE.ConeGeometry(.08,.4,6),mat(0xf08a2a),x,2.35*k,z+.5*k);n.rotation.x=Math.PI/2;for(const a of[-.14,.14])mesh(new THREE.SphereGeometry(.05,6,5),mat(0x1b2029),x+a*k,2.47*k,z+.36*k);mesh(new THREE.CylinderGeometry(.3*k,.32*k,.35*k,12),mat(0xe8504a),x,2.8*k,z);solid(x,z,1.3*k,1.3*k,2.6*k);};
  scatter(95,1.1,20,(x,z)=>{pine(x,z);solid(x,z,.6,.6,3);});scatter(22,1.3,20,man);
  scatter(28,2.2,20,(x,z)=>{const f=sr()>.5,a=f?4:1,b=f?1:4;mesh(box(a,1.3,b),sn,x,.6,z);mesh(box(a*.8,.3,b*.8),sn,x,1.35,z);solid(x,z,a,b,1.4);});scatter(26,1.4,20,(x,z)=>{crate(x,z,1.25);solid(x,z,1.25,1.25,1.25);mesh(box(1.3,.18,1.3),sn,x,1.3,z);});
  release(keep);
  for(const[x,z]of[[-10,0],[10,3],[0,-9]]){block(x,z,1.6,1.6,1.5,ice,0,'#d8f2fc');}
  for(let i=0;i<60;i++){const a=S(0,6.283),d=S(HALF*1.45,HALF*1.8);pine(Math.cos(a)*d,Math.sin(a)*d);}
  for(let i=0;i<24;i++){const a=i/24*6.283,d=S(168,215),h=S(40,84),r=S(26,44),x=Math.cos(a)*d,z=Math.sin(a)*d;mesh(new THREE.ConeGeometry(r,h,6),mat(0x9fb2cc,{flatShading:true}),x,h/2-3,z,into,false).rotation.y=i;const q=mesh(new THREE.ConeGeometry(r*.5,h*.5,6),sn,x,h*.75-2.9,z,into,false);q.rotation.y=i;}
  edge(0xdfe9f4,1.2);
  // ロープウェイ: ふもとから頂上まで運ぶ
  {const A=[-5,.25,-43],E=[-34.9,11.3,-43],g=dynGroup(A[0],A[1],A[2]),r=mat(0xe8453a),dk=mat(0x39404e);g.position.set(0,0,0);mesh(box(3,.25,3),r,0,-.12,0,g);for(const a of[-1.4,1.4])for(const b of[-1.4,1.4])mesh(box(.14,2.9,.14),r,a,1.4,b,g);mesh(box(3.3,.25,3.3),r,0,2.9,0,g);mesh(box(3.4,.12,3.4),sn,0,3.08,0,g);for(const b of[-1.45,1.45])mesh(box(3,.1,.1),mat(0xffd23f),0,1,b,g);mesh(box(.16,1.5,.16),dk,0,3.8,0,g);batch(g,1);
    const L=Math.hypot(E[0]-A[0],E[1]-A[1]),q=mesh(box(L+6,.09,.09),dk,(A[0]+E[0])/2,(A[1]+E[1])/2+4.5,-43);q.rotation.z=Math.atan2(E[1]-A[1],E[0]-A[0])+Math.PI;
    for(const[x,z,y0,y1]of[[-2.6,-43,0,4.2],[-37.6,-43,11.25,16.6]]){for(const s of[-1,1])mesh(box(.35,y1-y0,.35),dk,x,(y0+y1)/2,z+s*2);mesh(box(.5,.35,4.6),dk,x,y1,z);for(const s of[-1,1])solid(x,z+s*2,.4,.4,y1,y0);}
    block(-5,-46,4,2.6,.25,log);sign('ロープウェイ',-2.38,3.5,-43,3.6,.8,'#e8453a','#fff',Math.PI/2,true);
    G.rides.push({g,w:3.1,d:3.1,carry:1,at:T=>{const q=T%24,u=q<3?0:q<12?(q-3)/9:q<15?1:(24-q)/9,k=u*u*(3-2*u);return{x:A[0]+(E[0]-A[0])*k,y:A[1]+(E[1]-A[1])*k,z:-43};}});}
  // かまくら
  for(const[x,z,ry]of[[-27,8,0],[25,11,1],[-6,33,0],[-62,40,1],[50,-44,0]]){const r=3.6,o=mesh(new THREE.SphereGeometry(r,20,10,0,6.2832,0,Math.PI/2),mat(0xf2f8ff,{side:THREE.DoubleSide}),x,0,z);o.scale.y=.95;const s=ry?-1:1;
    for(let i=0;i<5;i++)mesh(new THREE.TorusGeometry(Math.cos(i*.3)*r*1.005,.035,5,32),mat(0xb9d2ea),x,Math.sin(i*.3)*r*.95,z).rotation.x=Math.PI/2;
    for(const[a,b,w,d]of[[-3,0,.9,4.2],[3,0,.9,4.2],[0,-s*3,4.2,.9],[-2.2,-s*2.3,1.3,1.2],[2.2,-s*2.3,1.3,1.2],[-2.2,s*2.3,1.2,1.2],[2.2,s*2.3,1.2,1.2]])solid(x+a,z+b,w,d,2.5);solid(x,z,4.4,4.4,3.4,2.75);
    mesh(new THREE.PlaneGeometry(2.3,2.3),mat(0x3a5a7a),x,1.15,z+s*3.42).rotation.y=s<0?Math.PI:0;for(const a of[-1,1])block(x+a*1.45,z+s*3.6,.6,1.7,2.3,mat(0xe4f0fb));block(x,z+s*3.6,3.5,1.7,2.85,mat(0xe4f0fb),2.3);}
  // 大きいツリーと、かざり
  {const x=24,z=-9,K=[0xff5a4a,0xffd23f,0x4ac0ff,0xff8ad8];mesh(new THREE.CylinderGeometry(.6,.8,2,10),trunkM,x,1,z);for(let i=0;i<4;i++){const r=4-i*.85,y=3+i*2.1;mesh(new THREE.ConeGeometry(r,3.4,12),leafs[2],x,y,z);mesh(new THREE.ConeGeometry(r*.62,1.7,12),sn,x,y+.95,z);for(let j=0;j<9-i;j++){const a=j/(9-i)*6.283+i;mesh(new THREE.SphereGeometry(.24,8,6),mat_(K[(i+j)%4]),x+Math.cos(a)*r*.93,y-1.5,z+Math.sin(a)*r*.93);}}mesh(new THREE.OctahedronGeometry(.9),mat_(0xffd23f),x,11.6,z);solid(x,z,2,2,8);
    for(const[a,b,c]of[[-2.6,1.6,0],[2.4,2,1],[.4,3,2],[-2,-2.4,3]]){block(x+a,z+b,1.3,1.3,1.1,K[c]);mesh(box(.25,1.14,1.34),mat(0xffffff),x+a,.55,z+b);}}
  // 氷のつららと水晶、こおった滝
  for(let i=0;i<16;i++){const o=mesh(new THREE.ConeGeometry(.3,S(1,2.6),6),ice,-54.5+i*2.15,3.2,-26.85);o.rotation.x=Math.PI;}
  for(let i=0;i<7;i++)mesh(box(.9,S(3,3.7),.5),ice,-46+i*.85,1.8,-26.8+S(-.2,.2));for(const[x,z]of[[-52,-22],[52,-26],[52,24],[-52,26],[14,-52],[20,52],[-20,52]])for(let i=0;i<4;i++){const h=S(2,4.5),o=mesh(new THREE.CylinderGeometry(.05,.55,h,6),ice,x+S(-1,1),h/2-.2,z+S(-1,1));o.rotation.set(S(-.3,.3),0,S(-.3,.3));if(!i)solid(x,z,1.6,1.6,2.6);}
  // 巨大雪玉
  for(const[i,z]of[[0,-23],[1,23]])for(const k of[0,1]){const r=2.3,g=dynGroup(0,r,z),o=mesh(new THREE.IcosahedronGeometry(r,2),mat(0xffffff,{flatShading:true}),0,0,0,g),s=i?-1:1;
    G.rides.push({g,ball:r,hit:34,name:'巨大雪玉',roll:o,s,at:T=>{const q=(T+i*7+k*9)%18,x=(-104+q*15)*s;return{x,z,y:r,dx:s,dz:0,off:q>13.9};}});}
  G.print=1;{const g=new THREE.BufferGeometry(),N=PR.n,ix=[];PR.p=new Float32Array(N*12);PR.c=new Float32Array(N*16).fill(0);PR.t=new Float32Array(N);PR.i=0;for(let i=0;i<N;i++)ix.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3);const uv=new Float32Array(N*8);for(let i=0;i<N;i++)uv.set([0,0,1,0,0,1,1,1],i*8);g.setAttribute('position',new THREE.BufferAttribute(PR.p,3));g.setAttribute('color',new THREE.BufferAttribute(PR.c,4));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(ix);PR.g=g;const o=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:printTex(),transparent:true,vertexColors:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}));o.frustumCulled=false;G.dyn.push(o);}
  // ふる雪
  const n=700,P=new Float32Array(n*3);for(let i=0;i<n;i++){P[i*3]=S(-30,30);P[i*3+1]=S(0,24);P[i*3+2]=S(-30,30);}const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(P,3));const fl=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:.11,transparent:true,opacity:.9,depthWrite:false}));fl.frustumCulled=false;G.dyn.push(fl);
  G.step.push((dt,T)=>{const c=camera.position;for(let i=0;i<n;i++){let y=P[i*3+1]-dt*(2+i%3*.6);if(y<0)y+=24;P[i*3+1]=y;P[i*3]+=Math.sin(T+i)*dt*.5;}sg.attributes.position.needsUpdate=true;fl.position.set(c.x,Math.max(0,c.y-10),c.z);});
  G.tip='氷は つるつる！ ころがる雪玉に 気をつけろ。ロープウェイで 頂上へ';
  return[[-43,-46,11.25],[-33,-38,7.5],[-26,-30,3.75],[34,-40],[34,-35.4,3.75],[38,36],[38,41,3.75],[-38,36],[-38,41.4,3.75],[2,40],[2,45,3.75],[42,0],[42,5,3.75],[8,-41],[-42,5],[0,3],[-13,-4],[-27,7],[25,12],[-6,32],[20,-13],[12,-46],[72,-62.6,3.75],[76,-6.6,3.75],[36,73.4,3.75],[-30,71.4,3.75],[-76,55.4,3.75],[-78,3.4,3.75],[64,60],[62,37],[-62,39],[50,-45],[-58,-75],[84,84],[-84,84]].filter(([x,z,y=0])=>freeAt(x,y,z,.5));
}

// ================= 足跡（雪山だけ） =================
// 歩いた人みんなの足跡が残り、45秒かけて消える。1つのメッシュにまとめて軽くする
const PR={n:900,life:45};
function printTex(){const c=document.createElement('canvas');c.width=32;c.height=64;const g=c.getContext('2d');g.fillStyle='#fff';g.beginPath();g.ellipse(16,22,11,19,0,0,7);g.fill();g.beginPath();g.ellipse(16,52,8.5,9,0,0,7);g.fill();return new THREE.CanvasTexture(c);}
function stepPrints(dt){
  if(!G.print||state!=='play')return;
  const L=[...(you.alive&&!you.air&&you.ground?[you]:[]),...bots.filter(b=>!b.air&&b.ground),...act().filter(p=>p.alive&&!p.air&&!p.run)];
  for(const e of L){const dx=e.x-(e.px_??e.x),dz=e.z-(e.pz_??e.z),l=Math.hypot(dx,dz);if(e.px_===undefined||l>4){e.px_=e.x;e.pz_=e.z;continue;}if(l<.75)continue;e.px_=e.x;e.pz_=e.z;if(G.ice(e.x,e.z,e.y))continue;
    e.ft=-(e.ft||1);const y=floorAt({x:e.x,y:e.y+.1,z:e.z},.05)+.025;if(Math.abs(y-e.y)>.2)continue;const a=dx/l,b=dz/l,cx=e.x-b*.16*e.ft,cz=e.z+a*.16*e.ft,i=PR.i;PR.i=(i+1)%PR.n;PR.t[i]=PR.life;
    [[-.15,.27],[.15,.27],[-.15,-.27],[.15,-.27]].forEach(([u,v],j)=>{PR.p.set([cx-b*u+a*v,y,cz+a*u+b*v],i*12+j*3);PR.c.set([.24,.36,.58,.9],i*16+j*4);});PR.dirty=1;}
  if((PR.q=(PR.q||0)-dt)<0){PR.q=.5;for(let i=0;i<PR.n;i++)if(PR.t[i]>0){PR.t[i]-=.5;const a=.85*clamp(PR.t[i]/18,0,1);for(let j=0;j<4;j++)PR.c[i*16+j*4+3]=a;PR.dirty=1;}}
  if(PR.dirty){PR.dirty=0;PR.g.attributes.position.needsUpdate=PR.g.attributes.color.needsUpdate=true;}
}
// 近くを走る敵の足音
function stepSounds(){for(const e of[...bots.filter(b=>!b.air&&b.ground),...act().filter(p=>p.alive&&!p.air&&!p.run&&!p.bx)]){const l=Math.hypot(e.x-(e.sx_??e.x),e.z-(e.sz_??e.z));if(e.sx_===undefined||l>2){e.sx_=e.x;e.sz_=e.z;const d=Math.hypot(e.x-you.x,(e.y-you.y)*2,e.z-you.z);if(l>2&&l<5&&d<16)nz(.34*(1-d/16),.07,G.print?1500:620,G.print?500:160);}}}

// ================= しかけの動き =================
const MAPS2=[
  {n:'モール',f:mall,haze:0xe6ecf2,sky:0x8fb8e0,fog:[80,260],hemi:[0xfffaf0,0xfff0dc,1.12],sun:[0xfff2dc,.62],mc:'#d8d2c6'},
  {n:'火山',half:90,f:volcano,haze:0xffc9a0,sky:0x4a7fc4,fog:[90,330],hemi:[0xffdcc4,0x8a5a40,.72],sun:[0xffc890,2.3],cl:0xffd8c0,mc:'#8a6a4a'},
  {n:'雪山',half:90,f:snow,haze:0xdcebfa,sky:0x5fa4e4,fog:[75,300],hemi:[0xd8e8ff,0xb8c8dc,.74],sun:[0xfff0dc,1.75],mc:'#dbe6f2'}];
const floorOf=y=>clamp(Math.floor((y+.6)/G.fh),0,Math.max(0,G.floors-1));
function knock(e,x,z,p){if(e===you){you.kx=x*p;you.kz=z*p;}e.vy=9;e.ground=false;}
function stepMap(dt){
  const T=CLK();for(const r of G.rides){const p=r.at(T);r.py=r.g.position.y;r.px=r.g.position.x;r.pz=r.g.position.z;r.g.position.set(p.x,r.ball||p.y,p.z);r.top=p.y;r.dx=p.dx;r.dz=p.dz;r.g.visible=!p.off;r.off=p.off;if(r.roll)r.roll.rotation.z=-p.x/r.ball;}
  for(const f of G.step)f(dt,T);for(const[o,p]of G.far)o.visible=p.distanceToSquared(camera.position)<700; // 遠くの小さい札は描かない
  stepPrints(dt);if(state!=='play')return;stepSounds();
  const L=[...(you.alive&&!you.air?[you]:[]),...bots.filter(b=>!b.air)];you.hid=false;
  for(const e of L){
    for(const p of G.pads)if(Math.abs(e.x-p.x)<p.w/2&&Math.abs(e.z-p.z)<p.d/2&&e.y<p.y+.35&&e.y>p.y-.3&&(e.vy||0)<=.1){e.y=p.y+.3;e.vy=p.v;e.ground=false;fsnd.boing(Math.hypot(e.x-you.x,e.z-you.z));if(e===you){track('jump');if(p.fly){puff(V(p.x,p.y+1,p.z),0xff8a2a,30,9,.2,1);nz(1,.8,900,80);you.flyT=.8;}}}
    e.rideT=(e.rideT||0)-dt;
    for(const r of G.rides){if(r.off)continue;
      if(r.ball){if(Math.hypot(e.x-r.g.position.x,e.z-r.g.position.z)<r.ball+.3&&e.y<r.ball*1.7&&!(e.rideT>0)){e.rideT=1.2;const side=Math.sign(e.z-r.g.position.z)||1;knock(e,r.dx*.8,side*.9,15);snd.wall();if(e===you)hurt(r.hit,{name:r.name,x:r.g.position.x,z:r.g.position.z});else botHurt(e,r.hit,null,true);}continue;}
      if(Math.abs(e.x-r.g.position.x)<r.w/2+.1&&Math.abs(e.z-r.g.position.z)<r.d/2+.1&&e.y>=Math.min(r.top,r.py)-.55&&e.y<=r.top+.3&&(e.vy||0)<=.2){if(r.carry)moveBody(e,r.g.position.x-r.px,r.g.position.z-r.pz);e.y=r.top;e.vy=0;e.ground=true;}
    }
  }
  if(you.flyT>0&&(you.flyT-=dt)<=0&&!you.ground){you.air='glide';you.vy=Math.min(you.vy,8);}
  for(const h of G.hides)if(Math.abs(you.x-h.x)<h.w&&Math.abs(you.z-h.z)<h.d&&Math.abs(you.y-h.y)<.6){you.hid=true;break;}
  you.loud=Math.max(0,(you.loud||0)-dt);
}
// ボットから見えないとき: 服の中、停電で遠いとき
const unseen=b=>you.hid&&!(you.loud>0)&&Math.hypot(you.x-b.x,you.z-b.z)>1.8||G.dark&&!(you.loud>0)&&Math.hypot(you.x-b.x,you.z-b.z)>9;
// 氷ですべる、はね飛ばされる
function funMove(vx,vz,dt){
  const ice=G.ice&&you.ground&&G.ice(you.x,you.z,you.y),k=ice?Math.min(1,dt*1.1):1;you.ivx=(you.ivx||0)+((ice?vx*1.35:vx)-(you.ivx||0))*k;you.ivz=(you.ivz||0)+((ice?vz*1.35:vz)-(you.ivz||0))*k;
  moveBody(you,(you.ivx+(you.kx||0))*dt,(you.ivz+(you.kz||0))*dt);const q=Math.exp(-dt*(you.ground?6:.8));you.kx=(you.kx||0)*q;you.kz=(you.kz||0)*q;
}
// ---- スタート位置（モールは全員ばらばらの階から） ----
function pickSpawn(first){
  const L=G.spawns,foe=[...act().filter(p=>p.alive),...bots];
  if(first&&match.br&&match.ps.size){let s=match.id%2147483646+1;const q=L.map((_,i)=>i);for(let i=q.length-1;i>0;i--){s=s*16807%2147483647;const j=s%(i+1);[q[i],q[j]]=[q[j],q[i]];}const me_=[Net.me,...match.ps.keys()].sort().indexOf(Net.me);return L[q[me_%q.length]];}
  let b=null,bd=-1;for(let i=0;i<7;i++){const p=L[Math.random()*L.length|0],d=Math.min(40,...foe.map(e=>Math.hypot(e.x-p[0],e.z-p[2],(e.y-p[1])*3)));if(d>bd+4){bd=d;b=p;}}return b||L[Math.random()*L.length|0];
}
function placeBot(b){const L=G.spawns;let p=null;for(let i=0;i<30;i++){p=L[Math.random()*L.length|0];const d=Math.hypot(p[0]-you.x,p[2]-you.z);if(match.br?d>14||Math.abs(p[1]-you.y)>3:d>12&&d<50&&Math.abs(p[1]-you.y)<6)break;}Object.assign(b,{x:p[0],y:p[1],z:p[2],air:0,ground:true,path:null});setAir(b.h,0);}
// ---- ボットの道順 ----
function nearNode(e){let b=-1,q=1e9;G.nav.forEach((n,i)=>{const d=Math.hypot(n.x-e.x,n.z-e.z)+Math.abs(n.y-e.y)*12;if(d<q){q=d;b=i;}});return b;}
function navigate(b,dt){
  b.navT=(b.navT||0)-dt;
  // すぐ近くまで来たら、道の点から離れて、まっすぐ相手へ向かう
  if(b.chase&&b.navT>0){const h=b.chase,dx=h.x-b.x,dz=h.z-b.z,l=Math.hypot(dx,dz);if(l>1.5&&Math.abs(h.y-b.y)<2&&(h===you?you.alive:h.hp>0))return[dx/l,dz/l];b.chase=null;b.path=null;}b.chase=null;
  if(!b.path||!b.path.length||b.navT<=0){const a=nearNode(b),h=match.br&&Math.random()<clamp((mt()-30)/90,0,.85)&&prey(b),c=h?nearNode(h):Math.random()<.65&&you.alive?nearNode(you):Math.random()*G.nav.length|0,P=new Map([[a,-1]]),Q=[a];while(Q.length){const i=Q.shift();if(i===c)break;for(const j of G.nav[i].to)if(!P.has(j)){P.set(j,i);Q.push(j);}}const r=[];for(let i=P.has(c)?c:a;i>=0;i=P.get(i))r.unshift(i);b.path=r;b.navT=14;if(h&&a===c&&Math.abs(h.y-b.y)<2){b.chase=h;b.navT=6;}b.stuck=0;b.lx=b.x;b.lz=b.z;}
  const n=G.nav[b.path[0]],dx=n.x-b.x,dz=n.z-b.z,l=Math.hypot(dx,dz);if(l<1.1&&Math.abs(n.y-b.y)<1.6){b.path.shift();return[0,0];}
  b.stuck+=dt;if(b.stuck>1.5){if(Math.hypot(b.x-b.lx,b.z-b.lz)<.8){b.det=.6;b.side=Math.random()<.5?1:-1;if(++b.stk>3){b.path=null;b.stk=0;}}else b.stk=0;b.stuck=0;b.lx=b.x;b.lz=b.z;}
  return[dx/(l||1),dz/(l||1)];
}
