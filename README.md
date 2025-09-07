# AI老师项目部署指南

## 项目结构
```
ai-teacher/
├── index.html          # 前端主页面
├── script.js           # 前端JavaScript逻辑
├── api/
│   └── analyze.js      # Serverless Function处理AI分析
├── package.json        # 项目依赖配置
└── vercel.json         # 部署配置文件
```

## 部署到Vercel

### 1. 安装Vercel CLI
```bash
npm install -g vercel
```

### 2. 项目初始化
```bash
cd ai-teacher
npm install
```

### 3. 设置环境变量
```bash
# 设置第三方API密钥
vercel env add THIRD_PARTY_API_KEY

# 设置第三方API基础URL
vercel env add THIRD_PARTY_BASE_URL
```

在提示时输入相应的值：
- `THIRD_PARTY_API_KEY`: 您的第三方GPT-4o API密钥
- `THIRD_PARTY_BASE_URL`: 第三方API的基础URL (例如: https://api.deepseek.com/v1)

### 4. 本地开发测试
```bash
vercel dev
```

### 5. 部署到生产环境
```bash
vercel --prod
```

## 针对特定第三方服务的配置

### Azure OpenAI服务
如果使用Azure OpenAI，需要修改 `api/analyze.js`:

```javascript
const openai = new OpenAI({
    apiKey: process.env.AZURE_API_KEY,
    baseURL: `${process.env.AZURE_BASE_URL}/openai/deployments/${process.env.AZURE_DEPLOYMENT_NAME}`,
    defaultQuery: { 'api-version': '2024-02-01' }
});
```

并在 `vercel.json` 中添加相应环境变量:
```json
{
  "functions": {
    "api/analyze.js": {
      "maxDuration": 30
    }
  },
  "env": {
    "AZURE_API_KEY": "@azure-api-key",
    "AZURE_BASE_URL": "@azure-base-url",
    "AZURE_DEPLOYMENT_NAME": "@azure-deployment-name"
  }
}
```

## 使用说明

1. 打开部署后的网站
2. 点击上传区域选择题目图片，或直接拖拽图片到上传区域
3. 点击"开始分析题目"按钮
4. 等待AI分析完成，查看讲解和批注结果
5. 可以使用"清除批注"重置批注，或"保存结果"下载带批注的图片

## 功能特点

- 双层Canvas系统：底层显示原图，顶层显示透明批注
- 支持多种批注类型：圆圈、文字、箭头、线条
- 响应式设计，适配不同屏幕尺寸
- 拖拽上传和点击上传两种方式
- 批注结果可保存为图片
- 兼容各种OpenAI API格式的第三方服务