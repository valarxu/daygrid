'use strict'

// Only one canvas runs at a time. Viewing a scene never edits a time slot.
window.dayScenes = (() => {
  const stage=$('scene-stage'), hero=document.querySelector('.hero')
  const mainCanvas=$('scene-canvas')
  const pauseKey='daygrid.scene-paused'
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const labels={
    dumbbell:'沿湖慢跑',language:'听力练习',book:'窗边翻书',game:'像素闯关',pot:'厨房颠锅',
    tv:'家庭影院',coffee:'篝火煮茶',work:'雨天写代码',moon:'星夜入眠',travel:'海岸公路',star:'湖边小屋'
  }
  let paused=reduced.matches
  try {
    const preference=localStorage.getItem(pauseKey)
    if(preference!==null) paused=preference==='true'
  } catch { /* Use the system preference. */ }
  let sample=null, gallery=null, slotView=null, timer, previousTime=0, elapsed=.65
  let currentGlyph='', currentTarget=null, liveIndex=-1, onScreen=true
  function nowSlot() {
    const now=new Date(),i=now.getHours()*2+Number(now.getMinutes()>=30)
    return {date:dateKey(now),i}
  }
  function setPauseButton(el) {
    const title=paused?'播放动画':'暂停动画'
    el.title=title
    el.setAttribute('aria-label',title)
    el.innerHTML=icon(paused?'play':'pause')
  }
  function togglePlayback() {
    paused=!paused
    try {localStorage.setItem(pauseKey,String(paused))} catch { /* Optional. */ }
    setPauseButton($('scene-pause'))
    if(gallery) setPauseButton(gallery.play)
    previousTime=0
    refresh()
  }
  function status() {
    const {date,i}=nowSlot()
    const index=selected===date?i:-1
    if(liveIndex!==index) {
      if(liveIndex>=0) cells[liveIndex].removeAttribute('aria-current')
      if(index>=0) cells[index].setAttribute('aria-current','time')
      liveIndex=index
    }
    if(sample && (Date.now()>=sample.deadline || sample.date!==selected ||
        (sample.i!=null && dayData().slots[sample.i]!==sample.id))) sample=null
    const live=taskById(data.days[date]?.slots[i])
    const task=taskById(sample?.id) || live
    const preview=sample && task!==live
    const glyph=task?.glyph || 'star'
    const text=task ? (preview?'预览 · ':'')+task.name : '场景'
    const launch=$('scene-open')
    const name=launch.lastElementChild
    if (name.textContent!==text) name.textContent=text
    const label=(task?(preview?'预览':'正在进行')+' · '+task.name+' · ':'')+labels[glyph]
    if (mainCanvas.getAttribute('aria-label')!==label || !launch.hasAttribute('aria-label')) {
      mainCanvas.setAttribute('aria-label',label)
      launch.setAttribute('aria-label',label+'，打开场景预览')
      launch.title=label+' · 查看全部场景'
      stage.classList.toggle('occupied',glyph!=='star')
    }
    return glyph
  }
  function view() {
    if(modal.open) {
      if(gallery && gallery.canvas.isConnected) {
        return [gallery.canvas,defaultTasks[gallery.index].glyph,.5]
      }
      if(slotView?.canvas.isConnected) return [slotView.canvas,slotView.glyph,.5]
      return null
    }
    return [mainCanvas,status(),stage.parentElement===hero?(innerWidth<=620?.66:.60):.46]
  }
  function paint() {
    const screen=view()
    if(!screen) return
    const [canvas,glyph,focus]=screen
    if(glyph!==currentGlyph || canvas!==currentTarget) {
      elapsed=.65
      currentGlyph=glyph
      currentTarget=canvas
    }
    PixelScenes.paint(canvas,glyph,elapsed,focus)
  }
  function drawFrame() {
    if(document.hidden || $('planner').hidden || paused || (!onScreen && !modal.open) || (modal.open && !gallery && !slotView)) return
    const t=performance.now()
    if(previousTime) elapsed+=Math.min(.16,(t-previousTime)/1000)
    previousTime=t
    if(gallery && gallery.loop && elapsed>8.65) showGalleryItem((gallery.index+1)%defaultTasks.length)
    paint()
    timer=setTimeout(drawFrame,1000/(currentGlyph==='star'?10:16))
  }
  function refresh() {
    clearTimeout(timer)
    previousTime=0
    if($('planner').hidden || document.hidden) return
    paint()
    if(!paused) timer=setTimeout(drawFrame,65)
  }
  function reset() {
    sample=null
    refresh()
  }
  function preview(id,i) {
    sample=id ? {id,i,date:selected,deadline:Date.now()+12000} : null
    refresh()
  }
  function layout() {
    const day=mobile.matches && document.body.classList.contains('view-day')
    const parent=day?$('day-card'):hero
    if(stage.parentElement!==parent) parent.prepend(stage)
    refresh()
  }
  function slot(id,i) {
    const task=taskById(id)
    if(!task) return
    const canvas=create('canvas','slot-art')
    canvas.setAttribute('role','img')
    canvas.setAttribute('aria-label',task.name+' · '+labels[task.glyph])
    body.append(canvas)
    slotView={canvas,glyph:task.glyph}
    preview(id,i)
  }
  function showGalleryItem(index) {
    gallery.index=index
    const item=defaultTasks[index]
    gallery.name.textContent=labels[item.glyph]
    gallery.canvas.setAttribute('aria-label',item.name+' · '+labels[item.glyph])
    gallery.buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',i===index))
    elapsed=.65
  }
  function setLoop(loop) {
    gallery.loop=loop
    gallery.cycle.setAttribute('aria-pressed',loop)
    gallery.cycle.title=loop?'停止轮播，重复当前场景':'每 8 秒切换到下一个场景'
    elapsed=.65
  }
  function openGallery() {
    const initial=defaultTasks.findIndex(t=>t.glyph===currentGlyph)
    openDialog('场景预览')
    modal.classList.add('theatre')
    const canvas=create('canvas','theatre-art')
    canvas.setAttribute('role','img')
    const row=create('div','scene-bar')
    const name=create('strong')
    const play=button('','icon-btn',togglePlayback)
    setPauseButton(play)
    const cycle=button('','cycle',()=>{setLoop(!gallery.loop);refresh()})
    cycle.innerHTML=icon('cycle')+'轮播'
    row.append(name,cycle,play)
    const choices=create('div','task-grid picker')
    const buttons=defaultTasks.map((task,i)=>{
      const btn=taskButton(task)
      btn.onclick=()=>{
        setLoop(false)
        showGalleryItem(i)
        refresh()
      }
      choices.append(btn)
      return btn
    })
    body.append(canvas,row,choices)
    gallery={canvas,buttons,play,name,cycle}
    setLoop(!paused)
    showGalleryItem(Math.max(0,initial))
    refresh()
  }
  $('scene-open').onclick=openGallery
  $('scene-pause').onclick=togglePlayback
  setPauseButton($('scene-pause'))
  modal.addEventListener('close',()=>{
    if(modal.open) return
    gallery=null;slotView=null
    modal.classList.remove('theatre')
    refresh()
  })
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pageshow',refresh)
  mobile.addEventListener('change',layout)
  new ResizeObserver(refresh).observe(stage)
  new IntersectionObserver(([item])=>{
    onScreen=item.isIntersecting
    refresh()
  }).observe(stage)
  function checkLink() {
    if(location.hash!=='#scenes' || $('planner').hidden || modal.open) return
    openGallery()
    history.replaceState(history.state,'',location.pathname+location.search)
  }
  window.addEventListener('hashchange',checkLink)
  new MutationObserver(()=>{
    if($('planner').hidden) {sample=null;gallery=null;slotView=null}
    refresh()
    checkLink()
  }).observe($('planner'),{attributes:true,attributeFilter:['hidden']})
  // Pausing freezes motion, but new half-hours must still select the right image.
  setInterval(()=>{
    if(!modal.open && !$('planner').hidden && !document.hidden) {
      if(!onScreen) status()
      else if(paused) paint()
    }
  },1000)
  layout()
  checkLink()
  return {refresh,reset,preview,layout,slot}
})()
