# markdown-it-github-mention-card

一个 `markdown-it` 插件：把 `{@username}` 渲染成 GitHub 用户链接，并在浏览器里鼠标悬停时显示用户信息卡片。

> 注意：悬停卡片功能依赖浏览器 DOM。你需要在把渲染后的 HTML 插入页面后手动调用 `initHoverCard()`（每次内容更新后也要再调用一次）。

## 安装

```bash
pnpm add markdown-it-github-mention-card
```

## 使用

```ts
import MarkdownIt from 'markdown-it'
import MarkdownItGitHubMentionCard, { initHoverCard } from 'markdown-it-github-mention-card'

const md = new MarkdownIt()
md.use(MarkdownItGitHubMentionCard, {
  // 可选：用于提高 GitHub API 速率限制（注意：在浏览器端暴露 Token 有风险）
  githubToken: 'YOUR_GITHUB_TOKEN',
})

const html = md.render('{@antfu}\n{@antfu|Anthony Fu}')
document.querySelector('#app')!.innerHTML = html
initHoverCard()
```

## CommonJS（require）用法

构建产物同时包含 default 与具名导出，因此在 CommonJS 中需要通过 `.default` 取到默认导出：

```js
const MarkdownIt = require('markdown-it')
const plugin = require('markdown-it-github-mention-card').default
const { initHoverCard } = require('markdown-it-github-mention-card')

const md = new MarkdownIt()
md.use(plugin, { githubToken: process.env.GITHUB_TOKEN })
// 渲染并插入 DOM 后，再调用 initHoverCard()
```

## 语法

- `{@username}`：渲染为 `https://github.com/username` 链接，并标记为可悬停卡片
- `{@username|显示文本}`：自定义链接文本
- `{@username|显示文本|链接}`：自定义链接地址（仍会在符合 GitHub 用户链接时展示卡片）

## 选项

- `githubToken?: string`：GitHub Personal Access Token，用于请求 `https://api.github.com/users/:username`，可降低未登录请求的限流概率。

## 开发调试

```bash
pnpm install
pnpm dev:server
```

启动后打开 `http://localhost:3000/dev.html`，输入 token（可选），渲染后把鼠标移到 GitHub 用户链接上即可看到信息卡片。

## License

[MIT](./LICENSE)
