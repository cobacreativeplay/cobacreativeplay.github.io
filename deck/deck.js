const $=s=>document.querySelector(s), slides=[...document.querySelectorAll("section")];
let current=0,start;
const dots=slides.map((slide,i)=>{
 const b=document.createElement('button');
 b.title=slide.dataset.name;b.setAttribute('aria-label',b.title);
 b.onclick=()=>show(i);$('nav').append(b);return b;
});
function show(i){
 current=Math.max(0,Math.min(slides.length-1,i));
 slides.forEach((s,n)=>{s.hidden=n!==current;if(n===current)dots[n].setAttribute('aria-current','step');else dots[n].removeAttribute('aria-current')});
 const slide=slides[current];
 document.body.style.setProperty('--bg',slide.dataset.color);
 document.body.classList.toggle('dark',slide.dataset.color==='#101d30');
 $('#prev').disabled=!current;$('#next').disabled=current===slides.length-1;
 $('.sr').textContent=(current+1)+' dari '+slides.length+' · '+slide.dataset.name;
 history.replaceState(null,'',location.href.split('#')[0]+(current?'#'+(current+1):''));
 window.scrollTo(0,0)
}
$('#prev').onclick=()=>show(current-1);
$('#next').onclick=()=>show(current+1);
const full=$('#full');
const active=()=>document.fullscreenElement||document.webkitFullscreenElement;
const fs=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
if(!fs)full.style.display='none';
full.onclick=async()=>{
 try{if(active())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);else await fs.call(document.documentElement)}
 catch{full.title='Gunakan mode layar penuh browser';full.textContent=full.title}
};
function refresh(){full.title=active()?'Keluar layar penuh (F)':'Layar penuh (F)';full.setAttribute('aria-label',full.title);$('header path').setAttribute('d',active()?'M3 9H9V3 M15 3V9H21 M21 15H15V21 M9 21V15H3':'M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15')}
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,refresh);
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key.toLowerCase()==='f'){if(fs)full.click();return}
 if(e.key===' '&&e.target.closest('button,a'))return;
 const n={ArrowLeft:current-1,PageUp:current-1,ArrowRight:current+1,PageDown:current+1,' ':current+1,Home:0,End:slides.length-1}[e.key];
 if(Number.isInteger(n)){e.preventDefault();show(n)}
});
$('main').ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null};
$('main').ontouchend=e=>{if(!start)return;const end=e.changedTouches[0],dx=start.clientX-end.clientX;
 if(Math.abs(dx)>Math.max(46,Math.abs(start.clientY-end.clientY)*1.4))show(current+Math.sign(dx));start=null};
function fromLink(){show(parseInt(location.hash.slice(1),10)-1||0)}
window.addEventListener('hashchange',fromLink);fromLink();
