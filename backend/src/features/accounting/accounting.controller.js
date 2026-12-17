import asyncHandler from '../../core/asyncHandler.js';
import accountingService from './accounting.service.js';

export function createAccountingController(service = accountingService) {
  return {
    listLedgers: asyncHandler(async (_req, res) => {
      const data = await service.listLedgers();
      res.status(200).json({ success: true, data });
    }),
    createLedger: asyncHandler(async (req, res) => {
      const data = await service.createLedger(req.body, req.user);
      res.status(201).json({ success: true, data });
    }),
    updateLedger: asyncHandler(async (req, res) => {
      const data = await service.updateLedger(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data });
    }),
    deleteLedger: asyncHandler(async (req, res) => {
      const data = await service.deleteLedger(req.params.id, req.user);
      res.status(200).json({ success: true, data });
    }),
    listVouchers: asyncHandler(async (req, res) => {
      const data = await service.listVouchers({ type: req.query.type || '' });
      res.status(200).json({ success: true, data });
    }),
    createVoucher: asyncHandler(async (req, res) => {
      const data = await service.createVoucher(req.body, req.user);
      res.status(201).json({ success: true, data });
    }),
    updateVoucher: asyncHandler(async (req, res) => {
      const data = await service.updateVoucher(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data });
    }),
    getDayBook: asyncHandler(async (req, res) => {
      const data = await service.getDayBook(req.query.date || '');
      res.status(200).json({ success: true, data });
    }),
    getLedgerStatement: asyncHandler(async (req, res) => {
      const data = await service.getLedgerStatement({
        ledgerId: req.query.ledgerId,
        from: req.query.from || '',
        to: req.query.to || '',
      });
      res.status(200).json({ success: true, data });
    }),
    getTrialBalance: asyncHandler(async (_req, res) => {
      const data = await service.getTrialBalance();
      res.status(200).json({ success: true, data });
    }),
    getBalanceSheet: asyncHandler(async (_req, res) => {
      const data = await service.getBalanceSheet();
      res.status(200).json({ success: true, data });
    }),
    getProfitAndLoss: asyncHandler(async (_req, res) => {
      const data = await service.getProfitAndLoss();
      res.status(200).json({ success: true, data });
    }),
  };
}
