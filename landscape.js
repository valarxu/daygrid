/* A pixel landscape drawn at a fixed, low resolution. All shapes snap to the pixel grid. */
(() => {
  let ctx = document.getElementById('landscape').getContext('2d')
  let seed = 317
  function random(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  function box(x, y, w, h, color) {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function oval(cx, cy, w, h, color) {
    for (let y = -h; y <= h; y++) {
      const span = Math.round(w * Math.sqrt(1 - y * y / (h + .25) ** 2))
      box(cx - span, cy + y, 2 * span + 1, 1, color)
    }
  }
  function poly(points, color) {
    const ys = points.map(p => p[1])
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const cut = []
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length]
        if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) {
          cut.push(Math.round(x1 + (x2 - x1) * (y - y1) / (y2 - y1)))
        }
      })
      cut.sort((a, b) => a - b)
      for (let i = 0; i < cut.length; i += 2) box(cut[i], y, cut[i+1] - cut[i], 1, color)
    }
  }
  function gradient(direction, stops) {
    const paint = ctx.createLinearGradient(...direction)
    stops.forEach(([offset, color]) => paint.addColorStop(offset, color))
    return paint
  }
  const sky = gradient([0, 0, 0, 65], [[0, '#8ad1ec'], [.53, '#bde8ec'], [1, '#fff4ce']])
  box(0, 0, 448, 88, sky)
  oval(217, 29, 17, 17, '#fff7ba44')
  oval(217, 29, 14, 14, '#fffbd888')
  oval(217, 29, 12, 12, '#fff9cb')
  oval(217, 29, 11, 11, '#ffd76c')
  oval(217, 29, 10, 10, '#ffe57c')

  function cloud(x, y, s) {
    const lobes = [[-19,2,10,2],[-10,0,9,5],[-3,-3,7,6],[2,-6,6,6],[9,-2,6,6],[16,1,7,3]]
    for (const [dx,dy,w,h] of lobes) {
      oval(x + dx*s, y + dy*s, Math.round(w*s), Math.round(h*s), '#fffef1')
    }
    box(x-29*s, y+2*s, 57*s, Math.ceil(3*s), '#fffef1')
    box(x-33*s, y+4*s, 65*s, 1, '#fff4d9')
    box(x-40*s, y+2*s, 7*s, 1, '#fffef1')
    box(x+23*s, y-1*s, 5*s, 1, '#fffef1')
  }
  cloud(138, 23, 1.15)
  cloud(191, 37, .8)
  cloud(259, 32, .56)
  cloud(334, 15, 1.03)
  cloud(383, 23, .6)
  cloud(454, 19, 1.6)
  cloud(93, 3, .7)
  box(177, 26, 10, 1, '#fffdf0')
  box(177, 28, 4, 1, '#fffdf0')
  box(212, 35, 23, 1, '#fffdf0')
  box(227, 33, 13, 1, '#fffdf0')

  // Separate snow caps and facets give the distant peaks their blue shadows.
  poly([[80,61],[175,42],[184,46],[200,41],[214,46],[241,30],[257,39],[291,32],[303,44],[332,26],[354,39],[378,31],[447,40],[448,67]], '#a0cbd1')
  poly([[170,62],[211,49],[226,45],[234,39],[243,40],[259,30],[265,32],[283,17],[288,19],[299,31],[304,29],[327,46],[347,49],[371,62]], '#7aadc2')
  poly([[220,55],[259,30],[253,41],[246,44],[248,47],[232,51]], '#c5e2db')
  poly([[242,56],[281,18],[287,18],[280,28],[277,34],[269,37],[271,39],[258,49]], '#b3d8dd')
  poly([[260,35],[282,17],[287,18],[300,33],[291,28],[293,32],[285,26],[282,29],[282,24],[273,33],[275,28],[268,34],[269,31]], '#fffde9')
  poly([[253,34],[259,29],[264,32],[260,32],[258,34],[258,32]], '#fffde9')
  poly([[293,42],[304,29],[319,40],[306,35],[302,38],[304,33]], '#a7c9d5')
  poly([[279,48],[285,33],[289,38],[286,37],[287,42]], '#8dbcca')
  poly([[204,59],[232,54],[239,50],[258,46],[262,42],[277,45],[290,41],[299,42],[334,32],[346,35],[391,23],[448,25],[448,67]], '#689eaa')
  poly([[10,75],[139,49],[161,55],[181,51],[202,54],[210,53],[229,59],[251,54],[283,52],[316,41],[329,43],[362,39],[414,34],[448,27],[448,72]], '#74b5a5')
  poly([[206,62],[257,58],[280,53],[302,50],[324,43],[363,49],[429,34],[448,37],[448,68]], '#518e85')
  for (let x = 247; x < 448; x++) {
    const y = Math.max(31, 60 - (x-247)*.15 + 2*Math.sin(x/11))
    const h = 1 + random(6)
    box(x, y-h, 2, h+6, '#518e85')
  }
  // Lake with little bands of reflected light.
  box(0, 61, 448, 27, gradient([0,61,0,88], [[0,'#b1e2d5'],[.5,'#78cbcf'],[1,'#51acb8']]))
  box(0, 61, 350, 1, '#fff7c9')
  for (let i=0; i<108; i++) {
    box(90+random(248),62+random(26),2+random(12),1,['#bbe6d5','#d6efcf','#55b3bb','#98dacc'][random(4)])
  }
  for (let i=0; i<39; i++) {
    const y = random(27)
    box(212+random(16+y)-y/2,61+y,random(8)+1,1,'#fff9cf')
  }
  poly([[0,44],[148,53],[156,57],[166,56],[183,61],[195,64],[165,66],[0,68]], '#63a891')
  poly([[0,54],[133,56],[155,62],[162,64],[182,67],[165,69],[0,73]], '#418376')
  for (let x=102; x<182; x+=2) {
    const y = 59 + (x-125)*.14
    const h = random(5)
    box(x,y-h,2,h+3,'#63a891')
  }
  box(148,68,41,1,'#c4e8c9')
  box(152,70,20,1,'#fffcd6')
  // The left sky is kept quiet behind the year and its progress bar.
  box(0,0,209,88,gradient([0,0,204,0],[[0,'#eaf5e7'],[.34,'#ebf6e8f5'],[.62,'#e9f5e8ce'],[1,'#f2fae300']]))
  const birds = [[245,15],[254,12],[262,18],[187,19]]
  for (const [x,y] of birds) {
    box(x-3,y-1,2,1,'#416870')
    box(x-1,y,2,1,'#416870')
    box(x+1,y-1,1,1,'#416870')
    box(x+2,y-2,2,1,'#416870')
  }
  function pine(x,y,h,shade,mid,lit) {
    const w = Math.floor(h*.19)
    box(x-1,y-h*.7,2,h*.7,'#614f37')
    for (let i=0; i<4; i++) {
      const tip = y-h + Math.floor(i*h*.16)
      const r = Math.max(1, Math.floor(w*(.47+i*.17)))
      const bottom = tip + Math.ceil(h*(.32+i*.035))
      poly([[x,tip],[x+r+1,bottom],[x,bottom-1],[x-r,bottom]],shade)
      poly([[x,tip],[x+1,tip+3],[x-1,bottom-3],[x-r,bottom-1]],mid)
      for (let k=0; k<r; k++) {
        box(x-k,tip+Math.ceil(k*(bottom-tip)/r),1,random(3)+1,lit)
      }
      box(x+r,bottom-1,1+random(2),1,shade)
      box(x-r,bottom,2,1,mid)
    }
  }
  for (let x=265; x<448; x+=3+random(5)) {
    pine(x,Math.max(51,66-(x-265)*.09),12+random(12),'#336f63','#458873','#69a378')
  }
  poly([[251,67],[280,62],[318,57],[384,52],[448,56],[448,88],[313,88],[312,85],[296,82],[306,79],[283,76],[278,72],[257,71]], '#426a4d')
  poly([[248,67],[287,59],[346,54],[374,58],[448,54],[448,88],[316,88],[310,84],[302,83],[306,79],[286,75],[282,71],[268,70]],'#87b74b')
  poly([[252,66],[297,59],[351,55],[384,61],[430,55],[433,65],[391,70],[359,69],[325,75],[290,71],[303,68]],'#d6dc66')
  poly([[284,74],[366,62],[397,60],[380,70],[347,76],[324,85],[301,82],[314,78]],'#adca50')
  function grass(x,y,w,h,count,colors) {
    for (let i=0; i<count; i++) box(x+random(w),y+random(h),1+random(5),1,colors[random(colors.length)])
  }
  grass(300,61,145,15,136,['#87b44c','#bed45a','#e8e67b','#68a049'])
  for (const [x,h] of [[283,18],[295,27],[317,37],[328,26],[387,30],[399,46],[410,32]]) {
    pine(x,61,h,'#255949','#347755','#619547')
  }

  // A red-roofed cabin and the path down through the meadow.
  poly([[347,62],[353,62],[349,66],[337,69],[336,71],[364,75],[378,81],[374,88],[352,88],[364,83],[358,79],[333,74],[329,71],[330,69],[341,66]],'#f6da8a')
  box(340,61,50,2,'#699545')
  box(335,45,43,16,'#633e30')
  box(336,47,21,13,'#ffe1a0')
  box(358,47,19,13,'#db8b53')
  for (let y=51; y<60; y+=3) box(358,y,19,1,'#b96b40')
  box(336,59,41,2,'#905336')
  box(346,51,6,10,'#724336')
  box(347,52,4,8,'#b86236')
  box(349,56,1,1,'#ffe79d')
  for (const x of [338,361,371]) {
    box(x,51,5,6,'#764634')
    box(x+1,52,3,4,'#ffe582')
    box(x+2,52,1,4,'#aa5c34')
    box(x,54,5,1,'#aa5c34')
  }
  poly([[332,47],[346,31],[358,47]],'#ffdda0')
  poly([[344,31],[368,31],[381,48],[357,48]],'#88392e')
  poly([[346,31],[368,31],[379,45],[357,45]],'#de4f2b')
  poly([[346,31],[368,31],[374,38],[352,38]],'#f67b32')
  for(let i=0;i<32;i++){
    const y=random(12)
    box(348+random(18)+y*.75,32+y,1+random(3),1, y<6 ? '#ff9d44':'#ed6931')
  }
  poly([[330,47],[344,30],[347,30],[361,48],[357,48],[345,34],[333,48]],'#8a3927')
  poly([[330,46],[343,30],[368,30],[369,32],[344,32],[333,46]],'#ff9c43')
  box(342,42,6,5,'#a55533')
  box(343,43,4,3,'#ffb841')
  box(345,43,1,3,'#965039')
  box(360,25,5,10,'#91452c')
  box(360,25,3,10,'#ea9357')
  box(359,24,7,2,'#874331')
  for (const [x,y,s] of [[362,21,1],[363,18,2],[360,15,2],[355,12,3],[350,10,2]]) oval(x,y,s+1,s,'#fffef4ca')
  for (let i=0; i<6; i++) {
    const x=368+i*7
    box(x,61+i*.55,8,1,'#804d2d')
    box(x,64+i*.55,8,1,'#804d2d')
    box(x,59+i*.55,2,8,'#815034')
    box(x,59+i*.55,1,7,'#ffbd66')
  }
  function bush(x,y,r,colors) {
    for (let i=0; i<6; i++) {
      const px=x-r+random(2*r), py=y-random(r)
      oval(px,py,r,Math.ceil(r*.78),colors[0])
      oval(px-1,py-1,r-1,Math.ceil(r*.78)-1,colors[1])
      box(px-2,py-r+1,r,1,colors[2])
    }
  }
  const greens = ['#326344','#569544','#9fc544']
  bush(318,62,5,greens)
  bush(385,58,5,greens)
  bush(299,71,4,greens)
  for (const [x,h] of [[410,42],[428,60],[444,77],[437,45],[406,33]]) {
    pine(x,72,h,'#164e42','#296544','#58933e')
  }
  poly([[0,69],[24,75],[50,74],[88,80],[124,76],[171,86],[204,88],[0,89]],'#92be54')
  poly([[0,72],[32,76],[68,78],[104,86],[150,89],[0,89]],'#c4d85d')
  grass(0,81,127,8,85,['#e8e877','#74a946','#a6ce51'])
  bush(9,83,7,greens)
  bush(135,88,6,greens)
  for (let x=401; x<461; x+=10) bush(x,79+random(6),8,greens)
  poly([[362,88],[395,78],[439,73],[448,75],[448,89]],'#59953c')
  poly([[372,88],[412,82],[443,78],[448,78],[448,89]],'#2a6943')
  grass(390,79,58,12,64,['#538c3d','#79ae38','#a1bf3d'])
  function flowers(x,y,w,h,n) {
    for (let i=0; i<n; i++) {
      const px=x+random(w), py=y+random(h)
      box(px,py,1,2+random(3),'#468440')
      box(px,py,1+random(2),1+random(2),['#ffe855','#fffbd9','#ff863d','#fff38c'][random(4)])
    }
  }
  flowers(2,77,33,10,15)
  flowers(39,81,47,7,11)
  flowers(103,83,61,6,13)
  flowers(314,76,23,9,10)
  flowers(386,72,48,16,24)
  flowers(429,76,19,12,12)

  // A small still life for the empty journal.
  ctx = document.getElementById('still-life').getContext('2d')
  oval(27,32,26,2,'#e4e1c8')
  function book(x,y,w,edge,cover) {
    box(x+1,y,w-1,6,edge)
    box(x,y+1,w-1,4,edge)
    box(x+1,y+1,w-3,3,cover)
    box(x+6,y+1,w-7,4,'#ffeece')
    box(x+10,y+3,w-12,1,'#e2c8a3')
    box(x+2,y+1,1,3,'#ffedb4')
  }
  book(3,26,25,'#466455','#89ac79')
  book(6,20,24,'#9f5a37','#ec9452')
  book(2,14,25,'#456683','#7aa1b3')
  box(15,16,3,6,'#d5533e')
  box(15,16,1,4,'#ff8765')
  for (const [x,y,dx,dy] of [[38,19,-1,-1],[39,17,1,-1],[39,15,0,-1],[40,20,1,-.5]]) {
    for(let k=0;k<10;k++) {
      const size = k>2 && k<9 ? 2 : 1
      box(x+dx*k-1,y+dy*k-size,2*size,2*size,'#356342')
      box(x+dx*k,y+dy*k-size,2*size-1,Math.max(1,size),'#84ac44')
    }
  }
  oval(39,5,3,4,'#47743d')
  oval(38,4,2,3,'#a1bf4f')
  box(31,18,17,5,'#935434')
  box(32,19,15,3,'#f9a056')
  box(33,23,13,6,'#985236')
  box(34,29,11,3,'#985236')
  box(34,23,9,6,'#dc7741')
  box(35,24,6,6,'#ef9051')
  box(35,19,2,2,'#ffd68b')
})()
