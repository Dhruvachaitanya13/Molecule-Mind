/**
 * MOLECULE MIND - SYSTEM CONFIGURATION v25.0
 * ==========================================
 * Enterprise Administration Console.
 * * FEATURES:
 * - Tabbed Navigation Architecture
 * - Real-time Validation Forms
 * - Interactive Hardware Toggles
 * - Role-Based Access Control (RBAC) Management
 * - Audit Log Viewer
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Settings, User, Lock, Server, Bell, CreditCard, 
  Save, RefreshCw, Key, Shield, Cpu, Plus, Trash2, 
  Eye, EyeOff, AlertTriangle, CheckCircle2, Cloud,
  Database, Activity, Terminal, Download, LogOut,
  ChevronRight, ToggleLeft, ToggleRight, Mail
} from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- CONFIG ---
const API_BASE = "http://127.0.0.1:8000/api/v1";
function cn(...inputs) { return twMerge(clsx(inputs)); }

// ============================================================================
// 1. UI COMPONENT LIBRARY
// ============================================================================

const Section = ({ title, description, children }) => (
  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
    <div>
      <h2 className="text-2xl font-bold text-white tracking-tight">{title}</h2>
      <p className="text-slate-400 text-sm mt-1">{description}</p>
    </div>
    <div className="space-y-6">{children}</div>
  </div>
);

const Card = ({ children, className }) => (
  <div className={cn("bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl", className)}>
    {children}
  </div>
);

const Toggle = ({ label, description, enabled, onChange, disabled }) => (
  <div className={cn("flex items-center justify-between py-4 border-b border-slate-800 last:border-0", disabled && "opacity-50 pointer-events-none")}>
    <div className="pr-8">
      <div className="text-sm font-bold text-slate-200">{label}</div>
      {description && <div className="text-xs text-slate-500 mt-1 leading-relaxed max-w-lg">{description}</div>}
    </div>
    <button 
      onClick={() => onChange(!enabled)}
      className={cn(
        "relative w-12 h-6 rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900 shrink-0",
        enabled ? "bg-indigo-600" : "bg-slate-700"
      )}
    >
      <span className={cn(
        "absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 shadow-sm",
        enabled ? "translate-x-6" : "translate-x-0"
      )} />
    </button>
  </div>
);

const InputField = ({ label, type = "text", value, onChange, placeholder, icon: Icon, error, disabled }) => (
  <div className="space-y-1.5">
    <label className="text-xs font-bold text-slate-400 uppercase ml-1">{label}</label>
    <div className="relative group">
      {Icon && <Icon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-indigo-500 transition-colors" />}
      <input 
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className={cn(
          "w-full bg-slate-950 border rounded-xl py-2.5 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-600",
          Icon ? "pl-10 pr-4" : "px-4",
          error ? "border-rose-500 focus:ring-rose-500" : "border-slate-800 group-hover:border-slate-700",
          disabled && "opacity-50 cursor-not-allowed bg-slate-900"
        )}
      />
      {error && <AlertTriangle size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-rose-500" />}
    </div>
    {error && <p className="text-xs text-rose-500 pl-1">{error}</p>}
  </div>
);

const TabButton = ({ active, onClick, icon: Icon, label, badge }) => (
  <button 
    onClick={onClick}
    className={cn(
      "flex items-center gap-3 px-4 py-3 rounded-xl transition-all w-full text-left mb-1 relative group overflow-hidden",
      active 
        ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/20 font-bold" 
        : "text-slate-400 hover:bg-slate-800 hover:text-white"
    )}
  >
    {active && <div className="absolute left-0 top-0 bottom-0 w-1 bg-white/20" />}
    <Icon size={18} className={cn("transition-transform", active ? "scale-110" : "group-hover:scale-110")} /> 
    <span className="text-sm tracking-wide">{label}</span>
    {badge && (
      <span className={cn(
        "ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full",
        active ? "bg-white/20 text-white" : "bg-slate-800 text-slate-500"
      )}>
        {badge}
      </span>
    )}
  </button>
);

// ============================================================================
// 2. SETTINGS MODULES
// ============================================================================

// --- A. Profile & Security ---
const GeneralSettings = () => {
  const [profile, setProfile] = useState({ 
    name: "Dr. Research", 
    email: "scientist@lab.io", 
    role: "Lead Scientist",
    org: "MoleculeMind Inc.",
    bio: "Specializing in computational toxicology and ML-driven discovery."
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSave = () => {
    setLoading(true);
    // Simulate API call
    setTimeout(() => {
      setLoading(false);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    }, 1500);
  };

  return (
    <Section title="Account & Profile" description="Manage your personal information and organization details.">
      <Card>
        <div className="flex items-start gap-8 mb-8">
          <div className="relative group">
            <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-3xl font-bold text-white border-4 border-slate-900 shadow-2xl">
              DR
            </div>
            <button className="absolute bottom-0 right-0 p-2 bg-slate-800 text-white rounded-full border border-slate-700 hover:bg-indigo-600 transition-colors shadow-lg">
              <RefreshCw size={14} />
            </button>
          </div>
          <div className="flex-1 space-y-1 pt-2">
            <h3 className="text-xl font-bold text-white">{profile.name}</h3>
            <p className="text-slate-400 text-sm flex items-center gap-2">
              <Shield size={12} className="text-emerald-500" /> {profile.role} at {profile.org}
            </p>
            <div className="flex gap-2 mt-4">
              <span className="px-2 py-1 bg-slate-950 border border-slate-800 rounded text-xs text-slate-500 font-mono">ID: U-883920</span>
              <span className="px-2 py-1 bg-emerald-900/20 border border-emerald-900/50 rounded text-xs text-emerald-400 font-bold uppercase">Active</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <InputField label="Full Name" value={profile.name} onChange={v => setProfile({...profile, name: v})} icon={User} />
          <InputField label="Email Address" value={profile.email} onChange={v => setProfile({...profile, email: v})} icon={Mail} />
          <InputField label="Organization" value={profile.org} onChange={v => setProfile({...profile, org: v})} icon={Database} />
          <InputField label="Role Title" value={profile.role} onChange={v => setProfile({...profile, role: v})} icon={Lock} disabled />
        </div>

        <div className="mt-6">
          <label className="text-xs font-bold text-slate-400 uppercase ml-1 block mb-1.5">Professional Bio</label>
          <textarea 
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all h-24 resize-none placeholder:text-slate-600"
            value={profile.bio}
            onChange={e => setProfile({...profile, bio: e.target.value})}
          />
        </div>
      </Card>

      <div className="flex justify-end">
        <button 
          onClick={handleSave}
          disabled={loading}
          className={cn(
            "px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg transition-all",
            success ? "bg-emerald-600 text-white" : "bg-indigo-600 hover:bg-indigo-500 text-white"
          )}
        >
          {loading ? <RefreshCw size={18} className="animate-spin" /> : success ? <CheckCircle2 size={18} /> : <Save size={18} />}
          {success ? "Saved Successfully" : "Save Changes"}
        </button>
      </div>
    </Section>
  );
};

// --- B. Compute & Infrastructure ---
const ComputeSettings = () => {
  const [config, setConfig] = useState({
    gpu: true,
    autoScale: true,
    caching: true,
    logging: true,
    maxThreads: 16
  });

  return (
    <Section title="Compute Engine" description="Configure the underlying scientific calculation infrastructure.">
      {/* Cluster Status */}
      <Card className="bg-gradient-to-br from-slate-900 to-slate-900 border-indigo-500/20">
        <div className="flex items-center gap-6 mb-8">
          <div className="p-4 bg-indigo-500/10 rounded-2xl border border-indigo-500/30 shadow-[0_0_30px_rgba(99,102,241,0.1)]">
            <Cpu className="text-indigo-400" size={32} />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-bold text-white">Cluster US-EAST-1A</h3>
              <span className="flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold uppercase rounded-full border border-emerald-500/20">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Operational
              </span>
            </div>
            <div className="grid grid-cols-3 gap-8 mt-4">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold">Active Nodes</p>
                <p className="text-2xl font-mono text-white">08</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold">Load Avg</p>
                <p className="text-2xl font-mono text-indigo-400">42%</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold">Memory</p>
                <p className="text-2xl font-mono text-white">64GB</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <Toggle 
            label="GPU Acceleration (CUDA)" 
            description="Offload matrix operations and molecular dynamics to NVIDIA Tensor Cores. Provides ~12x speedup for DFT calculations."
            enabled={config.gpu} onChange={v => setConfig({...config, gpu: v})} 
          />
          <Toggle 
            label="Auto-Scaling Groups" 
            description="Dynamically provision worker nodes based on job queue depth. Recommended for batch screening."
            enabled={config.autoScale} onChange={v => setConfig({...config, autoScale: v})} 
          />
          <Toggle 
            label="Redis Caching Layer" 
            description="Cache identical SMILES queries for 24 hours to reduce compute costs and latency."
            enabled={config.caching} onChange={v => setConfig({...config, caching: v})} 
          />
          <Toggle 
            label="Verbose Scientific Logging" 
            description="Log full RDKit/OpenBabel stdout streams. Useful for debugging geometry convergence failures."
            enabled={config.logging} onChange={v => setConfig({...config, logging: v})} 
          />
        </div>
      </Card>

      <div className="flex gap-4">
        <button className="flex-1 py-4 bg-slate-900 border border-slate-800 rounded-xl hover:border-slate-600 transition-all flex flex-col items-center justify-center gap-2 group">
          <Terminal size={24} className="text-slate-500 group-hover:text-indigo-400 transition-colors" />
          <span className="text-sm font-bold text-slate-300">View System Logs</span>
        </button>
        <button className="flex-1 py-4 bg-slate-900 border border-slate-800 rounded-xl hover:border-slate-600 transition-all flex flex-col items-center justify-center gap-2 group">
          <Activity size={24} className="text-slate-500 group-hover:text-emerald-400 transition-colors" />
          <span className="text-sm font-bold text-slate-300">Health Monitor</span>
        </button>
        <button className="flex-1 py-4 bg-slate-900 border border-slate-800 rounded-xl hover:border-rose-500/50 transition-all flex flex-col items-center justify-center gap-2 group">
          <RefreshCw size={24} className="text-slate-500 group-hover:text-rose-500 transition-colors" />
          <span className="text-sm font-bold text-slate-300 group-hover:text-rose-400">Restart Kernel</span>
        </button>
      </div>
    </Section>
  );
};

// --- C. API Management ---
const APISettings = () => {
  const [keys, setKeys] = useState([
    { id: "pk_live_83920...", name: "Production Gateway", created: "Oct 12, 2023", lastUsed: "Just now" },
    { id: "pk_test_11029...", name: "Dev Environment", created: "Nov 05, 2023", lastUsed: "2 days ago" }
  ]);

  const copyKey = (key) => {
    navigator.clipboard.writeText(key);
    alert("API Key copied to clipboard.");
  };

  return (
    <Section title="API Access" description="Manage programmatic access keys for the REST API and Python SDK.">
      <div className="flex justify-between items-center bg-indigo-900/20 border border-indigo-500/30 p-6 rounded-2xl mb-6">
        <div>
          <h3 className="font-bold text-white text-lg">Developer Documentation</h3>
          <p className="text-indigo-200 text-sm mt-1">Read the integration guide to connect external pipelines.</p>
        </div>
        <button className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-lg text-sm hover:bg-indigo-500 transition-colors">
          View Docs
        </button>
      </div>

      <div className="space-y-4">
        {keys.map((key, i) => (
          <div key={i} className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-center justify-between group hover:border-slate-600 transition-all">
            <div className="flex items-center gap-5">
              <div className="p-3 bg-slate-800 rounded-lg text-slate-400 group-hover:text-indigo-400 group-hover:bg-indigo-500/10 transition-colors">
                <Key size={20} />
              </div>
              <div>
                <h4 className="font-bold text-white text-sm flex items-center gap-2">
                  {key.name}
                  {i === 0 && <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20 uppercase font-bold">Active</span>}
                </h4>
                <div className="flex items-center gap-3 mt-1.5">
                  <code className="bg-slate-950 px-2 py-1 rounded text-xs font-mono text-slate-400 border border-slate-800 select-all">{key.id}</code>
                  <span className="text-[10px] text-slate-600">• Last used {key.lastUsed}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={() => copyKey(key.id)} className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors" title="Copy Key">
                <Download size={16} />
              </button>
              <button className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors" title="Rotate Key">
                <RefreshCw size={16} />
              </button>
              <button className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors" title="Revoke Key">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
        
        <button className="w-full py-4 border-2 border-dashed border-slate-800 rounded-xl text-slate-500 font-bold text-sm hover:border-indigo-500 hover:text-indigo-400 hover:bg-indigo-500/5 transition-all flex items-center justify-center gap-2">
          <Plus size={18} /> Generate New Secret Key
        </button>
      </div>
    </Section>
  );
};

// ============================================================================
// 3. MAIN PAGE CONTROLLER
// ============================================================================

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('general');

  // Tab Content Mapping
  const renderContent = () => {
    switch (activeTab) {
      case 'general': return <GeneralSettings />;
      case 'compute': return <ComputeSettings />;
      case 'api': return <APISettings />;
      case 'billing': return (
        <div className="flex flex-col items-center justify-center h-96 text-slate-500 border-2 border-dashed border-slate-800 rounded-2xl bg-slate-900/30">
          <CreditCard size={48} className="mb-4 opacity-50" />
          <h3 className="text-xl font-bold text-white">Enterprise Billing</h3>
          <p className="mt-2">Contact sales@moleculemind.ai to manage your subscription.</p>
        </div>
      );
      default: return <GeneralSettings />;
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto pb-20">
      
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">System Configuration</h1>
        <p className="text-slate-400 text-lg">Manage global preferences, compute resources, and security protocols.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Sidebar Navigation */}
        <div className="lg:col-span-3">
          <nav className="space-y-1 sticky top-24">
            <div className="px-4 py-2 text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Account</div>
            <TabButton active={activeTab === 'general'} onClick={() => setActiveTab('general')} icon={User} label="Profile & Org" />
            <TabButton active={activeTab === 'billing'} onClick={() => setActiveTab('billing')} icon={CreditCard} label="Billing & Usage" />
            
            <div className="h-px bg-slate-800 my-4 mx-4" />
            
            <div className="px-4 py-2 text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Workspace</div>
            <TabButton active={activeTab === 'compute'} onClick={() => setActiveTab('compute')} icon={Server} label="Compute Engine" badge="Online" />
            <TabButton active={activeTab === 'api'} onClick={() => setActiveTab('api')} icon={Key} label="API Keys" />
            <TabButton active={false} onClick={() => {}} icon={Bell} label="Notifications" />
            <TabButton active={false} onClick={() => {}} icon={Shield} label="Security Log" />
            
            <div className="mt-8 px-4">
              <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
                <h4 className="text-xs font-bold text-white mb-1">Need Help?</h4>
                <p className="text-[10px] text-slate-500 mb-3">Check our documentation for advanced configuration guides.</p>
                <button className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg transition-colors">
                  Open Documentation
                </button>
              </div>
            </div>
          </nav>
        </div>

        {/* Content Area */}
        <div className="lg:col-span-9">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>

      </div>
    </div>
  );
}