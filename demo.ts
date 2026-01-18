/* eslint-disable no-console */
import MarkdownIt from 'markdown-it'
import MarkdownItMagicLink from './src'

// 创建 markdown-it 实例
const md = MarkdownIt()

// 使用插件（默认配置）
md.use(MarkdownItMagicLink)

// 示例 1: 基本链接
console.log('=== 示例 1: 基本链接 ===')
const example1 = md.render('这是一个链接 {VueUse|https://vueuse.org}')
console.log(example1)
console.log('\n')

// 示例 2: GitHub @mentions
console.log('=== 示例 2: GitHub @mentions ===')
const example2 = md.render('关注 {@antfu} 和 {@github}')
console.log(example2)
console.log('\n')

// 示例 3: 自定义文本的 GitHub mention
console.log('=== 示例 3: 自定义文本的 GitHub mention ===')
const example3 = md.render('感谢 {@antfu|Anthony Fu} 的贡献')
console.log(example3)
console.log('\n')

// 示例 4: 使用 linksMap 预设链接
console.log('=== 示例 4: 使用 linksMap 预设链接 ===')
const mdWithLinksMap = MarkdownIt()
mdWithLinksMap.use(MarkdownItMagicLink, {
  linksMap: {
    VueUse: 'https://vueuse.org',
    Vue: 'https://vuejs.org',
  },
})
const example4 = mdWithLinksMap.render('访问 {VueUse} 和 {Vue}')
console.log(example4)
console.log('\n')

// 示例 5: 自定义图片 URL
console.log('=== 示例 5: 自定义图片 URL ===')
const mdWithImage = MarkdownIt()
mdWithImage.use(MarkdownItMagicLink, {
  linksMap: {
    VueUse: {
      link: 'https://vueuse.org',
      imageUrl: 'https://vueuse.org/favicon.ico',
    },
  },
})
const example5 = mdWithImage.render('访问 {VueUse}')
console.log(example5)
console.log('\n')

// 示例 6: 使用 imageOverrides
console.log('=== 示例 6: 使用 imageOverrides ===')
const mdWithOverrides = MarkdownIt()
mdWithOverrides.use(MarkdownItMagicLink, {
  imageOverrides: [
    [/^https:\/\/vueuse\.org/, 'https://vueuse.org/favicon.ico'],
  ],
})
const example6 = mdWithOverrides.render('访问 {VueUse|https://vueuse.org}')
console.log(example6)
console.log('\n')

// 示例 7: 完整示例
console.log('=== 示例 7: 完整示例 ===')
const fullExample = md.render(`
# 使用 markdown-it-magic-link

这是一个普通的链接: {https://github.com}

这是一个带文本的链接: {GitHub|https://github.com}

这是一个 GitHub 用户: {@antfu}

这是一个带自定义文本的 GitHub 用户: {@antfu|Anthony Fu}

这是一个带自定义链接的 GitHub 用户: {@antfu|Anthony Fu|https://github.com/antfu?tab=repositories}
`)
console.log(fullExample)
