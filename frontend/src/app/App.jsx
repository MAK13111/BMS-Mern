import { TooltipProvider } from '@/shared/ui/tooltip';
import { AuthProvider } from '../features/auth/index.js';
import { ToastProvider } from '../shared/index.js';
import { ThemeProvider } from '../shared/theme/ThemeProvider.jsx';
import AppRouter from './AppRouter.jsx';

/**
 * Root BMS Application composing global Theme, Tooltip, Toast, and Auth providers with AppRouter.
 */
function App({ initialEntries = null }) {
  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={250}>
        <ToastProvider>
          <AuthProvider>
            <AppRouter initialEntries={initialEntries} />
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
