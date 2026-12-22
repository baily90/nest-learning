# 微服务部署与编排（第 44 章）

## Monorepo 组织

```text
apps/
├── product-service/
└── order-service/
libs/
└── contracts/   # 服务间消息契约
```

## K8s 核心配置

Deployment（多副本 + 滚动更新）+ Service（服务发现）+ readiness/liveness 探针：

```yaml
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: product-service }
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  template:
    spec:
      containers:
        - name: product-service
          image: registry/product-service:latest
          ports: [{ containerPort: 3001 }]
          readinessProbe:
            tcpSocket: { port: 3001 }
          livenessProbe:
            tcpSocket: { port: 3001 }
```

```yaml
# service.yaml（服务发现，不硬编码 IP）
apiVersion: v1
kind: Service
metadata: { name: product-service }
spec:
  selector: { app: product-service }
  ports: [{ port: 3001, targetPort: 3001 }]
```

关键点见正文第 44 章：
- 服务发现靠 Service/DNS，不硬编码 IP
- 零停机 = 滚动更新 + 健康检查 + 优雅关闭
- 拆微服务前先铺可观测性
