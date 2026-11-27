/* 研途 · 个人科研助理 —— 前端主逻辑 */
(function () {
  'use strict'

  if (!window.desktopAPI) {
    document.getElementById('boot-screen').innerHTML = '<div class="boot-text">桌面运行环境未就绪，请重新启动「研途」。</div>'
    return
  }

  const desktop = window.desktopAPI

  // 本地离线研读引擎：完全在本机生成速读摘要与灵感，不上传任何数据。
  function offlineAnswer(prompt) {
    if (prompt.indexOf('今日科研简报') >= 0) {
      const taskLine = (prompt.match(/今日任务：([^\n]+)/) || [])[1] || '暂无'
      const picks = prompt.split('精选文献：\n')[1] || ''
      const projects = (prompt.match(/进行中项目：([^\n]+)/) || [])[1] || '暂无'
      return '今日科研简报（本地生成）\n\n任务进度：' + taskLine + '。' +
        '\n今日精选：' + (picks.trim() ? picks.trim().split('\n').slice(0, 3).join(' / ') : '暂无，可在「每日精选」中刷新。') +
        '\n在研项目：' + projects + '。' +
        '\n优先建议：先完成今天高优先级的任务，再挑一篇最相关的精选文献做 25 分钟精读；如果任务全部完成，就把文献收藏进馆藏并写下一条笔记。'
    }
    if (prompt.indexOf('一句话概括') >= 0) {
      const title = (prompt.match(/标题：([^\n]+)/) || [])[1] || '这篇文献'
      const abstract = (prompt.match(/摘要：([^\n]+)/) || [])[1] || ''
      const sentences = abstract.split(/[。！？.!?]/).map((s) => s.trim()).filter(Boolean)
      const first = sentences[0] || '摘要暂缺，建议阅读原文。'
      const second = sentences[1] || '可从方法与实验设计入手快速判断其可靠性。'
      return '一句话概括：' + title + '主要围绕「' + first.slice(0, 60) + '」展开。\n\n核心贡献：' + second.slice(0, 90) + '。\n\n局限与疑问：样本范围、实验条件与结论的边界是否匹配？是否有对照实验支撑核心主张？\n\n可能的研究启发：把这篇文献的方法迁移到你的研究对象上，先做一个小规模验证实验，再判断是否值得深入。\n\n（本地离线摘要基于摘要文本生成，仅供快速判断，请以原文为准。）'
    }
    if (prompt.indexOf('研究切入点') >= 0) {
      const interests = (prompt.match(/研究方向是：([^\n]+)/) || [])[1] || '你的研究方向'
      return '围绕「' + interests + '」的三个小切口：\n\n1. 方法迁移：选一篇近期高被引论文的方法，换一个数据集或场景复现。下一步：列出复现所需的最小实验清单。\n2. 反例挖掘：找一个被广泛接受但缺少验证的假设。下一步：设计能证伪它的最小实验。\n3. 交叉视角：把该领域的核心问题用一个相邻学科的概念重新表述。下一步：写 300 字问题定义，再判断是否成立。\n\n（本地离线生成，可结合馆藏文献进一步筛选。）'
    }
    return '本地离线模式已完成处理。提示：连网时可刷新资讯与精选文献；摘要与研究建议在本机生成，不会上传数据。'
  }

  function localStream(text) {
    return (async function* () {
      for (let i = 0; i < text.length; i += 28) {
        yield { choices: [{ delta: { content: text.slice(i, i + 28) } }] }
      }
    })()
  }

  const cloud = {
    auth: {
      sendOtp: async () => ({ error: null, data: {} }),
      verifyOtp: async () => ({ error: null, data: { user: { name: '研究者' } } }),
      signInWithOAuth: async () => ({ error: new Error('本地版无需登录') }),
      signOut: async () => true
    },
    llm: {
      models: { list: async () => [{ id: 'local-offline', name: '离线研读引擎（本地）', enabled: true }] },
      chat: { completions: { create: ({ messages }) => localStream(offlineAnswer((messages || []).map((m) => m.content || '').join('\n'))) } }
    }
  }

  const TABLES = ['papers', 'daily_picks', 'tasks', 'projects', 'milestones', 'feed_items', 'focus_sessions']
  const DEFAULT_INTERESTS = ['人工智能', '机器学习', '材料科学']
  const DEFAULT_PET = {
    name: '小研', exp: 0, fed_at: '', played_at: '', compact: false,
    reminders: [
      { id: 'meal', label: '好好吃饭', time: '12:00', enabled: true, exp: 15 },
      { id: 'rest', label: '起身休息', time: '15:30', enabled: true, exp: 10 },
      { id: 'exercise', label: '锻炼 20 分钟', time: '18:30', enabled: true, exp: 20 }
    ],
    checkins: {}, notified: {}
  }
  const THEMES = [
    { id: 'indigo-light', name: '浅色 · 靛蓝', a: '#4f46e5', b: '#eef0ff', bg: '#f5f6fa' },
    { id: 'teal-light', name: '浅色 · 青绿', a: '#0f8b83', b: '#e2f4f1', bg: '#f2f7f6' },
    { id: 'amber-light', name: '浅色 · 暖橙', a: '#b66a1b', b: '#fdf0dc', bg: '#faf6ef' },
    { id: 'rose-light', name: '浅色 · 玫瑰', a: '#b93c73', b: '#fae6f0', bg: '#faf3f6' },
    { id: 'midnight-dark', name: '深色 · 午夜', a: '#8b93ff', b: '#2c3157', bg: '#131722' },
    { id: 'forest-dark', name: '深色 · 森野', a: '#57c9a0', b: '#223f34', bg: '#121b18' }
  ]

  const FEED_SOURCES = {
    industry: [
      { name: 'Nature', url: 'https://www.nature.com/nature.rss', category: '综合' },
      { name: 'Science', url: 'https://www.science.org/rss/news_current.xml', category: '综合' },
      { name: 'arXiv AI', url: 'https://export.arxiv.org/rss/cs.AI', category: '人工智能' },
      { name: 'MIT Tech Review', url: 'https://www.technologyreview.com/feed/', category: '技术' }
    ],
    world: [
      { name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: '国际' },
      { name: 'The Guardian', url: 'https://www.theguardian.com/world/rss', category: '国际' },
      { name: 'AP News', url: 'https://rss.apnews.com/apf-topnews', category: '国际' }
    ]
  }

  const NEWS_SECTIONS = [
    { key: '政治', query: '国际政治 选举' },
    { key: '经济', query: '全球经济 市场' },
    { key: '军事', query: '军事 国防' },
    { key: '体育', query: '体育 赛事' }
  ]

  function newsSearchUrl(query) {
    const url = new URL('https://www.bing.com/news/search')
    url.searchParams.set('q', query)
    url.searchParams.set('format', 'rss')
    return url.toString()
  }

  const QUOTES = [
    { text: '研究的乐趣，往往藏在第三个「为什么」之后。', from: '研途 · 每日一言' },
    { text: '先把问题写清楚，答案就已经完成了一半。', from: '研途 · 每日一言' },
    { text: '不要为了证明自己正确而读文献，要为了发现自己错了而读。', from: '研途 · 每日一言' },
    { text: '一篇好论文不是把所有事做完，而是把一件事做透。', from: '研途 · 每日一言' },
    { text: '灵感不是等来的，是走在路上撞见的。', from: '研途 · 每日一言' },
    { text: '今天推进一小步，比明天计划一大步更有用。', from: '研途 · 每日一言' },
    { text: '科研的节奏：长时间的低谷，偶尔的高峰，以及每天的记录。', from: '研途 · 每日一言' }
  ]

  const BRAIN_PROMPTS = [
    '如果把你研究的问题反过来问，会得到什么新结论？',
    '哪一篇你不同意的论文，最值得认真重读一遍？',
    '把你的研究对象放进一个完全不同的学科，会发生什么？',
    '如果只能保留一个实验，你会保留哪一个？为什么？',
    '过去三个月里，最让你意外的一个结果是什么？',
    '你的研究如果失败，最可能失败在哪一步？'
  ]

  const VIEW_META = {
    overview: ['今日概览', '一屏掌握今天的科研节奏'],
    daily: ['每日精选', '每天五篇，按你的研究方向筛选'],
    library: ['我的文献', 'Zotero 式馆藏、笔记与 PDF 附件'],
    tasks: ['每日任务', '把今天该做的事，清楚地列出来'],
    projects: ['项目进度', '里程碑与整体进展一目了然'],
    ai: ['AI 搜索', '用 DeepSeek 提问，问题自动沉淀为项目'],
    industry: ['行业资讯', '科研动态与行业脉搏'],
    break: ['科研小憩', '专注计时、呼吸与灵感'],
    news: ['全球新闻', '把世界装进休息间隙'],
    settings: ['偏好设置', '研究方向、模型与数据管理']
  }

  const state = {
    session: null,
    profile: null,
    papers: [],
    picks: [],
    tasks: [],
    projects: [],
    milestones: [],
    feeds: [],
    sessions: [],
    aiConversations: [],
    aiMessages: [],
    aiActiveId: null,
    aiBusy: false,
    models: [],
    aiModel: 'local-offline',
    view: 'overview',
    loginMode: 'phone',
    pendingOtp: null,
    resendUntil: 0,
    library: { q: '', collection: '全部', status: '全部' },
    feedCategory: { industry: '全部', world: '全部' },
    feedAttempted: { industry: false, world: false },
    feedFavOnly: { industry: false, world: false },
    feedKeyword: { industry: '' },
    pet: null,
    petMessage: '',
    sci: { keyword: '', years: '1', sort: 'relevance', minIf: 0 },
    keywordEnCache: {},
    newsSection: '政治',
    timer: { mode: 'focus', remaining: 25 * 60, running: false, handle: null, label: '' },
    breathIndex: 0,
    quoteIndex: Math.floor(Math.random() * QUOTES.length),
    promptIndex: Math.floor(Math.random() * BRAIN_PROMPTS.length),
    busy: {}
  }

  const $ = (sel) => document.querySelector(sel)
  const $$ = (sel) => Array.from(document.querySelectorAll(sel))
  const pad = (n) => String(n).padStart(2, '0')
  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) }
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const ico = (n, cls) => '<svg class="icon ' + (cls || '') + '"><use href="#i-' + n + '"/></svg>'
  const nl2br = (v) => esc(v).replace(/\n/g, '<br />')
  function applyTheme(id) {
    const theme = THEMES.find((t) => t.id === id) || THEMES[0]
    document.documentElement.dataset.theme = theme.id
    if (state.profile) state.profile.theme = theme.id
  }

  function toast(message, type) {
    const el = document.createElement('div')
    el.className = 'toast' + (type ? ' ' + type : '')
    el.textContent = message
    $('#toast-wrap').appendChild(el)
    setTimeout(() => el.remove(), 3600)
  }

  function ensureSession() {
    if (!state.session) state.session = { user: { id: 'local', name: (state.profile && state.profile.display_name) || '研究者' } }
    return state.session
  }

  /* ---------------- 本地数据层 ---------------- */
  const TABLE_KEY = {
    papers: 'papers', daily_picks: 'picks', tasks: 'tasks', projects: 'projects',
    milestones: 'milestones', feed_items: 'feeds', focus_sessions: 'sessions'
  }

  function bucket(table) {
    const key = TABLE_KEY[table]
    if (!key) throw new Error('未知数据表：' + table)
    if (!state[key]) state[key] = []
    return state[key]
  }

  async function persist() {
    await desktop.saveData({
      profile: state.profile,
      pet: state.pet,
      papers: state.papers,
      daily_picks: state.picks,
      tasks: state.tasks,
      projects: state.projects,
      milestones: state.milestones,
      feed_items: state.feeds,
      focus_sessions: state.sessions,
      ai_conversations: state.aiConversations,
      ai_messages: state.aiMessages
    })
  }

  function nextId(rows) {
    return rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1
  }

  async function selectRows(table, opts) {
    opts = opts || {}
    let rows = bucket(table).slice()
    if (opts.eq) Object.entries(opts.eq).forEach(([k, v]) => { rows = rows.filter((r) => String(r[k]) === String(v)) })
    if (opts.order) {
      rows.sort((a, b) => {
        const av = a[opts.order], bv = b[opts.order]
        if (av === bv) return 0
        return (av > bv ? 1 : -1) * (opts.ascending === false ? -1 : 1)
      })
    }
    if (opts.limit) rows = rows.slice(0, opts.limit)
    return rows
  }

  async function insertRow(table, row) {
    const rows = bucket(table)
    const created = Object.assign({ id: nextId(rows), created_at: new Date().toISOString() }, row)
    rows.unshift(created)
    await persist()
    return created
  }

  async function insertRows(table, items) {
    const rows = bucket(table)
    const start = nextId(rows)
    const created = items.map((item, i) => Object.assign({ id: start + i, created_at: new Date().toISOString() }, item))
    rows.unshift.apply(rows, created)
    await persist()
    return created
  }

  async function updateRow(table, id, patch) {
    const rows = bucket(table)
    const index = rows.findIndex((row) => row.id === id)
    if (index < 0) throw new Error('记录不存在或已被删除')
    rows[index] = Object.assign({}, rows[index], patch)
    await persist()
    return rows[index]
  }

  async function deleteRow(table, id) {
    const rows = bucket(table)
    const index = rows.findIndex((row) => row.id === id)
    if (index < 0) return 0
    rows.splice(index, 1)
    await persist()
    return 1
  }

  async function loadWorkspace() {
    const data = await desktop.loadData()
    state.profile = Object.assign({ id: 1, display_name: '', interests: DEFAULT_INTERESTS, daily_count: 5, sci_years: '1', sci_sort: 'relevance', sci_min_if: 0, sci_keyword: '', translate_abstract: false, theme: 'indigo-light' }, data.profile || {})
    const petData = data.pet || {}
    state.pet = Object.assign({}, DEFAULT_PET, petData, {
      reminders: Array.isArray(petData.reminders) && petData.reminders.length ? petData.reminders : DEFAULT_PET.reminders,
      checkins: petData.checkins || {},
      notified: petData.notified || {}
    })
    applyTheme(state.profile.theme || 'indigo-light')
    state.sci.years = state.profile.sci_years || '1'
    state.sci.sort = state.profile.sci_sort || 'relevance'
    state.sci.minIf = state.profile.sci_min_if || 0
    state.sci.keyword = state.profile.sci_keyword || ''
    state.papers = data.papers || []
    state.picks = data.daily_picks || []
    state.tasks = data.tasks || []
    state.projects = data.projects || []
    state.milestones = data.milestones || []
    state.feeds = data.feed_items || []
    state.sessions = data.focus_sessions || []
    state.aiConversations = data.ai_conversations || []
    state.aiMessages = data.ai_messages || []
    state.aiActiveId = state.aiConversations.length ? state.aiConversations[0].id : null
    state.session = { user: { id: 'local', name: state.profile.display_name || '研究者' } }
    state.aiModel = state.profile.ai_model || 'local-offline'
    await persist()
    const picks = state.picks.filter((p) => p.pick_date === todayISO()).sort((a, b) => a.rank - b.rank)
    if (!picks.length) {
      try { await refreshDailyPicks(false) } catch (e) { /* 在页面中显示重试入口 */ }
    } else if (!picks.every((p) => p.matchScore != null)) {
      // 旧版本缓存没有相关度校验，升级后自动重新检索一次
      try { await refreshDailyPicks(true) } catch (e) { /* 保留旧缓存 */ }
    }
  }

  /* ---------------- 本地启动 ---------------- */
  async function restoreAuth() {
    await enterApp()
  }

  async function enterApp() {
    $('#boot-screen').classList.add('hidden')
    $('#login-screen').classList.add('hidden')
    $('#app-shell').classList.remove('hidden')
    $('#date-chip').textContent = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })
    try {
      await loadWorkspace()
      $('#user-avatar').textContent = ((state.profile.display_name || '研').trim().charAt(0) || '研').toUpperCase()
      renderView('overview')
      loadModelsQuietly()
    } catch (e) {
      toast('本地数据加载失败：' + friendly(e), 'error')
      renderView('overview')
    }
  }

  function friendly(error) {
    const msg = error && error.message ? error.message : String(error || '未知错误')
    if (/permission|42501/i.test(msg)) return '没有访问权限，请重新登录'
    if (/network|fetch|failed/i.test(msg)) return '网络连接异常，请检查网络后重试'
    return msg
  }

  async function sendCode() {
    const account = $('#otp-account').value.trim()
    $('#account-error').textContent = ''
    $('#login-error').textContent = ''
    if (state.loginMode === 'phone') {
      if (!/^1\d{10}$/.test(account)) { $('#account-error').textContent = '请输入正确的 11 位手机号'; return }
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account)) {
      $('#account-error').textContent = '请输入正确的邮箱地址'; return
    }
    const btn = $('#send-code')
    btn.disabled = true
    try {
      const payload = state.loginMode === 'phone' ? { phone: account } : { email: account }
      const result = await cloud.auth.sendOtp(payload)
      if (result.error) throw result.error
      state.pendingOtp = Object.assign({ account: account }, result.data)
      startResendCountdown()
      toast('验证码已发送，请查收')
    } catch (e) { $('#login-error').textContent = friendly(e) }
    finally { btn.disabled = state.resendUntil > Date.now() }
  }

  function startResendCountdown() {
    state.resendUntil = Date.now() + 60000
    const btn = $('#send-code')
    const tick = () => {
      const left = Math.ceil((state.resendUntil - Date.now()) / 1000)
      if (left <= 0) { btn.disabled = false; btn.textContent = '重新发送'; return }
      btn.disabled = true
      btn.textContent = left + ' 秒后重发'
      setTimeout(tick, 1000)
    }
    tick()
  }

  async function submitOtp(event) {
    event.preventDefault()
    const account = $('#otp-account').value.trim()
    const token = $('#otp-code').value.trim()
    $('#login-error').textContent = ''
    if (!state.pendingOtp || state.pendingOtp.account !== account) {
      $('#login-error').textContent = '请先获取当前账号的验证码'
      return
    }
    if (!token) { $('#login-error').textContent = '请输入验证码'; return }
    const btn = $('#otp-submit')
    btn.disabled = true
    btn.textContent = '登录中…'
    try {
      const base = state.loginMode === 'phone'
        ? { phone: state.pendingOtp.account }
        : { email: state.pendingOtp.account }
      const result = await cloud.auth.verifyOtp(Object.assign(base, {
        verificationId: state.pendingOtp.verificationId,
        isExistingUser: state.pendingOtp.isExistingUser,
        token: token
      }))
      if (result.error) throw result.error
      state.session = result.data
      state.pendingOtp = null
      await enterApp()
    } catch (e) { $('#login-error').textContent = friendly(e) }
    finally { btn.disabled = false; btn.textContent = '登录 / 注册' }
  }

  async function wechatLogin() {
    try {
      const result = await cloud.auth.signInWithOAuth({ provider: 'wechat', redirectTo: location.origin })
      if (result.error) throw result.error
      location.assign(result.data.url)
    } catch (e) { toast(friendly(e), 'error') }
  }

  async function signOut() {
    await cloud.auth.signOut()
    state.session = null
    Object.keys(state).forEach((k) => { if (Array.isArray(state[k])) state[k] = [] })
    state.profile = null
    $('#app-shell').classList.add('hidden')
    showLogin()
  }

  /* ---------------- AI ---------------- */
  async function loadModelsQuietly() {
    try { state.models = await cloud.llm.models.list() || [] } catch (e) { state.models = [] }
  }

  function pickModel() {
    const usable = state.models.filter((m) => m.disabled !== true && !/image|video/i.test(m.id))
    if (!usable.length) return null
    return usable.find((m) => m.id === state.aiModel) || usable[0]
  }

  async function aiComplete(prompt, system, key) {
    if (key && state.busy[key]) return null
    if (key) state.busy[key] = true
    if (!state.models.length) await loadModelsQuietly()
    const model = pickModel()
    if (!model) { toast('当前没有可用的 AI 模型', 'error'); if (key) state.busy[key] = false; return null }
    let output = ''
    try {
      for await (const chunk of cloud.llm.chat.completions.create({
        model: model.id,
        messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
        stream: true,
        temperature: 0.7
      })) {
        const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta
        if (delta && delta.content) output += delta.content
      }
      return output.trim()
    } catch (e) {
      toast('AI 调用失败：' + friendly(e), 'error')
      return null
    } finally { if (key) state.busy[key] = false }
  }

  function showAI(title, content, footHtml) {
    openModal(title, '<div class="ai-output">' + (content ? nl2br(content) : '未获得有效结果，请稍后重试。') + '</div>', footHtml || '<button class="btn btn-outline" data-action="close-modal">关闭</button>')
  }

  async function aiBriefing() {
    const done = state.tasks.filter((t) => t.task_date === todayISO() && t.done).length
    const total = state.tasks.filter((t) => t.task_date === todayISO()).length
    const picks = todayPicks().map((p, i) => (i + 1) + '. ' + p.title).join('\n')
    const projects = state.projects.filter((p) => p.status === 'active').map((p) => p.name + '（' + p.progress + '%）').join('、')
    const feeds = state.feeds.slice(0, 5).map((f) => f.title).join('、')
    const prompt = '请基于以下个人科研工作台数据，写一份 250 字以内的今日科研简报：\n今日任务：' + done + '/' + total + ' 已完成\n精选文献：\n' + (picks || '暂无') + '\n进行中项目：' + (projects || '暂无') + '\n最新资讯：' + (feeds || '暂无') + '\n要求：中文、简洁、给出一条最值得优先处理的建议，不要编造未提供的信息。'
    const result = await aiComplete(prompt, 'You are a helpful research assistant. Be concise and do not invent facts.', 'brief')
    if (result) showAI('今日科研简报', result, '<button class="btn btn-primary" data-action="close-modal">知道了</button>')
  }

  async function aiPaperSummary(id) {
    const paper = state.papers.find((p) => p.id === id) || todayPicks().find((p) => p.id === id)
    if (!paper) return
    const prompt = '请用中文为研究者速读下面的文献，严格按四段输出：一句话概括 / 核心贡献 / 局限与疑问 / 可能的研究启发。不要虚构论文未给出的具体数据。\n标题：' + paper.title + '\n作者：' + (paper.authors || '未知') + '\n摘要：' + (paper.abstract || '暂无摘要')
    const result = await aiComplete(prompt, 'You are a helpful research assistant. Be concise and do not invent facts.', 'paper-' + id)
    if (result) showAI('AI 文献速读', result, '<button class="btn btn-outline" data-action="close-modal">关闭</button>' + (paper.url ? '<a class="btn btn-primary" href="' + esc(paper.url) + '" target="_blank" rel="noopener">阅读原文</a>' : ''))
  }

  async function aiIdea() {
    const interests = (state.profile && state.profile.interests || []).join('、')
    const prompt = '我的研究方向是：' + (interests || '未填写') + '。请给出 3 个值得尝试的小而具体的研究切入点，每个包含一句话题目和一句可执行下一步。中文，简洁，不要空泛。'
    const result = await aiComplete(prompt, 'You are a helpful research assistant. Be concise and do not invent facts.', 'idea')
    if (result) showAI('灵感生成器', result, '<button class="btn btn-primary" data-action="close-modal">收下灵感</button>')
  }

  /* ---------------- 每日精选 ---------------- */
  function todayPicks() {
    return state.picks.filter((p) => p.pick_date === todayISO()).sort((a, b) => a.rank - b.rank)
  }

  function abstractFromInverted(inv) {
    if (!inv) return ''
    const words = []
    Object.keys(inv).forEach((w) => (inv[w] || []).forEach((pos) => { words[pos] = w }))
    return words.filter(Boolean).join(' ')
  }

  function yearsAgoISO(years) {
    const d = new Date()
    d.setFullYear(d.getFullYear() - (Number(years) || 1))
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
  }

  const STOP_WORDS = ['a', 'an', 'the', 'of', 'for', 'with', 'and', 'in', 'on', 'using', 'based', 'via', 'from', 'to', 'by', 'study', 'studies', 'research', 'analysis', 'approach', 'approaches', 'method', 'methods', 'paper', 'new', 'effect', 'effects', 'review', 'based']
  const TERM_DICT = {
    '人工智能': 'artificial intelligence', 'AI': 'artificial intelligence', '机器学习': 'machine learning',
    '深度学习': 'deep learning', '神经网络': 'neural network', '图神经网络': 'graph neural network',
    '自然语言处理': 'natural language processing', '大语言模型': 'large language model',
    '大模型': 'large language model', '计算机视觉': 'computer vision', '材料科学': 'materials science',
    '新能源': 'new energy', '碳中和': 'carbon neutrality', '生物医学': 'biomedical',
    '气候变化': 'climate change', '机器人': 'robot', '半导体': 'semiconductor',
    '药物发现': 'drug discovery', '基因编辑': 'gene editing', '量子计算': 'quantum computing',
    '区块链': 'blockchain', '数据安全': 'data security', '供应链': 'supply chain',
    '智慧城市': 'smart city', '遥感': 'remote sensing', '催化': 'catalysis'
  }
  const CJK_RE = /[\u3400-\u9fff]/

  function splitKeywords(raw) {
    return String(raw || '').split(/[,，、;；\n]+/).map((s) => s.trim()).filter(Boolean)
      .filter((s, i, arr) => arr.indexOf(s) === i).slice(0, 6)
  }

  function termRegex(term) {
    return new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es)?\\b', 'i')
  }

  function queryTerms(phrase) {
    return String(phrase || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/)
      .filter((t) => t.length > 1 && STOP_WORDS.indexOf(t) < 0)
  }

  function relevanceOf(paper, terms, phrase) {
    const title = String(paper.title || '').toLowerCase()
    const abstract = String(paper.abstract || '').toLowerCase()
    if (!terms.length) return { score: 0.5, matched: [], total: 0 }
    const matched = terms.filter((t) => { const re = termRegex(t); return re.test(title) || re.test(abstract) })
    const inTitle = terms.filter((t) => termRegex(t).test(title))
    let score = matched.length / terms.length
    if (inTitle.length === terms.length) score = 1
    else score = Math.min(1, score + inTitle.length / terms.length * 0.12)
    if (phrase && title.indexOf(String(phrase).toLowerCase()) >= 0) score = 1
    return { score: Math.round(score * 100) / 100, matched: matched, total: terms.length }
  }

  async function keywordToEnglish(text) {
    const key = String(text || '').trim()
    if (!key || !CJK_RE.test(key)) return key
    if (state.keywordEnCache[key]) return state.keywordEnCache[key]
    let result = TERM_DICT[key]
    if (!result) {
      try {
        const url = 'https://zh.wikipedia.org/w/api.php?action=query&titles=' + encodeURIComponent(key) +
          '&prop=langlinks&lllang=en&format=json&redirects=1'
        const json = await desktop.fetchJson(url)
        const page = json && json.query && Object.values(json.query.pages || {})[0]
        const link = page && page.langlinks && page.langlinks[0] && (page.langlinks[0]['*'] || page.langlinks[0].title)
        if (link && !CJK_RE.test(link)) result = link
      } catch (e) { /* 改用翻译服务 */ }
    }
    if (!result || CJK_RE.test(result)) {
      try {
        const translated = await desktop.fetchTranslate({ text: key, from: 'zh-CN', to: 'en' })
        if (translated && !CJK_RE.test(translated)) result = translated
      } catch (e) { /* 保留原词 */ }
    }
    result = String(result || key).trim()
    state.keywordEnCache[key] = result
    return result
  }

  async function fetchOpenAlex(phraseInput, count, options) {
    options = options || {}
    const years = options.years || state.sci.years || '1'
    const sort = options.sort || state.sci.sort || 'relevance'
    const minIf = Number(options.minIf != null ? options.minIf : state.sci.minIf) || 0
    const raw = options.raw || phraseInput
    const phrase = String(phraseInput || '').replace(/["',]/g, ' ').replace(/\s+/g, ' ').trim()
    if (!phrase) return []
    const terms = queryTerms(phrase)
    const from = years === 'all' ? '1900-01-01' : yearsAgoISO(years)
    const url = new URL('https://api.openalex.org/works')
    url.searchParams.set('filter', 'title_and_abstract.search:' + phrase + ',from_publication_date:' + from +
      ',type:article,primary_location.source.type:journal,language:en')
    url.searchParams.set('per-page', String(Math.min(100, Math.max(count * 12, 60))))
    url.searchParams.set('select', 'id,title,publication_year,publication_date,authorships,primary_location,abstract_inverted_index,cited_by_count,doi')
    const json = await desktop.fetchJson(url.toString())
    let items = (json.results || []).map((w) => {
      const authors = (w.authorships || []).slice(0, 4).map((a) => a.author && a.author.display_name).filter(Boolean).join(', ')
      const source = (w.primary_location && w.primary_location.source) || {}
      const link = (w.primary_location && w.primary_location.landing_page_url) || w.doi || w.id
      return {
        title: w.title || '未命名文献',
        authors: authors,
        year: w.publication_year || null,
        published: w.publication_date || '',
        venue: source.display_name || 'OpenAlex',
        issn: source.issn || [],
        abstract: abstractFromInverted(w.abstract_inverted_index),
        url: link,
        doi: w.doi || '',
        cited_by_count: w.cited_by_count || 0
      }
    }).filter((p) => p.title)

    items = items.map((p) => {
      const rel = relevanceOf(p, terms, phrase)
      return Object.assign(p, {
        matchScore: rel.score, matchedTerms: rel.matched, termTotal: rel.total,
        queryEn: phrase, queryRaw: raw,
        reason: '关键词「' + raw + '」' + (raw.toLowerCase() === phrase.toLowerCase() ? '' : '（英文检索：' + phrase + '）') +
          ' · 匹配 ' + rel.matched.length + '/' + rel.total + ' 个词 · ' +
          (years === 'all' ? '不限年份' : years + ' 年内') + ' SCI 期刊 · 被引 ' + (p.cited_by_count || 0) + ' 次'
      })
    }).filter((p) => p.termTotal === 0 || p.matchScore >= 0.6)

    if (items.length) {
      try {
        const metas = await desktop.lookupJournals(items.map((p) => ({ name: p.venue, issn: p.issn })))
        items = items.map((p, i) => {
          const meta = metas && metas[i]
          return meta ? Object.assign(p, {
            jif: meta.jif, quartile: meta.quartile, journal_category: meta.category,
            journal_edition: meta.edition, journal_year: meta.year
          }) : p
        })
      } catch (e) { /* 期刊元数据不可用时仍保留题录 */ }
    }
    if (minIf > 0) items = items.filter((p) => (p.jif || 0) >= minIf)
    if (sort === 'cited') items.sort((a, b) => (b.cited_by_count || 0) - (a.cited_by_count || 0) || b.matchScore - a.matchScore)
    else if (sort === 'recent') items.sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')) || b.matchScore - a.matchScore)
    else items.sort((a, b) => b.matchScore - a.matchScore || (b.cited_by_count || 0) - (a.cited_by_count || 0))
    return items.slice(0, Math.max(count * 3, 15))
  }

  async function translatePick(id, quiet) {
    const pick = state.picks.find((p) => p.id === id)
    if (!pick || pick.abstract_zh || !pick.abstract) return
    if (!quiet) { state.busy['translate-' + id] = true; renderDaily() }
    try {
      const translated = await desktop.fetchTranslate({ text: pick.abstract, from: 'en', to: 'zh-CN' })
      if (!translated) throw new Error('翻译服务暂无响应')
      const updated = await updateRow('daily_picks', id, { abstract_zh: translated })
      state.picks = state.picks.map((p) => p.id === id ? updated : p)
      if (!quiet) toast('摘要已翻译并保存到本机', 'success')
    } catch (e) {
      if (!quiet) toast('翻译失败：' + friendly(e), 'error')
    } finally {
      if (!quiet) {
        state.busy['translate-' + id] = false
        if (state.view === 'daily') renderDaily()
      }
    }
  }

  async function translatePicksInBackground(ids) {
    for (const id of ids) {
      try { await translatePick(id, true) } catch (e) { /* 静默继续 */ }
    }
    if (state.view === 'daily') renderDaily()
    toast('今日精选摘要翻译已完成', 'success')
  }

  async function refreshDailyPicks(force, options) {
    options = options || {}
    const count = Math.max(1, Math.min(10, state.profile && state.profile.daily_count || 5))
    const interests = (state.profile && state.profile.interests || DEFAULT_INTERESTS).length ? state.profile.interests : DEFAULT_INTERESTS
    const fallback = interests[Math.floor(Math.random() * interests.length)] || ''
    const keywords = splitKeywords(options.keyword !== undefined ? options.keyword : (state.sci.keyword || fallback))
    if (!keywords.length) throw new Error('请输入检索关键词')
    state.sci.keyword = keywords.join('，')
    if (options.years) state.sci.years = options.years
    if (options.sort) state.sci.sort = options.sort
    if (options.minIf !== undefined) state.sci.minIf = Number(options.minIf) || 0
    state.profile.sci_keyword = state.sci.keyword
    state.profile.sci_years = state.sci.years
    state.profile.sci_sort = state.sci.sort
    state.profile.sci_min_if = state.sci.minIf
    await persist()

    toast('正在检索 SCI 期刊：' + keywords.join(' / ') + '…')
    const groups = []
    for (const raw of keywords) {
      const english = await keywordToEnglish(raw)
      try {
        const items = await fetchOpenAlex(english, count, Object.assign({}, options, { raw: raw }))
        groups.push({ raw: raw, items: items })
      } catch (e) { /* 单个关键词失败不影响其他关键词 */ }
    }
    if (!groups.some((g) => g.items.length)) throw new Error('没有符合条件的论文，请放宽时间范围或降低影响因子门槛')

    const merged = []
    const seen = new Set()
    const take = (item) => {
      const key = String(item.doi || item.title).toLowerCase()
      if (seen.has(key)) return false
      seen.add(key); merged.push(Object.assign({}, item, { topic: item.queryRaw || keywords[0] }))
      return true
    }
    for (let i = 0; merged.length < count; i++) {
      let added = false
      for (const group of groups) {
        if (!group.items[i]) continue
        if (take(group.items[i])) added = true
        if (merged.length >= count) break
      }
      if (!added) break
    }
    if (merged.length < count) {
      for (const group of groups) {
        for (const item of group.items) {
          take(item)
          if (merged.length >= count) break
        }
        if (merged.length >= count) break
      }
    }
    if (force) for (const p of todayPicks()) await deleteRow('daily_picks', p.id)
    const rows = merged.slice(0, count).map((p, i) => Object.assign({ pick_date: todayISO(), rank: i + 1 }, p))
    const created = await insertRows('daily_picks', rows)
    state.picks = created.concat(state.picks.filter((p) => p.pick_date !== todayISO()))
    toast('已更新今日 ' + created.length + ' 篇精选（匹配关键词后筛选）', 'success')
    if (state.profile.translate_abstract) translatePicksInBackground(created.map((p) => p.id))
  }

  /* ---------------- 资讯 ---------------- */
  function stripHtml(html) {
    const div = document.createElement('div')
    div.innerHTML = String(html || '')
    return (div.textContent || '').replace(/\s+/g, ' ').trim()
  }

  function feedRowsFromRss(items, meta) {
    const known = new Set(state.feeds.map((f) => f.url))
    const rows = []
    ;(items || []).forEach((item) => {
      const link = item.link || item.guid
      if (!link || known.has(link)) return
      known.add(link)
      rows.push(Object.assign({
        title: stripHtml(item.title),
        source: stripHtml(item.source || meta.name || 'Google 新闻'),
        url: link,
        summary: stripHtml(item.description || '').slice(0, 300),
        published_at: item.pubDate || '',
        image_url: item.image || '',
        image_path: '',
        faved: false
      }, meta))
    })
    return rows
  }

  async function cacheFeedImages(rows) {
    const queue = (rows || []).filter((r) => r.image_url)
    for (let i = 0; i < queue.length; i += 8) {
      const batch = queue.slice(i, i + 8)
      const paths = await Promise.all(batch.map((r) => desktop.cacheImage(r.image_url).catch(() => '')))
      batch.forEach((r, j) => { if (paths[j]) r.image_path = paths[j] })
    }
    return rows
  }

  async function refreshFeed(kind, options) {
    options = options || {}
    const key = 'feed-' + kind
    if (state.busy[key]) return
    state.busy[key] = true
    renderView(state.view)
    let sources = FEED_SOURCES[kind]
    if (kind === 'industry' && options.keyword) {
      sources = [{ name: '关键词：' + options.keyword, url: newsSearchUrl(options.keyword), category: '关键词检索' }]
      state.feedKeyword.industry = options.keyword
    }
    let added = 0
    try {
      for (const src of sources) {
        try {
          const items = await desktop.fetchRss(src.url)
          const rows = feedRowsFromRss(items, { kind: kind, category: src.category, keyword: options.keyword || '' }).slice(0, 20)
          await cacheFeedImages(rows)
          if (rows.length) { await insertRows('feed_items', rows); added += rows.length }
        } catch (e) { /* 单个源失败不影响其他源 */ }
      }
      await loadFeedRows()
      toast(added ? '已更新 ' + added + ' 条资讯' : '暂无新增资讯，请稍后再试', added ? 'success' : '')
    } catch (e) { toast(friendly(e), 'error') }
    finally { state.busy[key] = false; if (state.view === kind) renderView(kind) }
  }

  async function refreshNews(section) {
    const key = 'feed-world'
    if (state.busy[key]) return
    state.busy[key] = true
    const cfg = NEWS_SECTIONS.find((s) => s.key === section) || NEWS_SECTIONS[0]
    state.newsSection = cfg.key
    renderView(state.view)
    try {
      const items = await desktop.fetchRss(newsSearchUrl(cfg.query))
      const rows = feedRowsFromRss(items, { kind: 'world', category: cfg.key, section: cfg.key }).slice(0, 20)
      await cacheFeedImages(rows)
      if (rows.length) {
        await insertRows('feed_items', rows)
        toast('已更新 ' + rows.length + ' 条' + cfg.key + '热门资讯', 'success')
      } else toast('该板块暂无新增资讯', '')
      await loadFeedRows()
    } catch (e) { toast('资讯加载失败：' + friendly(e), 'error') }
    finally { state.busy[key] = false; if (state.view === 'news') renderNews() }
  }

  async function loadFeedRows() {
    const rows = await selectRows('feed_items', { order: 'created_at', ascending: false, limit: 300 })
    state.feeds = rows
  }

  /* ---------------- 视图切换 ---------------- */
  function renderView(view) {
    state.view = view
    $$('.view').forEach((el) => el.classList.toggle('hidden', el.id !== 'view-' + view))
    $$('.nav-item[data-view]').forEach((el) => el.classList.toggle('active', el.dataset.view === view))
    const meta = VIEW_META[view] || ['', '']
    $('#view-title').textContent = meta[0]
    $('#view-subtitle').textContent = meta[1]
    $('#sidebar').classList.remove('open')
    const renderers = { overview: renderOverview, daily: renderDaily, library: renderLibrary, tasks: renderTasks, projects: renderProjects, ai: renderAi, industry: () => renderFeed('industry'), news: renderNews, break: renderBreak, settings: renderSettings }
    ;(renderers[view] || renderOverview)()

    if (view === 'settings' && !state.models.length) {
      loadModelsQuietly().then(() => { if (state.view === 'settings') renderSettings() })
    }
    if (view === 'industry' && !state.feedAttempted.industry && !state.feeds.some((f) => f.kind === 'industry')) {
      state.feedAttempted.industry = true
      refreshFeed('industry')
    }
    if (view === 'news' && !state.feeds.some((f) => f.kind === 'world' && f.section === state.newsSection)) {
      refreshNews(state.newsSection)
    }
  }

  function setContent(view, html) { $('#view-' + view).innerHTML = html }

  function renderOverview() {
    const done = state.tasks.filter((t) => t.task_date === todayISO() && t.done).length
    const total = state.tasks.filter((t) => t.task_date === todayISO()).length
    const active = state.projects.filter((p) => p.status === 'active').length
    const focus = state.sessions.reduce((s, x) => s + (x.minutes || 0), 0)
    const picks = todayPicks()
    const quote = QUOTES[state.quoteIndex % QUOTES.length]
    const tasks = state.tasks.filter((t) => t.task_date === todayISO()).sort((a, b) => Number(a.done) - Number(b.done))
    const projects = state.projects.filter((p) => p.status === 'active').slice(0, 3)
    const feeds = state.feeds.slice(0, 5)

    let html = '<div class="hero"><div class="hero-kicker">TODAY · 今日科研</div><h2>' + greet() + '，' + esc((state.profile && state.profile.display_name) || '研究者') + '</h2>'
    html += '<p>' + esc(quote.text) + ' <span class="muted">—— ' + esc(quote.from) + '</span></p>'
    html += '<div class="hero-actions"><button class="btn btn-primary" data-action="go" data-view="daily">' + ico('spark') + '查看今日精选</button>'
    html += '<button class="btn btn-outline" data-action="ai-brief">' + ico('brain') + '生成今日简报</button>'
    html += '<button class="btn btn-outline" data-action="go" data-view="tasks">' + ico('check') + '规划今日任务</button></div></div>'

    html += '<div class="grid grid-4" style="margin-top:18px">'
    html += stat('今日任务', done + '<span class="muted" style="font-size:15px"> / ' + total + '</span>', '完成率 ' + (total ? Math.round(done / total * 100) : 0) + '%')
    html += stat('文献馆藏', String(state.papers.length), '今日精选 ' + picks.length + ' 篇')
    html += stat('进行中项目', String(active), '共 ' + state.projects.length + ' 个项目')
    html += stat('累计专注', focus + '<span class="muted" style="font-size:15px"> 分钟</span>', '来自番茄计时记录')
    html += '</div>'

    html += '<div class="grid grid-2" style="margin-top:18px">'
    html += '<div class="card"><div class="card-head"><div><h3 class="card-title">今日精选文献</h3><p class="card-sub">按你的研究方向自动筛选</p></div><button class="btn btn-ghost btn-sm" data-action="go" data-view="daily">全部' + ico('chevron') + '</button></div>'
    if (!picks.length) html += '<div class="empty">今日文献尚未生成，前往「每日精选」重试。</div>'
    else html += '<div class="stack">' + picks.slice(0, 3).map((p) => miniPaper(p)).join('') + '</div>'
    html += '</div>'

    html += '<div class="card"><div class="card-head"><div><h3 class="card-title">今日任务</h3><p class="card-sub">完成一件，就划掉一件</p></div><button class="btn btn-ghost btn-sm" data-action="go" data-view="tasks">管理' + ico('chevron') + '</button></div>'
    if (!tasks.length) html += '<div class="empty">还没有安排今天的任务。</div>'
    else html += '<div class="stack">' + tasks.slice(0, 5).map((t) => taskRow(t, false)).join('') + '</div>'
    html += '</div></div>'

    html += '<div class="grid grid-2" style="margin-top:18px">'
    html += '<div class="card"><div class="card-head"><div><h3 class="card-title">项目进度</h3><p class="card-sub">进行中的研究项目</p></div><button class="btn btn-ghost btn-sm" data-action="go" data-view="projects">全部' + ico('chevron') + '</button></div>'
    if (!projects.length) html += '<div class="empty">还没有项目，去「项目进度」建一个吧。</div>'
    else html += projects.map((p) => '<div style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:10px"><strong style="font-size:13px">' + esc(p.name) + '</strong><span class="tiny muted">' + (p.progress || 0) + '%</span></div><div class="progress-track" style="margin-top:7px"><div class="progress-fill" style="width:' + (p.progress || 0) + '%"></div></div></div>').join('')
    html += '</div>'

    html += '<div class="card"><div class="card-head"><div><h3 class="card-title">资讯速览</h3><p class="card-sub">行业与全球动态</p></div><button class="btn btn-ghost btn-sm" data-action="go" data-view="news">更多' + ico('chevron') + '</button></div>'
    if (!feeds.length) html += '<div class="empty">暂无资讯，前往「行业资讯」或「全球新闻」刷新。</div>'
    else html += feeds.map((f, i) => '<div class="paper-row"><span class="feed-index">' + (i + 1) + '</span><div><h4><a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.title) + '</a></h4><div class="feed-meta"><span>' + esc(f.source) + '</span><span>' + esc(f.category || '') + '</span></div></div></div>').join('')
    html += '</div></div>'
    setContent('overview', html)
  }

  function greet() {
    const h = new Date().getHours()
    if (h < 6) return '夜深了'
    if (h < 11) return '早上好'
    if (h < 14) return '中午好'
    if (h < 18) return '下午好'
    return '晚上好'
  }

  function stat(label, value, foot) {
    return '<div class="stat-card"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + value + '</div><div class="stat-foot">' + esc(foot) + '</div></div>'
  }

  function miniPaper(p) {
    return '<div class="paper-row"><span class="paper-rank">' + (p.rank || 1) + '</span><div style="min-width:0"><h4><a href="' + esc(p.url || '#') + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></h4><div class="feed-meta"><span>' + esc(p.venue || '') + '</span><span>' + esc(p.year || '') + '</span><span>' + esc(String(p.authors || '').slice(0, 60)) + '</span></div></div></div>'
  }

  function taskRow(t, withActions) {
    return '<div class="task-item' + (t.done ? ' done' : '') + '"><button class="task-check' + (t.done ? ' done' : '') + '" data-action="toggle-task" data-id="' + t.id + '">' + ico('check') + '</button><div style="min-width:0"><div class="task-title">' + esc(t.title) + '</div><div class="task-meta"><span class="badge ' + priorityClass(t.priority) + '">' + priorityText(t.priority) + '</span>' + (t.note ? '<span>' + esc(t.note) + '</span>' : '') + (t.minutes ? '<span>专注 ' + t.minutes + ' 分钟</span>' : '') + '</div></div>' + (withActions ? '<div class="task-actions"><button class="icon-btn" title="开始专注" data-action="focus-task" data-id="' + t.id + '">' + ico('clock') + '</button><button class="icon-btn" title="删除" data-action="delete-task" data-id="' + t.id + '">' + ico('trash') + '</button></div>' : '') + '</div>'
  }

  function priorityClass(p) { return p === 'high' ? 'red' : p === 'medium' ? 'amber' : '' }
  function priorityText(p) { return p === 'high' ? '高优先' : p === 'medium' ? '中优先' : '常规' }

  /* ---------------- 每日精选视图 ---------------- */
  function journalBadges(p, showMissing) {
    let s = ''
    if (p.quartile) s += '<span class="badge ' + (p.quartile === 'Q1' ? 'green' : p.quartile === 'Q2' ? 'primary' : 'amber') + '">' + esc(p.quartile) + ' 区</span>'
    if (p.jif) s += '<span class="badge teal">IF ' + esc(p.jif) + '</span>'
    if (p.journal_edition) s += '<span class="badge">' + esc(p.journal_edition) + '</span>'
    if (!p.quartile && !p.jif && showMissing) s += '<span class="badge">JCR 未收录</span>'
    return s
  }

  function renderDaily() {
    const picks = todayPicks()
    const interests = (state.profile && state.profile.interests) || []
    const years = state.sci.years || '1'
    const sort = state.sci.sort || 'relevance'
    let html = '<div class="card"><div class="card-head"><div><h3 class="card-title">今日五篇精选 · ' + esc(todayISO()) + '</h3><p class="card-sub">按关键词限定检索标题与摘要，逐篇校验相关度；影响因子与分区来自内置 JCR 2025 数据</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-action="sci-search"' + (state.busy.daily ? ' disabled' : '') + '>' + ico('search') + (state.busy.daily ? '检索中…' : '实时检索') + '</button><button class="btn btn-outline btn-sm" data-action="refresh-daily"' + (state.busy.daily ? ' disabled' : '') + '>' + ico('refresh') + '换一批</button><button class="btn btn-ghost btn-sm" data-action="go" data-view="settings">' + ico('settings') + '高级设置</button></div></div>'
    html += '<div class="sci-toolbar">'
    html += '<div class="sci-field"><label for="sci-keyword">检索关键词</label><input id="sci-keyword" type="text" placeholder="例如：图神经网络，或 graph neural network" value="' + esc(state.sci.keyword || '') + '" /><div class="tiny muted" style="margin-top:6px">支持中文或英文；多个关键词用逗号分隔。中文自动译为英文，只保留标题/摘要命中的论文。</div></div>'
    html += '<div class="sci-field sci-small"><label for="sci-years">时间范围</label><select id="sci-years">' + [['1', '一年内'], ['3', '三年内'], ['5', '五年内'], ['all', '不限年份']].map(([v, label]) => '<option value="' + v + '"' + (years === v ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></div>'
    html += '<div class="sci-field sci-small"><label for="sci-sort">排序</label><select id="sci-sort">' + [['relevance', '相关度优先'], ['cited', '被引最多'], ['recent', '最新发表']].map(([v, label]) => '<option value="' + v + '"' + (sort === v ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></div>'
    html += '<div class="sci-field sci-tiny"><label for="sci-min-if">最低 IF</label><input id="sci-min-if" type="number" min="0" step="0.1" value="' + esc(state.sci.minIf || 0) + '" /></div>'
    html += '</div>'
    html += '<div class="chips">' + interests.map((i) => '<button class="chip' + (state.sci.keyword === i ? ' active' : '') + '" data-action="sci-chip" data-q="' + esc(i) + '">' + esc(i) + '</button>').join('') + '</div></div>'
    html += '<div class="stack" style="margin-top:18px">'
    if (!picks.length) {
      html += '<div class="card"><div class="empty"><div class="empty-mark">' + ico('spark') + '</div>今日文献还没有生成，输入关键词后点击「实时检索」。<br /><button class="btn btn-primary btn-sm" style="margin-top:12px" data-action="refresh-daily">按研究方向检索</button></div></div>'
    } else {
      picks.forEach((p) => {
        html += '<article class="paper-card"><span class="paper-rank">' + p.rank + '</span><div class="paper-main">'
        html += '<h3 class="paper-title"><a href="' + esc(p.url || '#') + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></h3>'
        html += '<div class="paper-meta"><span>' + esc(p.authors || '作者未知') + '</span><span class="venue-name">' + esc(p.venue || '') + '</span><span>' + esc(p.year || '') + '</span>' + (p.matchScore != null ? '<span class="badge teal">相关度 ' + Math.round(p.matchScore * 100) + '%</span>' : '') + journalBadges(p, true) + '</div>'
        if (p.journal_category) html += '<div class="tiny muted" style="margin-bottom:8px">学科：' + esc(p.journal_category) + (p.journal_year ? ' · JCR ' + esc(p.journal_year) + ' 版' : '') + (p.matchedTerms && p.matchedTerms.length ? ' · 命中词：' + esc(p.matchedTerms.join(' / ')) : '') + '</div>'
        html += '<div class="paper-reason">' + esc(p.reason || '') + '</div>'
        html += '<p class="paper-abstract">' + esc(p.abstract || '暂无摘要，可点击原文链接查看全文。') + '</p>'
        if (p.abstract_zh) html += '<div class="abstract-translated"><div class="translated-label">摘要中文翻译</div>' + esc(p.abstract_zh) + '</div>'
        html += '<div class="paper-actions"><button class="btn btn-soft btn-sm" data-action="ai-paper" data-id="' + p.id + '">' + ico('brain') + 'AI 速读</button>'
        html += '<button class="btn btn-outline btn-sm" data-action="translate-pick" data-id="' + p.id + '"' + (p.abstract_zh || !p.abstract || state.busy['translate-' + p.id] ? ' disabled' : '') + '>' + ico('globe') + (state.busy['translate-' + p.id] ? '翻译中…' : p.abstract_zh ? '已翻译' : '翻译摘要') + '</button>'
        html += '<button class="btn btn-outline btn-sm" data-action="save-pick" data-id="' + p.id + '"' + (p.saved ? ' disabled' : '') + '>' + ico('book') + (p.saved ? '已入库' : '加入文献库') + '</button>'
        html += '<button class="btn btn-outline btn-sm" data-action="read-pick" data-id="' + p.id + '">' + ico('check') + (p.is_read ? '已读' : '标记已读') + '</button>'
        if (p.url) html += '<a class="btn btn-ghost btn-sm" href="' + esc(p.url) + '" target="_blank" rel="noopener">原文' + ico('external') + '</a>'
        html += '</div></div></article>'
      })
    }
    html += '</div>'
    setContent('daily', html)
  }

  /* ---------------- 文献库 ---------------- */
  function renderLibrary() {
    const collections = Array.from(new Set(state.papers.map((p) => p.collection || '未分类')))
    let list = state.papers.slice()
    const q = state.library.q.toLowerCase()
    if (q) list = list.filter((p) => [p.title, p.authors, p.abstract, p.tags && p.tags.join(' ')].join(' ').toLowerCase().indexOf(q) >= 0)
    if (state.library.collection !== '全部') list = list.filter((p) => (p.collection || '未分类') === state.library.collection)
    if (state.library.status !== '全部') list = list.filter((p) => p.status === state.library.status)
    let html = '<div class="card"><div class="card-head"><div><h3 class="card-title">文献管理工具</h3><p class="card-sub">支持 BibTeX / RIS 导入导出、DOI 检索、PDF 附件与阅读笔记</p></div><div style="display:flex;gap:8px;flex-wrap:wrap">'
    html += '<button class="btn btn-primary btn-sm" data-action="add-paper">' + ico('plus') + '新增文献</button>'
    html += '<button class="btn btn-outline btn-sm" data-action="doi-lookup">' + ico('search') + 'DOI 检索</button>'
    html += '<button class="btn btn-outline btn-sm" data-action="import-bib">' + ico('upload') + '导入文献</button>'
    html += '<button class="btn btn-outline btn-sm" data-action="export-bib">' + ico('download') + '导出 BibTeX</button>'
    html += '<button class="btn btn-outline btn-sm" data-action="scan-folder">' + ico('layers') + '扫描文献文件夹</button>'
    html += '<button class="btn btn-outline btn-sm" data-action="read-local-pdf">' + ico('file') + '打开本地 PDF</button>'
    html += '</div></div>'
    html += '<div class="form-row"><div><input type="search" id="lib-q" placeholder="搜索标题、作者、摘要或标签" value="' + esc(state.library.q) + '" /></div>'
    html += '<div><select id="lib-collection"><option>全部</option>' + collections.map((c) => '<option' + (state.library.collection === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>'
    html += '<div><select id="lib-status">' + ['全部', 'unread', 'reading', 'read', 'starred'].map((s) => '<option value="' + s + '"' + (state.library.status === s ? ' selected' : '') + '>' + ({ all: '全部', unread: '未读', reading: '阅读中', read: '已读', starred: '已收藏' }[s] || s) + '</option>').join('') + '</select></div></div></div>'

    html += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3 class="card-title">馆藏列表</h3><p class="card-sub">共 ' + list.length + ' 篇文献</p></div></div>'
    if (!list.length) html += '<div class="empty"><div class="empty-mark">' + ico('book') + '</div>馆藏里还没有文献。可以从今日精选收藏，或导入 BibTeX。</div>'
    else list.forEach((p) => {
      html += '<div class="paper-row"><div style="flex:1;min-width:0"><h4><a href="#" data-action="open-paper" data-id="' + p.id + '">' + esc(p.title) + '</a></h4>'
      html += '<div class="feed-meta"><span>' + esc(p.authors || '作者未知') + '</span><span>' + esc(p.venue || '') + '</span><span>' + esc(p.year || '') + '</span>' + journalBadges(p) + '<span class="badge">' + esc(p.collection || '未分类') + '</span>' + (p.status === 'starred' ? '<span class="badge amber">已收藏</span>' : '') + '</div>'
      html += '<div style="margin-top:6px">' + (p.tags || []).map((t) => '<span class="badge teal" style="margin-right:5px">' + esc(t) + '</span>').join('') + '</div></div>'
      html += '<div style="display:flex;align-items:center;gap:2px"><button class="rating" data-action="rate-paper" data-id="' + p.id + '" title="点击切换星级">' + '★'.repeat(p.rating || 0) + '☆'.repeat(5 - (p.rating || 0)) + '</button><button class="icon-btn" title="详情" data-action="open-paper" data-id="' + p.id + '">' + ico('chevron') + '</button></div></div>'
    })
    html += '</div>'
    setContent('library', html)
  }

  function bibtexExport() {
    const safe = (s) => String(s || '').replace(/[{}]/g, '')
    return state.papers.map((p, i) => {
      const key = 'yt' + (p.year || '') + String(i + 1).padStart(3, '0')
      let out = '@article{' + key + ',\n  title = {' + safe(p.title) + '},\n  author = {' + safe(p.authors || '') + '},\n  year = {' + (p.year || '') + '},\n  journal = {' + safe(p.venue || '') + '}'
      if (p.doi) out += ',\n  doi = {' + safe(p.doi) + '}'
      if (p.tags && p.tags.length) out += ',\n  keywords = {' + safe(p.tags.join(', ')) + '}'
      return out + '\n}'
    }).join('\n\n')
  }

  function parseBibtex(text) {
    const rows = []
    const re = /@(\w+)\s*\{\s*([^,]*),([\s\S]*?)\n\}/g
    let m
    while ((m = re.exec(text)) !== null) {
      const body = m[3]
      const field = (name) => {
        const f = new RegExp(name + '\\s*=\\s*(?:\\{([\\s\\S]*?)\\}|"([^"]*)")\\s*,?', 'i').exec(body)
        if (!f) return ''
        return (f[1] != null ? f[1] : f[2] || '').replace(/\s+/g, ' ').trim()
      }
      const title = field('title')
      if (!title) continue
      rows.push({
        title: title, authors: field('author'), year: parseInt(field('year'), 10) || null,
        venue: field('journal') || field('booktitle'), doi: field('doi'), url: field('url'),
        abstract: field('abstract'), tags: field('keywords') ? field('keywords').split(/[,;]/).map((x) => x.trim()).filter(Boolean) : []
      })
    }
    return rows
  }

  function parseRis(text) {
    const rows = []
    let cur = null
    text.split(/\r?\n/).forEach((line) => {
      const m = /^([A-Z][A-Z0-9])\s*-\s*(.*)$/.exec(line.trim())
      if (!m) return
      if (m[1] === 'TY') cur = { title: '', authors: '', year: null, venue: '', doi: '', url: '', abstract: '', tags: [] }
      else if (!cur) return
      const v = m[2].trim()
      if (m[1] === 'TI' || m[1] === 'T1') cur.title = v
      else if (m[1] === 'AU' || m[1] === 'A1') cur.authors = cur.authors ? cur.authors + ', ' + v : v
      else if (m[1] === 'PY' || m[1] === 'Y1') cur.year = parseInt(v, 10) || null
      else if (m[1] === 'JO' || m[1] === 'JF' || m[1] === 'T2') cur.venue = v
      else if (m[1] === 'DO') cur.doi = v
      else if (m[1] === 'UR') cur.url = v
      else if (m[1] === 'AB' || m[1] === 'N2') cur.abstract += v
      else if (m[1] === 'KW') cur.tags.push(v)
      else if (m[1] === 'ER') { if (cur.title) rows.push(cur); cur = null }
    })
    if (cur && cur.title) rows.push(cur)
    return rows
  }

  /* ---------------- 任务 ---------------- */
  function renderTasks() {
    const tasks = state.tasks.filter((t) => t.task_date === todayISO()).sort((a, b) => {
      const rank = { high: 0, medium: 1, normal: 2 }
      return (rank[a.priority] || 2) - (rank[b.priority] || 2) || Number(a.done) - Number(b.done)
    })
    const done = tasks.filter((t) => t.done).length
    const pct = tasks.length ? Math.round(done / tasks.length * 100) : 0
    const circumference = 2 * Math.PI * 36
    let html = '<div class="grid" style="grid-template-columns:300px 1fr">'
    html += '<div class="card"><div class="card-head"><h3 class="card-title">今日进度</h3></div><div class="ring-wrap"><svg class="progress-ring" viewBox="0 0 90 90"><circle class="ring-track" cx="45" cy="45" r="36"/><circle class="ring-bar" cx="45" cy="45" r="36" stroke-dasharray="' + circumference + '" stroke-dashoffset="' + (circumference * (1 - pct / 100)) + '"/></svg><div><div style="font-size:24px;font-weight:700">' + pct + '%</div><div class="tiny muted">' + done + ' / ' + tasks.length + ' 项已完成</div></div></div><div class="divider"></div><p class="tiny muted">小提示：点击任务右侧的时钟图标，可以直接为它开启一段 25 分钟专注。</p></div>'
    html += '<div class="card"><div class="card-head"><div><h3 class="card-title">任务清单 · ' + esc(todayISO()) + '</h3><p class="card-sub">按优先级排序，先做最重要的事</p></div></div>'
    html += '<div class="form-row" style="margin-bottom:16px"><div><input type="text" id="task-title" placeholder="添加一项今天要完成的任务…" /></div><div style="flex:0 0 120px"><select id="task-priority"><option value="normal">常规</option><option value="medium">中优先</option><option value="high">高优先</option></select></div><div style="flex:0 0 auto"><button class="btn btn-primary" data-action="add-task">' + ico('plus') + '添加</button></div></div>'
    if (!tasks.length) html += '<div class="empty">今天还没有任务。写下第一件想推进的事吧。</div>'
    else html += '<div class="stack">' + tasks.map((t) => taskRow(t, true)).join('') + '</div>'
    html += '</div></div>'
    setContent('tasks', html)
  }

  /* ---------------- 项目 ---------------- */
  function renderProjects() {
    let html = '<div class="card-head" style="margin-bottom:16px"><div><h3 class="section-title" style="margin:0">研究项目</h3><p class="card-sub">用里程碑拆解长期目标</p></div><button class="btn btn-primary btn-sm" data-action="add-project">' + ico('plus') + '新建项目</button></div>'
    if (!state.projects.length) {
      html += '<div class="card"><div class="empty"><div class="empty-mark">' + ico('layers') + '</div>还没有项目。新建一个，开始拆解你的研究计划。</div></div>'
    } else {
      html += '<div class="grid grid-3">'
      state.projects.forEach((p) => {
        const ms = state.milestones.filter((m) => m.project_id === p.id)
        html += '<div class="project-card"><div class="project-head"><div><h3>' + esc(p.name) + '</h3><p class="project-desc">' + esc(p.description || '暂无描述') + '</p></div><span class="badge ' + (p.status === 'active' ? 'primary' : p.status === 'done' ? 'green' : 'amber') + '">' + ({ active: '进行中', done: '已完成', paused: '暂停' }[p.status] || p.status) + '</span></div>'
        html += '<div><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted)"><span>整体进度</span><span>' + (p.progress || 0) + '%</span></div><div class="progress-track" style="margin-top:6px"><div class="progress-fill" style="width:' + (p.progress || 0) + '%"></div></div></div>'
        html += '<div><input type="range" min="0" max="100" value="' + (p.progress || 0) + '" data-action="project-progress" data-id="' + p.id + '" style="width:100%;accent-color:var(--primary)" /></div>'
        if (p.due_date) html += '<div class="tiny muted">' + ico('calendar') + ' 截止 ' + esc(p.due_date) + '</div>'
        if (ms.length) html += '<div>' + ms.map((m) => '<label class="milestone' + (m.done ? ' done' : '') + '"><input type="checkbox" data-action="toggle-milestone" data-id="' + m.id + '"' + (m.done ? ' checked' : '') + ' /><span>' + esc(m.title) + '</span></label>').join('') + '</div>'
        html += '<div style="display:flex;gap:6px;margin-top:auto"><button class="btn btn-outline btn-sm" data-action="add-milestone" data-id="' + p.id + '">' + ico('plus') + '里程碑</button><button class="btn btn-ghost btn-sm" data-action="delete-project" data-id="' + p.id + '">' + ico('trash') + '</button></div></div>'
      })
      html += '</div>'
    }
    setContent('projects', html)
  }

  /* ---------------- DeepSeek AI 搜索 ---------------- */
  function aiUid() {
    return 'ai' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
  }

  function aiMessageHtml(m) {
    const user = m.role === 'user'
    const body = esc(m.content || '').replace(/\n/g, '<br />')
    return '<div class="chat-msg ' + (user ? 'user' : 'assistant') + '"><div class="chat-bubble' + (m.loading ? ' loading' : '') + (m.error ? ' error' : '') + '">' + (m.loading ? '<span class="typing">思考中…</span>' : body) + (m.model && !user && !m.loading ? '<div class="chat-model">' + esc(m.model) + '</div>' : '') + '</div></div>'
  }

  function renderAi() {
    const convs = state.aiConversations.slice().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    const startingNew = state.aiActiveId === '__new__'
    const active = startingNew ? null : (convs.find((c) => c.id === state.aiActiveId) || convs[0])
    if (!startingNew && active && state.aiActiveId !== active.id) state.aiActiveId = active.id
    const messages = active ? state.aiMessages.filter((m) => m.conversation_id === active.id).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || ''))) : []

    let html = '<div class="chat-layout">'
    html += '<div class="card chat-side"><div class="card-head" style="margin-bottom:10px"><div><h3 class="card-title">对话</h3><p class="card-sub">问题会自动沉淀为项目</p></div><button class="btn btn-primary btn-sm" data-action="ai-new">' + ico('plus') + '新建</button></div>'
    if (!convs.length) html += '<div class="chat-side-empty">还没有对话，点「新建」开始提问。</div>'
    else convs.forEach((c) => {
      html += '<button class="chat-conv' + (active && c.id === active.id ? ' active' : '') + '" data-action="ai-open" data-id="' + esc(c.id) + '"><span>' + esc(c.title || '未命名对话') + '</span><small>' + esc(String(c.created_at || '').slice(0, 10)) + '</small></button>'
    })
    html += '</div>'

    html += '<div class="card chat-card"><div class="chat-head"><div><h3 class="card-title">DeepSeek 搜索栏</h3><p class="card-sub">每个问题都会写入「项目进度」并生成里程碑，可随时新建对话</p></div><span class="badge primary">DeepSeek</span></div>'
    html += '<div class="chat-messages" id="chat-messages">'
    if (!messages.length) html += '<div class="chat-empty"><div class="empty-mark">' + ico('brain') + '</div>想问什么就直接输入。<br /><span class="tiny muted">例如：帮我梳理这个研究方向近一年的热点与空白点</span></div>'
    else messages.forEach((m) => { html += aiMessageHtml(m) })
    html += '</div>'
    html += '<form id="ai-chat-form" class="chat-input"><textarea id="ai-question" rows="2" placeholder="输入问题，Enter 发送，Shift+Enter 换行"' + (state.aiBusy ? ' disabled' : '') + '></textarea><button class="btn btn-primary" type="submit"' + (state.aiBusy ? ' disabled' : '') + '>' + (state.aiBusy ? '回答中…' : '发送') + '</button></form>'
    html += '</div></div>'
    setContent('ai', html)
  }

  async function aiNewConversation() {
    state.aiActiveId = '__new__'
    renderAi()
    const input = $('#ai-question')
    if (input) input.focus()
  }

  async function aiOpenConversation(id) {
    state.aiActiveId = id
    renderAi()
  }

  async function ensureAiConversation(question) {
    let conv = state.aiConversations.find((c) => c.id === state.aiActiveId)
    if (conv) return conv
    const title = question.length > 42 ? question.slice(0, 42) + '…' : question
    conv = { id: aiUid(), title: title, created_at: new Date().toISOString(), project_id: null }
    state.aiConversations.unshift(conv)
    state.aiActiveId = conv.id
    const project = await insertRow('projects', {
      name: title,
      description: 'AI 搜索自动创建：' + question.slice(0, 300),
      status: 'active',
      progress: 0,
      tags: ['AI问答']
    })
    conv.project_id = project.id
    await persist()
    return conv
  }

  async function recordAiQuestion(conv, question) {
    if (!conv.project_id) {
      const project = await insertRow('projects', {
        name: conv.title || 'AI 问答',
        description: 'AI 搜索自动创建：' + question.slice(0, 300),
        status: 'active',
        progress: 0,
        tags: ['AI问答']
      })
      conv.project_id = project.id
    }
    await insertRow('milestones', { project_id: conv.project_id, title: question.slice(0, 180), done: true, due_date: null, tags: ['AI问答'] })
    const project = state.projects.find((p) => p.id === conv.project_id)
    if (project) {
      const next = '问：' + question.slice(0, 300)
      project.description = String(project.description || '').slice(0, 600) + '\n' + next
      await updateRow('projects', project.id, { description: project.description })
    }
  }

  async function aiAsk(question) {
    question = String(question || '').trim()
    if (!question) return
    if (state.aiBusy) { toast('DeepSeek 正在回答，请稍候', ''); return }
    state.aiBusy = true
    let conv
    let loadingId = null
    try {
      conv = await ensureAiConversation(question)
      const now = new Date().toISOString()
      state.aiMessages.push({ id: aiUid(), conversation_id: conv.id, role: 'user', content: question, created_at: now })
      await recordAiQuestion(conv, question)
      loadingId = aiUid()
      state.aiMessages.push({ id: loadingId, conversation_id: conv.id, role: 'assistant', content: '正在思考…', loading: true, created_at: new Date().toISOString() })
      await persist()
      renderAi()

      const history = state.aiMessages
        .filter((m) => m.conversation_id === conv.id && !m.loading && !m.error)
        .map((m) => ({ role: m.role, content: m.content }))
        .slice(-12)
      const result = await desktop.aiAsk(history)
      const index = state.aiMessages.findIndex((m) => m.id === loadingId)
      if (index >= 0) state.aiMessages[index] = Object.assign({}, state.aiMessages[index], { content: result.content, loading: false, model: result.model })
      toast('DeepSeek 已回答', 'success')
    } catch (e) {
      const index = state.aiMessages.findIndex((m) => m.id === loadingId)
      if (index >= 0) state.aiMessages[index] = Object.assign({}, state.aiMessages[index], { content: '调用失败：' + friendly(e), loading: false, error: true })
      toast('DeepSeek 调用失败：' + friendly(e), 'error')
    } finally {
      state.aiBusy = false
      await persist()
      renderAi()
    }
  }

  /* ---------------- 资讯 ---------------- */
  function feedItemHtml(f, i) {
    const thumb = f.image_path
      ? '<img class="feed-thumb" src="' + esc('file:///' + String(f.image_path).replace(/\\/g, '/')) + '" alt="" loading="lazy" referrerpolicy="no-referrer" />'
      : '<span class="feed-thumb feed-thumb-empty">' + ico('globe') + '</span>'
    return '<div class="feed-item"><span class="feed-index">' + (i + 1) + '</span>' + thumb + '<div style="flex:1;min-width:0"><h4 class="feed-title"><a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.title) + '</a></h4><p class="feed-summary">' + esc(f.summary || '') + '</p><div class="feed-meta"><span>' + esc(f.source || '') + '</span><span>' + esc(f.category || '') + '</span><span>' + esc(String(f.published_at || '').slice(0, 25)) + '</span></div></div><button class="icon-btn' + (f.faved ? ' fav' : '') + '" title="' + (f.faved ? '取消收藏' : '收藏这条资讯') + '" data-action="toggle-fav" data-id="' + f.id + '">' + ico('star', f.faved ? 'filled' : '') + '</button></div>'
  }

  function renderFeed(kind) {
    const items = state.feeds.filter((f) => f.kind === kind)
    const cats = ['全部'].concat(Array.from(new Set(items.map((f) => f.category).filter(Boolean))))
    const active = state.feedCategory[kind]
    let shown = active === '全部' ? items : items.filter((f) => f.category === active)
    if (state.feedFavOnly[kind]) shown = shown.filter((f) => f.faved)
    const busy = state.busy['feed-industry']
    let html = '<div class="card"><div class="card-head"><div><h3 class="card-title">行业资讯 · 关键词实时检索</h3><p class="card-sub">输入你关心的关键词，从 Google 新闻在线检索；点击星标收藏，随时回看</p></div><button class="btn btn-primary btn-sm" data-action="feed-search" data-kind="industry"' + (busy ? ' disabled' : '') + '>' + ico('search') + (busy ? '检索中…' : '在线检索') + '</button></div>'
    html += '<div class="feed-toolbar"><input id="feed-keyword" type="text" placeholder="例如：固态电池、GPU 出口管制、CRISPR" value="' + esc(state.feedKeyword.industry || '') + '" style="max-width:360px" /><button class="btn btn-outline btn-sm" data-action="refresh-feed" data-kind="industry"' + (busy ? ' disabled' : '') + '>' + ico('refresh') + '刷新订阅源</button></div>'
    html += '<div class="feed-toolbar">' + cats.map((c) => '<button class="chip' + (active === c ? ' active' : '') + '" data-action="feed-category" data-kind="industry" data-cat="' + esc(c) + '">' + esc(c) + '</button>').join('') + '<button class="chip' + (state.feedFavOnly.industry ? ' active' : '') + '" data-action="feed-fav-only" data-kind="industry">' + ico('star') + '我的收藏</button></div>'
    if (!shown.length) html += '<div class="empty"><div class="empty-mark">' + ico('trend') + '</div>还没有资讯。输入关键词在线检索，或点击「刷新订阅源」。</div>'
    else html += shown.map((f, i) => feedItemHtml(f, i)).join('')
    html += '</div>'
    setContent(kind, html)
  }

  function renderNews() {
    const section = state.newsSection
    let shown = state.feeds.filter((f) => f.kind === 'world' && (f.section === section || f.category === section))
    if (state.feedFavOnly.world) shown = shown.filter((f) => f.faved)
    const busy = state.busy['feed-world']
    let html = '<div class="card"><div class="card-head"><div><h3 class="card-title">全球新闻 · ' + esc(section) + '板块</h3><p class="card-sub">按政治 / 经济 / 军事 / 体育聚合近期热门报道，点击星标即可收藏</p></div><button class="btn btn-primary btn-sm" data-action="refresh-news"' + (busy ? ' disabled' : '') + '>' + ico('refresh') + (busy ? '加载中…' : '刷新板块') + '</button></div>'
    html += '<div class="feed-toolbar">' + NEWS_SECTIONS.map((s) => '<button class="chip' + (section === s.key ? ' active' : '') + '" data-action="news-section" data-section="' + esc(s.key) + '">' + esc(s.key) + '</button>').join('') + '<button class="chip' + (state.feedFavOnly.world ? ' active' : '') + '" data-action="feed-fav-only" data-kind="world">' + ico('star') + '我的收藏</button></div>'
    if (!shown.length) html += '<div class="empty"><div class="empty-mark">' + ico('globe') + '</div>该板块还没有资讯，点击「刷新板块」获取热门报道。</div>'
    else html += shown.map((f, i) => feedItemHtml(f, i)).join('')
    html += '</div>'
    setContent('news', html)
  }

  /* ---------------- 桌面宠物与养成 ---------------- */
  function petStage(level) {
    if (level >= 11) return { key: 'master', name: '学术导师羊' }
    if (level >= 7) return { key: 'scholar', name: '学术伙伴羊' }
    if (level >= 4) return { key: 'student', name: '研途学徒羊' }
    if (level >= 2) return { key: 'baby', name: '小研崽羊' }
    return { key: 'lamb', name: '小羊羔' }
  }

  function reminderTimeState(time) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(time || ''))
    if (!m) return { available: false, hint: '时间无效' }
    const target = new Date()
    target.setHours(Number(m[1]), Number(m[2]), 0, 0)
    const diff = (Date.now() - target.getTime()) / 60000
    if (Math.abs(diff) <= 30) return { available: true, hint: '可打卡' }
    if (diff < 0) return { available: false, hint: '提前 ' + Math.ceil(-diff) + ' 分钟' }
    return { available: false, hint: '已超时 ' + Math.floor(diff) + ' 分钟' }
  }

  function petInfo() {
    const pet = state.pet || DEFAULT_PET
    const exp = Math.max(0, Number(pet.exp) || 0)
    const level = 1 + Math.floor(exp / 80)
    const stage = petStage(level)
    const progress = (exp % 80) / 80
    const today = todayISO()
    const done = (pet.checkins && pet.checkins[today]) || []
    const checked = new Set(done.map((c) => c.id))
    const allDone = (pet.reminders || []).filter((r) => r.enabled).every((r) => checked.has(r.id))
    let mood = '安静等待'
    if (allDone && done.length) mood = '元气满满'
    else if (done.length >= 1) mood = '状态不错'
    else if (pet.fed_at && String(pet.fed_at).slice(0, 10) === today) mood = '吃饱很开心'
    const last = Math.max(new Date(pet.fed_at || 0).getTime() || 0, new Date(pet.played_at || 0).getTime() || 0)
    if (!done.length && (!last || Date.now() - last > 24 * 3600 * 1000)) mood = '有点孤单'
    const next = (pet.reminders || []).filter((r) => r.enabled && !checked.has(r.id)).sort((a, b) => String(a.time).localeCompare(String(b.time)))[0]
    const messages = {
      lamb: '咩～今天也陪我一起出发吧。',
      baby: '今天的文献读完了吗？我等你一起休息。',
      student: '一起把大目标拆成小步骤吧。',
      scholar: '你专注的样子，就是我成长的养料。',
      master: '别忘记照顾好自己，研究是长跑。'
    }
    return {
      exp, level, stage, progress, mood, done, checked, next,
      message: state.petMessage || messages[stage.key],
      total: done.reduce((sum, c) => sum + (Number(c.exp) || 0), 0)
    }
  }

  function petSvg(stageKey, mood) {
    const happy = mood !== '有点孤单'
    const scale = ({ lamb: 0.9, baby: 0.95, student: 1, scholar: 1.04, master: 1.08 })[stageKey] || 1
    const eyes = happy
      ? '<g class="sheep-eyes"><ellipse cx="70" cy="87" rx="3.6" ry="4.6" fill="#3c3a45"/><ellipse cx="90" cy="87" rx="3.6" ry="4.6" fill="#3c3a45"/><circle cx="71.3" cy="85.3" r="1.15" fill="#fff"/><circle cx="91.3" cy="85.3" r="1.15" fill="#fff"/></g>'
      : '<g class="sheep-eyes"><path d="M65 88q5-5 10 0M85 88q5-5 10 0" stroke="#3c3a45" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>'
    const mouth = happy
      ? '<path d="M74 104q6 7 12 0" stroke="#8a655c" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M78 107q2 4 5 0" fill="#e79fa4" opacity=".85"/>'
      : '<path d="M77 105h6" stroke="#8a655c" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
    let extra = ''
    if (stageKey === 'lamb') {
      extra += '<path class="sheep-spark" d="M114 54l2.2 5.2 5.7.5-4.4 3.7 1.4 5.5-4.9-3-4.9 3 1.4-5.5-4.4-3.7 5.7-.5z" fill="#ffd166"/>'
    }
    if (['student', 'scholar', 'master'].indexOf(stageKey) >= 0) {
      extra += '<g><path d="M52 47l28-13 28 13-28 12z" fill="var(--primary)"/><path d="M63 52q17 12 34 0v7q-17 11-34 0z" fill="var(--primary)" opacity=".72"/><path d="M108 47v17" stroke="var(--primary)" stroke-width="2"/><circle cx="108" cy="66" r="3" fill="var(--primary)"/></g>'
    }
    if (['scholar', 'master'].indexOf(stageKey) >= 0) {
      extra += '<g fill="none" stroke="#74809a" stroke-width="2.2"><circle cx="69" cy="87" r="9"/><circle cx="91" cy="87" r="9"/><path d="M78 87h4"/></g>'
    }
    if (stageKey === 'master') {
      extra += '<path d="M62 38l5-14 9 9 4-16 4 16 9-9 5 14z" fill="#f3c65b" stroke="#d6a53c" stroke-width="1.4"/><circle cx="80" cy="28" r="2.3" fill="#fff4c2"/>'
    }
    return [
      '<svg class="pet-svg sheep-svg" viewBox="0 0 160 160" aria-label="白色小绵羊">',
      '<ellipse cx="80" cy="143" rx="36" ry="6" fill="rgba(60,70,100,.12)"/>',
      '<g transform="translate(80 82) scale(' + scale + ') translate(-80 -82)">',
      '<g class="sheep-bob">',
      '<g class="sheep-tail"><circle cx="124" cy="94" r="12" fill="#fff" stroke="#e6e9f2" stroke-width="1.5"/><circle cx="132" cy="86" r="8" fill="#fff" stroke="#e6e9f2" stroke-width="1.5"/></g>',
      '<g class="sheep-legs"><rect x="55" y="108" width="11" height="29" rx="5.5" fill="#e6cdb0"/><rect x="70" y="112" width="11" height="25" rx="5.5" fill="#f0dcc3"/><rect x="94" y="112" width="11" height="25" rx="5.5" fill="#f0dcc3"/><rect x="108" y="108" width="11" height="29" rx="5.5" fill="#e6cdb0"/><path d="M55 134h11M70 136h11M94 136h11M108 134h11" stroke="#a8876c" stroke-width="5" stroke-linecap="round"/></g>',
      '<g fill="#fff" stroke="#e6e9f2" stroke-width="1.6"><ellipse cx="80" cy="84" rx="43" ry="39" stroke="none"/><circle cx="43" cy="78" r="16"/><circle cx="50" cy="58" r="18"/><circle cx="68" cy="45" r="20"/><circle cx="90" cy="45" r="20"/><circle cx="108" cy="58" r="18"/><circle cx="117" cy="78" r="17"/><circle cx="119" cy="98" r="16"/><circle cx="106" cy="112" r="17"/><circle cx="88" cy="118" r="18"/><circle cx="68" cy="116" r="18"/><circle cx="50" cy="106" r="18"/><circle cx="40" cy="92" r="16"/></g>',
      '<g class="sheep-ear-l"><ellipse cx="52" cy="81" rx="13" ry="8" transform="rotate(-24 52 81)" fill="#f7e1c7" stroke="#e6c9ad" stroke-width="1.5"/><ellipse cx="53" cy="81" rx="7" ry="4" transform="rotate(-24 53 81)" fill="#f2bfc0" opacity=".85"/></g>',
      '<g class="sheep-ear-r"><ellipse cx="108" cy="81" rx="13" ry="8" transform="rotate(24 108 81)" fill="#f7e1c7" stroke="#e6c9ad" stroke-width="1.5"/><ellipse cx="107" cy="81" rx="7" ry="4" transform="rotate(24 107 81)" fill="#f2bfc0" opacity=".85"/></g>',
      '<ellipse cx="80" cy="86" rx="26" ry="30" fill="#f7e1c7" stroke="#e6c9ad" stroke-width="1.5"/>',
      '<g fill="#fff" stroke="#e6e9f2" stroke-width="1.4"><circle cx="69" cy="60" r="11"/><circle cx="80" cy="54" r="12"/><circle cx="91" cy="60" r="11"/></g>',
      eyes,
      '<ellipse cx="62" cy="99" rx="5.5" ry="3.2" fill="#eda5a6" opacity=".55"/><ellipse cx="98" cy="99" rx="5.5" ry="3.2" fill="#eda5a6" opacity=".55"/>',
      '<path d="M76 97q4-3 8 0-4 4-8 0z" fill="#d79a9a"/>',
      mouth,
      extra,
      '</g></g></svg>'
    ].join('')
  }

  function petView() {
    const info = petInfo()
    const theme = THEMES.find((t) => t.id === (state.profile && state.profile.theme)) || THEMES[0]
    return {
      name: (state.pet && state.pet.name) || '小研',
      level: info.level, exp: info.exp, progress: info.progress,
      stage: info.stage.name, stageKey: info.stage.key, mood: info.mood,
      message: info.message, next: info.next ? info.next.label + ' ' + info.next.time : '今日打卡已完成',
      reminders: (state.pet.reminders || []).filter((r) => r.enabled).map((r) => Object.assign({ id: r.id, label: r.label, time: r.time, done: info.checked.has(r.id) }, reminderTimeState(r.time))),
      compact: !!state.pet.compact,
      theme: theme.id, themeBg: theme.bg, themePrimary: theme.a, themeSoft: theme.b
    }
  }

  async function syncPetWindow() {
    if (!desktop.petUpdate) return
    try { await desktop.petUpdate(petView()) } catch (e) { /* 宠物窗口未打开 */ }
  }

  async function gainPetExp(amount) {
    if (!state.pet) return
    state.pet.exp = Math.max(0, (Number(state.pet.exp) || 0) + amount)
    await persist()
    await syncPetWindow()
    if (state.view === 'break') renderBreak()
  }

  async function petFeed() {
    const today = todayISO()
    if (String(state.pet.fed_at || '').slice(0, 10) === today) { toast('今天已经喂过啦，明天再来', ''); return }
    state.pet.fed_at = new Date().toISOString()
    state.petMessage = '谢谢你投喂，我又有力气陪你科研了！'
    await gainPetExp(12)
    toast('投喂成功，经验 +12', 'success')
  }

  async function petPlay() {
    const today = todayISO()
    if (String(state.pet.played_at || '').slice(0, 10) === today) { toast('今天已经陪我玩过啦', ''); return }
    state.pet.played_at = new Date().toISOString()
    state.petMessage = '刚刚那一局我赢了，再来一次？'
    await gainPetExp(8)
    toast('陪伴值上升，经验 +8', 'success')
  }

  async function petCheckin(id) {
    const today = todayISO()
    if (!state.pet.checkins[today]) state.pet.checkins[today] = []
    const list = state.pet.checkins[today]
    const reminder = (state.pet.reminders || []).find((r) => r.id === id)
    if (!reminder) return
    const index = list.findIndex((c) => c.id === id)
    if (index < 0) {
      const win = reminderTimeState(reminder.time)
      if (!win.available) {
        toast('只能在提醒时间前后 30 分钟内打卡（' + win.hint + '）', 'error')
        return
      }
    }
    if (index >= 0) {
      state.pet.exp = Math.max(0, (Number(state.pet.exp) || 0) - (Number(list[index].exp) || 0))
      list.splice(index, 1)
      state.petMessage = '这次打卡撤销了，下次记得完成哦。'
      toast('已撤销今日打卡', '')
    } else {
      list.push({ id: id, label: reminder.label, exp: reminder.exp || 10, at: new Date().toISOString() })
      state.pet.exp = Math.max(0, (Number(state.pet.exp) || 0) + (Number(reminder.exp) || 10))
      state.petMessage = '「' + reminder.label + '」打卡成功，我长大了一点点！'
      toast('打卡成功，经验 +' + (reminder.exp || 10), 'success')
    }
    await persist()
    await syncPetWindow()
    if (state.view === 'break') renderBreak()
  }

  async function petAddReminder() {
    const labelEl = $('#pet-reminder-label')
    const timeEl = $('#pet-reminder-time')
    const label = String(labelEl && labelEl.value || '').trim()
    const time = String(timeEl && timeEl.value || '').trim()
    if (!label || !/^\d{2}:\d{2}$/.test(time)) { toast('请填写提醒事项和时间', 'error'); return }
    state.pet.reminders = (state.pet.reminders || []).concat([{ id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), label: label, time: time, enabled: true, exp: 10 }])
    await persist()
    toast('提醒已添加', 'success')
    renderBreak()
  }

  async function petToggleReminder(id) {
    const r = (state.pet.reminders || []).find((x) => x.id === id)
    if (!r) return
    r.enabled = !r.enabled
    await persist()
    renderBreak()
  }

  async function petRemoveReminder(id) {
    state.pet.reminders = (state.pet.reminders || []).filter((r) => r.id !== id)
    await persist()
    renderBreak()
  }

  async function petOpenWindow() {
    try {
      await desktop.petOpen(petView())
      toast('桌面宠物已放到桌面，直接拖动小羊即可移动', 'success')
    } catch (e) { toast('宠物窗口打开失败：' + friendly(e), 'error') }
  }

  async function petCloseWindow() {
    try { await desktop.petClose(); toast('已收回桌面宠物', '') } catch (e) { toast(friendly(e), 'error') }
  }

  async function petToggleCompact() {
    state.pet.compact = !state.pet.compact
    await persist()
    await syncPetWindow()
    if (state.view === 'break') renderBreak()
  }

  function checkPetReminders() {
    if (!state.pet || !state.pet.reminders) return
    const now = new Date()
    const hm = pad(now.getHours()) + ':' + pad(now.getMinutes())
    const key = todayISO()
    const notified = state.pet.notified[key] || (state.pet.notified[key] = [])
    let hit = false
    for (const r of state.pet.reminders) {
      if (!r.enabled || r.time !== hm || notified.indexOf(r.id) >= 0) continue
      notified.push(r.id)
      state.petMessage = '到时间啦：' + r.label + '，完成后记得打卡！'
      if (desktop.petNotify) desktop.petNotify({ body: '研途提醒：' + r.label + '，完成后回来打卡，宠物会一起长大。' }).catch(() => {})
      hit = true
    }
    if (hit) {
      persist().then(syncPetWindow)
      if (state.view === 'break') renderBreak()
    }
  }

  /* ---------------- 科研小憩 ---------------- */
  function renderBreak() {
    const mode = state.timer.mode
    const total = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 }[mode]
    const pct = Math.max(0, Math.min(1, state.timer.remaining / total))
    const c = 2 * Math.PI * 100
    const quote = QUOTES[state.quoteIndex % QUOTES.length]
    const prompt = BRAIN_PROMPTS[state.promptIndex % BRAIN_PROMPTS.length]
    let html = '<div class="grid grid-2">'
    html += '<div class="card"><div class="card-head"><div><h3 class="card-title">专注计时器</h3><p class="card-sub">25 分钟专注 / 5 分钟短休 / 15 分钟长休</p></div></div><div class="chips" style="justify-content:center;margin-bottom:8px">'
    html += [['focus', '专注 25′'], ['short', '短休 5′'], ['long', '长休 15′']].map(([k, label]) => '<button class="chip' + (mode === k ? ' active' : '') + '" data-action="timer-mode" data-mode="' + k + '">' + label + '</button>').join('')
    html += '</div><div class="timer-panel"><div class="timer-ring"><svg viewBox="0 0 220 220"><circle class="ring-track" cx="110" cy="110" r="100"/><circle class="ring-bar" cx="110" cy="110" r="100" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - pct)) + '"/></svg><div class="timer-center"><div class="timer-value" id="timer-value">' + fmtTime(state.timer.remaining) + '</div><div class="timer-label">' + (state.timer.label ? esc(state.timer.label) : ({ focus: '保持专注', short: '起身放松', long: '好好休息' }[mode])) + '</div></div></div>'
    html += '<div class="timer-controls"><button class="btn btn-primary" data-action="timer-toggle">' + ico(state.timer.running ? 'pause' : 'play') + (state.timer.running ? '暂停' : '开始') + '</button><button class="btn btn-outline" data-action="timer-reset">' + ico('refresh') + '重置</button></div></div></div>'
    html += '<div class="card"><div class="card-head"><div><h3 class="card-title">呼吸练习</h3><p class="card-sub">跟随光球，吸气 4 秒 · 停留 4 秒 · 呼气 8 秒</p></div></div><div class="breath-stage"><div class="breath-orb"></div><div class="breath-text">让肩膀放松，把注意力带回呼吸</div></div><div class="divider"></div><div class="card-head"><div><h3 class="card-title">灵感一问</h3><p class="card-sub">换一个问题，也许就有新思路</p></div><button class="btn btn-outline btn-sm" data-action="next-prompt">换一张</button></div><div class="quote-card"><q>' + esc(prompt) + '</q><div class="quote-from">— 科研小憩</div></div><div style="margin-top:12px"><button class="btn btn-soft btn-sm" data-action="ai-idea">' + ico('brain') + '让 AI 给我 3 个研究切入点</button></div></div>'
    html += '</div>'

    const info = petInfo()
    const pet = state.pet || DEFAULT_PET
    html += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3 class="card-title">桌面宠物 · ' + esc(pet.name || '小研') + '</h3><p class="card-sub">每日提醒需在设定时间前后 30 分钟内打卡；投喂与陪伴随时都能加经验，宠物会随等级进化</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-action="pet-open">' + ico('external') + '放到桌面</button><button class="btn btn-outline btn-sm" data-action="pet-close">收回</button></div></div>'
    html += '<div class="pet-layout"><div class="pet-stage">' + petSvg(info.stage.key, info.mood) + '<div class="pet-bubble">' + esc(info.message) + '</div></div><div>'
    html += '<div style="display:flex;align-items:center;gap:10px"><span class="pet-name">' + esc(pet.name || '小研') + '</span><span class="pet-level">Lv.' + info.level + ' · ' + esc(info.stage.name) + '</span><span class="badge">' + esc(info.mood) + '</span></div>'
    html += '<div class="pet-exp-track"><div class="pet-exp-fill" style="width:' + Math.round(info.progress * 100) + '%"></div></div><div class="tiny muted">经验 ' + info.exp + ' / 下一级 ' + (info.level * 80) + ' · 今日已获 ' + info.total + '</div>'
    html += '<div class="pet-grid"><div class="pet-stat"><strong>' + info.level + '</strong><span>等级</span></div><div class="pet-stat"><strong>' + info.done.length + '/' + (pet.reminders || []).filter((r) => r.enabled).length + '</strong><span>今日打卡</span></div><div class="pet-stat"><strong>' + esc(info.next ? info.next.time : '完成') + '</strong><span>下一件事</span></div></div>'
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-soft btn-sm" data-action="pet-feed">' + ico('spark') + '投喂 +12</button><button class="btn btn-teal btn-sm" data-action="pet-play">' + ico('brain') + '陪伴 +8</button></div>'
    html += '<div class="divider"></div><h4 style="font-size:13px;margin:0 0 6px">每日提醒</h4>'
    ;(pet.reminders || []).forEach((r) => {
      const done = info.checked.has(r.id)
      const win = reminderTimeState(r.time)
      html += '<div class="reminder-row"><span class="reminder-time">' + esc(r.time) + '</span><span class="reminder-label' + (r.enabled ? '' : ' off') + '">' + esc(r.label) + '</span>'
      html += '<span class="tiny muted">' + (done ? '已完成' : esc(win.hint)) + '</span>'
      html += '<button class="btn btn-sm ' + (done ? 'btn-teal' : 'btn-outline') + '" data-action="pet-checkin" data-id="' + esc(r.id) + '"' + (!done && !win.available ? ' disabled title="' + esc(win.hint) + '"' : '') + '>' + (done ? '已打卡' : '打卡 +' + (r.exp || 10)) + '</button>'
      html += '<button class="icon-btn" title="' + (r.enabled ? '关闭提醒' : '开启提醒') + '" data-action="pet-toggle" data-id="' + esc(r.id) + '">' + ico('check') + '</button>'
      html += '<button class="icon-btn" title="删除提醒" data-action="pet-remove" data-id="' + esc(r.id) + '">' + ico('trash') + '</button></div>'
    })
    html += '<div class="reminder-add"><input id="pet-reminder-label" type="text" placeholder="新增提醒，例如：喝水 / 散步" /><input id="pet-reminder-time" type="time" value="20:00" /><button class="btn btn-outline btn-sm" data-action="pet-add">' + ico('plus') + '添加</button></div>'
    html += '</div></div></div>'

    html += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3 class="card-title">今日一言</h3></div><button class="btn btn-outline btn-sm" data-action="next-quote">换一句</button></div><div class="quote-card"><q>' + esc(quote.text) + '</q><div class="quote-from">—— ' + esc(quote.from) + '</div></div></div>'
    html += '<div class="card" style="margin-top:18px"><div class="card-head"><div><h3 class="card-title">专注记录</h3><p class="card-sub">最近完成的番茄钟</p></div></div>'
    if (!state.sessions.length) html += '<div class="empty">还没有专注记录。完成一个番茄钟后会自动记录在这里。</div>'
    else html += state.sessions.slice(0, 8).map((s) => '<div class="paper-row"><span class="feed-index">' + ico('clock') + '</span><div><h4>' + s.minutes + ' 分钟专注</h4><div class="feed-meta"><span>' + esc(String(s.created_at).slice(0, 16).replace('T', ' ')) + '</span><span>' + esc(s.note || '') + '</span></div></div></div>').join('')
    html += '</div>'
    setContent('break', html)
  }

  function fmtTime(sec) { return pad(Math.floor(sec / 60)) + ':' + pad(sec % 60) }

  function tickTimer() {
    if (!state.timer.running) return
    state.timer.remaining -= 1
    const el = $('#timer-value')
    if (el) el.textContent = fmtTime(Math.max(0, state.timer.remaining))
    if (state.timer.remaining <= 0) {
      const minutes = { focus: 25, short: 5, long: 15 }[state.timer.mode]
      const note = state.timer.label
      stopTimer()
      if (state.timer.mode === 'focus') {
        insertRow('focus_sessions', { kind: 'focus', minutes: minutes, note: note }).then(() => {
          toast('专注完成，已记录 ' + minutes + ' 分钟', 'success')
          if (state.view === 'break') renderBreak()
        }).catch((e) => toast(friendly(e), 'error'))
      } else toast('休息结束，继续加油', 'success')
      state.timer.mode = state.timer.mode === 'focus' ? 'short' : 'focus'
      state.timer.remaining = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 }[state.timer.mode]
      state.timer.label = ''
      if (state.view === 'break') renderBreak()
    }
    updateFocusMini()
  }

  function stopTimer() {
    state.timer.running = false
    if (state.timer.handle) clearInterval(state.timer.handle)
    state.timer.handle = null
    updateFocusMini()
  }

  function updateFocusMini() {
    const el = $('#focus-mini span:last-child')
    if (el) el.textContent = state.timer.running ? '专注中 ' + fmtTime(state.timer.remaining) : '专注计时器就绪'
  }

  /* ---------------- 设置 ---------------- */
  function renderSettings() {
    const interests = (state.profile && state.profile.interests) || []
    let html = '<div class="grid grid-2">'
    html += '<div class="card"><div class="card-head"><h3 class="card-title">研究方向与 SCI 检索</h3></div><p class="card-sub">每日精选默认按这些关键词轮流检索，用逗号分隔。</p><div class="field" style="margin-top:14px"><label for="set-interests">兴趣关键词</label><textarea id="set-interests" rows="3">' + esc(interests.join('，')) + '</textarea></div><div class="field"><label for="set-name">称呼</label><input id="set-name" type="text" value="' + esc((state.profile && state.profile.display_name) || '') + '" placeholder="希望我怎么称呼你" /></div><div class="field"><label for="set-count">每日精选篇数</label><select id="set-count">' + [3, 5, 8, 10].map((n) => '<option value="' + n + '"' + ((state.profile && state.profile.daily_count) === n ? ' selected' : '') + '>' + n + ' 篇</option>').join('') + '</select></div>'
    html += '<div class="form-row"><div class="field"><label for="set-sci-years">默认时间范围</label><select id="set-sci-years">' + [['1', '一年内'], ['3', '三年内'], ['5', '五年内'], ['all', '不限年份']].map(([v, l]) => '<option value="' + v + '"' + ((state.profile.sci_years || '1') === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div><div class="field"><label for="set-sci-sort">默认排序</label><select id="set-sci-sort">' + [['relevance', '相关度优先'], ['cited', '被引最多'], ['recent', '最新发表']].map(([v, l]) => '<option value="' + v + '"' + ((state.profile.sci_sort || 'relevance') === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div></div>'
    html += '<div class="field"><label for="set-min-if">默认最低影响因子（0 表示不限制）</label><input id="set-min-if" type="number" min="0" step="0.1" value="' + esc(state.profile.sci_min_if || 0) + '" /></div>'
    html += '<label class="check-line"><input id="set-translate" type="checkbox"' + (state.profile.translate_abstract ? ' checked' : '') + ' /> 检索后自动生成摘要中文翻译</label>'
    html += '<p class="tiny muted" style="margin-top:10px">期刊名称、JCR 分区与影响因子来自内置 JCR 2025 数据集；未收录期刊会标记「JCR 未收录」。摘要翻译使用在线服务，翻译结果保存在本机。</p>'
    html += '<button class="btn btn-primary" style="margin-top:14px" data-action="save-profile">保存设置</button></div>'
    html += '<div class="card"><div class="card-head"><h3 class="card-title">离线研读</h3></div><p class="card-sub">简报、速读摘要与研究灵感全部在本机生成，不会上传文献内容。</p><div class="field" style="margin-top:14px"><label for="set-model">引擎</label><select id="set-model">' + state.models.filter((m) => m.disabled !== true && !/image|video/i.test(m.id)).map((m) => '<option value="' + esc(m.id) + '"' + (m.id === state.aiModel ? ' selected' : '') + '>' + esc(m.name || m.id) + '</option>').join('') + '</select></div><div class="divider"></div><h4 style="font-size:13px;margin:0 0 8px">AI 搜索密钥</h4><p class="tiny muted">填写后即可使用 AI 搜索；留空保存则清除。密钥只写入本机 data.json，不会打包或上传。</p><div class="field" style="margin-top:10px"><label for="set-deepseek-key">DeepSeek API Key</label><input id="set-deepseek-key" type="password" placeholder="未配置" autocomplete="off" /></div><button class="btn btn-outline btn-sm" style="margin-top:8px" data-action="save-deepseek-key">' + ico('check') + '保存密钥</button><div class="divider"></div><h4 style="font-size:13px;margin:0 0 8px">本地文献与 Zotero 互通</h4><p class="tiny muted">用「扫描文献文件夹」批量导入本机 PDF；同名的 .json / .bib / .ris 旁文件可自动补充题录。也可导入 Zotero 导出的 BibTeX / RIS，再导出回写到 Zotero。</p><div class="divider"></div><h4 style="font-size:13px;margin:0 0 8px">数据管理</h4><p class="tiny muted">所有数据保存在本机应用数据目录，可从侧栏「打开数据目录」查看 data.json、papers 与 images 文件夹。</p><button class="btn btn-outline btn-sm" data-action="export-data">' + ico('download') + '导出我的全部数据 (JSON)</button></div></div>'
    html += '<div class="card" style="grid-column:1/-1"><div class="card-head"><div><h3 class="card-title">界面配色</h3><p class="card-sub">点击即刻生效，深色主题适合夜间阅读；桌面宠物也会跟随配色</p></div></div><div class="theme-grid">' + THEMES.map((t) => '<button class="theme-swatch' + ((state.profile.theme || 'indigo-light') === t.id ? ' active' : '') + '" data-action="set-theme" data-theme="' + t.id + '"><i style="background:linear-gradient(120deg,' + t.a + ',' + t.b + ')"></i><span>' + esc(t.name) + '</span></button>').join('') + '</div></div>'
    setContent('settings', html)
  }

  /* ---------------- 弹窗 ---------------- */
  function openModal(title, body, foot) {
    $('#modal-title').textContent = title
    $('#modal-body').innerHTML = body
    $('#modal-foot').innerHTML = foot || ''
    $('#modal-backdrop').classList.remove('hidden')
  }
  function closeModal() {
    const pdfBtn = $('#modal-foot [data-pdf-url]')
    if (pdfBtn && pdfBtn.dataset.pdfUrl.indexOf('blob:') === 0) URL.revokeObjectURL(pdfBtn.dataset.pdfUrl)
    $('#modal-backdrop').classList.add('hidden')
  }

  function openDrawer(title, body) {
    $('#drawer-title').textContent = title
    $('#drawer-body').innerHTML = body
    $('#detail-drawer').classList.remove('hidden')
    $('#drawer-backdrop').classList.remove('hidden')
  }
  function closeDrawer() { $('#detail-drawer').classList.add('hidden'); $('#drawer-backdrop').classList.add('hidden') }

  function openPaper(id) {
    const p = state.papers.find((x) => x.id === id)
    if (!p) return
    let body = '<h3 style="margin-top:0">' + esc(p.title) + '</h3><div class="feed-meta" style="margin-bottom:14px"><span>' + esc(p.authors || '') + '</span><span>' + esc(p.venue || '') + '</span><span>' + esc(p.year || '') + '</span></div>'
    body += '<div class="chips" style="margin-bottom:14px">' + (p.tags || []).map((t) => '<span class="badge teal">' + esc(t) + '</span>').join('') + '<span class="badge">' + esc(p.collection || '未分类') + '</span></div>'
    body += '<div class="field"><label>摘要</label><div class="ai-output">' + esc(p.abstract || '暂无摘要') + '</div></div>'
    body += '<div class="field"><label for="drawer-notes">我的笔记</label><textarea id="drawer-notes" rows="7" placeholder="记录你的想法、方法细节与疑问…">' + esc(p.notes || '') + '</textarea></div>'
    body += '<div class="field"><label for="drawer-tags">标签（逗号分隔）</label><input id="drawer-tags" type="text" value="' + esc((p.tags || []).join(', ')) + '" /></div>'
    body += '<div class="field"><label for="drawer-collection">文件夹</label><input id="drawer-collection" type="text" value="' + esc(p.collection || '未分类') + '" /></div>'
    body += '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-soft btn-sm" data-action="save-notes" data-id="' + p.id + '">保存笔记</button>'
    body += '<button class="btn btn-outline btn-sm" data-action="ai-paper" data-id="' + p.id + '">' + ico('brain') + 'AI 速读</button>'
    body += '<button class="btn btn-outline btn-sm" data-action="upload-pdf" data-id="' + p.id + '">' + ico('upload') + (p.pdf_path ? '替换 PDF' : '上传 PDF') + '</button>'
    if (p.pdf_path) body += '<button class="btn btn-teal btn-sm" data-action="open-pdf" data-id="' + p.id + '">' + ico('file') + '打开 PDF</button>'
    if (p.source_path) body += '<button class="btn btn-teal btn-sm" data-action="open-source-pdf" data-id="' + p.id + '">' + ico('file') + '打开原始 PDF</button>'
    if (p.url) body += '<a class="btn btn-outline btn-sm" href="' + esc(p.url) + '" target="_blank" rel="noopener">原文链接</a>'
    body += '<button class="btn btn-danger btn-sm" data-action="delete-paper" data-id="' + p.id + '">' + ico('trash') + '</button></div>'
    openDrawer('文献详情', body)
  }

  async function uploadPdf(id, file) {
    if (!file) return
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) { toast('请选择 PDF 文件', 'error'); return }
    if (file.size > 60 * 1024 * 1024) { toast('文件不能超过 60 MB', 'error'); return }
    try {
      toast('正在保存 PDF…')
      const bytes = Array.from(new Uint8Array(await file.arrayBuffer()))
      const storedPath = await desktop.importPdf({ sourcePath: '', name: file.name, bytes: bytes })
      const paper = await updateRow('papers', id, { pdf_path: storedPath })
      state.papers = state.papers.map((p) => p.id === id ? paper : p)
      toast('PDF 已保存到本地文献库', 'success')
      openPaper(id)
    } catch (e) { toast('保存失败：' + friendly(e), 'error') }
  }

  async function openPdf(id) {
    const p = state.papers.find((x) => x.id === id)
    if (!p || !p.pdf_path) return
    try {
      await desktop.openPdf(p.pdf_path)
    } catch (e) { toast('打开失败：' + friendly(e), 'error') }
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  function readSciOptions() {
    const keywordEl = $('#sci-keyword')
    const yearsEl = $('#sci-years')
    const sortEl = $('#sci-sort')
    const minEl = $('#sci-min-if')
    return {
      keyword: keywordEl ? keywordEl.value.trim() : state.sci.keyword,
      years: yearsEl ? yearsEl.value : state.sci.years,
      sort: sortEl ? sortEl.value : state.sci.sort,
      minIf: minEl ? parseFloat(minEl.value) || 0 : state.sci.minIf
    }
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', async (e) => {
    const nav = e.target.closest('.nav-item[data-view]')
    if (nav) { renderView(nav.dataset.view); return }
    const tab = e.target.closest('[data-login-tab]')
    if (tab) {
      state.loginMode = tab.dataset.loginTab
      $$('[data-login-tab]').forEach((t) => t.classList.toggle('active', t === tab))
      const phone = state.loginMode === 'phone'
      $('#otp-account').type = phone ? 'tel' : 'email'
      $('#otp-account').placeholder = phone ? '请输入 11 位手机号' : '请输入邮箱地址'
      $('#otp-account-label').textContent = phone ? '手机号' : '邮箱'
      $('#otp-code').value = ''
      state.pendingOtp = null
      return
    }
    const cat = e.target.closest('[data-action="feed-category"]')
    if (cat) { state.feedCategory[cat.dataset.kind] = cat.dataset.cat; renderFeed(cat.dataset.kind); return }

    const el = e.target.closest('[data-action]')
    if (!el) return
    const action = el.dataset.action
    const id = Number(el.dataset.id)

    try {
      switch (action) {
        case 'close-modal': closeModal(); break
        case 'close-drawer': closeDrawer(); break
        case 'pet-open': await petOpenWindow(); break
        case 'pet-close': await petCloseWindow(); break
        case 'pet-feed': await petFeed(); break
        case 'pet-play': await petPlay(); break
        case 'pet-checkin': await petCheckin(el.dataset.id); break
        case 'pet-toggle': await petToggleReminder(el.dataset.id); break
        case 'pet-remove': await petRemoveReminder(el.dataset.id); break
        case 'pet-add': await petAddReminder(); break
        case 'ai-new': await aiNewConversation(); break
        case 'ai-open': await aiOpenConversation(el.dataset.id); break
        case 'set-theme':
          applyTheme(el.dataset.theme)
          await persist()
          await syncPetWindow()
          renderSettings()
          toast('界面配色已切换', 'success')
          break
        case 'go': renderView(el.dataset.view); break
        case 'ai-brief': await aiBriefing(); break
        case 'ai-idea': await aiIdea(); break
        case 'refresh-daily':
        case 'sci-search': {
          const options = readSciOptions()
          state.busy.daily = true; renderDaily()
          try { await refreshDailyPicks(true, options) } catch (err) { toast(friendly(err), 'error') }
          finally { state.busy.daily = false; renderDaily() }
          break
        }
        case 'sci-chip':
          state.sci.keyword = el.dataset.q || ''
          renderDaily(); break
        case 'translate-pick': await translatePick(id); break
        case 'save-pick': {
          const pick = state.picks.find((p) => p.id === id)
          if (!pick) break
          await insertRow('papers', {
            title: pick.title, authors: pick.authors, year: pick.year, venue: pick.venue,
            abstract: pick.abstract, abstract_zh: pick.abstract_zh || '', url: pick.url, doi: pick.doi,
            jif: pick.jif, quartile: pick.quartile, journal_category: pick.journal_category,
            journal_edition: pick.journal_edition, tags: pick.topic ? [pick.topic] : [],
            collection: '每日精选'
          })
          await updateRow('daily_picks', id, { saved: true })
          state.papers = await selectRows('papers', { order: 'created_at', ascending: false })
          state.picks = state.picks.map((p) => p.id === id ? Object.assign({}, p, { saved: true }) : p)
          toast('已加入我的文献库', 'success'); renderDaily(); break
        }
        case 'read-pick': {
          const pick = state.picks.find((p) => p.id === id)
          await updateRow('daily_picks', id, { is_read: !pick.is_read })
          state.picks = state.picks.map((p) => p.id === id ? Object.assign({}, p, { is_read: !pick.is_read }) : p)
          renderDaily(); break
        }
        case 'ai-paper': await aiPaperSummary(id); break
        case 'add-paper':
          openModal('新增文献', '<div class="field"><label>标题</label><input id="np-title" type="text" placeholder="论文标题" /></div><div class="field"><label>作者</label><input id="np-authors" type="text" placeholder="多位作者用逗号分隔" /></div><div class="form-row"><div class="field"><label>年份</label><input id="np-year" type="number" placeholder="2026" /></div><div class="field"><label>期刊 / 会议</label><input id="np-venue" type="text" /></div></div><div class="field"><label>摘要</label><textarea id="np-abstract" rows="4"></textarea></div>', '<button class="btn btn-outline" data-action="close-modal">取消</button><button class="btn btn-primary" data-action="save-new-paper">保存</button>')
          break
        case 'save-new-paper': {
          const title = $('#np-title').value.trim()
          if (!title) { toast('请填写标题', 'error'); break }
          const paper = await insertRow('papers', {
            title: title, authors: $('#np-authors').value.trim(), year: parseInt($('#np-year').value, 10) || null,
            venue: $('#np-venue').value.trim(), abstract: $('#np-abstract').value.trim()
          })
          closeModal(); renderLibrary(); toast('文献已保存', 'success'); break
        }
        case 'doi-lookup':
          openModal('DOI 检索', '<div class="field"><label>DOI</label><input id="doi-input" type="text" placeholder="例如 10.1038/s41586-023-06006-7" /></div><p class="tiny muted">通过 Crossref 自动补全题录信息。</p>', '<button class="btn btn-outline" data-action="close-modal">取消</button><button class="btn btn-primary" data-action="do-doi">检索并导入</button>')
          break
        case 'do-doi': {
          const doi = $('#doi-input').value.trim().replace(/^https?:\/\/doi\.org\//i, '')
          if (!doi) break
          const response = await desktop.fetchJson('https://api.crossref.org/works/' + encodeURIComponent(doi))
          const item = response.message || {}
          const paper = await insertRow('papers', {
            title: (item.title || ['未命名文献'])[0], authors: (item.author || []).map((a) => [a.given, a.family].filter(Boolean).join(' ')).join(', '),
            year: item.published && item.published['date-parts'] && item.published['date-parts'][0] ? item.published['date-parts'][0][0] : null,
            venue: (item['container-title'] || [''])[0], doi: item.DOI, url: item.URL, abstract: stripHtml(item.abstract || '')
          })
          closeModal(); renderLibrary(); toast('已导入 Crossref 题录', 'success'); break
        }
        case 'import-bib':
          openModal('导入文献', '<div class="field"><label>选择 BibTeX (.bib) 或 RIS (.ris) 文件</label><input id="bib-file" type="file" accept=".bib,.ris,.txt" /></div><p class="tiny muted">也可以直接粘贴内容：</p><textarea id="bib-text" rows="6" placeholder="粘贴 BibTeX 或 RIS 内容"></textarea>', '<button class="btn btn-outline" data-action="close-modal">取消</button><button class="btn btn-primary" data-action="do-import">导入</button>')
          break
        case 'do-import': {
          const file = $('#bib-file').files[0]
          const text = file ? await file.text() : $('#bib-text').value
          const rows = /@\w+\s*\{/.test(text) ? parseBibtex(text) : parseRis(text)
          if (!rows.length) { toast('没有解析到可导入的文献', 'error'); break }
          const created = await insertRows('papers', rows.map((r) => Object.assign(r, { collection: '导入文献' })))
          closeModal(); renderLibrary(); toast('已导入 ' + created.length + ' 篇文献', 'success'); break
        }
        case 'export-bib': {
          const saved = await desktop.exportFile({
            title: '导出 BibTeX', defaultName: '研途-文献库.bib',
            filters: [{ name: 'BibTeX 文件', extensions: ['bib', 'txt'] }],
            content: bibtexExport()
          })
          if (saved) toast('BibTeX 已导出', 'success')
          break
        }
        case 'read-local-pdf': {
          const input = document.createElement('input')
          input.type = 'file'; input.accept = 'application/pdf,.pdf'
          input.onchange = () => {
            const file = input.files[0]
            if (!file) return
            const url = URL.createObjectURL(file)
            openModal('本地阅读 · ' + file.name, '<iframe class="pdf-frame" src="' + url + '#toolbar=1" title="PDF 阅读"></iframe>', '<button class="btn btn-outline" data-action="close-modal" data-pdf-url="' + esc(url) + '">关闭</button>')
          }
          input.click(); break
        }
        case 'open-paper': openPaper(id); break
        case 'rate-paper': {
          const p = state.papers.find((x) => x.id === id)
          const rating = (p.rating || 0) % 5 + 1
          const updated = await updateRow('papers', id, { rating: rating, status: rating === 5 ? 'starred' : p.status })
          state.papers = state.papers.map((x) => x.id === id ? updated : x); renderLibrary(); break
        }
        case 'save-notes': {
          const tags = $('#drawer-tags').value.split(/[,，]/).map((t) => t.trim()).filter(Boolean)
          const updated = await updateRow('papers', id, {
            notes: $('#drawer-notes').value, tags: tags, collection: $('#drawer-collection').value.trim() || '未分类'
          })
          state.papers = state.papers.map((x) => x.id === id ? updated : x)
          toast('笔记已保存', 'success'); openPaper(id); renderLibrary(); break
        }
        case 'upload-pdf': {
          const input = document.createElement('input')
          input.type = 'file'; input.accept = 'application/pdf,.pdf'
          input.onchange = () => uploadPdf(id, input.files[0])
          input.click(); break
        }
        case 'open-pdf': await openPdf(id); break
        case 'open-source-pdf': {
          const paper = state.papers.find((p) => p.id === id)
          if (paper && paper.source_path) {
            try { await desktop.openPdf(paper.source_path) } catch (e) { toast(friendly(e), 'error') }
          }
          break
        }
        case 'scan-folder': {
          const folder = await desktop.chooseFolder()
          if (!folder) break
          toast('正在扫描本地 PDF…')
          try {
            const found = await desktop.scanFolder(folder)
            if (!found.length) { toast('该文件夹下没有找到 PDF', 'error'); break }
            const known = new Set(state.papers.map((p) => p.source_path || p.pdf_path).filter(Boolean))
            const rows = found.filter((f) => !known.has(f.sourcePath)).map((f) => ({
              title: f.title, authors: f.authors, year: f.year, venue: f.venue,
              abstract: f.abstract, tags: f.tags || [], source_path: f.sourcePath, collection: '本地扫描'
            }))
            if (!rows.length) { toast('这些 PDF 已经在馆藏中'); break }
            await insertRows('papers', rows)
            state.papers = await selectRows('papers', { order: 'created_at', ascending: false })
            renderLibrary()
            toast('已导入 ' + rows.length + ' 篇本地文献', 'success')
          } catch (e) { toast('扫描失败：' + friendly(e), 'error') }
          break
        }
        case 'delete-paper':
          openModal('确认删除', '<p>确定删除这篇文献吗？此操作不可恢复。</p>', '<button class="btn btn-outline" data-action="close-modal">取消</button><button class="btn btn-danger" data-action="confirm-delete-paper" data-id="' + id + '">确认删除</button>')
          break
        case 'confirm-delete-paper':
          await deleteRow('papers', id)
          state.papers = state.papers.filter((p) => p.id !== id)
          closeModal(); closeDrawer(); renderLibrary(); toast('已删除', 'success'); break
        case 'add-task': {
          const title = $('#task-title').value.trim()
          if (!title) { toast('请输入任务内容', 'error'); break }
          const task = await insertRow('tasks', { title: title, priority: $('#task-priority').value, task_date: todayISO() })
          renderTasks(); break
        }
        case 'toggle-task': {
          const task = state.tasks.find((t) => t.id === id)
          const updated = await updateRow('tasks', id, { done: !task.done })
          state.tasks = state.tasks.map((t) => t.id === id ? updated : t)
          renderView(state.view); break
        }
        case 'delete-task':
          await deleteRow('tasks', id); state.tasks = state.tasks.filter((t) => t.id !== id); renderTasks(); break
        case 'focus-task': {
          const task = state.tasks.find((t) => t.id === id)
          stopTimer(); state.timer.mode = 'focus'; state.timer.remaining = 25 * 60; state.timer.label = task ? task.title : ''
          renderView('break'); startTimer(); break
        }
        case 'add-project':
          openModal('新建项目', '<div class="field"><label>项目名称</label><input id="npj-name" type="text" /></div><div class="field"><label>简介</label><textarea id="npj-desc" rows="3"></textarea></div><div class="form-row"><div class="field"><label>截止日期</label><input id="npj-due" type="date" /></div><div class="field"><label>状态</label><select id="npj-status"><option value="active">进行中</option><option value="paused">暂停</option><option value="done">已完成</option></select></div></div>', '<button class="btn btn-outline" data-action="close-modal">取消</button><button class="btn btn-primary" data-action="save-project">创建</button>')
          break
        case 'save-project': {
          const name = $('#npj-name').value.trim()
          if (!name) { toast('请填写项目名称', 'error'); break }
          const project = await insertRow('projects', { name: name, description: $('#npj-desc').value.trim(), due_date: $('#npj-due').value || null, status: $('#npj-status').value })
          closeModal(); renderProjects(); break
        }
        case 'add-milestone':
          openModal('新增里程碑', '<div class="field"><label>里程碑内容</label><input id="nm-title" type="text" placeholder="例如：完成数据集清洗" /></div><div class="field"><label>截止日期</label><input id="nm-due" type="date" /></div>', '<button class="btn btn-outline" data-action="close-modal">取消</button><button class="btn btn-primary" data-action="save-milestone" data-id="' + id + '">添加</button>')
          break
        case 'save-milestone': {
          const title = $('#nm-title').value.trim()
          if (!title) break
          const ms = await insertRow('milestones', { project_id: id, title: title, due_date: $('#nm-due').value || null })
          closeModal(); renderProjects(); break
        }
        case 'toggle-milestone': {
          const ms = state.milestones.find((m) => m.id === id)
          const updated = await updateRow('milestones', id, { done: !ms.done })
          state.milestones = state.milestones.map((m) => m.id === id ? updated : m)
          const all = state.milestones.filter((m) => m.project_id === updated.project_id)
          const pct = all.length ? Math.round(all.filter((m) => m.done).length / all.length * 100) : 0
          const project = await updateRow('projects', updated.project_id, { progress: pct })
          state.projects = state.projects.map((p) => p.id === project.id ? project : p)
          renderProjects(); break
        }
        case 'delete-project':
          openModal('确认删除', '<p>删除项目会同时移除其里程碑，且不可恢复。确定继续吗？</p>', '<button class="btn btn-outline" data-action="close-modal">取消</button><button class="btn btn-danger" data-action="confirm-delete-project" data-id="' + id + '">确认删除</button>')
          break
        case 'confirm-delete-project': {
          const ms = state.milestones.filter((m) => m.project_id === id)
          for (const m of ms) await deleteRow('milestones', m.id)
          await deleteRow('projects', id)
          state.milestones = state.milestones.filter((m) => m.project_id !== id)
          state.projects = state.projects.filter((p) => p.id !== id)
          closeModal(); renderProjects(); toast('项目已删除', 'success'); break
        }
        case 'refresh-feed': await refreshFeed(el.dataset.kind); break
        case 'feed-search': {
          const input = $('#feed-keyword')
          const q = input ? input.value.trim() : ''
          if (!q) { toast('请输入检索关键词', 'error'); break }
          await refreshFeed('industry', { keyword: q })
          break
        }
        case 'feed-fav-only': {
          const kind = el.dataset.kind
          state.feedFavOnly[kind] = !state.feedFavOnly[kind]
          renderView(kind)
          break
        }
        case 'toggle-fav': {
          const feed = state.feeds.find((f) => f.id === id)
          if (!feed) break
          const updated = await updateRow('feed_items', id, { faved: !feed.faved })
          state.feeds = state.feeds.map((f) => f.id === id ? updated : f)
          toast(updated.faved ? '已加入收藏' : '已取消收藏', 'success')
          renderView(state.view)
          break
        }
        case 'news-section': state.newsSection = el.dataset.section; renderView('news'); break
        case 'refresh-news': await refreshNews(state.newsSection); break
        case 'timer-mode':
          stopTimer(); state.timer.mode = el.dataset.mode
          state.timer.remaining = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 }[state.timer.mode]
          renderBreak(); break
        case 'timer-toggle':
          if (state.timer.running) stopTimer(); else startTimer()
          renderBreak(); break
        case 'timer-reset': stopTimer(); state.timer.remaining = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 }[state.timer.mode]; renderBreak(); break
        case 'next-quote': state.quoteIndex++; renderBreak(); break
        case 'next-prompt': state.promptIndex++; renderBreak(); break
        case 'save-profile': {
          const raw = $('#set-interests').value
          const interests = raw.split(/[,，、]/).map((s) => s.trim()).filter(Boolean)
          state.profile = Object.assign({}, state.profile, {
            interests: interests.length ? interests : DEFAULT_INTERESTS,
            display_name: $('#set-name').value.trim() || '',
            daily_count: parseInt($('#set-count').value, 10) || 5,
            ai_model: $('#set-model') ? $('#set-model').value : state.aiModel,
            sci_years: $('#set-sci-years') ? $('#set-sci-years').value : '1',
            sci_sort: $('#set-sci-sort') ? $('#set-sci-sort').value : 'relevance',
            sci_min_if: parseFloat($('#set-min-if') && $('#set-min-if').value) || 0,
            translate_abstract: $('#set-translate') ? $('#set-translate').checked : false
          })
          state.aiModel = state.profile.ai_model
          state.sci.years = state.profile.sci_years
          state.sci.sort = state.profile.sci_sort
          state.sci.minIf = state.profile.sci_min_if
          await persist()
          toast('设置已保存到本机', 'success'); renderSettings(); break
        }
        case 'save-deepseek-key': {
          const key = $('#set-deepseek-key') ? $('#set-deepseek-key').value.trim() : ''
          try {
            await desktop.saveDeepSeekKey(key)
            toast(key ? '密钥已保存到本机' : '密钥已清除', 'success')
            renderSettings()
          } catch (err) { toast(friendly(err), 'error') }
          break
        }
        case 'export-data': {
          const payload = { exported_at: new Date().toISOString(), profile: state.profile, papers: state.papers, daily_picks: state.picks, tasks: state.tasks, projects: state.projects, milestones: state.milestones, feed_items: state.feeds, focus_sessions: state.sessions }
          const saved = await desktop.exportFile({
            title: '导出研途数据', defaultName: '研途-个人数据.json',
            filters: [{ name: 'JSON 文件', extensions: ['json'] }],
            content: JSON.stringify(payload, null, 2)
          })
          if (saved) toast('数据已导出到：' + saved, 'success')
          break
        }
      }
    } catch (err) { toast('操作失败：' + friendly(err), 'error') }
  })

  function startTimer() {
    if (state.timer.running) return
    state.timer.running = true
    if (state.timer.handle) clearInterval(state.timer.handle)
    state.timer.handle = setInterval(tickTimer, 1000)
    updateFocusMini()
  }

  document.addEventListener('change', async (e) => {
    const el = e.target
    if (el.id === 'lib-collection') { state.library.collection = el.value; renderLibrary() }
    else if (el.id === 'lib-status') { state.library.status = el.value; renderLibrary() }
    else if (el.dataset.action === 'project-progress') {
      try {
        const updated = await updateRow('projects', Number(el.dataset.id), { progress: Number(el.value) })
        state.projects = state.projects.map((p) => p.id === updated.id ? updated : p)
      } catch (err) { toast(friendly(err), 'error') }
    }
  })

  let searchTimer = null
  document.addEventListener('input', (e) => {
    if (e.target.id === 'lib-q') {
      state.library.q = e.target.value
      clearTimeout(searchTimer)
      searchTimer = setTimeout(() => { renderLibrary(); const input = $('#lib-q'); if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length) } }, 250)
    }
  })

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return
    if (e.target.id === 'sci-keyword') {
      e.preventDefault()
      const options = readSciOptions()
      state.busy.daily = true; renderDaily()
      refreshDailyPicks(true, options)
        .catch((err) => toast(friendly(err), 'error'))
        .finally(() => { state.busy.daily = false; renderDaily() })
    } else if (e.target.id === 'feed-keyword') {
      e.preventDefault()
      const q = e.target.value.trim()
      if (q) refreshFeed('industry', { keyword: q })
      else toast('请输入检索关键词', 'error')
    } else if (e.target.id === 'ai-question' && !e.shiftKey) {
      e.preventDefault()
      const form = $('#ai-chat-form')
      if (form) form.requestSubmit()
    }
  })

  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'ai-chat-form') return
    e.preventDefault()
    const input = $('#ai-question')
    if (!input) return
    const question = input.value
    input.value = ''
    await aiAsk(question)
  })

  $('#global-search').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return
    const q = e.target.value.trim().toLowerCase()
    if (!q) return
    const matched = []
    state.papers.filter((p) => p.title.toLowerCase().indexOf(q) >= 0).slice(0, 4).forEach((p) => matched.push(['文献', p.title, 'library']))
    state.tasks.filter((t) => t.title.toLowerCase().indexOf(q) >= 0).slice(0, 4).forEach((t) => matched.push(['任务', t.title, 'tasks']))
    state.feeds.filter((f) => f.title.toLowerCase().indexOf(q) >= 0).slice(0, 4).forEach((f) => matched.push(['资讯', f.title, f.kind]))
    openModal('搜索结果', matched.length ? matched.map((m) => '<div class="paper-row"><span class="badge">' + esc(m[0]) + '</span><div><h4>' + esc(m[1]) + '</h4></div><button class="btn btn-soft btn-sm" data-action="go" data-view="' + m[2] + '">查看</button></div>').join('') : '<div class="empty">没有找到匹配内容</div>')
  })

  const dataDirButton = $('#open-data-dir')
  if (dataDirButton) dataDirButton.addEventListener('click', async () => {
    try { await desktop.openDataFolder() } catch (e) { toast(friendly(e), 'error') }
  })
  $('#user-avatar').addEventListener('click', () => renderView('settings'))
  $('#mobile-menu').addEventListener('click', () => $('#sidebar').classList.toggle('open'))
  $('#drawer-backdrop').addEventListener('click', closeDrawer)
  $('#modal-backdrop').addEventListener('click', (e) => { if (e.target === $('#modal-backdrop')) closeModal() })

  if (desktop.onPetAction) {
    desktop.onPetAction(async (payload) => {
      try {
        const type = payload && payload.type
        if (type === 'feed') await petFeed()
        else if (type === 'play') await petPlay()
        else if (type === 'checkin') await petCheckin(payload.id)
        else if (type === 'compact') await petToggleCompact()
        else if (type === 'focus') { await desktop.focusMain(); renderView('break') }
        else if (type === 'state') await syncPetWindow()
      } catch (e) { /* 忽略宠物窗口的无效操作 */ }
    })
  }
  setTimeout(checkPetReminders, 4000)
  setInterval(checkPetReminders, 30000)

  restoreAuth()
})()
