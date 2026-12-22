# 第30章：Cookie、Session 与状态管理

## 引言

第 20 章讲的是 JWT（无状态认证），但还有另一种经典方案：**Session（有状态认证）**——服务端存会话，客户端只拿一个 session ID。它们各有优劣，这一章讲清 Cookie 的安全属性、Session 的机制，以及"JWT vs Session 到底怎么选"。

---

## 一句话直觉解释

Cookie 是浏览器存储的键值对；Session 是"服务端存会话状态、客户端只拿 ID"的认证方案。

---

## 第一块：Cookie 的安全属性

Cookie 有几个安全属性，直接决定它安不安全：

| 属性 | 作用 |
|------|------|
| **HttpOnly** | 禁止 JS 读取（防 XSS 偷 cookie） |
| **Secure** | 只在 HTTPS 传输 |
| **SameSite** | 限制跨站携带（防 CSRF） |
| **Max-Age** | 过期时间 |

```typescript
res.cookie('sessionId', id, {
  httpOnly: true,      // 防 XSS
  secure: true,        // 只 HTTPS
  sameSite: 'strict',  // 防 CSRF
  maxAge: 7 * 24 * 3600 * 1000,
});
```

> **我的见解**：三个属性各有靶向——**HttpOnly 防 XSS 偷 cookie，SameSite 防 CSRF，Secure 防传输窃听**。生产环境存敏感会话的 cookie，三个都应该开。少了 HttpOnly，XSS 一注入 cookie 就全被偷走。

---

## 第二块：Session 认证的机制

```text
登录 ──> 服务端创建 session（存 Redis/内存）──> 返回 sessionId（存 cookie）
后续请求 ──> 带 cookie 的 sessionId ──> 服务端查 session ──> 确认身份
```

Session 存哪？生产上存 **Redis**（多实例共享），不存内存（单机、重启即失）。

---

## JWT vs Session：怎么选

| 维度 | JWT | Session |
|------|-----|---------|
| 状态 | 无状态（服务端不存） | 有状态（服务端存） |
| 水平扩展 | 天然支持 | 需要共享存储（Redis） |
| 吊销 | 难（发出去收不回） | 易（删 session 即可） |
| 适合 | 微服务、API 为主 | 传统 Web 应用、需强吊销 |

**一句话决策：**

```text
需要"立即吊销"（踢人下线、改密码立即失效）？
  └─ 是 → Session
需要"水平扩展 + 微服务"、接受"吊销有延迟"？
  └─ 是 → JWT（+ refresh 轮换）
```

> **我的见解**：JWT 和 Session 不是"谁更好"，是"取舍不同"。JWT 赢在无状态、易扩展，输在难吊销；Session 赢在易吊销、可强控制，输在需要共享存储。**第 20 章讲 JWT 时说过"无状态的代价用有状态的 refresh 管理来补"——其实就是要吊销能力时，就得引入一点"有状态"。** 理解这个取舍，比背"JWT 好还是 Session 好"重要得多。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **Cookie vs Session** | Cookie 是存储机制（浏览器）；Session 是认证方案（服务端存状态）。 |
| **JWT vs Session** | JWT 无状态、难吊销；Session 有状态、易吊销。 |
| **HttpOnly vs SameSite** | HttpOnly 防 XSS；SameSite 防 CSRF。 |

---

## 灵魂拷问

**Q1：为什么 HttpOnly cookie 能防 XSS 偷 cookie？**

因为 HttpOnly 禁止 JS 读取 cookie（`document.cookie` 读不到）。XSS 攻击的本质是注入恶意 JS，如果 cookie 有 HttpOnly，恶意 JS 偷不到它，攻击就断了一环。

**Q2：JWT 和 Session 到底怎么选？**

看两个维度：**要不要立即吊销**（要 → Session）、**要不要水平扩展/微服务**（要 → JWT）。JWT 赢无状态易扩展、输难吊销；Session 赢易吊销、输需共享存储。**按需求取舍，不是"谁更好"。**

**Q3：Session 为什么生产要存 Redis，不存内存？**

内存 session 单机、重启即失、多实例不共享。Redis 持久、共享，多实例都能读到同一份 session。**多实例部署下，内存 session 会导致"这个实例登录了，那个实例不认"。**

---

## 最佳实践

**DO ✅**

- 存敏感会话的 cookie 开 HttpOnly + Secure + SameSite。
- Session 存 Redis（多实例共享），不存内存。
- 需要立即吊销的场景用 Session。

**DON'T ❌**

- 不要 cookie 不开 HttpOnly（XSS 一偷全没）。
- 不要 Session 存内存（单机、重启即失）。
- 不要在 JWT 和 Session 之间"无脑站队"（看需求）。

---

## 代码实战

用 express-session + Redis 存 session：

```typescript
// main.ts
import session from 'express-session';

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    maxAge: 7 * 24 * 3600 * 1000,
  },
}));
```

```typescript
// 登录时写 session
@Post('login')
login(@Req() req, @Body() dto: LoginDto) {
  const user = this.authService.validate(dto);
  req.session.userId = user.id;   // 服务端存 session
  return { ok: true };
}

// 读取 session
@Get('profile')
profile(@Req() req) {
  return this.userService.findById(req.session.userId);
}
```

---

## 实操练习

1. 用 session 实现登录（写 session、读 session）。
2. cookie 配 HttpOnly + SameSite。

**验收标准：**

- [ ] 登录后 session 写入，profile 能读到
- [ ] cookie 带 HttpOnly + SameSite 属性
- [ ] 能说清 JWT vs Session 的取舍

---

## 踩坑与排障

**坑：多实例下 session 不共享，登录态丢失**

- **症状**：用户登录后，请求打到另一个实例，又变成未登录。
- **根因**：session 存内存，多实例不共享。
- **修复**：session 存 Redis，多实例共享。

---

## 本章小结

- Cookie 三个安全属性：HttpOnly（防 XSS）、Secure（防窃听）、SameSite（防 CSRF）。
- Session 是有状态认证，易吊销，生产存 Redis。
- JWT vs Session 是取舍：无状态易扩展 vs 有状态易吊销。

**它在请求链上的位置**：Cookie/Session 在请求链最前面——请求进来先解析 cookie/session，确认身份，再进入业务逻辑。

到这里，安全加固篇结束。下一章进入工程化：日志、OpenAPI、API 版本控制、部署。
