const cards = [...document.querySelectorAll(".creation")];

const menu = document.querySelector("#menu");
const navigation = document.querySelector("#navigation");
const compact = matchMedia("(max-width: 800px)");

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  navigation.toggleAttribute("data-collapsed", compact.matches && !open);
}

menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") === "false"));
navigation.addEventListener("click", (event) => {
  if (compact.matches && event.target.closest("a")) setMenu(false);
});
compact.addEventListener("change", () => setMenu(false));
setMenu(false);

// Swap locally hosted product images only after the next image has loaded.
const imageVersions = new WeakMap();
function updatePhoto(image, path, alt, onReady) {
  const version = (imageVersions.get(image) ?? 0) + 1;
  imageVersions.set(image, version);
  if (image.getAttribute("src") === path) {
    image.alt = alt;
    onReady();
    return;
  }
  const next = new Image();
  next.addEventListener("load", () => {
    if (imageVersions.get(image) !== version) return;
    image.src = path;
    image.alt = alt;
    image.classList.remove("swap-in");
    void image.offsetWidth;
    image.classList.add("swap-in");
    onReady();
  }, { once: true });
  next.src = path;
}

function activate(selector, button) {
  for (const control of selector.querySelectorAll("button")) {
    control.setAttribute("aria-pressed", String(control === button));
  }
}

const hero = document.querySelector(".hero");
const heroTrack = document.querySelector(".hero-track");
const heroSlides = [...heroTrack.querySelectorAll(".hero-slide")];
const heroMarkers = [...document.querySelectorAll(".hero-progress i")];
const heroPosition = document.querySelector("#hero-position");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let visibleSlide = 0;
let drag = null;

const slideName = document.querySelector(".slide-name");
let settleFrame = 0;
const clampSlide = i => Math.max(0,Math.min(heroSlides.length - 1,i));
function slideLeft(i) {
  const slide = heroSlides[i];
  const offset = slide.offsetLeft - heroSlides[0].offsetLeft;
  const center = (heroTrack.clientWidth - slide.offsetWidth) / 2;
  return Math.max(0,Math.min(offset - center, heroTrack.scrollWidth - heroTrack.clientWidth));
}
function nearestSlide() {
  const x = heroTrack.scrollLeft;
  return heroSlides.reduce((best,_,i) =>
    Math.abs(slideLeft(i)-x) < Math.abs(slideLeft(best)-x) ? i : best, 0);
}
function syncHero() {
  const x = heroTrack.scrollLeft;
  const points = heroSlides.map((_,i)=>slideLeft(i));
  const index = nearestSlide();
  const distance = points.map((point,i)=>{
    const neighbor = points[clampSlide(i+(x>point?1:-1))];
    return Math.max(-1,Math.min(1,(point-x)/Math.max(1,Math.abs(neighbor-point))));
  });
  heroSlides.forEach((slide,i)=>{
    const depth = Math.abs(distance[i]);
    slide.style.setProperty("--zoom",1+depth*.06);
    slide.style.setProperty("--size",1-depth*.074);
    slide.style.setProperty("--shift",(-distance[i]*2.7)+"%");
    slide.style.setProperty("--fade",1-depth*.28);
    heroMarkers[i].style.setProperty("--weight",1-depth);
  });
  if(index===visibleSlide)return;
  visibleSlide=index;
  hero.dataset.build=heroSlides[index].dataset.build;
  heroMarkers.forEach((marker,i)=>marker.classList.toggle("current",i===index));
  const name=heroSlides[index].querySelector("figcaption").textContent;
  slideName.textContent=name;
  if(!reduceMotion.matches && slideName.animate) slideName.animate(
    [{opacity:.35,transform:"translateY(4px)"},{opacity:1,transform:"translateY(0)"}],
    {duration:210,easing:"ease-out"});
  heroPosition.textContent=name+", "+(index+1)+" dari "+heroSlides.length;
}
function stopGlide(){
  if(settleFrame) cancelAnimationFrame(settleFrame);
  settleFrame=0;
  heroTrack.classList.remove("gliding");
}
function goToSlide(index){
  stopGlide();
  const start=heroTrack.scrollLeft;
  const end=slideLeft(clampSlide(index));
  const delta=end-start;
  if(reduceMotion.matches || Math.abs(delta)<2){
    heroTrack.scrollTo({left:end,behavior:"instant"});
    syncHero();
    return;
  }
  heroTrack.classList.add("gliding");
  const duration=240+Math.min(210,Math.abs(delta)*.43);
  const begin=performance.now();
  function tick(now){
    const t=Math.min(1,Math.max(0,(now-begin)/duration));
    heroTrack.scrollLeft=start+delta*(1-(1-t)**3);
    if(t<1) settleFrame=requestAnimationFrame(tick);
    else {stopGlide();syncHero();}
  }
  settleFrame=requestAnimationFrame(tick);
}
heroTrack.addEventListener("scroll",syncHero,{passive:true});
heroTrack.addEventListener("wheel",stopGlide,{passive:true});
heroTrack.addEventListener("keydown",event=>{
  const current=nearestSlide();
  const target={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:heroSlides.length-1}[event.key];
  if(target===undefined)return;
  event.preventDefault();
  goToSlide(target);
});
// Keep touch and trackpad gestures native. Mouse drags settle according to release speed.
heroTrack.addEventListener("pointerdown",event=>{
  stopGlide();
  if(event.pointerType!=="mouse" || event.button!==0)return;
  drag={pointerId:event.pointerId,x:event.clientX,last:event.clientX,time:event.timeStamp,
    speed:0,left:heroTrack.scrollLeft,index:nearestSlide(),picked:heroSlides.indexOf(event.target.closest(".hero-slide"))};
  heroTrack.setPointerCapture(event.pointerId);
  heroTrack.classList.add("is-dragging");
});
heroTrack.addEventListener("pointermove",event=>{
  if(!drag || event.pointerId!==drag.pointerId)return;
  const dt=Math.max(1,event.timeStamp-drag.time);
  drag.speed=.35*drag.speed+.65*(drag.last-event.clientX)/dt;
  drag.last=event.clientX;
  drag.time=event.timeStamp;
  heroTrack.scrollLeft=drag.left+drag.x-event.clientX;
});
function finishDrag(event){
  if(!drag || event.pointerId!==drag.pointerId)return;
  const delta=heroTrack.scrollLeft-drag.left;
  const flick=event.timeStamp-drag.time<85 && Math.abs(drag.speed)>.45;
  let next=nearestSlide();
  if(event.type==="pointerup"){
    if(Math.abs(drag.last-drag.x)<5 && drag.picked>=0) next=drag.picked;
    else if(next===drag.index && Math.abs(delta)>(flick?10:Math.min(54,heroTrack.clientWidth*.13))) next+=Math.sign(delta);
  }
  drag=null;
  goToSlide(next);
  heroTrack.classList.remove("is-dragging");
}
for(const type of ["pointerup","pointercancel","lostpointercapture"])heroTrack.addEventListener(type,finishDrag);
heroTrack.addEventListener("click",event=>{
  if(event.pointerType!=="touch" || drag)return;
  const i=heroSlides.indexOf(event.target.closest(".hero-slide"));
  if(i>=0 && i!==visibleSlide)goToSlide(i);
});
if(typeof ResizeObserver!=="undefined") new ResizeObserver(syncHero).observe(heroTrack);
syncHero();

const creationDescriptions = [
  "Dua menara dengan atap miring mengapit gerbang lengkung.",
  "Kanopi di atas konter membentuk kios untuk bermain jual beli.",
  "Ujung segitiga dan dua sirip membentuk siluet roket.",
  "Dua sisi atap bertemu di atas dinding dengan depan terbuka.",
  "Dua panel berdiri sebagai dinding. Satu panel mendatar di atasnya.",
  "Dua panel miring bertemu di puncak. Panel ketiga menjadi alas.",
];

const detail = document.querySelector("#creation-dialog");
const detailImage = document.querySelector("#creation-image");
const detailTitle = document.querySelector("#creation-title");
const detailDescription = document.querySelector("#creation-description");
const detailPrompt = document.querySelector("#creation-prompt");
let detailTrigger;
let movingToAssembly = false;

if (typeof detail.showModal === "function") {
  cards.forEach((card, index) => {
    const button = card.querySelector(".creation-open");
    button.hidden = false;
    button.addEventListener("click", () => {
      const art = card.querySelector("img");
      detailTrigger = button;
      detailImage.src = art.getAttribute("src");
      detailImage.alt = art.alt;
      detailTitle.textContent = card.querySelector("h3").textContent;
      detailDescription.textContent = creationDescriptions[index];
      detailPrompt.textContent = card.querySelector("p").textContent;
      detail.showModal();
    });
  });

  detail.addEventListener("click", (event) => {
    if (event.target === detail) detail.close();
  });
  detail.addEventListener("close", () => {
    if (!movingToAssembly) detailTrigger?.focus();
    movingToAssembly = false;
  });
  document.querySelector("#dialog-assembly").addEventListener("click", () => {
    movingToAssembly = true;
    detail.close();
    const heading = document.querySelector("#merakit-title");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });
}

const assemblySteps = {
  align: { path: "assets/posisi-atap.webp", alt: "Tangan menyelaraskan atap dengan dinding", caption: "Dekatkan kedua tepi hingga dudukan toska saling berhadapan.", index: 0 },
  join: { path: "assets/detail-sambungan.webp", alt: "Klip coral menghubungkan dua dudukan toska pada dua panel", caption: "Klip coral mengaitkan kedua dudukan pada celah antar-panel.", index: 1 },
  rebuild: { path: "assets/terowongan.webp", alt: "Panel dirangkai ulang menjadi terowongan tiga panel", caption: "Lepas sambungan, lalu coba rancangan baru seperti terowongan tiga panel.", index: 2 },
};
const stepControls = document.querySelector(".step-controls");
const stepImage = document.querySelector("#step-image");
const stepCaption = document.querySelector("#step-caption");
const stepList = [...document.querySelectorAll(".steps li")];

stepControls.hidden = false;
stepList[1].setAttribute("data-active", "");
stepControls.addEventListener("click", (event) => {
  const button = event.target.closest("[data-step]");
  if (!button) return;
  const step = assemblySteps[button.dataset.step];
  updatePhoto(stepImage, step.path, step.alt, () => {
    activate(stepControls, button);
    stepCaption.textContent = step.caption;
    stepList.forEach((row, index) => row.toggleAttribute("data-active", index === step.index));
  });
});

if (typeof IntersectionObserver !== "undefined") {
  const revealArt = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("seen");
      revealArt.unobserve(entry.target);
    }
  }, {threshold: .18});
  document.querySelectorAll(".cycle,.join-demo").forEach(node => revealArt.observe(node));
}

// Put the next idea within reach without repeating the previous one.
const inspire = document.querySelector("#inspire");
if (inspire && typeof detail.showModal === "function") {
  inspire.hidden = false;
  let previousIdea;
  inspire.addEventListener("click", () => {
    const options = cards.filter(card => !card.hidden && card !== previousIdea);
    const pick = options[Math.floor(Math.random() * options.length)];
    if (!pick) return;
    pick.querySelector(".creation-open").click();
    previousIdea = pick;
    detailTrigger = inspire;
  });
}
if (typeof IntersectionObserver !== "undefined") {
  const navItems = [...navigation.querySelectorAll('a[href^="#"]')];
  const tracker = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const link = navItems.find(item => item.hash === "#" + entry.target.id);
      if (entry.isIntersecting) link?.setAttribute("aria-current","location");
      else link?.removeAttribute("aria-current");
    }
  }, {rootMargin:"-100px 0px -"+Math.max(0,window.innerHeight-120)+"px 0px"});
  navItems.forEach(link => tracker.observe(document.querySelector(link.hash)));
}

// Read layout once per frame and only for currently visible photos.
if (typeof IntersectionObserver !== "undefined" && typeof requestAnimationFrame === "function") {
  const frames = [...document.querySelectorAll(".goods-grid article,.creation-photo,.product-grid figure>div,.joint-photo,.family-frame,.portrait-frame")];
  const visible = new Set();
  let queued = false;
  function paintPhotos(){
    queued = false;
    if(reduceMotion.matches) return;
    const height = window.innerHeight;
    const updates = [];
    for (const frame of visible) {
      const isMerch = frame.matches(".goods-grid article");
      const box = (isMerch ? frame.querySelector(".goods-photo") : frame).getBoundingClientRect();
      const distance = Math.abs(box.top + box.height / 2 - height * .54);
      const progress = Math.max(0,1 - distance / (height * .46 + box.height * .2));
      const smooth = progress * progress * (3 - 2 * progress);
      updates.push([frame,(smooth * (isMerch ? .017 : .031)).toFixed(4)]);
    }
    for (const [frame,zoom] of updates) frame.style.setProperty("--center-zoom",zoom);
  }
  function schedulePhotos(){
    if(!queued && !reduceMotion.matches && visible.size){
      queued = true;
      requestAnimationFrame(paintPhotos);
    }
  }
  const photos = new IntersectionObserver(entries=>{
    for (const entry of entries){
      if (entry.isIntersecting) visible.add(entry.target);
      else {
        visible.delete(entry.target);
        entry.target.style.removeProperty("--center-zoom");
      }
    }
    schedulePhotos();
  });
  frames.forEach(frame=>photos.observe(frame));
  window.addEventListener("scroll",schedulePhotos,{passive:true});
  window.addEventListener("resize",schedulePhotos,{passive:true});
  reduceMotion.addEventListener("change",()=>{
    frames.forEach(frame=>frame.style.removeProperty("--center-zoom"));
    schedulePhotos();
  });
}
