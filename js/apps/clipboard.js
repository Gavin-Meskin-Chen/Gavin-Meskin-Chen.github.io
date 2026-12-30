// 两个按钮公用同一套表单和请求约定。
async function requestClipboard (mode) {
  const id = document.querySelector('.clipboard .select-item.id').value
  const text = document.querySelector('.clipboard textarea')
  const content = mode === 'send' ? encodeURIComponent(text.value) : ''
  const url = 'https://apis.cancin.cn/clipboard?mode=' + mode + '&id=' + encodeURIComponent(id) + '&content=' + content
  try {
    const response = await fetch(url)
    const data = await response.json()
    const success = Number(data.code) === 200
    if (success && mode === 'get') text.value = data.content[0].content
    tools.notify(data.message, success ? 'success' : 'error')
  } catch (error) {
    console.error('云剪贴板请求失败', error)
  }
}

function sendTextToClipboard () {
  return requestClipboard('send')
}

function getTextFromClipboard () {
  return requestClipboard('get')
}
