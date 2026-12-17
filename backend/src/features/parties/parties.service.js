import {
  departmentNotFound,
  duplicateDepartment,
  duplicateParty,
  partyNotFound,
  referencedEntityBlocked,
} from './parties.errors.js';
import { emitPartyAudit } from './parties.events.js';
import { Department, Party } from './parties.model.js';

function toPartyDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id),
    name: plain.name,
    phone: plain.phone || '',
    address: plain.address || '',
    gstNumber: plain.gstNumber || '',
    createdAt: plain.createdAt || null,
    updatedAt: plain.updatedAt || null,
  };
}

function toDepartmentDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id),
    name: plain.name,
    createdAt: plain.createdAt || null,
    updatedAt: plain.updatedAt || null,
  };
}

/**
 * Factory creating parties & departments service (FR-17, FR-25).
 */
export function createPartiesService(PartyModel = Party, DepartmentModel = Department) {
  const partyRefCheckers = [];
  const deptRefCheckers = [];

  function registerPartyReferenceChecker(checker) {
    partyRefCheckers.push(checker);
  }

  function registerDepartmentReferenceChecker(checker) {
    deptRefCheckers.push(checker);
  }

  async function listParties({ search = '' } = {}) {
    const query = { isDeleted: false };
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { phone: regex }, { gstNumber: regex }];
    }
    const docs = await PartyModel.find(query).sort({ name: 1 });
    return docs.map(toPartyDto);
  }

  async function getPartyById(id) {
    const doc = await PartyModel.findOne({ _id: id, isDeleted: false });
    return toPartyDto(doc);
  }

  async function createParty(payload, actor) {
    const name = payload.name.trim();
    const nameNormalized = name.toLowerCase();
    const existing = await PartyModel.findOne({ nameNormalized });

    if (existing && !existing.isDeleted) {
      throw duplicateParty();
    }

    let doc;
    if (existing && existing.isDeleted) {
      existing.name = name;
      existing.nameNormalized = nameNormalized;
      existing.phone = payload.phone?.trim() || '';
      existing.address = payload.address?.trim() || '';
      existing.gstNumber = (payload.gstNumber || '').trim().toUpperCase();
      existing.isDeleted = false;
      existing.deletedAt = null;
      existing.deletedBy = null;
      await existing.save();
      doc = existing;
    } else {
      doc = await PartyModel.create({
        name,
        nameNormalized,
        phone: payload.phone?.trim() || '',
        address: payload.address?.trim() || '',
        gstNumber: (payload.gstNumber || '').trim().toUpperCase(),
      });
    }

    const dto = toPartyDto(doc);
    emitPartyAudit({
      actor,
      actionCategory: 'PARTY_CREATE',
      targetEntity: 'Party',
      targetId: dto.id,
      summary: `Created supplier Party "${dto.name}"`,
    });
    return dto;
  }

  async function updateParty(id, updates, actor) {
    const target = await PartyModel.findOne({ _id: id, isDeleted: false });
    if (!target) throw partyNotFound();

    if (updates.name !== undefined) {
      const name = updates.name.trim();
      const nameNormalized = name.toLowerCase();
      const dup = await PartyModel.findOne({ nameNormalized, _id: { $ne: target._id } });
      if (dup && !dup.isDeleted) {
        throw duplicateParty();
      }
      target.name = name;
      target.nameNormalized = nameNormalized;
    }
    if (updates.phone !== undefined) target.phone = updates.phone.trim();
    if (updates.address !== undefined) target.address = updates.address.trim();
    if (updates.gstNumber !== undefined) target.gstNumber = updates.gstNumber.trim().toUpperCase();

    await target.save();
    const dto = toPartyDto(target);
    emitPartyAudit({
      actor,
      actionCategory: 'PARTY_UPDATE',
      targetEntity: 'Party',
      targetId: dto.id,
      summary: `Updated supplier Party "${dto.name}"`,
      metadata: updates,
    });
    return dto;
  }

  async function deleteParty(id, actor) {
    const target = await PartyModel.findOne({ _id: id, isDeleted: false });
    if (!target) throw partyNotFound();

    for (const checkRef of partyRefCheckers) {
      const inUse = await checkRef(String(target._id));
      if (inUse) {
        throw referencedEntityBlocked(
          `Cannot delete Party "${target.name}" because it is referenced by existing purchase bills.`
        );
      }
    }

    target.isDeleted = true;
    target.deletedAt = new Date();
    target.deletedBy = actor?.id || null;
    await target.save();

    emitPartyAudit({
      actor,
      actionCategory: 'PARTY_DELETE',
      targetEntity: 'Party',
      targetId: String(target._id),
      summary: `Deleted supplier Party "${target.name}"`,
    });
    return { id: String(target._id), name: target.name };
  }

  async function listDepartments({ search = '' } = {}) {
    const query = { isDeleted: false };
    if (search.trim()) {
      query.name = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    const docs = await DepartmentModel.find(query).sort({ name: 1 });
    return docs.map(toDepartmentDto);
  }

  async function getDepartmentById(id) {
    const doc = await DepartmentModel.findOne({ _id: id, isDeleted: false });
    return toDepartmentDto(doc);
  }

  async function createDepartment(payload, actor) {
    const name = payload.name.trim();
    const nameNormalized = name.toLowerCase();
    const existing = await DepartmentModel.findOne({ nameNormalized });

    if (existing && !existing.isDeleted) {
      throw duplicateDepartment();
    }

    let doc;
    if (existing && existing.isDeleted) {
      existing.name = name;
      existing.nameNormalized = nameNormalized;
      existing.isDeleted = false;
      existing.deletedAt = null;
      existing.deletedBy = null;
      await existing.save();
      doc = existing;
    } else {
      doc = await DepartmentModel.create({ name, nameNormalized });
    }

    const dto = toDepartmentDto(doc);
    emitPartyAudit({
      actor,
      actionCategory: 'DEPARTMENT_CREATE',
      targetEntity: 'Department',
      targetId: dto.id,
      summary: `Created Department "${dto.name}"`,
    });
    return dto;
  }

  async function updateDepartment(id, updates, actor) {
    const target = await DepartmentModel.findOne({ _id: id, isDeleted: false });
    if (!target) throw departmentNotFound();

    const name = updates.name.trim();
    const nameNormalized = name.toLowerCase();
    const dup = await DepartmentModel.findOne({ nameNormalized, _id: { $ne: target._id } });
    if (dup && !dup.isDeleted) {
      throw duplicateDepartment();
    }

    target.name = name;
    target.nameNormalized = nameNormalized;
    await target.save();

    const dto = toDepartmentDto(target);
    emitPartyAudit({
      actor,
      actionCategory: 'DEPARTMENT_UPDATE',
      targetEntity: 'Department',
      targetId: dto.id,
      summary: `Renamed Department to "${dto.name}"`,
    });
    return dto;
  }

  async function deleteDepartment(id, actor) {
    const target = await DepartmentModel.findOne({ _id: id, isDeleted: false });
    if (!target) throw departmentNotFound();

    for (const checkRef of deptRefCheckers) {
      const inUse = await checkRef(String(target._id));
      if (inUse) {
        throw referencedEntityBlocked(
          `Cannot delete Department "${target.name}" because it is referenced by existing items or bills.`
        );
      }
    }

    target.isDeleted = true;
    target.deletedAt = new Date();
    target.deletedBy = actor?.id || null;
    await target.save();

    emitPartyAudit({
      actor,
      actionCategory: 'DEPARTMENT_DELETE',
      targetEntity: 'Department',
      targetId: String(target._id),
      summary: `Deleted Department "${target.name}"`,
    });
    return { id: String(target._id), name: target.name };
  }

  return {
    registerPartyReferenceChecker,
    registerDepartmentReferenceChecker,
    listParties,
    getPartyById,
    createParty,
    updateParty,
    deleteParty,
    listDepartments,
    getDepartmentById,
    createDepartment,
    updateDepartment,
    deleteDepartment,
  };
}

const partiesService = createPartiesService();
export default partiesService;
