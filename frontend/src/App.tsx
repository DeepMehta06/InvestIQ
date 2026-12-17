import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import AuthProvider from './auth/AuthProvider';
import ThemeProvider from './theme/ThemeProvider';
import { RedirectIfSignedIn, RequireAuth } from './app/guards';
import RouteError from './app/RouteError';
import { useTheme } from './theme/ThemeContext';

const Landing = lazy(() => import('./pages/public/Landing'));
const Methodology = lazy(() => import('./pages/public/Methodology'));
const SignIn = lazy(() => import('./pages/auth/SignIn'));
const SignUp = lazy(() => import('./pages/auth/SignUp'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const AppLayout = lazy(() => import('./app/AppLayout'));
const Overview = lazy(() => import('./pages/app/Overview'));
const Optimize = lazy(() => import('./pages/app/Optimize'));
const StrategyLab = lazy(() => import('./pages/app/StrategyLab'));
const RiskAnalytics = lazy(() => import('./pages/app/RiskAnalytics'));
const Backtest = lazy(() => import('./pages/app/Backtest'));
const Reports = lazy(() => import('./pages/app/Reports'));
const Saved = lazy(() => import('./pages/app/Saved'));
const Settings = lazy(() => import('./pages/app/Settings'));
const NotFound = lazy(() => import('./pages/public/NotFound'));

function PageFallback() {
  return <div className="min-h-dvh" aria-busy="true" />;
}

const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Landing /> },
      { path: '/methodology', element: <Methodology /> },
      { path: '/reset-password', element: <ResetPassword /> },
      {
        element: <RedirectIfSignedIn />,
        children: [
          { path: '/sign-in', element: <SignIn /> },
          { path: '/sign-up', element: <SignUp /> },
          { path: '/forgot-password', element: <ForgotPassword /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/app',
            element: <AppLayout />,
            errorElement: <RouteError />,
            children: [
              { index: true, element: <Overview /> },
              { path: 'optimize', element: <Optimize /> },
              { path: 'strategy-lab', element: <StrategyLab /> },
              { path: 'risk', element: <RiskAnalytics /> },
              { path: 'backtest', element: <Backtest /> },
              { path: 'reports', element: <Reports /> },
              { path: 'reports/:id', element: <Reports /> },
              { path: 'saved', element: <Saved /> },
              { path: 'settings', element: <Settings /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

function ThemedToaster() {
  const { resolved } = useTheme();
  return (
    <Toaster
      theme={resolved}
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast: '!rounded-lg !border !border-rule !bg-plate !text-ink !shadow-lift !font-sans',
          description: '!text-ink-2',
        },
      }}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Suspense fallback={<PageFallback />}>
          <RouterProvider router={router} />
        </Suspense>
        <ThemedToaster />
      </AuthProvider>
    </ThemeProvider>
  );
}
