import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import env from './config/env.js';
import { errorHandler, notFoundHandler } from './core/errorHandler.js';
import loadFeatures from './core/featureLoader.js';
import { registerAuditListeners } from './features/audit/index.js';
import { registerActiveUserResolver } from './shared/middleware/auth.middleware.js';

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Builds and configures the Express application instance.
 * @returns {Promise<import('express').Express>}
 */
export async function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    const dbState = DB_STATES[mongoose.connection.readyState] || 'unknown';
    res.status(200).json({
      success: true,
      status: 'ok',
      message: 'BMS backend is running',
      database: dbState,
      timestamp: new Date().toISOString(),
    });
  });

  registerAuditListeners();

  // Register feature modules here as they are built (isolated via featureLoader)
  const features = [
    {
      name: 'users',
      basePath: '/api/users',
      loadRouter: async () => {
        const { createUsersRouter, usersService } = await import('./features/users/index.js');
        registerActiveUserResolver((userId) => usersService.findById(userId));
        return createUsersRouter();
      },
    },
    {
      name: 'auth',
      basePath: '/api/auth',
      loadRouter: async () => {
        const { createAuthRouter } = await import('./features/auth/index.js');
        return createAuthRouter();
      },
    },
    {
      name: 'audit',
      basePath: '/api/audit',
      loadRouter: async () => {
        const { createAuditRouter } = await import('./features/audit/index.js');
        return createAuditRouter();
      },
    },
    {
      name: 'parties',
      basePath: '/api/parties',
      loadRouter: async () => {
        const { createPartiesRouter } = await import('./features/parties/index.js');
        return createPartiesRouter();
      },
    },
    {
      name: 'inventory',
      basePath: '/api/inventory',
      loadRouter: async () => {
        const { createInventoryRouter, inventoryService } = await import(
          './features/inventory/index.js'
        );
        const { partiesService } = await import('./features/parties/index.js');
        partiesService.registerDepartmentReferenceChecker((deptId) =>
          inventoryService.isDepartmentReferenced(deptId)
        );
        return createInventoryRouter();
      },
    },
    {
      name: 'purchases',
      basePath: '/api/purchases',
      loadRouter: async () => {
        const { createPurchasesRouter, purchasesService } = await import(
          './features/purchases/index.js'
        );
        const { partiesService } = await import('./features/parties/index.js');
        partiesService.registerPartyReferenceChecker((partyId) =>
          purchasesService.isPartyReferenced(partyId)
        );
        return createPurchasesRouter();
      },
    },
    {
      name: 'returns',
      basePath: '/api/returns',
      loadRouter: async () => {
        const { createReturnsRouter, returnsService } = await import(
          './features/returns/index.js'
        );
        const { customersService } = await import('./features/customers/index.js');
        customersService.registerHistoryProvider('returns', (cid) =>
          returnsService.listSalesReturnsByCustomerId(cid)
        );
        return createReturnsRouter();
      },
    },
    {
      name: 'customers',
      basePath: '/api/customers',
      loadRouter: async () => {
        const { createCustomersRouter } = await import('./features/customers/index.js');
        return createCustomersRouter();
      },
    },
    {
      name: 'sales',
      basePath: '/api/sales',
      loadRouter: async () => {
        const { createSalesRouter, salesService } = await import('./features/sales/index.js');
        const { customersService } = await import('./features/customers/index.js');
        customersService.registerHistoryProvider('sales', (cid) =>
          salesService.listByCustomerId(cid)
        );
        return createSalesRouter();
      },
    },
    {
      name: 'exchanges',
      basePath: '/api/exchanges',
      loadRouter: async () => {
        const { createExchangesRouter, exchangesService } = await import(
          './features/exchanges/index.js'
        );
        const { customersService } = await import('./features/customers/index.js');
        customersService.registerHistoryProvider('exchanges', (cid) =>
          exchangesService.listByCustomerId(cid)
        );
        return createExchangesRouter();
      },
    },
    {
      name: 'borrow',
      basePath: '/api/borrow',
      loadRouter: async () => {
        const { createBorrowRouter, borrowService, registerBorrowEventListeners } = await import(
          './features/borrow/index.js'
        );
        const { purchasesService } = await import('./features/purchases/index.js');
        const { salesService } = await import('./features/sales/index.js');
        borrowService.registerCreditBillProviders({
          getPurchaseBills: (opts) => purchasesService.listRawForAnalytics(opts),
          getSaleBills: (opts) => salesService.listRawForAnalytics(opts),
        });
        registerBorrowEventListeners(borrowService);
        return createBorrowRouter();
      },
    },
    {
      name: 'dashboard',
      basePath: '/api/dashboard',
      loadRouter: async () => {
        const { createDashboardRouter, dashboardService } = await import(
          './features/dashboard/index.js'
        );
        const { salesService } = await import('./features/sales/index.js');
        const { purchasesService } = await import('./features/purchases/index.js');
        const { inventoryService } = await import('./features/inventory/index.js');
        const { borrowService } = await import('./features/borrow/index.js');
        const { auditService } = await import('./features/audit/index.js');
        dashboardService.registerProviders({
          getSales: (opts) => salesService.listRawForAnalytics(opts),
          getPurchases: (opts) => purchasesService.listRawForAnalytics(opts),
          getInventorySummary: (actor) => inventoryService.getValuationSummary(actor),
          getBorrowSummary: () => borrowService.getDashboardSummary(),
          getAuditRecent: (limit) => auditService.listRecent(limit),
        });
        return createDashboardRouter();
      },
    },
    {
      name: 'reports',
      basePath: '/api/reports',
      loadRouter: async () => {
        const { createReportsRouter, reportsService } = await import(
          './features/reports/index.js'
        );
        const { purchasesService } = await import('./features/purchases/index.js');
        const { salesService } = await import('./features/sales/index.js');
        const { exchangesService } = await import('./features/exchanges/index.js');
        reportsService.registerProviders({
          getPurchases: (opts) => purchasesService.listRawForAnalytics(opts),
          getSales: (opts) => salesService.listRawForAnalytics(opts),
          getExchanges: (opts) => exchangesService.listRawForAnalytics(opts),
        });
        return createReportsRouter();
      },
    },
    {
      name: 'accounting',
      basePath: '/api/accounting',
      loadRouter: async () => {
        const {
          createAccountingRouter,
          accountingService,
          registerAccountingEventListeners,
        } = await import('./features/accounting/index.js');
        const { inventoryService } = await import('./features/inventory/index.js');
        accountingService.registerStockValueProvider(async () => {
          const val = await inventoryService.getValuationSummary(null);
          return val.totalCostValuePaise || 0;
        });
        registerAccountingEventListeners(accountingService);
        return createAccountingRouter();
      },
    },
    {
      name: 'settings',
      basePath: '/api/settings',
      loadRouter: async () => {
        const { createSettingsRouter, settingsService } = await import(
          './features/settings/index.js'
        );
        const { inventoryService } = await import('./features/inventory/index.js');
        settingsService.registerBarcodeProvider({
          getCounter: () => inventoryService.getBarcodeCounter(),
          updateCounter: (opts) => inventoryService.updateBarcodeCounter(opts),
        });
        return createSettingsRouter();
      },
    },
    {
      name: 'backup',
      basePath: '/api/backup',
      loadRouter: async () => {
        const { createBackupRouter, backupService } = await import('./features/backup/index.js');
        const { inventoryService } = await import('./features/inventory/index.js');
        backupService.registerOldDataImporter((opts) => inventoryService.importOldDataRows(opts));
        return createBackupRouter();
      },
    },
  ];
  await loadFeatures(app, features);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
