import { Injectable, BadGatewayException, Logger } from '@nestjs/common';
import axios from 'axios';

@Injectable()
export class LogisticsService {
  private readonly logger = new Logger(LogisticsService.name);

  async track(no: string) {
    try {
      const { data } = await axios.get('https://api.logistics.com/track', {
        params: { no },
        timeout: 5000,
      });
      return data;
    } catch (e) {
      this.logger.error('物流查询失败', { no, error: (e as Error).message });
      throw new BadGatewayException('物流信息暂不可用');
    }
  }
}
