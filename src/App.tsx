import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { DashboardLayout, AppPage } from './components/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardOverview, LaunchContext } from './pages/DashboardOverview';
import { TutorPage } from './pages/TutorPage';
import { QuizPage } from './pages/QuizPage';
import { NotesPage } from './pages/NotesPage';
import { PdfChatPage } from './pages/PdfChatPage';
import { ProgressPage } from './pages/ProgressPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

function AppRouter() {
  const { firebaseUser, loading } = useAuth();
  const [view, setView] = useState<'landing' | 'auth' | 'app'>('landing');
  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');
  const [launchContext, setLaunchContext] = useState<LaunchContext | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [view, currentPage]);

  const handleGetStarted = useCallback(() => {
    if (firebaseUser) {
      setView('app');
    } else {
      setView('auth');
    }
  }, [firebaseUser]);

  const handleNavigate = useCallback((page: AppPage, ctx?: LaunchContext) => {
    if (ctx) {
      setLaunchContext(ctx);
    }
    setCurrentPage(page);
    setView('app');
  }, []);

  const clearLaunchContext = useCallback(() => {
    setLaunchContext(null);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        <div className="text-sm font-medium">Loading StudyMate AI...</div>
      </div>
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        onGetStarted={handleGetStarted}
        isAuthenticated={Boolean(firebaseUser)}
      />
    );
  }

  if (view === 'auth' && !firebaseUser) {
    return (
      <AuthPage
        onBack={() => setView('landing')}
        onSuccess={() => setView('app')}
      />
    );
  }

  if (!firebaseUser) {
    return (
      <AuthPage
        onBack={() => setView('landing')}
        onSuccess={() => setView('app')}
      />
    );
  }

  return (
    <DashboardLayout
      currentPage={currentPage}
      onNavigate={(page) => handleNavigate(page)}
      onBackToLanding={() => setView('landing')}
    >
      {currentPage === 'dashboard' && (
        <DashboardOverview onNavigate={handleNavigate} />
      )}
      {currentPage === 'tutor' && (
        <TutorPage
          launchContext={launchContext}
          onClearLaunchContext={clearLaunchContext}
          onNavigate={handleNavigate}
        />
      )}
      {currentPage === 'quiz' && (
        <QuizPage
          launchContext={launchContext}
          onClearLaunchContext={clearLaunchContext}
        />
      )}
      {currentPage === 'notes' && (
        <NotesPage
          launchContext={launchContext}
          onClearLaunchContext={clearLaunchContext}
        />
      )}
      {currentPage === 'pdf' && <PdfChatPage />}
      {currentPage === 'progress' && (
        <ProgressPage onNavigate={handleNavigate} />
      )}
      {currentPage === 'profile' && <ProfilePage />}
      {currentPage === 'settings' && <SettingsPage />}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}
