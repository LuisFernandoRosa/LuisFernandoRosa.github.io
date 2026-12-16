// One set of physical positions for the canvas, accessible links and CSS boards.
// Coordinates are in screen pixels relative to the centre of the desk.
function desk(volumes) {
  const shelf=document.querySelector('#desk'), close=document.querySelector('#close');
  const stage=document.querySelector('#stage'), hit=document.querySelector('#hit');
  const links=volumes.map((volume,i)=>{
    const a=document.createElement('a');
    a.href='#'+volume.id;
    a.setAttribute('aria-label','Open '+NOTEBOOK.sections[i].title+' notebook');
    a.innerHTML='<div class="board" aria-hidden="true">'+volume.PAGES[0]+'</div>';
    shelf.querySelector('nav').append(a);
    return a;
  });
  const slots=[];
  function layout() {
    const w=innerWidth,h=innerHeight, portrait=w/h<=.8;
    const size=portrait ? Math.min(.384*w,.198*h) : Math.min(.246*w,.355*h);
    const gap=Math.min(w*.305,size*1.31);
    links.forEach((a,i)=>{
      const x=portrait ? [ -.59, .59, 0 ][i]*size : (i-1)*gap;
      const y=portrait ? h*.008+(i===2 ? .93 : -.9)*size : h*.009+[.015,-.05,.026][i]*size;
      const angle=[-6,1.8,6.5][i];
      slots[i]={x,y,angle,size};
      Object.assign(a.style,{left:w/2+x-size/2+'px',top:h/2+y-size*.7+'px',
        width:size+'px',height:size*1.4+'px',transform:'rotate('+angle+'deg)'});
      a.style.setProperty('--scale',size/540);
    });
  }
  shelf.hidden=false;
  layout();
  addEventListener('resize',layout);
  let reader,active=-1,processing=false,requested;
  let keyboard=false;
  addEventListener('pointerdown',()=>{ keyboard=false; },true);
  addEventListener('keydown',()=>{ keyboard=true; },true);
  function reading(on) {
    stage.inert=!on || !document.body.classList.contains('flat');
    hit.inert=!on;
    close.hidden=!on;
    shelf.inert=on;
    if(!on) document.querySelector('#live').textContent='';
    if(!keyboard) return;
    if(on) close.focus({preventScroll:true});
    else if(active>=0) links[active].focus({preventScroll:true});
  }
  function resolve(id) {
    if(id==='index') return active<0 ? 0 : active;
    return volumes.findIndex(v=>Object.hasOwn(v.ANCHOR,id));
  }
  // Serialize changes of binding. Back, Escape and deep links can all arrive
  // while a sheet is airborne. Only the latest destination needs opening.
  async function route() {
    requested=location.hash.slice(1);
    if(processing || !reader) return;
    processing=true;
    try {
      while(requested!=null) {
        const id=requested, next=resolve(id);
        requested=null;
        if(active!==next && active>=0) {
          await reader.close();
          if(next<0 || requested!=null) reading(false);
          active=-1;
          if(requested!=null) continue;
        }
        if(next<0) continue;
        if(active!==next) {
          active=next;
          reading(true);
          await reader.select(next);
          if(requested!=null) continue;
        }
        reader.go(id);
      }
    } finally { processing=false; }
  }
  function visit(id) {
    if(location.hash.slice(1)===id) route();
    else if(id) location.hash=id;
    else {
      history.pushState(null,'',location.pathname+location.search);
      route();
    }
  }
  close.onclick=()=>visit('');
  // If the CDN is still pending when a reader makes a selection, use
  // the local renderer immediately instead of leaving the cover unresponsive.
  shelf.addEventListener('click',e=>{
    if(!reader && e.target.closest('a')) NB.fallback();
  });
  addEventListener('keydown',e=>{
    if(e.key==='Escape' && active>=0) close.click();
    if(active>=0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const i=links.indexOf(document.activeElement);
    if(['ArrowLeft','ArrowRight'].includes(e.key)) {
      links[(i<0 ? 0 : (i+(e.key==='ArrowRight'?1:2))%3)].focus();
      e.preventDefault();
    } else if(e.key===' ' || (i<0 && e.key==='Enter')) {
      links[Math.max(i,0)].click();
      e.preventDefault();
    }
  });
  return {slots,links,visit,get active(){return active;},
    connect(driver) {
      reader=driver;
      reading(false);
      addEventListener('hashchange',route);
      route();
    }};
}
