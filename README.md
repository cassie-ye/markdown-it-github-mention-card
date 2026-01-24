# markdown-it-github-mention-card

一个 `markdown-it` 插件：把 `{@username}` 渲染成 GitHub 用户链接，并在鼠标悬停时显示用户信息卡片（需要用户自行提供 GitHub Token 以调用 GitHub API）。

## 安装

```bash
pnpm add markdown-it-github-mention-card
```

## 使用

```ts
import MarkdownIt from 'markdown-it'
import MarkdownItGitHubMentionCard from 'markdown-it-github-mention-card'

const md = MarkdownIt()
md.use(MarkdownItGitHubMentionCard, {
  githubToken: 'YOUR_GITHUB_TOKEN',
})

console.log(md.render('{@antfu}'))
```

## 选项

- `githubToken?: string`：GitHub Personal Access Token（用于请求 `https://api.github.com/users/:username`，避免 403/限流）。

## 开发调试

```bash
pnpm install
pnpm dev:server
```

启动后打开 `http://localhost:3000/dev.html`，输入 token，渲染后把鼠标移到 GitHub 用户链接上即可看到信息卡片。

## 仓库

`https://github.com/cassie-ye/markdown-it-github-mention-card`

## License

[MIT](./LICENSE)

# markdown-it-magic-link

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![bundle][bundle-src]][bundle-href]
[![JSDocs][jsdocs-src]][jsdocs-href]
[![License][license-src]][license-href]

Makes links and `@mentions` in markdown beautiful and interactive.


## License

[MIT](./LICENSE) License © 2023-PRESENT [Anthony Fu](https://github.com/antfu)

<!-- Badges -->

[npm-version-src]: https://img.shields.io/npm/v/markdown-it-magic-link?style=flat&colorA=080f12&colorB=1fa669
[npm-version-href]: https://npmjs.com/package/markdown-it-magic-link
[npm-downloads-src]: https://img.shields.io/npm/dm/markdown-it-magic-link?style=flat&colorA=080f12&colorB=1fa669
[npm-downloads-href]: https://npmjs.com/package/markdown-it-magic-link
[bundle-src]: https://img.shields.io/bundlephobia/minzip/markdown-it-magic-link?style=flat&colorA=080f12&colorB=1fa669&label=minzip
[bundle-href]: https://bundlephobia.com/result?p=markdown-it-magic-link
[license-src]: https://img.shields.io/github/license/antfu/markdown-it-magic-link.svg?style=flat&colorA=080f12&colorB=1fa669
[license-href]: https://github.com/antfu/markdown-it-magic-link/blob/main/LICENSE
[jsdocs-src]: https://img.shields.io/badge/jsdocs-reference-080f12?style=flat&colorA=080f12&colorB=1fa669
[jsdocs-href]: https://www.jsdocs.io/package/markdown-it-magic-link


