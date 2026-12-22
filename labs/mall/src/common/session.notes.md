# Session 状态管理（第 30 章）

本项目使用 Fastify。Fastify 下的 session 用 `@fastify/session` 插件：

```typescript
import fastifySession from '@fastify/session';

// Fastify 下注册 session 插件
await app.register(fastifySession, {
  secret: process.env.SESSION_SECRET,
  cookie: { httpOnly: true, secure: true, sameSite: 'strict' },
});
```

Express 下用 express-session（见正文第 30 章）。

关键点：
- HttpOnly 防 XSS 偷 cookie
- Secure 只 HTTPS 传输
- SameSite 防 CSRF
- 生产 session 存 Redis（多实例共享），不存内存
