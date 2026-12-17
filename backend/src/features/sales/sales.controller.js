import asyncHandler from '../../core/asyncHandler.js';

export function createSalesController(service) {
  return {
    listSales: asyncHandler(async (req, res) => {
      const result = await service.listSales(req.validated?.query || req.query, req.user);
      res.status(200).json({ success: true, data: result });
    }),
    getSale: asyncHandler(async (req, res) => {
      const bill = await service.getSaleById(req.params.id, req.user);
      res.status(200).json({ success: true, data: bill });
    }),
    createSale: asyncHandler(async (req, res) => {
      const result = await service.createSale(req.body, req.user);
      res.status(201).json({ success: true, data: result });
    }),
    updateSale: asyncHandler(async (req, res) => {
      const updated = await service.updateSale(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data: updated });
    }),
  };
}
