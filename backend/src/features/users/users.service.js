import bcrypt from 'bcryptjs';
import {
  duplicateUsername,
  lockoutBlocked,
  permissionTargetInvalid,
  userNotFound,
} from './users.errors.js';
import { emitUserAudit } from './users.events.js';
import User, { ADMIN_FULL_PERMISSIONS, DEFAULT_STAFF_PERMISSIONS } from './users.model.js';

const SALT_ROUNDS = 10;

/**
 * Normalizes a Mongoose user document or plain object into a safe public DTO (never exposes passwordHash).
 */
export function toPublicUser(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const effectivePermissions =
    plain.role === 'Admin'
      ? { ...ADMIN_FULL_PERMISSIONS }
      : { ...DEFAULT_STAFF_PERMISSIONS, ...(plain.permissions || {}) };

  return {
    id: String(plain._id),
    username: plain.username,
    role: plain.role,
    isActive: Boolean(plain.isActive),
    permissions: effectivePermissions,
    lastLoginAt: plain.lastLoginAt || null,
    createdAt: plain.createdAt || null,
    updatedAt: plain.updatedAt || null,
  };
}

/**
 * Factory creating the users service (accepts optional model override for isolated unit tests).
 */
export function createUsersService(UserModel = User) {
  async function countUsers() {
    return UserModel.countDocuments({});
  }

  async function findById(id) {
    const user = await UserModel.findById(id);
    return toPublicUser(user);
  }

  async function findByUsernameWithPassword(username) {
    const normalized = String(username || '').trim().toLowerCase();
    return UserModel.findOne({ usernameNormalized: normalized }).select('+passwordHash');
  }

  async function verifyPassword(plainPassword, passwordHash) {
    return bcrypt.compare(plainPassword, passwordHash);
  }

  async function recordLogin(userId) {
    await UserModel.findByIdAndUpdate(userId, { $set: { lastLoginAt: new Date() } });
  }

  /**
   * Creates the very first Admin account when zero users exist (FR-01).
   */
  async function createInitialAdmin({ username, password }) {
    const existingCount = await UserModel.countDocuments({});
    if (existingCount > 0) {
      throw lockoutBlocked('Initial Admin setup is locked because a user account already exists');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const created = await UserModel.create({
      username: username.trim(),
      usernameNormalized: username.trim().toLowerCase(),
      passwordHash,
      role: 'Admin',
      isActive: true,
      permissions: { ...ADMIN_FULL_PERMISSIONS },
    });

    const dto = toPublicUser(created);
    emitUserAudit({
      actorUserId: dto.id,
      actorUsername: dto.username,
      actionCategory: 'USER_INITIAL_SETUP',
      targetId: dto.id,
      summary: `Initial Admin account "${dto.username}" created`,
    });
    return dto;
  }

  async function listUsers() {
    const users = await UserModel.find({}).sort({ createdAt: 1 });
    return users.map(toPublicUser);
  }

  async function createUser({ username, password, role = 'User' }, actor) {
    const trimmed = username.trim();
    const normalized = trimmed.toLowerCase();
    const existing = await UserModel.findOne({ usernameNormalized: normalized });
    if (existing) {
      throw duplicateUsername();
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const created = await UserModel.create({
      username: trimmed,
      usernameNormalized: normalized,
      passwordHash,
      role,
      isActive: true,
      permissions:
        role === 'Admin' ? { ...ADMIN_FULL_PERMISSIONS } : { ...DEFAULT_STAFF_PERMISSIONS },
    });

    const dto = toPublicUser(created);
    emitUserAudit({
      actorUserId: actor?.id,
      actorUsername: actor?.username,
      actionCategory: 'USER_CREATE',
      targetId: dto.id,
      summary: `Created ${dto.role} account "${dto.username}"`,
      metadata: { role: dto.role },
    });
    return dto;
  }

  async function updateUser(targetId, updates, actor) {
    const target = await UserModel.findById(targetId);
    if (!target) {
      throw userNotFound();
    }

    if (updates.username !== undefined) {
      const normalized = updates.username.trim().toLowerCase();
      const duplicate = await UserModel.findOne({
        usernameNormalized: normalized,
        _id: { $ne: target._id },
      });
      if (duplicate) {
        throw duplicateUsername();
      }
      target.username = updates.username.trim();
      target.usernameNormalized = normalized;
    }

    if (updates.isActive === false && target.isActive) {
      if (actor && String(actor.id) === String(target._id)) {
        throw lockoutBlocked('You cannot deactivate your currently signed-in account');
      }
      const activeCount = await UserModel.countDocuments({ isActive: true });
      if (activeCount <= 1) {
        throw lockoutBlocked('Cannot deactivate the last active user account');
      }
    }

    if (updates.role === 'User' && target.role === 'Admin') {
      if (actor && String(actor.id) === String(target._id)) {
        throw lockoutBlocked('You cannot demote your currently signed-in Admin account');
      }
      const activeAdminCount = await UserModel.countDocuments({ role: 'Admin', isActive: true });
      if (activeAdminCount <= 1 && target.isActive) {
        throw lockoutBlocked('Cannot demote the last active Admin account');
      }
    }

    const previousRole = target.role;
    if (updates.role !== undefined) {
      target.role = updates.role;
      if (updates.role === 'Admin') {
        target.permissions = { ...ADMIN_FULL_PERMISSIONS };
      } else if (previousRole === 'Admin') {
        target.permissions = { ...DEFAULT_STAFF_PERMISSIONS };
      }
    }
    if (updates.isActive !== undefined) {
      target.isActive = updates.isActive;
    }

    await target.save();
    const dto = toPublicUser(target);

    emitUserAudit({
      actorUserId: actor?.id,
      actorUsername: actor?.username,
      actionCategory: updates.role !== undefined && updates.role !== previousRole
        ? 'USER_ROLE_CHANGE'
        : 'USER_UPDATE',
      targetId: dto.id,
      summary: `Updated user "${dto.username}" (${dto.role}, ${dto.isActive ? 'Active' : 'Inactive'})`,
      metadata: updates,
    });

    return dto;
  }

  async function resetPassword(targetId, { password }, actor) {
    const target = await UserModel.findById(targetId);
    if (!target) {
      throw userNotFound();
    }

    target.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    await target.save();

    emitUserAudit({
      actorUserId: actor?.id,
      actorUsername: actor?.username,
      actionCategory: 'USER_PASSWORD_RESET',
      targetId: String(target._id),
      summary: `Reset password for "${target.username}"`,
    });

    return toPublicUser(target);
  }

  async function deleteUser(targetId, actor) {
    const target = await UserModel.findById(targetId);
    if (!target) {
      throw userNotFound();
    }

    if (actor && String(actor.id) === String(target._id)) {
      throw lockoutBlocked('You cannot delete your currently signed-in account');
    }

    const totalUsers = await UserModel.countDocuments({});
    if (totalUsers <= 1) {
      throw lockoutBlocked('Cannot delete the last remaining user account');
    }

    if (target.isActive) {
      const activeCount = await UserModel.countDocuments({ isActive: true });
      if (activeCount <= 1) {
        throw lockoutBlocked('Cannot delete the last active user account');
      }
    }

    await UserModel.deleteOne({ _id: target._id });

    emitUserAudit({
      actorUserId: actor?.id,
      actorUsername: actor?.username,
      actionCategory: 'USER_DELETE',
      targetId: String(target._id),
      summary: `Deleted user "${target.username}" (${target.role})`,
    });

    return { id: String(target._id), username: target.username };
  }

  async function updatePermissions(targetId, permissionsPatch, actor) {
    const target = await UserModel.findById(targetId);
    if (!target) {
      throw userNotFound();
    }
    if (target.role !== 'User') {
      throw permissionTargetInvalid();
    }

    target.permissions = {
      ...DEFAULT_STAFF_PERMISSIONS,
      ...(typeof target.permissions?.toObject === 'function'
        ? target.permissions.toObject()
        : target.permissions || {}),
      ...permissionsPatch,
    };
    await target.save();

    const dto = toPublicUser(target);
    emitUserAudit({
      actorUserId: actor?.id,
      actorUsername: actor?.username,
      actionCategory: 'USER_PERMISSIONS_UPDATE',
      targetId: dto.id,
      summary: `Updated granular permissions for Staff "${dto.username}"`,
      metadata: permissionsPatch,
    });
    return dto;
  }

  return {
    countUsers,
    findById,
    findByUsernameWithPassword,
    verifyPassword,
    recordLogin,
    createInitialAdmin,
    listUsers,
    createUser,
    updateUser,
    resetPassword,
    deleteUser,
    updatePermissions,
  };
}

const usersService = createUsersService();
export default usersService;
