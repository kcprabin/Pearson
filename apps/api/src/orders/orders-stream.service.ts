import { Injectable, type MessageEvent } from '@nestjs/common';
import type { OrderRealtimeSseEvent } from '@Pearson/database';
import { interval, map, merge, filter, Subject, type Observable } from 'rxjs';

@Injectable()
export class OrdersStreamService {
  private readonly events$ = new Subject<OrderRealtimeSseEvent>();

  emitOrderEvent(event: OrderRealtimeSseEvent): void {
    this.events$.next(event);
  }

  streamForTenant(botId: string, restaurantId: number): Observable<MessageEvent> {
    const tenantEvents$ = this.events$.pipe(
      filter(
        (event) =>
          event.restaurantId === restaurantId ||
          (Boolean(botId) && event.botId === botId),
      ),
      map(
        (event): MessageEvent => ({
          type: event.type,
          data: event,
        }),
      ),
    );

    const heartbeat$ = interval(25000).pipe(
      map(
        (): MessageEvent => ({
          type: 'heartbeat',
          data: {
            type: 'heartbeat',
            botId,
            restaurantId,
            timestamp: new Date().toISOString(),
          } satisfies OrderRealtimeSseEvent,
        }),
      ),
    );

    return merge(tenantEvents$, heartbeat$);
  }
}
