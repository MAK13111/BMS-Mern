import eventBus from '../../core/eventBus.js';

export function emitPurchaseCreated(bill, actor) {
  eventBus.emitSafe('purchase:created', { bill, actor });
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory: 'PURCHASE_CREATE',
    targetEntity: 'PurchaseBill',
    targetId: bill.id,
    summary: `Created ${bill.paymentType} Purchase Bill #${bill.billNumber} for "${bill.partySnapshot.name}"`,
    metadata: { netPayablePaise: bill.netPayablePaise },
  });
}

export function emitPurchaseDeleted(bill, actor) {
  eventBus.emitSafe('purchase:deleted', { bill, actor });
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory: 'PURCHASE_DELETE',
    targetEntity: 'PurchaseBill',
    targetId: bill.id,
    summary: `Deleted Purchase Bill #${bill.billNumber}`,
  });
}
