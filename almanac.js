'use strict'

// Official mainland China holiday periods and compensating workdays.
// Only listed years receive 休/班 badges. Ordinary festivals never imply time off.
const holidayPlans = {
  // https://www.beijing.gov.cn/fuwu/bmfw/sy/jrts/202511/t20251104_4258838.html
  2026: [
    ['元旦',1,1,3,['01-04']], ['春节',2,15,23,['02-14','02-28']],
    ['清明节',4,4,6,[]], ['劳动节',5,1,5,['05-09']], ['端午节',6,19,21,[]],
    ['中秋节',9,25,27,[]], ['国庆节',10,1,7,['09-20','10-10']]
  ],
  // https://chinajob.mohrss.gov.cn/h5/c/2026-11-09/635850.shtml
  2027: [
    ['元旦',1,1,3,[]], ['春节',2,5,13,['01-31','02-14']],
    ['清明节',4,3,5,[]], ['劳动节',5,1,5,['05-08']], ['端午节',6,9,9,[]],
    ['中秋节',9,15,15,[]], ['国庆节',10,1,7,['09-26','10-09']]
  ]
}
const holidayDates = new Map()
for (const [year,plans] of Object.entries(holidayPlans)) {
  for (const [name,month,start,end,makeup] of plans) {
    for (let d=start; d<=end; d++) {
      const date = [year, String(month).padStart(2,'0'), String(d).padStart(2,'0')].join('-')
      holidayDates.set(date, {kind:'rest', name})
    }
    for (const key of makeup) holidayDates.set(year+'-'+key, {kind:'workday', name})
  }
}
const lunarMonths = '正 二 三 四 五 六 七 八 九 十 冬 腊'.split(' ')
const lunarDays = ('初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十 ' +
  '廿一 廿二 廿三 廿四 廿五 廿六 廿七 廿八 廿九 三十').split(' ')
const terms = '小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至'.split(' ')
const traditional = {
  '1-1':'春节','1-15':'元宵节','2-2':'龙抬头','5-5':'端午节','7-7':'七夕',
  '7-15':'中元节','8-15':'中秋节','9-9':'重阳节','12-8':'腊八节'
}
const festivals = {
  '01-01':'元旦','02-14':'情人节','03-08':'妇女节','03-12':'植树节','05-01':'劳动节',
  '05-04':'青年节','06-01':'儿童节','07-01':'建党节','08-01':'建军节','09-10':'教师节',
  '10-01':'国庆节','12-25':'圣诞节'
}

// Use UTC midnight for date arithmetic so traveling and DST cannot shift lunar dates.
function almanac(key) {
  const [year,month,day] = key.split('-').map(Number)
  const [start,leap,lengths] = lunarYears[key < lunarYears[year][0] ? year-1 : year]
  let offset = (Date.parse(key)-Date.parse(start))/86400000
  let index = 0
  while (offset >= lengths[index]) offset -= lengths[index++]
  const extra = leap !== 0 && index === leap
  const lunarMonth = index + (leap && index >= leap ? 0 : 1)
  const monthName = (extra ? '闰' : '') + lunarMonths[lunarMonth-1] + '月'
  const lunarDate = monthName + lunarDays[offset]
  const eve = index===lengths.length-1 && offset===lengths[index]-1
  const lunarEvent = eve ? '除夕' : !extra && traditional[lunarMonth + '-' + (offset+1)]
  const solarIndex = (month-1)*2 + (day>15 ? 1 : 0)
  const term = lunarYears[year][3][solarIndex]===day ? terms[solarIndex] : ''
  const events = [lunarEvent,festivals[key.slice(5)],term==='清明'?'清明节':term].filter(Boolean)
  const holiday = holidayDates.get(key)
  const status = holiday?.kind === 'workday' ? '调休上班' : holiday ? '放假' : ''
  const details = ['农历' + lunarDate, ...events]
  if (holiday) details.push((events.includes(holiday.name) ? '' : holiday.name) + status)
  return {
    lunarDate, shortDate:offset===0 ? monthName : lunarDays[offset], events, term,
    kind:holiday?.kind, holiday:holiday?.name, details:details.join(' · ')
  }
}
