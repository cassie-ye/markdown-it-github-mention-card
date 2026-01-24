#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * 开发服务器 - 用于实时调试 markdown-it-github-mention-card 插件
 * 使用方法: node dev-server.js 或 pnpm dev:server
 */

import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createServer } from 'vite'

// 获取当前文件所在目录
// 精确到文件名
const __filename = fileURLToPath(import.meta.url)
// 精确到文件夹
const __dirname = dirname(__filename)

// createServer: Vite提供的创建开发服务器的函数
const server = await createServer({
  root: __dirname,
  server: {
    port: 3000,
    open: '/dev.html',
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  // 支持 TypeScript
  esbuild: {
    target: 'esnext',
  },
})

await server.listen()

console.log('\n🚀 开发服务器已启动')
console.log('📝 访问 http://localhost:3000/dev.html 进行调试')
console.log('💡 修改 src/index.ts 后，刷新页面即可看到效果')
console.log('🛑 按 Ctrl+C 停止服务器\n')
