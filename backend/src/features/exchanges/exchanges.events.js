import eventBus from '../../core/eventBus.js';

export function emitExchangeCreated(exchangeBill, actor) {
  eventBus.emitSafe('exchange:created', { exchangeBill, actor });
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory: 'EXCHANGE_CREATE',
    targetEntity: 'ExchangeBill',
    targetId: exchangeBill.id,
    summary: `Processed Replace Bill #${exchangeBill.exchangeNumber} (net diff ${exchangeBill.netDifferencePaise} paise)`,
    metadata: { netDifferencePaise: exchangeBill.netDifferencePaise },
  });
}
