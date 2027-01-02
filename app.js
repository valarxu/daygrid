'use strict'

const $ = id => document.getElementById(id)
const create = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}
function button(label, className, action) {
  const control = create('button', className, label)
  control.type = 'button'
  if (action) control.addEventListener('click', action)
  return control
}

const palettes = [
  ['#fce5da','#b65328'], ['#e0eefa','#346eaa'], ['#fff1c9','#98680d'], ['#ece6fc','#7753ac'],
  ['#ffead1','#ae611e'], ['#fbe2eb','#b14f74'], ['#daf2ed','#267a6d'], ['#e1efda','#447640'],
  ['#e5e9ff','#4e5d9d'], ['#d9f2f9','#246f89']
]
const localOnly = location.protocol === 'file:' ||
  (['localhost','127.0.0.1'].includes(location.hostname) && location.port === '4173')
const DB_KEY = 'daygrid.v1'
const VIEW_KEY = 'daygrid.view'
const LIMITS = [1900, 2199]
const REMOVE = 'erase'
const pad = n => String(n).padStart(2, '0')
const dateKey = date => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
const fromKey = key => new Date(key + 'T12:00:00')
const time = slot => pad(Math.floor(slot / 2)) + (slot % 2 ? ':30' : ':00')
const weekdays = '日一二三四五六'
const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
const daysIn = (year, month) => new Date(year, month + 1, 0).getDate()
const inRange = year => year >= LIMITS[0] && year <= LIMITS[1]
const validKey = key => /^\d{4}-\d{2}-\d{2}$/.test(key) && inRange(fromKey(key).getFullYear()) && dateKey(fromKey(key)) === key

function validate(payload) {
  if (!payload || ![1,2,plannerVersion].includes(payload.version) || ![0,1].includes(payload.weekStart) || !Array.isArray(payload.tasks) ||
      !payload.tasks.length || payload.tasks.length>500 || !payload.days || typeof payload.days !== 'object' || Array.isArray(payload.days)) return false
  const ids = new Set()
  for (const task of payload.tasks) {
    if (!task || typeof task.id !== 'string' || !/^t\d{1,30}$/.test(task.id) || ids.has(task.id) ||
        typeof task.name !== 'string' || !task.name.trim() || [...task.name].length > 4 ||
        !Number.isInteger(task.color) || !palettes[task.color] ||
        ![...defaultTasks.map(t => t.glyph), 'star'].includes(task.glyph)) return false
    ids.add(task.id)
  }
  return Object.entries(payload.days).every(([key, day]) => day && validKey(key) &&
    typeof day.note === 'string' && Array.isArray(day.slots) && day.slots.length === 48 &&
    day.slots.every(id => id === null || ids.has(id)))
}

const pristine = () => ({ version: plannerVersion, weekStart: 1, tasks: defaultTasks.map(t=>({...t})), days: {} })
let data = pristine()
let today = dateKey(new Date())
let selected = today.startsWith('2027-') ? today : '2027-01-01'
let viewMode = 'month'
let locked = false
let saved = true
let tool = null
let drag = null
let tapped = null
let toastTimer
const mobile = matchMedia('(max-width: 900px)')
const historyByDate = new Map()
const taskById = id => data.tasks.find(task => task.id === id)
const dayData = () => data.days[selected] || { slots: Array(48).fill(null), note: '' }
const hasRecords = day => day.note.trim().length > 0 || day.slots.some(Boolean)

function notify(text) {
  clearTimeout(toastTimer)
  $('toast').textContent = text
  $('toast').hidden = false
  toastTimer = setTimeout(() => { $('toast').hidden = true }, 2800)
}
function showSaveState(ok) {
  saved = ok
  const status = $('save-status')
  status.classList.toggle('failed', !ok)
  status.innerHTML = (ok ? icon('checkCircle') : icon('help')) +
    '<span>' + (ok ? '已保存到本地' : '未能保存') + '</span>'
}
function readData() {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const content = JSON.parse(raw)
      if (!validate(content)) throw Error()
      data = upgradePlanner(content)
    }
  } catch {
    locked = true
    showSaveState(false)
    notify('无法读取本地数据，暂时只在当前页面保留修改')
  }
}
function readView() {
  try {
    const view = JSON.parse(localStorage.getItem(VIEW_KEY))
    if (view?.mode==='year') viewMode = 'year'
    if (view?.today === today && validKey(view.key)) selected = view.key
  } catch { /* A missing view preference never prevents opening the planner. */ }
}
function save() {
  if (!localOnly) return saveCloudEdit()
  try {
    if (locked) throw Error()
    localStorage.setItem(DB_KEY, JSON.stringify(data))
    if (!saved) showSaveState(true)
    return true
  } catch {
    showSaveState(false)
    notify('无法保存，请到设置中导出备份')
    return false
  }
}
function writeDay(day) {
  if (hasRecords(day) || day.note) data.days[selected] = day
  else delete data.days[selected]
  save()
  const cell = $(selected)
  if (cell) markDay(cell)
}
function markDay(cell) {
  const recorded = !!data.days[cell.id] && hasRecords(data.days[cell.id])
  cell.classList.toggle('recorded', recorded)
  const label = cell.dataset.label + (recorded ? ' · 有记录' : '')
  cell.setAttribute('aria-label',label)
  cell.title = label
}
function activate(cell, on) {
  cell.classList.toggle('selected', on)
  cell.setAttribute('aria-pressed', on)
  cell.tabIndex = on ? 0 : -1
}

function weekdayLabels(container, full) {
  for (let i=0; i<7; i++) {
    const dow = (i+data.weekStart)%7
    const weekClass = dow===6 || dow===0 ? 'weekday weekend' : 'weekday'
    container.append(create('span',weekClass,(full ? '周' : '') + weekdays[dow]))
  }
}
function dayButton(key, full) {
  const date = fromKey(key)
  const info = almanac(key)
  const el = button('', 'day')
  el.id = key
  el.dataset.label = date.getFullYear() + '年' + (date.getMonth()+1) + '月' + date.getDate() +
    '日 星期' + weekdays[date.getDay()] + ' · ' + info.details
  if (key<today) el.classList.add('past')
  if (key===today) {
    el.classList.add('current')
    el.setAttribute('aria-current','date')
  }
  if (info.kind) el.classList.add(info.kind)
  if (info.events.length) el.classList.add(info.events[0]===info.term ? 'solar-term' : 'festival')
  if (full) {
    el.append(create('span','day-number',date.getDate()))
    el.append(create('span','lunar-label',info.events[0] || info.shortDate))
    if (info.kind) el.append(create('span','day-badge',info.kind==='rest'?'休':'班'))
  } else el.textContent = date.getDate()
  activate(el, key===selected)
  markDay(el)
  return el
}
function firstColumn(year,m) {
  return (new Date(year,m,1).getDay() + 7 - data.weekStart) % 7
}
function renderYear(calendar,year) {
  const columns = matchMedia('(max-width: 620px)').matches ? 2 : 4
  for (let start=0; start<12; start+=columns) {
    const row = create('div','month-row')
    let weeks = 0
    for (let m=start; m<start+columns; m++) {
      const first = firstColumn(year,m)
      const count = daysIn(year,m)
      weeks = Math.max(weeks, Math.ceil((first+count)/7))
      const month = create('section','month')
      month.dataset.month = m
      const title = create('h3')
      const open = button((m+1) + ' 月','month-link',()=>zoomToMonth(m))
      open.title = '放大查看' + (m+1) + '月'
      open.setAttribute('aria-label',open.title)
      open.append(create('span','',months[m]))
      open.insertAdjacentHTML('beforeend',icon('right'))
      title.append(open)
      month.append(title)
      weekdayLabels(month,false)
      for (let d=1; d<=count; d++) {
        const cell = dayButton(year + '-' + pad(m+1) + '-' + pad(d),false)
        if (d===1) cell.style.gridColumn = first+1
        month.append(cell)
      }
      row.append(month)
    }
    row.style.setProperty('--rows', weeks)
    calendar.append(row)
  }
}
function renderMonth(calendar,year,m) {
  $('month-label').textContent = (m+1) + ' 月'
  $('prev-month').disabled = year===LIMITS[0] && m===0
  $('next-month').disabled = year===LIMITS[1] && m===11
  const first = firstColumn(year,m)
  const count = daysIn(year,m)
  const weeks = Math.ceil((first+count)/7)
  const grid = create('div','month-grid')
  grid.style.setProperty('--rows',weeks)
  weekdayLabels(grid,true)
  for (let i=0; i<weeks*7; i++) {
    const number = i-first+1
    const date = new Date(year,m,number,12)
    if (number<1 || number>count) {
      // Keep adjacent-month previews separate from the current month's selectable dates.
      const ghost = button(date.getDate(),'neighbor')
      if (inRange(date.getFullYear())) {
        ghost.dataset.date = dateKey(date)
        ghost.setAttribute('aria-label','转到' + (date.getMonth()+1) + '月' + date.getDate() + '日')
        ghost.tabIndex = -1
      } else ghost.disabled = true
      grid.append(ghost)
    } else grid.append(dayButton(dateKey(date),true))
  }
  calendar.append(grid)
}

// Compute elapsed days as civil dates, independent of daylight saving transitions.
function renderCalendar() {
  const date = fromKey(selected)
  const year = date.getFullYear()
  const yearStart = Date.UTC(year,0,1)
  const total = (Date.UTC(year+1,0,1)-yearStart)/86400000
  const days = Math.min(total,Math.max(0,(Date.parse(today)-yearStart)/86400000))
  $('year').textContent = year
  $('day-count').textContent = '已过 ' + days + ' / ' + total + ' 天'
  $('elapsed').style.width = 100*days/total + '%'
  $('percent').textContent = Math.round(1000*days/total)/10 + '%'
  const calendar = $('calendar')
  calendar.replaceChildren()
  const full = viewMode === 'month'
  $('month-bar').hidden = !full
  $('holidays').hidden = !holidayPlans[year]
  for (const key of document.querySelectorAll('.holiday-key')) key.hidden = !holidayPlans[year]
  $('year-card').classList.toggle('monthly', full)
  $('year-card').setAttribute('aria-label',year + '年' + (full ? (date.getMonth()+1)+'月' : '') + '日历')
  if (full) renderMonth(calendar,year,date.getMonth())
  else renderYear(calendar,year)
  updateSwitch()
}
function updateSwitch() {
  const showingDay = document.body.classList.contains('view-day')
  for (const el of document.querySelectorAll('[data-view]')) {
    const hiddenCalendar = showingDay && el.closest('.mobile-switch')
    el.setAttribute('aria-pressed', !hiddenCalendar && el.dataset.view === viewMode)
  }
  $('show-day').setAttribute('aria-pressed', showingDay)
}
function showPanel(day) {
  document.body.classList.toggle('view-day',day && mobile.matches)
  updateSwitch()
  window.dayScenes?.layout()
  if (mobile.matches) window.scrollTo(0, 0)
}
function saveView() {
  try { localStorage.setItem(VIEW_KEY,JSON.stringify({key:selected,today,mode:viewMode})) } catch { /* optional */ }
}
function switchView(mode) {
  showPanel(false)
  if (mode === viewMode) return
  viewMode = mode
  renderCalendar()
  saveView()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const monthly = mode === 'month'
    const month = fromKey(selected).getMonth()
    const columns = matchMedia('(max-width: 620px)').matches ? 2 : 4
    const x = ((month%columns)+.5) * 100/columns
    const y = (Math.floor(month/columns)+.5) * 100/(12/columns)
    $('calendar').animate([
      { opacity:.3, transform:'scale('+(monthly ? .82 : 1.1)+')',transformOrigin:x+'% '+y+'%' },
      { opacity:1, transform:'scale(1)', transformOrigin:x+'% '+y+'%' }
    ],{duration:210,easing:'cubic-bezier(.22,.68,.25,1)'})
  }
}
function selectDate(key, openDay = true) {
  if (!validKey(key)) return
  cancelDrag()
  const last = $(selected)
  selected = key
  window.dayScenes?.reset()
  if ($(key)) {
    if (last) activate(last,false)
    activate($(key),true)
  } else renderCalendar()
  saveView()
  chooseTool(null)
  renderDay()
  if (openDay) showPanel(true)
}
function moveDay(offset, openDay = true, key = selected) {
  const date = fromKey(key)
  date.setDate(date.getDate()+offset)
  selectDate(dateKey(date), openDay)
}
function zoomToMonth(month) {
  const date = fromKey(selected)
  if (month!==date.getMonth()) {
    const year = date.getFullYear()
    const day = Math.min(date.getDate(),daysIn(year,month))
    selectDate(dateKey(new Date(year,month,day,12)),false)
  }
  switchView('month')
}
function refreshToday() {
  if ($('planner').hidden) return
  const now = dateKey(new Date())
  if (now === today) return
  const follow = today === selected && document.activeElement !== $('note') && !drag && !$('modal').open
  today = now
  if (follow) selectDate(today, false)
  renderCalendar()
}
$('calendar').addEventListener('click', e => {
  const cell = e.target.closest('.day')
  if (cell) selectDate(cell.id)
  if (e.target.matches('.neighbor')) selectDate(e.target.dataset.date,false)
})
$('calendar').addEventListener('dblclick',e=>{
  if (viewMode==='year' && e.target.closest('.day')) switchView('month')
})
$('calendar').addEventListener('keydown', e => {
  const day = e.target.closest('.day')
  if (!day || e.metaKey || e.ctrlKey || e.altKey) return
  const diff = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
  if (diff) {
    e.preventDefault()
    moveDay(diff,false,day.id)
    $(selected).focus()
  }
  if (e.key==='Escape' || e.key==='-') switchView('year')
  else if (e.key==='+' || e.key==='=') switchView('month')
  else return
  $(selected).focus()
})
for (const el of document.querySelectorAll('[data-view]')) el.onclick = ()=>switchView(el.dataset.view)

// Only the calendar handles pinches. Keep ordinary wheel and one-finger scrolling native.
function bindCalendarZoom(calendar) {
  let pinch = null
  let wheel = 0
  let wheelTime = 0
  let wheelHandled = false
  function zoom(inward,x,y) {
    if (inward && viewMode==='month') switchView('year')
    if (!inward && viewMode==='year') {
      const month = document.elementFromPoint(x,y)?.closest('.month')
      if (month) zoomToMonth(Number(month.dataset.month))
      else switchView('month')
    }
  }
  calendar.addEventListener('wheel',e=>{
    if (!e.ctrlKey) return
    e.preventDefault()
    if (e.timeStamp-wheelTime>220) {
      wheel = 0
      wheelHandled = false
    }
    wheelTime = e.timeStamp
    if (wheelHandled) return
    wheel += e.deltaY
    if (Math.abs(wheel)<10) return
    wheelHandled = true
    zoom(wheel>0,e.clientX,e.clientY)
  },{passive:false})
  const distance = (a,b) => Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  calendar.addEventListener('touchstart',e=>{
    if (e.touches.length!==2) return
    const [a,b] = e.touches
    pinch = {initial:distance(a,b),x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2}
  },{passive:true})
  calendar.addEventListener('touchmove',e=>{
    if (!pinch || e.touches.length!==2) return
    const change = distance(...e.touches)-pinch.initial
    if (Math.abs(change)<28) return
    zoom(change<0,pinch.x,pinch.y)
    pinch = null
  },{passive:true})
  for (const event of ['touchend','touchcancel']) calendar.addEventListener(event,()=>{pinch=null})
}
bindCalendarZoom($('calendar'))
$('prev-month').onclick = ()=>zoomToMonth(fromKey(selected).getMonth()-1)
$('next-month').onclick = ()=>zoomToMonth(fromKey(selected).getMonth()+1)
$('show-day').onclick = () => showPanel(true)
$('previous').onclick = () => moveDay(-1)
$('next').onclick = () => moveDay(1)
$('today').onclick = () => selectDate(dateKey(new Date()))
matchMedia('(max-width: 620px)').addEventListener('change',renderCalendar)
document.addEventListener('visibilitychange', refreshToday)
setInterval(refreshToday, 15000)

function paintColors(el, task) {
  const palette = task ? palettes[task.color] : []
  el.style.setProperty('--tint',palette[0] || '')
  el.style.setProperty('--text',palette[1] || '')
}
function taskButton(task) {
  const el = button('', 'task' + (task.name.length > 2 ? ' long-name' : ''))
  el.dataset.id = task.id
  el.innerHTML = icon(task.glyph)
  el.append(create('span','',task.name))
  paintColors(el,task)
  return el
}
function renderTasks() {
  $('tasks').replaceChildren(...data.tasks.map(task => {
    const el = taskButton(task)
    el.title = '点击选择或拖动「' + task.name + '」到时间格'
    return el
  }))
  chooseTool(null)
}
function chooseTool(id) {
  tool = id
  for (const el of $('tasks').children) {
    const active = el.dataset.id === tool
    el.classList.toggle('active',active)
    el.setAttribute('aria-pressed',active)
  }
  $('eraser').setAttribute('aria-pressed', tool === REMOVE)
  $('slots').classList.toggle('paint', !!tool)
  setHint()
}
function setHint(info) {
  const touch = matchMedia('(pointer: coarse)').matches
  let msg = info
  if (!msg && tool===REMOVE) {
    msg = touch ? '点按清除一格，长按后拖动可连续清除' : '点击或拖过时间格即可清除，再点橡皮擦退出'
  } else if (!msg && tool) {
    msg = '已选「' + taskById(tool).name + '」，' +
      (touch ? '点按安排一格，长按后拖动可连选' : '点击或拖过时间格进行安排')
  }
  $('hint').lastElementChild.textContent = msg || (touch ?
    '点按查看完整时段，长按事务或已安排的格子再拖动' :
    '点击查看完整时段，拖动已安排的格子可延长')
  $('hint').classList.toggle('engaged', !!(tool || info))
}
const cells = Array.from({length:48}, (_,i) => {
  const el = button('','slot')
  el.dataset.slot = i
  const start = create('span','slot-start',time(i)+' ')
  start.append(create('small','','起'))
  el.append(create('strong'), start)
  $('slots').append(el)
  return el
})
function updateSlot(i,id) {
  const el = cells[i]
  const task = taskById(id)
  el.classList.remove('preview','removing')
  if (!task && !el.dataset.task && el.title) return
  paintColors(el,task)
  el.title = time(i) + ' – ' + time(i+1) + (task ? ' ' + task.name : '')
  el.setAttribute('aria-label',el.title.replace(' – ',' 至 '))
  el.firstElementChild.textContent = task?.name || ''
  if (task) el.dataset.task = task.id
  else delete el.dataset.task
}
function renderSlots() {
  const slots = dayData().slots
  slots.forEach((id,i) => updateSlot(i,id))
  $('hours').textContent = '已排 ' + slots.filter(Boolean).length/2 + ' 小时'
  $('undo').disabled = !historyByDate.get(selected)?.length
  window.dayScenes?.refresh()
}
function renderDay() {
  const day = dayData()
  const date = fromKey(selected)
  $('date-display').textContent = (date.getMonth()+1) + '月' + date.getDate() + '日'
  $('weekday').textContent = '星期' + weekdays[date.getDay()]
  const info = almanac(selected)
  const detail = $('lunar-detail')
  detail.replaceChildren(create('span','','农历' + info.lunarDate))
  const event = info.events[0] || info.holiday
  if (event) detail.append(create('span','event-label',event))
  if (info.kind) detail.append(create('span','status-tag ' + info.kind,info.kind==='rest'?'休':'班'))
  detail.title = info.details
  detail.setAttribute('aria-label',info.details)
  $('previous').disabled = selected === LIMITS[0]+'-01-01'
  $('next').disabled = selected === LIMITS[1]+'-12-31'
  if ($('note').value !== day.note) {
    $('note').value = day.note
    $('note').scrollTop = 0
  }
  $('word-count').textContent = [...day.note].length + ' 字'
  renderSlots()
}
$('note').addEventListener('input', () => {
  const note = $('note').value
  $('word-count').textContent = [...note].length + ' 字'
  writeDay({...dayData(),note})
})
function applyRange(a, b, id) {
  const day = dayData()
  const fill = id === REMOVE ? null : id
  const slots = day.slots.slice()
  slots.fill(fill,Math.min(a,b),Math.max(a,b)+1)
  if (slots.some((value,i) => day.slots[i] !== value)) {
    const history = historyByDate.get(selected) || []
    history.push(day.slots)
    if (history.length>50) history.shift()
    historyByDate.set(selected,history)
    writeDay({...day,slots})
  }
  renderSlots()
  window.dayScenes?.preview(fill,b)
}
$('undo').onclick = () => {
  const last = historyByDate.get(selected)?.pop()
  if (last) {
    writeDay({...dayData(), slots:last})
    renderSlots()
    window.dayScenes?.reset()
  }
}
$('eraser').onclick = () => chooseTool(tool === REMOVE ? null : REMOVE)

// Touch starts as a normal tap or scroll. Only a stationary hold arms a drag.
const HOLD_MS = 400
const TOUCH_SLOP = 8
const slotColumns = () => Number(getComputedStyle($('slots')).getPropertyValue('--columns'))
function slotUnder(x,y) {
  const rect = $('slots').getBoundingClientRect()
  if (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) return -1
  const hit = document.elementFromPoint(x,y)?.closest('.slot')
  if (hit) return Number(hit.dataset.slot)
  // Use grid geometry for the gutters, independent of the lifted cell's scale.
  const grid = getComputedStyle($('slots'))
  const columns = slotColumns()
  const colGap = parseFloat(grid.columnGap)
  const rowGap = parseFloat(grid.rowGap)
  const dx = (rect.width + colGap) / columns
  const dy = (rect.height + rowGap) / (cells.length / columns)
  return columns*Math.floor((y-rect.top+rowGap/2)/dy) + Math.floor((x-rect.left+colGap/2)/dx)
}
function preview(end) {
  const {source,id,anchor} = drag
  const start = source === 'chip' ? end : anchor
  if (drag.end === end) return
  drag.end = end
  const lo = Math.min(start,end)
  const hi = Math.max(start,end)
  const slots = dayData().slots
  for (let i=0; i<48; i++) {
    if (end>=0 && i>=lo && i<=hi) {
      updateSlot(i,id)
      cells[i].classList.add(id===REMOVE ? 'removing' : 'preview')
    } else if (cells[i].matches('.preview, .removing')) updateSlot(i,slots[i])
  }
  const range = end<0 ? '' : time(lo) + ' – ' + time(hi+1)
  const label = id===REMOVE ? '清除' : taskById(id).name
  const summary = range ? label + '  ' + range + ' · ' + (hi-lo+1)/2 + ' 小时' : label
  $('drag-label').textContent = summary
  setHint(range ? summary : '在时间格内松手即可安排')
}
function positionLabel(x,y) {
  const ghost = $('drag-label')
  const left = Math.min(innerWidth - ghost.offsetWidth - 8, Math.max(8,x - ghost.offsetWidth/2))
  const offset = drag.touch ? 82 : 56
  ghost.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(y < offset+8 ? y+28 : y-offset) + 'px)'
}
function beginPaint(x,y) {
  if (!drag || !drag.id) return
  clearTimeout(drag.timer)
  drag.painting = true
  drag.el.classList.add('grabbed')
  document.body.classList.add('dragging')
  const label = $('drag-label')
  paintColors(label,taskById(drag.id))
  label.hidden = false
  preview(slotUnder(x,y))
  positionLabel(x,y)
}
function pointerStart(e) {
  const el = e.target.closest('.task, .slot')
  if (!el || drag || !e.isPrimary || e.button!==0) return
  tapped = null
  const chip = el.classList.contains('task')
  const anchor = chip ? -1 : Number(el.dataset.slot)
  const assigned = dayData().slots[anchor]
  const id = chip ? el.dataset.id : tool || assigned
  const touch = e.pointerType==='touch'
  drag = {el, anchor, id, source:chip?'chip':'cell', pointer:e.pointerId, touch, x:e.clientX, y:e.clientY}
  el.setPointerCapture(e.pointerId)
  if (touch && id) {
    const {x,y} = drag
    drag.timer = setTimeout(()=>beginPaint(x,y),HOLD_MS)
  }
}
function movedTooSoon(e) {
  return drag.touch && !drag.painting &&
    Math.hypot(e.clientX-drag.x,e.clientY-drag.y) >= TOUCH_SLOP
}
function pointerMove(e) {
  if (!drag || drag.pointer !== e.pointerId) return
  if (movedTooSoon(e)) return cancelDrag()
  const {clientX:x,clientY:y} = e
  if (!drag.touch && !drag.painting && Math.hypot(x-drag.x,y-drag.y) >= 6) {
    drag.moved = true
    beginPaint(x,y)
  }
  if (drag.painting) {
    preview(slotUnder(x,y))
    positionLabel(x,y)
  }
}
function cancelDrag() {
  if (!drag) return
  const {pointer, el, timer, painting} = drag
  drag = null
  clearTimeout(timer)
  if (el.hasPointerCapture(pointer)) el.releasePointerCapture(pointer)
  el.classList.remove('grabbed')
  document.body.classList.remove('dragging')
  $('drag-label').hidden = true
  if (painting) renderSlots()
  setHint()
}
function tapSlot(i) {
  if (tool) applyRange(i,i,tool)
  else openSlotPicker(i)
}
function pointerEnd(e) {
  if (!drag || e.pointerId !== drag.pointer) return
  if (movedTooSoon(e)) return cancelDrag()
  const {source,id,anchor,el,painting,moved,touch} = drag
  const end = slotUnder(e.clientX,e.clientY)
  const releasedHere = el.contains(document.elementFromPoint(e.clientX,e.clientY))
  cancelDrag()
  if (painting || (!touch && source==='chip' && end>=0)) {
    if (end<0) return
    if (source==='chip' || touch) chooseTool(null)
    applyRange(source==='chip'?end:anchor,end,id)
  } else if (!moved && releasedHere) tapped = el
}
for (const group of [$('tasks'),$('slots')]) {
  group.addEventListener('pointerdown',pointerStart)
  // Changing touch-action after pointerdown cannot stop a scroll already in progress.
  // Intercept native scrolling only during an intentional long-press drag.
  group.addEventListener('touchmove', e=>{
    if (!drag?.touch || !drag.painting) return
    if (!e.cancelable || e.touches.length!==1) return cancelDrag()
    e.preventDefault()
  },{passive:false})
  group.addEventListener('contextmenu',e=>e.preventDefault())
  group.addEventListener('lostpointercapture', e => {
    if (drag?.pointer === e.pointerId) cancelDrag()
  })
  group.addEventListener('click', e => {
    // Open the picker on click, after touchend, so a synthesized click cannot dismiss it.
    const el = e.target.closest('button')
    if (!el || (e.detail !== 0 && el !== tapped)) return
    tapped = null
    if (el.classList.contains('task')) {
      chooseTool(tool === el.dataset.id ? null : el.dataset.id)
      window.dayScenes?.preview(tool)
    } else tapSlot(Number(el.dataset.slot))
  })
}
document.addEventListener('pointermove',pointerMove)
document.addEventListener('pointerup',pointerEnd)
document.addEventListener('pointercancel',cancelDrag)
window.addEventListener('blur',cancelDrag)
document.addEventListener('visibilitychange',()=>{ if (document.hidden) cancelDrag() })
document.addEventListener('pointerdown',e => {
  if (e.pointerType==='touch' && !e.isPrimary) cancelDrag()
  if (tool && !e.target.closest('#tasks,#slots,.edit-tools')) chooseTool(null)
})
document.addEventListener('keydown',e => {
  if ($('planner').hidden || $('modal').open || e.target === $('note')) return
  if (e.key === 'Escape') {
    cancelDrag()
    chooseTool(null)
  }
  if (drag) return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='z') {
    e.preventDefault()
    $('undo').click()
  }
  if (e.target.classList.contains('slot')) {
    const i = Number(e.target.dataset.slot)
    if (e.key==='Delete' || e.key==='Backspace') {
      e.preventDefault()
      applyRange(i,i,REMOVE)
    }
    const columns = slotColumns()
    const diff = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key]
    if (diff) {
      e.preventDefault()
      cells[i+diff]?.focus()
    }
  }
})

// Small, native modal dialogs keep focus and Escape behavior consistent.
const modal = $('modal')
const body = $('modal-body')
function openDialog(title) {
  modal.classList.remove('theatre')
  $('modal-title').textContent = title
  body.replaceChildren()
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
$('close').onclick = () => modal.close()
modal.onclick = e => {
  const rect = modal.getBoundingClientRect()
  if (e.target === modal && (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom)) modal.close()
}
function openSlotPicker(index) {
  openDialog(time(index)+' – '+time(index+1))
  const picker = create('div','task-grid picker')
  const current = dayData().slots[index]
  for (const task of data.tasks) {
    const el = taskButton(task)
    el.classList.toggle('active',current===task.id)
    el.onclick = () => {
      applyRange(index,index,task.id)
      modal.close()
    }
    picker.append(el)
  }
  if (current) window.dayScenes?.slot(current,index)
  body.append(picker)
  if (current) body.append(button('清除这个时间格','btn danger',() => {
    applyRange(index,index,REMOVE)
    modal.close()
  }))
}
$('month-button').onclick = () => {
  openDialog('选择月份')
  const grid = create('div','year-list')
  const current = fromKey(selected).getMonth()
  for (let m=0; m<12; m++) {
    grid.append(button((m+1)+'月',m===current?'btn primary':'btn',()=>{
      modal.close()
      zoomToMonth(m)
    }))
  }
  body.append(grid)
}
$('holidays').onclick = () => {
  const year = fromKey(selected).getFullYear()
  openDialog(year + ' 年放假安排')
  for (const [name,month,start,end,makeup] of holidayPlans[year]) {
    const key = year + '-' + pad(month) + '-' + pad(start)
    const row = button('','holiday-row',()=>{
      modal.close()
      selectDate(key,false)
    })
    const span = month+'月'+start+'日' + (end>start?'至'+end+'日':'')
    const text = create('span','holiday-dates',span)
    if (makeup.length) text.append(create('small','',makeup.map(value=>value.split('-').map(Number).join('月')+'日').join('、')+'补班'))
    row.append(create('strong','',name),text,create('span','duration',(end-start+1)+' 天'))
    row.insertAdjacentHTML('beforeend',icon('right'))
    body.append(row)
  }
  body.append(create('p','description','依据国务院办公厅通知。点击假期可跳转至首日。'))
}
$('year-button').onclick = () => {
  openDialog('选择年份')
  const date = fromKey(selected)
  const base = date.getFullYear()
  const bar = create('div','modal-row')
  const grid = create('div','year-list')
  let start = Math.max(LIMITS[0],Math.min(base-5,LIMITS[1]-11))
  const previous = button('','icon-btn',()=>{start-=12; fill()})
  previous.innerHTML = icon('left')
  previous.setAttribute('aria-label','更早的年份')
  const next = button('','icon-btn',()=>{start+=12; fill()})
  next.innerHTML = icon('right')
  next.setAttribute('aria-label','更晚的年份')
  const range = create('strong')
  bar.append(previous,range,next)
  function fill() {
    previous.disabled = start <= LIMITS[0]
    next.disabled = start+11 >= LIMITS[1]
    range.textContent = start + ' – ' + (start+11)
    grid.replaceChildren()
    for (let year=start; year<start+12; year++) {
      const el = button(year,year===base?'btn primary':'btn',()=>{
        const month = date.getMonth()
        const d = Math.min(date.getDate(),daysIn(year,month))
        modal.close()
        selectDate(dateKey(new Date(year,month,d)),false)
      })
      el.disabled = !inRange(year)
      grid.append(el)
    }
  }
  fill()
  body.append(bar,grid)
  if (base!==2027) body.append(button('回到 2027 年','btn wide',()=>{
    modal.close()
    selectDate('2027-01-01',false)
  }))
}
$('instructions').onclick = () => {
  openDialog('使用说明')
  const steps = [
    ['zoomIn','切换视图','在日历上双指缩放，或点击“全年”和“单月”。点击年历中的月份标题可以直接放大，点击月历的月份可以快速跳转。'],
    ['calendar','查看日期','点击日期查看农历和当天安排。绿色表示已过，小圆点表示有记录。2026、2027 年按中国大陆放假安排标注“休”和“班”。'],
    ['shapes','安排半小时','每格 30 分钟。「09:00 起」表示 09:00–09:30。点击格子可查看完整时段并选择事务，也可以先选事务再点格子。'],
    ['clock','延长或修改','手机上直接滑动可滚动页面。长按事务或已安排的格子，看到描边后再拖动。鼠标可直接拖动。松手会覆盖预览范围内的安排，拖出网格则取消。用橡皮擦清除，或用撤销按钮恢复上一步。'],
    ['film','场景动画','顶部按今天的实际时间播放当前事务。点事务或安排时间格可短暂预览，点画面上的胶片按钮可放大、轮播或暂停。编辑事务可以指定动画。'],
    ['notebook','保存日志',localOnly ? '本地预览仅保存在当前浏览器中，请在设置中导出备份。' : '离线时会先保存在本机，联网并打开日格后自动同步。请在清除浏览器数据前确认已同步。点击顶部同步状态可手动同步或处理冲突。']
  ]
  for (const [glyph,title,content] of steps) {
    const row = create('div','instruction')
    row.innerHTML = icon(glyph)
    row.append(create('strong','',title),create('p','',content))
    body.append(row)
  }
}

function manageTasks() {
  openDialog('编辑事务')
  body.append(create('p','description','点击事务可以修改名称和颜色，改动会同步到所有日期。'))
  const list = create('div','task-grid picker')
  for (const task of data.tasks) {
    const el = taskButton(task)
    el.onclick = () => editTask(task)
    list.append(el)
  }
  const add = button('','btn wide',()=>editTask(null))
  add.innerHTML = icon('plus')+'添加事务'
  body.append(list,add)
}
$('manage').onclick = manageTasks

function editTask(task) {
  openDialog(task?'修改事务':'添加事务')
  const name = create('input','field')
  name.maxLength = 4
  name.placeholder = '事务名称，最多 4 个字'
  name.setAttribute('aria-label','事务名称')
  name.value = task?.name || ''
  let color = task?.color ?? data.tasks.length%palettes.length
  const scene = create('select','field')
  scene.setAttribute('aria-label','场景动画')
  for (const t of [...defaultTasks,{name:'湖边小屋',glyph:'star'}]) scene.append(new Option(t.name,t.glyph))
  scene.value = task?.glyph || 'star'
  const sceneRow = create('div','modal-row scene-choice')
  sceneRow.append(create('span','','场景动画'),scene)
  const colors = create('div','colors')
  const labels = ['珊瑚','蓝','黄','紫','橙','粉','青','绿','靛蓝','湖蓝']
  labels.forEach((label,i)=>{
    const el = button('','swatch',()=>{
      color = i
      for (const b of colors.children) b.setAttribute('aria-pressed',b===el)
    })
    paintColors(el,{color:i})
    el.setAttribute('aria-label',label+'色')
    el.setAttribute('aria-pressed',color===i)
    colors.append(el)
  })
  const msg = create('p','description error')
  const actions = create('div','modal-row actions')
  const commit = button('保存','btn primary',()=>{
    const value = name.value.trim()
    if (!value) { msg.textContent = '请填写事务名称'; name.focus(); return }
    if (data.tasks.some(t=>t.name===value && t!==task)) { msg.textContent = '已有同名事务'; return }
    if (task) Object.assign(task,{name:value,color,glyph:scene.value})
    else data.tasks.push({id:'t'+Date.now(),name:value,color,glyph:scene.value})
    update()
  })
  function update() {
    save()
    renderTasks()
    renderSlots()
    manageTasks()
  }
  name.onkeydown = e => { if (e.key==='Enter' && !e.isComposing) commit.click() }
  if (task && data.tasks.length>1) {
    const used = Object.values(data.days).some(day=>day.slots.includes(task.id))
    if (!used) {
      actions.append(button('删除','btn danger',()=>{
        data.tasks = data.tasks.filter(t=>t!==task)
        historyByDate.clear()
        update()
      }))
    } else msg.textContent = '该事务已有安排，清除对应安排后可以删除。'
  }
  actions.append(button('取消','btn',manageTasks),commit)
  body.append(name,colors,sceneRow,msg,actions)
  name.focus()
}
function exportData() {
  const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
  const link = create('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'DayGrid-' + today + '.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
async function readBackup(file) {
  try {
    const raw = JSON.parse(await file.text())
    if (!validate(raw)) throw Error()
    const payload = upgradePlanner(raw)
    if (!localOnly) return importBackup(payload)
    openDialog('恢复备份')
    body.append(create('p','description','备份包含 ' + Object.keys(payload.days).length + ' 天的记录和 ' + payload.tasks.length + ' 个事务。恢复将替换当前的全部记录，请先导出需要保留的数据。'))
    const actions = create('div','modal-row actions')
    actions.append(button('取消','btn',()=>modal.close()), button('确认替换','btn danger',()=>{
      const before = data
      data = payload
      locked = false
      if (!save()) {
        data = before
        body.append(create('p','error','保存失败，未替换当前记录。'))
        return
      }
      historyByDate.clear()
      renderTasks()
      renderCalendar()
      renderDay()
      modal.close()
      notify('已恢复备份')
    }))
    body.append(actions)
  } catch {
    $('backup-error').textContent = '无法读取，请选用由日格导出的 JSON 备份文件。'
  }
}
$('settings').onclick = () => {
  openDialog('设置与备份')
  const row = create('div','modal-row')
  const label = create('label','','每周开始于')
  label.htmlFor = 'start-week'
  const select = create('select','field')
  select.id = 'start-week'
  select.append(new Option('星期一','1'),new Option('星期日','0'))
  select.value = data.weekStart
  select.onchange = () => {
    data.weekStart = Number(select.value)
    save()
    renderCalendar()
  }
  row.append(label,select)
  const file = create('input')
  file.type = 'file'
  file.hidden = true
  file.accept = 'application/json,.json'
  file.onchange = () => { if (file.files[0]) readBackup(file.files[0]); file.value = '' }
  const error = create('p','description error')
  error.id = 'backup-error'
  if (!localOnly) return cloudSettings(row,file,error)
  body.append(row,create('hr'),create('strong','','本地数据'),
    create('p','description','全部日程和日志仅保存在当前浏览器。导出 JSON 备份后，可以在其他浏览器中恢复。'),
    button('导出全部备份','btn primary wide',exportData),file,button('从备份恢复','btn wide',()=>file.click()),error)
}

function drawPlanner() {
  const previous = tool
  historyByDate.clear()
  renderCalendar()
  renderTasks()
  if (previous===REMOVE || taskById(previous)) chooseTool(previous)
  renderDay()
}

function openPlanner() {
  $('auth-gate').hidden = true
  $('planner').hidden = false
  readView()
  drawPlanner()
}

if (localOnly) {
  readData()
  openPlanner()
  $('save-status').onclick = ()=>$('settings').click()
  window.addEventListener('storage',e=>{
    if (e.key!==DB_KEY || !e.newValue || !saved) return
    try {
      const updated = JSON.parse(e.newValue)
      if (!validate(updated)) return
      cancelDrag()
      data = upgradePlanner(updated)
      if (modal.open) modal.close()
      drawPlanner()
    } catch { /* Ignore unrecognized data from another tab. */ }
  })
} else if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(error => {
    console.warn('离线缓存不可用', error)
  })
}
