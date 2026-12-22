# 第2章：Controller 与路由

## 引言

电商系统要对外提供接口，前端要调 `/products` 拿商品列表、`/orders` 下单。这个"门"就是 Controller——它是 HTTP 请求进入你系统的第一站。

但 Controller 能做的远不止"定义一个路由"。怎么从请求里取参数、怎么控制返回的状态码、怎么优雅地处理异步——这些细节做不好，接口就会"能用但别扭"。这一章把 Controller 讲透：路由怎么定、参数怎么拿、响应怎么控制。

---

## 全景图：Controller 在请求链的位置

一个 HTTP 请求进来，先经过 Controller，再往下走到 Service、Repository：

```text
HTTP 请求 → Controller（取参数、调 Service、返回响应）→ Service（业务逻辑）→ Repository（数据）
```

记住 Controller 的**唯一职责**：它只做三件事——**接收请求、解析参数、返回响应**。业务逻辑一律下沉给 Service（第 1 章讲过「Controller 要薄，Service 要厚」）。这一章你就专注把这三件事做好。

---

## 第一块：路由——把 URL 映射到方法

### 一句话直觉解释

路由就是"告诉 Nest：哪个 URL 进来，该调哪个方法"。

### 定义 Controller 和方法

用 `@Controller()` 装饰器声明一个控制器，用 `@Get()` `@Post()` 等 HTTP 方法装饰器声明路由：

```typescript
import { Controller, Get, Post } from '@nestjs/common';

@Controller('products')   // 这个类的所有路由都带 /products 前缀
export class ProductController {
  @Get()                  // GET /products
  list() {
    return '商品列表';
  }

  @Post()                 // POST /products
  create() {
    return '创建商品';
  }
}
```

`@Controller('products')` 里的 `products` 是**路由前缀**，方法装饰器里的字符串会拼在它后面。

### 支持的 HTTP 方法

Nest 为每个 HTTP 方法都准备了装饰器，名字一目了然：

| 装饰器 | HTTP 方法 | 典型用途 |
|--------|----------|---------|
| `@Get()` | GET | 查询 |
| `@Post()` | POST | 创建 |
| `@Put()` | PUT | 整体更新 |
| `@Patch()` | PATCH | 部分更新 |
| `@Delete()` | DELETE | 删除 |
| `@All()` | 任意方法 | 兜底，很少用 |

### 路由路径与通配符

```typescript
@Get('detail')        // GET /products/detail
getDetail() {}

@Get('ab*cd')         // 通配符：匹配 /products/abXcd、/products/abYcd 等
wildcard() {}
```

> **我的见解**：通配符路由要谨慎用。它能覆盖的范围很广，如果通配符路由定义在具体路由之前，可能"吃掉"本该匹配到具体路由的请求。路由顺序（先具体后通配）是一个容易踩的坑，好在 Nest 默认按定义顺序匹配，把具体的放前面就行。

---

## 第二块：拿请求参数——@Body / @Param / @Query

### 一句话直觉解释

请求里带的数据分三处：URL 路径里、问号后面的查询串里、请求体里。Nest 给了三个装饰器，各取各的。

### 三个装饰器，各管一摊

```typescript
import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';

@Controller('products')
export class ProductController {
  // 路径参数：GET /products/123
  @Get(':id')
  getOne(@Param('id') id: string) {
    return `商品 ${id}`;
  }

  // 查询参数：GET /products?page=1&size=10
  @Get()
  list(@Query('page') page: string, @Query('size') size: string) {
    return { page, size };
  }

  // 请求体：POST /products，body 是 JSON
  @Post()
  create(@Body() body: any) {
    return body;
  }
}
```

| 装饰器 | 取什么 | 例子 |
|--------|--------|------|
| `@Param()` | URL 路径里的 `:id` | `/products/123` → id=123 |
| `@Query()` | `?` 后面的键值对 | `/products?page=1` → page=1 |
| `@Body()` | 请求体（通常是 JSON） | POST 的 body |

三个装饰器都能**带参数取子字段**（`@Param('id')` 只取 id），也能**不带参数取整个对象**（`@Query()` 拿到所有查询参数）。

> **我的见解**：新手最容易搞混 `@Param` 和 `@Query`。记一个原则：**路径里的东西用 @Param，问号后面的用 @Query，请求体里的用 @Body**。还有一个关键认知——**它们拿到的都是字符串**。`/products/123` 的 id 是字符串 `"123"` 不是数字 `123`，`?page=1` 的 page 也是 `"1"`。做数值比较前要 `Number()` 转换，或者开 `transform`（第 16 章讲校验时会详细说）。

### 其他参数装饰器

Nest 还提供了取请求头、IP 等的装饰器：

```typescript
import { Headers, Ip } from '@nestjs/common';

@Get()
info(@Headers('authorization') auth: string, @Ip() ip: string) {
  return { auth, ip };
}
```

常用的：`@Headers()`（取请求头）、`@Ip()`（取客户端 IP）、`@Req()`（取整个原始 request 对象）。

---

## 第三块：控制响应——状态码 / 响应头 / 重定向

### 一句话直觉解释

默认 Nest 会"猜"一个合理的响应，但生产接口往往要精确控制——状态码、响应头、重定向，都要能指定。

### 状态码

默认 `@Post` 返回 201，其余返回 200。要改，用 `@HttpCode()`：

```typescript
import { HttpCode, HttpStatus } from '@nestjs/common';

@Post()
@HttpCode(HttpStatus.CREATED)   // 201，也可直接写 @HttpCode(201)
create() {
  return '创建成功';
}
```

### 响应头

```typescript
@Get()
@Header('Cache-Control', 'no-store')   // 禁止缓存
list() {
  return '数据';
}
```

### 重定向

```typescript
@Get('old')
@Redirect('https://example.com/new', 301)   // 永久重定向
old() {}

// 也可以动态返回重定向目标
@Get('dynamic')
@Redirect()
dynamic() {
  return { url: 'https://example.com/target', statusCode: 302 };
}
```

> **我的见解**：`@Redirect` 里第二个参数是状态码，很多人漏写。302（临时）和 301（永久）语义完全不同——301 会让浏览器和搜索引擎永久记住新地址，一旦用错，改回来很麻烦。**重定向前先想清楚是永久还是临时。**

---

## 第四块：异步处理——async / Promise / Observable

### 一句话直觉解释

Controller 方法可以是同步的，也可以是异步的，Nest 都能正确处理返回值。

### 三种返回方式

```typescript
import { Observable, of } from 'rxjs';

@Controller('products')
export class ProductController {
  // 1. 同步
  @Get('sync')
  sync() {
    return '同步结果';
  }

  // 2. async / await（最常用）
  @Get('async')
  async asyncMethod() {
    const data = await this.service.find();
    return data;
  }

  // 3. 返回 RxJS Observable（Nest 会自动订阅）
  @Get('observable')
  observable(): Observable<string> {
    return of('流式结果');
  }
}
```

实践中 **async/await 是绝对主流**。Observable 在 Nest 里主要用于拦截器内部，业务 Controller 很少直接返回。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **`@Param` vs `@Query`** | Param 取路径 `/x/:id` 里的值；Query 取 `?key=value` 里的值。 |
| **`@Body` vs `@Query`** | Body 取请求体（JSON），通常用于 POST/PUT；Query 取 URL 问号后，通常用于 GET 筛选。 |
| **同步 vs 异步** | 同步直接 return；异步用 async/await 或返回 Promise/Observable，Nest 等它完成再响应。 |
| **`@Controller()` vs 方法装饰器** | `@Controller('x')` 定义类的前缀；`@Get()` 等方法装饰器定义具体路径和方法。 |

---

## 最佳实践

**DO ✅**

- Controller 保持薄：只做"取参数、调 Service、返回"，业务逻辑下沉。
- 路由命名用复数名词（`products` 而非 `product`），符合 REST 惯例。
- 请求体用 DTO 类型，而不是 `any`（第 16 章会加校验，但类型现在就该有）。

**DON'T ❌**

- 不要在 Controller 里写业务逻辑（查库、计算、发消息都该在 Service）。
- 不要信任 `@Param` `@Query` 的类型——它们都是字符串，用前要转换。
- 不要滥用通配符路由，注意"先具体后通配"的顺序。

---

## 代码实战

电商商品模块的完整 Controller（配合第 1 章的 ProductService）：

```typescript
// product.controller.ts
import {
  Controller, Get, Post, Param, Query, Body, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ProductService } from './product.service';

@Controller('products')
export class ProductController {
  constructor(private readonly service: ProductService) {}

  // GET /products?page=1&size=10  分页列表
  @Get()
  list(@Query('page') page = '1', @Query('size') size = '10') {
    return this.service.list(Number(page), Number(size));
  }

  // GET /products/:id  单个商品
  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.service.findById(Number(id));
  }

  // POST /products  创建商品，返回 201
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: { name: string; price: number }) {
    return this.service.create(dto);
  }
}
```

验证：

```bash
curl http://localhost:3000/products?page=1&size=5
curl http://localhost:3000/products/1
curl -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"name":"显示器","price":999}'
```

---

## 实操练习

基于 `labs/mall` 项目（或第 1 章的项目），完成：

1. 给 `OrderController` 补全 CRUD：`GET /orders`（列表）、`GET /orders/:id`（详情）、`POST /orders`（创建）、`DELETE /orders/:id`（删除）。
2. 列表接口支持 `?status=paid` 过滤参数。
3. 创建接口返回 201，删除接口返回 204。

**验收标准（全部满足才算过）：**

- [ ] `curl http://localhost:3000/orders` 返回订单列表
- [ ] `curl http://localhost:3000/orders/1` 返回单条订单
- [ ] `curl -X POST .../orders -d '...'` 返回 201
- [ ] `curl -X DELETE .../orders/1` 返回 204（无响应体）
- [ ] 能说清 `@Param`、`@Query`、`@Body` 各自取的是什么，以及它们为什么都是字符串

---

## 踩坑与排障

**坑 1：`@Param` 拿到的是字符串，数值比较出错**

- **症状**：`GET /orders/1` 返回 404，或者 `id === 1` 判断为 false。
- **根因**：`@Param('id')` 拿到的是 `"1"`（字符串），不是数字 `1`。
- **修复**：`Number(id)` 转换，或开 `transform: true`（第 16 章详讲）。

**坑 2：路由顺序错误，具体路由被通配符吃掉**

- **症状**：`GET /products/list` 没命中 `@Get('list')`，反而命中 `@Get(':id')`，把 "list" 当成了 id。
- **根因**：`:id` 是参数路由，能匹配任意字符串（包括 "list"），且定义在 `list` 之前。
- **修复**：**把固定路径的路由（如 `list`）定义在参数路由（如 `:id`）之前**。

**坑 3：POST 拿不到 body，是 undefined**

- **症状**：`@Body()` 取到的值是空对象或 undefined。
- **根因**：没装 body 解析中间件（Express 下通常默认有），或请求没带 `Content-Type: application/json`。
- **修复**：确认请求头带 `Content-Type: application/json`；若用 Fastify，确认注册了 body 解析插件。

---

## 本章小结

- **Controller 是 HTTP 入口**，只做"取参数、调 Service、返回响应"三件事。
- **路由**：`@Controller` 定前缀，`@Get/@Post/...` 定方法，`@Param` 定路径参数。
- **取参**：`@Param`（路径）、`@Query`（问号后）、`@Body`（请求体），拿到的都是字符串。
- **控响应**：`@HttpCode`（状态码）、`@Header`（响应头）、`@Redirect`（重定向）。
- **异步**：async/await 是主流，Nest 也能处理 Promise 和 Observable。

**它在请求链上的位置**：Controller 是请求链的第一站——请求进来先到它，它解析完参数、调完 Service，再把结果返回出去。但请求到达 Controller 之前，其实还要经过中间件、守卫、拦截器、管道这些"关卡"——它们的完整顺序，就是第 4 章「请求生命周期」要讲的内容。
