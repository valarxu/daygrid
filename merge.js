'use strict'

// The base is the last server revision seen by this device. A concurrent
// edit of the same field stays available locally for an explicit decision.
const sameValue = (a,b) => a===b || JSON.stringify(a)===JSON.stringify(b)
const blankDay = () => ({note:'',slots:Array(48).fill(null)})
function mergePlanner(base, local, current) {
  const conflicts = []
  function pick(before, mine, theirs, meta) {
    if (sameValue(mine,theirs) || sameValue(mine,before)) return theirs
    if (sameValue(theirs,before)) return mine
    conflicts.push({...meta, local:mine})
    return theirs
  }
  const days = {}
  const used = new Set()
  const dates = new Set([...Object.keys(current.days), ...Object.keys(local.days)])
  for (const date of dates) {
    const a = base.days[date] || blankDay()
    const b = local.days[date] || blankDay()
    const c = current.days[date] || blankDay()
    const note = pick(a.note,b.note,c.note,{kind:'note',date})
    const slots = a.slots.map((id,i)=>{
      const old = local.tasks.find(t=>t.id===b.slots[i])
      const result = pick(id,b.slots[i],c.slots[i],{kind:'slot',date,i,task:old})
      if (result) used.add(result)
      return result
    })
    if (note || slots.some(Boolean)) days[date] = {note,slots}
  }
  const index = state => new Map(state.tasks.map(t=>[t.id,t]))
  const [a,b,c] = [base,local,current].map(index)
  const tasks = []
  for (const id of new Set([...c.keys(), ...b.keys()])) {
    const task = pick(a.get(id)||null,b.get(id)||null,c.get(id)||null,{kind:'task',id})
    // A device may have scheduled a task another device just removed.
    if (task || used.has(id)) tasks.push(task || c.get(id) || b.get(id))
  }
  if (!tasks.length) tasks.push(current.tasks[0])
  const weekStart = pick(base.weekStart,local.weekStart,current.weekStart,{kind:'weekStart'})
  return {state:{version:1,weekStart,tasks,days}, conflicts}
}

function applyChoice(state, conflict, combine=false) {
  const {kind,date,i,id,task,local} = conflict
  if (kind==='task') {
    if (!local && (state.tasks.length===1 || Object.values(state.days).some(d=>d.slots.includes(id)))) return false
    const idx = state.tasks.findIndex(t=>t.id===id)
    if (idx>=0) state.tasks.splice(idx,1,...(local?[local]:[]))
    else if (local) state.tasks.push(local)
  } else if (kind==='weekStart') state.weekStart = local
  else {
    const day = state.days[date] || blankDay()
    if (kind==='note') day.note = combine ? [day.note,local].filter(Boolean).join('\n\n') : local
    else {
      if (task && !state.tasks.some(t=>t.id===task.id)) state.tasks.push(task)
      day.slots[i] = local
    }
    if (day.note || day.slots.some(Boolean)) state.days[date] = day
    else delete state.days[date]
  }
  return true
}

if (typeof module!=='undefined') module.exports = {mergePlanner,applyChoice,blankDay}
