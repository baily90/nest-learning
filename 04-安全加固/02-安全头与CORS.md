# 第28章：安全头与 CORS

## 引言

电商上线后，安全扫描报告一堆高危项：缺安全响应头、CORS 配成 `*` 全放开。这些都是"上线前就该关好"的门，漏一个都是隐患。

这一章讲两个 HTTP 层防护：**安全头（helmet）** 和 **CORS**。

---

## 一句话直觉解释

安全头告诉浏览器"启用各种防护"；CORS 控制"哪些域名能跨域访问你的接口"。

---

## 第一块：安全头（helmet）

### 它是什么、怎么装

`helmet` 是一个第三方中间件（不是 Nest 官方的，是 Express 生态的），作用是**自动给响应加一堆安全头**，防常见的 Web 攻击。

```bash
npm i helmet
```

```typescript
import helmet from 'helmet';
app.use(helmet());   // 一行，自动加所有安全头
```

helmet 设置一系列 HTTP 安全头：

| 头 | 作用 |
|----|------|
| X-Frame-Options | 防点击劫持（页面被 iframe 嵌入） |
| X-Content-Type-Options | 防 MIME 嗅探 |
| Strict-Transport-Security | 强制 HTTPS |
| Content-Security-Policy | 限制资源加载来源 |

一行 `app.use(helmet())` 全搞定，是最低成本的防护。

---

## 第二块：CORS

```typescript
app.enableCors({
  origin: ['https://mall.example.com'],   // 白名单
  credentials: true,                      // 允许带 cookie
});
```

关键机制：CORS 是浏览器端同源策略的"放行"机制。`origin: '*'` 意味着任何网站都能跨域调你的接口。

> **我的见解**：很多人误以为 CORS 是"安全机制"，其实它是"放宽同源策略的机制"——真正的防护是浏览器的同源策略本身。**CORS 是"你主动开的口子"，要谨慎开**。`origin: '*'` 等于把门大开，任何网站都能调你的接口。

---

## 一个必避的错：credentials + origin:*

**`credentials: true` + `origin: '*'` 是浏览器禁止的组合**——带 cookie 的跨域请求不允许对所有源开放，否则任何网站都能带你的登录态调接口。

```typescript
// ❌ 错误：浏览器会拒绝
app.enableCors({ origin: '*', credentials: true });

// ✅ 正确：要么白名单，要么不带凭证
app.enableCors({ origin: ['https://mall.example.com'], credentials: true });
```

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **安全头 vs 认证** | 安全头是"浏览器层通用防护"；认证是"确认身份"。 |
| **CORS vs 同源策略** | 同源策略是默认防护；CORS 是"放宽"同源策略的机制。 |
| **`origin: '*'` vs 白名单** | `*` 全放开（危险）；白名单只放行指定域名。 |

---

## 灵魂拷问

**Q1：CORS 是安全机制吗？**

严格说不是——CORS 是"放宽"同源策略的机制，不是防护。真正的防护是同源策略本身。CORS 配错（`*`）等于把同源策略的门开太大。**CORS 是"你主动开的口子"，要谨慎开。**

**Q2：为什么 credentials:true + origin:'*' 是错误配置？**

浏览器规范禁止——带凭证的跨域请求不允许对所有源开放，否则任何网站都能带你的登录态调接口。**要么白名单 origin，要么不带凭证，不能既全开又带凭证。**

---

## 最佳实践

**DO ✅**

- 一行 `app.use(helmet())` 加安全头。
- CORS 用白名单，不用 `*`。
- 上线前过 OWASP 清单。

**DON'T ❌**

- 不要 origin:'*' 还带 credentials。
- 不要 CORS 全放开。

---

## 代码实战

```typescript
// main.ts
import helmet from 'helmet';

app.use(helmet());
app.enableCors({ origin: ['https://mall.example.com'], credentials: true });
```

---

## 实操练习

1. 配 helmet + CORS 白名单。

**验收标准：**

- [ ] 响应头有 helmet 设置的安全头
- [ ] 白名单外域名跨域被拒，白名单内放行

---

## 踩坑与排障

**坑：加了 CORS 但前端还是报跨域**

- **症状**：前端请求被浏览器拦截报 CORS 错，但后端配了 enableCors。
- **根因**：origin 白名单没包含前端实际域名（协议/端口不对也算），或预检请求没放行。
- **修复**：核对 origin 精确匹配（含协议端口）；确认 OPTIONS 预检通过。

---

## 本章小结

- 安全头（helmet）一行搞定浏览器层防护。
- CORS 是"放宽同源策略的口子"，要用白名单，别用 `*`。
- credentials:true + origin:'*' 是浏览器禁止的错误组合。

**它在请求链上的位置**：这些防护都在请求链最前面（中间件层）——请求还没进业务逻辑，就被安全关卡过滤。

下一章讲 CSRF 与限流：防"借登录态发恶意请求"和"暴力破解"。
