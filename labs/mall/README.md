# mall —— 电商系统主线项目

nest-learning 教程的贯穿项目，从第 1 章开始逐步长成完整电商系统。

## 里程碑（git tag）

每个 tag 对应"那一章结束时"的完整代码状态：

| tag | 对应章节 | 内容 |
|-----|---------|------|
| ch01 | 模块系统与依赖注入 | ProductModule 骨架（DI + useFactory） |
| ch02 | Controller 与路由 | 商品 CRUD |

## 从某一章开始

```bash
git clone <repo>
cd nest-learning/labs/mall
git checkout ch01      # 拿到第 1 章结束时的代码
npm install
npm run start:dev
```

## 快速启动

```bash
# 1. 起数据库和 Redis
docker compose up -d

# 2. 装依赖
npm install

# 3. 启动
npm run start:dev
```

浏览器打开 http://localhost:3000/products 查看商品列表。
