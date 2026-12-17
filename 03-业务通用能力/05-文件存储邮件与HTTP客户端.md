# 第15章：文件存储、邮件与 HTTP 客户端

## 引言

电商要上传商品图片、给用户发营销邮件、调第三方物流 API 查快递。这三个是几乎所有业务系统的"通用能力"，官方各有包：`@nestjs/storage`、`@nestjs/mail`、`@nestjs/http-client`。这一章把三者讲透，重点是**统一封装**——不让业务代码散落原始 SDK 调用，以及每个能力的生产级细节。

## 核心概念

### 一句话说清它解决什么问题

**这三个包解决后端的三个"外部交互"刚需：存文件（本地/S3）、发邮件（SMTP/API）、调第三方 HTTP 接口。**

### 直觉理解

- 文件存储：商品图存哪？本地磁盘会丢、多实例不共享，生产用对象存储（S3/OSS），带签名 URL 控制访问。
- 邮件：注册验证码、订单确认、营销邮件，走 SMTP 或邮件服务商 API。
- HTTP 客户端：调第三方（物流、支付、地图）API，需要超时、重试、错误处理。

### 深入原理（机制级）

#### 1. 文件存储（@nestjs/storage）

```typescript
// 存储服务
@Injectable()
export class StorageService {
  constructor(private readonly storage: Storage) {}

  async upload(key: string, body: Buffer) {
    await this.storage.put(key, body);
  }

  async getDownloadUrl(key: string) {
    // 签名 URL：有时效的临时访问链接
    return this.storage.getSignedUrl(key, { expiresIn: 3600 });
  }
}
```

关键机制：**签名 URL（presigned URL）** 是生产文件访问的标准姿势——文件本身私有，通过一个"带签名、有时效"的临时 URL 访问。签名过期自动失效，避免文件裸奔。支持本地文件夹、S3、OSS、R2 等 S3 兼容存储。

**为什么生产文件不能放应用本地磁盘？**

1. **多实例不共享**：负载均衡下，实例 A 传的图，实例 B 读不到。
2. **容器重建即丢**：容器文件系统是临时的，重建后文件没了。

#### 2. 邮件（@nestjs/mail）

```typescript
@Injectable()
export class MailService {
  constructor(private readonly mail: Mailer) {}

  async sendOrderConfirm(user: User, order: Order) {
    await this.mail.send({
      to: user.email,
      subject: '订单确认',
      template: 'order-confirm',          // 模板名
      context: { orderId: order.id, total: order.total },  // 模板变量
    });
  }
}
```

关键机制：**邮件走模板，不拼字符串**。模板和代码分离，运营能改文案不动代码。发送走 SMTP 或邮件服务商 API（SendGrid、阿里云邮件推送等）。

**为什么不用自己搭 SMTP？** 自建 SMTP 要维护发送信誉，容易被判垃圾邮件，进垃圾箱率低。邮件服务商 API 更可靠、送达率高。

#### 3. HTTP 客户端（@nestjs/http-client）

```typescript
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

关键机制：**调第三方必须设超时**。不设超时，第三方一挂，你的请求无限挂起，连接被耗尽，服务被拖垮。重试、熔断交给第 21 章的 `@nestjs/resilience`。

### 行业最佳实践怎么用

- **文件对象存储 + 签名 URL，不裸传不落盘**；上传做类型和大小校验（防超大文件、恶意文件）。
- **邮件一律走模板**；发送走异步队列（别在请求里同步发邮件）。
- **第三方调用集中封装**，超时、重试、错误转义统一处理；业务代码不直接 import 原始 HTTP 客户端。
- **三个都是"外部依赖"，测试时全 mock**，别让单测真发邮件、真调第三方。

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **本地文件 vs 对象存储** | 本地仅单机/开发用；对象存储持久、可扩展、可签名。 |
| **SMTP vs 邮件 API** | SMTP 自己发（要维护信誉）；邮件服务商 API 更可靠、送达率高。 |
| **直接 fetch vs http-client** | http-client 集成超时、重试、拦截器等生产级能力。 |
| **签名 URL vs 公开 URL** | 签名 URL 有时效、可控访问；公开 URL 永久裸奔。 |

## 灵魂拷问

**Q1：为什么生产文件不能存本地磁盘？**

两个致命问题：**多实例不共享**（A 传的图 B 读不到）、**容器重建即丢**。对象存储持久、共享、可扩展，还能 CDN 加速 + 签名 URL 控制访问。**"能存"和"存对了"是两回事。**

**Q2：发邮件为什么要走模板，不能拼字符串？**

拼字符串的邮件难维护（文案散在代码里）、难复用、易出错（转义、注入）。模板把"文案"和"代码"分离，运营改文案不用发版。**模板是"内容"和"逻辑"的解耦。**

**Q3：调第三方不设超时，为什么是事故？**

第三方一旦变慢或挂起，你的请求无限等待，占着连接不放。并发一高，连接池耗尽，**整个服务被第三方拖垮**（级联故障）。超时 + 熔断是隔离外部故障的标配。

**Q4：为什么文件上传要做大小和类型校验？**

防两类攻击：超大文件（撑爆磁盘/带宽）和恶意文件（上传可执行文件、木马）。**上传是"不可信输入"，和其他输入一样要校验。**

## 最佳实践

**DO ✅**

- 文件对象存储 + 签名 URL，上传做类型/大小校验。
- 邮件走模板，发送走异步队列。
- 第三方调用集中封装，设超时、可重试、可熔断。

**DON'T ❌**

- 不要文件落应用本地磁盘（生产）。
- 不要让业务代码散落 SDK 调用。
- 不要调第三方不设超时。

## 代码实战

电商商品图上传（S3 兼容 + 签名 URL）：

```typescript
// storage.module.ts
StorageModule.registerAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    driver: 's3',
    bucket: config.get('S3_BUCKET'),
    region: config.get('S3_REGION'),
    credentials: { accessKeyId: config.get('S3_KEY'), secretAccessKey: config.get('S3_SECRET') },
  }),
})
```

```typescript
// storage.service.ts
@Injectable()
export class StorageService {
  constructor(private readonly storage: Storage) {}

  async uploadProductImage(productId: number, file: Express.Multer.File) {
    const key = `products/${productId}/${Date.now()}-${file.originalname}`;
    await this.storage.put(key, file.buffer);
    return this.storage.getSignedUrl(key, { expiresIn: 3600 });   // 1 小时有效
  }
}
```

```typescript
// 上传接口（Multer + 校验）
@Post('products/:id/image')
@UseInterceptors(FileInterceptor('file', {
  limits: { fileSize: 5 * 1024 * 1024 },          // 5MB 上限
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new BadRequestException('只允许图片'), false);
    cb(null, true);
  },
}))
async uploadImage(@Param('id') id: string, @UploadedFile() file: Express.Multer.File) {
  return this.storageService.uploadProductImage(+id, file);
}
```

```typescript
// logistics.service.ts —— 集中封装第三方调用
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
      throw new BadGatewayException('物流信息暂不可用');   // 统一错误转义
    }
  }
}
```

## 实操练习

1. 用 `@nestjs/storage`（本地 driver 即可）实现商品图上传 + 签名 URL。
2. 用 `@nestjs/mail`（console 模拟）实现"注册发验证码邮件"，走模板。
3. 用 `@nestjs/http-client` 封装一个第三方查询（httpbin 测试）。

**验收标准：**

- [ ] 商品图上传后能拿到有时效的下载 URL，非图片/超 5MB 被拒
- [ ] 邮件走模板，能传动态字段
- [ ] 第三方调用设了超时，服务不可用时快速失败 + 统一错误转义

## 踩坑与排障

**坑 1：调第三方不设超时，接口大面积挂起**

- **症状**：某第三方故障后，你的接口开始大面积超时，CPU/连接数飙升。
- **根因**：HTTP 调用没设 timeout，请求无限挂起，连接耗尽。
- **修复**：所有外部调用显式设超时（如 5s），配合熔断器快速失败。

**坑 2：文件上传被撑爆磁盘**

- **症状**：磁盘满了，排查发现有人传了 2GB 的文件。
- **根因**：上传没设文件大小限制。
- **修复**：Multer `limits.fileSize` + 类型校验，存储层也要兜底。

**坑 3：签名 URL 失效导致图片加载失败**

- **症状**：商品图过一段时间就加载不出来。
- **根因**：签名 URL 过期了（expiresIn 太短），或没做续签逻辑。
- **修复**：expiresIn 设合理时长，前端过期时重新请求新签名 URL。

## 本章小结

- 文件对象存储 + 签名 URL，上传做校验；邮件走模板 + 异步队列；第三方调用集中封装。
- 三者共同点：都是"外部依赖"，要封装、要超时、测试要 mock。

**它在请求链上的位置**：这三个能力是请求链"向外延伸"的分支——请求进入业务逻辑后，通过它们访问外部系统（存储/邮件/第三方）。
