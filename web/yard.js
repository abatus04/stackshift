// Original SVG port scene. The moving load follows three segments:
// lift clear of the highest stack, translate, then lower onto its support.
const board = document.querySelector('#board');
const zones = document.querySelector('#zones');
const seq = (n, fn) => Array.from({length:n}, (_,i)=>fn(i)).join('');
const floor = 365;
function port() {
  const distant = seq(44,i=>{
    const h = 15 + (i*73 % 48);
    return `<path d="M${i*19} 291v-${h}h17v${h}Z"/>`;
  });
  const crane = `<g fill="none" stroke="currentColor">
    <path d="M-29 290L-10 181H8L30 290M0 188V125L-9 136V180M-48 184H133M-48 179H133" stroke-width="5"/>
    <path d="M-47 179L0 126L125 179M0 127L62 179M-24 276L19 245L-14 212M24 274L-17 245L11 213" stroke-width="2"/>
    <path d="M95 184v45m7-45v45M-40 193h22v-9" stroke-width="2"/>
    <rect x="87" y="229" width="24" height="7" fill="currentColor"/></g>`;
  return `<defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="#93c8d7"/><stop offset=".62" stop-color="#d6e7de"/><stop offset="1" stop-color="#ffe0ad"/>
    </linearGradient>
    <linearGradient id="sea" x2="0" y2="1">
      <stop stop-color="#83bcca"/><stop offset="1" stop-color="#518fa6"/>
    </linearGradient>
    <pattern id="truss" width="44" height="23" patternUnits="userSpaceOnUse">
      <path d="M0 1L22 22L44 1" fill="none" stroke="#bb7216" stroke-width="4"/>
    </pattern>
    <pattern id="warning" width="22" height="10" patternUnits="userSpaceOnUse">
      <path d="M0 10L8 0H19L11 10" fill="#ffc151"/>
    </pattern>
    <g id="derrick">${crane}</g>
  </defs>
  <rect width="800" height="310" fill="url(#sky)"/>
  <circle cx="632" cy="146" r="53" fill="#ffefbc"/>
  <g fill="#fcf6da" opacity=".72">
    <path d="M26 131h205l-18-7h-41q-34-29-61-2H61zM493 175h263l-25-8h-74q-20-12-51-8l-25 9h-64zM175 209h210l-17-6h-54q-26-17-60-3h-55z"/>
  </g>
  <g fill="none" stroke="#466678" stroke-width="2.4" stroke-linecap="round">
    <path d="M469 98q8-3 12 4q4-8 12-8M505 111q5-2 9 3q3-5 8-5M454 119q5-2 9 3q3-5 8-5"/>
  </g>
  <g fill="#94afb3">${distant}</g>
  <use href="#derrick" color="#7497a2" transform="translate(115 -30) scale(1.1)"/>
  <use href="#derrick" color="#819fa8" transform="translate(666 36) scale(-.87 .87)"/>
  <use href="#derrick" color="#587f90" transform="translate(738 -25) scale(-1.09 1.09)"/>
  <g fill="#627f8d"><path d="M0 263h75v-13h43v17h77v24H0zM550 290v-23h92v-11h99v18h59v16z"/></g>
  <rect y="290" width="800" height="85" fill="url(#sea)"/>
  <g stroke="#ddebdc" stroke-width="2" opacity=".55">${seq(52,i=>`<path d="M${i*107%790} ${297+i*31%64}h${9+i*13%45}"/>`)}</g>
  <g transform="translate(0 13)">
    <path d="M21 15H38V355H21zM762 15H779V355H762z" fill="#dd8d22"/>
    <path d="M28 15V355M769 15V355" stroke="#ffc652" stroke-width="9"/>
    <path d="M29 90L93 20M770 90L705 20" stroke="#df8f1d" stroke-width="9"/>
    <rect width="800" height="24" fill="url(#truss)"/>
    <path d="M0 0H800M0 24H800" stroke="#ffbb3e" stroke-width="8"/>
    <path d="M0 28H800" stroke="#a26420" stroke-width="3"/>
  </g>
  <rect y="365" width="800" height="59" fill="#263e50"/>
  <rect y="365" width="800" height="6" fill="#637d8b"/>
  <rect y="373" width="800" height="7" fill="url(#warning)"/>`;
}
const harbor = port();
const colors=['#287384','#4275ac','#97634f','#585e91','#34786a'];
function crate(id,w,h,target,active) {
  const color=target ? active ? '#ffb633' : '#f4cb72' : colors[(id.charCodeAt(0)*7)%colors.length];
  const ink=target?'#172f3f':'#fff';
  const ribs=seq(Math.floor((w-12)/9), i=>`<path d="M${8+9*i} 5V${h-8}" stroke="#102331" stroke-width="3" opacity=".15"/>`);
  return `<rect x="0" y="0" width="${w}" height="${h-2}" rx="4" stroke="#23394a" stroke-width="2" fill="${color}"/>
    <path d="M3 4H${w-3}" stroke="#fff" opacity=".42" stroke-width="3"/>${ribs}
    <rect x="${w/2-17}" y="4" width="34" height="${h-10}" rx="3" fill="${color}"/>
    <path d="M3 ${h-6}H${w-3}" stroke="#152e3b" opacity=".27" stroke-width="3"/>
    <text x="${w/2}" y="${h*.5+7}" fill="${ink}" font-size="${Math.min(29,h*.59)}" font-weight="800" text-anchor="middle">${id}</text>`;
}
function geom(p) {
  const pitch=700/p.stacks.length;
  return {x:i=>50+(i+.5)*pitch,w:Math.min(130,pitch-13),h:Math.min(60,Math.floor(251/p.height))};
}
function rig(x,y) {
  const end=Math.max(49,y-9);
  return `<g transform="translate(${x} 0)">
    <rect x="-36" y="5" width="72" height="36" rx="5" fill="#243e50"/>
    <rect x="-29" y="12" width="58" height="21" rx="2" fill="#fdb739"/>
    <text x="0" y="27" font-size="14" font-weight="800" text-anchor="middle" fill="#142e40">SS–07</text>
    <path d="M-16 41V${end}M16 41V${end}" stroke="#263e50" stroke-width="3"/>
    <rect x="-42" y="${end}" width="84" height="9" rx="2" fill="#223948"/>
    <rect x="-41" y="${end}" width="82" height="8" fill="url(#warning)"/></g>`;
}
export function paint(p,selected,click,disabled=false) {
  const {x,w,h}=geom(p);
  const aim=selected ?? Math.max(0,p.stacks.findIndex(c=>c.includes(p.targets[0])));
  board.innerHTML=harbor+p.stacks.map((s,i)=>{
    const a=x(i)-w/2;
    return `<rect x="${a}" y="${floor-p.height*h}" width="${w}" height="${p.height*h-1}" rx="4" fill="#fff" fill-opacity=".15" stroke="#456277" stroke-width="2" stroke-dasharray="6 6" opacity=".8"/>
      <text x="${x(i)}" y="410" text-anchor="middle" font-size="22" font-weight="750" fill="${selected===i?'#ffbf47':'white'}">0${i+1}</text>`
      +[...s].map((id,j)=>`<g id="box-${id}" transform="translate(${a} ${floor-(j+1)*h})">${crate(id,w,h,p.targets.includes(id),p.targets[0]===id)}</g>`).join('');
  }).join('')+`<g id="rig">${rig(x(aim),87)}</g>`;
  zones.replaceChildren(...p.stacks.map((s,i)=>{
    const button=document.createElement('button');
    button.className=i===selected?'selected':'';
    button.disabled=disabled;
    button.setAttribute('aria-label','Stack '+(i+1)+', '+(s||'empty'));
    button.setAttribute('aria-pressed',String(selected===i));
    button.onclick=()=>click(i);
    return button;
  }));
}

export async function animate(p,[src,dst],speed) {
  const {x,w,h}=geom(p);
  const id=p.stacks[src].at(-1);
  const box=document.querySelector('#box-'+id), trolley=document.querySelector('#rig');
  board.insertBefore(box,trolley);
  const start=floor-h*p.stacks[src].length;
  const end=dst<0 ? 54 : floor-h*(p.stacks[dst].length+1);
  const dest=dst<0 ? 800+w/2 : x(dst);
  const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?30:1080/speed;
  const smooth=u=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u)};
  const t0=performance.now();
  await new Promise(resolve=>{
    function draw(now){
      const t=(now-t0)/duration;
      const xx=x(src)+(dest-x(src))*smooth((t-.36)/.35);
      const yy=start+(54-start)*smooth((t-.12)/.24)+(end-54)*smooth((t-.71)/.24);
      const hook=t<.12 ? 87+(start-87)*smooth(t/.12) : yy;
      box.setAttribute('transform',`translate(${xx-w/2} ${yy})`);
      trolley.innerHTML=rig(xx,hook);
      if(t<1) requestAnimationFrame(draw);
      else resolve();
    }
    requestAnimationFrame(draw);
  });
}