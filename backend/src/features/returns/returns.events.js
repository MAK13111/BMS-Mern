import eventBus from '../../core/eventBus.js';

export function emitPurchaseReturnCreated(returnBill, actor) {
  eventBus.emitSafe('purchaseReturn:created', { returnBill, actor });
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory: 'PURCHASE_RETURN_CREATE',
    targetEntity: 'ReturnBill',
    targetId: returnBill.id,
    summary: `Recorded Purchase Return #${returnBill.returnNumber} (${returnBill.items.length} units) — ${returnBill.reason}`,
    metadata: { totalAmountPaise: returnBill.totalAmountPaise },
  });
}

export function emitSalesReturnCreated(returnBill, actor) {
  eventBus.emitSafe('salesReturn:created', { returnBill, actor });
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory: 'SALES_RETURN_CREATE',
    targetEntity: 'ReturnBill',
    targetId: returnBill.id,
    summary: `Recorded Sales Return #${returnBill.returnNumber} (${returnBill.items.length} line item(s)) — ${returnBill.reason}`,
    metadata: { totalAmountPaise: returnBill.totalAmountPaise },
  });
}
