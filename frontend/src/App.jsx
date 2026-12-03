import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { authApi } from './api/auth.api';
import { useAuthStore } from './store/authStore';
import { useSocketStore } from './store/socketStore';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { SettingsPage } from './pages/SettingsPage';
import { SearchPage } from './pages/SearchPage';
import { MovieDetailPage } from './pages/MovieDetailPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { ProfilePage } from './pages/ProfilePage';
import { CommunityPage } from './pages/CommunityPage';
import { ListsPage } from './pages/ListsPage';
import { ListDetailPage } from './pages/ListDetailPage';
import { ChatPage } from './pages/ChatPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function SessionBootstrap({ children }) {
  const { setSession, clearSession, setAuthChecking, accessToken } = useAuthStore();
  const { connect, disconnect } = useSocketStore();

  useEffect(() => {
    let active = true;

    const bootstrap = async (attempt = 0) => {
      try {
        const { user, accessToken: token } = await authApi.refresh();
        if (active) setSession(user, token);
      } catch (err) {
        if (!active) return;
        const status = err?.response?.status;
        // Transient network / Render cold-start 5xx: retry without wiping stored refresh token
        if ((!status || status >= 500) && attempt < 2) {
          setTimeout(() => {
            if (active) bootstrap(attempt + 1);
          }, 2500);
          return;
        }
        if (status === 401) {
          clearSession();
        } else {
          setAuthChecking(false);
        }
      }
    };

    bootstrap();
    return () => {
      active = false;
    };
  }, [setSession, clearSession, setAuthChecking]);

  useEffect(() => {
    if (accessToken) {
      connect(accessToken);
    } else {
      disconnect();
    }
  }, [accessToken, connect, disconnect]);

  return children;
}

// Old links like /movies/123 keep working and are treated as movies
function LegacyMovieRedirect() {
  const { tmdbId } = useParams();
  return <Navigate to={`/title/movie/${tmdbId}`} replace />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SessionBootstrap>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<SearchPage />} />
              {/* mediaType is 'movie' or 'tv': TMDB IDs overlap between the two */}
              <Route path="/title/:mediaType/:tmdbId" element={<MovieDetailPage />} />
              <Route path="/movies/:tmdbId" element={<LegacyMovieRedirect />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/community" element={<CommunityPage />} />
                <Route path="/u/:username" element={<ProfilePage />} />
                <Route path="/watchlist" element={<WatchlistPage />} />
                <Route path="/lists" element={<ListsPage />} />
                <Route path="/lists/:listId" element={<ListDetailPage />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>
          </Routes>
        </SessionBootstrap>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
