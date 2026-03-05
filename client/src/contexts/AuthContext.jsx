import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
const Ctx = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [demoMode, setDemoMode] = useState(localStorage.getItem('demoMode') === 'true');
  useEffect(() => { const t = localStorage.getItem('token'); if (t) api.get('/auth/me').then((r) => setUser(r.data)).catch(() => localStorage.removeItem('token')); }, []);
  const login = async (identity, password) => { const r = await api.post('/auth/login', { identity, password }); localStorage.setItem('token', r.data.token); setUser(r.data.user); };
  const logout = () => { localStorage.removeItem('token'); setUser(null); };
  const toggleDemo = () => { const next = !demoMode; setDemoMode(next); localStorage.setItem('demoMode', String(next)); };
  return <Ctx.Provider value={{ user, setUser, login, logout, demoMode, toggleDemo }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
