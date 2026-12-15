(()=>{
'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const mc=document.getElementById('minimap'),mctx=mc.getContext('2d');
const $=id=>document.getElementById(id);
let W=innerWidth,H=innerHeight,DPR=Math.min(devicePixelRatio||1,2);
function resize(){W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0);mc.width=300;mc.height=300}
addEventListener('resize',resize);resize();
const keys={};let mouse={x:W/2,y:H/2,down:false};
addEventListener('keydown',e=>{keys[e.key.toLowerLanguage?.()||e.key.toLowerCase()]=true;if(e.code==='Space')e.preventDefault();if(e.key==='Escape'&&state==='playing')togglePause()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
canvas.addEventListener('mousemove',e=>{mouse.x=e.clientX;mouse.y=e.clientY});
canvas.addEventListener('mousedown',()=>mouse.down=true);addEventListener('mouseup',()=>mouse.down=false);

const names=['KÖKLER','KİLİTLİ HOL','KOR','FISILDAYAN KAT','ZULÜMAT','YÜREK ODASI','SONUN KAPISI'];
let state='menu',paused=false,last=0,time=0,roomAnim=0,shake=0,toastTimer=0;
let player,enemies=[],bullets=[],particles=[],pickups=[],rooms=[],current={x:3,y:3},cleared=false,level=1,score=0;
const world={w:1100,h:700};

function rand(a,b){return a+Math.random()*(b-a)}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function lerp(a,b,t){return a+(b-a)*t}
function makeRooms(){
 rooms=[];for(let y=0;y<7;y++)for(let x=0;x<7;x++)rooms.push({x,y,type:'empty',vis:false,cleared:false});
 let x=3,y=3,path=[[x,y]];rooms[24].type='start';rooms[24].vis=true;rooms[24].cleared=true;
 const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
 for(let i=0;i<15;i++){let d=dirs[(Math.random()*dirs.length)|0],nx=x+d[0],ny=y+d[1];if(nx<1||nx>5||ny<1||ny>5){i--;continue}x=nx;y=ny;if(!path.some(p=>p[0]==x&&p[1]==y)){path.push([x,y]);let r=rooms[y*7+x];r.type=i>12?'boss':'room'}}
 for(const p of path){let r=rooms[p[1]*7+p[0]];if(r.type==='empty')r.type='room'}
 // add a few branches
 for(let i=0;i<5;i++){let p=path[(Math.random()*path.length)|0],d=dirs[(Math.random()*dirs.length)|0],x=p[0]+d[0],y=p[1]+d[1];if(x>0&&x<6&&y>0&&y<6){let r=rooms[y*7+x];if(r.type==='empty')r.type='room'}}
}
function newPlayer(){return{x:world.w/2,y:world.h/2,r:18,hp:100,maxHp:100,damage:22,speed:210,fireRate:.38,bulletSpeed:620,range:1,bulletSize:5,armor:0,xp:0,xpNeed:45,lvl:1,inv:0,dir:0,coins:0,shots:1,pierce:0,regen:0}}
function startGame(){makeRooms();player=newPlayer();level=1;score=0;pickups=[];particles=[];bullets=[];roomAnim=1;enterRoom(3,3,true);state='playing';paused=false;hideOverlay()}
function enterRoom(x,y,initial=false){current={x,y};let r=rooms[y*7+x];r.vis=true;if(initial)r.cleared=true;cleared=r.cleared||r.type==='start';player.x=world.w/2;player.y=world.h/2;bullets=[];enemies=[];
 if(!cleared){let n=r.type==='boss'?1:4+Math.floor(level*.7)+((x+y)%3);for(let i=0;i<n;i++)spawnEnemy(r.type==='boss'?'boss':(Math.random()<.25?'spitter':'wraith'),i)}
 roomAnim=1;$('roomName').textContent=textForRoom(r);}
function textForRoom(r){if(r.type==='boss')return 'BAŞKAN';if(r.type==='start')return 'KÖKLER';return names[Math.min(names.length-1,1+(level-1)%5)]}
function spawnEnemy(type,i=0){let a=Math.random()*Math.PI*2,edge=(Math.random()<.5);let x=edge?rand(130,970):((Math.random()<.5)?150:950),y=edge?((Math.random()<.5)?120:580):rand(120,580);let elite=Math.random()<.12+level*.01;
 let e={x,y,r:type==='boss'?48:type==='spitter'?19:16,hp:0,maxHp:0,speed:0,damage:0,type,phase:rand(0,6),cd:rand(.2,1.2),hit:0,elite};
 if(type==='boss'){e.hp=e.maxHp=380+level*80;e.speed=42;e.damage=24;e.r=48}else if(type==='spitter'){e.hp=e.maxHp=30+level*10;e.speed=48;e.damage=10}else{e.hp=e.maxHp=44+level*12;e.speed=58+level*4;e.damage=12}
 if(elite){e.hp*=1.8;e.maxHp=e.hp;e.speed*=.8;e.r+=5;e.damage+=5}
 enemies.push(e)}
function closeDoors(){cleared=false}
function doorOpen(){if(cleared)return true}

function createBullets(owner,x,y,a,opts={}){let count=opts.count||1,spread=opts.spread||.16;for(let i=0;i<count;i++){let aa=a+(i-(count-1)/2)*spread;bullets.push({x,y,vx:Math.cos(aa)*(opts.speed||player.bulletSpeed),vy:Math.sin(aa)*(opts.speed||player.bulletSpeed),r:opts.r||player.bulletSize,life:opts.life||1.1,damage:opts.damage||player.damage,pierce:opts.pierce??player.pierce,enemy:!!opts.enemy,color:opts.color||'#dcbf83',trail:[]})}}
function shoot(a){createBullets(player,player.x,player.y,a,{count:player.shots,spread:.13})}

function update(dt){
 if(state!=='playing'||paused)return;time+=dt;roomAnim=Math.max(0,roomAnim-dt*2);player.inv=Math.max(0,player.inv-dt);player.regen&&(player.hp=Math.min(player.maxHp,player.hp+player.regen*dt));
 let dx=(keys['d']||keys['arrowright']?1:0)-(keys['a']||keys['arrowleft']?1:0),dy=(keys['s']||keys['arrowdown']?1:0)-(keys['w']||keys['arrowup']?1:0); // touch merged below
 let len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;if(touchMove.x||touchMove.y){dx=touchMove.x;dy=touchMove.y}player.x+=dx*player.speed*dt;player.y+=dy*player.speed*dt;player.x=Math.max(55,Math.min(world.w-55,player.x));player.y=Math.max(55,Math.min(world.h-55,player.y));
 let aim;if(touchAim.x||touchAim.y)aim=Math.atan2(touchAim.y,touchAim.x);else aim=Math.atan2(mouse.y-H/2,mouse.x-W/2);
 if(aim!==undefined)player.dir=aim;if((mouse.down||keys[' '])&&player.fireCd<=0){shoot(aim);player.fireCd=player.fireRate}player.fireCd=(player.fireCd||0)-dt;
 // enemy ai
 for(let e of enemies){e.hit=Math.max(0,e.hit-dt);e.phase+=dt;e.cd-=dt;let d=dist(e,player),a=Math.atan2(player.y-e.y,player.x-e.x);
  if(e.type==='boss'){
   if(d>150)e.x+=Math.cos(a)*e.speed*dt,e.y+=Math.sin(a)*e.speed*dt;if(e.cd<0){let count=d<260?12:8;for(let i=0;i<count;i++)createBullets(e,e.x,e.y,i/count*Math.PI*2,{enemy:true,speed:150+level*8,damage:e.damage,r:7,life:4,color:'#9e5266'});e.cd=rand(1.8,2.5)}
  }else if(e.type==='spitter'){if(d>230)e.x+=Math.cos(a)*e.speed*dt,e.y+=Math.sin(a)*e.speed*dt;if(e.cd<0&&d<420){createBullets(e,e.x,e.y,a,{enemy:true,speed:240,damage:e.damage,r:6,life:3,color:'#8eaa79'});e.cd=rand(1.4,2.3)}}else{if(d>38)e.x+=Math.cos(a)*e.speed*dt,e.y+=Math.sin(a)*e.speed*dt}
  if(d<e.r+player.r&&player.inv<=0)damagePlayer(e.damage,e.x,e.y)
 }
 // bullets
 for(let b of bullets){b.trail.push({x:b.x,y:b.y});if(b.trail.length>5)b.trail.shift();b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.x<35||b.x>world.w-35||b.y<35||b.y>world.h-35)b.life=-1;
  if(b.enemy){if(dist(b,player)<b.r+player.r&&player.inv<=0){damagePlayer(b.damage,b.x,b.y);b.life=-1}}else for(let e of enemies){if(!e.dead&&dist(b,e)<b.r+e.r){e.hp-=b.damage;e.hit=.08;sparks(b.x,b.y,b.color,5);b.pierce>0?b.pierce--:b.life=-1;if(e.hp<=0)killEnemy(e)}}
 }
 bullets=bullets.filter(b=>b.life>0);enemies=enemies.filter(e=>!e.dead);
 // particles/pickups
 for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;p.life-=dt}particles=particles.filter(p=>p.life>0);
 for(let p of pickups){if(dist(p,player)<38){if(p.type==='coin')player.coins+=p.value;else if(p.type==='xp'){player.xp+=p.value;while(player.xp>=player.xpNeed)levelUp()}p.dead=true;sparkText(p.x,p.y,p.type==='coin'?'+ G':'XP')} }pickups=pickups.filter(p=>!p.dead);
 if(enemies.length===0&&!cleared){clearRoom()}
 checkDoors();shake=Math.max(0,shake-dt*18);updateHUD();drawMinimap();
}
function damagePlayer(d,x,y){player.hp-=Math.max(1,d-player.armor);player.inv=.75;shake=8;sparks(player.x,player.y,'#bd5c61',12);if(player.hp<=0)gameOver()}
function killEnemy(e){e.dead=true;score+=e.type==='boss'?500:100;let n=e.type==='boss'?12:rand(.3,1.5)|0;for(let i=0;i<n;i++)pickups.push({x:e.x+rand(-15,15),y:e.y+rand(-15,15),type:'coin',value:e.elite?5:1,life:99,r:7});for(let i=0;i<3;i++)pickups.push({x:e.x+rand(-20,20),y:e.y+rand(-20,20),type:'xp',value:7,r:5,life:99});sparks(e.x,e.y,e.elite?'#cf9f53':'#9b7770',e.type==='boss'?30:14);if(e.type==='boss')setTimeout(()=>{toast('Zindan sustu. Şafağa ulaştın.');state='win';showWin()},600)}
function clearRoom(){cleared=true;let r=rooms[current.y*7+current.x];r.cleared=true;toast(r.type==='boss'?'BÜYÜK RUH ZAPT EDİLDİ':'ODA TEMİZLENDİ');if(r.type!=='boss')pickups.push({x:world.w/2,y:world.h/2,type:'xp',value:18,r:8,life:99})}
function checkDoors(){if(player.x<75&&cleared)tryMove(-1,0,'l');if(player.x>world.w-75&&cleared)tryMove(1,0,'r');if(player.y<75&&cleared)tryMove(0,-1,'u');if(player.y>world.h-75&&cleared)tryMove(0,1,'d')}
function tryMove(dx,dy){let nx=current.x+dx,ny=current.y+dy;if(nx<0||nx>6||ny<0||ny>6)return;let r=rooms[ny*7+nx];if(r.type==='empty')return;enterRoom(nx,ny)}

function levelUp(){player.lvl++;player.xp-=player.xpNeed;player.xpNeed=Math.floor(player.xpNeed*1.35);showChoices()}
function showChoices(){paused=true;let pool=[['⚔','Keskinlik','Hasar ve mermi boyutu artar','damage'],['♢','Çifte Ruh','İkinci bir mermi ateşler','multi'],['➶','Hızlı Eller','Atış aralığı %25 azalır','fire'],['♥','Kızıl Yaşam','Maksimum can +25','health'],['◈','Gölge Zırhı','Alınan hasar azalır','armor'],['✦','Ruh Hızı','Hareket hızı artar','speed']];pool.sort(()=>Math.random()-.5);let cards=pool.slice(0,3).map(a=>`<div class="card" data-up=${a[3]}><div class="icon">${a[0]}</div><h3>${a[1]}</h3><p>${a[2]}</p></div>`).join('');$('choices').innerHTML=cards;$('overTitle').textContent='Ruh yükseldi';$('overSub').textContent='Bir güç seç';$('overlay').classList.add('shown');document.querySelectorAll('.card').forEach(c=>c.onclick=()=>{applyUpgrade(c.dataset.up);paused=false;hideOverlay()})}
function applyUpgrade(type){if(type==='damage'){player.damage*=1.25;player.bulletSize+=1}if(type==='multi')player.shots=Math.min(5,player.shots+1);if(type==='fire')player.fireRate*=.75;if(type==='health'){player.maxHp+=25;player.hp+=25}if(type==='armor')player.armor+=3;if(type==='speed')player.speed+=28}
function gameOver(){state='gameover';$('overTitle').textContent='Ruh söndü';$('overSub').textContent=`Skor ${score} · Katman ${level} · Altın ${player.coins}`;$('choices').innerHTML='<button class="startbtn">Yeniden Doğ</button>';$('overlay').classList.add('shown');document.querySelector('.startbtn').onclick=startGame}
function showWin(){$('overTitle').textContent='Zindanı Taştın';$('overSub').textContent=`Skor ${score} · Altın ${player.coins}`;$('choices').innerHTML='<button class="startbtn">Tekrar Oyna</button>';$('overlay').classList.add('shown');document.querySelector('.startbtn').onclick=startGame}
function togglePause(){paused=!paused;if(paused){$('overTitle').textContent='Duraklatıldı';$('overSub').textContent='Zaman bekliyor';$('choices').innerHTML='<button class="startbtn">Devam Et</button>';$('overlay').classList.add('shown');document.querySelector('.startbtn').onclick=()=>{paused=false;hideOverlay()}}else hideOverlay()}
function hideOverlay(){ $('overlay').classList.remove('shown') }
function toast(t){$('toast').textContent=t;$('toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('on'),2200)}
function sparks(x,y,c,n){for(let i=0;i<n;i++){let a=Math.random()*Math.PI*2,s=rand(40,180);particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rand(.25,.7),max:.7,c,r:rand(1,4)})}}
function sparkText(x,y,t){particles.push({x,y,vx:0,vy:-25,life:1,max:1,text:t,c:'#dccb96',r:1})}
function updateHUD(){let hp=Math.max(0,player.hp/player.maxHp*100);$('hp').style.width=hp+'%';$('hptext').textContent=Math.ceil(player.hp)+' / '+player.maxHp;$('xp').style.width=Math.min(100,player.xp/player.xpNeed*100)+'%';$('lvl').textContent=player.lvl}

let camera={x:0,y:0};
function draw(){ctx.clearRect(0,0,W,H);if(state==='menu'||!player)return;
 camera.x=W/2-world.w/2;camera.y=H/2-world.h/2; // centered fixed room
 ctx.save();ctx.translate(camera.x+rand(-shake,shake),camera.y+rand(-shake,shake));
 // stone floor
 let grd=ctx.createRadialGradient(world.w/2,world.h/2,50,world.w/2,world.h/2,650);grd.addColorStop(0,'#25212a');grd.addColorStop(.55,'#1a1720');grd.addColorStop(1,'#0d0b10');ctx.fillStyle=grd;ctx.fillRect(0,0,world.w,world.h);
 ctx.strokeStyle='#342f38';ctx.lineWidth=1;for(let x=70;x<world.w;x+=70){ctx.beginPath();ctx.moveTo(x,45);ctx.lineTo(x,world.h-45);ctx.stroke()}for(let y=70;y<world.h;y+=70){ctx.beginPath();ctx.moveTo(45,y);ctx.lineTo(world.w-45,y);ctx.stroke()}
 // cracks and rubble
 ctx.fillStyle='rgba(8,7,10,.28)';for(let i=0;i<24;i++){ctx.beginPath();let x=(i*137)%1000+50,y=(i*83)%620+40;ctx.ellipse(x,y,rand(5,16),rand(2,7),i,0,Math.PI*2);ctx.fill()}
 // walls
 ctx.fillStyle='#09080b';ctx.fillRect(0,0,world.w,55);ctx.fillRect(0,world.h-55,world.w,55);ctx.fillRect(0,0,55,world.h);ctx.fillRect(world.w-55,0,55,world.h);
 ctx.strokeStyle='#4b4050';ctx.lineWidth=3;ctx.strokeRect(54,54,world.w-108,world.h-108);
 drawDoors();
 // pickups
 for(let p of pickups){ctx.globalAlpha=.9;ctx.fillStyle=p.type==='coin'?'#dcb45e':'#91b4b7';ctx.beginPath();ctx.arc(p.x,p.y,p.r+(Math.sin(time*5+p.x)*2),0,Math.PI*2);ctx.fill();ctx.shadowBlur=12;ctx.shadowColor=ctx.fillStyle;ctx.fill();ctx.shadowBlur=0}
 // player
 ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.dir);ctx.fillStyle='#15121a';ctx.beginPath();ctx.ellipse(-4,8,19,22,.2,0,Math.PI*2);ctx.fill();ctx.fillStyle=player.inv>0&&Math.sin(time*30)>0?'#e8d9aa':'#c4b89a';ctx.beginPath();ctx.arc(0,0,player.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#6d5265';ctx.beginPath();ctx.arc(-3,-6,13,0,Math.PI*2);ctx.fill();ctx.fillStyle='#dbcc9e';ctx.fillRect(8,-4,28,8);ctx.fillStyle='#302838';ctx.fillRect(20,-7,18,14);ctx.restore();
 // enemies
 for(let e of enemies){ctx.save();ctx.translate(e.x,e.y);let c=e.hit?'#fff':(e.elite?'#8b7951':e.type==='boss'?'#70404f':e.type==='spitter'?'#8eaa79':'#8f6566');ctx.fillStyle='#100d13';ctx.beginPath();ctx.ellipse(0,8,e.r*1.05,e.r*.8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,e.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(20,14,20,.75)';ctx.beginPath();ctx.arc(-e.r*.35,-e.r*.15,e.r*.18,0,Math.PI*2);ctx.arc(e.r*.35,-e.r*.15,e.r*.18,0,Math.PI*2);ctx.fill();if(e.type==='boss'){ctx.fillStyle='#cf6676';ctx.beginPath();ctx.moveTo(-38,-22);ctx.lineTo(-28,-55);ctx.lineTo(-10,-28);ctx.lineTo(10,-28);ctx.lineTo(28,-55);ctx.lineTo(38,-22);ctx.fill()}ctx.restore();if(e.hp<e.maxHp){ctx.fillStyle='#171016';ctx.fillRect(e.x-e.r,e.y-e.r-15,e.r*2,5);ctx.fillStyle='#bd6265';ctx.fillRect(e.x-e.r,e.y-e.r-15,e.r*2*(e.hp/e.maxHp),5)}}
 // bullets
 for(let b of bullets){for(let i=0;i<b.trail.length;i++){ctx.globalAlpha=i/b.trail.length*.25;ctx.fillStyle=b.color;ctx.beginPath();ctx.arc(b.trail[i].x,b.trail[i].y,b.r*.7,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;ctx.shadowBlur=12;ctx.shadowColor=b.color;ctx.fillStyle=b.color;ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
 // particles
 for(let p of particles){ctx.globalAlpha=Math.min(1,p.life/p.max);if(p.text){ctx.fillStyle=p.c;ctx.font='bold 13px Georgia';ctx.fillText(p.text,p.x,p.y)}else{ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill()}}ctx.globalAlpha=1;
 if(roomAnim>0){ctx.fillStyle=`rgba(8,7,11,${roomAnim*.85})`;ctx.fillRect(0,0,world.w,world.h)}
 ctx.restore();
}
function drawDoors(){let r=rooms[current.y*7+current.x];for(let [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){let nx=current.x+dx,ny=current.y+dy;if(nx>=0&&nx<7&&ny>=0&&ny<7&&rooms[ny*7+nx].type!=='empty'){}
 ctx.fillStyle=cleared?'#3a3040':'#151119';let side; if(dx===0&&dy<0){ctx.fillRect(world.w/2-55,0,110,55);side='u'}else if(dx===0&&dy>0){ctx.fillRect(world.w/2-55,world.h-55,110,55);side='d'}else if(dx<0){ctx.fillRect(0,world.h/2-55,55,110);side='l'}else{ctx.fillRect(world.w-55,world.h/2-55,55,110);side='r'}
 }}

function drawMinimap(){let size=150,DPRMAP=2;let cssW=$('minimap').clientWidth||150,cssH=$('minimap').clientHeight||150;if(mc.width!==cssW*DPRMAP){mc.width=cssW*DPRMAP;mc.height=cssH*DPRMAP}mctx.setTransform(DPRMAP,0,0,DPRMAP,0,0);mctx.clearRect(0,0,cssW,cssH);let sw=12,gap=5,startX=(cssW-(sw*7+gap*6))/2,startY=(cssH-(sw*7+gap*6))/2;
 for(let y=0;y<7;y++)for(let x=0;x<7;x++){let r=rooms[y*7+x];if(!r.vis)continue;mctx.fillStyle=(x===current.x&&y===current.y)?'#dccb96':r.type==='boss'?'#9a5264':'#504656';mctx.fillRect(startX+x*(sw+gap),startY+y*(sw+gap),sw,sw)}}

// touch controls
const touchMove={x:0,y:0},touchAim={x:0,y:0};
function setupStick(el,key){let active=false,base={x:0,y:0};function pos(e){let t=e.touches[0],r=el.getBoundingClientRect();base={x:r.left+r.width/2,y:r.top+r.height/2};let dx=t.clientX-base.x,dy=t.clientY-base.y,max=r.width*.34,len=Math.hypot(dx,dy)||1;if(len>max){dx=dx/len*max;dy=dy/len*max}el.querySelector('i').style.transform=`translate(${dx}px,${dy}px)`;key.x=dx/max;key.y=dy/max}el.addEventListener('touchstart',e=>{e.preventEventDefault?.();active=true;pos(e)},{passive:false});el.addEventListener('touchmove',e=>{e.preventDefault();pos(e)},{passive:false});el.addEventListener('touchend',()=>{active=false;key.x=0;key.y=0;el.querySelector('i').style.transform=''} )}
setupStick(document.getElementById('stickMove'),touchMove);setupStick(document.getElementById('stickAim'),touchAim);

function menu(){makeRooms();$('overTitle').textContent='Zindan Ruhu';$('overSub').textContent='Karanlığa adım at';$('choices').innerHTML='<button class="startbtn">OYUNA BAŞLA</button>';$('overlay').classList.add('shown');document.querySelector('.startbtn').onclick=startGame;state='menu';}
menu();
function loop(t){let dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);
})();