import asyncHandler from '../../core/asyncHandler.js';

export function createPurchasesController(service) {
  return {
    listPurchases: asyncHandler(async (req, res) => {
      const result = await service.listPurchases(req.validated?.query || req.query);
      res.status(200).json({ success: true, data: result });
    }),

    getPurchase: asyncHandler(async (req, res) => {
      const bill = await service.getPurchaseById(req.params.id);
      res.status(200).json({ success: true, data: bill });
    }),

    getBarcodes: asyncHandler(async (req, res) => {
      const result = await service.getPurchaseBarcodes(req.params.id);
      res.status(200).json({ success: true, data: result });
    }),

    createPurchase: asyncHandler(async (req, res) => {
      const result = await service.createPurchase(req.body, req.user);
      res.status(201).json({ success: true, data: result });
    }),

    deletePurchase: asyncHandler(async (req, res) => {
      const deleted = await service.deletePurchase(req.params.id, req.user);
      res.status(200).json({ success: true, data: deleted });
    }),
  };
}
