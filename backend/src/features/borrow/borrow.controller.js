import asyncHandler from '../../core/asyncHandler.js';
import borrowService from './borrow.service.js';

export function createBorrowController(service = borrowService) {
  return {
    list: asyncHandler(async (req, res) => {
      const result = await service.listAccounts({
        accountType: req.query.type,
        status: req.query.status,
        search: req.query.search,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
      });
      res.status(200).json({ success: true, data: result });
    }),

    listPayments: asyncHandler(async (req, res) => {
      const result = await service.listPayments(req.params.id);
      res.status(200).json({ success: true, data: result });
    }),

    recordPayment: asyncHandler(async (req, res) => {
      const result = await service.recordPayment(req.params.id, req.body, req.user);
      res.status(201).json({ success: true, data: result });
    }),
  };
}
