import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { MailProcessor } from './mail.processor';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [],
      useFactory: () => ({
        connection: { host: process.env.REDIS_HOST ?? 'localhost', port: 6379 },
      }),
    }),
    BullModule.registerQueue({ name: 'mail' }, { name: 'mail-dead' }),
  ],
  providers: [MailProcessor],
  exports: [BullModule],
})
export class QueueModule {}
