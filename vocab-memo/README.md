# VocabMemo 随身词典 · 默写工坊

零构建（Zero-Build）、本地优先、跨设备互通的个人背单词网页应用。

## 核心功能

- **学习录入**：打字输入单词回车确认，通过大模型 API（DeepSeek / Gemini / OpenAI / 自定义兼容接口）自动解析音标、英/美发音、词性、中文释义、词根词缀拆解、联想记忆法、例句与 3 个高混淆易错干扰项；未配置 Key 或离线时自动降级为免费词典 + 本地词根/易混词库兜底。
- **按日期归档词典**：以日期时间线管理已学单词，支持搜索、错题本筛选、完整编辑、删除墓碑同步，以及一键「复习本日」「导出本日 PDF」。
- **智能复习与错题本**：
  - **看英文选 4 个中文翻译**：优先展示形近/同根/近义易错干扰项，支持键盘 `1-4` 作答，答错即刻弹出易混原词对比解析。
  - **根据中文拼写英文单词**：支持首尾字母与词根提示，拼错时逐字母红绿 Diff 纠错。
  - 支持按日期区间、错题本专项、易错词智能优先排序复习。
- **跨设备互通（GitHub 私有 Gist）**：采用本地 IndexedDB 秒开 + GitHub 私有 Gist 自动双向增量合并（字段级 LWW、`learnedDates` 并集、删除墓碑防复活）。
- **A4 默写 PDF 导出**：复刻双栏对折默写纸排版（暖橘表头、橘粉斑马纹、中央虚线折线、自检勾选框），支持按日期/按数量筛选、乱序导出开关与所见即所得实时预览。

## API Key 与 Token 安全保护

- 密钥与词库数据**物理隔离**：`llmApiKey` 和 `githubToken` 绝不会写入 IndexedDB、GitHub Gist 同步文件或 JSON 备份文件（导出前还会通过递归清洗过滤敏感字段）。
- 仅通过 HTTP `Authorization: Bearer` 请求头发送，绝不拼接在 URL 参数中，且自动对界面报错信息进行脱敏。
- 提供 3 种密钥存储策略（在「设置 → 密钥安全与备份」切换）：
  1. **仅本次会话（默认，最安全）**：存放在 `sessionStorage`，关闭标签页后自动清空。
  2. **本机口令加密存储（推荐个人设备）**：使用 Web Crypto API（`PBKDF2 100,000 次 SHA-256` + `AES-GCM`）加密后才写入 `localStorage`；解密后的明文仅驻留模块闭包内存。
  3. **本机免密保存**：仅建议在个人私密设备上使用。

## 本机运行

在 `vocab-memo` 目录下执行：

```bash
python -m http.server 8080
```

然后浏览器访问 `http://localhost:8080`（`localhost` 支持 Web Crypto 加密保险箱与 IndexedDB）。

> 若本机 Windows 注册表将 `.js` 映射为 `text/plain` 导致 ES 模块报错，请改用同目录的 `python serve.py` 启动。

## 免费部署到公网（手机/电脑/平板随时互通）

无需服务器，直接将 `vocab-memo` 文件夹部署到任一免费静态托管平台：

1. **GitHub Pages**：推送到你的私有或公开仓库，开启 Settings → Pages。
2. **Cloudflare Pages** / **Vercel**：关联仓库或直接拖拽上传 `vocab-memo` 目录。
3. 手机浏览器打开部署后的 `https://` 地址，可选择「添加到主屏幕」作为 PWA 应用使用；填入同一个 GitHub Token 即可多设备实时互通。

## GitHub 私有 Gist Token 获取步骤

1. 登录 GitHub → **Settings** → **Developer settings** → **Personal access tokens** → **Tokens (classic)**。
2. 点击 **Generate new token (classic)**，**仅勾选 `gist` 权限**（最小权限原则）。
3. 复制生成的 Token 填入本应用「设置 → GitHub Gist 同步」，点击「自动查找/创建私有 Gist」即可。
