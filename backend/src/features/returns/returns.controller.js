import asyncHandler from '../../core/asyncHandler.js';

export function createReturnsController(service) {
  return {
    listPurchaseReturns: asyncHandler(async (req, res) => {
      const result = await service.listPurchaseReturns(req.validated?.query || req.query);
      res.status(200).json({ success: true, data: result });
    }),
    createPurchaseReturn: asyncHandler(async (req, res) => {
      const created = await service.createPurchaseReturn(req.body, req.user);
      res.status(201).json({ success: true, data: created });
    }),
    listSalesReturns: asyncHandler(async (req, res) => {
      const result = await service.listSalesReturns(req.validated?.query || req.query);
      res.status(200).json({ success: true, data: result });
    }),
    createSalesReturn: asyncHandler(async (req, res) => {
      const created = await service.createSalesReturn(req.body, req.user);
      res.status(201).json({ success: true, data: created });
    }),
  };
}
