import { clamp, smooth, lerp } from './math.js';

// A run uses at most six representative leaves. Integer boundaries specify
// the exact pages beneath the first and last sheets, in either direction.
export function route(from,to) {
  const n=Math.min(6,Math.abs(to-from)), first=Math.min(from,to), last=Math.max(from,to)-1;
  return Array.from({length:n},(_,i)=>Math.round(lerp(first,last,i/Math.max(1,n-1))));
}

export function motion(from,to,count,drag,slow,grip=.17) {
  const pages=route(from,to), forward=to>from, single=pages.length===1;
  const cover=pages[0]===0 || pages.at(-1)===count-1;
  const duration=(single ? cover ? .93 : .72 : .59)*slow;
  const gap=single ? 0 : .092*slow;
  const end=duration+gap*(pages.length-1);
  let elapsed=0, position=0, speed=0;
  return dt=>{
    elapsed+=dt;
    const held=globalThis.__nbHold;
    let done=false, cancelled=false, resting=false;
    if (held!=null) position=clamp(held)*(drag ? 1 : end);
    else if (drag) {
      // Follow the finger with a stiff damped spring. On release the last
      // velocity carries into a softer landing, even if the reader reversed.
      const goal=drag.released ? Number(drag.commit) : drag.amount;
      const omega=drag.released ? 16/slow : 48;
      const steps=Math.ceil(dt*144);
      for(let i=0;i<steps;i++) {
        const h=dt/steps;
        speed+=((goal-position)*omega*omega-1.85*omega*speed)*h;
        position=clamp(position+speed*h);
      }
      if (!drag.released && Math.abs(position-goal)<.00015 && Math.abs(speed)<.003) {
        position=goal;
        speed=0;
        resting=true;
      }
      if (drag.released && Math.abs(position-goal)<.0015) {
        position=goal;
        done=true;
        cancelled=!drag.commit;
      }
    } else {
      position=Math.min(end,elapsed);
      done=position>=end;
    }
    let spread=from, lift=0, binding=0;
    const flying=[];
    pages.forEach((index,i)=>{
      const rank=forward ? i : pages.length-1-i;
      // Avoid leaving a nearly landed sheet alive after floating-point subtraction.
      const t=drag ? position : done ? 1 : clamp((position-rank*gap)/duration);
      const travel=drag ? t : lerp(t,smooth(t),.76);
      const p=forward ? travel : 1-travel;
      if (index===0) binding=1-smooth(p);
      if (index===count-1) binding-=smooth(p);
      if (t===1) spread=forward ? Math.max(spread,index+1) : Math.min(spread,index);
      if (t>0 && t<1) {
        lift=Math.max(lift,Math.sin(p*Math.PI));
        flying.push({index,p,dragged:!!drag,grip:drag?.grip ?? grip,direction:forward ? 1 : -1});
      }
    });
    if (done) spread=cancelled ? from : to;
    return {done,cancelled,resting,spread,flying,binding,lift,progress:drag ? position : position/end};
  };
}
