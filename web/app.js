import {loadEngine} from './engine.js';
import {paint,animate} from './yard.js';

const $=id=>document.getElementById(id);
const names=['BFS','A*','IDA*','Greedy','Weighted A*'];
const levels=[
  {title:'Ferry Pier',height:3,stacks:['AE','DC','B','F'],targets:'ABC'},
  {title:'East Wharf',height:3,stacks:['BG','CDE','H','AF'],targets:'ABCDE'},
  {title:'Deepwater Port',height:4,stacks:['CEFB','JK','D','I','AHGL'],targets:'ABCDEFG'},
];
const explanations=[
  'BFS explores one move depth at a time. The first solution is optimal.',
  'A* prioritizes moves so far plus a lower bound on work left. Its route is optimal.',
  'IDA* raises a cost threshold over depth-first passes. Its route is optimal.',
  'Greedy ranks only the estimated work left. Its route can be longer than optimal.',
  'Weighted A* gives the estimate twice the weight of past moves. Optimality is not guaranteed.',
];
const failures={budget:'30,000 expansion limit reached.',memory:'Storage limit reached.',depth:'Depth limit reached.',impossible:'No legal route exists.',invalid:'Invalid yard.'};
const num=n=>n.toLocaleString('en-US');
const decode=text=>text.split(',').map(c=>c==='-'?'':c);
const bytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(1)+' MiB';
const worker=new Worker('./worker.js',{type:'module'});
let engine,version=0,method=1,selected=null,original,board,history=[],results=[],optimum=null;
let busy=false,playing=false,failure=false;
const finished=()=>!board.targets.length;
const active=()=>results[method]?.status==='solved';
const flags=()=>Number($('sym').checked)+2*Number($('tt').checked);
const say=text=>$('status').textContent=text;
const locked=()=>busy||playing||!engine;
function controls(){
  for(const id of ['new','level','custom','reset','sym','tt']) $(id).disabled=locked();
  $('undo').disabled=locked()||!history.length;
  $('take').disabled=locked()||finished()||selected===null||board.stacks[selected].at(-1)!==board.targets[0];
  $('take').textContent=finished()?'Delivered':'Retrieve '+board.targets[0];
  $('play').disabled=!playing&&(locked()||finished()||!active());
  $('play').textContent=playing?'Ⅱ Pause':'▶ Play solution';
  $('step').disabled=locked()||finished()||!active();
  document.querySelectorAll('#methods button').forEach(el=>el.disabled=locked()||finished());
  document.querySelectorAll('#zones button').forEach(el=>el.disabled=locked()||finished());
}
function draw(){
  $('meta').textContent=board.stacks.length+' STACKS  /  '+board.height+' HIGH  /  '+original.targets.length+(original.targets.length===1?' TARGET':' TARGETS');
  $('title').textContent=original.title;
  $('moves').textContent=history.length;
  $('best').textContent=optimum??'–';
  const done=original.targets.length-board.targets.length;
  $('targets').innerHTML=[...original.targets].map((id,i)=>
    '<b class="'+(i<done?'done':i===done?'current':'')+'">'+(i<done?'✓':id)+'</b>').join('');
  paint(board,selected,choose,locked()||finished());
  controls();
}
function syncTable(){
  const max=Math.max(1,...results.filter(Boolean).map(r=>r.expanded));
  $('methods').replaceChildren(...names.map((name,i)=>{
    const r=results[i], button=document.createElement('button');
    button.className='row'+(i===method?' chosen':'');
    button.setAttribute('aria-pressed',String(i===method));
    button.title=explanations[i];
    const moves=!r?'…':r.status==='solved'?r.moves.length:'–';
    button.innerHTML='<span class="name">'+name+'</span><b>'+moves+'</b><b>'+(r?num(r.expanded):'…')+
      '</b><span class="meter" style="width:'+(r?Math.max(2,Math.round(73*r.expanded/max)):0)+'px"></span>';
    button.onclick=()=>{method=i;syncTable();route();};
    return button;
  }));
  const r=results[method];
  $('time').textContent=r?(r.ms<.1?'<0.1 ms':r.ms.toFixed(1)+' ms'):'–';
  $('bytes').textContent=r?bytes(r.bytes):'–';
  $('pruned').textContent=r?num(r.pruned):'–';
  $('note').textContent=finished()?'All requested containers are on the truck.':
    (r&&failures[r.status]?failures[r.status]+' '+(r.status==='impossible'?'Undo a move or load a different yard.':'Try another solver.'):explanations[method]);
  controls();
}
function dispatch(p,[from,to]){
  const result=engine(p,-1,0,0,from,to);
  if(result.status!=='ok') return null;
  return {...p,stacks:decode(result.layout),targets:to===-1?p.targets.slice(1):p.targets};
}
function route(moves=results[method]?.moves||[]){
  $('plan').textContent=finished()?'Delivery complete':names[method]+' route';
  $('progress').textContent=finished()?history.length+' moves':moves.length?moves.length+' remaining':'–';
  let state=board;
  $('route').replaceChildren(...moves.map(m=>{
    const [from,to]=m, id=state.stacks[from].at(-1);
    const span=document.createElement('span');
    span.className='ticket'+(to<0?' out':'');
    span.innerHTML='<b>'+id+'</b> '+(from+1)+' → '+(to<0?'Truck':to+1);
    state=dispatch(state,m);
    return span;
  }));
  $('route').scrollLeft=0;
  if(!moves.length) $('route').textContent=finished()?
    (history.length===optimum?'Shortest route achieved.':'All deliveries completed in order.') :
    failure?'Solver unavailable.':results[method]?'No route available.':'Computing routes…';
}
function solve(){
  version++;
  results=[];
  if(finished()){
    $('live').textContent='Complete';
    results=names.map(()=>({status:'solved',expanded:0,moves:[],ms:0,bytes:0,pruned:0}));
  } else {
    $('live').textContent='Solving…';
    worker.postMessage({p:board,flags:flags(),version});
  }
  syncTable();
  route();
}
function problem(){
  failure=true;
  $('live').textContent='Unavailable';
  say('Engine could not load. Reload the page from a web server.');
}
worker.onerror=problem;
worker.onmessage=({data})=>{
  if(data.version!==version) return;
  if(data.error){problem();return;}
  const {method:i,value}=data;
  results[i]=value;
  if(!history.length&&i<3&&value.status==='solved'){
    optimum=value.moves.length;
    $('best').textContent=optimum;
  }
  if(results.filter(Boolean).length===5) $('live').textContent='C++ / WASM';
  syncTable();
  if(!locked()&&i===method) route();
};

function load(p){
  original=p;
  board=p;
  selected=null;
  history=[];
  optimum=null;
  draw();
  solve();
  say('Select a stack, then a destination or Retrieve.');
}
function choose(i){
  if(locked()||finished()||i>=board.stacks.length) return;
  if(selected===null){
    if(!board.stacks[i]) {say('Choose a nonempty stack first.');return;}
    selected=i;
    const id=board.stacks[i].at(-1);
    say(id===board.targets[0]?'Retrieve '+id+' or move it to another stack.':'Move '+id+' onto another stack with space.');
  } else if(i===selected){
    selected=null;
    say('Selection cleared. Choose a stack.');
  } else {
    play([[selected,i]],false);
    return;
  }
  draw();
}
async function play(moves,auto){
  if(locked()||finished()||!moves.length) return;
  busy=true;
  playing=auto;
  controls();
  for(let i=0;i<moves.length;i++){
    const m=moves[i],next=dispatch(board,m);
    if(!next){say('That move is blocked. Choose a free stack.');break;}
    const id=board.stacks[m[0]].at(-1);
    say(m[1]===-1?'Loading '+id+' onto the truck…':'Moving '+id+' to stack '+(m[1]+1)+'…');
    await animate(board,m,Number($('speed').value));
    history.push(board);
    board=next;
    selected=null;
    draw();
    if(auto) route(moves.slice(i+1));
    if(!playing||finished()) break;
  }
  busy=false;
  playing=false;
  if(finished()) say(history.length===optimum?'Complete! You matched the optimal route.':'Delivered all containers in '+history.length+' moves.');
  else if(selected===null) say('Next up: '+board.targets[0]+'. Select a stack or play the route.');
  draw();
  solve();
}
$('play').onclick=()=>{
  if(playing){
    playing=false;
    controls();
    say('Pausing after this move…');
  } else if(active()) play(results[method].moves,true);
};
$('step').onclick=()=>play(results[method].moves.slice(0,1),false);
$('take').onclick=()=>play([[selected,-1]],false);
$('reset').onclick=()=>load(original);
$('undo').onclick=()=>{
  if(!history.length||locked()) return;
  board=history.pop();selected=null;
  draw();solve();say('Move undone. Next up: '+board.targets[0]+'.');
};
$('level').onchange=()=>load(levels[$('level').selectedIndex]);
$('new').onclick=()=>{
  const n=$('level').selectedIndex, p=levels[n]||original;
  const stacks=p.stacks.map(()=>'');
  const ids=[...p.stacks.join('')];
  while(ids.length){
    const available=stacks.map((s,i)=>s.length<p.height?i:-1).filter(i=>i>=0);
    const dest=available[Math.floor(Math.random()*available.length)];
    stacks[dest]+=ids.splice(Math.floor(Math.random()*ids.length),1)[0];
  }
  load({...p,stacks,title:'Shuffled yard'});
};
$('sym').onchange=$('tt').onchange=()=>{selected=null;draw();solve();};
$('how').onclick=()=>$('guide').showModal();
$('custom').onclick=()=>{
  $('error').textContent='';
  $('layout').value=original.stacks.map(x=>x||'-').join(',');
  $('order').value=original.targets;
  $('height').value=original.height;
  $('editor').showModal();
};
$('cancel').onclick=()=>$('editor').close();
$('form').onsubmit=e=>{
  e.preventDefault();
  const text=$('layout').value.toUpperCase().replaceAll(/\s/g,'');
  const p={title:'Custom yard',height:Number($('height').value),targets:$('order').value.toUpperCase().trim(),stacks:decode(text)};
  if(!/^(?:[A-Z]+|-)(?:,(?:[A-Z]+|-)){1,5}$/.test(text)||engine(p,1,1,1).status==='invalid'){
    $('error').textContent='Check capacity, empty positions and repeated letters. Each requested letter must appear exactly once in the yard and order.';
    return;
  }
  $('editor').close();$('level').selectedIndex=3;load(p);
};
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||locked()||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('select,input')) return;
  if(/^[1-6]$/.test(e.key)) choose(Number(e.key)-1);
  if(e.key==='Escape'&&selected!==null) choose(selected);
  if(e.key==='Enter'&&!e.target.matches('button,a')&&!$('take').disabled) $('take').click();
});
board=original=levels[1];
draw();
try {
  engine=await loadEngine(await (await fetch('./solver.wasm')).arrayBuffer());
  load(original);
} catch { problem(); }