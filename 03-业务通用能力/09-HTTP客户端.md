# 第26章：HTTP 客户端

## 引言

电商要调第三方物流 API 查快递、调支付网关收款。这些第三方调用，是"事故高发区"——第三方一挂，你的服务跟着挂；第三方一慢，你的请求全卡住。

这一章讲怎么**安全地**调用第三方：超时、错误转义、统一封装。重试和熔断在下一篇（可靠性）详讲，这里先打好"封装 + 超时"的地基。

---

## 一句话直觉解释

HTTP 客户端解决"怎么安全地调用第三方 API"——统一封装、设超时、错误转义，不让业务代码散落裸调用。

---

## 为什么不直接 fetch

```typescript
// ❌ 裸调用：散落、没超时、错误难处理
const res = await fetch('https://api.logistics.com/track?no=123');
const data = await res.json();

// ✅ 统一封装：超时、重试、错误转义集中处理
@Injectable()
export class LogisticsService {
  constructor(private readonly http: HttpClient) {}

  async track(no: string) {
    return this.http.get('https://api.logistics.com/track', {
      params: { no },
      timeout: 5000,               // 5 秒超时
    });
  }
}
```

---

## 为什么必须设超时

**调第三方不设超时 = 无限等待。** 一个请求无限挂起，占用连接不释放，并发一高连接池耗尽，**整个服务被第三方拖垮**（级联故障）。

```typescript
// 每个第三方调用都设超时
this.http.get(url, { timeout: 5000 });
```

> **我的见解**：超时是"外部调用三件套"（超时 + 重试 + 熔断）的第一件，也是最基础的一件。重试和熔断在下一篇讲，但**超时现在就必须养成本能**——任何 `fetch`/`axios`/http-client 调用第三方，先问一句"超时设了吗？" 没设，就是埋雷。

---

## 错误转义：别把第三方错误甩给前端

第三方挂了，你不能把它的错误直接返回给用户，要做**错误转义**：

```typescript
async track(no: string) {
  try {
    const { data } = await this.http.get('https://api.logistics.com/track', {
      params: { no },
      timeout: 5000,
    });
    return data;
  } catch (e) {
    this.logger.error('物流查询失败', { no, error: e.message });
    throw new BadGatewayException('物流信息暂不可用');   // 统一错误转义
  }
}
```

关键机制：第三方错误（超时、5xx、网络错误）统一转成你的业务异常（`BadGatewayException`），配合第 7 章的全局异常过滤器，返回结构一致的错误。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **直接 fetch vs http-client** | http-client 集成超时、拦截器等生产级能力。 |
| **超时 vs 熔断** | 超时是单次时限；熔断是基于多次失败统计的开关（下一篇讲）。 |
| **错误转义 vs 直接抛** | 错误转义把第三方错误转成业务异常；直接抛会让前端拿到第三方裸错误。 |

---

## 灵魂拷问

**Q1：调第三方不设超时，为什么是事故？**

第三方一旦变慢或挂起，你的请求无限等待，占着连接不放。并发一高，连接池耗尽，**整个服务被第三方拖垮**（级联故障）。超时 + 熔断是隔离外部故障的标配。

**Q2：为什么要把第三方错误转义，而不是直接返回？**

一是安全（不泄露第三方的内部错误细节），二是一致（前端只对接你的错误结构）。**第三方错误是"你的事"，不该让用户/前端去理解。**

---

## 最佳实践

**DO ✅**

- 第三方调用集中封装（一个 service 管一个第三方）。
- 所有外部调用设超时。
- 错误统一转义成业务异常。

**DON'T ❌**

- 不要让业务代码散落裸 fetch/axios。
- 不要调第三方不设超时。
- 不要把第三方裸错误直接返回给前端。

---

## 代码实战

物流查询的完整封装：

```typescript
// logistics.service.ts
import { Injectable, BadGatewayException } from '@nestjs/common';

@Injectable()
export class LogisticsService {
  constructor(private readonly http: HttpClient) {}

  async track(no: string) {
    try {
      const { data } = await this.http.get('https://api.logistics.com/track', {
        params: { no },
        timeout: 5000,
      });
      return data;
    } catch (e) {
      this.logger.error('物流查询失败', { no, error: e.message });
      throw new BadGatewayException('物流信息暂不可用');
    }
  }
}
```

---

## 实操练习

1. 用 http-client 封装一个第三方查询（httpbin 测试）。
2. 设超时，服务不可用时快速失败 + 统一错误转义。

**验收标准：**

- [ ] 第三方调用设了超时
- [ ] 服务不可用时快速失败 + 统一错误转义

---

## 踩坑与排障

**坑：调第三方不设超时，接口大面积挂起**

- **症状**：某第三方故障后，你的接口开始大面积超时，CPU/连接数飙升。
- **根因**：HTTP 调用没设 timeout，请求无限挂起，连接耗尽。
- **修复**：所有外部调用显式设超时（如 5s），配合熔断器快速失败。

---

## 本章小结

- HTTP 客户端解决"安全调第三方"：统一封装、超时、错误转义。
- 不设超时是级联故障的根源。
- 第三方错误转义成业务异常，别甩给前端。

**它在请求链上的位置**：HTTP 调用是请求链"向外延伸"的分支——请求进入业务逻辑后，通过它访问外部系统。下一篇讲的弹性（重试/超时/熔断），正是给这个分支加防护。

到这里，业务通用能力篇结束。下一章进入安全加固：加密与哈希、安全头、CSRF、限流。
