const { app, BrowserWindow, ipcMain, dialog, shell, Notification } = require('electron')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const zlib = require('zlib')

function getDeepSeekKey() {
  const fromEnv = process.env.YANTU_DEEPSEEK_KEY
  if (fromEnv && fromEnv.trim()) return fromEnv.trim()
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'data.json'), 'utf8'))
    return String(parsed.deepseek_api_key || '').trim()
  } catch (e) {
    return ''
  }
}

if (process.env.YANTU_DATA_DIR) app.setPath('userData', process.env.YANTU_DATA_DIR)
const dataDir = app.getPath('userData')
const dataFile = path.join(dataDir, 'data.json')
const pdfDir = path.join(dataDir, 'papers')
const imageDir = path.join(dataDir, 'images')
let mainWindow = null
let petWindow = null
let petState = null

function ensureDirs() {
  fs.mkdirSync(dataDir, { recursive: true })
  fs.mkdirSync(pdfDir, { recursive: true })
  fs.mkdirSync(imageDir, { recursive: true })
}

function defaultPet() {
  return {
    name: '小研',
    exp: 0,
    fed_at: '',
    played_at: '',
    compact: false,
    reminders: [
      { id: 'meal', label: '好好吃饭', time: '12:00', enabled: true, exp: 15 },
      { id: 'rest', label: '起身休息', time: '15:30', enabled: true, exp: 10 },
      { id: 'exercise', label: '锻炼 20 分钟', time: '18:30', enabled: true, exp: 20 }
    ],
    checkins: {},
    notified: {}
  }
}

function defaultData() {
  return {
    profile: { id: 1, display_name: '', interests: ['人工智能', '机器学习', '材料科学'], daily_count: 5, ai_model: 'local', sci_years: '1', sci_sort: 'relevance', sci_min_if: 0, sci_keyword: '', translate_abstract: false, theme: 'indigo-light' },
    pet: defaultPet(),
    papers: [], daily_picks: [], tasks: [], projects: [], milestones: [], feed_items: [], focus_sessions: [],
    ai_conversations: [], ai_messages: []
  }
}

function readData() {
  ensureDirs()
  if (!fs.existsSync(dataFile)) {
    const initial = defaultData()
    fs.writeFileSync(dataFile, JSON.stringify(initial, null, 2), 'utf8')
    return initial
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'))
    return Object.assign(defaultData(), parsed)
  } catch (e) {
    return defaultData()
  }
}

function writeData(data) {
  ensureDirs()
  const tmp = dataFile + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8')
  fs.renameSync(tmp, dataFile)
}

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseRss(xml) {
  const items = []
  const itemRe = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi
  const tag = (block, name) => {
    const re = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + name + '>', 'i')
    const found = re.exec(block)
    return found ? decodeXml(found[1]) : ''
  }
  const rawTag = (block, name) => {
    const re = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + name + '>', 'i')
    const found = re.exec(block)
    return found ? found[1] : ''
  }
  const attr = (block, name, key) => {
    const re = new RegExp('<' + name + '(?=\\s|>)[^>]*\\b' + key + '\\s*=\\s*(["\'])([\\s\\S]*?)\\1', 'i')
    const found = re.exec(block)
    return found ? decodeXml(found[2]) : ''
  }
  const imgFromHtml = (html) => {
    const re = /<img[^>]+src\s*=\s*(["'])([\s\S]*?)\1/i.exec(String(html || ''))
    return re ? decodeXml(re[2]) : ''
  }
  let match
  while ((match = itemRe.exec(xml)) !== null) {
    const block = match[1]
    const sourceMatch = /<source(?:\s[^>]*)?>([\s\S]*?)<\/source>/i.exec(block)
    const sourceUrl = attr(block, 'source', 'url')
    let image = tag(block, 'News:Image') || attr(block, 'media:thumbnail', 'url') ||
      attr(block, 'media:content', 'url') || attr(block, 'enclosure', 'url') ||
      imgFromHtml(rawTag(block, 'description')) || imgFromHtml(rawTag(block, 'content:encoded'))
    if (!image && sourceUrl) {
      try {
        image = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(new URL(sourceUrl).hostname) + '&sz=128'
      } catch (e) { /* 忽略非法来源地址 */ }
    }
    items.push({
      title: tag(block, 'title'),
      link: tag(block, 'link'),
      description: tag(block, 'description'),
      pubDate: tag(block, 'pubDate'),
      source: sourceMatch ? decodeXml(sourceMatch[1]) : '',
      image: image
    })
  }
  return items
}

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs || 15000)
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) YantuResearchDesk/1.0' } })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    return await res.text()
  } finally {
    clearTimeout(timer)
  }
}

async function cacheRemoteImage(url) {
  const source = String(url || '').trim()
  if (!/^https?:\/\//i.test(source)) return ''
  const hash = crypto.createHash('sha1').update(source).digest('hex')
  const extMatch = /\.([a-z0-9]{2,4})(?:\?|$)/i.exec(new URL(source).pathname)
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg'
  const target = path.join(imageDir, hash + '.' + ext)
  if (fs.existsSync(target) && fs.statSync(target).size > 0) return target
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const res = await fetch(source, { signal: controller.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) YantuResearchDesk/1.0' } })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const type = String(res.headers.get('content-type') || '')
    if (type && !/^image\//i.test(type)) return ''
    const buffer = Buffer.from(await res.arrayBuffer())
    if (!buffer.length || buffer.length > 6 * 1024 * 1024) return ''
    fs.writeFileSync(target, buffer)
    return target
  } catch (e) {
    return ''
  } finally {
    clearTimeout(timer)
  }
}

/* ---------- 本地 JCR 期刊数据（影响因子 / 分区） ---------- */
let journalIndex = null

function normalizeJournalName(name) {
  return String(name || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().replace(/^THE /, '')
}

function loadJournalIndex() {
  if (journalIndex) return journalIndex
  const index = { byIssn: new Map(), byName: new Map() }
  try {
    const file = path.join(__dirname, 'impact_factor_jcr.tsv.gz')
    const text = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')
    const lines = text.split(/\r?\n/)
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split('\t')
      if (cols.length < 6) continue
      const record = {
        name: cols[1],
        year: parseInt(cols[0], 10) || 0,
        jif: parseFloat(cols[4]) || null,
        quartile: cols[5] || '',
        category: cols[6] || '',
        edition: cols[7] || ''
      }
      const nameKey = normalizeJournalName(record.name)
      if (nameKey) {
        const previous = index.byName.get(nameKey)
        if (!previous || record.year > previous.year) index.byName.set(nameKey, record)
      }
      ;[cols[2], cols[3]].forEach((issn) => {
        if (!issn) return
        const previous = index.byIssn.get(issn)
        if (!previous || record.year > previous.year) index.byIssn.set(issn, record)
      })
    }
  } catch (e) {
    /* 数据文件缺失时降级为 OpenAlex 估算值 */
  }
  journalIndex = index
  return index
}

function lookupJournal(name, issns) {
  const index = loadJournalIndex()
  const list = Array.isArray(issns) ? issns.filter(Boolean) : (issns ? [issns] : [])
  let best = null
  for (const issn of list) {
    const found = index.byIssn.get(issn)
    if (!found) continue
    if (!best || found.year > best.year || (found.year === best.year && found.quartile && !best.quartile)) best = found
  }
  if (best) return best
  const key = normalizeJournalName(name)
  if (!key) return null
  if (index.byName.has(key)) return index.byName.get(key)
  const keyTokens = key.split(' ').filter(Boolean)
  if (keyTokens.length >= 3) {
    for (const [candidate, record] of index.byName) {
      const tokens = candidate.split(' ').filter(Boolean)
      if (Math.abs(tokens.length - keyTokens.length) > 2) continue
      const same = keyTokens.filter((token) => tokens.indexOf(token) >= 0).length
      if (same / Math.max(tokens.length, keyTokens.length) >= 0.9) return record
    }
  }
  return null
}

/* ---------- 摘要翻译（在线，逐句分块） ---------- */
function splitForTranslation(text, maxChars) {
  const source = String(text || '').trim()
  if (!source) return []
  const sentences = source.match(/[^.!?。！？]+[.!?。！？]*/g) || [source]
  const chunks = []
  let current = ''
  for (const sentence of sentences) {
    if (current && (current + sentence).length > maxChars) {
      chunks.push(current)
      current = sentence
    } else {
      current += sentence
    }
  }
  if (current) chunks.push(current)
  return chunks
}

async function translateText(text, from, to) {
  const sourceLang = from || 'en'
  const targetLang = to || 'zh-CN'
  const chunks = splitForTranslation(text, 430)
  const output = []
  for (const chunk of chunks) {
    let result = ''
    try {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + encodeURIComponent(sourceLang) +
        '&tl=' + encodeURIComponent(targetLang) + '&dt=t&q=' + encodeURIComponent(chunk)
      const json = JSON.parse(await fetchWithTimeout(url, 15000))
      if (Array.isArray(json) && Array.isArray(json[0])) result = json[0].map((part) => part[0] || '').join('')
    } catch (e) { /* 尝试备用翻译服务 */ }
    if (!result) {
      try {
        const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(chunk) +
          '&langpair=' + encodeURIComponent(sourceLang + '|' + targetLang)
        const json = JSON.parse(await fetchWithTimeout(url, 15000))
        result = (json.responseData && json.responseData.translatedText) || ''
      } catch (e) { /* 保留原文 */ }
    }
    output.push(result || chunk)
    await new Promise((resolve) => setTimeout(resolve, 120))
  }
  return output.join('')
}

function readSidecar(pdfPath) {
  const base = pdfPath.replace(/\.pdf$/i, '')
  const candidates = [base + '.json', base + '.bib', base + '.ris']
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue
    const text = fs.readFileSync(file, 'utf8')
    if (file.endsWith('.json')) {
      try {
        const obj = JSON.parse(text)
        return {
          title: obj.title || '', authors: obj.authors || '', year: obj.year || null,
          venue: obj.venue || obj.journal || '', abstract: obj.abstract || '', tags: obj.tags || []
        }
      } catch (e) { /* 继续尝试其他文件 */ }
    }
    const grab = (name) => {
      const m = new RegExp(name + '\\s*=\\s*[\\{"]?([^,"}\\n]+)', 'i').exec(text)
      return m ? m[1].trim() : ''
    }
    return { title: grab('title'), authors: grab('author'), year: parseInt(grab('year'), 10) || null, venue: grab('journal'), abstract: '', tags: [] }
  }
  return {}
}

function scanFolder(folder, depth) {
  const level = depth || 0
  if (level > 4) return []
  const results = []
  let entries = []
  try { entries = fs.readdirSync(folder, { withFileTypes: true }) } catch (e) { return [] }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(folder, entry.name)
    if (entry.isDirectory()) {
      results.push.apply(results, scanFolder(full, level + 1))
    } else if (/\.pdf$/i.test(entry.name)) {
      const meta = readSidecar(full)
      results.push({
        sourcePath: full,
        name: entry.name,
        title: meta.title || entry.name.replace(/\.pdf$/i, ''),
        authors: meta.authors || '',
        year: meta.year || null,
        venue: meta.venue || '',
        abstract: meta.abstract || '',
        tags: meta.tags || [],
        size: fs.statSync(full).size
      })
    }
  }
  return results
}

function createPetWindow(state) {
  if (state) petState = state
  if (!petState) petState = readData().pet || {}
  if (petWindow && !petWindow.isDestroyed()) {
    petWindow.show()
    petWindow.webContents.send('pet:state', petState)
    return petWindow
  }
  petWindow = new BrowserWindow({
    width: 250,
    height: 392,
    title: '研途桌面宠物',
    frame: false,
    transparent: true,
    hasShadow: false,
    alwaysOnTop: true,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'pet-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  petWindow.loadFile(path.join(__dirname, 'pet.html'))
  petWindow.setAlwaysOnTop(true, 'floating')
  petWindow.on('closed', () => { petWindow = null })
  petWindow.webContents.once('did-finish-load', () => {
    if (petWindow && !petWindow.isDestroyed()) petWindow.webContents.send('pet:state', petState)
  })
  return petWindow
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1050,
    minHeight: 680,
    title: '研途 · 本地科研助理',
    backgroundColor: '#f5f6fa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  mainWindow.loadFile(path.join(__dirname, 'index.html'))
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.whenReady().then(() => {
  ensureDirs()
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })

ipcMain.handle('data:load', () => readData())
ipcMain.handle('data:save', (event, data) => {
  const previous = readData()
  const merged = Object.assign({}, previous, data || {})
  if (!data || data.deepseek_api_key === undefined) merged.deepseek_api_key = previous.deepseek_api_key || ''
  writeData(merged)
  return true
})
ipcMain.handle('config:deepseek-key', (event, key) => {
  const data = readData()
  data.deepseek_api_key = String(key || '').trim()
  writeData(data)
  return true
})
ipcMain.handle('app:info', () => ({ dataDir, dataFile, version: app.getVersion() }))
ipcMain.handle('app:open-data-dir', () => shell.openPath(dataDir))
ipcMain.handle('app:focus', () => { if (mainWindow && !mainWindow.isDestroyed()) { mainWindow.show(); mainWindow.focus() } return true })

ipcMain.handle('pet:open', (event, state) => { createPetWindow(state); return true })
ipcMain.handle('pet:close', () => { if (petWindow && !petWindow.isDestroyed()) petWindow.hide(); return true })
ipcMain.handle('pet:update', (event, state) => {
  petState = state
  if (petWindow && !petWindow.isDestroyed()) petWindow.webContents.send('pet:state', state)
  return true
})
ipcMain.handle('pet:notify', (event, payload) => {
  try {
    if (Notification.isSupported()) new Notification({ title: '研途 · 桌面宠物', body: String(payload && payload.body || '该休息一下啦') }).show()
  } catch (e) { /* 通知不可用时静默 */ }
  if (petWindow && !petWindow.isDestroyed()) petWindow.webContents.send('pet:message', payload)
  return true
})
ipcMain.on('pet:action', (event, payload) => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('pet:action', payload)
})
ipcMain.handle('shell:open-external', (event, url) => shell.openExternal(url))

ipcMain.handle('pdf:import', async (event, payload) => {
  ensureDirs()
  const id = crypto.randomUUID()
  const dest = path.join(pdfDir, id + '.pdf')
  if (payload.sourcePath && fs.existsSync(payload.sourcePath)) {
    fs.copyFileSync(payload.sourcePath, dest)
  } else if (payload.bytes) {
    fs.writeFileSync(dest, Buffer.from(payload.bytes))
  } else {
    throw new Error('没有可导入的 PDF 文件')
  }
  return dest
})

ipcMain.handle('pdf:open', async (event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) throw new Error('PDF 文件不存在：' + filePath)
  return shell.openPath(filePath)
})

ipcMain.handle('net:json', async (event, url) => {
  const text = await fetchWithTimeout(url, 18000)
  return JSON.parse(text)
})

ipcMain.handle('image:cache', async (event, url) => cacheRemoteImage(url))

ipcMain.handle('net:rss', async (event, url) => {
  const text = await fetchWithTimeout(url, 18000)
  return parseRss(text)
})

ipcMain.handle('journal:lookup', async (event, entries) => {
  return (entries || []).map((entry) => lookupJournal(entry && entry.name, entry && entry.issn))
})

ipcMain.handle('translate:text', async (event, payload) => {
  const body = payload || {}
  return translateText(body.text, body.from, body.to)
})

ipcMain.handle('ai:ask', async (event, payload) => {
  const history = Array.isArray(payload) ? payload : (payload && payload.messages) || []
  if (!history.length) throw new Error('请输入问题')
  const apiKey = getDeepSeekKey()
  if (!apiKey) throw new Error('尚未配置 DeepSeek API Key，请在「设置」中填写（只保存在本机）')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 90000)
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: '你是「研途」本地科研助理的 DeepSeek 问答助手。回答请用中文，简洁、结构化，优先给出可执行步骤；涉及文献结论时提醒用户核对原文。' }
        ].concat(history.slice(-12).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 6000) }))),
        temperature: 0.4,
        max_tokens: 1400,
        stream: false
      }),
      signal: controller.signal
    })
    const text = await res.text()
    if (!res.ok) throw new Error('DeepSeek 请求失败（' + res.status + '）：' + text.slice(0, 180))
    let json
    try { json = JSON.parse(text) } catch (e) { throw new Error('DeepSeek 返回格式异常') }
    const content = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content
    if (!content) throw new Error('DeepSeek 未返回有效内容')
    return { content: String(content), model: json.model || 'deepseek-chat' }
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('DeepSeek 响应超时，请稍后重试')
    throw e
  } finally {
    clearTimeout(timer)
  }
})

ipcMain.handle('dialog:folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'], title: '选择本地文献文件夹' })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('fs:scan-folder', async (event, folder) => scanFolder(folder))

ipcMain.handle('dialog:export', async (event, payload) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: payload.title || '导出文件',
    defaultPath: payload.defaultName || 'export.txt',
    filters: payload.filters || [{ name: '所有文件', extensions: ['*'] }]
  })
  if (result.canceled || !result.filePath) return null
  fs.writeFileSync(result.filePath, payload.content, 'utf8')
  return result.filePath
})
