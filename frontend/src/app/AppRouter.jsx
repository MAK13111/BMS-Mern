import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { PageHeader } from '@/shared/components/page-header';
import { Skeleton } from '@/shared/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { GuestOnlyRoute, ProtectedRoute, RequireNavAccess } from './guards.jsx';
import { VastraaAppShell } from './VastraaAppShell.jsx';

const DashboardPage = lazy(() =>
  import('@/features/dashboard').then((m) => ({ default: m.DashboardPage }))
);
const UserManagementPage = lazy(() =>
  import('@/features/users').then((m) => ({ default: m.UserManagementPage }))
);
const StaffPermissionsPage = lazy(() =>
  import('@/features/users').then((m) => ({ default: m.StaffPermissionsPage }))
);
const AuditLogPage = lazy(() =>
  import('@/features/audit').then((m) => ({ default: m.AuditLogPage }))
);
const PartiesPage = lazy(() =>
  import('@/features/parties').then((m) => ({ default: m.PartiesPage }))
);
const DepartmentsPage = lazy(() =>
  import('@/features/parties').then((m) => ({ default: m.DepartmentsPage }))
);
const CustomersPage = lazy(() =>
  import('@/features/customers').then((m) => ({ default: m.CustomersPage }))
);
const NewPurchasePage = lazy(() =>
  import('@/features/purchases').then((m) => ({ default: m.NewPurchasePage }))
);
const PurchaseBillsPage = lazy(() =>
  import('@/features/purchases').then((m) => ({ default: m.PurchaseBillsPage }))
);
const BarcodeLabelsPage = lazy(() =>
  import('@/features/purchases').then((m) => ({ default: m.BarcodeLabelsPage }))
);
const PurchaseReturnPage = lazy(() =>
  import('@/features/returns').then((m) => ({ default: m.PurchaseReturnPage }))
);
const SalesReturnPage = lazy(() =>
  import('@/features/returns').then((m) => ({ default: m.SalesReturnPage }))
);
const NewSalePage = lazy(() =>
  import('@/features/sales').then((m) => ({ default: m.NewSalePage }))
);
const SaleBillsPage = lazy(() =>
  import('@/features/sales').then((m) => ({ default: m.SaleBillsPage }))
);
const ReplacePage = lazy(() =>
  import('@/features/exchanges').then((m) => ({ default: m.ReplacePage }))
);
const PurchaseBorrowPage = lazy(() =>
  import('@/features/borrow').then((m) => ({ default: m.PurchaseBorrowPage }))
);
const SaleBorrowPage = lazy(() =>
  import('@/features/borrow').then((m) => ({ default: m.SaleBorrowPage }))
);
const ItemsListPage = lazy(() =>
  import('@/features/inventory').then((m) => ({ default: m.ItemsListPage }))
);
const StockValuationPage = lazy(() =>
  import('@/features/inventory').then((m) => ({ default: m.StockValuationPage }))
);
const OldDataStockPage = lazy(() =>
  import('@/features/inventory').then((m) => ({ default: m.OldDataStockPage }))
);
const AnalyticsReportPage = lazy(() =>
  import('@/features/reports').then((m) => ({ default: m.AnalyticsReportPage }))
);
const MonthlyReportPage = lazy(() =>
  import('@/features/reports').then((m) => ({ default: m.MonthlyReportPage }))
);
const ProfitReportPage = lazy(() =>
  import('@/features/reports').then((m) => ({ default: m.ProfitReportPage }))
);
const LedgersPage = lazy(() =>
  import('@/features/accounting').then((m) => ({ default: m.LedgersPage }))
);
const VouchersPage = lazy(() =>
  import('@/features/accounting').then((m) => ({ default: m.VouchersPage }))
);
const DayBookPage = lazy(() =>
  import('@/features/accounting').then((m) => ({ default: m.DayBookPage }))
);
const LedgerStatementPage = lazy(() =>
  import('@/features/accounting').then((m) => ({ default: m.LedgerStatementPage }))
);
const TrialBalancePage = lazy(() =>
  import('@/features/accounting').then((m) => ({ default: m.TrialBalancePage }))
);
const BalanceSheetPage = lazy(() =>
  import('@/features/accounting').then((m) => ({ default: m.BalanceSheetPage }))
);
const ProfitLossPage = lazy(() =>
  import('@/features/accounting').then((m) => ({ default: m.ProfitLossPage }))
);
const ShopSettingsPage = lazy(() =>
  import('@/features/settings').then((m) => ({ default: m.ShopSettingsPage }))
);
const PrinterSettingsPage = lazy(() =>
  import('@/features/settings').then((m) => ({ default: m.PrinterSettingsPage }))
);
const ImportOldDataPage = lazy(() =>
  import('@/features/settings').then((m) => ({ default: m.ImportOldDataPage }))
);
const BarcodeCounterPage = lazy(() =>
  import('@/features/settings').then((m) => ({ default: m.BarcodeCounterPage }))
);
const BackupPage = lazy(() =>
  import('@/features/backup').then((m) => ({ default: m.BackupPage }))
);

function RouteSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-32 w-full rounded-2xl" />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}

function PartiesWorkspace({ isAdmin }) {
  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Directory"
        title="Parties and Customers"
        description="Manage wholesale suppliers and customer contact history with outstanding credit tracking."
      />
      <section className="card-surface p-5">
        <Tabs defaultValue="suppliers">
          <TabsList>
            <TabsTrigger value="suppliers">Suppliers (Parties)</TabsTrigger>
            <TabsTrigger value="customers">Customers</TabsTrigger>
          </TabsList>
          <TabsContent value="suppliers">
            <PartiesPage isAdmin={isAdmin} />
          </TabsContent>
          <TabsContent value="customers">
            <CustomersPage />
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}

function UsersWorkspace({ currentUserId, defaultTab = 'users' }) {
  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Admin · Access Control"
        title="Users and Permissions"
        description="Manage Staff and Admin logins, activate or deactivate accounts, and configure per-staff permissions."
      />
      <section className="card-surface p-5">
        <Tabs defaultValue={defaultTab}>
          <TabsList>
            <TabsTrigger value="users">User Accounts</TabsTrigger>
            <TabsTrigger value="permissions">Staff Permissions</TabsTrigger>
          </TabsList>
          <TabsContent value="users">
            <UserManagementPage currentUserId={currentUserId} />
          </TabsContent>
          <TabsContent value="permissions">
            <StaffPermissionsPage />
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}

function MissingRoute() {
  return (
    <div className="page-enter card-surface mx-auto mt-8 max-w-[560px]">
      <div className="flex flex-col items-center px-6 py-14 text-center">
        <p className="font-display text-[46px] font-extrabold leading-none tracking-[-0.05em] text-brand-700">
          404
        </p>
        <h1 className="mt-3 font-display text-[22px] font-bold tracking-[-0.03em] text-ink">
          This screen doesn&apos;t exist
        </h1>
        <p className="mt-2 max-w-[380px] text-[13px] leading-relaxed text-muted">
          The address may be mistyped or moved. Use the sidebar, press ⌘K to jump, or return to the Dashboard.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-4 text-[13px] font-semibold text-white hover:bg-brand-700"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

function InnerRoutes() {
  const { user, isAdmin, permissions } = useAuth();
  const canViewCost = Boolean(permissions?.canViewPurchasePrices);
  const canEditSales = Boolean(permissions?.canEditSaleBills);
  const currentUserId = user?.id || user?._id || '';

  return (
    <Suspense fallback={<RouteSkeleton />}>
      <Routes>
        <Route path="/login" element={<GuestOnlyRoute />} />
        <Route path="/setup" element={<GuestOnlyRoute />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<VastraaAppShell />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />

            {/* Purchases */}
            <Route path="/purchases/new" element={<NewPurchasePage isAdmin={isAdmin} />} />
            <Route path="/purchases/bills" element={<PurchaseBillsPage isAdmin={isAdmin} />} />
            <Route path="/purchases/returns" element={<PurchaseReturnPage />} />
            <Route
              path="/purchases/return-bills"
              element={<PurchaseReturnPage forcedTab="history" hideTabs />}
            />
            <Route path="/purchases/barcode-labels" element={<BarcodeLabelsPage />} />
            <Route path="/purchases/borrow" element={<PurchaseBorrowPage />} />

            {/* Sales */}
            <Route path="/sales/new" element={<NewSalePage canViewCostPrice={canViewCost} />} />
            <Route
              path="/sales/bills"
              element={<SaleBillsPage isAdmin={isAdmin} canEditSaleBills={canEditSales} />}
            />
            <Route path="/sales/exchanges" element={<ReplacePage />} />
            <Route path="/sales/replace" element={<ReplacePage />} />
            <Route path="/sales/returns" element={<SalesReturnPage />} />
            <Route
              path="/sales/return-bills"
              element={<SalesReturnPage forcedTab="history" hideTabs />}
            />
            <Route path="/sales/borrow" element={<SaleBorrowPage />} />

            {/* Parties & Customers */}
            <Route path="/parties" element={<PartiesWorkspace isAdmin={isAdmin} />} />
            <Route path="/customers" element={<CustomersPage />} />

            {/* Department */}
            <Route path="/inventory/departments" element={<DepartmentsPage isAdmin={isAdmin} />} />
            <Route path="/departments" element={<DepartmentsPage isAdmin={isAdmin} />} />

            {/* Inventory */}
            <Route path="/inventory" element={<Navigate to="/inventory/items" replace />} />
            <Route path="/inventory/items" element={<ItemsListPage />} />
            <Route path="/inventory/valuation" element={<StockValuationPage />} />
            <Route path="/inventory/old-data" element={<OldDataStockPage />} />

            {/* Reports */}
            <Route path="/reports" element={<Navigate to="/reports/analytics" replace />} />
            <Route path="/reports/analytics" element={<AnalyticsReportPage />} />
            <Route path="/reports/monthly" element={<MonthlyReportPage />} />
            <Route
              path="/reports/profit"
              element={
                <RequireNavAccess statements area="Profit Report">
                  <ProfitReportPage />
                </RequireNavAccess>
              }
            />

            {/* Tally Accounting */}
            <Route path="/accounting" element={<Navigate to="/accounting/ledgers" replace />} />
            <Route path="/accounting/ledgers" element={<LedgersPage />} />
            <Route path="/accounting/vouchers" element={<VouchersPage />} />
            <Route path="/accounting/day-book" element={<DayBookPage />} />
            <Route path="/accounting/ledger-statement" element={<LedgerStatementPage />} />
            <Route path="/accounting/trial-balance" element={<TrialBalancePage />} />
            <Route
              path="/accounting/balance-sheet"
              element={
                <RequireNavAccess statements area="Balance Sheet">
                  <BalanceSheetPage />
                </RequireNavAccess>
              }
            />
            <Route
              path="/accounting/profit-loss"
              element={
                <RequireNavAccess statements area="Profit and Loss">
                  <ProfitLossPage />
                </RequireNavAccess>
              }
            />

            {/* Settings (Admin only) */}
            <Route
              path="/settings"
              element={
                <RequireNavAccess adminOnly area="Settings">
                  <ShopSettingsPage />
                </RequireNavAccess>
              }
            />
            <Route
              path="/settings/shop"
              element={
                <RequireNavAccess adminOnly area="Shop Info">
                  <ShopSettingsPage />
                </RequireNavAccess>
              }
            />
            <Route
              path="/settings/printer"
              element={
                <RequireNavAccess adminOnly area="Receipt Printer">
                  <PrinterSettingsPage />
                </RequireNavAccess>
              }
            />

            {/* Admin (Admin only) */}
            <Route
              path="/admin/users"
              element={
                <RequireNavAccess adminOnly area="Users and Permissions">
                  <UsersWorkspace currentUserId={currentUserId} defaultTab="users" />
                </RequireNavAccess>
              }
            />
            <Route
              path="/admin/permissions"
              element={
                <RequireNavAccess adminOnly area="Staff Permissions">
                  <UsersWorkspace currentUserId={currentUserId} defaultTab="permissions" />
                </RequireNavAccess>
              }
            />
            <Route
              path="/admin/audit-log"
              element={
                <RequireNavAccess adminOnly area="Audit Log">
                  <AuditLogPage />
                </RequireNavAccess>
              }
            />
            <Route
              path="/admin/backup"
              element={
                <RequireNavAccess adminOnly area="Backup and Restore">
                  <BackupPage />
                </RequireNavAccess>
              }
            />
            <Route
              path="/admin/import"
              element={
                <RequireNavAccess adminOnly area="Import Old Data">
                  <ImportOldDataPage />
                </RequireNavAccess>
              }
            />
            <Route
              path="/admin/barcode-counter"
              element={
                <RequireNavAccess adminOnly area="Barcode Counter">
                  <BarcodeCounterPage />
                </RequireNavAccess>
              }
            />

            <Route path="*" element={<MissingRoute />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

/**
 * Root router connecting all BMS modules with role-based route protection.
 */
function AppRouter({ initialEntries = null }) {
  if (initialEntries) {
    return (
      <MemoryRouter initialEntries={initialEntries}>
        <InnerRoutes />
      </MemoryRouter>
    );
  }
  return (
    <BrowserRouter>
      <InnerRoutes />
    </BrowserRouter>
  );
}

export default AppRouter;
