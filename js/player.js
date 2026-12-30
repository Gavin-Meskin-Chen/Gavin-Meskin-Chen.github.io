// 播放器常驻在 PJAX 容器外，导航栏按钮随页面重建。
;(() => {
  const byId = id => document.getElementById(id)
  const container = document.querySelector('.global-music')
  let player
  let seekActive = false
  let playlistRequest
  let playedIndex

  const setBar = (bar, ratio) => {
    bar.style.transform = 'translateX(-' + (1 - ratio) * 100 + '%)'
  }

  // 音量按下即改变，播放进度只在拖动结束时提交。
  const bindSlider = (name, prefix) => {
    const slider = byId('music-' + name + 'bar')
    const track = byId(prefix + '_bar_bg')
    const bar = byId(prefix + '_bar')
    const low = byId(name + '-low-btn')
    const high = byId(name + '-high-btn')
    const progress = name === 'progress'
    const clamp = value => Math.max(0, Math.min(1, value))

    const highlight = active => {
      const color = active ? 'var(--dis-f-0)' : 'var(--font-color)'
      track.style.height = active ? '0.8rem' : '0.4rem'
      bar.style.backgroundColor = color
      low.style.color = high.style.color = color
    }

    const start = event => {
      const touch = event.type === 'touchstart'
      const x = e => touch ? e.targetTouches[0].pageX : e.clientX
      const origin = x(event)
      const left = track.getBoundingClientRect().left
      const length = track.offsetWidth
      if (!length) return
      const initial = bar.getBoundingClientRect().right - left
      let ratio
      highlight(true)
      if (progress) seekActive = true
      else {
        const volume = clamp((origin - left) / length)
        setBar(bar, volume)
        player.volume(volume, true)
      }

      const move = e => {
        ratio = clamp((initial + x(e) - origin) / length)
        setBar(bar, ratio)
        if (progress) low.textContent = tools.secToTime(ratio * player.audio.duration)
        else player.volume(ratio, true)
      }
      const moveEvent = touch ? 'touchmove' : 'mousemove'
      const endEvent = touch ? 'touchend' : 'mouseup'
      const end = e => {
        document.removeEventListener(moveEvent, move)
        document.removeEventListener(endEvent, end)
        document.removeEventListener('touchcancel', end)
        highlight(false)
        if (!progress) return
        seekActive = false
        if (ratio !== undefined && Number.isFinite(player.audio.duration) && e.type !== 'touchcancel') {
          player.seek(ratio * player.audio.duration)
        }
      }
      document.addEventListener(moveEvent, move, { passive: true })
      document.addEventListener(endEvent, end)
      if (touch) document.addEventListener('touchcancel', end)
    }
    slider.addEventListener('mousedown', start)
    slider.addEventListener('touchstart', start, { passive: true })
  }

  const updatePlayingRow = () => {
    const list = byId('console-music-list')
    const previous = list.querySelector('.current-play')
    const current = list.children[playedIndex]
    const mark = (item, active) => {
      if (!item) return
      item.classList.toggle('current-play', active)
      item.querySelector('.list-music-id').classList.toggle('hide', active)
      item.querySelector('.list-music-state').classList.toggle('show', active)
    }
    if (previous !== current) {
      mark(previous, false)
      mark(current, true)
    }
    current?.scrollIntoView({ behavior: 'smooth' })
  }

  const changePlayMode = () => {
    // 通过播放器自己的按钮更新状态，避免依赖图标的 SVG 路径。
    const { order, loop } = player.options
    const random = order === 'random'
    const orderButton = container.querySelector('.aplayer-icon-order')
    const loopButton = container.querySelector('.aplayer-icon-loop')
    const icon = byId('music-ctrl-btn-first').querySelector('i')
    let mode, message
    if (loop === 'one') {
      if (random) orderButton.click()
      loopButton.click()
      loopButton.click()
      mode = 'loop'
      message = '顺序播放'
    } else if (random) {
      orderButton.click()
      if (loop === 'none') loopButton.click()
      loopButton.click()
      mode = 'repeat'
      message = '单曲循环'
    } else {
      orderButton.click()
      if (loop === 'none') loopButton.click()
      mode = 'random'
      message = '随机播放'
    }
    icon.classList.remove('icon-loop-play', 'icon-random-play', 'icon-repeat-play')
    icon.classList.add('icon-' + mode + '-play')
    tools.notify('已切换至' + message)
  }

  const bindLists = () => {
    // 播放器保持常驻，首次打开歌单时再排版曲目、加载生僻字字体。
    byId('music-ctrl-btn-end').addEventListener('click', () => {
      byId('console-music-item-list').classList.add('item-show')
      if (!byId('console-music-list').childElementCount) ctrl.importMusicList()
    })
    byId('music-list-title').addEventListener('click', () => byId('console-songsheet-item-list').classList.add('item-show'))
    byId('console-music-list').addEventListener('click', event => {
      const item = event.target.closest('.music-list-item')
      if (!item) return
      player.list.switch(Number(item.querySelector('.list-music-id').textContent) - 1)
      player.play()
      ctrl.getMusicInfo()
    })

    const songsheets = [
      { id: "songsheet-1", text: "<i class='blogfont icon-spinner'></i> 周杰伦", func: () => ctrl.JayMusicList() },
      { id: "songsheet-2", text: "<i class='blogfont icon-spinner'></i> 薛之谦/李荣浩", func: () => ctrl.JokerMusicList() },
      { id: "songsheet-3", text: "<i class='blogfont icon-spinner'></i> 纯音乐", func: () => ctrl.changeMusicList("8167030216", "netease") },
      { id: "songsheet-4", text: "<i class='blogfont icon-spinner'></i> 外语", func: () => ctrl.changeMusicList("8658340188", "netease") },
      { id: "songsheet-5", text: "<i class='blogfont icon-spinner'></i> 古风", func: () => ctrl.changeMusicList("8167066222", "netease") },
      { id: "songsheet-6", text: "<i class='blogfont icon-spinner'></i> 默认歌单", func: () => ctrl.changeMusicList("8086610771", "netease") }
    ]
    songsheets.forEach(sheet => {
      byId(sheet.id).addEventListener('click', () => {
        byId('console-loading-icon').classList.add('show')
        sheet.func()
        byId('music-list-title').innerHTML = sheet.text
        ctrl.consoleBackBtn()
      })
    })
    byId('songsheet-add').addEventListener('click', () => {
      if (document.querySelector('#set-switch-notice input').checked) tools.showNote('有空再写吧', 'warning', 3)
    })
  }

  const replaceList = tracks => {
    playlistRequest?.abort()
    player.list.clear()
    player.list.add(tracks)
  }

  Object.assign(ctrl, {
    initPlayer () {
      if (player || !container || typeof APlayer === 'undefined' || typeof Defaultsheet === 'undefined') return
      player = new APlayer({
        container: container.querySelector('.aplayer'),
        fixed: true,
        lrcType: 3,
        volume: 0.7,
        mutex: true,
        audio: Defaultsheet
      })
      container.aplayer = player
      ctrl.setupMediaSessionHandlers(player)
      bindLists()
      bindSlider('volume', 'v')
      bindSlider('progress', 'p')
      byId('music-ctrl-btn-first').addEventListener('click', changePlayMode)

      player.on('play', () => {
        ctrl.getMusicInfo()
        ctrl.musicState(true)
        playedIndex = player.list.index
        updatePlayingRow()
      })
      player.on('pause', () => ctrl.musicState(false))
      player.on('timeupdate', () => {
        if (!seekActive && !player.audio.paused) ctrl.refreshProgress()
      })
      player.on('listclear', ctrl.clearConsoleMusicList)
      // APlayer 在写入列表前触发 listadd，等本次同步更新完成后再读。
      player.on('listadd', () => {
        queueMicrotask(() => {
          if (byId('console-music-item-list').classList.contains('item-show')) ctrl.importMusicList()
          else byId('console-music-list').replaceChildren()
          byId('console-loading-icon').classList.remove('show')
          tools.notify('歌单导入成功！', 'success', 1)
        })
      })
    },

    toggleExternalPlayer (enabled) {
      if (!enabled) {
        for (const id of ['dodododooocss', 'dodododooojs', 'mplayer']) byId(id)?.remove()
        return
      }
      const base = 'https://dodododooo.com/mplayer2/remote/'
      document.head.appendChild(Object.assign(document.createElement('link'), {
        id: 'dodododooocss', rel: 'stylesheet', type: 'text/css', href: base + 'css/app-mplayer.css'
      }))
      document.body.appendChild(Object.assign(document.createElement('script'), {
        id: 'dodododooojs', src: base + 'js/app-mplayer.js'
      }))
    },

    musicState (playing = !player?.audio.paused && !!player) {
      document.querySelectorAll('#music-Switch i, #music-ctrl-btn-center i').forEach(icon => {
        icon.classList.toggle('icon-play', !playing)
        icon.classList.toggle('icon-pause', playing)
      })
    },

    musicSwitch () {
      if (!player) return
      ctrl.musicState(player.audio.paused)
      player.toggle()
    },

    musicForward () {
      player?.skipForward()
      ctrl.getMusicInfo()
    },

    musicBackward () {
      player?.skipBack()
      ctrl.getMusicInfo()
    },

    lrcShowHide () {
      const lyrics = container?.querySelector('.aplayer-lrc')
      if (!lyrics) return
      const visible = !lyrics.classList.toggle('aplayer-lrc-hide')
      byId('lrcItem').classList.toggle('on', visible)
      localStorage.setItem('lrc_state', visible)
      tools.notify(visible ? '桌面歌词已打开' : '桌面歌词已关闭')
    },

    getMusicInfo () {
      const track = player?.list.audios[player.list.index]
      if (!track) return
      const cover = new Image()
      cover.src = track.cover
      byId('console-music-cover').replaceChildren(cover)
      byId('console-music-item-main').querySelector('.cover-shadow').style.background =
        'url("' + track.cover + '") center center / 100% 100% no-repeat'
      byId('console-music-title-text').textContent = track.title
      byId('console-music-author-text').textContent = track.author
      ctrl.marqueeMusicInfo()
    },

    marqueeMusicInfo () {
      for (const name of ['title', 'author']) {
        const box = byId('console-music-' + name)
        const content = byId('console-music-' + name + '-text')
        const ratio = content.offsetWidth / box.offsetWidth
        content.style.animation = ratio > 1 ? 'marquee-1 ' + (ratio * 6) + 's linear infinite' : ''
      }
    },

    refreshProgress () {
      if (!player) return
      const { currentTime, duration } = player.audio
      byId('progress-low-btn').textContent = tools.secToTime(currentTime)
      byId('progress-high-btn').textContent = tools.secToTime(duration)
      if (duration > 0) setBar(byId('p_bar'), currentTime / duration)
    },

    refreshVolume () {
      if (player) setBar(byId('v_bar'), player.audio.volume)
    },

    clearConsoleMusicList () {
      playedIndex = undefined
      byId('console-music-list').replaceChildren()
    },

    importMusicList () {
      const fragment = document.createDocumentFragment()
      player.list.audios.forEach((track, index) => {
        const row = document.createElement('li')
        row.className = 'music-list-item'
        row.innerHTML = '<div class="list-music-info1"><a class="list-music-id" data-pjax-state=""></a>' +
          '<a class="list-music-state" data-pjax-state=""><i class="blogfont icon-waveform"></i></a></div>' +
          '<div class="list-music-info2"><a class="list-music-title" data-pjax-state=""></a>' +
          '<a class="list-music-author" data-pjax-state=""></a></div>'
        row.querySelector('.list-music-id').textContent = index + 1
        row.querySelector('.list-music-title').textContent = track.name
        row.querySelector('.list-music-author').textContent = '\u00a0-\u00a0' + track.artist
        fragment.appendChild(row)
      })
      byId('console-music-list').replaceChildren(fragment)
      if (playedIndex !== undefined) updatePlayingRow()
    },

    async changeMusicList (id, server) {
      playlistRequest?.abort()
      const request = new AbortController()
      playlistRequest = request
      const url = 'https://metingjs.cancin.cn/api?server=' + server + '&type=playlist&id=' + id
      try {
        const response = await fetch(url, { signal: request.signal })
        const tracks = await response.json()
        if (!response.ok || !Array.isArray(tracks) || !tracks.length) throw new Error('歌单不可用')
        if (request.signal.aborted) return
        player.list.clear()
        player.list.add(tracks)
      } catch (error) {
        if (!request.signal.aborted) {
          byId('console-loading-icon').classList.remove('show')
          console.error('加载歌单失败', error)
        }
      } finally {
        if (playlistRequest === request) playlistRequest = null
      }
    },

    JayMusicList () {
      replaceList(JaySongsheet)
    },

    JokerMusicList () {
      replaceList(QianSongsheet)
    },

    addMusicToList (title, author, url, pic, lrc) {
      player.list.add([{ title, author, url, pic, lrc }])
      player.list.switch(player.list.audios.length - 1)
    },

    // 文章内的音乐卡片独立于全局播放器。
    mcToggleMusic (id, url) {
      const card = byId(id)
      if (!card) return
      const content = card.querySelector('.content')
      const audio = card.querySelector('.audio')
      if (!content.classList.contains('canplay')) {
        audio.src = url
        audio.addEventListener('loadeddata', () => content.classList.add('canplay'), { once: true })
      }
      if (audio.paused) audio.play()
      else audio.pause()
    },

    mcRefreshTime (id) {
      const card = byId(id)
      if (!card) return
      const { currentTime, duration } = card.querySelector('.audio')
      card.querySelector('.time').textContent = tools.secToTime(currentTime + 0.5) + '\u00a0/\u00a0' + tools.secToTime(duration)
      if (duration > 0) setBar(card.querySelector('.mc-progressbar'), (currentTime + 0.5) / duration)
    },

    setMediaMetadata (ap, playing) {
      const track = ap.list.audios[ap.list.index]
      if (!track) return
      const line = playing && container.querySelector('.aplayer-lrc-current')?.textContent
      if (!('mediaSession' in navigator)) {
        document.title = track.name + ' - ' + track.artist
        return
      }
      navigator.mediaSession.metadata = new MediaMetadata({
        title: line || track.name,
        artist: line ? track.artist + ' | ' + track.name : track.artist,
        album: track.album,
        artwork: [96, 128, 192, 256, 384, 512].map(size => ({
          src: track.cover || './img/avatar.webp', sizes: size + 'x' + size, type: 'image/jpeg'
        }))
      })
    },

    setupMediaSessionHandlers (ap) {
      if (!('mediaSession' in navigator)) return
      const actions = {
        play: () => ap.play(),
        pause: () => ap.pause(),
        seekbackward: null,
        seekforward: null,
        previoustrack: () => ap.skipBack(),
        nexttrack: () => ap.skipForward(),
        seekto: ({ fastSeek, seekTime }) => {
          if (fastSeek && ap.audio.fastSeek) ap.audio.fastSeek(seekTime)
          else ap.audio.currentTime = seekTime
        }
      }
      for (const [action, handler] of Object.entries(actions)) {
        try {
          navigator.mediaSession.setActionHandler(action, handler)
        } catch (error) {
          if (error.name !== 'NotSupportedError') throw error
        }
      }
      ap.on('loadeddata', () => ctrl.setMediaMetadata(ap, false))
      ap.on('timeupdate', () => ctrl.setMediaMetadata(ap, true))
      for (const event of ['play', 'pause']) {
        ap.on(event, () => {
          navigator.mediaSession.playbackState = event === 'play' ? 'playing' : 'paused'
          ctrl.setMediaMetadata(ap, event === 'play')
        })
      }
    }
  })
})()
