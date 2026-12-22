import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ProductModule } from './products/product.module';
import { TenantModule } from './tenant/tenant.module';
import { PaymentModule } from './payment/payment.module';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { OrderModule } from './orders/order.module';
import { RedisModule } from './redis/redis.module';
import { EventsModule } from './events/events.module';
import { OutboxModule } from './outbox/outbox.module';
import { HealthModule } from './health/health.module';
import { GatewayModule } from './gateway/gateway.module';
import { SseModule } from './sse/sse.module';
import { ReportService } from './tasks/report.service';
import { TraceMiddleware } from './common/trace.middleware';
import { AllExceptionFilter } from './common/all-exception.filter';
import { TransformInterceptor } from './common/transform.interceptor';
import { LoggingInterceptor } from './common/logging.interceptor';
import { validateConfig } from './config/env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      validate: validateConfig,
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    RedisModule,
    ProductModule,
    TenantModule,
    AuthModule,
    OrderModule,
    EventsModule,
    OutboxModule,
    HealthModule,
    GatewayModule,
    SseModule,
    PaymentModule.forRootAsync({
      useFactory: () => ({ apiKey: process.env.PAY_API_KEY ?? 'dev-key' }),
    }),
  ],
  providers: [
    ReportService,
    { provide: APP_FILTER, useClass: AllExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TraceMiddleware).forRoutes('*');
  }
}
