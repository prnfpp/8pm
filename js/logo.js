'use strict';
// ---------------------------------------------------------------- logo animato, solo all'apertura
// Otto scatti di lancetta fino alle otto, poi nasce il simbolo ed entrano le lettere (5 s). Un tocco o un tasto lo salta.
// Altrove il logo è fermo: logo.svg, stessa geometria.
{
  const cv = document.getElementById('intro');
  const FG='#E3E3E5',RED='#F14345',DUR=5;
  const DOT=[539.8,981.4],R=100,S=15.5;               // geometria del logo, in unità dell'originale 2048x2048
  const LETTERS=[
   {x:888,w:236,p:[[[940.5,877.5],[1070,877.5],[1114.5,920.5],[1114.5,998],[1091.5,1021],[1118.5,1047.5],[1118.5,1125],[1073,1170],[938,1170],[892.5,1125],[892.5,1047.5],[920,1021],[896.5,998],[896.5,920.5]],[[953.5,941],[969.5,926],[1041,926],[1057,941],[1057,982],[1040,998.5],[970,998.5],[953.5,982]],[[949,1063],[965.5,1046],[1045,1046],[1062,1063],[1062,1106],[1046,1122],[964,1122],[949,1106]]]},
   {x:1162,w:240,p:[[[1167,877.5],[1350,877.5],[1397,922],[1397,1024],[1350,1069.5],[1225,1069.5],[1225,1170],[1167,1170]],[[1225,926],[1323,926],[1339.5,942],[1339.5,1006],[1322,1022],[1225,1022]]]},
   {x:1433,w:297,p:[[[1438,877.5],[1492.5,877.5],[1581.5,1067],[1670,877.5],[1725,877.5],[1725,1170],[1669,1170],[1669,990],[1600.5,1130],[1563,1130],[1494,990],[1494,1170],[1438,1170]]]}];
  const cl=x=>x<0?0:x>1?1:x, seg=(t,a,b)=>cl((t-a)/(b-a)), mix=(a,b,k)=>a+(b-a)*k;
  const outC=x=>1-(1-x)**3, outX=x=>x>=1?1:1-2**(-10*x), inOut=x=>x<.5?16*x**5:1-(-2*x+2)**5/2;
  const back=(x,s=1.7)=>1+(s+1)*(x-1)**3+s*(x-1)**2;
  const spring=(t,f=3.2,d=9)=>t<=0?0:1-Math.exp(-d*t)*Math.cos(2*Math.PI*f*t*.7);
  const TICKS=[];{let t=.55;for(const d of[.2,.18,.16,.14,.13,.12,.11,.11]){TICKS.push(t);t+=d}}
  const M0=TICKS[7]+.2;                                 // fine del conteggio, nasce il simbolo
  function capsule(g,x1,x2,y,r){g.beginPath();g.arc(x1,y,r,Math.PI/2,Math.PI*1.5);g.arc(x2,y,r,-Math.PI/2,Math.PI/2);g.closePath();g.fill()}
  function disc(g,x,y,r){if(r<=0)return;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  function draw(g,W,H,t){
   g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,W,H);
   const fit=Math.min(W/2085,H/1170*1.0),k1=outC(seg(t,M0,M0+.5)),k2=inOut(seg(t,M0+.72,M0+1.5));
   const cx=mix(mix(DOT[0],553,k1),1024,k2),cy=mix(mix(DOT[1],1023,k1),1023,k2),z=fit*mix(Math.min(1.25,H/fit/900),1,k2);
   const world=()=>g.setTransform(z,0,0,z,W/2-cx*z,H/2-cy*z);
   // lancetta: 8 scatti da mezzogiorno alle otto, poi si assesta sull'inclinazione del logo
   let th=0;for(const a of TICKS)th+=30*back(seg(t,a,a+.1),2.2);
   th+=6*spring(t-M0);
   world();g.translate(...DOT);
   const out=1-outC(seg(t,M0-.02,M0+.2));               // tacche delle ore
   for(let i=1;i<=8;i++){const p=seg(t,TICKS[i-1]+.05,TICKS[i-1]+.17);if(p<=0||out<=0)continue;
    const a=i*Math.PI/6,d=285*mix(.55,1,out);g.fillStyle=FG;g.globalAlpha=out;disc(g,Math.sin(a)*d,-Math.cos(a)*d,9*back(p))}
   g.globalAlpha=1;g.fillStyle=FG;g.rotate((th-270)*Math.PI/180);
   const m=spring(t-M0),grow=back(seg(t,.36,.56),1.4);
   if(t>.36){const r=mix(14,R,m);capsule(g,-mix(200*grow,129.5,m),mix(0,129.5,m),0,r)}
   const l=spring(t-M0-.2,2.6,8);                       // seconda capsula
   if(t>M0+.2)capsule(g,mix(-129.5,-186,l),mix(129.5,54.4,l),230.5*l,R);
   const h=t-M0-.3;                                     // testa: salto e atterraggio
   if(h>0){const u=cl(h/.42),y=u<1?-217.2*u-4*105*u*(1-u):-217.2-Math.abs(Math.sin((h-.42)*Math.PI/.17))*24*Math.exp(-(h-.42)*11)*(h<.93?1:0);disc(g,43*outC(u),y,87.2)}
   g.globalCompositeOperation='destination-out';        // tagli: trasparenti, funzionano su ogni sfondo
   const cut=(x,y0,y1,a)=>{const p=outC(seg(t,M0+a,M0+a+.24));if(p>0)g.fillRect(x,y0,S,(y1-y0)*p)};
   cut(-127.7,-103,103,.5);cut(113.4,103,-1,.58);cut(-185,127,230.5,.66);cut(37.1,334,127,.74);
   g.globalCompositeOperation='source-over';
   const beat=a=>{const x=(t-a)/.3;return x>0&&x<1?Math.sin(Math.PI*x)**2:0};
   let r=39.5*back(seg(t,.1,.38),2.4);if(t<=.1)r=0;
   for(const a of TICKS)r+=5*beat(a);r*=1+.3*beat(M0+1.9)+.2*beat(M0+2.17);
   g.fillStyle=RED;disc(g,0,0,r);
   LETTERS.forEach((L,i)=>{const p=outX(seg(t,M0+1.05+i*.09,M0+1.8+i*.09));if(p<=0)return;
    g.save();world();g.beginPath();g.rect(L.x,872,L.w,303);g.clip();g.translate(0,310*(1-p));g.fillStyle=FG;g.beginPath();
    for(const q of L.p){q.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.closePath()}g.fill('evenodd');g.restore()});
  }
  const end = () => { cv.style.opacity = 0; cv.style.pointerEvents = 'none'; removeEventListener('keydown', end); setTimeout(() => cv.remove(), 400); };
  // niente intro per chi torna dalla Otto Academy o ha chiesto meno animazioni
  if (/(scuola|academy)\.html/.test(document.referrer) || matchMedia('(prefers-reduced-motion: reduce)').matches) cv.remove();
  else {
    const g = cv.getContext('2d'); let t0 = 0;
    const size = () => { const d = devicePixelRatio || 1; cv.width = innerWidth * d; cv.height = innerHeight * d; };
    size(); addEventListener('resize', size);
    cv.onclick = end; addEventListener('keydown', end);
    const f = n => {
      if (!cv.isConnected) return removeEventListener('resize', size);
      t0 = t0 || n;
      const t = (n - t0) / 1000;
      draw(g, cv.width, cv.height, Math.min(DUR, t));
      if (t >= DUR && cv.style.opacity !== '0') end();
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
}
