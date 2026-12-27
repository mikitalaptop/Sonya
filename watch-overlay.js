'use strict';
const SB_URL = 'https://hhqdiagngubwjvasyjki.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhocWRpYWduZ3Vid2p2YXN5amtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNzE4NTEsImV4cCI6MjExMjg0Nzg1MX0.xB1_hg42XHlluu833MF2sHHuUDXd4FhnS0bnfCGY2Cs';
const params = new URLSearchParams(location.search);
const room = (params.get('room') || '').trim().toLowerCase();
const name = (params.get('name') || 'Гость').slice(0, 20);
const $ = id => document.getElementById(id);
$('room-label').textContent = room ? `Комната: ${room}` : 'Нет кода комнаты';
const parentPost = (type, extra={}) => parent.postMessage({ source:'SONYA_WATCH_OVERLAY', type, ...extra }, '*');
let channel, applying=false, latest={playing:false,time:0,duration:0}, timer;
function timeLabel(value){if(!Number.isFinite(value))return '0:00';const n=Math.max(0,Math.floor(value));return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;}
function renderState(s){latest={...latest,...s};$('current').textContent=timeLabel(latest.time);$('duration').textContent=timeLabel(latest.duration);$('seek').value=latest.duration?String(Math.round(latest.time/latest.duration*1000)):0;$('play').textContent=latest.playing?'Ⅱ':'▶';}
function addMessage(who,text){const d=document.createElement('p');d.className='msg';const b=document.createElement('b');b.textContent=who;d.append(b,document.createTextNode(' '+text));$('chat').append(d);$('chat').scrollTop=$('chat').scrollHeight;while($('chat').children.length>100)$('chat').firstChild.remove();}
function broadcast(payload){channel?.send({type:'broadcast',event:'party',payload});}
function apply(payload){if(payload.from===clientId)return;if(payload.type==='chat'){addMessage(payload.name,payload.text);return;}if(payload.type==='state'){renderState(payload);applying=true;parentPost('PLAYER_COMMAND',{action:payload.playing?'play':'pause',time:payload.time});setTimeout(()=>{applying=false;},1200);}}
const clientId=Math.random().toString(36).slice(2,10);
if(!room||!window.supabase){$('state').textContent='Не удалось подключиться: проверь код комнаты.';}else{
 const sb=supabase.createClient(SB_URL,SB_KEY);
 channel=sb.channel('room-'+room,{config:{broadcast:{self:false}}});
 channel.on('broadcast',{event:'party'},({payload})=>apply(payload)).subscribe(status=>{$('state').textContent=status==='SUBSCRIBED'?'Комната подключена · откройте фильм у второго участника':'Подключение к комнате…';if(status==='SUBSCRIBED')parentPost('REQUEST_STATE');});
}
window.addEventListener('message',event=>{if(event.source!==parent||event.data?.source!=='SONYA_KINOGO_HOST')return;const m=event.data;if(m.type==='PLAYER_STATE'){renderState(m);if(!applying&&m.event!=='attach'){broadcast({type:'state',from:clientId,playing:m.playing,time:m.time,duration:m.duration,at:Date.now()});}}else if(m.type==='PLAYER_INFO')$('state').textContent='Плеер обнаружен · '+(m.title||'Kinogo');else if(m.type==='PLAYER_ERROR')$('state').textContent=m.message;});
function command(action,time=latest.time){parentPost('PLAYER_COMMAND',{action,time});broadcast({type:'state',from:clientId,playing:action==='play'?true:action==='pause'?false:latest.playing,time,duration:latest.duration,at:Date.now()});}
$('play').onclick=()=>command(latest.playing?'pause':'play');$('back').onclick=()=>command('seek',Math.max(0,latest.time-10));$('forward').onclick=()=>command('seek',Math.min(latest.duration||Infinity,latest.time+10));$('seek').onchange=e=>command('seek',(Number(e.target.value)/1000)*(latest.duration||0));
$('form').onsubmit=e=>{e.preventDefault();const text=$('message').value.trim();if(!text)return;addMessage(name,text);broadcast({type:'chat',from:clientId,name,text});$('message').value='';};
$('minimize').onclick=()=>{document.body.classList.toggle('minimized');parentPost('RESIZE',{minimized:document.body.classList.contains('minimized')});};$('close').onclick=()=>parentPost('CLOSE');
