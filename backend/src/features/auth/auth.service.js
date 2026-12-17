import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { usersService as defaultUsersService } from '../users/index.js';
import { accountDeactivated, invalidCredentials } from './auth.errors.js';
import { emitAuthAudit } from './auth.events.js';

function signSessionToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: '12h' }
  );
}

/**
 * Factory creating the auth service (accepts optional usersService for isolated tests).
 */
export function createAuthService(usersSvc = defaultUsersService) {
  async function getSetupStatus() {
    const count = await usersSvc.countUsers();
    return { setupRequired: count === 0 };
  }

  async function setupInitialAdmin({ username, password }) {
    const admin = await usersSvc.createInitialAdmin({ username, password });
    const token = signSessionToken(admin);
    return { token, user: admin };
  }

  async function login({ username, password }) {
    const userDoc = await usersSvc.findByUsernameWithPassword(username);
    if (!userDoc) {
      throw invalidCredentials();
    }

    const valid = await usersSvc.verifyPassword(password, userDoc.passwordHash);
    if (!valid) {
      throw invalidCredentials();
    }

    if (!userDoc.isActive) {
      throw accountDeactivated();
    }

    await usersSvc.recordLogin(userDoc._id);
    const user = await usersSvc.findById(userDoc._id);
    const token = signSessionToken(user);

    emitAuthAudit({
      actorUserId: user.id,
      actorUsername: user.username,
      actionCategory: 'AUTH_LOGIN',
      summary: `User "${user.username}" (${user.role}) signed in`,
    });

    return { token, user };
  }

  async function logout(actor) {
    if (actor) {
      emitAuthAudit({
        actorUserId: actor.id,
        actorUsername: actor.username,
        actionCategory: 'AUTH_LOGOUT',
        summary: `User "${actor.username}" signed out`,
      });
    }
    return { loggedOut: true };
  }

  async function getCurrentUser(userId) {
    return usersSvc.findById(userId);
  }

  return {
    getSetupStatus,
    setupInitialAdmin,
    login,
    logout,
    getCurrentUser,
  };
}

const authService = createAuthService();
export default authService;
