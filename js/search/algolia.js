window.addEventListener('DOMContentLoaded', () => {
  const { client, widgets } = GLOBAL_CONFIG.algolia
  const dialog = document.querySelector('#algolia-search .search-dialog')
  const mask = document.getElementById('search-mask')
  const input = document.getElementById('algolia-search-input')
  const hits = document.getElementById('algolia-hits')
  let visible = false
  let ready
  let composition

  input.querySelector('input').addEventListener('compositionstart', event => {
    composition = new Promise(resolve => event.target.addEventListener('compositionend', resolve, { once: true }))
  })

  // 下载搜索库时即可输入，挂载组件时保留已经输入的关键词。
  const prepareSearch = async () => {
    hits.textContent = ''
    await Promise.all([
      btf.loadAsset(client, () => window.algoliasearch),
      btf.loadAsset(widgets, () => window.instantsearch)
    ])
    // 等待输入法提交中文，避免在选字时替换输入框。
    if (composition) await composition
    const field = input.querySelector('input')
    const focused = document.activeElement === field
    const initial = input.firstElementChild
    input.replaceChildren()
    try {
      startAlgolia(field.value)
    } catch (error) {
      input.replaceChildren(initial)
      throw error
    }
    if (focused) requestAnimationFrame(() => {
      if (visible && document.activeElement === document.body) input.querySelector('input')?.focus()
    })
  }

  const onSearchKey = event => {
    if (event.code === 'Escape') closeSearch()
  }

  const openSearch = () => {
    if (visible) return
    visible = true
    document.body.style.width = '100%'
    ctrl.lockPageScroll()
    btf.animateIn(mask, 'to_show 0.5s')
    btf.animateIn(dialog, 'titleScale 0.5s')
    input.querySelector('input')?.focus()
    if (!ready) {
      ready = prepareSearch().catch(() => {
        ready = null
        hits.textContent = '搜索组件加载失败，请关闭后重试。'
      })
    }
    document.addEventListener('keydown', onSearchKey)
  }

  const closeSearch = () => {
    if (!visible) return
    visible = false
    document.removeEventListener('keydown', onSearchKey)
    const bodyStyle = document.body.style
    bodyStyle.width = ''
    bodyStyle.overflow = ''
    btf.animateOut(dialog, 'search_close .5s')
    btf.animateOut(mask, 'to_hide 0.5s')
  }

  // 导航栏会被 PJAX 替换，搜索弹窗和监听器只初始化一次。
  document.addEventListener('click', event => {
    if (event.target.closest('#search-button > .search')) openSearch()
  })
  mask.addEventListener('click', closeSearch)
  dialog.querySelector('.search-close-button').addEventListener('click', closeSearch)
  window.addEventListener('pjax:success', closeSearch)
})

function startAlgolia (query) {
  const cutContent = content => {
    if (content === '') return ''

    const firstOccur = content.indexOf('<mark>')

    let start = firstOccur - 30
    let end = firstOccur + 120
    let pre = ''
    let post = ''

    if (start <= 0) {
      start = 0
      end = 140
    } else {
      pre = '...'
    }

    if (end > content.length) {
      end = content.length
    } else {
      post = '...'
    }

    let matchContent = pre + content.substring(start, end) + post
    return matchContent
  }

  const algolia = GLOBAL_CONFIG.algolia
  const isAlgoliaValid = algolia.appId && algolia.apiKey && algolia.indexName
  if (!isAlgoliaValid) {
    throw new Error('Algolia setting is invalid!')
  }

  const search = instantsearch({
    indexName: algolia.indexName,
    initialUiState: { [algolia.indexName]: { query } },
    searchClient: algoliasearch(algolia.appId, algolia.apiKey),
    searchFunction(helper) {
      helper.state.query && helper.search()
    },
  })

  const configure = instantsearch.widgets.configure({
    hitsPerPage: 5
  })

  const searchBox = instantsearch.widgets.searchBox({
    container: '#algolia-search-input',
    showReset: false,
    showSubmit: false,
    placeholder: GLOBAL_CONFIG.algolia.languages.input_placeholder,
    showLoadingIndicator: true
  })

  // 旧索引仍可能包含 .html。只规范本站的路径，保留查询参数和锚点。
  const hitLink = data => {
    const link = data.permalink || (GLOBAL_CONFIG.root + data.path)
    const { cleanUrlOrigin } = GLOBAL_CONFIG.algolia
    if (!cleanUrlOrigin) return link
    const url = new URL(link, cleanUrlOrigin)
    if (url.origin !== cleanUrlOrigin) return link
    return url.pathname.replace(/\.html$/, '') + url.search + url.hash
  }

  const hits = instantsearch.widgets.hits({
    container: '#algolia-hits',
    templates: {
      item(data) {
        const link = hitLink(data)
        const result = data._highlightResult
        const content = result.contentStripTruncate
                        ? cutContent(result.contentStripTruncate.value)
                        : result.contentStrip
                        ? cutContent(result.contentStrip.value)
                        : result.content
                        ? cutContent(result.content.value)
                        : ''
        return `
          <a href="${link}" class="algolia-hit-item-link">
          ${result.title.value || 'no-title'}
          </a>
          <p class="algolia-hit-item-content">${content}</p>`
      },
      empty: function (data) {
        return (
          '<div id="algolia-hits-empty">' +
          GLOBAL_CONFIG.algolia.languages.hits_empty.replace(/\$\{query}/, data.query) +
          '</div>'
        )
      }
    }
  })

  const stats = instantsearch.widgets.stats({
    container: '#algolia-info > .algolia-stats',
    templates: {
      text: function (data) {
        const stats = GLOBAL_CONFIG.algolia.languages.hits_stats
          .replace(/\$\{hits}/, data.nbHits)
          .replace(/\$\{time}/, data.processingTimeMS)
        return (
          `<hr>${stats}`
        )
      }
    }
  })

  const powerBy = instantsearch.widgets.poweredBy({
    container: '#algolia-info > .algolia-poweredBy',
  })

  const pagination = instantsearch.widgets.pagination({
    container: '#algolia-pagination',
    totalPages: 5,
    templates: {
      first: '<i class="fas fa-angle-double-left"></i>',
      last: '<i class="fas fa-angle-double-right"></i>',
      previous: '<i class="fas fa-angle-left"></i>',
      next: '<i class="fas fa-angle-right"></i>'
    }
  })


  search.addWidgets([configure,searchBox,hits,stats,powerBy,pagination]) // add the widgets to the instantsearch instance

  search.start()

  window.pjax && search.on('render', () => {
    window.pjax.refresh(document.getElementById('algolia-hits'))
  })
}
