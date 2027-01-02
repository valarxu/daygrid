'use strict'

const CLOUD_KEY = 'daygrid.cloud.v2'
const copyState = value => JSON.parse(JSON.stringify(value))
const visibleState = cache => cache.draft || cache.base
let cache = null
let lastStored = null
let pendingTimer, activeRequest
let connection = ''
let composing = false
let signingOut = false

async function api(path, method='GET', payload) {
  const controller = new AbortController()
  const timer = setTimeout(()=>controller.abort(),12000)
  try {
    const headers = {}
    let content
    if (payload) {
      headers['Content-Type'] = 'application/json'
      content = JSON.stringify(payload)
      if (content.length>280000 && typeof CompressionStream!=='undefined') {
        const stream = new Blob([content]).stream().pipeThrough(new CompressionStream('gzip'))
        content = await new Response(stream).blob()
        headers['Content-Encoding'] = 'gzip'
      }
    }
    const response = await fetch('/api/'+path,{method,headers,body:content,credentials:'same-origin',cache:'no-store',signal:controller.signal})
    if (response.status===204) return null
    if (!response.ok && response.status!==409) throw Object.assign(Error(),{status:response.status})
    const result = await response.json()
    if (response.status===409) result.conflict = true
    return result
  } finally { clearTimeout(timer) }
}

function syncLabel() {
  if (!saved) return '本机未保存'
  if (cache.conflicts.length) return cache.conflicts.length+' 项冲突'
  if (!navigator.onLine || connection==='offline') return cache.draft?'离线已保存':'离线模式'
  if (connection) return connection
  if (cache.draft) return '待同步'
  return '已同步'
}
function showSync() {
  if (!cache) return
  const status = $('save-status')
  const label = syncLabel()
  status.classList.toggle('failed', !saved || !!connection && connection!=='offline')
  status.classList.toggle('pending', !!cache.draft || !navigator.onLine || connection==='offline')
  status.classList.toggle('conflict', !!cache.conflicts.length)
  status.title = cache.conflicts.length ? '查看并处理冲突' : '点击立即同步'
  if (status.textContent!==label) {
    status.innerHTML = icon(label==='已同步'?'checkCircle':'help')
    status.append(create('span','',label))
  }
  if ($('account-status')) $('account-status').textContent = label
}

function parseCache(raw) {
  if (!raw) return null
  const value = JSON.parse(raw)
  if (!Number.isSafeInteger(value.revision) || !Number.isFinite(value.expires) ||
      !Array.isArray(value.conflicts) || !validate(value.base) || (value.draft && !validate(value.draft))) throw Error()
  value.base = upgradePlanner(value.base)
  if (value.draft) value.draft = upgradePlanner(value.draft)
  return value
}

// Persist the base, any pending edits and unresolved alternatives together.
// The UI edits a separate copy so an in-flight upload never consumes new edits.
function persist() {
  try {
    const value = JSON.stringify(cache)
    if (value!==lastStored) localStorage.setItem(CLOUD_KEY,value)
    lastStored = value
    saved = true
  } catch {
    saved = false
    notify('本机存储空间不足，请在设置中导出备份')
  }
  showSync()
  return saved
}

function addAlternatives(list) {
  for (const item of list) {
    if (!cache.conflicts.some(old=>sameValue(old,item))) cache.conflicts.push(item)
  }
}
function setDraft(next) {
  cache.draft = sameValue(next,cache.base) ? null : copyState(next)
}
function mergeDraft(base,local,current) {
  const result = mergePlanner(base,local,current)
  addAlternatives(result.conflicts)
  setDraft(result.state)
}
function receive(remote) {
  if (!Number.isSafeInteger(remote.revision) || remote.revision<0 ||
      !(remote.state===null && remote.revision===0 || validate(remote.state))) throw Error('Bad state')
  const current = remote.state ? upgradePlanner(remote.state) : pristine()
  const before = cache.base
  cache.base = current
  cache.revision = remote.revision
  if (remote.expires) cache.expires = remote.expires
  if (cache.draft) mergeDraft(before,cache.draft,current)
  if (!cache.draft && remote.state && remote.state.version!==current.version) cache.draft = copyState(current)
}
function redrawIfChanged() {
  if (!sameValue(data,visibleState(cache))) {
    cancelDrag()
    data = copyState(visibleState(cache))
    drawPlanner()
  }
}
function migrate() {
  const raw = localStorage.getItem(DB_KEY)
  if (!raw) return false
  try {
    const original = JSON.parse(raw)
    if (!validate(original)) throw Error()
    mergeDraft(pristine(),upgradePlanner(original),visibleState(cache))
    return true
  } catch {
    notify('旧数据格式异常，已保留原文件，请检查本地备份')
    return false
  }
}

function lockPlanner(message) {
  clearTimeout(pendingTimer)
  if (cache) {
    cache.expires = 0
    persist()
  }
  cache = null
  cancelDrag()
  if (modal.open) modal.close()
  body.replaceChildren()
  data = pristine()
  drawPlanner()
  $('planner').hidden = true
  $('auth-gate').hidden = false
  $('password').value = ''
  $('login-error').textContent = message
  $('sign-in').disabled = false
}
function needLogin() {
  lockPlanner('登录已过期，请重新登录。未同步的修改会保留在本机。')
}
function unlock(remote) {
  lastStored = localStorage.getItem(CLOUD_KEY)
  cache = parseCache(lastStored)
  if (remote) {
    cache ||= {base:pristine(),draft:null,conflicts:[],revision:0,expires:0}
    receive(remote)
    connection = ''
    const imported = migrate()
    if (persist() && imported) {
      localStorage.removeItem(DB_KEY)
      notify(cache.conflicts.length?'旧记录已合并，点击顶部查看冲突':'已合并本机旧记录')
    }
  } else {
    if (!cache || cache.expires<=Date.now()) return needLogin()
    connection = 'offline'
  }
  data = copyState(visibleState(cache))
  openPlanner()
  showSync()
  if (cache.draft) scheduleSync(0)
}

// Another tab on this device shares the same queue. Rebase a simultaneous
// keystroke on its newest copy before storing anything.
function readOtherTab(editing=false) {
  const raw = localStorage.getItem(CLOUD_KEY)
  if (raw===lastStored) return false
  const next = parseCache(raw)
  const previous = cache
  lastStored = raw
  cache = next
  if (!next || next.expires<=Date.now()) {
    if (editing && next) {
      mergeDraft(visibleState(previous),data,visibleState(next))
      persist()
    }
    needLogin()
    return true
  }
  if (editing) mergeDraft(visibleState(previous),data,visibleState(next))
  redrawIfChanged()
  showSync()
  return true
}
function saveCloudEdit() {
  if (!cache) return false
  if (!readOtherTab(true)) setDraft(data)
  if (!cache) return false
  scheduleSync()
  return persist()
}
function scheduleSync(delay=450) {
  clearTimeout(pendingTimer)
  pendingTimer = setTimeout(syncNow,delay)
}
const busyEditing = () => drag || composing || modal.open
async function exchange() {
  // Compare-and-swap on the server prevents a stale whole-plan overwrite.
  for (let attempt=0;attempt<4;attempt++) {
    readOtherTab()
    if (!cache || signingOut) return
    if (cache.expires<=Date.now()) return needLogin()
    const {revision,draft} = cache
    if (!draft && busyEditing()) return
    const response = draft ? await api('state','PUT',{revision,state:draft})
      : await api('state?since='+revision)
    if (!cache || readOtherTab() || cache.revision!==revision) return
    connection = ''
    if (!response) return showSync()
    if (draft && !response.conflict) {
      cache.base = draft
      cache.revision = response.revision
      setDraft(data)
      persist()
      return
    }
    if (busyEditing()) return
    receive(response)
    persist()
    redrawIfChanged()
    if (!cache.draft) return
  }
}

function syncNow() {
  clearTimeout(pendingTimer)
  if (!cache || signingOut) return
  if (cache.expires<=Date.now()) return needLogin()
  if (!navigator.onLine) { connection='offline'; showSync(); return }
  if (activeRequest) return activeRequest
  activeRequest = exchange().catch(error=>{
    if (!cache) return
    if (error.status===401) return needLogin()
    connection = error.status===413?'数据过大':error.status || error instanceof SyntaxError?'同步失败':'offline'
    showSync()
  }).finally(()=>{
    activeRequest = null
    if (cache?.draft && !connection && !busyEditing()) scheduleSync(600)
  })
  return activeRequest
}
function manualSync() {
  if (modal.open) modal.close()
  Promise.resolve(syncNow()).then(()=>{
    if (cache) notify(syncLabel())
  })
}

function importBackup(payload) {
  openDialog('合并备份')
  body.append(create('p','description','备份包含 '+Object.keys(payload.days).length+' 天记录和 '+payload.tasks.length+' 个事务。会保留现有记录，有冲突时由你选择。'))
  const actions = create('div','modal-row actions')
  actions.append(button('取消','btn',()=>modal.close()),button('确认合并','btn primary',()=>{
    readOtherTab()
    if (!cache) return
    const previous = copyState(cache)
    mergeDraft(pristine(),payload,data)
    if (!persist()) {
      cache = previous
      persist()
      body.append(create('p','description error','合并失败，请检查本机剩余空间。'))
      return
    }
    redrawIfChanged()
    modal.close()
    if (cache.conflicts.length) reviewConflicts()
    else notify('已合并备份')
    scheduleSync(0)
  }))
  body.append(actions)
}

function reviewConflicts() {
  if (!cache) return
  const entry = cache.conflicts[0]
  if (!entry) {
    if (modal.open) modal.close()
    notify('冲突已处理')
    return
  }
  openDialog('处理冲突 · 剩余 '+cache.conflicts.length+' 项')
  const {kind,date,i,id,local} = entry
  const day = data.days[date] || blankDay()
  const taskLabel = t=>t ? t.name+'（色号 '+(t.color+1)+'）' : '已删除'
  const description = {
    note:()=>[date+' 日志',day.note,local],
    slot:()=>[date+' · '+time(i)+' – '+time(i+1),taskById(day.slots[i])?.name,entry.task?.name],
    task:()=>['事务设置',taskLabel(taskById(id)),taskLabel(local)],
    weekStart:()=>['每周开始于',weekdays[data.weekStart],weekdays[local]]
  }[kind]()
  body.append(create('strong','',description[0]))
  for (const [n,label] of ['当前版本','本机或备份版本'].entries()) {
    body.append(create('p','description',label),create('div','version-value',description[n+1] || '（空）'))
  }
  function decide(choice) {
    if (readOtherTab() || cache.conflicts[0]!==entry) return reviewConflicts()
    const result = copyState(data)
    if (choice!=='current' && !applyChoice(result,entry,choice==='both')) return notify('该事务仍在使用，无法删除')
    cache.conflicts.shift()
    setDraft(result)
    persist()
    redrawIfChanged()
    reviewConflicts()
    scheduleSync()
  }
  const actions = create('div','sync-actions')
  actions.append(button('保留当前','btn',()=>decide('current')),button('保留本机','btn',()=>decide('local')))
  if (kind==='note' && day.note && local) actions.append(button('合并两篇','btn primary',()=>decide('both')))
  body.append(actions)
}

function changePassword() {
  openDialog('修改密码')
  const form = create('form','change-password')
  form.method = 'post'
  const fields = ['当前密码','新密码（至少 12 位）','确认新密码'].map((title,i)=>{
    const field = create('input','field')
    field.type = 'password'
    field.id = 'pwd-'+i
    field.autocomplete = i?'new-password':'current-password'
    field.required = true
    field.minLength = i?12:1
    field.maxLength = 512
    const label = create('label','',title)
    label.htmlFor = field.id
    form.append(label,field)
    return field
  })
  const error = create('p','description error')
  const submit = button('确认修改','btn primary wide')
  submit.type = 'submit'
  form.append(create('p','description','修改后，其他设备下次联网时需要重新登录。'),error,submit)
  form.onsubmit = async e=>{
    e.preventDefault()
    const [password,replacement,again] = fields.map(input=>input.value)
    if (replacement!==again) { error.textContent='两次输入的新密码不一致'; return }
    submit.disabled = true
    try {
      const result = await api('password','POST',{password,replacement})
      readOtherTab()
      if (!cache) return
      cache.expires = result.expires
      persist()
      form.reset()
      modal.close()
      notify('密码已修改')
    } catch (err) {
      error.textContent = err.status===401?'当前密码有误或登录已过期':err.status===429?'尝试过多，请稍后再试':'修改失败，请检查网络'
    } finally { submit.disabled = false }
  }
  body.append(form)
}

async function signOut() {
  if (signingOut) return
  await activeRequest
  readOtherTab()
  if (!cache) return
  if (cache.conflicts.length) return reviewConflicts()
  if (cache.draft || !saved) return notify('请先联网并完成同步，再退出登录')
  signingOut = true
  modal.inert = true
  try {
    await api('logout','POST',{})
    readOtherTab()
    if (cache && !cache.draft && !cache.conflicts.length) {
      localStorage.removeItem(CLOUD_KEY)
      localStorage.removeItem(VIEW_KEY)
      cache = null
    }
    lockPlanner('')
  } catch { notify('退出失败，请联网后重试') }
  finally { modal.inert = false; signingOut = false }
}

function cloudSettings(row,file,error) {
  const account = create('div','modal-row')
  const status = create('span','',syncLabel())
  status.id = 'account-status'
  account.append(create('strong','','账号 · admin'),status)
  body.append(account,create('p','description','日程、事务和日志自动同步。离线时先保存在本机。退出登录会移除此设备的离线副本。'))
  if (cache.conflicts.length) body.append(button('处理同步冲突','btn wide',reviewConflicts))
  const actions = create('div','sync-actions')
  actions.append(button('立即同步','btn',manualSync),button('修改密码','btn',changePassword),button('退出登录','btn danger',signOut))
  body.append(actions,create('hr'),row,create('hr'),create('strong','','备份与迁移'),
    create('p','description','在其他网址或浏览器中导出的日格 JSON 文件也可以合并。备份包含日程和日志，请妥善保管。'),
    button('导出全部备份','btn primary wide',exportData),file,button('合并旧备份','btn wide',()=>file.click()),error)
}

function initLogin() {
  $('login-art').getContext('2d').drawImage($('landscape'),0,0)
  $('reveal').onclick = ()=>{
    const hidden = $('password').type==='password'
    $('password').type = hidden?'text':'password'
    $('reveal').textContent = hidden?'隐藏':'显示'
  }
  $('login').onsubmit = async e=>{
    e.preventDefault()
    if ($('sign-in').disabled) return
    $('login-error').textContent = ''
    $('sign-in').disabled = true
    $('sign-in').textContent = '登录中…'
    try {
      const result = await api('login','POST',{username:$('username').value.trim(),password:$('password').value})
      $('password').value = ''
      $('password').type = 'password'
      $('reveal').textContent = '显示'
      unlock(result)
    } catch (err) {
      $('login-error').textContent = err.status===401?'用户名或密码错误':err.status===429?'尝试过多，请 10 分钟后重试':
        err.status===503?'账号尚未初始化':err instanceof TypeError || err.name==='AbortError'?'登录需要联网，请检查网络':'登录失败，请检查网站存储权限和服务状态'
    } finally {
      $('sign-in').textContent = '登录'
      $('sign-in').disabled = false
    }
  }
  $('note').addEventListener('compositionstart',()=>{composing=true})
  $('note').addEventListener('compositionend',()=>{composing=false})
  $('save-status').onclick = ()=>cache.conflicts.length ? reviewConflicts() : manualSync()
  modal.addEventListener('close',()=>{
    if (modal.open) return
    body.querySelector('.change-password')?.reset()
    if (cache) scheduleSync(100)
  })
  window.addEventListener('storage',event=>{
    if (event.key!==CLOUD_KEY && event.key!==null) return
    if (!cache) return
    if (modal.open) modal.close()
    readOtherTab()
    if (cache?.draft) scheduleSync()
  })
  window.addEventListener('offline',()=>{connection='offline';showSync()})
  window.addEventListener('online',()=>syncNow())
  window.addEventListener('focus',()=>syncNow())
  window.addEventListener('pageshow',e=>{if (e.persisted) syncNow()})
  document.addEventListener('visibilitychange',()=>{if (!document.hidden || cache?.draft) syncNow()})
  setInterval(()=>{if (!document.hidden) syncNow()},6000)
}
async function startSync() {
  initLogin()
  try {
    if (localStorage.getItem(DB_KEY)) $('login-hint').textContent = '检测到旧记录，登录后将自动合并到云端'
    if (!navigator.onLine) throw new TypeError()
    const result = await api('state')
    unlock(result)
  } catch (err) {
    if (err.status===401) {
      lastStored = localStorage.getItem(CLOUD_KEY)
      cache = parseCache(lastStored)
      if (cache) needLogin()
    } else {
      try {
        const offline = parseCache(localStorage.getItem(CLOUD_KEY))
        if (offline && offline.expires>Date.now()) unlock(null)
        else $('login-error').textContent = '请联网后登录日格'
      } catch { $('login-error').textContent='无法读取离线副本，请保留网站数据并检查存储权限' }
    }
  } finally { $('sign-in').disabled = false }
}
if (!localOnly) startSync()
