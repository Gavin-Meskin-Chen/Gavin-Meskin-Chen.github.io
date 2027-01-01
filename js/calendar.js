// 年份和月份在两个侧栏里都有实例，翻页只更新点击所在的卡片。
Object.assign(ctrl, {
  card_archive_calendar_prev (event) {
    ctrl.moveArchiveCalendar(event, 1)
  },

  card_archive_calendar_next (event) {
    ctrl.moveArchiveCalendar(event, -1)
  },

  moveArchiveCalendar (event, step) {
    const card = event.target.closest('.card-archive-calendar')
    if (!card) return
    const years = card.querySelector('.card-archive-calendar-years')
    const pages = card.querySelector('.card-archive-calendar-pages')
    const last = years.childElementCount - 1
    if (last < 1) return

    const index = Math.max(0, Math.min(last, Number(card.dataset.offset || 0) + step))
    const width = card.closest('#sidebar-menus') ? 270 : 298
    card.dataset.offset = index
    years.style.transform = 'translateX(' + 100 * index + 'px)'
    pages.style.transform = 'translateX(' + width * index + 'px)'
    card.querySelector('.card-archive-calendar-left').classList.toggle('no-event', index === last)
    card.querySelector('.card-archive-calendar-right').classList.toggle('no-event', index === 0)
  },

  refreshCalendar () {
    const calendar = document.getElementById('card-widget-calendar')
    const schedule = document.getElementById('card-widget-schedule')
    const note = document.querySelector('.card-widget.card-announcement')
    if (!calendar && !schedule && !note) return

    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()
    const day = now.getDate()
    const weekday = now.getDay()
    const mondayBased = weekday || 7
    const days = new Date(year, month + 1, 0).getDate()
    // 用当地年月日计算日序，避免时刻和夏令时影响天数。
    const dayMs = 86400000
    const today = Date.UTC(year, month, day)
    const yearStart = Date.UTC(year, 0, 1)
    const dayOfYear = (today - yearStart) / dayMs + 1
    const lunar = typeof chineseLunar !== 'undefined' && chineseLunar.solarToLunar(new Date(year, month, day))
    const lunarDay = lunar && chineseLunar.format(lunar, 'd')

    if (calendar) {
      const offset = new Date(year, month, 1).getDay()
      const rows = Math.ceil((offset + days) / 7)
      const date = calendar.querySelector('#calendar-date')
      date.style.fontSize = ({ 4: 36, 5: 48, 6: 64 })[rows] + 'px'
      date.textContent = String(day).padStart(2, '0')

      const grid = document.createDocumentFragment()
      for (let r = 0; r < rows; r++) {
        const row = document.createElement('div')
        row.className = 'calendar-r' + r
        for (let d = 0; d < 7; d++) {
          const cell = document.createElement('div')
          const label = document.createElement('a')
          const number = r * 7 + d - offset + 1
          cell.className = 'calendar-d' + d
          if (number >= 1 && number <= days) label.textContent = number
          if (number === day) label.className = 'now'
          cell.appendChild(label)
          row.appendChild(cell)
        }
        grid.appendChild(row)
      }
      const monthGrid = calendar.querySelector('#calendar-main')
      monthGrid.replaceChildren(monthGrid.querySelector('.calendar-rh'), grid)

      // ISO 8601 按本周四确定所属年份，该年的第一个周四在第 1 周。
      const thursday = new Date(today + (4 - mondayBased) * dayMs)
      const isoYearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1)
      const week = Math.floor((thursday - isoYearStart) / (7 * dayMs)) + 1
      calendar.querySelector('#calendar-week').textContent = '第' + week + '周\u00a0周' + '日一二三四五六'[weekday]
      calendar.querySelector('#calendar-solar').textContent = year + '年' + (month + 1) + '月\u00a0第' + dayOfYear + '天'

      if (lunar) {
        const zodiac = chineseLunar.format(lunar, 'A')
        const stem = chineseLunar.format(lunar, 'T').slice(0, -1)
        calendar.querySelector('#calendar-lunar').textContent = stem + zodiac + '年\u00a0' + chineseLunar.format(lunar, 'M') + lunarDay
        const festival = chineseLunar.lunarToSolar(lunar.year + 1, 1, 1)
        if (schedule) {
          schedule.querySelector('#schedule-title').textContent = '距离春节'
          schedule.querySelector('#schedule-days').textContent = Math.ceil((festival - now) / dayMs)
          schedule.querySelector('#schedule-date').textContent = festival.toLocaleDateString('sv-SE')
        }
      }
    }

    if (schedule) {
      const part = now.getHours() / 24
      const yearDays = (Date.UTC(year + 1, 0, 1) - yearStart) / dayMs
      const elapsed = dayOfYear - 1 + part
      const progress = (name, row, value, fraction, remaining) => {
        schedule.querySelector('#pBar_' + name).value = value
        schedule.querySelector('#p_span_' + name).textContent = (fraction * 100).toFixed(2) + '%'
        const line = schedule.querySelector('.schedule-r' + row + ' .schedule-d1 .aside-span2')
        line.innerHTML = '还剩<a> ' + remaining + ' </a>天'
      }
      schedule.querySelector('#pBar_year').max = yearDays
      schedule.querySelector('#pBar_month').max = days
      progress('year', 0, elapsed, elapsed / yearDays, yearDays - dayOfYear)
      progress('month', 1, day, (day - 1 + part) / days, days - day)
      progress('week', 2, mondayBased - 1 + part, (mondayBased - 1 + part) / 7, 7 - mondayBased)
    }

    if (note) {
      let message = ''
      if (day === days) message = '今天月末，做好总结'
      else if (day === 1) message = '今天月初，做好规划'
      else if (lunarDay === '十六') message = '今晚月圆'
      note.style.display = message ? '' : 'none'
      if (message) note.querySelector('.announcement_content').innerHTML = '<p align="center">' + message + '</p>'
    }
  },

  startSiteClock () {
    // PJAX 会替换页脚，定时器只创建一次，每次取当前节点。
    const started = new Date(2023, 0, 4, 20, 53, 58)
    const pad = n => String(n).padStart(2, '0')
    window.setInterval(() => {
      const target = document.getElementById('count-time')
      if (!target) return
      const seconds = Math.round((Date.now() - started.getTime()) / 1000)
      const days = Math.floor(seconds / 86400)
      const hours = pad(Math.floor(seconds / 3600) % 24)
      const minutes = pad(Math.floor(seconds / 60) % 60)
      target.innerHTML = '<div>参星阁历 ' + Math.floor(days / 365) + ' 年 ' + days % 365 + ' 天 ' +
        hours + ' 小时 ' + minutes + ' 分 ' + pad(seconds % 60) + ' 秒</div>'
    }, 1000)
  }
})
