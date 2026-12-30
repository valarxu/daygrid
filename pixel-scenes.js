/* Original DayGrid sprites and scenery. All coordinates are integral screen
   pixels at 128 lines of vertical resolution. Static layers are cached. */
const PixelScenes = (() => {
  const W=800, H=128, origin=480, pi=Math.PI, tau=2*pi
  const {sin,cos,round,floor,abs,max,min}=Math
  const ink='#443341', dark='#33283b', cream='#fff2cb', peach='#ffc692', blush='#ec8064', gold='#ffd571'
  let g, seed
  const rnd = n=>floor(((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)*n)
  const wave = (t,seconds=4)=>sin(t*tau/seconds)
  const wrap = (x,n)=>(x%n+n)%n
  function rect(x,y,w,h,c) {
    g.fillStyle=c
    g.fillRect(round(x),round(y),round(w),round(h))
  }
  function grad(y,h,a,b) {
    const fill=g.createLinearGradient(0,y,0,y+h)
    fill.addColorStop(0,a);fill.addColorStop(1,b)
    return fill
  }
  function glow(x,y,r,color) {
    const fill=g.createRadialGradient(x,y,0,x,y,r)
    fill.addColorStop(0,color);fill.addColorStop(1,color.slice(0,7)+'00')
    rect(x-r,y-r,2*r,2*r,fill)
  }
  function oval(x,y,w,h,c) {
    w=round(w);h=max(1,round(h))
    for (let i=-h;i<=h;i++) {
      const dx=round(w*Math.sqrt(1-i*i/(h+.15)**2))
      rect(x-dx,y+i,dx*2+1,1,c)
    }
  }
  function box(x,y,w,h,c,d=2) {
    rect(x+d,y,w-2*d,h,c)
    rect(x,y+d,d,h-2*d,c);rect(x+w-d,y+d,d,h-2*d,c)
    if (d>1) {
      rect(x+1,y+1,d-1,h-2,c);rect(x+w-d,y+1,d-1,h-2,c)
    }
  }
  function panel(x,y,w,h,c,edge=ink) {
    box(x,y,w,h,edge)
    box(x+1,y+1,w-2,h-2,c)
  }
  function line(x1,y1,x2,y2,c,w=1) {
    const steps=max(abs(round(x1)-round(x2)),abs(round(y1)-round(y2)),1)
    for (let i=0;i<=steps;i++) rect(x1+(x2-x1)*i/steps-w/2+.5,y1+(y2-y1)*i/steps-w/2+.5,w,w,c)
  }
  function poly(c,...xy) {
    const ys=xy.filter((_,i)=>i%2)
    for(let y=round(min(...ys));y<max(...ys);y++) {
      const cuts=[]
      for(let i=0;i<xy.length;i+=2) {
        const x0=xy[i],y0=xy[i+1],j=(i+2)%xy.length,x1=xy[j],y1=xy[j+1]
        if ((y0<=y && y1>y)||(y1<=y && y0>y)) cuts.push(round(x0+(y-y0)*(x1-x0)/(y1-y0)))
      }
      cuts.sort((a,b)=>a-b)
      for(let i=0;i<cuts.length;i+=2) rect(cuts[i],y,cuts[i+1]-cuts[i],1,c)
    }
  }
  function clip(x,y,w,h,fn) {
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();fn();g.restore()
  }
  function star(x,y,c,k=2) {
    rect(x-k,y,k*2+1,1,c);rect(x,y-k,1,k*2+1,c)
  }
  const letters={
    A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',
    G:'0f10101711110f',E:'1f10101e10101f',H:'1111111f111111',I:'0e04040404040e',
    L:'1010101010101f',M:'111b1515111111',N:'11191915131311',O:'0e11111111110e',
    R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',Y:'1111110a040404',
    Z:'1f01020408101f','!':'04040404040004'
  }
  function word(text,x,y,c,s=1) {
    for (const ch of text) {
      const rows=letters[ch]
      for(let j=0;rows&&j<7;j++) {
        let bits=parseInt(rows.slice(j*2,j*2+2),16)
        for(let i=0;i<5;i++) if(bits&(16>>i)) rect(x+i*s,y+j*s,s,s,c)
      }
      x+=6*s
    }
  }
  function cloud(x,y,size,c) {
    for(const [u,v,w,h] of [[-22,0,9,2],[-12,-3,12,5],[-3,-7,10,9],[6,-4,9,6],[15,-1,8,3],[23,1,8,1]]) {
      oval(x+u*size,y+v*size,w*size,h*size,c)
    }
    rect(x-40*size,y+2*size,82*size,1,c)
  }
  const skies={
    day:['#56b8df','#fff4d5','#fffbe2','#a0cee0','#549fad','#327a87','#69cad3','#3489a6'],
    dawn:['#ff927d','#ffe3a1','#fff4d1','#e4a092','#9e8097','#606c8b','#f7b884','#9a84a4'],
    dusk:['#675ba6','#ffac89','#fcab9a','#a5658f','#5d5488','#393c6a','#d98b99','#505d96'],
    night:['#151948','#5c6eae','#58598b','#465790','#344370','#212950','#405988','#243163'],
    rain:['#577e94','#bcdace','#b3ccd0','#7a98a6','#527589','#384f67','#8ab7bb','#577691']
  }
  function horizon(mode,x=-480,y=0,w=W,h=128,sun=-70,city=false) {
    const [top,bottom,cloudColor,far,mid,near,sea,deep]=skies[mode]
    const edge=round(y+h*.59), night=mode==='night'
    clip(x,y,w,h,()=>{
      rect(x,y,w,h,grad(y,h*.6,top,bottom))
      if (night || mode==='dusk') {
        for(let i=0;i<w/2;i++) rect(x+rnd(w),y+rnd(h*.39),1,1,['#fff5bc','#d8ccff','#aaa0d2'][rnd(3)])
      }
      const sy=round(y+h*(night?.23:.32)), r=max(6,round(h*.101))
      if (mode!=='rain') {
        glow(sun,sy,r*4,night?'#98bcffa0':'#fff199a8')
        oval(sun,sy,r,r,night?'#fff4cc':'#fff6c5')
        if(night) oval(sun+3,sy-3,r-1,r-1,'#37457a')
        else oval(sun,sy,r-2,r-2,mode==='day'?gold:'#fff2ab')
      }
      for(let i=0;i<w/37;i++) {
        const u=x+rnd(w),v=y+6+rnd(h*.37)
        if(abs(u-sun)>32) cloud(u,v,(.3+rnd(7)/10)*h/128,cloudColor)
      }
      for(let i=0;i<3;i++) {
        const col=[far,mid,near][i]
        for(let j=x;j<x+w;j++) {
          const ridge=round(edge-h*(.15-i*.043+.057*sin(j/29+i*4)+.02*cos(j/8+i)+.008*sin(j/3)))-rnd(i+1)
          rect(j,ridge,1,edge-ridge,col)
        }
      }
      if(city) {
        for(let u=x;u<x+w;) {
          const ht=7+rnd(h*.33),width=6+rnd(10),v=edge-ht
          const color=[near,mid,near][rnd(3)]
          rect(u,v,width,ht,color);rect(u+2,v-2,4,2,color)
          if(rnd(3)===0) rect(u+4,v-8,1,7,color)
          for(let k=u+2;k<u+width-1;k+=3) for(let j=v+3;j<edge-1;j+=4)
            if(rnd(3)===0) rect(k,j,1+rnd(2),2,rnd(3)?'#ffdf93':'#cc9e98')
          u+=width+1
        }
      }
      rect(x,edge,w,h,grad(edge,h*.32,sea,deep))
      for(let i=0;i<w;i++) {
        const v=rnd(h*.34),u=x+rnd(w)
        rect(u,edge+v,1+rnd(11),1,abs(u-sun)<8+v*.6?cream+'cf':rnd(2)?'#f6fff740':'#20488629')
      }
    })
  }
  function glints(t,x,y,w,h) {
    for(let n=0;n<w*.22;n++) {
      const f=wave(t+n*.43,3.6)
      if(f>.4) {
        const u=x+wrap(n*73+round(3*wave(t+n,7)),w),v=y+wrap(n*17,h)
        rect(u,v,round(4*f),1,'#fff4bd')
        if(f>.94) star(u+1,v,'#fffce1',1)
      }
    }
  }
  function fly(t,x,y) {
    for(let j=0;j<3;j++){
      const u=x+j*11,v=y+abs(j-1)*4+wave(t+j,4)*2
      const wing=round(2.2*wave(t+j/7,.82))
      line(u-3,v-1-wing,u,v,ink);line(u+3,v-1-wing,u,v,ink)
    }
  }
  function shrub(x,y,w,h,colors) {
    oval(x,y,w,h,colors[0])
    for(let i=0;i<w*1.5;i++){
      const dx=rnd(w*2)-w,dy=rnd(h)*Math.sqrt(1-(dx/w)**2)
      const r=1+rnd(5)
      oval(x+dx,y-dy,r,r*.78,colors[dy>h*.38?1:0])
      if(rnd(2)) rect(x+dx-1,y-dy-r*.65,2+rnd(3),1,colors[2])
    }
  }
  const green=['#225854','#408359','#a0c856']
  function foliage(x,y,w,h) {
    for(let i=0;i<w;i+=4) {
      const dy=rnd(h)
      for(let j=0;j<=dy;j+=3) {
        rect(x+i+1,y+j,1,4,'#314f46')
        const cx=x+i+(j%2?1:-2)
        box(cx,y+j,4,4,j%2?'#4e8058':'#275957',1)
        rect(cx+1,y+j,2,1,'#9abc5d')
      }
    }
  }
  function plant(x,y,k=1) {
    g.save();g.translate(x,y);g.scale(k,k)
    for(let n=0;n<7;n++) {
      const dx=(n-3)*4,dy=-18-(3-abs(n-3))*5
      line(0,-9,dx,dy,'#314b44',2)
      const c=['#256356','#44885a','#4f964c'][n%3]
      oval(dx,dy,3+(n%2),5,c)
      line(dx,dy+4,dx-1,dy-3,'#98bd58')
      rect(dx-2,dy-3,2,1,'#b9cf67')
    }
    panel(-8,-10,16,10,'#c96849')
    rect(-6,-9,8,7,'#ee9b64');rect(-5,-9,2,6,'#ffd797')
    panel(-10,-13,20,5,'#ffaf73')
    g.restore()
  }
  function books(x,y,w) {
    const colors=['#bf5c51','#f5ba64','#74aea2','#68678a','#f18c53','#a55357','#e8cf93','#547082']
    const end=x+w
    while(x<end-4) {
      const h=10+rnd(11),b=3+rnd(4)
      rect(x,y-h,b,h,ink);rect(x+1,y-h+1,b-1,h-1,colors[rnd(colors.length)])
      rect(x+1,y-h+3,b-1,1,cream);rect(x+1,y-3,b-1,1,'#f6ce8b')
      x+=b
    }
  }
  function shelf(x,y,w) {
    rect(x,y,w,5,'#653949');rect(x,y,w,2,'#e8a269')
    rect(x+3,y+5,w-6,3,'#5429424a')
  }
  function stack(x,y) {
    for(let i=0;i<3;i++) {
      const dx=x+[0,3,1][i],v=y-5*i-5
      rect(dx,v,21,5,ink);rect(dx+1,v+1,19,3,['#459b91','#c05952','#e8bb55'][i])
      rect(dx+3,v+1,16,2,cream)
    }
  }
  function cat(x,y,t,sleep=false) {
    g.save();g.translate(round(x),round(y))
    oval(1,0,17,2,'#41253858')
    let u=7,v=-4
    for(let n=0;n<14;n++) {
      const a=-.6+.9*cos(n/7+t*2)
      u+=cos(a);v+=sin(a)*.65
      oval(u,v,2,2,ink)
      oval(u,v,1,1,n>10?cream:n%6<2?'#af5b3f':'#f19d51')
    }
    const b=round(wave(t,3.4)*.6)
    oval(3,-6,11,6+b,ink);oval(3,-6,10,5+b,'#ed9848')
    oval(0,-3,7,2,cream)
    for(let i=0;i<3;i++) rect(3+3*i,-11-b+i/2,2,3-i*.4,'#b5613d')
    g.translate(-7,sleep?-6:-10+b)
    poly(ink,-8,2,-7,-10,-2,-6,2,-6,7,-10,8,2)
    poly('#e99451',-7,0,-6,-8,-2,-5,2,-5,6,-8,7,0)
    oval(0,0,8,6,ink);oval(0,0,7,5,'#f8aa5c')
    oval(0,2,5,3,cream);rect(-1,-5,2,3,'#bd6745')
    for(const dx of [-4,4]) rect(dx-1,0,2,sleep||t%4<.15?1:2,dark)
    rect(-1,2,2,1,'#aa5c4f');rect(-10,2,4,1,cream);rect(6,2,4,1,cream)
    g.restore()
  }
  function steam(x,y,t) {
    for(let j=0;j<3;j++) for(let k=0;k<7;k++) {
      const q=wrap(t*.47+j/3-k*.02,1)
      const u=round(x+j*3+2*sin(q*8+j))
      rect(u,y-22*q,1+q*1.7,2,'rgba(255,251,224,'+(.56*(1-q))+')')
    }
  }
  function mug(x,y,t) {
    panel(x+8,y-9,7,7,'#ee995a');rect(x+10,y-7,3,3,ink)
    panel(x,y-11,11,11,'#e87745')
    rect(x+2,y-9,2,7,'#ffb451');rect(x+1,y-11,9,2,cream)
    steam(x+2,y-13,t)
  }
  // Mira's poses share a silhouette and palette. Hands and feet are
  // animated independently of the torso, in whole-pixel steps.
  const mint=['#246157','#419f82','#85d6a6'], red=['#a13e3d','#e86041','#ffac54'],
    yellow=['#b46737','#efa73d','#ffe369'], violet=['#50438a','#8971cc','#c6a7fd'],
    blue=['#33497e','#527eb4','#75c9d6']
  function head(x,y,t,style='') {
    g.save();g.translate(round(x),round(y))
    const back=style==='back', closed=style==='sleep'||style==='relax'||t%4.6<.14
    const brown='#603138', hair='#834137'
    oval(-1,-2,17,16,dark);oval(-2,-3,15,15,brown)
    box(-15,-5,29,17,dark,3)
    if(!back) {
      oval(4,2,12,12,dark);oval(4,2,11,11,'#e59066')
      oval(6,3,10,9,peach);rect(14,2,3,5,peach)
      rect(6,11,6,1,'#f5a575')
      oval(-6,3,4,4,dark);oval(-6,3,3,3,peach);rect(-7,2,2,3,'#d97b5a')
      for(const dx of [4,13]) {
        rect(dx-1,-2,3,1,'#864739')
        if(closed) {rect(dx-1,3,3,1,dark);rect(dx+2,2,1,1,dark)}
        else {rect(dx,1,2,4,dark);rect(dx,1,1,1,'#fff7d0')}
      }
      rect(0,5,4,2,'#f78666');rect(13,5,2,1,'#fb8161')
      if(style==='talk' && wave(t,.45)>0) oval(9,8,1,1,'#a24943')
      else rect(8,8,3,1,brown)
    }
    poly(dark,-17,-4,-21,-8,-15,-9,-13,-15,-9,-17,-10,-21,-3,-18,2,-21,2,-18,10,-17,14,-12,18,-10,16,-4,12,-3,8,-8,6,-4,1,-2,0,-5,-3,2,-5,-1,-9,0,-9,7,-14,11,-14,7,-19,9,-16,3)
    poly(hair,-16,-4,-18,-7,-13,-8,-12,-13,-7,-15,-8,-18,-2,-16,0,-18,0,-16,9,-15,13,-10,16,-9,15,-6,11,-5,7,-11,6,-7,2,-4,0,-8,-4,-2,-9,-2,-12,6,-16,6)
    if(back) {
      oval(-1,-2,16,15,brown);oval(0,-6,15,11,hair)
      for(let i=0;i<6;i++) rect(-13+i*5,5,3,4+rnd(4),brown)
    }
    rect(-11,-12,7,2,'#b86143');rect(-6,-14,8,2,'#b86143')
    rect(-9,-10,4,1,'#e18b57');rect(-1,-12,3,1,'#c37045')
    rect(7,-14,2,2,'#e59b60');rect(10,-12,2,2,'#e59b60')
    if(style==='talk'||style==='game') {
      const c=style==='game'?'#9b83ff':'#50d3cd'
      oval(-1,-14,11,6,dark);oval(-1,-13,10,5,hair)
      rect(-13,-15,3,13,dark);rect(-13,-14,1,13,c)
      panel(-16,-5,11,15,'#31415b',dark);box(-15,-3,8,10,c)
      box(-14,-2,6,8,'#465275');rect(-13,0,2,3,cream)
      line(-9,7,-4,10,dark);rect(-4,10,6,1,dark);rect(1,9,4,3,dark)
    } else if(style==='sport') {
      rect(-17,-6,33,3,cream);rect(-17,-4,33,1,'#ff8257')
      line(-15,-5,-25,-9+3*wave(t,.6),cream,3);line(-18,-5,-23,-4+2*wave(t,.6),cream,2)
    } else if(style==='chef') {
      for(const [u,v,r] of [[-12,-22,7],[0,-25,9],[10,-21,7]]) oval(u,v,r+1,r+1,ink)
      for(const [u,v,r] of [[-12,-22,7],[0,-25,9],[10,-21,7]]) oval(u,v,r,r,'#fff7d9')
      rect(-14,-23,27,8,'#fff7d9')
      panel(-15,-18,30,7,cream);rect(-13,-17,25,2,'#fff')
    } else if(style==='sleep') {
      poly('#98a1ee',-17,-8,-25,-18,-11,-23,2,-21,15,-9)
      panel(-18,-12,34,6,'#e7deff')
      oval(-24,-17,4,4,cream)
    } else if(style==='work') {
      for (const a of [0,11]) {
        rect(a,-1,8,1,ink);rect(a,5,8,1,ink)
        rect(a,0,1,5,ink);rect(a+7,0,1,5,ink);rect(a+1,0,2,2,'#fff9e7')
      }
      rect(-6,0,6,1,ink);rect(8,1,3,1,ink)
    }
    g.restore()
  }
  function torso(x,y,c) {
    panel(x-14,y-30,29,34,c[0]);box(x-10,y-29,24,30,c[1])
    rect(x+10,y-23,3,20,c[2]);rect(x-9,y-5,19,2,c[0])
    box(x-16,y-32,29,10,ink);box(x-15,y-31,27,7,c[2]);box(x-13,y-28,23,5,c[1])
    rect(x+4,y-25,1,9,cream);rect(x+8,y-25,1,7,cream)
  }
  function arm(x,y,ex,ey,hx,hy,c) {
    for (const [w,color] of [[10,ink],[8,c[0]],[6,c[1]]]) {
      line(x,y,ex,ey,color,w)
      line(ex,ey,hx,hy,color,w)
    }
    line(ex-2,ey-3,hx-1,hy-3,c[2],2)
    oval(hx,hy,4,4,ink);oval(hx,hy,3,3,peach);rect(hx,hy+2,2,1,blush)
  }
  function chair(x,y,c) {
    oval(x,y+28,37,4,'#3e213d62')
    for(const u of [x-18,x+19]) panel(u,y,5,28,'#895041')
    panel(x-23,y-45,32,55,c[0])
    box(x-20,y-43,27,48,c[1]);rect(x-19,y-43,24,2,c[2])
    panel(x-22,y,47,11,c[1]);rect(x-20,y+2,42,2,c[2])
  }
  function sit(x,y,t,c,style) {
    const bob=round(wave(t,3.8)*.8)
    chair(x,y,style==='game'?blue:red)
    for(const offset of [6,0]) {
      const u=x+15+offset
      panel(u-4,y-3,11,25,'#37425b')
      panel(u-4,y+18,16,7,cream);rect(u-2,y+19,4,3,c[1])
    }
    panel(x-12,y-7,34,11,'#364361')
    torso(x,y-6+bob,c)
    head(x+2,y-45+bob,t,style)
  }
  function lightString(x,y,w) {
    let last=y
    for(let i=0;i<=w;i+=3) {
      const v=round(y+10*sin(pi*i/w))
      line(x+i-3,last,x+i,v,'#4f3547')
      if(i%15===6) {
        rect(x+i,v,2,4,ink)
        glow(x+i,v+5,8,'#ffbc4480')
        oval(x+i,v+5,2,2,'#ffcd66');rect(x+i,v+4,1,2,'#fffac5')
      }
      last=v
    }
  }
  function lamp(x,y,c='#f59c45') {
    panel(x-9,y-5,19,5,'#99524b');rect(x-1,y-56,3,52,ink)
    poly(ink,x-10,y-64,x+11,y-64,x+19,y-42,x-18,y-42)
    poly(c,x-9,y-63,x+10,y-63,x+17,y-44,x-16,y-44)
    poly('#ffda76',x-6,y-63,x+5,y-63,x+9,y-44,x-11,y-44)
    rect(x-16,y-45,33,2,cream);glow(x,y-47,44,'#ffbc585e')
  }
  function library(x,w) {
    rect(x,0,w,107,'#58313b');rect(x+4,0,w-9,104,'#372638')
    for(const y of [18,44,70,96]) {
      books(x+5,y,w-10);shelf(x+2,y,w-4)
    }
    rect(x+1,0,2,104,'#b26d51');rect(x+w-5,0,2,103,'#9d5948')
    foliage(x+3,0,19,32)
  }
  const rooms={
    book:['day','#d39361','#ffdfa1','#b86846','#d6a05e'],
    language:['day','#69aaa8','#c5e6ca','#438888','#da995d'],
    game:['night','#34295c','#634994','#332354','#604271'],
    work:['rain','#548284','#abc6a8','#415b5b','#b57854'],
    pot:['day','#ec9b67','#ffdeb0','#909c6d','#ba744e'],
    tv:['dusk','#6a405e','#b46063','#512d4d','#8e5257'],
    moon:['night','#242a51','#545184','#252243','#434674']
  }
  function windowFrame(x,w,mode,city=false) {
    const border=mode==='night'?'#1d203a':'#693b40'
    rect(x-7,0,w+14,78,border)
    rect(x-5,0,w+10,75,'#cf8058')
    horizon(mode,x,0,w,87,x+w*.36,city)
    for(const u of [x,x+round(w/2),x+w-3]) {
      rect(u,0,4,72,border);rect(u+2,0,1,72,'#cb9067')
    }
    rect(x,16,w,3,border);rect(x,19,w,1,'#e1a575')
    rect(x-8,71,w+16,8,border);rect(x-8,71,w+16,3,'#f8b76b')
    const fabric=mode==='night'?['#363265','#59508c','#7866a8']:['#b35c49','#df8656','#ffb25c']
    for(const left of [true,false]) {
      g.save();g.translate(left?x-6:x+w+6,0);g.scale(left?1:-1,1)
      for (let j=0;j<3;j++) {
        const b=16-j*5
        poly(fabric[j],-2,0,b+8,0,b+3,30,b-4,49,b+2,76,-2,76)
      }
      rect(-1,48,14,4,border);rect(0,49,13,2,gold)
      g.restore()
    }
  }
  function room(kind) {
    const [mode,top,light,trim,floorColor]=rooms[kind]
    const night=['night','dusk'].includes(mode)
    rect(-480,0,W,H,grad(0,99,top,light))
    for(let x=-480;x<320;x+=10) {
      rect(x,0,2,100,'#fff9cb14')
      for(let j=5;j<80;j+=12) star(x+4,j+(x%20?3:0),'#47253918',1)
      rect(x,77,9,24,trim)
    }
    rect(-480,75,W,3,ink);rect(-480,75,W,1,'#df996d')
    rect(-480,98,W,6,ink)
    rect(-480,104,W,24,grad(104,24,floorColor,trim))
    for(let h=0;h<4;h++){
      rect(-480,104+h*7,W,1,'#3523377d')
      for(let u=-480;u<320;u+=54){
        rect(u+27*(h%2),105+7*h,1,6,'#39253678')
        rect(u+8,106+h*7,13+rnd(19),1,'#fff3ab26')
      }
    }
    const wx=kind==='moon'?-104:kind==='pot'?-149:kind==='tv'?-158:-135
    const ww=kind==='moon'?146:kind==='tv'?88:114
    windowFrame(wx,ww,mode,kind!=='book'&&kind!=='pot')
    windowFrame(178,126,mode,true)
    library(-240,68)
    plant(-144,109,1.55);plant(171,109,1.3)
    if(kind==='book') library(52,87)
    else if(kind==='pot') {
      for(let i=0;i<22;i++) for(let j=0;j<7;j++) {
        const u=-21+i*10,v=8+j*10
        rect(u,v,9,9,(i+j)%2?'#b1c7a3':'#f7d8ab')
        rect(u+1,v+1,7,1,'#fff5cf')
      }
      shelf(37,26,99)
      for(let n=0;n<5;n++) {
        const u=42+n*15
        panel(u,11+n%3*3,11,15-n%3*3,['#bf5c42','#eda044','#77b4a8','#f7c674','#f3eed1'][n])
        rect(u,10+n%3*3,11,3,ink);rect(u+2,17+n%3*2,7,4,'#fff2cc')
      }
      for(let u=72;u<128;u+=16) {
        rect(u,30,2,17,ink);oval(u,50,6,8,ink);oval(u,50,4,6,'#996755')
      }
      plant(126,26,.8)
    } else {
      shelf(60,29,84);books(69,29,34);plant(120,29,.8)
      shelf(101,58,40);stack(107,58)
      if (kind!=='tv') lamp(125,105)
    }
    plant(wx+25,71,.7)
    if(night) {
      lightString(-157,0,126);lightString(20,-3,118)
      rect(-480,0,W,H,kind==='moon'?'#0c154050':'#2f12432f')
      glow(125,56,50,'#ff805b65')
    } else {
      poly('#fff4bf39',wx+16,1,wx+49,1,wx+145,119,wx+89,119)
      poly('#fff4bf26',wx+55,1,wx+67,1,wx+159,119,wx+150,119)
      glow(wx+43,34,99,'#fff49a4f')
      foliage(-157,0,34,35);foliage(115,0,31,34)
    }
    oval(0,116,116,10,'#3a233959');oval(0,114,112,10,night?'#40294c':'#a35144')
    oval(0,114,106,8,night?'#866296':'#ffbc73')
    oval(0,114,102,7,night?'#624478':'#d5714c')
  }
  function ambience(t,night=false) {
    for(let i=0;i<33;i++) {
      const v=wrap(i*29-t*3,112)
      if(wave(t+i,4)>.2) rect(-146+wrap(i*71,292)+6*cos(t*.8+i),v,1,1,night?'#ffe2a496':'#fffcdfcf')
    }
  }
  function desk(x,w,y=77) {
    for (const u of [x+7,x+w-14]) {
      panel(u,y,8,113-y,'#85444a');rect(u+1,y+6,2,101-y,'#c17250')
    }
    panel(x,y,w,9,'#9a5149');rect(x+1,y+1,w-2,3,'#ffbb69')
    rect(x+3,y+1,w-7,1,'#ffe49b')
  }
  function book(t) {
    const turn=wrap(t,4.5)
    sit(-4,88,t,mint,'')
    panel(-30,76,14,25,'#ae4541')
    rect(-28,77,10,4,'#f79854')
    const y=63+round(wave(t)*1.2),x=17
    for(const sign of [-1,1]) {
      g.save();g.translate(x,y);g.scale(sign,1)
      poly(ink,0,4,21,-2,17,18,0,24)
      poly('#ab4338',1,5,20,0,16,17,1,22)
      poly(cream,0,4,6,-1,18,-4,19,-1,1,6)
      poly('#e36241',2,7,18,2,15,16,2,20)
      rect(6,8,8,2,gold);rect(6,11,5,1,'#ffb66a')
      if(sign===1 && turn>3.4) {
        const f=(turn-3.4)/1.1
        const u=17*cos(pi*f),v=-2-14*sin(f*pi)
        poly('#ffebbb',0,5,u,v,u*.78,v+16,0,22)
        line(0,4,u,v,'#fffdeb')
      }
      g.restore()
    }
    arm(-11,61,-12,78,1,y+12,mint)
    oval(33,y+11,3,4,ink);oval(33,y+11,2,3,peach)
    desk(40,56,84);stack(70,84);mug(50,84,t);cat(-57,112,t,true)
    for(let n=0;n<7;n++){
      const a=wrap(t+n,7)
      const u=-119+(n*31)%73+8*sin(a+n)
      rect(u,1+10*a,2+sin(a*4),2,'#ffe5ca')
    }
    ambience(t)
  }
  function language(t) {
    const b=wave(t,1.5)
    sit(-14,88,t,blue,'talk')
    desk(-13,112)
    stack(63,77)
    poly(ink,-8,72,1,67,14,71,29,67,33,76,-10,76)
    poly(cream,-7,71,1,68,14,72,29,68,31,75,-8,75)
    for(let n=0;n<3;n++) line(17,72+n,27,70+n,'#c59c73')
    const pencil=5+6*wave(t,2)
    arm(-23,62,-18,71,pencil,69+b,blue)
    line(pencil-6,58+b,pencil+3,73,ink,3);line(pencil-6,58+b,pencil+2,71,gold)
    panel(35,58,24,19,'#398890');rect(38,60,18,12,'#20405e')
    for(let i=0;i<7;i++){
      const h=round(2+abs(wave(t+i*.21,.85))*8)
      rect(40+2*i,66-h/2,1,h,'#8dfac9')
    }
    const text=['HELLO!','NICE!','GOOD!','YES!'][floor(t/3)%4],x=12,y=14+round(b)
    panel(x,y,49,24,'#fffae5')
    poly(ink,x+4,y+22,x+14,y+23,x+3,y+29)
    poly('#fffae5',x+5,y+21,x+13,y+21,x+5,y+27)
    word(text.slice(0,1+floor((t%3)*6)),x+25-text.length*3,y+8,'#295468')
    cat(-65,111,t);ambience(t)
  }
  function office(t) {
    for(let i=0;i<45;i++) {
      const x=-116+wrap(i*47-t*15,75),y=wrap(i*31+t*74,65)
      line(x,y,x-1,y+4,'#dffcff9e')
    }
    sit(-16,87,t,mint,'work')
    desk(-17,117)
    panel(30,59,7,17,'#777681');rect(21,74,26,3,dark)
    panel(6,22,59,44,'#33405b',dark);rect(9,25,53,35,'#1a2e43')
    rect(9,25,53,4,'#495674')
    for(let i=0;i<3;i++) rect(11+i*4,26,2,2,['#ed906d',gold,'#72dba3'][i])
    rect(11,30,8,30,'#253f56')
    for(let i=0;i<6;i++){
      const n=floor(t*.82)+i
      const u=21+(n%4)*2,y=32+i*5
      rect(13,y,3,1,'#96a9aa')
      rect(u,y,6,2,n%2?'#70c7df':'#ec8c92')
      const length=i===5?floor((t*.82%1)*18):8+(n*11)%15
      rect(u+8,y,length,2,i%2?'#ffe283':'#83e4bf')
      if(i===5) rect(u+9+length,y-1,1,4,cream)
    }
    rect(31,62,4,1,cream);panel(-2,73,30,4,'#829997')
    for(let i=0;i<8;i++) rect(i*3,72,2,2,cream)
    arm(-6,61,1,65,17,70+2*wave(t,.39),mint)
    arm(-25,60,-18,70,3,70+2*wave(t+.17,.42),mint)
    mug(72,77,t);plant(94,77,.58)
    cat(-61,110,t,true);glow(20,48,40,'#82e6eb28')
  }
  function cook(t) {
    const a=wrap(t,3.2),f=min(1,a/1.35),bounce=4*4*f*(1-f)
    const b=round(2*wave(t,3.2))
    torso(-14,92+b,yellow);head(-11,50+b,t,'chef')
    panel(-16,68,15,26,'#fff2ce');rect(-15,75,13,2,'#f0975c')
    rect(-13,80,8,6,'#e9af77')
    for(let i=-4;i<7;i++) {
      const x=i*33
      panel(x,86,33,28,i%2?'#639686':'#72ab8a')
      rect(x+3,90,26,19,'#407666');rect(x+4,91,24,17,'#82b29a')
      rect(x+11,91,10,3,ink);rect(x+12,91,8,1,gold)
    }
    shelf(-132,83,363)
    panel(6,83,52,30,'#44505c')
    panel(13,92,38,17,'#292d39')
    for(let i=0;i<4;i++) oval(15+i*11,87,2,2,cream)
    for(let i=0;i<8;i++){
      const y=77+2*wave(t+i*2,.6)
      line(16+i*4,82,17+i*4,y,'#58c3d6',3);rect(17+i*4,81,1,2,cream)
    }
    const dy=round(-4*sin(f*tau))
    line(17,70+dy,-5,63+dy,dark,5)
    arm(-24,67,-21,77,-5,63+dy,red)
    poly(dark,10,68+dy,52,68+dy,45,77+dy,18,77+dy)
    rect(13,69+dy,36,2,'#709398');rect(20,75+dy,24,1,'#508090')
    const y=66+dy-10*bounce
    const h=max(1,round(4*abs(cos(tau*f))))
    oval(32,y,14,h,'#ad462f');oval(32,y-1,13,h-1,'#ffad35')
    rect(21,y-h,17,1,cream);rect(32,y-1,6,1,'#d9672b')
    for(let i=0;i<3;i++) {
      const x=21+i*13
      rect(x,y-3-2*bounce*(i+1),3,2,i===1?'#689e3f':'#ec593b')
    }
    steam(17,64+dy,t);steam(43,62+dy,t+.6)
    panel(70,66,30,17,'#c95242');rect(72,67,4,14,'#f28b51')
    panel(68,62,34,5,'#fff2ca');rect(79,59,9,3,ink);steam(90,60,t)
    plant(-85,83,.91)
    rect(-66,80,33,3,'#e7a65b')
    for(const x of [-58,-50,-43]) {
      oval(x,76,5,5,'#963f36');oval(x,76,4,4,'#f56137')
      rect(x-3,73,2,2,cream);star(x,71,'#396a40',2)
    }
    ambience(t)
  }
  function arcade(t) {
    sit(-22,89,t,violet,'game')
    desk(-5,116,79)
    panel(28,64,8,14,'#5b507e');rect(19,76,27,3,dark)
    panel(0,16,72,53,'#593d76',dark)
    rect(2,19,68,46,'#1c1a41')
    clip(4,21,64,42,()=>{
      rect(4,21,64,42,grad(21,40,'#6d51b6','#fc927f'))
      oval(46,37,10,10,'#ffda82')
      for(let i=0;i<7;i++){
        const u=wrap(i*14-t*9,87)-8
        rect(u,39+3*sin(i),9,21,'#71468a')
        rect(u+2,43+i%3*4,3,2,'#dc84a7')
      }
      rect(4,55,64,8,'#38225e');rect(4,55,64,2,'#58e3c5')
      const a=wrap(t,2)
      for(let n=0;n<5;n++) rect(wrap(n*14-a*35,70),58,7,1,'#c65699')
      const v=55-16*max(0,1-((a-1)/.62)**2)
      const block=23+(1-a)*35
      panel(block-3,47,8,8,'#ff5783')
      oval(block,35,2,3,gold);rect(block,33,1,3,cream)
      rect(17,v-9,9,7,dark);rect(18,v-8,7,4,'#fcffda')
      rect(23,v-7,1,2,ink);rect(18,v-4,7,3,'#39d7e0')
      rect(19,v-1,2,1,cream);rect(24,v-1,2,1,cream)
      for(let i=0;i<3;i++) {rect(7+i*6,24,4,3,'#ff5986');rect(8+i*6,27,2,1,'#ff5986')}
    })
    panel(78,32,24,47,'#30294d')
    for(let i=0;i<2;i++){
      const y=44+i*21
      oval(90,y,8,8,i?'#ff7acc':'#74ffff');oval(90,y,6,6,'#362952')
      for(let j=0;j<3;j++) line(90,y,90+5*sin(t*8+j*2),y+5*cos(t*8+j*2),'#945ece',2)
    }
    const y=65+round(1.5*wave(t,.7))
    panel(-4,y,19,10,'#e1c6fa')
    star(0,y+4,dark,2);rect(8,y+3,2,2,'#fa457e');rect(11,y+5,2,2,'#358ab2')
    arm(-30,61,-22,74,-3,y+4,violet);oval(14,y+6,3,4,peach)
    glow(29,47,61,'#ec54fa42');cat(-68,111,t)
  }
  function movie(t) {
    panel(-9,6,95,59,'#241d37',dark)
    clip(-5,10,87,50,()=>{
      rect(-5,10,87,50,grad(10,34,'#8c72cd','#ff9a72'))
      oval(42,35,12,12,'#ffdf74')
      cloud(5+wrap(t*3,140)-38,24,.45,'#ffbc97')
      for(let n=0;n<4;n++) {
        const x=wrap(n*40-12*t,160)-38
        poly('#66568c',x-17,49,x+3,30+n*3,x+28,49)
      }
      rect(-5,46,87,14,'#41468a');glints(t,-5,47,87,11)
      const x=wrap(t*9,124)-18,y=49+wave(t,1.75)
      poly('#282b58',x-11,y,x+12,y,x+7,y+4,x-9,y+4)
      rect(x,y-18,1,18,dark)
      poly(cream,x+1,y-17,x+9,y-2,x+1,y-2)
    })
    desk(-21,115,70);rect(23,65,33,5,dark);plant(99,70,.84)
    glow(33,44,83,'#ffc77943')
    for(const x of [-52,37]) rect(x,101,8,15,dark)
    panel(-62,77,116,32,'#8c435b')
    panel(-58,79,108,25,'#cf6869')
    const b=round(wave(t,4))
    torso(-8,104,red);head(-7,59+b,t,'back')
    box(-22,74,27,6,'#a6373e');rect(-18,75,20,2,'#ffae56')
    poly(cream,13,76,34,76,31,94,16,94)
    for(let i=0;i<3;i++) rect(16+i*6,78,3,13,'#d1483b')
    for(let i=0;i<16;i++) oval(14+rnd(20),74+rnd(6),2,2,i%2?cream:gold)
    const lift=max(0,cos(t*tau/4))**4
    arm(2,78,14,86,20-13*lift,75-12*lift,red)
    panel(-47,84,88,29,'#a44963');box(-45,86,83,23,'#c55b6b')
    rect(-44,86,80,2,'#fe9d78')
    for(let i=0;i<3;i++) rect(-24+i*22,95,3,3,'#994057')
    cat(69,113,t,true);ambience(t,true)
  }
  function sleep(t) {
    const breath=round(wave(t,4.8))
    for(let i=0;i<8;i++) {
      if(wave(t+i,3)>.5) star(-79+14*i,5+((7*i)%26),'#ebecff',1)
    }
    const m=wrap(t,10)
    if(m<1.5) line(-31+m*31,3+m*14,-26+m*31,5+m*14,cream)
    // Wooden bed, nightstand and a breathing patchwork quilt.
    panel(-68,61,137,51,'#794550')
    for(let i=0;i<13;i++) rect(-64+i*10,65,2,36,'#b66655')
    panel(-70,58,141,7,'#bc7358')
    for (const u of [-66,59]) panel(u,101,8,20,'#713d51')
    panel(-68,83,138,26,'#c6c2e4')
    box(-63,71,53,26,'#9698cd');box(-61,72,49,19,'#ecdbef')
    head(-37,67+breath,t,'sleep')
    panel(-30,79+breath,95,31,'#534699')
    box(-27,79+breath,93,25,'#7669c5')
    for(let i=0;i<7;i++) {
      const x=-20+i*13
      rect(x,81+breath,4,23,'#8478d2')
      star(x+2,87+(i%2)*7+breath,'#ffdd95',2)
    }
    panel(-54,78+breath,122,10,'#b1b0f1')
    rect(-51,79+breath,113,2,'#ddd9ff')
    panel(-71,106,142,9,'#9a5258');rect(-69,107,138,2,'#de8a65')
    oval(-22,81+breath,5,4,ink);oval(-22,81+breath,4,3,peach)
    cat(37,80+breath,t,true)
    desk(-107,35,81)
    panel(-102,67,23,14,'#443056')
    rect(-99,70,16,8,'#1d2044')
    for(let i=0;i<3;i++) {
      const f=wrap(t*.2+i/3,1)
      word('Z',-18+f*16+2*wave(t+i),48-f*40,'#efe8ff',f>.58?2:1)
    }
    rect(-480,0,W,H,'#211d582c')
    glow(-48,60,71,'#709bff59')
    glow(-90,72,21,'#f4815766')
    for (const u of [-98,-94,-88]) {rect(u,71,3,5,'#fea45a');rect(u+1,72,1,3,'#753645')}
    rect(-90,72,1,1,cream);rect(-90,74,1,1,cream)
    ambience(t,true)
  }
  function outdoor(kind) {
    const travel=kind==='travel', rest=kind==='coffee'
    horizon(travel?'day':rest?'dusk':'dawn',-480,0,W,128,travel?96:-77)
    if(!rest) {
      const shore=travel?'#78a944':'#608359'
      rect(-480,96,W,32,shore)
      rect(-480,100,W,28,travel?'#505064':'#cd8158')
      rect(-480,102,W,2,travel?'#a5a0a1':'#f8c784')
      rect(-480,118,W,10,shore)
      rect(-480,117,W,2,'#f8d593')
      return
    }
    rect(-480,91,W,37,'#2a2f48')
    for(let i=0;i<90;i++) {
      const x=rnd(800)-480,h=rnd(30)+16
      for(let j=0;j<3;j++) {
        const w=h*(.16+j*.04)
        poly('#282e47',x-w,94-j*7,x,94-j*7-h*.72,x+w,94-j*7)
      }
    }
    for(const x of [-138,115]) {
      rect(x,0,12,107,'#302337');rect(x+3,0,3,96,'#523248')
      shrub(x,0,59,18,['#242139','#442845','#ad5063'])
    }
    lightString(-132,1,130);lightString(-2,1,124)
    poly('#331e37',-186,100,-93,32,-53,95)
    poly('#ce5346',-182,97,-94,34,-56,96)
    poly('#f7a754',-94,34,-128,97,-57,97)
    poly('#61334b',-94,40,-115,96,-71,96)
    poly('#ffe47a',-94,44,-109,96,-74,96)
    glow(-92,82,43,'#ff9e4880')
    for(let i=0;i<230;i++) rect(rnd(420)-210,98+rnd(32),rnd(7)+1,1,rnd(2)?'#a25955':'#543454')
    shrub(-153,106,27,13,['#202038','#5b3349','#bb4d45'])
    shrub(125,105,35,22,['#202038','#5b3349','#bb4d45'])
  }
  function relax(t) {
    glints(t,-58,76,147,9)
    oval(27,106,65,10,'#924341');oval(31,105,51,6,'#e57538')
    sit(-15,87,t,yellow,'relax')
    const f=(1-cos(t*tau/5.5))/2,x=8-9*f,y=77-22*f
    mug(x,y,t)
    arm(-24,62,-14,74-7*f,x+2,y-4,yellow)
    cat(-61,109,t)
    for (let j=0;j<2;j++) line(27,99+8*j,61,108-j*9,ink,6)
    for(let j=0;j<6;j++) {
      const u=34+j*4,tip=80+6*wave(t+j*.43,1.2)+abs(j-3)*4
      poly('#f54631',u-6,103,u+4*wave(t+j,1.35),tip-10,u+6,103)
      poly('#ff8b30',u-5,103,u-3*wave(t+j,1.25),tip-4,u+4,103)
      poly('#ffe764',u-4,103,u+1,tip+2,u+5,103)
    }
    glow(44,89,56+wave(t,.83)*6,'#ff92337a')
    for(let i=0;i<20;i++) {
      const v=wrap(i*47-t*21,55)
      rect(31+i%9*3+4*sin(i+v*.2),v+43,1,2,gold)
    }
    for(let i=0;i<13;i++) {
      const x=72+sin(i*8+t)*11+i*4,y=55+16*sin(i*5+t*.77)
      if(wave(t+i,3)>.1) {glow(x,y,7,'#ffd23fa0');rect(x,y,2,2,cream)}
    }
  }
  function roadside(t,travel) {
    const speed=travel?110:54
    glints(t,-200,77,400,16)
    fly(t,wrap(11*t,450)-240,20)
    for(let i=0;i<9;i++) {
      const x=wrap(i*100-speed*.22*t,900)-520
      if(travel) {
        // Layered sailboats and a distant coastal lighthouse.
        if(i%3===0) {
          poly('#294565',x-10,85,x+11,85,x+7,89,x-7,89)
          rect(x,65,1,21,ink);poly(cream,x-1,66,x-1,83,x-10,83)
          poly('#f7814f',x+1,72,x+8,83,x+1,83)
        } else if(i%3===1) {
          oval(x,94,36,9,'#37635e');oval(x,90,25,6,'#709943')
          poly(cream,x-6,86,x-4,57,x+4,57,x+6,86)
          rect(x-4,64,9,5,'#ce4e38');rect(x-5,75,11,5,'#ce4e38')
          panel(x-5,50,11,9,gold);poly('#bf4941',x-8,51,x,44,x+9,51)
        }
      } else {
        oval(x,94,36,6,'#604764')
        for(let j=0;j<6;j++) {
          const h=10+(i*3+j*43)%16
          rect(x-21+j*7,94-h,5,h,'#515175')
          rect(x-20+j*7,96-h,2,2,'#ffd976')
        }
      }
    }
    for(let j=0;j<3;j++) {
      const u=wrap(j*300-speed*.58*t,900)-510
      rect(u,0,8,99,'#573a3b');rect(u+1,0,2,92,'#95583e')
      line(u,56,u-24,29,'#573a3b',5);line(u+6,31,u+28,14,'#573a3b',5)
      seed=55+j
      const colors=travel?green:['#8f4746','#e47636','#ffbf52']
      // Leaf clusters point down from the upper edge of the picture.
      g.save()
      g.translate(round(u),0);g.scale(1,-1)
      for(const k of [-1,0,1]) shrub(27*k,k===-1?-11:-2,31,18,colors)
      g.restore()
    }
    for(let i=0;i<18;i++) {
      const x=wrap(51*i-speed*t,918)-535
      rect(x,80,4,19,ink);rect(x+1,81,2,16,travel?'#bec9c9':'#bb6750')
      rect(x,109,travel?27:11,travel?2:1,'#ffe39e')
      if(!travel) rect(x+8,114,22,1,'#ad694c')
    }
    rect(-480,83,W,4,'#684557');rect(-480,83,W,2,'#ffe998')
    rect(-480,91,W,2,'#784351')
    glow(travel?96:-77,36,68,'#ffdd8654')
  }
  function foreground(t,speed) {
    for(let i=0;i<65;i++) {
      const u=wrap(14*i-speed*t*1.28,910)-520,v=123+(i%5)
      rect(u,v-3,11,3,'#3f7a45');rect(u,v-3,6,1,'#ccde62')
      rect(u+1,v-5,2,5,'#8fbd40')
      if(i%3===0) star(u+1,v-6,i%2?cream:'#ffb643',1)
    }
  }
  function run(t) {
    roadside(t,false)
    const phase=wrap(t/.76,1),s=sin(tau*phase),lift=abs(sin(tau*(phase-.10)))
    const hip=81-round(4*lift**3)
    oval(-2,111,24-5*lift,3,'#60303988')
    function leg(p,far) {
      // Stance, push-off, heel recovery, knee drive. The planted foot
      // travels at the speed of the path during the stance phase.
      const keys=[[10,27],[1,26],[-9,28],[-20,17],[-23,9],[-14,9],[1,13],[12,18],[10,27]]
      const j=floor(p*8),q=p*8-j
      const [u,v]=keys[j].map((k,i)=>k+(keys[j+1][i]-k)*q)
      const len=Math.hypot(u,v),knee=Math.sqrt(max(0,15*15-len*len/4))
      const x=round(u/2+v*knee/len),y=round(hip+v/2-u*knee/len)
      const fx=round(u),fy=round(hip+v)
      for(const [w,c] of [[8,dark],[6,far?'#c27454':peach]]) {
        line(-2,hip,x,y,c,w);line(x,y,fx,fy,c,w)
      }
      line(-2,hip,x*.7,hip+(y-hip)*.67,ink,12)
      line(-2,hip,x*.7,hip+(y-hip)*.67,far?'#333555':'#444d71',9)
      line(fx,fy,fx+(x-fx)*.32,fy+(y-fy)*.32,cream,6)
      panel(fx-4,fy-1,14,6,far?'#ac443f':'#f65733')
      rect(fx-3,fy+3,12,1,cream);rect(fx+1,fy,4,1,cream)
    }
    leg(wrap(phase+.5,1),true)
    arm(4,hip-23,7+12*s,hip-12,17+10*s,hip-18-9*s,red)
    leg(phase,false)
    torso(0,hip-3,red)
    head(6,hip-42,t,'sport')
    arm(-7,hip-25,-8-13*s,hip-13,4-15*s,hip-17+10*s,red)
    for(let n=0;n<11;n++) {
      const v=wrap(87*n-60*t,430)
      rect(v-200,wrap(37*n+17*t,104),4,2,n%2?'#ffcf3e':'#ff9160')
    }
    foreground(t,54)
  }
  function travel(t) {
    roadside(t,true)
    oval(-2,109,73,5,'#2c2f4399')
    g.save();g.translate(0,round(wave(t,.8)))
    // Luggage, roof rack, panels and wheel arches.
    panel(-41,25,40,11,'#48a594');rect(-35,25,3,11,ink);rect(-11,25,3,11,ink)
    panel(2,20,24,16,'#bc643a');panel(9,17,10,4,'#c67444')
    for(const u of [6,20]) {rect(u,21,2,15,'#ffba4b');rect(u,26,2,3,cream)}
    rect(-48,34,81,4,dark);rect(-44,37,4,6,ink);rect(28,37,4,6,ink)
    poly(dark,-66,50,-58,40,41,40,56,51,66,82,64,99,-65,99)
    poly('#ffeab9',-64,51,-57,42,40,42,54,52,63,83,-64,83)
    panel(-59,48,68,32,'#2f5366')
    panel(-56,50,28,26,'#608292');rect(-24,50,29,26,'#3e697a')
    poly('#22445a',14,48,45,48,52,55,59,80,14,80)
    poly('#5e9daf',36,51,45,51,52,58,56,77,36,77)
    clip(15,48,41,31,()=>{
      g.save();g.translate(27,64);g.scale(.68,.68)
      torso(0,35,red);head(0,-3,t,'');g.restore()
      line(42,74,50,69,ink,3);line(47,72,51,81,dark,3)
      rect(37,74,8,3,peach)
    })
    cat(-11,76,t)
    for (let i=0;i<5;i++) rect(-56+i*3,50,3,25,i%2?'#e37547':'#ff9b59')
    poly('#d3ffff70',-35,51,-31,51,-39,74,-43,74)
    panel(-65,78,132,21,'#ed733b')
    rect(-63,80,126,4,'#ffac43');rect(-62,93,125,4,'#c54f32')
    rect(11,80,2,17,'#a74d32');rect(16,82,6,2,ink)
    rect(-67,84,5,7,'#bd4034');panel(60,83,8,9,cream)
    panel(54,94,15,6,'#92a6aa');panel(-69,94,13,6,'#92a6aa')
    g.restore()
    for(const x of [-39,39]){
      oval(x,99,12,12,dark);oval(x,99,9,9,'#434150');oval(x,99,7,7,cream)
      oval(x,99,4,4,'#70979a')
      const a=t*10
      for(let i=0;i<4;i++) rect(x-1+cos(i*pi/2+a)*5,98+sin(i*pi/2+a)*5,2,2,ink)
    }
    foreground(t,110)
  }
  function lake(t) {
    // Reuse the login landscape without changing its bitmap.
    g.drawImage(document.getElementById('landscape'),0,0)
    glints(t,182,62,68,23)
    const x=round(221+28*wave(t,35)),y=round(74+wave(t,3))
    rect(x-14,y+4,26,1,'#fff2b7')
    rect(x-8,y+6,14,1,'#287685')
    poly('#553b32',x-10,y,x+11,y,x+7,y+4,x-7,y+4)
    rect(x-8,y+1,16,1,'#ee7238')
    rect(x,y-17,1,17,'#6f4732')
    poly('#fffde0',x-1,y-16,x-8,y-2,x-1,y-2)
    poly('#f7e1a0',x+1,y-13,x+7,y-2,x+1,y-2)
    rect(x+1,y-17,4,2,'#e85e2d')
    for(let n=0;n<4;n++) {
      const s=wrap(t*.18+n*.25,1)
      oval(360-s*24+2*cos(s*11),20-s*19,1+s*3,1+s*2,'rgba(255,254,236,'+.72*(1-s)+')')
    }
    for (let i=0;i<6;i++) {
      const q=wrap(t*.96+i*.71,5.6)
      const u=310+12*i+4*cos(q*1.68)
      const v=66+(i%3)*5+3*sin(q*2.24)
      rect(u,v,1,2,'#8c552d');rect(u-1,v-1,round(2+sin(10*q)),1,'#fff6ad')
    }
    fly(t,174+wrap(t*6,298),11)
  }

  const scenes={dumbbell:run,language,book,game:arcade,pot:cook,tv:movie,coffee:relax,work:office,moon:sleep,travel}
  function surface() {
    const canvas=document.createElement('canvas')
    canvas.width=W;canvas.height=H
    return canvas
  }
  const bg=surface(),frame=surface()
  let active=''
  function paint(target,kind,t,focus=.60) {
    const h=target.clientHeight,w=target.clientWidth
    if(!w||!h) return
    const idle=!Object.hasOwn(scenes,kind)
    if(!idle && active!==kind) {
      g=bg.getContext('2d')
      g.setTransform(1,0,0,1,origin,0)
      seed=912
      if (rooms[kind]) room(kind)
      else outdoor(kind)
      active=kind
    }
    seed=417
    g=frame.getContext('2d')
    g.setTransform(1,0,0,1,0,0)
    if(idle) lake(t)
    else {
      g.drawImage(bg,0,0)
      g.translate(origin,0)
      scenes[kind](t)
    }
    const height=idle?88:H
    const width=min(idle?448:W,round(w/h*height))
    if(target.width!==width || target.height!==height) {
      target.width=width;target.height=height
    }
    const x=idle?round((448-width)*.89):max(0,min(W-width,round(origin-width*focus)))
    const context=target.getContext('2d',{alpha:false})
    context.drawImage(frame,x,0,width,height,0,0,width,height)
  }
  return {paint}
})()
