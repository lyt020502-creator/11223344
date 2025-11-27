# 风格提示词管理器 - 部署指南

## 环境准备

1. **Node.js 环境**：确保安装了 Node.js 18+ 版本
2. **包管理工具**：npm 或 yarn
3. **API 密钥**：准备好以下 API 密钥（根据需要）
   - Gemini API Key
   - DeepSeek API Key
   - Figma Token

## 部署步骤

### 1. 配置环境变量

编辑 `.env.local` 文件，替换为真实的 API 密钥：

```env
GEMINI_API_KEY=your_gemini_api_key_here
DEEPSEEK_API_KEY=your_deepseek_api_key_here
FIGMA_TOKEN=your_figma_token_here
```

### 2. 构建项目

```bash
npm install
npm run build
```

构建产物将生成在 `dist` 目录中。

### 3. 部署选项

#### 选项 1：使用 Vercel 部署

1. 登录 Vercel 账号
2. 点击 "New Project"
3. 选择项目仓库
4. 配置构建命令：`npm run build`
5. 配置输出目录：`dist`
6. 添加环境变量
7. 点击 "Deploy"

#### 选项 2：使用 Netlify 部署

1. 登录 Netlify 账号
2. 点击 "Add new site" -> "Import an existing project"
3. 选择项目仓库
4. 配置构建命令：`npm run build`
5. 配置发布目录：`dist`
6. 添加环境变量
7. 点击 "Deploy site"

#### 选项 3：使用 GitHub Pages 部署

1. 安装 `gh-pages` 依赖：
   ```bash
   npm install --save-dev gh-pages
   ```

2. 在 `package.json` 中添加脚本：
   ```json
   "scripts": {
     "deploy": "gh-pages -d dist"
   }
   ```

3. 构建并部署：
   ```bash
   npm run build
   npm run deploy
   ```

#### 选项 4：使用自己的服务器

1. 将 `dist` 目录中的文件上传到服务器
2. 配置 Web 服务器（如 Nginx、Apache）指向 `dist` 目录
3. 确保服务器支持 HTTPS

## 生产环境优化

1. **启用 HTTPS**：确保生产环境使用 HTTPS
2. **配置 CDN**：使用 CDN 加速静态资源
3. **启用压缩**：配置服务器启用 Gzip 或 Brotli 压缩
4. **设置缓存策略**：为静态资源设置合理的缓存策略
5. **监控和日志**：添加监控和日志系统，如 Sentry、LogRocket 等

## 安全注意事项

1. **API 密钥保护**：不要将 API 密钥硬编码到代码中，使用环境变量
2. **CORS 配置**：根据需要配置 CORS 策略
3. **内容安全策略**：配置合理的 Content-Security-Policy 头
4. **定期更新依赖**：定期更新项目依赖，修复安全漏洞

## 维护和更新

1. **定期备份**：定期备份用户数据
2. **监控性能**：监控应用性能，及时优化
3. **收集用户反馈**：收集用户反馈，持续改进产品
4. **更新文档**：及时更新文档，保持与代码同步

## 故障排除

1. **构建失败**：检查依赖是否安装正确，环境变量是否配置正确
2. **API 调用失败**：检查 API 密钥是否有效，网络连接是否正常
3. **页面加载缓慢**：检查资源大小，优化代码和图片
4. **功能异常**：检查浏览器控制台错误，查看日志

## 联系方式

如有部署问题，请联系开发团队。