import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, apiRequest, type StudentPreferences, type StudentUser } from '../lib/api';

type AuthResponse = { token: string; user: StudentUser };
type AuthContextValue = {
  user: StudentUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { fullName: string; email: string; password: string; college: string; campusLocation: string }) => Promise<void>;
  logout: () => void;
  completeOnboarding: (preferences: Omit<StudentPreferences, 'favouriteRestaurants'>) => Promise<void>;
  updateProfile: (data: { fullName: string; college: string; campusLocation: string }) => Promise<void>;
};

const TOKEN_KEY = 'campusloop_access_token';
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!token) { setIsLoading(false); return; }
      try {
        const result = await apiRequest<{ user: StudentUser }>('/users/me', { token });
        if (active) setUser(result.user);
      } catch (error) {
        // Only drop the saved token when the server rejects it, not when the API is briefly unreachable.
        if (active && error instanceof ApiError && error.status === 401) clearSession();
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void restoreSession();
    return () => { active = false; };
  }, [token, clearSession]);

  const saveSession = (result: AuthResponse) => {
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);
  };

  const login = async (email: string, password: string) => {
    const result = await apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } });
    saveSession(result);
  };

  const register = async (data: { fullName: string; email: string; password: string; college: string; campusLocation: string }) => {
    const result = await apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: data });
    saveSession(result);
  };

  const completeOnboarding = async (preferences: Omit<StudentPreferences, 'favouriteRestaurants'>) => {
    if (!token) throw new Error('Please sign in again.');
    const result = await apiRequest<{ user: StudentUser }>('/users/me/onboarding', { method: 'PATCH', token, body: preferences });
    setUser(result.user);
  };

  const updateProfile = async (data: { fullName: string; college: string; campusLocation: string }) => {
    if (!token) throw new Error('Please sign in again.');
    const result = await apiRequest<{ user: StudentUser }>('/users/me', { method: 'PATCH', token, body: data });
    setUser(result.user);
  };

  const value: AuthContextValue = { user, token, isLoading, login, register, logout: clearSession, completeOnboarding, updateProfile };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
