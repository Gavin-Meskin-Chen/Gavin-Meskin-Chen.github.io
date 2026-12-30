// 常驻脚本和样式由首次使用者加载。并发调用共享请求，失败后允许重试。
const themeAssets = new Map()
const btf = {
  loadAsset (url, check) {
    if (themeAssets.has(url)) return themeAssets.get(url)
    const request = /\.css(?:[?#]|$)/i.test(url) ? new Promise((resolve, reject) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = url
      link.onload = resolve
      link.onerror = () => {
        link.remove()
        reject(new Error('样式加载失败'))
      }
      document.head.appendChild(link)
    }) : getScript(url)
    const ready = request.then(() => {
      if (check && !check()) throw new Error('脚本没有提供预期的接口')
    }).catch(error => {
      themeAssets.delete(url)
      throw error
    })
    themeAssets.set(url, ready)
    return ready
  },

  debounce: function (func, wait, immediate) {
    let timeout
    return function () {
      const context = this
      const args = arguments
      const later = function () {
        timeout = null
        if (!immediate) func.apply(context, args)
      }
      const callNow = immediate && !timeout
      clearTimeout(timeout)
      timeout = setTimeout(later, wait)
      if (callNow) func.apply(context, args)
    }
  },

  throttle: function (func, wait, options) {
    let timeout, context, args
    let previous = 0
    if (!options) options = {}

    const later = function () {
      previous = options.leading === false ? 0 : new Date().getTime()
      timeout = null
      func.apply(context, args)
      if (!timeout) context = args = null
    }

    const throttled = function () {
      const now = new Date().getTime()
      if (!previous && options.leading === false) previous = now
      const remaining = wait - (now - previous)
      context = this
      args = arguments
      if (remaining <= 0 || remaining > wait) {
        if (timeout) {
          clearTimeout(timeout)
          timeout = null
        }
        previous = now
        func.apply(context, args)
        if (!timeout) context = args = null
      } else if (!timeout && options.trailing !== false) {
        timeout = setTimeout(later, remaining)
      }
    }

    throttled.cancel = () => {
      clearTimeout(timeout)
      timeout = context = args = null
      previous = 0
    }
    return throttled
  },

  sidebarPaddingR: () => {
    const innerWidth = window.innerWidth
    const clientWidth = document.body.clientWidth
    const paddingRight = innerWidth - clientWidth
    if (innerWidth !== clientWidth) {
      document.body.style.paddingRight = paddingRight + 'px'
    }
  },

  snackbarShow: (text, showAction = false, duration = 2000) => {
    const { position, bgLight, bgDark } = GLOBAL_CONFIG.Snackbar
    const bg = document.documentElement.getAttribute('data-theme') === 'light' ? bgLight : bgDark
    Snackbar.show({
      text: text,
      backgroundColor: bg,
      showAction: showAction,
      duration: duration,
      pos: position,
      customClass: 'snackbar-css'
    })
  },

  diffDate: (d, more = false) => {
    const dateNow = new Date()
    const datePost = new Date(d)
    const dateDiff = dateNow.getTime() - datePost.getTime()
    const minute = 1000 * 60
    const hour = minute * 60
    const day = hour * 24
    const month = day * 30

    let result
    if (more) {
      const monthCount = dateDiff / month
      const dayCount = dateDiff / day
      const hourCount = dateDiff / hour
      const minuteCount = dateDiff / minute

      if (monthCount > 12) {
        result = datePost.toLocaleDateString().replace(/\//g, '-')
      } else if (monthCount >= 1) {
        result = parseInt(monthCount) + ' ' + GLOBAL_CONFIG.date_suffix.month
      } else if (dayCount >= 1) {
        result = parseInt(dayCount) + ' ' + GLOBAL_CONFIG.date_suffix.day
      } else if (hourCount >= 1) {
        result = parseInt(hourCount) + ' ' + GLOBAL_CONFIG.date_suffix.hour
      } else if (minuteCount >= 1) {
        result = parseInt(minuteCount) + ' ' + GLOBAL_CONFIG.date_suffix.min
      } else {
        result = GLOBAL_CONFIG.date_suffix.just
      }
    } else {
      result = parseInt(dateDiff / day)
    }
    return result
  },

  loadComment: (dom, callback) => {
    if ('IntersectionObserver' in window) {
      const observerItem = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          callback()
          observerItem.disconnect()
        }
      }, { threshold: [0] })
      observerItem.observe(dom)
    } else {
      callback()
    }
  },

  scrollToDest: (pos, time = 500) => {
    const currentPos = Math.floor(window.pageYOffset)
    if (currentPos > pos) pos = pos - 70

    if ('scrollBehavior' in document.documentElement.style) {
      window.scrollTo({
        top: pos,
        behavior: 'smooth'
      })
      return
    }

    let start = null
    pos = +pos
    window.requestAnimationFrame(function step (currentTime) {
      start = !start ? currentTime : start
      const progress = currentTime - start
      if (currentPos < pos) {
        window.scrollTo(0, ((pos - currentPos) * progress / time) + currentPos)
      } else {
        window.scrollTo(0, currentPos - ((currentPos - pos) * progress / time))
      }
      if (progress < time) {
        window.requestAnimationFrame(step)
      } else {
        window.scrollTo(0, pos)
      }
    })
  },

  animateIn: (ele, text) => {
    ele.style.display = 'block'
    ele.style.animation = text
  },

  animateOut: (ele, text) => {
    // 快速重开时旧动画会被取消，禁用动画时直接收起。
    ele.style.animation = text
    const name = ele.style.animationName
    const animation = ele.getAnimations?.().find(item => item.animationName === name)
    const hide = () => {
      if (ele.style.animationName !== name) return
      ele.style.display = ''
      ele.style.animation = ''
    }
    if (animation) animation.finished.then(hide, () => {})
    else hide()
  },

  getParents: (elem, selector) => {
    for (; elem && elem !== document; elem = elem.parentNode) {
      if (elem.matches(selector)) return elem
    }
    return null
  },

  siblings: (ele, selector) => {
    return [...ele.parentNode.children].filter((child) => {
      if (selector) {
        return child !== ele && child.matches(selector)
      }
      return child !== ele
    })
  },

  /**
   * @param {*} selector
   * @param {*} eleType the type of create element
   * @param {*} options object key: value
   */
  wrap: (selector, eleType, options) => {
    const creatEle = document.createElement(eleType)
    for (const [key, value] of Object.entries(options)) {
      creatEle.setAttribute(key, value)
    }
    selector.parentNode.insertBefore(creatEle, selector)
    creatEle.appendChild(selector)
  },

  unwrap: el => {
    const elParentNode = el.parentNode
    if (elParentNode !== document.body) {
      elParentNode.parentNode.insertBefore(el, elParentNode)
      elParentNode.parentNode.removeChild(elParentNode)
    }
  },

  isHidden: ele => ele.offsetHeight === 0 && ele.offsetWidth === 0,

  getEleTop: ele => {
    let actualTop = ele.offsetTop
    let current = ele.offsetParent

    while (current !== null) {
      actualTop += current.offsetTop
      current = current.offsetParent
    }

    return actualTop
  },

  loadLightbox: ele => {
    const service = GLOBAL_CONFIG.lightbox

    if (service === 'mediumZoom') {
      const zoom = mediumZoom(ele)
      zoom.on('open', e => {
        const photoBg = document.documentElement.getAttribute('data-theme') === 'dark' ? '#121212' : '#fff'
        zoom.update({
          background: photoBg
        })
      })
    }

    if (service === 'fancybox') {
      ele.forEach(i => {
        if (i.parentNode.tagName !== 'A') {
          const dataSrc = i.dataset.lazySrc || i.src
          const dataCaption = i.title || i.alt || ''
          btf.wrap(i, 'a', { href: dataSrc, 'data-fancybox': 'gallery', 'data-caption': dataCaption, 'data-thumb': dataSrc })
        }
      })

      if (!window.fancyboxRun) {
        Fancybox.bind('[data-fancybox]', {
          Hash: false,
          Thumbs: {
            autoStart: false
          }
        })
        window.fancyboxRun = true
      }
    }
  },

  initJustifiedGallery: function (selector) {
    selector.forEach(function (i) {
      if (!btf.isHidden(i)) {
        fjGallery(i, {
          itemSelector: '.fj-gallery-item',
          rowHeight: 220,
          gutter: 4,
          onJustify: function () {
            this.$container.style.opacity = '1'
          }
        })
      }
    })
  },

  updateAnchor: (anchor) => {
    if (anchor !== window.location.hash) {
      if (!anchor) anchor = location.pathname
      const title = GLOBAL_CONFIG_SITE.title
      window.history.replaceState({
        url: location.href,
        title: title
      }, title, anchor)
    }
  }
}

// 保留模板和文章使用的 tools 接口，和 Butterfly 的 btf 一起加载。
window.tools = {
  secToTime (seconds) {
    const time = Number.isFinite(Number(seconds)) ? Number(seconds) : 0
    return [Math.floor(time / 60), Math.floor(time % 60)].map(n => String(n).padStart(2, '0')).join(':')
  },

  formatDate (date = new Date()) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  detectBrowser () {
    const agent = navigator.userAgent.toLowerCase()
    const platform = agent.substring(agent.indexOf('(') + 1, agent.indexOf(')'))
    // 手机浏览器也会带上 Chrome 和 Safari 标识，具体品牌优先。
    const devices = [
      [/hmscore|huawei|harmonyos/, 'HarmonyOS设备'],
      [/windows/, 'PC'],
      [/iphone/, 'iPhone'],
      [/ipad/, 'iPad'],
      [/macintosh/, 'Mac'],
      [/android/, 'Android'],
      [/cros/, 'ChromeOS设备'],
      [/playstation/, 'PlayStation'],
      [/symbian/, 'Symbian'],
      [/linux/, 'Linux']
    ]
    const hard = devices.find(([pattern]) => pattern.test(platform))?.[1]
    const browsers = [
      ['Firefox', /firefox[/\s](\d+(?:\.\d+){3})/],
      ['Edge', /(?:edge|edg|edga|edgios)[/\s](\d+(?:\.\d+){3})/],
      ['HUAWEI Browser', /(?:hbpc|huaweibrowser)[/\s](\d+(?:\.\d+){3})/],
      ['MIUI Browser', /miuibrowser[/\s](\d+(?:\.\d+){2})/],
      ['vivo Browser', /vivobrowser[/\s](\d+(?:\.\d+){3})/],
      ['OPPO Browser', /heytapbrowser[/\s](\d+(?:\.\d+){3})/],
      ['Baidu Browser', /(?:baiduboxapp|baidubrowser)[/\s](\d+(?:\.\d+){3})/],
      ['UC Browser', /(?:ucbrowser|ubrowser)[/\s](\d+(?:\.\d+){3})/],
      ['Quark Browser', /quark[/\s](\d+(?:\.\d+){3})/],
      ['QQ Browser', /mqqbrowser[/\s](\d+(?:\.\d+){1,2})/],
      ['QQ Browser', /qqbrowser[/\s](\d+(?:\.\d+){3})/],
      ['Wechat Browser', /micromessenger[/\s](\d+(?:\.\d+){3})/],
      ['Opera', /opr[/\s](\d+(?:\.\d+){3})/],
      ['Chrome', /(?:crios|chrome)[/\s](\d+(?:\.\d+){3})/],
      ['Safari', /safari[/\s](\d+(?:\.\d+){1,2})/],
      ['Internet Explorer', /msie (\d+\.\d+);/],
      ['Internet Explorer', /trident[/\s](\d+\.\d+)/]
    ]
    for (const [name, pattern] of browsers) {
      const match = agent.match(pattern)
      if (!match) continue
      const version = name === 'Safari' ? agent.match(/version[/\s](\d+\.\d+)/)?.[1] || match[1] : match[1]
      return { name, version, majorVersion: parseInt(version, 10), hard }
    }
    return { name: 'Unknown', version: 'Unknown', majorVersion: 0, hard }
  },

  async getOSInfo () {
    const agent = navigator.userAgent
    let name = 'unknown'
    let version = 'unknown'
    if (agent.includes('Windows')) {
      name = 'Windows'
      const releases = { '10.0': '10', '6.3': '8.1', '6.2': '8', '6.1': '7', '6.0': 'Vista', '5.1': 'XP', '5.0': '2000' }
      const nt = agent.match(/Windows NT (\d+\.\d+)/)?.[1]
      version = releases[nt] || version
      if (nt === '10.0' && navigator.userAgentData?.getHighEntropyValues) {
        try {
          const hints = await navigator.userAgentData.getHighEntropyValues(['platformVersion'])
          if (hints.platform === 'Windows' && parseInt(hints.platformVersion, 10) >= 13) version = '11'
        } catch {
          // 浏览器拒绝提供详细版本时，沿用 User-Agent 的结果。
        }
      }
    } else if (agent.includes('iPhone OS') || agent.includes('iPad') || agent.includes('Mac OS X')) {
      name = agent.includes('iPhone OS') ? 'iOS' : agent.includes('iPad') ? 'iPadOS' : 'macOS'
      version = agent.match(/OS(?: X)?\s([\d_]+)/)?.[1].replace(/_/g, '.') || version
    } else if (/HarmonyOS|OpenHarmony/.test(agent)) {
      name = 'HarmonyOS'
      const harmony = agent.match(/HarmonyOS[\s/]([\d.]+)/i)
      if (harmony) version = harmony[1]
      else if (agent.includes('Android 12')) version = '4'
      else if (/Android 1[01]/.test(agent)) version = '3'
    } else if (agent.includes('Android')) {
      name = 'Android'
      version = agent.match(/Android\s([\d.]+)/)?.[1] || version
    } else if (agent.includes('Linux')) {
      name = 'Linux'
    }
    window.OSInfo = name + ' ' + version
  },

  getMemoryUsage () {
    const memory = performance.memory
    const totalMemory = memory.totalJSHeapSize / (1024 * 1024)
    const usedMemory = memory.usedJSHeapSize / (1024 * 1024)
    const memoryLimit = memory.jsHeapSizeLimit / (1024 * 1024)
    console.log(`Total memory: ${totalMemory.toFixed(2)} MB`)
    console.log(`Used memory: ${usedMemory.toFixed(2)} MB`)
    console.log(`Memory limit: ${memoryLimit.toFixed(2)} MB`)
    return {
      totalM: totalMemory.toFixed(2),
      usedM: usedMemory.toFixed(2),
      limitM: memoryLimit.toFixed(2)
    }
  },

  getBatteryInfo () {
    if ('getBattery' in navigator) {
      navigator.getBattery().then(function (battery) {
        console.log("Battery level: " + battery.level * 100 + "%")
        console.log("Battery state: " + battery.charging)
        return {
          level: battery.level,
          state: battery.charging
        }
      })
    }
  },

  generateUUID () {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID()
    }

    const cryptoObj = (typeof window !== 'undefined' && (window.crypto || window.msCrypto))
    if (cryptoObj && cryptoObj.getRandomValues) {
      return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
        (c ^ cryptoObj.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
      )
    }

    let d = new Date().getTime()
    let d2 = (typeof performance !== 'undefined' && performance.now && (performance.now() * 1000)) || 0
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      let r = Math.random() * 16
      if (d > 0) {
        r = (d + r) % 16 | 0
        d = Math.floor(d / 16)
      } else {
        r = (d2 + r) % 16 | 0
        d2 = Math.floor(d2 / 16)
      }
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
    })
  },

  getUUID () {
    let id = localStorage.getItem('UUID')
    if (!id) {
      id = tools.generateUUID()
      localStorage.setItem('UUID', id)
    }
    window.UUID = id
    return id
  },

  getGeoInfo () {
    if (window.geoInfo) return Promise.resolve(window.geoInfo)
    if (!tools.geoRequest) {
      tools.geoRequest = fetch('https://api.ip.sb/geoip')
        .then(response => {
          if (!response.ok) throw new Error(response.statusText)
          return response.json()
        })
        .then(geo => {
          window.geoInfo = geo
          return geo
        })
        .catch(error => console.error('获取 IP 地址失败', error))
        .finally(() => { tools.geoRequest = null })
    }
    return tools.geoRequest
  },

  getAvatar (mail) {
    const cleanEmail = mail.trim().toLowerCase()
    const qqMatch = cleanEmail.match(/^(\d+)@(qq\.com|vip\.qq\.com)$/i)
    if (qqMatch) {
      return `https://thirdqq.qlogo.cn/g?b=sdk&nk=${qqMatch[1]}&s=140`
    } else {
      const hash = CryptoJS.MD5(cleanEmail).toString()
      return `https://weavatar.com/avatar/${hash}`
    }
  },

  async showNotification (method, options) {
    const { vue, element } = GLOBAL_CONFIG.source
    try {
      const loadUI = async () => {
        if (!window.Vue) await btf.loadAsset(vue, () => window.Vue)
        if (!Vue.prototype[method]) await btf.loadAsset(element.js, () => Vue.prototype[method])
      }
      await Promise.all([btf.loadAsset(element.css), loadUI()])
      Vue.prototype[method](options)
    } catch (error) {
      console.error('通知加载失败', error)
    }
  },

  showNote (text, style, delay) {
    return tools.showNotification('$notify', {
      title: '阁主令',
      message: text,
      position: 'top-left',
      showClose: true,
      customClass: 'element-note-bg-' + style,
      type: style,
      duration: delay * 1000
    })
  },

  showMessage (text, style, delay) {
    return tools.showNotification('$message', { message: text, showClose: true, type: style, duration: delay * 1000 })
  },

  notify (text, style = 'success', delay = 2) {
    if (document.querySelector('#set-switch-notice input')?.checked) {
      tools.showMessage(text, style, delay)
    }
  },

  randomColor () {
    const colors = ['0,150,255', '0,255,150', '255,150,0', '255,0,150', '150,255,0', '150,0,255']
    return 'rgba(' + colors[Math.floor(Math.random() * colors.length)] + ',.95)'
  }
}
