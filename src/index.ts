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

export interface MarkdownItMagicLinkOptions {
  handlers?: MagicLinkHandler[]

  /**
   * Array of RegExp and string pairs to override the default image URL
   */
  imageOverrides?: [RegExp | string, string][]

  /**
   * GitHub Personal Access Token for API requests
   * If provided, will be used to authenticate GitHub API calls
   * Get your token from: https://github.com/settings/tokens
   */
  githubToken?: string
}

// 模块级别的 GitHub token 存储
let globalGitHubToken: string | undefined

const GITHUB_SPECIAL_ROUTES = [
  'settings',
  'pulls',
  'issues',
  'discussions',
  'sponsor',
  'sponsors',
  'notifications',
]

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

      // 从索引1开始截取到末尾，去掉第一个字符(@)
      const login = loginAt.slice(1)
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
      handlerGitHubAt(),
    ],
    githubToken,
  } = options

  // 存储 GitHub token 到模块级别变量
  if (githubToken)
    globalGitHubToken = githubToken

  md.inline.ruler.before('text', 'magic-link', (state, silent) => {
    // state.src: 完整的markdown源文本
    // state.pos: 当前解析的位置
    if (state.src.charCodeAt(state.pos) !== '{'.charCodeAt(0))
      return false
    // 从当前位置开始截取到末尾
    const starts = state.src.slice(state.pos)
    // 匹配正则表达式
    const match = starts.match(reCapture)
    // 如果匹配失败，返回false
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

      // 使用markdown-it的normalizeLink方法，将链接转换为标准格式
      resolved.link = state.md.normalizeLink(parsed.link)
      // 添加类名
      resolved.class.push('markdown-magic-link', `markdown-magic-link-${parsed.type}`)
      // 如果text为空，则使用链接的域名作为text
      resolved.text ||= resolved.link.replace(reHtmlProtocol, '')
      // 如果imageUrl为空，则使用favicon.yandex.net的favicon
      resolved.imageUrl ||= `https://favicon.yandex.net/favicon/${new URL(resolved.link || '').hostname}`

      // 处理postprocess
      for (const handler of handlers)
        resolved = handler.postprocess?.(resolved) || resolved

      // 处理imageOverrides
      for (const [regex, value] of options.imageOverrides || []) {
        if (typeof regex === 'string' ? resolved.link === regex : resolved.link.match(regex)) {
          resolved.imageUrl = value
          break
        }
      }

      // 检测是否是 GitHub 用户链接
      const githubUserMatch = resolved.link.match(reGitHubScope)
      const githubUsername = githubUserMatch && !GITHUB_SPECIAL_ROUTES.includes(githubUserMatch[1])
        ? githubUserMatch[1]
        : null

      // 创建<a>开始标签
      const token_o = state.push('link_open', 'a', 1)
      const attrs: [string, string][] = [
        ['href', resolved.link],
        ['class', resolved.class.join(' ')],
      ]

      // 如果是 GitHub 用户链接，添加 data-github-user 属性
      if (githubUsername)
        attrs.push(['data-github-user', githubUsername])

      token_o.attrs = attrs
      token_o.info = 'auto'

      // 创建图标span标签
      const token_i = state.push('html_inline', '', 0)
      token_i.content = `<span class="markdown-magic-link-image" style="background-image: url('${resolved.imageUrl}');"></span>`

      // 创建链接文本
      const token_t = state.push('text', '', 0)
      token_t.content = resolved.text

      // 创建<a>结束标签
      const token_c = state.push('link_close', 'a', -1)
      token_c.info = 'auto'
    }

    state.pos += fullMatch.length - tailingChar.length
    return true
  })
}

/**
 * 与包名一致的别名导出（不破坏旧命名兼容性）。
 */
export const MarkdownItGitHubMentionCard = MarkdownItMagicLink
export type MarkdownItGitHubMentionCardOptions = MarkdownItMagicLinkOptions

/**
 * GitHub 用户信息接口
 */
export interface GitHubUserInfo {
  login: string
  id: number
  avatar_url: string
  html_url: string
  name: string | null
  company: string | null
  blog: string | null
  location: string | null
  email: string | null
  bio: string | null
  public_repos: number
  public_gists: number
  followers: number
  following: number
  created_at: string
  updated_at: string
}

/**
 * 爬取 GitHub 个人信息
 * @param username GitHub 用户名
 * @param token GitHub Personal Access Token (可选，如果不提供则使用插件初始化时设置的 token)
 * @returns Promise<GitHubUserInfo | null> 返回用户信息，失败返回 null
 */
export async function fetchGitHubUserInfo(username: string, token?: string): Promise<GitHubUserInfo | null> {
  try {
    // 检查是否在浏览器环境
    if (typeof fetch === 'undefined') {
      console.warn('fetch is not available, cannot fetch GitHub user info')
      return null
    }

    // 清理用户名（移除 @ 符号和多余空格）
    const cleanUsername = username.replace(/^@/, '').trim()

    if (!cleanUsername) {
      console.warn('Invalid username')
      return null
    }

    // 构建请求头
    const headers: HeadersInit = {
      Accept: 'application/vnd.github.v3+json',
    }

    // 使用传入的 token 或模块级别的 token
    const authToken = token || globalGitHubToken
    if (authToken)
      headers.Authorization = `token ${authToken}`

    // 调用 GitHub API
    const response = await fetch(`https://api.github.com/users/${cleanUsername}`, {
      headers,
    })

    // 检查响应状态
    if (!response.ok) {
      if (response.status === 404) {
        console.warn(`GitHub user "${cleanUsername}" not found`)
        return null
      }
      throw new Error(`GitHub API error: ${response.status} ${response.statusText}`)
    }

    // 解析 JSON 数据
    const data = await response.json() as GitHubUserInfo
    return data
  }
  catch (error) {
    console.error('Error fetching GitHub user info:', error)
    return null
  }
}

/**
 * 初始化悬停卡片功能
 * 创建独立的卡片元素并绑定事件监听器，支持 GitHub 用户信息展示
 * @param token GitHub Personal Access Token (可选，如果不提供则使用插件初始化时设置的 token)
 *
 * 注意：在 SSR/SSG 场景下，由于构建时和浏览器端环境分离，
 * 建议在浏览器端调用时传递 token，例如：initHoverCard('your-github-token')
 */
export function initHoverCard(token?: string) {
  // 检查是否在浏览器环境
  if (typeof document === 'undefined')
    return

  // 优先使用传入的 token，其次使用模块级别的 token
  const authToken = token || globalGitHubToken

  // 检查卡片是否已存在
  let hoverCard = document.getElementById('markdown-magic-hover-card')

  // 如果不存在，创建卡片元素
  if (!hoverCard) {
    hoverCard = document.createElement('div')
    hoverCard.id = 'markdown-magic-hover-card'
    hoverCard.className = 'markdown-magic-hover-card'
    // 将创建的悬停卡片元素追加到页面的<body></body>末尾
    document.body.appendChild(hoverCard)

    // 添加样式（如果还没有）
    if (!document.getElementById('markdown-magic-hover-card-style')) {
      const style = document.createElement('style')
      style.id = 'markdown-magic-hover-card-style'
      style.textContent = `
        .markdown-magic-hover-card {
          display: none;
          position: fixed;
          z-index: 10000;
          padding: 0;
          background: white;
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          pointer-events: none;
          min-width: 280px;
          max-width: 320px;
          overflow: hidden;
        }
        .dark .markdown-magic-hover-card {
          background: #1f2937;
          color: #f9fafb;
        }
        .markdown-magic-hover-card.show {
          display: block;
        }
        .markdown-magic-hover-card.loading {
          padding: 16px;
          text-align: center;
          color: #666;
        }
        .dark .markdown-magic-hover-card.loading {
          color: #9ca3af;
        }
        .markdown-magic-hover-card-content {
          padding: 16px;
        }
        .markdown-magic-hover-card-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 12px;
        }
        .markdown-magic-hover-card-avatar {
          width: 48px;
          height: 48px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .markdown-magic-hover-card-info {
          flex: 1;
          min-width: 0;
        }
        .markdown-magic-hover-card-name {
          font-size: 16px;
          font-weight: 600;
          color: #24292f;
          margin: 0 0 4px 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .dark .markdown-magic-hover-card-name {
          color: #f9fafb;
        }
        .markdown-magic-hover-card-username {
          font-size: 14px;
          color: #656d76;
          margin: 0;
        }
        .dark .markdown-magic-hover-card-username {
          color: #9ca3af;
        }
        .markdown-magic-hover-card-location {
          font-size: 12px;
          color: #656d76;
          margin: 4px 0 0 0;
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .dark .markdown-magic-hover-card-location {
          color: #9ca3af;
        }
        .markdown-magic-hover-card-bio {
          font-size: 14px;
          color: #24292f;
          margin: 0 0 12px 0;
          line-height: 1.5;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .dark .markdown-magic-hover-card-bio {
          color: #f9fafb;
        }
        .markdown-magic-hover-card-stats {
          display: flex;
          gap: 16px;
          font-size: 12px;
          color: #656d76;
          padding-top: 12px;
          border-top: 1px solid #d0d7de;
        }
        .dark .markdown-magic-hover-card-stats {
          color: #9ca3af;
          border-top-color: #374151;
        }
        .markdown-magic-hover-card-stat {
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .markdown-magic-hover-card-error {
          padding: 16px;
          color: #d1242f;
          font-size: 14px;
        }
        .dark .markdown-magic-hover-card-error {
          color: #f85149;
        }
      `

      // 将样式标签添加到页面的<head></head>标签中
      document.head.appendChild(style)
    }
  }

  // 查找所有类名为 markdown-magic-link 且带有 data-github-user 属性的链接
  const links = document.querySelectorAll('.markdown-magic-link[data-github-user]')

  // 移除旧的事件监听器（通过克隆节点）
  links.forEach((link) => {
    const newLink = link.cloneNode(true)
    link.parentNode?.replaceChild(newLink, link)
  })

  // 重新查找链接并绑定事件
  const freshLinks = document.querySelectorAll('.markdown-magic-link[data-github-user]')

  // 遍历所有Github用户链接
  freshLinks.forEach((link) => {
    const username = link.getAttribute('data-github-user')
    if (!username)
      return

    let timeoutId: number | null = null
    let isLoading = false

    // 绑定鼠标进入事件
    // 鼠标移入链接时触发
    link.addEventListener('mouseenter', () => {
      // 用于获取链接元素在视口中的位置和尺寸信息
      const rect = link.getBoundingClientRect()

      // 显示加载状态
      hoverCard!.innerHTML = '<div class="markdown-magic-hover-card loading">加载中...</div>'
      hoverCard!.classList.add('show', 'loading')
      // 链接的水平中心的位置 将卡片的左边缘定位到链接的水平中心
      hoverCard!.style.left = `${rect.left + rect.width / 2}px`
      // 链接上方8像素的位置 将卡片的上边缘定位到链接上方 8 像素
      hoverCard!.style.top = `${rect.top - 8}px`
      // 将卡片向左移动自身宽度的 50%，向上移动自身高度的 100%
      hoverCard!.style.transform = 'translate(-50%, -100%)'

      // 延迟加载，避免鼠标快速划过时频繁请求
      timeoutId = window.setTimeout(async () => {
        if (isLoading)
          return
        isLoading = true

        try {
          // 使用传入的 token 或模块级别的 token
          const userInfo = await fetchGitHubUserInfo(username, authToken)

          if (userInfo) {
            // 格式化统计数据
            const stats = []
            if (userInfo.followers > 0)
              stats.push(`<span class="markdown-magic-hover-card-stat"><strong>${userInfo.followers}</strong> followers</span>`)

            if (userInfo.following > 0)
              stats.push(`<span class="markdown-magic-hover-card-stat"><strong>${userInfo.following}</strong> following</span>`)

            if (userInfo.public_repos > 0)
              stats.push(`<span class="markdown-magic-hover-card-stat"><strong>${userInfo.public_repos}</strong> repositories</span>`)

            hoverCard!.innerHTML = `
              <div class="markdown-magic-hover-card-content">
                <div class="markdown-magic-hover-card-header">
                  <img src="${userInfo.avatar_url}" alt="${userInfo.login}" class="markdown-magic-hover-card-avatar">
                  <div class="markdown-magic-hover-card-info">
                    <h4 class="markdown-magic-hover-card-name">${userInfo.name || userInfo.login}</h4>
                    <p class="markdown-magic-hover-card-username">@${userInfo.login}</p>
                    ${userInfo.location ? `<p class="markdown-magic-hover-card-location">📍 ${userInfo.location}</p>` : ''}
                  </div>
                </div>
                ${userInfo.bio ? `<p class="markdown-magic-hover-card-bio">${userInfo.bio}</p>` : ''}
                ${stats.length > 0 ? `<div class="markdown-magic-hover-card-stats">${stats.join('')}</div>` : ''}
              </div>
            `
          }
          else {
            hoverCard!.innerHTML = '<div class="markdown-magic-hover-card-error">无法获取用户信息</div>'
          }
        }
        catch (error) {
          hoverCard!.innerHTML = '<div class="markdown-magic-hover-card-error">加载失败</div>'
          console.error('Error loading GitHub user info:', error)
        }
        finally {
          isLoading = false
          hoverCard!.classList.remove('loading')
        }
      }, 300) // 300ms 延迟
    })

    // 鼠标移出链接时触发
    link.addEventListener('mouseleave', () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
      isLoading = false
      hoverCard!.classList.remove('show', 'loading')
    })

    // 鼠标在链接上移动时触发
    link.addEventListener('mousemove', () => {
      const rect = link.getBoundingClientRect()
      hoverCard!.style.left = `${rect.left + rect.width / 2}px`
      hoverCard!.style.top = `${rect.top - 8}px`
    })
  })
}
