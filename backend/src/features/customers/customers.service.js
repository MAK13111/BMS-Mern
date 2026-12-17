import { customerNotFound, duplicateCustomerPhone } from './customers.errors.js';
import { emitCustomerAudit } from './customers.events.js';
import Customer from './customers.model.js';

function toCustomerDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id),
    name: plain.name,
    phone: plain.phone || '',
    outstandingCreditPaise: plain.outstandingCreditPaise || 0,
    createdAt: plain.createdAt || null,
    updatedAt: plain.updatedAt || null,
  };
}

/**
 * Factory creating customers service (FR-26).
 */
export function createCustomersService(CustomerModel = Customer) {
  const historyProviders = {
    sales: null,
    returns: null,
    exchanges: null,
  };

  function registerHistoryProvider(type, fn) {
    if (type in historyProviders) {
      historyProviders[type] = fn;
    }
  }

  async function listCustomers({ search = '', page = 1, limit = 50 } = {}) {
    const query = {};
    if (search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { phone: regex }];
    }
    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      CustomerModel.find(query).sort({ updatedAt: -1, name: 1 }).skip(skip).limit(limit),
      CustomerModel.countDocuments(query),
    ]);
    return { items: docs.map(toCustomerDto), pagination: { page, limit, total } };
  }

  async function getCustomerById(id) {
    const doc = await CustomerModel.findById(id);
    if (!doc) throw customerNotFound();
    return toCustomerDto(doc);
  }

  async function getCustomerHistory(id) {
    const customer = await getCustomerById(id);
    const [saleBills, returnBills, exchangeBills] = await Promise.all([
      historyProviders.sales ? historyProviders.sales(id) : [],
      historyProviders.returns ? historyProviders.returns(id) : [],
      historyProviders.exchanges ? historyProviders.exchanges(id) : [],
    ]);
    return {
      customer,
      saleBills,
      returnBills,
      exchangeBills,
    };
  }

  async function createCustomer({ name, phone = '' }, actor) {
    const cleanPhone = phone.trim();
    if (cleanPhone) {
      const existing = await CustomerModel.findOne({ phone: cleanPhone });
      if (existing) throw duplicateCustomerPhone();
    }

    const created = await CustomerModel.create({
      name: name.trim(),
      phone: cleanPhone,
      outstandingCreditPaise: 0,
    });
    const dto = toCustomerDto(created);
    emitCustomerAudit({
      actor,
      actionCategory: 'CUSTOMER_CREATE',
      targetId: dto.id,
      summary: `Created customer "${dto.name}"`,
    });
    return dto;
  }

  /**
   * Finds an existing customer by phone (if provided) or creates one inside a transaction.
   */
  async function findOrCreateForTransaction({ name, phone = '', session = null }) {
    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();
    if (!cleanName && !cleanPhone) return null;

    if (cleanPhone) {
      const existing = await CustomerModel.findOne(
        { phone: cleanPhone },
        null,
        session ? { session } : undefined
      );
      if (existing) {
        if (cleanName && existing.name !== cleanName) {
          existing.name = cleanName;
          await existing.save(session ? { session } : undefined);
        }
        return toCustomerDto(existing);
      }
    }

    const createdArr = await CustomerModel.create(
      [
        {
          name: cleanName || cleanPhone,
          phone: cleanPhone,
          outstandingCreditPaise: 0,
        },
      ],
      session ? { session } : undefined
    );
    const created = Array.isArray(createdArr) ? createdArr[0] : createdArr;
    return toCustomerDto(created);
  }

  async function adjustCreditBalance(customerId, deltaPaise, session = null) {
    if (!customerId || !deltaPaise) return null;
    const customer = await CustomerModel.findById(
      customerId,
      null,
      session ? { session } : undefined
    );
    if (!customer) return null;
    customer.outstandingCreditPaise = Math.max(
      0,
      (customer.outstandingCreditPaise || 0) + deltaPaise
    );
    await customer.save(session ? { session } : undefined);
    return toCustomerDto(customer);
  }

  async function updateCustomer(id, updates, actor) {
    const target = await CustomerModel.findById(id);
    if (!target) throw customerNotFound();

    if (updates.phone !== undefined) {
      const cleanPhone = updates.phone.trim();
      if (cleanPhone) {
        const dup = await CustomerModel.findOne({ phone: cleanPhone, _id: { $ne: target._id } });
        if (dup) throw duplicateCustomerPhone();
      }
      target.phone = cleanPhone;
    }
    if (updates.name !== undefined) {
      target.name = updates.name.trim();
    }

    await target.save();
    const dto = toCustomerDto(target);
    emitCustomerAudit({
      actor,
      actionCategory: 'CUSTOMER_UPDATE',
      targetId: dto.id,
      summary: `Updated customer "${dto.name}"`,
    });
    return dto;
  }

  return {
    registerHistoryProvider,
    listCustomers,
    getCustomerById,
    getCustomerHistory,
    createCustomer,
    findOrCreateForTransaction,
    adjustCreditBalance,
    updateCustomer,
  };
}

const customersService = createCustomersService();
export default customersService;
