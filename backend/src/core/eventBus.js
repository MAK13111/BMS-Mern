import { EventEmitter } from 'node:events';
import logger from './logger.js';

/**
 * Application-wide event bus isolating non-critical side-effect listeners.
 */
class SafeEventBus extends EventEmitter {
  /**
   * Registers a listener whose failures are caught and logged rather than crashing callers.
   * @param {string} eventName
   * @param {Function} listener
   */
  onSafe(eventName, listener) {
    this.on(eventName, async (...args) => {
      try {
        await listener(...args);
      } catch (error) {
        logger.error(`Event listener failed for "${eventName}"`, { message: error.message });
      }
    });
  }

  /**
   * Emits an event safely without throwing if listeners fail.
   * @param {string} eventName
   * @param {unknown} payload
   */
  emitSafe(eventName, payload) {
    try {
      this.emit(eventName, payload);
    } catch (error) {
      logger.error(`Event emit failed for "${eventName}"`, { message: error.message });
    }
  }
}

const eventBus = new SafeEventBus();

export default eventBus;
