import asyncHandler from '../../core/asyncHandler.js';

export function createPartiesController(service) {
  return {
    listParties: asyncHandler(async (req, res) => {
      const search = String(req.query.search || '');
      const items = await service.listParties({ search });
      res.status(200).json({ success: true, data: items });
    }),
    createParty: asyncHandler(async (req, res) => {
      const created = await service.createParty(req.body, req.user);
      res.status(201).json({ success: true, data: created });
    }),
    updateParty: asyncHandler(async (req, res) => {
      const updated = await service.updateParty(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data: updated });
    }),
    deleteParty: asyncHandler(async (req, res) => {
      const deleted = await service.deleteParty(req.params.id, req.user);
      res.status(200).json({ success: true, data: deleted });
    }),

    listDepartments: asyncHandler(async (req, res) => {
      const search = String(req.query.search || '');
      const items = await service.listDepartments({ search });
      res.status(200).json({ success: true, data: items });
    }),
    createDepartment: asyncHandler(async (req, res) => {
      const created = await service.createDepartment(req.body, req.user);
      res.status(201).json({ success: true, data: created });
    }),
    updateDepartment: asyncHandler(async (req, res) => {
      const updated = await service.updateDepartment(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data: updated });
    }),
    deleteDepartment: asyncHandler(async (req, res) => {
      const deleted = await service.deleteDepartment(req.params.id, req.user);
      res.status(200).json({ success: true, data: deleted });
    }),
  };
}
