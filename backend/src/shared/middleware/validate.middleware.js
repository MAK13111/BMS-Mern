import AppError from '../../core/AppError.js';

/**
 * Validates req[target] using a Zod schema at the feature boundary.
 * Stores parsed data on req.validated[target] (and assigns req[target] when writable, e.g. body/params).
 * @param {import('zod').ZodTypeAny} schema
 * @param {'body' | 'query' | 'params'} target
 */
export function validate(schema, target = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const pathLabel = firstIssue?.path?.length ? `${firstIssue.path.join('.')}: ` : '';
      const message = `${pathLabel}${firstIssue?.message || 'Invalid request input'}`;
      return next(new AppError(message, 400, 'VALIDATION_ERROR'));
    }
    req.validated = { ...(req.validated || {}), [target]: result.data };
    if (target !== 'query') {
      req[target] = result.data;
    }
    return next();
  };
}

export default validate;
