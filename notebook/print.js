/* A two-ink print for the kraft board. Render once at page texture resolution.
   Keep the seed fixed so the relief and the silhouettes never change on reload. */
function paranaPrint() {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 880;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);
  let seed = 1729;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const ink = '#152525';
  function oval(x, y, w, h, a = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c6361c';
  oval(350, 145, 69, 69);
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  // Distant flocks
  for (const [x,y,w] of [[234,87,10],[257,74,7],[265,97,5],[419,38,6],[434,46,4]]) {
    ctx.beginPath();
    ctx.moveTo(x-w,y-3);
    ctx.quadraticCurveTo(x-2,y-2,x,y+2);
    ctx.quadraticCurveTo(x+2,y-3,x+w,y-5);
    ctx.lineWidth = w/5; ctx.stroke();
  }
  function pine(x, y, scale) {
    ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale);
    ctx.beginPath(); ctx.moveTo(-5,0); ctx.lineTo(-2,-237);
    ctx.lineTo(2,-237); ctx.lineTo(5,0); ctx.fill();
    if (scale < .12) {
      oval(0,-236,88,24);
      oval(0,-210,55,19);
      ctx.restore();
      return;
    }
    for (let i=0; i<36; i++) {
      const dx = (i%2 ? -1 : 1)*(8+rand()*84);
      const dy = -252 + dx*dx*.002 + rand()*11 + (i<9 ? 36 : 0);
      const base = dy + Math.abs(dx)*.57 + rand()*23;
      ctx.lineWidth = 2+rand()*2;
      ctx.beginPath(); ctx.moveTo(0, base);
      ctx.bezierCurveTo(dx*.23,base-12,dx*.89,dy+33,dx,dy);
      ctx.stroke();
      for (let k=0; k<12; k++) {
        const u = rand()*32-16, v = rand()*8 + u*u*.026;
        oval(dx+u,dy+v,4+rand()*5,3+rand()*5,rand());
        for (let j=0; j<9; j++) oval(dx+u+rand()*14-7,dy+v-rand()*10,1,2+rand()*2,rand()-.5);
      }
    }
    ctx.restore();
  }
  // Each ridge is cut out of the previous ink layer, then hatched along its slope.
  function ridge(points, density, forest) {
    const heights = [];
    function split(a,b) {
      if (b-a<=1) return;
      const m = (a+b)>>1;
      heights[m]=(heights[a]+heights[b])/2+(rand()-.5)*Math.pow(b-a,.69);
      split(a,m); split(m,b);
    }
    points.forEach(([x,y],i) => { heights[x]=y; if(i) split(points[i-1][0],x); });
    ctx.save(); ctx.beginPath(); ctx.moveTo(0,440);
    heights.forEach((y,x)=>ctx.lineTo(x,y));
    ctx.lineTo(540,440); ctx.closePath(); ctx.clip();
    ctx.clearRect(0,0,540,440);
    if (density===1) ctx.fillRect(0,0,540,440);
    else for(let x=-120;x<660;x+=1.4) {
      const y=heights[Math.max(0,Math.min(540,Math.round(x)))];
      const shade = Math.sin(x/23)*.2 + rand()*.5;
      ctx.lineWidth = density*(.8+shade)*1.65;
      ctx.beginPath(); ctx.moveTo(x+10,y-20);
      ctx.lineTo(x-65+rand()*16,y+130); ctx.stroke();
    }
    ctx.restore();
    if(forest) for(let x=0; x<540; x++) {
      const r=forest*(.25+rand());
      oval(x,heights[x],r,r*1.5);
      if(rand()<.08) pine(x,heights[x]+2,forest*(.004+rand()*.015));
    }
  }
  ridge([[0,187],[180,202],[269,145],[304,176],[389,195],[470,130],[540,166]],.28,0);
  ridge([[0,196],[94,180],[227,231],[285,213],[332,230],[471,174],[540,138]],.47,1.6);
  ridge([[0,200],[100,215],[299,293],[437,237],[540,232]],.73,2.4);
  ridge([[0,327],[190,306],[308,330],[464,272],[540,266]],.9,4);
  pine(66,317,.64); pine(148,314,1.05); pine(214,335,.55);
  pine(496,341,.57); pine(418,370,.33);
  ridge([[0,263],[134,287],[282,352],[379,370],[540,307]],1,6);
  ctx.globalCompositeOperation='destination-out';
  for(let i=0;i<27000;i++) oval(rand()*540,rand()*440,rand()*.85,rand()*.62,rand()*3);
  return c.toDataURL('image/webp', .91);
}
