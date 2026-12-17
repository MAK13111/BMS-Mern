/**
 * Wraps an async Express route/middleware function and forwards rejections to next().
 * @param {Function} fn Async Express handler (req, res, next) => Promise
 * @returns {Function} Wrapped Express handler
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export default asyncHandler;
