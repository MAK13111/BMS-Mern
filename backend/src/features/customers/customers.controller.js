import asyncHandler from '../../core/asyncHandler.js';

export function createCustomersController(service) {
  return {
    listCustomers: asyncHandler(async (req, res) => {
      const result = await service.listCustomers({
        search: String(req.query.search || ''),
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 50,
      });
      res.status(200).json({ success: true, data: result });
    }),
    getHistory: asyncHandler(async (req, res) => {
      const result = await service.getCustomerHistory(req.params.id);
      res.status(200).json({ success: true, data: result });
    }),
    createCustomer: asyncHandler(async (req, res) => {
      const created = await service.createCustomer(req.body, req.user);
      res.status(201).json({ success: true, data: created });
    }),
    updateCustomer: asyncHandler(async (req, res) => {
      const updated = await service.updateCustomer(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data: updated });
    }),
  };
}
