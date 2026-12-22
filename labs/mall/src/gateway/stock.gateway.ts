import {
  WebSocketGateway, WebSocketServer, SubscribeMessage, OnGatewayConnection,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: true })
export class StockGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;

  @SubscribeMessage('subscribe-stock')
  handleSubscribe(client: Socket, productId: number) {
    client.join(`stock-${productId}`);
    return `已订阅商品 ${productId}`;
  }

  notifyStockChange(productId: number, stock: number) {
    this.server.to(`stock-${productId}`).emit('stock-changed', { productId, stock });
  }

  handleConnection(client: Socket) {
    // 连接鉴权：查 token
    const token = client.handshake.auth.token;
    if (!token) client.disconnect();
  }
}
