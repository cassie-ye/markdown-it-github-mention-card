import type MarkdownIt from 'markdown-it'

const reCapture = /^\{([^\{\}\n]*?)\}([^\[\]\{\}\(\)]|$)/i
const reHtmlProtocol = /^https?:\/\//i
const reGitHubScope = /^(?:https?:\/\/)?github\.com\/([\w_-]*?)(?:$|\/)/

export interface ParsedMagicLink {
  text?: string
  link: string
  type?: string
  class?: string[]
  imageUrl?: string
}

export interface ResolvedMagicLink extends Required<ParsedMagicLink> {}

export interface MagicLinkHandler {
  name: string
  handler: (content: string) => ParsedMagicLink | void | false
  postprocess?: (parsed: ResolvedMagicLink) => ResolvedMagicLink | void
}

export interface MagicLinkHandlerLinkOptions {
  /**
   * Map of link names to URLs. Case-sensitive.
   *
   * For example, `{ 'Google': 'https://google.com' }` will allow you to use `{Google}` in your markdown without specifying the URL
   */
  linksMap?: Record<string, string | { link: string, imageUrl?: string }>
}

export interface MarkdownItMagicLinkOptions extends MagicLinkHandlerLinkOptions {
  handlers?: MagicLinkHandler[]

  /**
   * Array of RegExp and string pairs to override the default image URL
   */
  imageOverrides?: [RegExp | string, string][]
}

const GITHUB_SPECIAL_ROUTES = [
  'settings',
  'pulls',
  'issues',
  'discussions',
  'sponsor',
  'sponsors',
  'notifications',
]

export function handlerLink(options?: MagicLinkHandlerLinkOptions): MagicLinkHandler {
  return {
    name: 'link',
    handler(content: string) {
      const parts = content.split('|').map(i => i.trim())
      let text = parts[0]
      let url: string | undefined = parts.length > 1
        ? parts[1]
        : undefined
      const type = 'link'
      let imageUrl: string | undefined

      let linkDefaults = text ? options?.linksMap?.[text] : undefined
      if (typeof linkDefaults === 'string')
        linkDefaults = { link: linkDefaults }

      url ||= linkDefaults?.link || parts[0]
      imageUrl ||= linkDefaults?.imageUrl

      if (!url?.match(/^https?:\/\//))
        return false

      text ||= url.replace(reHtmlProtocol, '')
      imageUrl ||= `https://favicon.yandex.net/favicon/${new URL(url || '').hostname}`

      return {
        text,
        link: url,
        type,
        imageUrl,
      }
    },
  }
}

// 通过爬取 GitHub 用户页面获取信息（避免 API 速率限制）
export async function getGithubInfosByUsername(username: string) {
  const url = `https://github.com/${username}`

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'text/html',
      },
    })

    if (!response.ok)
      throw new Error(`GitHub 页面错误: ${response.status} ${response.statusText}`)

    const html = await response.text()

    // 解析 HTML 提取用户信息
    // 注意：在 Node.js 环境中需要使用其他解析库，这里假设在浏览器环境
    const parser = typeof DOMParser !== 'undefined' ? new DOMParser() : null
    if (!parser) {
      // 如果不在浏览器环境，回退到 API
      return getGithubInfosByUsernameAPI(username)
    }

    const doc = parser.parseFromString(html, 'text/html')

    // 提取用户信息
    const userInfo: any = {
      login: username,
      name: null,
      bio: null,
      location: null,
      blog: null,
      html_url: url,
      avatar_url: `https://github.com/${username}.png`,
      followers: 0,
      following: 0,
      public_repos: 0,
    }

    // 提取名称
    const nameEl = doc.querySelector('span[itemprop="name"]')
      || doc.querySelector('.p-name')
      || doc.querySelector('h1[class*="name"]')
    if (nameEl)
      userInfo.name = nameEl.textContent?.trim() || null

    // 提取简介
    const bioEl = doc.querySelector('div[data-bio-text]')
      || doc.querySelector('.p-note')
      || doc.querySelector('[class*="bio"]')
    if (bioEl)
      userInfo.bio = bioEl.textContent?.trim() || null

    // 提取位置
    const locationEl = doc.querySelector('span[itemprop="homeLocation"]')
      || doc.querySelector('[class*="location"]')
    if (locationEl)
      userInfo.location = locationEl.textContent?.trim() || null

    // 提取头像
    const avatarEl = doc.querySelector(`img[alt*="${username}"]`)
      || doc.querySelector('img.avatar')
      || doc.querySelector('[class*="avatar"] img')
    if (avatarEl)
      userInfo.avatar_url = avatarEl.getAttribute('src') || userInfo.avatar_url

    // 提取关注者和关注数
    const statsEls = doc.querySelectorAll('[class*="Counter"]')
    statsEls.forEach((el) => {
      const text = el.textContent?.trim() || ''
      const num = Number.parseInt(text.replace(/,/g, '')) || 0
      const label = el.closest('a')?.getAttribute('aria-label') || ''

      if (label.includes('followers') || label.includes('关注者'))
        userInfo.followers = num
      else if (label.includes('following') || label.includes('关注中'))
        userInfo.following = num
      else if (label.includes('repositories') || label.includes('仓库'))
        userInfo.public_repos = num
    })

    // 提取网站链接
    const blogEl = doc.querySelector('a[rel="me"]')
      || doc.querySelector('[class*="website"] a')
    if (blogEl)
      userInfo.blog = blogEl.getAttribute('href') || null

    return userInfo
  }
  catch (error: any) {
    // 如果爬取失败，回退到 API
    if (error.message?.includes('CORS') || error.message?.includes('Failed to fetch'))
      return getGithubInfosByUsernameAPI(username)

    throw error
  }
}

// 备用方案：使用 API（如果爬取失败）
async function getGithubInfosByUsernameAPI(username: string) {
  const url = `https://api.github.com/users/${username}`
  const response = await fetch(url)
  if (!response.ok)
    throw new Error(`GitHub API 错误: ${response.status} ${response.statusText}`)

  const data = await response.json()
  return data
}

export function handlerGitHubAt(): MagicLinkHandler {
  return {
    name: 'github-at',
    handler(content: string) {
      const parts = content.split('|').map(i => i.trim())
      const loginAt = parts[0]
      const text = parts[1]
      const link = parts[2]

      if (!loginAt.startsWith('@'))
        return false

      const login = loginAt.slice(1)
      // 注意：markdown-it 的 inline ruler 是同步的，不能在这里异步获取数据
      // 数据获取将在客户端通过 JavaScript 完成
      return {
        text: text || login.toUpperCase(),
        link: link || `https://github.com/${login}`,
        type: 'github-at',
        imageUrl: `https://github.com/${login}.png`,
      }
    },
    postprocess(parsed: ResolvedMagicLink) {
      if (parsed.link.match(reGitHubScope) && parsed.type !== 'github-at') {
        const login = parsed.link.match(reGitHubScope)![1]
        if (!GITHUB_SPECIAL_ROUTES.includes(login) && parsed.imageUrl.startsWith('https://favicon.yandex.net'))
          parsed.imageUrl = `https://github.com/${login}.png`
      }
    },
  }
}

export function parseMagicLink(content: string, handlers: MagicLinkHandler[]) {
  for (const handler of handlers) {
    const parsed = handler.handler(content)
    if (parsed)
      return parsed
  }
  return false
}

export default function MarkdownItMagicLink(md: MarkdownIt, options: MarkdownItMagicLinkOptions = {}) {
  const {
    handlers = [
      handlerLink(options),
      handlerGitHubAt(),
    ],
  } = options

  md.inline.ruler.before('text', 'magic-link', (state, silent) => {
    if (state.src.charCodeAt(state.pos) !== '{'.charCodeAt(0))
      return false

    const starts = state.src.slice(state.pos)
    const match = starts.match(reCapture)
    if (!match)
      return false

    const fullMatch = match[0]
    const tailingChar = match[2]

    const parsed = parseMagicLink(match[1], handlers)
    if (!parsed)
      return false

    if (!silent) {
      let resolved = {
        class: [],
        ...parsed,
      } as ResolvedMagicLink

      resolved.link = state.md.normalizeLink(parsed.link)
      resolved.class.push('markdown-magic-link', `markdown-magic-link-${parsed.type}`)
      resolved.text ||= resolved.link.replace(reHtmlProtocol, '')
      resolved.imageUrl ||= `https://favicon.yandex.net/favicon/${new URL(resolved.link || '').hostname}`

      for (const handler of handlers)
        resolved = handler.postprocess?.(resolved) || resolved

      for (const [regex, value] of options.imageOverrides || []) {
        if (typeof regex === 'string' ? resolved.link === regex : resolved.link.match(regex)) {
          resolved.imageUrl = value
          break
        }
      }

      const githubLogin = resolved.type === 'github-at'
        ? resolved.link.replace('https://github.com/', '').split('/')[0]
        : null

      const linkId = githubLogin ? `magic-link-${githubLogin}-${Math.random().toString(36).substr(2, 9)}` : null

      const token_o = state.push('link_open', 'a', 1)
      token_o.attrs = [
        ['href', resolved.link],
        ['class', resolved.class.join(' ')],
      ]
      if (githubLogin) {
        token_o.attrs.push(['data-github-user', githubLogin])
        token_o.attrs.push(['data-magic-link-id', linkId || ''])
      }
      token_o.info = 'auto'

      const token_i = state.push('html_inline', '', 0)
      token_i.content = `<span class="markdown-magic-link-image" style="background-image: url('${resolved.imageUrl}');"></span>`

      const token_t = state.push('text', '', 0)
      token_t.content = resolved.text

      const token_c = state.push('link_close', 'a', -1)
      token_c.info = 'auto'

      // 如果是 GitHub @mention，添加隐藏的卡片容器
      if (githubLogin && linkId) {
        const card_token = state.push('html_inline', '', 0)
        card_token.content = `<div id="${linkId}-card" class="markdown-magic-card" style="display: none; position: absolute; z-index: 1000; margin-top: 5px;"></div>`
      }
    }

    state.pos += fullMatch.length - tailingChar.length
    return true
  })
}

// HTML 转义辅助函数
function escapeHtml(text: string): string {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

// 客户端辅助函数：初始化 GitHub 链接的悬停卡片功能
export function initGithubCardHover(container: HTMLElement | Document = document) {
  const links = container.querySelectorAll('a[data-github-user]') as NodeListOf<HTMLElement>

  links.forEach((link) => {
    const username = link.getAttribute('data-github-user')
    const linkId = link.getAttribute('data-magic-link-id')

    if (!username || !linkId)
      return

    const cardId = `${linkId}-card`
    let cardElement: HTMLElement | null = null
    let isLoading = false
    let userInfoCache: any = null

    // 渲染卡片内容
    const renderCard = (card: HTMLElement, userInfo: any) => {
      const name = userInfo.name || userInfo.login
      const bio = userInfo.bio || ''
      const location = userInfo.location || ''
      const blog = userInfo.blog || ''
      const followers = userInfo.followers || 0
      const following = userInfo.following || 0
      const publicRepos = userInfo.public_repos || 0
      const avatarUrl = userInfo.avatar_url || `https://github.com/${username}.png`

      card.innerHTML = `
        <div class="markdown-magic-card__1">
          <img src="${avatarUrl}" alt="${username}" class="markdown-magic-card__1-img" style="width: 64px; height: 64px; border-radius: 50%;">
          <div style="flex: 1;">
            <div class="markdown-magic-card__1-name">${escapeHtml(name)}</div>
            <div style="color: #666; font-size: 14px; margin-top: 4px;">@${username}</div>
            ${bio ? `<div style="margin-top: 8px; color: #555; font-size: 14px;">${escapeHtml(bio)}</div>` : ''}
            ${location ? `<div style="margin-top: 4px; color: #666; font-size: 13px;">📍 ${escapeHtml(location)}</div>` : ''}
            ${blog ? `<div style="margin-top: 4px; color: #0366d6; font-size: 13px;"><a href="${escapeHtml(blog)}" target="_blank" style="color: #0366d6; text-decoration: none;">🔗 ${escapeHtml(blog)}</a></div>` : ''}
            <div style="margin-top: 8px; display: flex; gap: 16px; font-size: 13px; color: #666;">
              <span><strong>${followers}</strong> followers</span>
              <span><strong>${following}</strong> following</span>
              <span><strong>${publicRepos}</strong> repos</span>
            </div>
            <div style="margin-top: 8px;" class="card-github">
              <a href="${userInfo.html_url || `https://github.com/${username}`}" target="_blank" style="color: #0366d6; text-decoration: none; font-size: 13px;">查看 GitHub 主页 →</a>
            </div>
          </div>
        </div>
      `
    }

    // 定位卡片位置
    const positionCard = (linkEl: HTMLElement, card: HTMLElement) => {
      const rect = linkEl.getBoundingClientRect()
      const cardRect = card.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight

      // 默认显示在链接下方
      let top = rect.bottom + 5
      let left = rect.left

      // 如果右侧空间不足，左对齐
      if (left + cardRect.width > viewportWidth)
        left = viewportWidth - cardRect.width - 10

      // 如果下方空间不足，显示在上方
      if (top + cardRect.height > viewportHeight)
        top = rect.top - cardRect.height - 5

      // 确保不超出左边界
      if (left < 10)
        left = 10

      card.style.top = `${top}px`
      card.style.left = `${left}px`
    }

    // 创建卡片元素（如果不存在）
    const ensureCard = () => {
      if (!cardElement) {
        cardElement = document.getElementById(cardId)
        if (!cardElement) {
          // 如果卡片不存在，创建一个
          cardElement = document.createElement('div')
          cardElement.id = cardId
          cardElement.className = 'markdown-magic-card'
          cardElement.style.cssText = 'display: none; position: absolute; z-index: 1000; margin-top: 5px;'
          // 插入到链接后面
          link.parentNode?.insertBefore(cardElement, link.nextSibling)
        }
      }
      return cardElement
    }

    // 显示卡片
    const showCard = async () => {
      const card = ensureCard()
      if (!card)
        return

      // 如果已有缓存，直接显示
      if (userInfoCache) {
        renderCard(card, userInfoCache)
        positionCard(link, card)
        card.style.display = 'block'
        return
      }

      // 如果正在加载，不重复请求
      if (isLoading)
        return

      isLoading = true

      // 显示加载状态
      card.innerHTML = '<div style="padding: 15px; text-align: center; color: #666;">加载中...</div>'
      card.style.display = 'block'
      positionCard(link, card)

      try {
        // 调用 getGithubInfosByUsername 获取用户信息
        const userInfo = await getGithubInfosByUsername(username)
        userInfoCache = userInfo
        renderCard(card, userInfo)
      }
      catch (error: any) {
        card.innerHTML = `<div style="padding: 15px; color: #d73a49;">加载失败: ${error.message || '未知错误'}</div>`
      }
      finally {
        isLoading = false
      }
    }

    // 隐藏卡片
    const hideCard = () => {
      if (cardElement)
        cardElement.style.display = 'none'
    }

    // 添加鼠标事件
    link.addEventListener('mouseenter', showCard)
    link.addEventListener('mouseleave', hideCard)

    // 当窗口大小改变时重新定位
    let resizeTimer: any
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        if (cardElement && cardElement.style.display !== 'none')
          positionCard(link, cardElement)
      }, 100)
    })
  })
}
