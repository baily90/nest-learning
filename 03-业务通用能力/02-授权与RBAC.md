# 第12章：授权与 RBAC

## 引言

认证解决"你是谁"，但电商里"你是谁"还不够——普通用户能看订单不能删商品，管理员能删商品但也不能看别人的订单明细，运营能导出数据但不能改价格。这些"能不能"的判断，就是授权。

授权做不好，最典型的事故是**越权漏洞**：用户把 URL 里的 `/orders/1` 改成 `/orders/2`，就看到了别人的订单。这一章把授权从"角色"到"资源归属"到"策略"三个层次讲透。

## 核心概念

### 一句话说清它解决什么问题

**授权解决"已认证用户能不能执行这个操作"的问题——把权限判断从业务代码里抽出来，集中、可审计、不漏。**

### 直觉理解

授权有三个层次，一层比一层细：

1. **角色**（RBAC）：admin 能删商品，user 不能。
2. **资源归属**：只能操作"自己的"订单。
3. **策略**（ABAC）：特定条件下的细粒度规则。

业界大多数漏洞出在**第 2 层被忽略**——只做了角色判断，没做"这个资源是不是你的"判断。

### 深入原理（机制级）

#### 1. RBAC 三层模型与权限命名

RBAC 的核心是 **用户 → 角色 → 权限**：

```text
User（张三）── has ──> Role（admin）── has ──> Permission（product:delete）
```

权限命名业界惯例是 **`资源:动作`** 格式：

```text
product:read    product:create    product:delete
order:read      order:create      order:cancel
user:read       user:delete
```

数据库建模：

```prisma
model Role {
  id          Int          @id @default(autoincrement())
  name        String       @unique          // "admin" / "user"
  permissions Permission[]                   // 角色拥有的权限
  users       UserRole[]
}

model Permission {
  id     Int     @id @default(autoincrement())
  name   String  @unique                       // "product:delete"
  roles  Role[]
}

model UserRole {
  userId Int
  roleId Int
  user   User @relation(fields: [userId], references: [id])
  role   Role @relation(fields: [roleId], references: [id])
  @@id([userId, roleId])
}
```

判断"张三能不能删商品" = 张三的某个角色，是否拥有 `product:delete` 权限。

#### 2. 角色维度不够：资源归属

RBAC 回答"admin 能不能操作订单"，回答不了"张三能不能操作李四的订单"。后者需要**资源归属**判断：

```typescript
// 只能操作自己的订单
canAccess(user, order) {
  return user.role === 'admin' || order.userId === user.id;
}
```

这是 **IDOR（不安全的直接对象引用）** 漏洞的根源——只判断"登录了"，没判断"资源是你的"。它是 OWASP 常年 Top 级的越权漏洞。

#### 3. 策略授权（ABAC）与 @nestjs/authorization

当规则变成"商品只能由**它的创建者**在**上架状态**下修改"，角色和资源归属都表达不了了，需要**策略**（ABAC——基于属性的访问控制）：

```typescript
// 策略：综合用户 + 资源 + 环境属性判断
policy: 用户可以修改商品，当且仅当
  (user.role === 'admin')
  || (product.ownerId === user.id && product.status === 'draft')
```

官方 `@nestjs/authorization` 包（v12 新增）提供 policy-based 的声明式授权。核心思想：**把权限规则写成可测试的策略函数，挂在接口上，由守卫统一执行**。

### 行业最佳实践怎么用

- **权限判断只在服务端，前端只是"隐藏按钮"**。前端藏菜单只是 UX，不是安全——攻击者直接调 API。**服务端是权限的唯一权威。**
- **资源归属校验是刚需**：所有"按 ID 取资源"的接口，都要校验 `resource.ownerId === user.id`（除非管理员）。这是防越权漏洞的第一道闸。
- **越权测试写进 e2e**：用用户 A 的 token 去访问用户 B 的资源，必须 403。这条测试锁住"以后改了也不会漏"。
- **权限命名用 `资源:动作` 约定**，全团队统一，避免 `deleteProduct` / `remove_product` / `product_del` 混用。

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **认证 vs 授权** | 认证="你是谁"（先）；授权="你能干什么"（后）。 |
| **RBAC vs ABAC** | RBAC 基于角色（粗粒度）；ABAC 基于属性（用户+资源+环境，细粒度）。 |
| **角色 vs 权限** | 角色是权限的集合（admin 有一堆权限），权限是原子操作（product:delete）。 |
| **前端权限 vs 后端权限** | 前端是"隐藏"（UX），后端是"强制"（安全）。 |

## 灵魂拷问

**Q1：为什么"只能看自己的订单"这类规则，RBAC 覆盖不了？**

因为 RBAC 只有"角色"一个维度，它回答"admin 能不能看订单"，回答不了"张三能不能看李四的订单"。后者需要**资源归属**判断。**绝大多数越权漏洞出在资源归属层，而不是角色层**——因为角色层大家都会做，资源归属层经常被忘。

**Q2：为什么权限判断必须放守卫，不能放 service？**

守卫在请求链最前面，能在进入业务逻辑前拦截，避免"执行到一半才发现没权限"。更关键的是**集中**：权限逻辑全在守卫/策略里，可审计、可测试、不会散落漏写。放在 service 里，等于"每个人自己记得检查权限"，必然漏。

**Q3：直接给用户授权（绕过角色）为什么不好？**

用户一多，权限关系爆炸，无法管理。角色是权限的"中间层"——新增用户只需分配角色，不用逐个配权限。**角色的价值是"权限关系的可管理性"**。但反过来，权限太粗（只有 admin/user 两个角色）也撑不起复杂业务，需要细粒度权限或 ABAC 补充。

**Q4：为什么服务端必须重新确认身份，不能信前端传的 role？**

前端的一切都可被篡改——用户可以把请求里的 `role: "admin"` 改掉再发。**服务端只信自己从 token 验签/数据库查出来的身份**，前端传的任何权限信息一律忽略。这是"零信任"的基本要求。

## 最佳实践

**DO ✅**

- RBAC 管角色权限，资源归属校验管"是不是你的"。
- 权限判断集中在守卫/策略，业务代码零 if。
- 越权测试写进 e2e（A 访问 B 的资源 → 403）。
- 权限命名 `资源:动作` 统一。

**DON'T ❌**

- 不要信任前端传的 role/userId。
- 不要只做角色判断，漏掉资源归属。
- 不要把权限散落在业务代码里。

## 代码实战

完整的授权实现：角色守卫 + 资源归属守卫 + 越权 e2e 测试。

```typescript
// roles.guard.ts —— 角色权限校验
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (!required) return true;
    const { user } = ctx.switchToHttp().getRequest();
    return required.some((r) => user.roles?.includes(r));
  }
}
```

```typescript
// ownership.guard.ts —— 资源归属校验（防越权）
@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const resourceId = Number(req.params.id);
    if (!resourceId) return true;

    // 通过元数据拿到"怎么查资源归属"的服务
    const service = this.reflector.get('OWNERSHIP_SERVICE', ctx.getHandler());
    const resource = await service.findById(resourceId);
    if (!resource) throw new NotFoundException();

    // 管理员放行，否则必须归属当前用户
    return req.user.role === 'admin' || resource.userId === req.user.id;
  }
}
```

```typescript
// order.controller.ts —— 组合使用
@UseGuards(AuthGuard, RolesGuard)
@Controller('orders')
export class OrderController {
  @Get()
  list() { /* 所有人能看列表 */ }

  @Get(':id')
  @UseGuards(OwnershipGuard)   // 单条订单：加资源归属校验
  @SetMetadata('OWNERSHIP_SERVICE', OrderService)
  getOne(@Param('id') id: string) { return this.service.findById(+id); }

  @Delete(':id')
  @Roles('admin')              // 删除：仅 admin
  remove(@Param('id') id: string) { return this.service.remove(+id); }
}
```

```typescript
// order.e2e-spec.ts —— 越权测试（关键）
it('用户 A 不能访问用户 B 的订单（越权 → 403）', async () => {
  const tokenA = await login('a@test.com', 'pass');   // 用户 A
  const orderB = await createOrderOfUserB();          // 用户 B 的订单

  return request(app.getHttpServer())
    .get(`/orders/${orderB.id}`)
    .set('Authorization', `Bearer ${tokenA}`)
    .expect(403);
});
```

## 实操练习

1. 在 `labs/mall` 实现 `@Roles` + `RolesGuard`（商品删除仅 admin）。
2. 实现 `OwnershipGuard`（用户只能访问自己的订单）。
3. 写一个越权 e2e 测试。

**验收标准：**

- [ ] 普通用户删商品返回 403，admin 返回 200
- [ ] 用户 A 访问用户 B 的订单返回 403，访问自己的返回 200
- [ ] 越权 e2e 测试绿，且把 `OwnershipGuard` 去掉后测试变红（能抓到越权）
- [ ] 权限命名统一用 `资源:动作` 格式（能举 3 个例子）

## 踩坑与排障

**坑 1：越权漏洞——改 URL 里的 ID 看到别人数据**

- **症状**：用户把 `/orders/1` 改成 `/orders/2`，直接看到别人订单。
- **根因**：只做了"是否登录"的认证，没做"资源是否属于当前用户"的授权。
- **修复**：所有"按 ID 取资源"的接口加资源归属守卫，并写越权 e2e 测试锁住。

**坑 2：权限判断写进了 service，导致漏判**

- **症状**：某个新接口忘了写权限判断，任何登录用户都能调。
- **根因**：权限逻辑散落在 service/controller 各处，靠人记得。
- **修复**：权限全部收到守卫/策略层，默认"未标注即需鉴权"（或至少集中一处），新接口自动受保护。

**坑 3：信任前端传的 role**

- **症状**：攻击者把请求体里的 `role: "admin"` 改掉，绕过权限。
- **根因**：服务端用了前端传来的 role 判断权限。
- **修复**：role 从 JWT（验签后）或数据库查，忽略前端传的任何身份/权限字段。

## 本章小结

- RBAC（用户→角色→权限）+ 资源归属校验 + 策略授权（ABAC），三个层次由粗到细。
- 资源归属校验是防越权漏洞的关键，RBAC 覆盖不到。
- 权限只在服务端强制，前端只是 UX；越权测试写进 e2e。

**它在请求链上的位置**：授权在守卫层，紧跟认证——先确认"你是谁"，再判断"你能不能干这件事"；资源归属守卫在拿到资源后、返回前拦截越权。
