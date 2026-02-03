/**
 * MOLECULE MIND - ENTERPRISE ROOT KERNEL v14.0.0
 * ==============================================
 * The central nervous system of the platform.
 * * ARCHITECTURE:
 * 1. Global Context Composition (Auth, Theme, Toast)
 * 2. Error Boundary Containment (Prevents White Screens)
 * 3. Protected Route Guards (RBAC Simulation)
 * 4. Animated Layout Orchestration
 */

import React, { 
  useState, useEffect, useContext, createContext, 
  useReducer, useMemo, useCallback, Suspense 
} from 'react';
import { 
  BrowserRouter as Router, Routes, Route, NavLink, 
  useLocation, Navigate, useNavigate 
} from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Atom, LayoutGrid, Search, Settings, FlaskConical, 
  Menu, X, Bell, User, LogOut, Sun, Moon, Shield, 
  AlertOctagon, CheckCircle2, Info, AlertTriangle, 
  ChevronRight, Command, Loader2
} from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- MODULE IMPORTS ---
import Dashboard from './pages/Dashboard';
import Library from './pages/Library';
import SearchPage from './pages/SearchPage';
import SettingsPage from './pages/SettingsPage';
import Documentation from './pages/Documentation';

// ============================================================================
// 1. CORE UTILITIES
// ============================================================================

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const generateId = () => Math.random().toString(36).substring(2, 9);

// ============================================================================
// 2. ERROR BOUNDARY (The Safety Net)
// ============================================================================

class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("CRITICAL UI FAILURE:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#020617] flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-slate-900 border border-red-900/50 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-600 to-orange-600" />
            <div className="flex justify-center mb-6">
              <div className="p-4 bg-red-500/10 rounded-full">
                <AlertOctagon className="text-red-500 w-12 h-12" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-white text-center mb-2">System Critical Error</h2>
            <p className="text-slate-400 text-center text-sm mb-6">
              The interface encountered an unrecoverable exception. The core computational engine remains unaffected.
            </p>
            <div className="bg-black/50 p-4 rounded-lg mb-6 border border-slate-800 overflow-x-auto">
              <code className="text-red-400 font-mono text-xs">
                {this.state.error && this.state.error.toString()}
              </code>
            </div>
            <button 
              onClick={() => window.location.href = '/'}
              className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-red-900/20"
            >
              Initialize Hard Reboot
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// 3. CONTEXT SYSTEMS (State Management)
// ============================================================================

// --- A. Toast Notification System ---
const ToastContext = createContext(null);

const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((title, message, type = 'info') => {
    const id = generateId();
    setToasts(prev => [...prev, { id, title, message, type }]);
    setTimeout(() => removeToast(id), 6000);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 50, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.95 }}
              layout
              className="bg-slate-900/90 backdrop-blur-md border border-slate-700/50 p-4 rounded-xl shadow-2xl flex items-start gap-4 w-96 pointer-events-auto ring-1 ring-white/5"
            >
              <div className="mt-1">
                {toast.type === 'success' && <CheckCircle2 className="text-emerald-500" size={20} />}
                {toast.type === 'error' && <AlertOctagon className="text-rose-500" size={20} />}
                {toast.type === 'warning' && <AlertTriangle className="text-amber-500" size={20} />}
                {toast.type === 'info' && <Info className="text-indigo-500" size={20} />}
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-slate-100 text-sm">{toast.title}</h4>
                <p className="text-slate-400 text-xs mt-1 leading-relaxed">{toast.message}</p>
              </div>
              <button 
                onClick={() => removeToast(toast.id)} 
                className="text-slate-500 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

// --- B. Theme System (OS Detection) ---
const ThemeContext = createContext();

const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('mm_theme');
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem('mm_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <div className={cn(
        "min-h-screen transition-colors duration-500 ease-in-out font-sans",
        theme === 'dark' ? "bg-[#020617] text-slate-100" : "bg-slate-50 text-slate-900"
      )}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
};

// --- C. Authentication System (Mock) ---
const AuthContext = createContext(null);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useContext(ToastContext);

  useEffect(() => {
    // Simulate secure token validation
    const initAuth = async () => {
      try {
        const storedUser = localStorage.getItem('mm_user');
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } catch (e) {
        console.error("Auth hydration failed", e);
        localStorage.removeItem('mm_user');
      } finally {
        // Artificial delay for splash screen effect
        setTimeout(() => setLoading(false), 800);
      }
    };
    initAuth();
  }, []);

  const login = async (credentials) => {
    // Simulate API call
    return new Promise((resolve) => {
      setTimeout(() => {
        const userData = { 
          id: 'U-7734',
          name: "Dr. Research", 
          role: "Lead Scientist",
          avatar: "DR"
        };
        setUser(userData);
        localStorage.setItem('mm_user', JSON.stringify(userData));
        addToast("Authentication Successful", "Secure session established via TLS 1.3", "success");
        resolve(userData);
      }, 1500);
    });
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('mm_user');
    addToast("Session Terminated", "You have successfully logged out.", "info");
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// ============================================================================
// 4. LAYOUT COMPONENTS
// ============================================================================

const Sidebar = ({ isOpen, toggle }) => {
  const { user, logout } = useContext(AuthContext);
  
  return (
    <motion.aside 
      initial={false}
      animate={{ width: isOpen ? 280 : 80 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="h-screen fixed left-0 top-0 z-50 flex flex-col bg-slate-950 border-r border-slate-800 shadow-2xl"
    >
      {/* Brand Header */}
      <div className="h-20 flex items-center px-5 border-b border-slate-800 relative shrink-0">
        <div className="relative group cursor-pointer">
          <div className="absolute -inset-1 bg-indigo-500/20 rounded-full blur opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="p-2.5 bg-gradient-to-tr from-indigo-600 to-violet-600 rounded-xl relative z-10 shadow-lg">
            <Atom size={22} className="text-white" />
          </div>
        </div>
        
        <motion.div 
          animate={{ opacity: isOpen ? 1 : 0, x: isOpen ? 0 : -10 }}
          className="ml-4 whitespace-nowrap overflow-hidden"
        >
          <h1 className="text-base font-bold text-white tracking-tight">MoleculeMind</h1>
          <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest">Enterprise</span>
        </motion.div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-6 px-3 space-y-1 custom-scrollbar">
        <NavGroup title="Research" isOpen={isOpen}>
          <NavItem to="/" icon={FlaskConical} label="Workbench" isOpen={isOpen} />
          <NavItem to="/library" icon={LayoutGrid} label="Compound Library" isOpen={isOpen} />
          <NavItem to="/search" icon={Search} label="Global Discovery" isOpen={isOpen} />
        </NavGroup>

        <div className="my-4 h-px bg-gradient-to-r from-transparent via-slate-800 to-transparent mx-4" />

        <NavGroup title="System" isOpen={isOpen}>
          <NavItem to="/settings" icon={Settings} label="Configuration" isOpen={isOpen} />
          <NavItem to="/docs" icon={Shield} label="Documentation" isOpen={isOpen} />
        </NavGroup>
      </div>

      {/* User Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-900/50">
        <div className={cn("flex items-center transition-all", isOpen ? "gap-3" : "justify-center")}>
          <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-indigo-400 shadow-inner relative">
            {user?.avatar}
            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-slate-900" />
          </div>
          
          {isOpen && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }}
              className="flex-1 min-w-0"
            >
              <p className="text-sm font-bold text-slate-200 truncate">{user?.name}</p>
              <button 
                onClick={logout} 
                className="text-[10px] text-slate-500 hover:text-rose-400 flex items-center gap-1 transition-colors uppercase font-bold tracking-wide"
              >
                <LogOut size={10} /> Sign Out
              </button>
            </motion.div>
          )}
        </div>
      </div>

      {/* Toggle Button */}
      <button 
        onClick={toggle}
        className="absolute -right-3 top-24 bg-slate-900 border border-slate-700 text-slate-400 p-1 rounded-full hover:text-white hover:bg-indigo-600 hover:border-indigo-500 transition-all shadow-lg z-50"
      >
        {isOpen ? <X size={12} /> : <Menu size={12} />}
      </button>
    </motion.aside>
  );
};

const NavGroup = ({ title, isOpen, children }) => (
  <div className="mb-2">
    {isOpen && (
      <h3 className="px-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 animate-in fade-in slide-in-from-left-2">
        {title}
      </h3>
    )}
    <div className="space-y-0.5">{children}</div>
  </div>
);

const NavItem = ({ to, icon: Icon, label, isOpen }) => (
  <NavLink
    to={to}
    className={({ isActive }) => cn(
      "flex items-center px-3 py-2.5 rounded-xl transition-all duration-200 group relative mx-1",
      isActive 
        ? "bg-indigo-600/10 text-indigo-400 shadow-[0_0_15px_rgba(79,70,229,0.15)] border border-indigo-500/20" 
        : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
    )}
  >
    <div className={cn("flex items-center justify-center transition-all", isOpen ? "mr-3" : "mx-auto")}>
      <Icon size={20} className="group-hover:scale-110 transition-transform duration-300" />
    </div>
    
    {isOpen && <span className="text-sm font-medium whitespace-nowrap">{label}</span>}
    
    {!isOpen && (
      <div className="absolute left-full ml-4 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md border border-slate-700 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 shadow-xl">
        {label}
        <div className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-slate-900 rotate-45 border-l border-b border-slate-700" />
      </div>
    )}
  </NavLink>
);

const Header = () => {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const location = useLocation();
  const pathSegments = location.pathname.split('/').filter(Boolean);

  return (
    <header className="h-20 border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40 flex items-center justify-between px-8 transition-all">
      
      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-slate-900 transition-colors cursor-default">
          <Command size={14} />
          <span className="font-semibold">Platform</span>
        </div>
        
        {pathSegments.map((segment, index) => (
          <React.Fragment key={index}>
            <ChevronRight size={14} className="text-slate-700" />
            <span className={cn(
              "font-medium capitalize px-2 py-1 rounded transition-colors",
              index === pathSegments.length - 1 ? "text-slate-200 bg-slate-900" : "hover:text-slate-300"
            )}>
              {segment}
            </span>
          </React.Fragment>
        ))}
        
        {pathSegments.length === 0 && (
          <>
            <ChevronRight size={14} className="text-slate-700" />
            <span className="font-medium text-slate-200 bg-slate-900 px-2 py-1 rounded">Dashboard</span>
          </>
        )}
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-4">
        {/* Status Indicator */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-slate-900/50 border border-slate-800 rounded-full">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse" />
          <span className="text-[10px] font-mono font-bold text-emerald-500 tracking-wider">ONLINE</span>
        </div>

        <div className="h-6 w-px bg-slate-800 mx-2" />

        <button 
          onClick={toggleTheme}
          className="p-2 text-slate-400 hover:text-amber-400 hover:bg-amber-400/10 rounded-lg transition-colors"
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <button className="relative p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors">
          <Bell size={20} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-slate-950" />
        </button>
      </div>
    </header>
  );
};

// ============================================================================
// 5. PAGES (Login & Loader)
// ============================================================================

const LoginPage = () => {
  const { login } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    await login(); 
    // Auth context will handle redirect via state change
  };

  return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background FX */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/20 via-slate-950 to-slate-950 pointer-events-none" />
      <div className="absolute top-0 left-0 w-full h-full bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="w-full max-w-md bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl shadow-2xl relative z-10"
      >
        <div className="flex justify-center mb-8">
          <div className="p-4 bg-gradient-to-tr from-indigo-600 to-violet-600 rounded-2xl shadow-lg shadow-indigo-500/20">
            <Atom size={48} className="text-white" />
          </div>
        </div>

        <h2 className="text-3xl font-bold text-center text-white mb-2 tracking-tight">MoleculeMind</h2>
        <p className="text-slate-400 text-center text-sm mb-8">Enterprise Computational Chemistry Platform</p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase ml-1">Work Email</label>
            <input 
              type="email" 
              defaultValue="researcher@lab.io"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all placeholder:text-slate-700"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase ml-1">Secure Passkey</label>
            <input 
              type="password" 
              defaultValue="password123"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3.5 text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
            />
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-900/20 transition-all flex items-center justify-center gap-2 mt-4 group"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                Authenticating...
              </>
            ) : (
              <>
                Access Terminal <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-slate-800 text-center">
          <p className="text-[10px] text-slate-600 uppercase tracking-widest font-bold">
            Restricted Access • TLS 1.3 Secure
          </p>
        </div>
      </motion.div>
    </div>
  );
};

// ============================================================================
// 6. MAIN APP ORCHESTRATOR
// ============================================================================

const ProtectedLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30">
      <Sidebar isOpen={sidebarOpen} toggle={() => setSidebarOpen(!sidebarOpen)} />
      
      <motion.main 
        layout
        className="flex-1 flex flex-col min-w-0 transition-[margin] duration-300 ease-[cubic-bezier(0.25,0.1,0.25,1.0)]"
        style={{ marginLeft: sidebarOpen ? 280 : 80 }}
      >
        <Header />
        
        <div className="flex-1 p-8 overflow-x-hidden relative">
          <div className="max-w-[1920px] mx-auto w-full">
            <Suspense fallback={
              <div className="h-[60vh] flex flex-col items-center justify-center text-slate-500 gap-4">
                <Loader2 size={40} className="animate-spin text-indigo-500" />
                <p className="font-mono text-sm animate-pulse">Loading Module...</p>
              </div>
            }>
              <AnimatePresence mode="wait">
                <Routes>
                  <Route path="/" element={<PageWrap><Dashboard /></PageWrap>} />
                  <Route path="/library" element={<PageWrap><Library /></PageWrap>} />
                  <Route path="/search" element={<PageWrap><SearchPage /></PageWrap>} />
                  <Route path="/settings" element={<PageWrap><SettingsPage /></PageWrap>} />
                  <Route path="/docs" element={<PageWrap><Documentation /></PageWrap>} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AnimatePresence>
            </Suspense>
          </div>
        </div>
      </motion.main>
    </div>
  );
};

const PageWrap = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -15 }}
    transition={{ duration: 0.3, ease: "easeOut" }}
  >
    {children}
  </motion.div>
);

const AuthConsumer = () => {
  const { user, loading } = useContext(AuthContext);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020617] flex items-center justify-center">
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Atom size={32} className="text-indigo-500 animate-pulse" />
            </div>
          </div>
          <div className="text-center">
            <h2 className="text-white font-bold text-xl mb-1">MoleculeMind</h2>
            <p className="text-slate-500 font-mono text-sm">Initializing Secure Environment...</p>
          </div>
        </div>
      </div>
    );
  }

  return user ? <ProtectedLayout /> : <LoginPage />;
};

export default function App() {
  return (
    <GlobalErrorBoundary>
      <Router>
        <ToastProvider>
          <ThemeProvider>
            <AuthProvider>
              <AuthConsumer />
            </AuthProvider>
          </ThemeProvider>
        </ToastProvider>
      </Router>
    </GlobalErrorBoundary>
  );
}