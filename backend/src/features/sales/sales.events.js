import eventBus from '../../core/eventBus.js';

export function emitSaleCreated(bill, actor) {
  eventBus.emitSafe('sale:created', { bill, actor });
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory: 'SALE_CREATE',
    targetEntity: 'SaleBill',
    targetId: bill.id,
    summary: `Created ${bill.paymentMode} Sale Bill #${bill.billNumber} (${bill.items.length} line items)`,
    metadata: { netPayablePaise: bill.netPayablePaise },
  });
}

export function emitSaleUpdated(bill, actor) {
  eventBus.emitSafe('sale:updated', { bill, actor });
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory: 'SALE_EDIT',
    targetEntity: 'SaleBill',
    targetId: bill.id,
    summary: `Edited Sale Bill #${bill.billNumber}`,
    metadata: { netPayablePaise: bill.netPayablePaise },
  });
}
