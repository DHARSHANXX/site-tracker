import React from 'react';
import { Loader2 } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthScreen } from './components/AuthScreen';
import { Layout } from './components/Layout';
import { DashboardPage } from './components/DashboardPage';
import { ProjectsPage } from './components/ProjectsPage';
import { ProjectDetailPage } from './components/ProjectDetailPage';
import { MoneyInPage } from './components/MoneyInPage';
import { MoneyOutPage } from './components/MoneyOutPage';
import { ReportsPage } from './components/ReportsPage';
import { TeamAccessModal } from './components/TeamAccessModal';
import { ToastContainer } from './components/ToastContainer';
import { isApprovedAdmin } from './lib/permissions';
import { isSupabaseConfigured } from './lib/supabase';

const AppContent: React.FC = () => {
  const { loading, currentUser, activePage } = useApp();

  if (import.meta.env.PROD && !isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm dark:border-rose-900 dark:bg-slate-900">
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Database Not Connected
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Site Tracker needs <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> set in Cloudflare Pages before going live. Demo
            mode is disabled on the live site for your security.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-amber-600" />
          <span className="text-sm font-semibold">Loading Site Tracker...</span>
        </div>
      </div>
    );
  }

  if (!currentUser || !isApprovedAdmin(currentUser)) {
    return (
      <>
        <AuthScreen />
        <ToastContainer />
      </>
    );
  }

  return (
    <Layout>
      {activePage === 'dashboard' && <DashboardPage />}
      {activePage === 'projects' && <ProjectsPage />}
      {activePage === 'project-detail' && <ProjectDetailPage />}
      {activePage === 'money-in' && <MoneyInPage />}
      {activePage === 'money-out' && <MoneyOutPage />}
      {activePage === 'reports' && <ReportsPage />}
      <TeamAccessModal />
      <ToastContainer />
    </Layout>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
