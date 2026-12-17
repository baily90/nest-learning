# 第18章：OpenAPI 契约

## 引言

前后端联调时，前端问"接口参数是什么、返回结构是什么"，你甩过去一份手写接口文档，结果和实际代码早就对不上——字段名对不上、缺字段、类型错误，联调全靠猜和吵架。

OpenAPI（Swagger）解决的是：**让文档从代码自动生成，永远和代码一致**，还能生成前端类型，消除"契约不一致"的扯皮。

## 核心概念

### 一句话说清它解决什么问题

**OpenAPI 用代码里的装饰器自动生成接口文档，保证文档、代码、前端类型三者的契约一致。**

### 直觉理解

你在 DTO 和 controller 上加 `@ApiProperty`、`@ApiOperation` 装饰器，Nest 自动生成 Swagger UI 文档，还能导出 OpenAPI JSON 生成前端 TS 类型。

### 深入原理（机制级）

#### 1. 文档构建（DocumentBuilder）

```typescript
const config = new DocumentBuilder()
  .setTitle('电商 API')
  .setDescription('mall 电商系统接口')
  .setVersion('1.0')
  .addBearerAuth()               // 加 JWT 鉴权（Swagger UI 上能填 token）
  .build();

const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('api', app, document);   // /api 看 UI，/api-json 导 JSON
```

#### 2. 装饰器标注

```typescript
class CreateProductDto {
  @ApiProperty({ description: '商品名', example: '键盘' })
  @IsString()
  name: string;

  @ApiProperty({ description: '价格（分）' })
  @IsInt()
  price: number;
}
```

```typescript
@ApiTags('商品')
@Controller('products')
export class ProductController {
  @Post()
  @ApiOperation({ summary: '创建商品' })
  @ApiResponse({ status: 201, type: ProductEntity })
  @ApiResponse({ status: 400, description: '参数错误' })
  create(@Body() dto: CreateProductDto) { return this.service.create(dto); }
}
```

关键机制：`@ApiProperty`（文档）和 `@IsString`（校验）挂在同一个字段上，各管各的阶段——**DTO 一处定义，校验 + 文档共用**，不重复维护。

#### 3. 生成前端类型

OpenAPI JSON 用工具生成前端 TS 类型：

```bash
npx openapi-typescript http://localhost:3000/api-json -o ./types/api.ts
```

关键机制：**类型从契约（OpenAPI JSON）生成，不手写**。后端改接口，重新生成，前端编译就报类型错误——契约不一致在编译期暴露。

### 行业最佳实践怎么用

- **文档从代码生成，绝不手写接口文档**。手写文档必然和代码脱节，是联调扯皮根源。
- **OpenAPI JSON 生成前端类型**，实现"后端改接口 → 前端编译报错"的契约闭环。
- **DTO + @ApiProperty 一处定义**，校验和文档共用，不重复维护。

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **Swagger vs OpenAPI** | Swagger 是工具/UI 名，OpenAPI 是规范名。Swagger UI 渲染 OpenAPI 文档。 |
| **@ApiProperty vs @IsString** | 前者文档描述，后者运行时校验。同字段上各管各的。 |
| **手写文档 vs 生成文档** | 手写会脱节；生成永远和代码一致。 |

## 灵魂拷问

**Q1：为什么手写接口文档必然失败？**

因为文档和代码是两份东西，人会改代码忘了改文档。**只要"契约"需要手动同步，就一定会漂移。** 从代码生成文档，把"两份"变"一份"，才从根本上消除不一致。

**Q2：生成前端类型为什么值钱？**

它把"契约一致"从"靠人记"变成"靠编译器"。后端改字段名，前端重新生成类型后，所有用到旧字段的地方编译报错。**类型是活的契约检查器。**

**Q3：DTO 为什么能一处定义两处用（校验 + 文档）？**

因为 @ApiProperty 和 @IsString 都是装饰器，挂在同一字段上，分别服务"文档生成"和"运行时校验"两个阶段。**Nest 的装饰器模型让"单一数据源"成为可能。**

## 最佳实践

**DO ✅**

- 文档从代码生成，配 Swagger UI。
- OpenAPI JSON 生成前端类型。
- DTO 上同时挂文档和校验装饰器。

**DON'T ❌**

- 不要手写接口文档。
- 不要让前端类型和文档脱节（要重新生成）。

## 代码实战

电商 API 文档 + Bearer 鉴权：

```typescript
// main.ts
const config = new DocumentBuilder()
  .setTitle('电商 API')
  .setDescription('mall 电商系统接口')
  .setVersion('1.0')
  .addBearerAuth()
  .build();

const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('api', app, document);
```

访问 `/api` 看 Swagger UI（可填 token 调试），`/api-json` 导 OpenAPI JSON。

## 实操练习

1. 给 `labs/mall` 商品、订单接口加 Swagger 文档装饰器。
2. 用 openapi-typescript 从 /api-json 生成前端类型。

**验收标准：**

- [ ] /api 能看到完整 Swagger UI，能直接试调接口
- [ ] 生成的 TS 类型和后端 DTO 字段一致
- [ ] 改一个 DTO 字段名后重新生成，前端类型跟着变

## 踩坑与排障

**坑：Swagger UI 打开空白或接口不全**

- **症状**：/api 能打开但没接口，或报错。
- **根因**：controller 没被扫描进 Swagger（模块没 import），或 DTO 用了 Swagger 不认识的类型。
- **修复**：确认 controller 在模块 controllers 里；给自定义类型加 @ApiProperty。

## 本章小结

- OpenAPI 从代码生成文档，杜绝手写漂移。
- OpenAPI JSON 生成前端类型，契约在编译期锁定。
- DTO 一处定义，校验 + 文档共用。

**它在请求链上的位置**：OpenAPI 不参与运行时处理，它是"请求链的说明书"——描述每个接口入什么出什么，供人和机器（前端类型生成）使用。
