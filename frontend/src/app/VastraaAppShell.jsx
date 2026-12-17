import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { CommandPalette } from './CommandPalette.jsx';
import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';

export function VastraaAppShell({ receiptDialog = null }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setSidebarOpen(false);
    window.scrollTo?.(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((current) => !current);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-ink focus:px-4 focus:py-2.5 focus:text-[13px] focus:font-bold focus:text-white dark:focus:bg-brand-600"
      >
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-line lg:block">
        <Sidebar />
      </aside>

      <Dialog open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <DialogContent
          showCloseButton={false}
          aria-describedby={undefined}
          className="sheet-left left-0 top-0 h-dvh w-[286px] max-w-[86vw] translate-x-0 translate-y-0 gap-0 overflow-hidden rounded-none rounded-r-2xl border-0 p-0 shadow-2xl"
        >
          <DialogTitle className="sr-only">Navigation menu</DialogTitle>
          <Sidebar
            showClose
            onClose={() => setSidebarOpen(false)}
            onNavigate={() => setSidebarOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <div className="flex min-h-dvh flex-col lg:pl-[264px]">
        <Topbar onOpenSidebar={() => setSidebarOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1640px] flex-1 px-4 pb-10 pt-5 focus:outline-none sm:px-6 lg:px-7 lg:pt-7 xl:px-9"
        >
          <Outlet />
        </main>
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
      {receiptDialog}
    </div>
  );
}
