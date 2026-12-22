export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled';

const transitions: Record<OrderStatus, OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['completed'],
  completed: [],
  cancelled: [],
};

export class OrderStateMachine {
  static canTransition(from: OrderStatus, to: OrderStatus): boolean {
    return transitions[from]?.includes(to) ?? false;
  }

  static next(status: OrderStatus, event: 'pay' | 'ship' | 'complete' | 'cancel'): OrderStatus {
    const map: Record<string, OrderStatus> = {
      pay: 'paid',
      ship: 'shipped',
      complete: 'completed',
      cancel: 'cancelled',
    };
    const target = map[event];
    if (!this.canTransition(status, target)) {
      throw new Error(`非法状态流转: ${status} -> ${target}`);
    }
    return target;
  }
}
