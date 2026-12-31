import { Suspense, lazy, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes, createSearchParams, useLocation } from 'react-router-dom';
import { useLoginStore } from 'tuikit-atomicx-react/room';
import Login from '@/views/login/LoginView';
import { hasSession } from '../features/Login';

const HomeView = lazy(() => import('@/views/home/HomeView'));

export interface RouterViewProps {
  autoLogin?: (login: (params: { sdkAppID: number; userID: string; userSig: string }) => Promise<void>) => Promise<boolean>;
}

function RootRedirect() {
  const location = useLocation();
  // Vue Router keeps the query and hash of the original location on a string redirect.
  return <Navigate to={{ pathname: '/home', search: location.search, hash: location.hash }} replace />;
}

export function RouterView({ autoLogin }: RouterViewProps) {
  const location = useLocation();
  const { login } = useLoginStore();
  const [checkedPath, setCheckedPath] = useState<string>();
  const isLoggedIn = hasSession();
  const { pathname } = location;
  const checking = autoLogin && !isLoggedIn && pathname !== '/' && checkedPath !== pathname;
  const fullPath = `${location.pathname}${location.search}${location.hash}`;

  // Wait for automatic sign-in before rendering either page or redirecting an invite.
  useEffect(() => {
    if (!checking) {
      return undefined;
    }
    let cancelled = false;
    autoLogin(login).then(() => {
      if (!cancelled) {
        setCheckedPath(pathname);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [autoLogin, checking, login, pathname]);

  if (checking) {
    return null;
  }

  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={isLoggedIn ? <Navigate to="/home" replace /> : <Login />} />
      <Route
        path="/home"
        element={isLoggedIn
          ? (
            <Suspense fallback={null}>
              <HomeView />
            </Suspense>
          )
          : <Navigate to={{ pathname: '/login', search: `?${createSearchParams({ redirect: fullPath })}` }} replace />}
      />
    </Routes>
  );
}

export function Router({ children }: { children: ReactNode }) {
  return <HashRouter>{children}</HashRouter>;
}

export default Router;
