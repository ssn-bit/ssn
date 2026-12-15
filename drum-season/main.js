'use strict';
const $=id=>document.getElementById(id), c=$('scene').getContext('2d'), lane=$('track').getContext('2d');
const ink='#37211c',red='#e54829',gold='#ffb437',cream='#fff3d1',jade='#19796b',pi=Math.PI;
function shape(p,f,s=ink,w=4){if(f){c.fillStyle=f;c.fill(p)}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(p)}}
function path(d,...args){shape(new Path2D(d),...args)}
function oval(x,y,a,b,...args){let p=new Path2D();p.ellipse(x,y,a,b,0,0,2*pi);shape(p,...args)}
function group(x,y,r,z,fn){c.save();c.translate(x,y);c.rotate(r);c.scale(z,z);fn();c.restore()}
function flower(x,y,z,col=red){group(x,y,x,z,()=>{for(let i=0;i<5;i++){c.rotate(2*pi/5);oval(0,-10,8,10,col,null)}oval(0,0,5,5,'#ffe29b',null)})}
function cloud(x,y,z){group(x,y,0,z,()=>{path('M-120 0H80Q117 0 110 -23Q105 -40 80 -36C90 -70 28 -87 12 -54Q-28 -72 -39 -35Q-75 -42 -74 -17H-110',cream,'#dda553',3);path('M-30 -17H57C85 -18 72 -49 52 -37Q44 -28 55 -28M-75 14H28',null,'#dda553',3)})}
function lantern(x,y,z,t){group(x,y,Math.sin(t+x)*.05,z,()=>{path('M0 -500V116M-7 80V135M7 80V135',null,'#a6391d',5);oval(0,0,56,61,red);oval(0,0,35,61,null,'#aa2b1e',3);oval(0,0,11,61,null,'#ffb640',3);for(let i of [-1,1]){group(0,57*i,0,1,()=>path('M-24 -8H24V8H-24Z',gold))}oval(0,76,10,10,gold)})}
function tiger(t,p){
 const bounce=Math.sin(t*2*pi)*4;
 oval(0,222,206,21,'#114a44ab',null);
 for(const side of [-1,1])group(side*167,40,side*.8,1,()=>{for(let i=-6;i<=6;i++)group(0,0,i*.15,1,()=>path('M0 0L-10 -104Q0 -114 10 -104Z',i%2?'#ef5d31':'#ffd572','#9f341e',2))});
 group(0,bounce+p*10,Math.sin(t*pi)*.035,1,()=>{
 path('M-107 87Q-131 -49 0 -41Q126 -41 110 87Z',jade);
 path('M-66 -21Q-52 49 0 59Q54 36 70 -26',red);
 for(let i of [-1,1]){oval(i*94,-147,46,47,gold);oval(i*94,-147,29,29,'#ad432a');}
 path('M-131 -72Q-137 -181 0 -182Q137 -181 131 -72C160 17 54 20 0 20S-158 17 -131 -72Z',gold,ink,6);
 for(let i of [-1,1]){c.save();c.scale(i,1);path('M130 -99L101 -84L132 -83M134 -68L103 -61L133 -53',ink,ink,2);c.restore()}
 path('M-122 -120Q0 -161 122 -120L117 -141Q0 -179 -117 -141Z',red);
 path('M-115 -129Q0 -166 115 -129',null,'#ffdb82',3);
 oval(0,-149,27,27,'#fff3c5');flower(0,-149,1.05);
 path('M-15 -112H15M-10 -100H10M-16 -88H16M0 -112V-88',null,ink,7);
 path('M-112 -27Q-96 -68 -46 -49Q0 -79 46 -49Q96 -68 112 -27Q86 14 0 13Q-86 14 -112 -27',cream,null);
 for(let i of [-1,1]){oval(i*86,-49,19,11,'#fd6840',null);group(i*56,-74,i*-.18,1,()=>{if(p>.3)path('M-12 3Q0 -13 12 3',null,ink,7);else{oval(0,0,12,17,ink,null);oval(-3,-6,4,5,'white',null)}path('M-13 -27Q-2 -35 10 -30',null,ink,6)})}
 path('M-24 -36Q0 17 24 -36Z','#fa6955');path('M-41 -41Q-29 -22 0 -40Q29 -22 41 -41',null,ink,5);path('M-10 -54Q0 -60 10 -54L0 -43Z',ink);
 });
 for(let i of [-1,1]){c.save();c.scale(i,1);path('M80 201L114 234H155L129 186Z','#6d3927');c.restore()}
 group(0,5*p,0,1,()=>{c.scale(1+.04*p,1-.05*p);path('M-161 78Q-184 157 -145 197Q0 242 145 197Q184 157 161 78Z','#bd271b',ink,6);path('M-150 102L-139 173Q0 217 139 173L150 102',red,null);path('M-155 182Q0 229 155 182',null,gold,7);for(let i=-5;i<=5;i++){oval(i*28,138-i*i*.67,6,6,gold,ink,2)}oval(0,76,163,56,'#ffce78',ink,6);oval(0,74,151,46,cream,'#ac4d21',3);oval(0,74,139,39,null,'#edb865',2);oval(0,74,41,19,red,null);flower(0,74,.85,'#ffdb81')});
 for(let i of [-1,1]){c.save();c.scale(i,1);group(156,4+bounce,0,1,()=>{oval(-15,10,44,39,jade);oval(0,0,33,32,gold);group(0,0,.45*Math.sin(t*pi*i)-p*1.5,1,()=>{path('M21 31L-69 -100',null,ink,20);path('M21 31L-69 -100',null,'#ffcc69',11);oval(-68,-100,20,21,red);oval(-74,-106,6,5,'#ffaf68',null)});oval(-4,6,22,19,cream) });c.restore()}
}
function spring(w,h,menu,t,p){
 c.fillStyle='#ffedc7';c.fillRect(0,0,w,h);const narrow=w<=h,scale=Math.min(w/(narrow?505:1060),h/(narrow?1020:720));
 const x=menu&&!narrow?w*.725:w/2,y=h*(menu&&narrow?.598:menu?.444:.42);
 group(x,y,0,scale,()=>{oval(0,-20,247,247,'#ff8761',null);oval(0,-20,258,258,null,'#eabd65',2);cloud(-215,-82,.89);cloud(197,12,1.04)});
 for(let k=0;k<3;k++)for(let i=0;i<w/scale/200+2;i++)group((i*220-k*65)*scale,h*(.82+k*.075),0,scale,()=>{path(`M-260 40Q-160 ${-120-85*Math.sin(i*7+k)} 0 -116Q110 -160 260 50V600H-260Z`,['#9bcab0','#459986','#186c63'][k],null)});
 group(x,y,0,scale,()=>{cloud(-291,125,1.2);cloud(283,149,.8);tiger(t,p);for(let i=0;i<24;i++){let a=i*4.2+t*.08,r=236+(i*13)%150;group(Math.cos(a)*r,Math.sin(a)*r,a,1,()=>{if(i%4===0)flower(0,0,.66);else path('M0 -9Q2 -2 9 -2L0 11Q-1 3 -8 2Z',i%2?'#f9b034':red,null)})}});
 if(!narrow){lantern(w*.49,h*.085,scale*.69,t);lantern(w*.932,h*.23,scale*.87,t);lantern(w*.878,h*.082,scale*.52,t);cloud(w*.09,h*.685,scale*.82)}
 for(let side of [-1,1])group(side===1?0:w,h*.78,0,scale,()=>{c.scale(side,1);path('M-15 42Q35 -94 153 -115Q49 -81 0 76M38 -36L45 -115L54 -41',ink);for(let i=0;i<8;i++)flower(i*19,-19-Math.sqrt(i)*35+Math.sin(i*5)*27,.77+i%3*.28,i%2?red:'#ff907d')});
 for(let i=0;i<22;i++)group((i*137+t*13)%w,(i*239+t*34)%h,i+t,scale,()=>oval(0,0,8,3.8,'#ff8870',null));
}

const modal=$('modal'),symbols={S:'●',L:'←',R:'→',U:'↑',D:'↓'},nums='壹贰叁肆伍';
let L=levels[0],state='menu',origin,notes=[],perfect,good,miss,combo,best,hold,fx=-10,key='S',muted=false,serial=0,particles=[],visual=0;
function load(k,d){try{return Number(localStorage.getItem('drum.'+k))||d}catch{return d}}
function save(k,v){try{localStorage.setItem('drum.'+k,v)}catch{}}
let offset=load('offset',0),openCount=load('open',1);
function choose(i){L=levels[i];document.title='节令鼓韵 · '+L.name;
 $('chapter').innerHTML=`第${nums[i]}章 · ${L.name} <small>${L.bpm} BPM　/　${Math.round(L.duration)} 秒</small>`;
 $('chapters').innerHTML=levels.map((l,j)=>`<button data-i="${j}" class="${i===j?'selected':''}"><b>${nums[j]}</b>${l.name}</button>`).join('');$('start').textContent=i<openCount?'▶　开始演奏':'▶　自由练习';}
const toolIcon=$('settings').querySelector('svg').innerHTML;
function setTool(active){$('settings').querySelector('span').textContent=active?'暂停':'校准';$('settings').setAttribute('aria-label',active?'暂停':'输入校准');$('settings').querySelector('svg').innerHTML=active?'<path d="M8 5v14M16 5v14" style="stroke-width:4"/>':toolIcon}
function menu(i=L.id-1){setTool(false);serial++;music.stop();state='menu';modal.close();$('intro').hidden=$('chapters').hidden=false;$('hud').hidden=true;particles=[];choose(i)}
function popup(title,text,actions){modal.innerHTML=`<small>◆　节 令 鼓 韵　◆</small><h2>${title}</h2>${text}`;actions.forEach(([label,fn],i)=>{let b=document.createElement('button');b.textContent=label;b.onclick=fn;if(!i)b.className='primary';modal.append(b)});if(!modal.open)modal.showModal()}
function tutorial(){popup(L.name,`<p>${L.tip}</p><p>音符从右向左移动，以圆心为准。<br><small>Perfect ±50 ms　·　Good ±100 ms</small></p>`,[['开始挑战',begin],['返回',()=>menu()]])}
$('chapters').onclick=e=>{let b=e.target.closest('button');if(b)choose(+b.dataset.i)};$('home').onclick=()=>menu();$('start').onclick=tutorial;
$('sound').onclick=()=>{muted=!muted;music.mute(muted);$('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14')};
$('settings').onclick=()=>{if(state!=='menu'){pause();return}popup('输入校准',`<p>跟拍总是偏晚就往右调，偏早往左调。<br>当前补偿：<output>${offset}</output> ms</p><input type="range" min="-250" max="250" step="5" value="${offset}">`,[['保存',()=>{offset=+modal.querySelector('input').value;save('offset',offset);modal.close()}],['取消',()=>modal.close()]]);modal.querySelector('input').oninput=e=>modal.querySelector('output').textContent=e.target.value};
function pause(){if(state!=='play')return;state='paused';music.ctx.suspend();popup('稍歇一拍','<p>恢复后从原位置继续。</p>',[['继续',async()=>{await music.unlock();state='play';modal.close()}],['重试',begin],['退出',()=>menu()]])}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});modal.oncancel=e=>{e.preventDefault();menu()};
async function begin(){let token=++serial;modal.close();state='loading';music.stop();
 try{let start=await music.start(L);if(token!==serial)return;origin=start}catch(e){if(token===serial)popup('声音未启动','<p>请确认浏览器允许播放音频，或检查自定义音轨。</p>',[['重试',begin],['返回',()=>menu()]]);return}
 setTool(true);notes=L.notes.map(n=>({...n}));hold=null;perfect=good=miss=combo=best=visual=0;fx=-10;particles=[];key='S';$('intro').hidden=$('chapters').hidden=true;$('hud').hidden=false;$('judge').textContent='';$('pads').innerHTML=[...L.keys].map(k=>`<button data-key="${k}">${k==='S'?(L.id===1?'击鼓':'舞龙')+'　空格':symbols[k]}</button>`).join('');state='play';stats()}
function accuracy(){return (perfect+.65*good)/Math.max(1,perfect+good+miss)}
function score(){return Math.round(100000*(perfect+.65*good)/L.notes.length)}
function grade(){let a=accuracy();return a>=.95?'S':a>=.85?'A':a>=.7?'B':a>=.6?'C':'D'}
function stats(){$('stats').textContent=`${L.id===1?'':L.name+'　'}${score()} 分　${combo} 连击　${(accuracy()*100).toFixed(1)}%　${grade()}`}
function stageSummary(){
 const won=notes.filter(n=>n.won);
 const count=type=>won.filter(n=>n.type===type).length;
 return ['',`采莲 ${count('tap')} 朵 · 避蛙 ${count('avoid')} 次<br>`,`穿环 ${won.length} 次 · 长音 ${count('hold')} 次<br>`,`有效划桨 ${won.length} 次 · ${perfect+good*.6>miss*1.72?'领先抵岸':'再接再厉'}<br>`,`敲响 ${new Set(won.map(n=>n.key)).size} 口钟 · 奏出 ${won.length} 音<br>`][L.id-1]
}
function result(){music.stop();state='end';let pass=accuracy()>=.6&&L.id<=openCount;if(pass){openCount=Math.max(openCount,Math.min(L.id+1,5));save('open',openCount)}
 const buttons=[['再来一次',begin],['选关',()=>menu()]];if(pass&&L.id<5)buttons.unshift(['下一关',()=>{menu(L.id);tutorial()}]);popup(L.name+' · '+grade(),`<p>${stageSummary()}${score()} 分　准确率 ${(accuracy()*100).toFixed(1)}%<br>最高连击 ${best}　·　${L.id>openCount?'自由练习':pass?'演奏完成':'达到 60% 即可过关'}</p><p>Perfect ${perfect}　Good ${good}　Miss ${miss}</p>`,buttons)}
function burst(t,count){for(let i=0;i<count;i++){let a=Math.random()*pi*2,s=80+Math.random()*400;particles.push({t,vx:s*Math.cos(a),vy:s*Math.sin(a)-160,col:[red,gold,'#ff9b9a',cream][i%4]})}}
function judge(n,delta){if(n)n.done=true;let t=music.now()-origin;fx=t;let ok=delta<=.100001;
 if(ok){n.won=true;key=n.key;best=Math.max(best,++combo);if(delta<=.050001)perfect++;else good++;burst(t,17);if(n.type!=='avoid')music.hit(key,L.id)}else{miss++;combo=0}
 $('judge').textContent=ok?(n.type==='avoid'?'避开！':delta<=.050001?'Perfect!':'Good'):'Miss';$('judge').style.color=ok?'#ffec91':'#ff907a';stats()}
function advance(t){if(hold&&t>=hold.time+hold.length){judge(hold,hold.delta);hold=null}
 for(let n of notes){if(n.time+.100001>=t)break;if(!n.done&&n!==hold)judge(n,n.type==='avoid'?0:1)}}
function press(k,source){if(state!=='play'||!L.keys.includes(k))return;let t=music.now()-origin-offset/1000;advance(t);if(hold)return;
 const n=notes.find(n=>!n.done&&Math.abs(t-n.time)<=.100001);if(!n){if(t>=4*L.beat-.25&&notes.some(n=>!n.done))judge(null,1);return}
 if(n.type==='avoid'||k!==n.key)return judge(n,1);let d=Math.abs(t-n.time);
 if(n.type==='hold'){hold=n;Object.assign(n,{source,delta:d});music.hit(k,L.id);return}judge(n,d)}
function release(src){if(state!=='play'||!hold||hold.source!==src)return;const remain=hold.time+hold.length-(music.now()-origin-offset/1000);judge(hold,Math.max(hold.delta,remain));hold=null}
const codeMap={Space:'S',ArrowLeft:'L',ArrowUp:'U',ArrowRight:'R',ArrowDown:'D'};
function wake(){if(state==='menu'&&!music.ctx)music.unlock().catch(()=>{})}
window.addEventListener('pointerdown',wake,true);
window.onkeydown=e=>{wake();if(e.repeat)return;if(e.code==='Escape'&&!modal.open){e.preventDefault();pause();return}if(modal.open)return;let k=codeMap[e.code];if(!k)return;e.preventDefault();if(state==='menu'){if(k==='S')tutorial();else choose((L.id-1+('LU'.includes(k)?4:1))%5)}else press(k,e.code)};
window.onkeyup=e=>release(e.code);
let stage={x:0,y:0,z:1};
$('hud').onpointerdown=e=>{
 let k=e.target.dataset.key;
 const x=(e.clientX-stage.x)/stage.z,y=(e.clientY-stage.y)/stage.z;
 if(L.keys==='S')k='S';
 if(!k&&e.target!==$('track')&&Math.abs(y)<200){
  if(L.keys==='LR')k=x<0?'L':'R';
  if(L.id===5&&Math.abs(x)<200&&y<40)k='LUDR'[Math.floor((x+200)/100)];
 }
 if(k){e.preventDefault();$('hud').setPointerCapture(e.pointerId);press(k,e.pointerId)}
};
window.onpointerup=window.onpointercancel=e=>release(e.pointerId);
function fit(ctx){let el=ctx.canvas,w=el.clientWidth,h=el.clientHeight,d=Math.min(devicePixelRatio,2);if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=Math.round(w*d);el.height=Math.round(h*d)}ctx.setTransform(d,0,0,d,0,0);ctx.lineJoin=ctx.lineCap='round';return [w,h]}
function track(t){let [w,h]=fit(lane),g=lane,y=h/2,r=Math.min(y*.7,w*.059),x=Math.max(r+10,w*.155),v=Math.min(244,(w-x)/1.95);g.clearRect(0,0,w,h);
 function dot(a,b,color,line,width=3){g.beginPath();g.arc(a,y,b,0,2*pi);g.fillStyle=color;g.fill();if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}}
 g.beginPath();g.roundRect(2,4,w-4,h-8,y);g.fillStyle='#39251ffe';g.fill();g.strokeStyle='#ffc860';g.lineWidth=3;g.stroke();
 for(let a=x-(t%L.beat)*v;a<w-14;a+=v*L.beat)dot(a,3,'#f6dcab88');dot(x,r+5,'#694633',gold,4);dot(x,r-3,'#37221e','#ffe7b9',2);
 for(let n of notes){if(n.done)continue;let a=x+(n.time-t)*v;if(a>w+30)break;if(n.length){g.fillStyle=gold;g.fillRect(Math.max(x,a),y-9,Math.max(0,a+n.length*v-Math.max(x,a)),18);if(n===hold)a=x}
 dot(a,r-4,n.type==='avoid'||'RU'.includes(n.key)?jade:red,cream);g.fillStyle=cream;g.font=`bold ${r*1.2}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(n.type==='avoid'?'×':n.length?'按':symbols[n.key],a,y)}
}
function frame(ms){const [w,h]=fit(c),menuMode=state==='menu'||state==='loading',t=menuMode?ms/1500:music.now()-origin,b=menuMode?t:t/L.beat;
 if(state==='play'){advance(t-offset/1000);while(L.visualEvents[visual]?.time<=t){let e=L.visualEvents[visual++];burst(t,e.type==='bloom'?12:3)}
 $('progress').style.width=Math.min(100,t/L.duration*100)+'%';let j=$('judge');if(t<3.5*L.beat){j.textContent=Math.min(4,Math.ceil(4-b));j.style.opacity=1}else if(hold){j.textContent='按住…';j.style.opacity=1}else j.style.opacity=Math.min(1,Math.max(0,2-(t-fx)*4));track(t);if(t>=L.duration)result()}
 let p=menuMode||!combo?0:Math.max(0,1-(t-fx)*5);
 if(L.id===1)spring(w,h,menuMode,b,p);else{
  const n=menuMode?null:notes.find(n=>!n.done),vertical=w<=h;
  const z=Math.min(w/(vertical?540:menuMode?1100:750),h/(menuMode&&vertical?940:745));
  const x=menuMode&&!vertical?w*.724:w/2,y=h*(menuMode&&vertical?.589:menuMode?.45:.445);
  stage={x,y,z};
  const bg=c.createLinearGradient(0,0,0,h);
  bg.addColorStop(0,L.id===5?'#fbca84':'#ffebc1');bg.addColorStop(1,L.id===5?'#ab3321':'#4eaa98');c.fillStyle=bg;c.fillRect(0,0,w,h);
  // Extend scenery to the edges without cropping interactive objects on phones.
  const sx=Math.max(z,w/1200),sy=Math.max(z,h/600);
  const view={holding:hold&&!menuMode?Math.max(0,Math.min(1,(t-hold.time)/hold.length)):null,
    lead:menuMode?0:Math.tanh(((perfect+good*.6)*.28-miss*.48)/3),hits:menuMode?0:perfect+good,
    sx:sx/z,sy:sy/z,menu:menuMode};
  group(x,y,0,z,()=>{c.translate(-600,-300);drawFestival(c,L.id,b,p,key,menuMode?0:t/L.duration,n?{...n,until:n.time-t}:null,view)});
  if(menuMode){let grad=c.createLinearGradient(0,0,vertical?0:w*.62,vertical?h*.54:0);grad.addColorStop(0,'#ffedc7');grad.addColorStop(.62,'#ffedc7f5');grad.addColorStop(1,'#ffedc700');c.fillStyle=grad;c.fillRect(0,0,w,h)}
 }
 particles=particles.filter(o=>t-o.t<.78);for(let o of particles){let a=t-o.t;group(w*.5+o.vx*a,h*.51+o.vy*a+360*a*a,a*12,1-a,()=>oval(0,0,11,5,o.col,null))}requestAnimationFrame(frame)}
choose(Math.max(0,Math.min(4,(Number(location.hash.slice(1))||1)-1))|0);requestAnimationFrame(frame);
