// 应用窗口按需加载，关闭时一并撤销布局状态和监听器。
;(() => {
  let winbox

  Object.assign(ctrl, {
    showAPPs () {
      document.getElementById('apps').classList.add('show')
      ctrl.lockPageScroll()
    },

    hideAPPs () {
      document.getElementById('apps').classList.remove('show')
      document.body.style.overflow = ''
    },

    toggleWinbox (app) {
      if (winbox) winbox.toggleClass('hide')
      else ctrl.createWinboxForApps(app)
    },

    resizeWinbox () {
      const box = document.getElementById('winboxForApps')
      if (!box || box.classList.contains('min') || box.classList.contains('max')) return
      const width = document.documentElement.clientWidth
      const narrow = width <= 768
      winbox.resize(width * (narrow ? 0.95 : 0.6) + 'px', narrow ? '80%' : '70%').move('center', 'center')
    },

    async createWinboxForApps (app) {
      const template = document.getElementById('app-' + app)
      if (!template) return
      if (!window.WinBox) {
        try {
          await btf.loadAsset(GLOBAL_CONFIG.source.winbox, () => window.WinBox)
        } catch (error) {
          tools.showMessage('应用窗口加载失败，请重试', 'error', 3)
          return
        }
      }
      if (winbox) return
      const script = document.createElement('script')
      script.src = template.dataset.script
      script.id = 'appScript'
      winbox = WinBox({
        id: 'winboxForApps',
        class: app,
        index: 989,
        title: template.dataset.title,
        x: 'center',
        y: 'center',
        minwidth: '300px',
        height: '60%',
        background: '#29516C',
        onmaximize: () => document.body.classList.add('app-maximized'),
        onrestore: () => document.body.classList.remove('app-maximized'),
        onclose: () => {
          window.removeEventListener('resize', ctrl.resizeWinbox)
          document.body.classList.remove('app-maximized')
          script.remove()
          winbox = null
        }
      })
      ctrl.resizeWinbox()
      window.addEventListener('resize', ctrl.resizeWinbox)
      winbox.body.replaceChildren(template.content.cloneNode(true))
      document.head.appendChild(script)
      ctrl.hideAPPs()
    }
  })
})()
