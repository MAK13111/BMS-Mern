import asyncHandler from '../../core/asyncHandler.js';

export function createExchangesController(service) {
  return {
    listExchanges: asyncHandler(async (req, res) => {
      const result = await service.listExchanges(req.validated?.query || req.query);
      res.status(200).json({ success: true, data: result });
    }),
    createExchange: asyncHandler(async (req, res) => {
      const created = await service.createExchange(req.body, req.user);
      res.status(201).json({ success: true, data: created });
    }),
  };
}
