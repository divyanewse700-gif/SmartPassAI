import type { ReactNode } from 'react';

interface ProtectedRouteProps {
  isAuthenticated: boolean;
  children: ReactNode;
}

export default function ProtectedRoute({ isAuthenticated, children }: ProtectedRouteProps) {
  return isAuthenticated ? <>{children}</> : <p role="alert">Please sign in to continue.</p>;
}
