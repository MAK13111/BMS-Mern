import logger from './logger.js';

/**
 * Mounts each feature router inside an isolated try/catch block.
 * If a feature fails to initialize, logs the error and mounts a 503 fallback route.
 * @param {import('express').Express} app
 * @param {Array<{ name: string, basePath: string, loadRouter: Function }>} features
 */
export async function loadFeatures(app, features = []) {
  for (const feature of features) {
    try {
      const router = await feature.loadRouter();
      app.use(feature.basePath, router);
      logger.info(`Feature mounted: ${feature.name} at ${feature.basePath}`);
    } catch (error) {
      logger.error(`Failed to mount feature "${feature.name}"`, { message: error.message });
      app.use(feature.basePath, (_req, res) => {
        res.status(503).json({
          success: false,
          code: 'FEATURE_UNAVAILABLE',
          message: `${feature.name} feature is temporarily unavailable`,
        });
      });
    }
  }
}

export default loadFeatures;
