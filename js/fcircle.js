// FriendCircle 原版 林木木 https://immmmm.com，订阅与收藏适配 南方嘉木。
// 每次进入页面创建独立状态，旧页面的异步结果只引用旧节点。
ctrl.initFriendCircle = function (feed) {
  const root = feed.closest('.fcircle')
  const find = selector => root.querySelector(selector)
  const clone = name => find('#cf-' + name).content.cloneNode(true)
  const saved = find('#cf-saved-post')
  const api = feed.dataset.api
  const publicUrl = 'https://fcircle-pub.rct.cool/all?'
  const errorImage = 'https://blog-hexo-img.oss-cn-shanghai.aliyuncs.com/error-img.webp'
  const pageSize = 24
  const step = 12
  const savedIds = new Set()
  let sort = localStorage.getItem('sortNow') || 'created'
  let url = localStorage.getItem('urlNow') || api + 'all?'
  let request = 0
  let form
  let profileRequest
  localStorage.setItem('sortNow', sort)
  localStorage.setItem('urlNow', url)

  const readCache = key => {
    try {
      return JSON.parse(localStorage.getItem(key))
    } catch {
      return null
    }
  }
  const getJSON = async endpoint => {
    const response = await fetch(endpoint)
    if (!response.ok) throw new Error('订阅请求失败 ' + response.status)
    return response.json()
  }
  const getArticles = data => {
    const items = typeof data === 'string' ? JSON.parse(data) : data
    return Array.isArray(items) ? items : []
  }
  const articleId = link => 'cf-' + CryptoJS.MD5(link).toString()

  const avatar = (src, className) => {
    const image = new Image()
    image.className = className
    image.alt = 'avatar'
    image.addEventListener('error', () => { image.src = errorImage }, { once: true })
    image.src = src
    return image
  }

  const linkToArticle = (link, item) => {
    link.className = 'cf-article-title'
    link.href = item.link
    link.textContent = item.title
    link.dataset.title = item.title
    link.target = '_blank'
    link.rel = 'noopener nofollow'
  }

  // 首屏、翻页和收藏区使用同一张卡片，只区分作者入口和日期。
  const createCard = (item, favorite) => {
    const id = item.index || articleId(item.link)
    const row = clone('entry').firstElementChild
    row.classList.add(id)
    linkToArticle(row.querySelector('.cf-article-title'), item)
    const authorBox = row.querySelector('.cf-article-avatar')
    const author = document.createElement('span')
    author.className = 'cf-article-author'
    author.textContent = item.author
    const created = row.querySelector('.cf-time-created')
    const updated = row.querySelector('.cf-time-updated')
    created.textContent = favorite ? item.time : item.created
    if (favorite) {
      const image = document.createElement('div')
      image.className = 'cf-img-avatar avatar'
      image.style.background = 'url("' + item.avatar + '") no-repeat 100% / cover'
      authorBox.append(image, author)
      updated.remove()
    } else {
      const link = document.createElement('a')
      link.href = 'javascript:;'
      link.target = '_blank'
      link.rel = 'noopener nofollow'
      link.dataset.link = item.link
      link.appendChild(author)
      link.addEventListener('click', event => {
        event.preventDefault()
        showProfile(api + 'post?num=5&link=' + new URL(item.link, location.href).origin)
      })
      authorBox.append(avatar(item.avatar, 'cf-img-avatar no-lightbox avatar'), link)
      updated.textContent = item.updated
      if (sort !== 'created') created.style.display = 'none'
      if (sort !== 'updated') updated.style.display = 'none'
    }
    const star = row.querySelector('.cf-star')
    star.classList.toggle('saved', favorite || savedIds.has(id))
    star.addEventListener('click', () => {
      const remove = star.classList.contains('saved')
      openForm({ ...item, index: id, time: created.textContent }, remove)
    })
    return row
  }

  const showSaved = async () => {
    let items = readCache('savedArticles')
    const last = localStorage.getItem('updateTime')
    const now = Date.now()
    // 保留原来 28 天的收藏缓存周期。
    if (!Array.isArray(items) || (last && now - Number(last) >= 2419200000)) {
      const result = await getJSON('https://apis.cancin.cn/getsavedtitles?mode=all&column=&value=&output=jsonp')
      if (!root.isConnected || Number(result.code) !== 200 || !Array.isArray(result.content)) return
      items = result.content.sort((a, b) => b.id - a.id)
      localStorage.setItem('updateTime', now)
      localStorage.setItem('savedArticles', JSON.stringify(items))
    }
    for (const item of items) {
      savedIds.add(item.index)
      saved.appendChild(createCard(item, true))
      feed.querySelector('.' + item.index + ' .cf-star')?.classList.add('saved')
    }
  }

  const closeForm = () => {
    if (!form) return
    const element = form
    form = null
    find('#global-mask').classList.remove('show')
    element.classList.remove('show')
    element.style.animation = 'to_hide 0.5s'
    element.addEventListener('animationend', () => element.remove(), { once: true })
  }

  const saveEntry = async (item, remove, password) => {
    const active = form
    if (!active || active.classList.contains('loading')) return
    const key = CryptoJS.SHA256(password).toString()
    const params = new URLSearchParams({ key, index: item.index })
    if (!remove) {
      if (!item.time?.trim()) item.time = tools.formatDate()
      if (!item.avatar?.trim()) item.avatar = '/img/android-attach.png'
      for (const name of ['title', 'link', 'author', 'avatar', 'time']) params.set(name, item[name])
    }
    active.classList.add('loading')
    try {
      const path = remove ? 'delsavedtitles' : 'subscribe'
      const result = await getJSON('https://apis.cancin.cn/' + path + '?' + params)
      if (Number(result.code) === 200) {
        localStorage.removeItem('savedArticles')
        if (!root.isConnected) return
        saved.querySelector('.' + item.index)?.remove()
        savedIds.delete(item.index)
        if (!remove) {
          savedIds.add(item.index)
          saved.appendChild(createCard(item, true))
        }
        feed.querySelector('.' + item.index + ' .cf-star')?.classList.toggle('saved', !remove)
        tools.showMessage(result.message, 'success', 2)
      } else {
        tools.showMessage(result.message, 'error', 2)
      }
      if (form === active) closeForm()
    } catch (error) {
      console.error('收藏失败', error)
    } finally {
      active.classList.remove('loading')
    }
  }

  function openForm (entry, remove = false) {
    if (form) return
    const manual = !entry
    const labels = { title: '标题', link: '链接', author: '作者', avatar: '头像', time: '时间', password: '密码' }
    form = clone('input').firstElementChild
    form.id = manual ? 'articleInfoInputBox' : 'fcircleInputBox'
    form.querySelector('.title').textContent = manual ? '添加自定义文章' : remove ? '移出收藏' : '添加收藏'
    form.querySelector('.tips').textContent = manual ? '请输入文章信息及通行密钥' : '请输入密码以验证您的身份'
    const fields = form.querySelector('.content-body')
    for (const [name, label] of Object.entries(labels)) {
      if (!manual && name !== 'password') continue
      const input = document.createElement('input')
      input.type = name === 'password' ? 'password' : 'text'
      input.name = name
      input.placeholder = label
      input.className = 'input-' + input.type + ' ' + label
      fields.appendChild(input)
    }
    form.querySelector('.close').addEventListener('click', closeForm)
    form.querySelector('form').addEventListener('submit', event => {
      event.preventDefault()
      const { password, ...values } = Object.fromEntries(new FormData(event.currentTarget))
      const item = entry || { ...values, index: articleId(values.link) }
      saveEntry(item, remove, password)
    })
    document.body.appendChild(form)
    find('#global-mask').classList.add('show')
    form.classList.add('show')
    form.style.animation = 'to_show 0.5s'
  }

  const closeProfile = () => {
    profileRequest?.abort()
    profileRequest = null
    find('#cf-overlay')?.classList.remove('cf-show-now')
    const popup = find('#cf-overshow')
    popup?.classList.remove('cf-show-now')
    popup?.replaceChildren()
  }

  async function showProfile (endpoint) {
    if (profileRequest) return
    const popup = find('#cf-overshow')
    const cancel = document.createElement('div')
    cancel.className = 'cf-overshow-close'
    cancel.addEventListener('click', closeProfile)
    popup.replaceChildren(cancel)
    find('#cf-overlay').classList.add('cf-show-now')
    const active = new AbortController()
    profileRequest = active
    try {
      const response = await fetch(endpoint, { signal: active.signal })
      const data = await response.json()
      if (active.signal.aborted || !popup.isConnected) return
      const user = data.statistical_data
      if (!user) return closeProfile()
      const card = clone('profile')
      const link = card.querySelector('.cf-overshow-head a')
      link.before(avatar(user.avatar, 'cf-img-avatar avatar'))
      link.href = user.link
      link.textContent = user.name
      for (const item of getArticles(data.article_data).slice(0, user.article_num)) {
        const line = document.createElement('p')
        const title = document.createElement('a')
        linkToArticle(title, item)
        const date = document.createElement('span')
        date.textContent = item.created
        line.append(title, date)
        card.querySelector('.cf-overshow-content').appendChild(line)
      }
      popup.appendChild(card)
      popup.classList.add('cf-show-now')
    } catch (error) {
      if (!active.signal.aborted) closeProfile()
    } finally {
      if (profileRequest === active) profileRequest = null
    }
  }

  const clearFeedCache = () => {
    for (const key of ['updatedArticleData', 'createdArticleData', 'nextArticle', 'statisticalData']) {
      localStorage.removeItem(key)
    }
  }

  const checkVersion = async () => {
    const result = await getJSON(api + 'version')
    const version = find('#cf-version-up')
    if (!version) return
    const current = 'v' + result.current_version
    version.textContent = Number(result.status) === 0 ? '当前版本：' + current
      : Number(result.status) === 1 ? '发现新版本：' + current + ' ↦ ' + result.latest_version
        : '网络错误，检测失败！'
  }

  const fetchPage = (start, end) => getJSON(url + 'rule=' + sort + '&start=' + start + '&end=' + end)

  const renderArticles = (items, total) => {
    const more = find('#cf-more')
    for (const item of items) feed.appendChild(createCard(item, false))
    const start = feed.childElementCount
    if (start >= total || !items.length) {
      more.innerHTML = '<small>一切皆有尽头！</small>'
      more.onclick = () => {
        localStorage.removeItem(sort + 'ArticleData')
        localStorage.removeItem('statisticalData')
        more.remove()
        window.scrollTo(0, 0)
      }
      return
    }

    // 预取下一页，切换排序或数据源后丢弃过期的响应。
    const token = request
    const load = () => fetchPage(start, Math.min(total, start + step))
      .then(data => getArticles(data.article_data))
      .catch(error => { console.error('预载订阅失败', error) })
    const preload = load()
    let loading = false
    more.onclick = async () => {
      // 同一页只消费一次，预载失败时允许点击重试。
      if (loading) return
      loading = true
      const rows = await preload || await load()
      loading = false
      if (!root.isConnected || token !== request) return
      if (rows) renderArticles(rows, total)
    }
  }

  const renderFeed = (stats, items) => {
    root.querySelectorAll('.cf-new-add').forEach(element => element.remove())
    feed.replaceChildren()
    feed.before(clone('statistics'))
    feed.after(clone('controls'))
    for (const name of ['friends', 'active', 'article']) {
      find('.cf-data-' + name + ' .cf-message').textContent = stats[name + '_num']
    }
    find('.cf-data-lastupdated').textContent = '更新于：' + stats.last_updated_time
    find('.cf-data-friends').onclick = () => showProfile(api + 'post')
    find('.cf-data-active').onclick = () => {
      clearFeedCache()
      url = url === publicUrl ? api + 'all?' : publicUrl
      localStorage.setItem('urlNow', url)
      refresh()
    }
    find('.cf-data-article').onclick = () => {
      clearFeedCache()
      localStorage.removeItem('sortNow')
      localStorage.removeItem('urlNow')
      location.reload()
    }
    find('#cf-overlay').onclick = closeProfile
    find('#cf-version-up').onclick = () => checkVersion().catch(console.error)
    for (const button of root.querySelectorAll('#cf-change [data-sort]')) {
      button.classList.toggle('cf-change-now', button.dataset.sort === sort)
      button.onclick = () => {
        sort = button.dataset.sort
        localStorage.setItem('sortNow', sort)
        refresh()
        checkVersion().catch(console.error)
      }
    }
    renderArticles(items.slice(0, Math.min(pageSize, stats.article_num)), Number(stats.article_num))
  }

  async function refresh () {
    const current = ++request
    const cacheKey = sort + 'ArticleData'
    const stats = readCache('statisticalData')
    const items = readCache(cacheKey)
    root.querySelectorAll('.cf-new-add').forEach(element => element.remove())
    feed.replaceChildren()
    if (stats && Array.isArray(items)) renderFeed(stats, items)
    try {
      const result = await fetchPage(0, pageSize)
      if (!root.isConnected || request !== current || !result.statistical_data) return
      const articles = getArticles(result.article_data)
      if (stats && Array.isArray(items) && stats.article_num === result.statistical_data.article_num &&
          items[0]?.title === articles[0]?.title) return
      renderFeed(result.statistical_data, articles)
      localStorage.setItem('statisticalData', JSON.stringify(result.statistical_data))
      localStorage.setItem(cacheKey, JSON.stringify(articles))
    } catch (error) {
      console.error('加载订阅失败', error)
    }
  }

  find('.add').onclick = () => openForm()
  find('.refresh').onclick = () => {
    localStorage.removeItem('savedArticles')
    location.reload()
  }
  find('.fold').onclick = event => {
    const icon = event.currentTarget.querySelector('i')
    const collapse = icon.style.transform === 'rotate(180deg)'
    saved.style.maxHeight = collapse ? 'calc(110px * 2 + var(--card-gap) * 2)'
      : 'calc(' + savedIds.size + ' * (110px + var(--card-gap)) - var(--card-gap))'
    icon.style.transform = collapse ? '' : 'rotate(180deg)'
  }
  document.addEventListener('pjax:send', () => {
    profileRequest?.abort()
    form?.remove()
  }, { once: true })
  showSaved().catch(error => console.error('获取收藏夹失败', error))
  refresh()
}
