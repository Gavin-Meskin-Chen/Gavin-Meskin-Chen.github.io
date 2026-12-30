// 控制中心与工具窗口共用滚动偏好。站内跳转只替换页面，不重绑常驻按钮。
Object.assign(ctrl, {
  lockPageScroll () {
    if (!document.querySelector('#set-switch-scroll input').checked || localStorage.getItem('scroll_state') === 'false') {
      document.body.style.overflow = 'hidden'
    }
  },

  showConsole () {
    document.getElementById('console-music-item-main').classList.add('item-show')
    document.getElementById('console').classList.add('show')
    ctrl.lockPageScroll()
    ctrl.initConsoleState()
  },

  hideConsole () {
    document.querySelectorAll('#console .item-show').forEach(item => item.classList.remove('item-show'))
    document.getElementById('console').classList.remove('show')
    document.body.style.overflow = ''
  },

  consoleBackBtn () {
    const visible = document.querySelectorAll('#console .item-show')
    const top = visible[visible.length - 1]
    if (!top) return
    if (visible.length > 1) {
      top.classList.remove('item-show')
    } else if (top.id === 'console-music-item-main') {
      ctrl.hideConsole()
    } else if (top.id === 'console-music-item-list' || top.id === 'console-songsheet-item-list') {
      top.classList.remove('item-show')
      const previous = top.id === 'console-music-item-list' ? 'console-music-item-main' : 'console-music-item-list'
      document.getElementById(previous).classList.add('item-show')
    }
  },

  initConsoleState () {
    const lyrics = document.querySelector('.global-music .aplayer-lrc')
    document.getElementById('lrcItem').classList.toggle('on', !!lyrics && !lyrics.classList.contains('aplayer-lrc-hide'))
    document.getElementById('asideItem').classList.toggle('on', saveToLocal.get('aside-status') === 'hide')
    const mode = saveToLocal.get('theme') || document.documentElement.dataset.theme
    document.querySelector('#set-theme-' + mode + ' input').checked = true
    ctrl.getMusicInfo()
    ctrl.refreshVolume()
  },

  applyMode (mode, manual = true, notify = true) {
    const dark = mode === 'dark'
    if (dark) activateDarkMode()
    else activateLightMode()
    document.querySelector('#set-theme-' + mode + ' input').checked = true
    saveToLocal.set('theme', mode, 2)
    if (!manual) return
    if (GLOBAL_CONFIG.Snackbar) {
      btf.snackbarShow(dark ? GLOBAL_CONFIG.Snackbar.day_to_night : GLOBAL_CONFIG.Snackbar.night_to_day)
    }
    if (typeof utterancesTheme === 'function') utterancesTheme()
    if (typeof changeGiscusTheme === 'function') changeGiscusTheme()
    if (typeof FB === 'object' && window.loadFBComment) window.loadFBComment()
    if (typeof runMermaid === 'function') window.runMermaid()
    if (notify) tools.notify(dark ? '已切换至深色模式' : '已切换至浅色模式')
  },

  GlobalTheme (event) {
    ctrl.applyMode(event.matches ? 'dark' : 'light', false)
  },

  switchDarkMode (notify = true) {
    ctrl.applyMode(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true, notify)
  },

  hideAsideBtn (notify = true) {
    const hidden = document.documentElement.classList.toggle('hide-aside')
    saveToLocal.set('aside-status', hidden ? 'hide' : 'show', 2)
    document.getElementById('asideItem').classList.toggle('on', hidden)
    if (notify) tools.notify(hidden ? '侧边栏已隐藏' : '侧边栏已启用')
  },

  changeThemeColor (index, notify = false) {
    const colors = [['0,100,255', '0,150,255'], ['129,78,250', '0,234,208'], ['66,90,239', '255,190,0']]
    const pair = colors[index - 1]
    if (!pair) return
    document.querySelector('.setting-right .checked')?.classList.remove('checked')
    document.querySelector('.setting-right .theme-color-' + index).classList.add('checked')
    document.documentElement.style.setProperty('--gavin-theme-color-light', pair[0])
    document.documentElement.style.setProperty('--gavin-theme-color-dark', pair[1])
    localStorage.setItem('theme-color', index)
    if (notify) tools.notify('主题色已刷新')
  },

  asideContentDirection (direction, notify = false) {
    const html = document.documentElement
    const right = direction ? direction === 'right' : !html.classList.contains('aside-right')
    html.classList.toggle('aside-right', right)
    const select = document.getElementById('set-aside-direction')
    select.querySelector('.label-active').style.left = right ? '48px' : '3px'
    select.querySelector('.right').classList.toggle('active', right)
    select.querySelector('.left').classList.toggle('active', !right)
    localStorage.setItem('aside-direction', right ? 'right' : 'left')
    if (notify) tools.notify(right ? '侧边栏已靠右' : '侧边栏已靠左')
  },

  settingsOpen () {
    alert('开发中...敬请期待！')
  },

  jsDebug (event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault() // 阻止换行
      a()
    }
    function a() {
      var code = document.getElementById("jsDebugInput").value
      try {
        var result = eval(code)
        document.getElementById("jsDebugOutput").value = result
      } catch (error) {
        document.getElementById("jsDebugOutput").value = "运行出错：" + error
      }
    }
  },

  refreshFpsDisplay () {
    const box = document.getElementById('fps-box')
    if (box) box.style.display = document.querySelector('#set-switch-fps input').checked ? 'flex' : 'none'
  },

  showSettings () {
    const info = document.querySelector('#li-set-login .login-info')
    const tag = document.querySelector('#li-set-login .login-tag')
    // 只有设置面板需要城市和 IP，首次打开时再查询。
    tools.getGeoInfo().then(geo => {
      if (!geo?.city) return
      info.querySelector('.desc').textContent = [geo.city, geo.country === 'China' ? geo.region : geo.country].filter(Boolean).join(', ')
    })
    let loginInfo
    try {
      loginInfo = JSON.parse(localStorage.getItem('twikoo'))
    } catch {
      loginInfo = null
    }
    if (loginInfo && loginInfo.mail) {
      const image = new Image()
      image.src = tools.getAvatar(loginInfo.mail)
      image.alt = loginInfo.nick
      document.querySelector('#li-set-login .login-avatar').replaceChildren(image)
      info.querySelector('.name').textContent = loginInfo.nick
      const userTags = {
        'd0c536c701e0f333db83c1ced5d2b8cd': '洪哥',
        '2dbb3f37c116504761d2103a6938f5f7871ebdd840ab5c4cd006d67c90fd18a0': '洪哥',
        '28b57baa4e8f13fe4292ccb2de267e30': '杜老师',
        '1c03767b0691f80231895255661bcf42eceab95dc8b493ee80c835b07f577f49': '杜老师',
        '138c5fd747cad7830d085986a11882f1': '石头喵',
        '3e879eec4d1c7214c81b092fa067a2c4c2bb25d30abd181d0063fee629d216e7': '石头喵',
        'f70ba6af82502b20fbd0bb8d53c7f1ae5dd101c3b90673d25cca60b0f6286518': '石头喵',
        'ba2379bacf88f17ea461137906bd127d': '唐志远',
        '4123fba78500cef71d4d15fa3be2c4917ed9c94cbae8d86092790af6cfbafe81': '唐志远',
        '92c15d4a1d99a8ee04b986a14a5f7e009e574b3383fc575005947988ccf205e2': '清羽飞扬',
        '4b3a2ba0f7b67fcb1320aae6ff8e76438053781b22fe0159bb23545cf869de2a': '纳斯'
      }
      const hash = CryptoJS.SHA256(loginInfo.mail.trim().toLowerCase()).toString()
      if (loginInfo.mail == "2443518835@qq.com") {
        tag.classList.add("green")
        tag.textContent = "阁主"
      } else if (hash in userTags) {
        tag.classList.add("purple")
        tag.textContent = userTags[hash]
      } else {
        tag.classList.add("grey")
        tag.textContent = "道友"
      }
    } else {
      tag.classList.add('grey')
    }
    document.getElementById('console-settings').classList.add('item-show')
  },

  showDeviceInfo () {
    const browser = tools.detectBrowser()
    const details = document.querySelectorAll('#console-setting-info2 .set-box-normal .setting-detail')
    details[1].textContent = browser.hard
    details[2].textContent = window.OSInfo
    details[3].textContent = browser.name + ' ' + browser.version
    tools.getGeoInfo().then(geo => {
      details[4].textContent = details[4].title = geo?.ip || ''
    })
  },

  initConsole () {
    const byId = id => document.getElementById(id)
    const input = id => byId('set-switch-' + id).querySelector('input')
    const fps = input('fps')
    const system = input('systheme')
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')

    // 每一项偏好只在这里读写，首次访问沿用模板中的默认值。
    const bindSwitch = (name, key, update) => {
      const checkbox = input(name)
      const saved = localStorage.getItem(key)
      if (saved !== null) checkbox.checked = saved === 'true'
      checkbox.addEventListener('change', () => {
        localStorage.setItem(key, checkbox.checked)
        if (update) update(checkbox.checked)
      })
    }

    const followSystem = enabled => {
      if (enabled) {
        ctrl.GlobalTheme(scheme)
        scheme.addEventListener('change', ctrl.GlobalTheme)
      } else {
        scheme.removeEventListener('change', ctrl.GlobalTheme)
      }
    }

    let fpsFrame
    const toggleFps = () => {
      ctrl.refreshFpsDisplay()
      cancelAnimationFrame(fpsFrame)
      if (!fps.checked) return
      let frames = 0
      let started = performance.now()
      const tick = time => {
        frames++
        const elapsed = time - started
        if (elapsed >= 1000) {
          const label = document.querySelector('#fps-box .fps-text')
          if (label) label.textContent = Math.round(frames * 1000 / elapsed)
          frames = 0
          started = time
        }
        fpsFrame = requestAnimationFrame(tick)
      }
      fpsFrame = requestAnimationFrame(tick)
    }

    bindSwitch('notice', 'notice_state')
    bindSwitch('systheme', 'system_theme_state', followSystem)
    bindSwitch('scroll', 'scroll_state', enabled => tools.notify(enabled ? '滚动条显示已打开' : '滚动条显示已关闭'))
    bindSwitch('fps', 'fps_state', enabled => {
      toggleFps()
      tools.notify(enabled ? '实时帧率已打开' : '实时帧率已关闭')
    })
    toggleFps()

    document.querySelector('#console .settings-btn').addEventListener('click', ctrl.showSettings)
    const sections = [['display', '显示和文本'], ['about', '关于本机'], ['tools', '辅助功能']]
    sections.forEach(([name, label], index) => {
      const panel = byId('console-setting-info' + (index + 1))
      byId('li-set-' + name).addEventListener('click', () => {
        if (name === 'about') ctrl.showDeviceInfo()
        panel.querySelector('.setting-title').textContent = label
        panel.classList.add('item-show')
      })
    })
    for (const mode of ['light', 'dark']) {
      byId('set-theme-' + mode).addEventListener('click', () => ctrl.applyMode(mode))
    }
    document.querySelector('#set-font-size input').addEventListener('change', event => {
      document.documentElement.style.setProperty('--global-font-size', event.target.value + 'px')
    })
    byId('jsDebugInput').addEventListener('input', () => { byId('jsDebugOutput').value = '' })

    // 独立播放器原先在页面资源加载完毕后启用。
    window.addEventListener('load', () => {
      const music = input('music')
      music.addEventListener('change', () => ctrl.toggleExternalPlayer(music.checked))
      if (music.checked) ctrl.toggleExternalPlayer(true)
      if (localStorage.getItem('lrc_state') === 'true') byId('lrcSwitchBtn').click()
      ctrl.changeThemeColor(localStorage.getItem('theme-color'))
      if (localStorage.getItem('aside-direction') === 'right') ctrl.asideContentDirection('right')
      if (system.checked) followSystem(true)
      const saved = saveToLocal.get('theme')
      if (saved) document.querySelector('#set-theme-' + saved + ' input').checked = true
      console.log("\n %c GC音频控制器 v1.3.2 参星阁出品 %c https://blog.cancin.cn \n", "color: #fadfa3; background: #030307; padding:5px 0;", "background: #fadfa3; padding:5px 0;")
      console.log(`Welcome to:\n%c参星阁:%c https://blog.cancin.cn%c\nThis site has been running stably for %c${Math.round(((new Date).getTime() - new Date("2023/01/04 20:53:58").getTime()) / 864e5)} %c days`, "border:1px #888 solid;border-right:0;border-radius:5px 0 0 5px;padding: 5px 10px;color:white;background:#4976f5;margin:10px 0", "border:1px #888 solid;border-left:0;border-radius:0 5px 5px 0;padding: 5px 10px;", "", "color:#4976f5", "")
    }, { once: true })
  }
})
