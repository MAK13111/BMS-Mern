import mongoose from 'mongoose';

/**
 * Runs work inside a MongoDB transaction when connected to a replica set (Atlas),
 * falling back to direct execution when running standalone/in-memory unit tests.
 * @param {(session: import('mongoose').ClientSession | null) => Promise<T>} work
 * @returns {Promise<T>}
 */
export async function runInTransaction(work) {
  if (mongoose.connection.readyState !== 1) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const msg = String(error?.message || '');
    if (
      msg.includes('Transaction numbers are only allowed') ||
      msg.includes('does not support transactions')
    ) {
      return work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export default runInTransaction;
