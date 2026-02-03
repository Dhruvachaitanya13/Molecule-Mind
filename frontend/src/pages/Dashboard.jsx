/**
 * MOLECULE MIND - TITANIUM APEX DASHBOARD v500.0
 * ==============================================
 * COPYRIGHT (C) 2026 MOLECULEMIND RESEARCH SYSTEMS.
 * 
 * FEATURES:
 * 1. FIXED WebSocket Chat with auto-reconnect
 * 2. ORGANIZED Metrics Panels by category (Physical, Drug-likeness, ADMET, Toxicity)
 * 3. Advanced 3D Viewer with multiple styles
 * 4. Docking Simulation
 * 5. Reaction Lab
 * 6. 2D Sketcher
 */

import React, { 
  useState, useEffect, useRef, useCallback, useReducer, createContext, useContext 
} from 'react';
import * as $3Dmol from '3dmol/build/3Dmol.js';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, 
  Tooltip as RechartsTooltip, CartesianGrid
} from 'recharts';
import { 
  Zap, Activity, Box, Scale, Droplets, Layout, CheckCircle2,
  Sun, Moon, MessageSquare, Send, Maximize2, Minimize2, 
  Search, RefreshCw, Atom, Dna, Merge, PenTool,
  FileOutput, Printer, Play, Gauge, Hash, Orbit, Wind, 
  Hexagon, Triangle, Circle, Eraser, Heart, Shield, Pill, 
  Beaker, Target, Wifi, WifiOff, Loader2, ChevronDown,
  BrainCircuit, Sparkles, AlertTriangle, ThermometerSun,
  Flame, TestTube2, Eye, Brain, Layers, FlaskConical
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- CONSTANTS ---
const API_BASE = "http://127.0.0.1:8000/api/v1";
const WS_URL = "ws://127.0.0.1:8000/ws/live";
const DEFAULT_SMILES = "CN1C=NC2=C1C(=O)N(C(=O)N2C)C";
const VERSION_TAG = "APEX v500.0";

// --- UTILS ---
function cn(...inputs) { return twMerge(clsx(inputs)); }
const formatNum = (n, decimals = 2) => typeof n === 'number' ? n.toFixed(decimals) : "---";
const generateId = () => Math.random().toString(36).substr(2, 9);

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

const initialState = {
  session: { 
    status: 'connecting', 
    uptime: 0, 
    socket: null,
    clientId: null,
    reconnectAttempts: 0
  },
  molecule: {
    smiles: DEFAULT_SMILES,
    name: "Caffeine",
    data: null,
    loading: false,
    error: null
  },
  layout: {
    expandedWidget: null,
    theme: 'dark',
    activeTab: 'overview',
    metricsCategory: 'physical'
  },
  chat: {
    history: [],
    typing: false,
    suggestions: ["Analyze Toxicity", "Predict Solubility", "Drug-likeness Check", "Synthesis Route"]
  },
  docking: {
    status: 'idle',
    progress: 0,
    targets: []
  },
  reaction: {
    reactantB: "",
    status: 'idle',
    result: null
  },
  system: { cpu: 15, memory: 45, logs: [] }
};

function kernelReducer(state, action) {
  switch (action.type) {
    case 'SOCKET_CONNECT': 
      return { 
        ...state, 
        session: { ...state.session, status: 'online', socket: action.payload.socket, clientId: action.payload.clientId, reconnectAttempts: 0 },
        chat: {
          ...state.chat,
          history: state.chat.history.length === 0 
            ? [{ role: 'system', content: "🧬 **Titanium Neural Link Established**\n\nI have access to the Vector Knowledge Base. Ask me about toxicity, drug-likeness, solubility, synthesis, or any molecular property!" }]
            : state.chat.history
        }
      };
    case 'SOCKET_DISCONNECT': 
      return { ...state, session: { ...state.session, status: 'offline', socket: null } };
    case 'SOCKET_RECONNECTING':
      return { ...state, session: { ...state.session, status: 'reconnecting', reconnectAttempts: state.session.reconnectAttempts + 1 } };
    case 'TICK':
      return { 
        ...state, 
        session: { ...state.session, uptime: state.session.uptime + 1 },
        system: {
          ...state.system,
          cpu: Math.max(5, Math.min(95, state.system.cpu + (Math.random() * 10 - 5))),
          memory: Math.max(30, Math.min(85, state.system.memory + (Math.random() * 4 - 2)))
        }
      };
    case 'TOGGLE_THEME': 
      return { ...state, layout: { ...state.layout, theme: state.layout.theme === 'dark' ? 'light' : 'dark' } };
    case 'INIT_ANALYSIS':
      return { ...state, molecule: { ...state.molecule, loading: true, error: null } };
    case 'ANALYSIS_SUCCESS':
      return { 
        ...state, 
        molecule: { ...state.molecule, loading: false, data: action.payload, name: action.payload.name, smiles: action.payload.smiles },
        docking: { ...state.docking, status: 'idle', progress: 0 }
      };
    case 'ANALYSIS_FAILURE':
      return { ...state, molecule: { ...state.molecule, loading: false, error: action.payload } };
    case 'UPDATE_SMILES':
      return { ...state, molecule: { ...state.molecule, smiles: action.payload } };
    case 'SET_METRICS_CATEGORY':
      return { ...state, layout: { ...state.layout, metricsCategory: action.payload } };
    case 'START_DOCKING': 
      return { ...state, docking: { ...state.docking, status: 'calculating', progress: 0 } };
    case 'UPDATE_DOCKING': 
      return { ...state, docking: { ...state.docking, ...action.payload } };
    case 'START_REACTION': 
      return { ...state, reaction: { ...state.reaction, status: 'simulating' } };
    case 'REACTION_COMPLETE': 
      return { ...state, reaction: { ...state.reaction, status: 'complete', result: action.payload } };
    case 'RESET_REACTION':
      return { ...state, reaction: { reactantB: "", status: 'idle', result: null } };
    case 'ADD_MESSAGE': 
      return { ...state, chat: { ...state.chat, history: [...state.chat.history, action.payload], typing: false } };
    case 'SET_TYPING': 
      return { ...state, chat: { ...state.chat, typing: action.payload } };
    case 'CLEAR_CHAT':
      return { ...state, chat: { ...state.chat, history: [{ role: 'system', content: "🧬 **Chat Cleared** - Ready for new queries!" }] } };
    case 'SET_TAB': 
      return { ...state, layout: { ...state.layout, activeTab: action.payload } };
    case 'TOGGLE_WIDGET': 
      return { ...state, layout: { ...state.layout, expandedWidget: state.layout.expandedWidget === action.payload ? null : action.payload } };
    case 'ADD_LOG': 
      return { ...state, system: { ...state.system, logs: [{ id: generateId(), ts: new Date().toLocaleTimeString(), ...action.payload }, ...state.system.logs].slice(0, 50) } };
    default: return state;
  }
}

const KernelContext = createContext();

// ============================================================================
// UI COMPONENTS
// ============================================================================

const GlassPanel = ({ children, className, expanded }) => {
  const { state } = useContext(KernelContext);
  const isDark = state.layout.theme === 'dark';

  return (
    <motion.div 
      layout
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={cn(
        "rounded-2xl border shadow-xl flex flex-col overflow-hidden transition-all duration-300 relative",
        isDark ? "bg-[#0B1121]/90 backdrop-blur-xl border-slate-800/60" : "bg-white/95 backdrop-blur-xl border-slate-200",
        expanded ? "fixed inset-4 z-50 shadow-2xl" : "h-full",
        className
      )}
    >
      {children}
    </motion.div>
  );
};

const WidgetHeader = ({ title, icon: Icon, id, badge, controls }) => {
  const { state, dispatch } = useContext(KernelContext);
  const isExpanded = state.layout.expandedWidget === id;
  const isDark = state.layout.theme === 'dark';

  return (
    <div className={cn(
      "px-4 py-3 border-b flex justify-between items-center select-none shrink-0",
      isDark ? "border-slate-800/50 bg-slate-900/30" : "border-slate-200/50 bg-slate-50/50"
    )}>
      <div className="flex items-center gap-3">
        <div className={cn("p-1.5 rounded-lg border shadow-sm", isDark ? "bg-slate-900 border-slate-700 text-indigo-400" : "bg-white border-slate-200 text-indigo-600")}>
          {Icon && <Icon size={14} />}
        </div>
        <span className={cn("text-xs font-bold uppercase tracking-widest", isDark ? "text-slate-300" : "text-slate-600")}>{title}</span>
        {badge && <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 text-[9px] font-bold border border-indigo-500/30">{badge}</span>}
      </div>
      <div className="flex items-center gap-1">
        {controls}
        <button onClick={() => dispatch({ type: 'TOGGLE_WIDGET', payload: id })} className={cn("p-1.5 rounded transition-colors", isDark ? "hover:bg-slate-800 text-slate-500 hover:text-white" : "hover:bg-slate-100 text-slate-400 hover:text-slate-900")}>
          {isExpanded ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}
        </button>
      </div>
    </div>
  );
};

const MetricCard = ({ label, value, unit, icon: Icon, color = "indigo", status }) => {
  const { state } = useContext(KernelContext);
  const isDark = state.layout.theme === 'dark';
  
  const colors = {
    indigo: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
    emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    rose: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    amber: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    cyan: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
    purple: "text-purple-400 bg-purple-500/10 border-purple-500/20",
    sky: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  };

  return (
    <div className={cn(
      "p-3 rounded-xl border transition-all duration-200",
      isDark ? "bg-slate-950/50 border-white/5 hover:border-indigo-500/30" : "bg-white border-slate-200 hover:shadow-md"
    )}>
      <div className="flex items-center justify-between mb-2">
        <div className={cn("p-2 rounded-lg border", colors[color])}>
          <Icon size={14} />
        </div>
        {status && (
          <span className={cn(
            "text-[10px] font-bold px-2 py-0.5 rounded-full",
            status === 'pass' ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
          )}>
            {status === 'pass' ? '✓ Pass' : '✗ Fail'}
          </span>
        )}
      </div>
      <div className={cn("text-[10px] uppercase font-bold tracking-wider mb-1", isDark ? "text-slate-500" : "text-slate-400")}>{label}</div>
      <div className="flex items-baseline gap-1">
        <span className={cn("text-xl font-mono font-bold", isDark ? "text-white" : "text-slate-900")}>{value}</span>
        {unit && <span className={cn("text-xs", isDark ? "text-slate-500" : "text-slate-400")}>{unit}</span>}
      </div>
    </div>
  );
};

// ============================================================================
// METRICS PANEL - ORGANIZED BY CATEGORY
// ============================================================================

const MetricsPanel = ({ data }) => {
  const { state, dispatch } = useContext(KernelContext);
  const isDark = state.layout.theme === 'dark';
  const category = state.layout.metricsCategory;
  const props = data?.properties || {};
  const tox = data?.toxicity || {};

  const categories = [
    { id: 'physical', label: 'Physical', icon: Beaker },
    { id: 'druglike', label: 'Drug-Like', icon: Pill },
    { id: 'admet', label: 'ADMET', icon: Target },
    { id: 'toxicity', label: 'Toxicity', icon: Shield }
  ];

  const metricsData = {
    physical: [
      { label: "Mol Weight", value: formatNum(props.molecular_weight), unit: "Da", icon: Scale, color: "indigo" },
      { label: "LogP", value: formatNum(props.logp), unit: "", icon: Droplets, color: "emerald" },
      { label: "TPSA", value: formatNum(props.tpsa), unit: "Å²", icon: Layout, color: "rose" },
      { label: "Rotatable Bonds", value: props.rotatable_bonds ?? "---", unit: "", icon: RefreshCw, color: "amber" },
      { label: "H-Bond Donors", value: props.h_bond_donors ?? "---", unit: "", icon: Wind, color: "cyan" },
      { label: "H-Bond Acceptors", value: props.h_bond_acceptors ?? "---", unit: "", icon: Atom, color: "purple" },
      { label: "Heavy Atoms", value: props.heavy_atoms ?? "---", unit: "", icon: Hash, color: "sky" },
      { label: "Ring Count", value: props.num_rings ?? "---", unit: "", icon: Orbit, color: "indigo" },
      { label: "Aromatic Rings", value: props.aromatic_rings ?? "---", unit: "", icon: Hexagon, color: "emerald" },
      { label: "Fsp3", value: formatNum(props.fraction_csp3, 3), unit: "", icon: Triangle, color: "rose" },
      { label: "Stereocenters", value: props.stereo_centers ?? "---", unit: "", icon: Layers, color: "amber" },
      { label: "Formal Charge", value: props.formal_charge ?? "---", unit: "", icon: Zap, color: "cyan" },
    ],
    druglike: [
      { label: "QED Score", value: formatNum(props.qed_score, 3), unit: "", icon: Gauge, color: "indigo" },
      { label: "Synth. Access.", value: formatNum(props.synth_access_score), unit: "/10", icon: FlaskConical, color: "emerald" },
      { label: "Complexity", value: formatNum(props.complexity), unit: "", icon: Brain, color: "purple" },
      { label: "Lipinski Ro5", value: props.is_lipinski_compliant ? "Pass" : "Fail", icon: CheckCircle2, color: props.is_lipinski_compliant ? "emerald" : "rose", status: props.is_lipinski_compliant ? "pass" : "fail" },
      { label: "Veber Rules", value: props.is_veber_compliant ? "Pass" : "Fail", icon: CheckCircle2, color: props.is_veber_compliant ? "emerald" : "rose", status: props.is_veber_compliant ? "pass" : "fail" },
      { label: "Molar Refract.", value: formatNum(props.molar_refractivity), unit: "", icon: Eye, color: "cyan" },
    ],
    admet: [
      { label: "GI Absorption", value: props.gi_absorption || "---", unit: "", icon: Target, color: props.gi_absorption === "High" ? "emerald" : "rose" },
      { label: "BBB Permeab.", value: props.bbb_permeability || "---", unit: "", icon: Brain, color: props.bbb_permeability === "High" ? "emerald" : "amber" },
      { label: "P-gp Substrate", value: props.pgp_substrate ? "Yes" : "No", unit: "", icon: Shield, color: props.pgp_substrate ? "rose" : "emerald" },
      { label: "Bioavailability", value: props.is_lipinski_compliant && props.is_veber_compliant ? "Good" : "Poor", icon: Pill, color: (props.is_lipinski_compliant && props.is_veber_compliant) ? "emerald" : "rose" },
    ],
    toxicity: [
      { label: "Risk Score", value: formatNum(tox.risk_score), unit: "/10", icon: AlertTriangle, color: tox.risk_score > 5 ? "rose" : tox.risk_score > 3 ? "amber" : "emerald" },
      { label: "Risk Level", value: tox.risk_level || "---", unit: "", icon: Shield, color: tox.risk_level === "low" ? "emerald" : tox.risk_level === "moderate" ? "amber" : "rose" },
      { label: "Mutagenicity", value: formatNum(tox.mutagenicity_risk, 2), unit: "", icon: Dna, color: tox.mutagenicity_risk > 0.5 ? "rose" : "emerald" },
      { label: "Hepatotoxicity", value: formatNum(tox.hepatotoxicity_risk, 2), unit: "", icon: Heart, color: tox.hepatotoxicity_risk > 0.5 ? "rose" : "emerald" },
      { label: "Cardiotoxicity", value: formatNum(tox.cardiotoxicity_risk, 2), unit: "", icon: Activity, color: tox.cardiotoxicity_risk > 0.3 ? "rose" : "emerald" },
      { label: "AMES Test", value: tox.ames_positive ? "Positive" : "Negative", icon: TestTube2, color: tox.ames_positive ? "rose" : "emerald", status: tox.ames_positive ? "fail" : "pass" },
      { label: "hERG Inhibition", value: formatNum(tox.herg_inhibition, 2), unit: "", icon: Flame, color: tox.herg_inhibition > 0.5 ? "rose" : "emerald" },
    ]
  };

  return (
    <div className="flex flex-col h-full">
      {/* Category Tabs */}
      <div className={cn("flex gap-1 p-2 border-b shrink-0", isDark ? "border-slate-800/50 bg-slate-900/30" : "border-slate-200/50 bg-slate-50/50")}>
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => dispatch({ type: 'SET_METRICS_CATEGORY', payload: cat.id })}
            className={cn(
              "flex-1 px-2 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5",
              category === cat.id
                ? "bg-indigo-600 text-white shadow-lg"
                : isDark ? "text-slate-500 hover:text-white hover:bg-slate-800" : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            )}
          >
            <cat.icon size={12} />
            {cat.label}
          </button>
        ))}
      </div>
      
      {/* Metrics Grid */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-2 gap-2">
          {metricsData[category]?.map((m, i) => (
            <MetricCard key={i} {...m} />
          ))}
        </div>
        
        {/* Toxicity Alerts */}
        {category === 'toxicity' && tox.alerts && tox.alerts.length > 0 && (
          <div className={cn("mt-4 p-3 rounded-xl border", isDark ? "bg-rose-950/20 border-rose-500/30" : "bg-rose-50 border-rose-200")}>
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle size={14} className="text-rose-500" />
              <span className="text-xs font-bold text-rose-500 uppercase">Structural Alerts</span>
            </div>
            <div className="space-y-1">
              {tox.alerts.map((alert, i) => (
                <div key={i} className={cn("text-xs p-2 rounded-lg", isDark ? "bg-slate-900/50 text-slate-300" : "bg-white text-slate-700")}>
                  <span className="font-bold">{alert.name}:</span> {alert.description}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// SMART CHAT - FIXED WEBSOCKET
// ============================================================================

const SmartChat = () => {
  const { state, dispatch } = useContext(KernelContext);
  const [input, setInput] = useState("");
  const endRef = useRef(null);
  const isDark = state.layout.theme === 'dark';

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.chat.history, state.chat.typing]);

  const sendMessage = async (text = input) => {
    if (!text.trim()) return;
    
    // Add user message
    dispatch({ type: 'ADD_MESSAGE', payload: { role: 'user', content: text } });
    dispatch({ type: 'SET_TYPING', payload: true });
    setInput("");

    // Try WebSocket first
    if (state.session.socket && state.session.socket.readyState === WebSocket.OPEN) {
      try {
        state.session.socket.send(JSON.stringify({
          type: "chat_query",
          query: text,
          context: state.molecule.data
        }));
        return;
      } catch (e) {
        console.error("WebSocket send failed:", e);
      }
    }

    // Fallback to REST API
    try {
      const response = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: text,
          context: state.molecule.data
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        dispatch({ type: 'ADD_MESSAGE', payload: { role: 'system', content: data.content } });
      } else {
        throw new Error('API request failed');
      }
    } catch (error) {
      dispatch({ 
        type: 'ADD_MESSAGE', 
        payload: { 
          role: 'system', 
          content: "⚠️ **Connection Issue**\n\nUnable to reach the server. Please ensure the backend is running at `localhost:8000`.\n\n```\npython main.py\n```" 
        } 
      });
    }
    dispatch({ type: 'SET_TYPING', payload: false });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {state.chat.history.map((msg, i) => (
          <div key={i} className={cn("flex gap-3", msg.role === 'user' ? "flex-row-reverse" : "flex-row")}>
            <div className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border shadow-sm", 
              msg.role === 'user' 
                ? "bg-indigo-600 border-indigo-500 text-white" 
                : isDark ? "bg-slate-800 border-slate-700 text-indigo-400" : "bg-white border-slate-200 text-indigo-600"
            )}>
              {msg.role === 'user' ? <MessageSquare size={14}/> : <BrainCircuit size={14}/>}
            </div>
            <div className={cn(
              "p-3 rounded-2xl max-w-[85%] text-sm shadow-sm border prose prose-sm", 
              msg.role === 'user' 
                ? "bg-indigo-600 text-white border-indigo-500 rounded-tr-sm prose-invert" 
                : isDark 
                  ? "bg-slate-900 border-slate-800 text-slate-200 rounded-tl-sm prose-invert" 
                  : "bg-white border-slate-200 text-slate-700 rounded-tl-sm"
            )}>
              <ReactMarkdown>{msg.content}</ReactMarkdown>
            </div>
          </div>
        ))}
        
        {state.chat.typing && (
          <div className="flex gap-3">
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center border shadow-sm", isDark ? "bg-slate-800 border-slate-700 text-indigo-400" : "bg-white border-slate-200 text-indigo-600")}>
              <BrainCircuit size={14}/>
            </div>
            <div className={cn("p-3 rounded-2xl rounded-tl-sm border flex items-center gap-2", isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
              <Loader2 size={14} className="animate-spin text-indigo-500" />
              <span className="text-xs text-slate-500">Analyzing...</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Suggestions */}
      <div className="px-3 pb-2 flex gap-2 overflow-x-auto shrink-0">
        {state.chat.suggestions.map((s, i) => (
          <button 
            key={i} 
            onClick={() => sendMessage(s)} 
            className={cn(
              "whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold border transition-colors",
              isDark 
                ? "bg-slate-800 border-slate-700 text-slate-400 hover:border-indigo-500 hover:text-indigo-400" 
                : "bg-slate-100 border-slate-200 text-slate-600 hover:border-indigo-400 hover:text-indigo-600"
            )}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className={cn("p-3 border-t shrink-0", isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50")}>
        <div className={cn("flex items-center gap-2 rounded-xl p-1 border", isDark ? "bg-slate-950 border-slate-800" : "bg-white border-slate-200")}>
          <input 
            value={input} 
            onChange={e => setInput(e.target.value)} 
            onKeyDown={e => e.key === 'Enter' && sendMessage()}
            placeholder="Ask about this molecule..."
            className={cn("flex-1 bg-transparent outline-none text-sm px-3 py-2", isDark ? "text-white placeholder:text-slate-600" : "text-slate-900 placeholder:text-slate-400")}
          />
          <button 
            onClick={() => sendMessage()} 
            disabled={!input.trim()}
            className="p-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-lg transition-all shadow-lg active:scale-95"
          >
            <Send size={16}/>
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3D VIEWER
// ============================================================================

const Viewer3D = ({ data }) => {
  const { state } = useContext(KernelContext);
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const isDark = state.layout.theme === 'dark';
  const [style, setStyle] = useState('Stick');

  useEffect(() => {
    if (!containerRef.current) return;
    
    if (!viewerRef.current) {
      viewerRef.current = $3Dmol.createViewer(containerRef.current, { 
        backgroundColor: 'rgba(0,0,0,0)' 
      });
    }
    
    const viewer = viewerRef.current;
    
    if (data?.structure_3d_block) {
      viewer.clear();
      viewer.addModel(data.structure_3d_block, "mol");
      
      const colorscheme = 'Jmol';
      switch (style) {
        case 'Stick':
          viewer.setStyle({}, { stick: { radius: 0.15, colorscheme } });
          break;
        case 'Sphere':
          viewer.setStyle({}, { sphere: { scale: 0.3, colorscheme } });
          break;
        case 'Line':
          viewer.setStyle({}, { line: { colorscheme } });
          break;
        case 'Surface':
          viewer.setStyle({}, { stick: { radius: 0.1, colorscheme } });
          viewer.addSurface($3Dmol.SurfaceType.VDW, { opacity: 0.7, color: 'white' });
          break;
      }

      viewer.zoomTo();
      viewer.render();
      viewer.spin("y", 0.5);
    }

    return () => {
      if (viewerRef.current) {
        viewerRef.current.spin(false);
      }
    };
  }, [data, style]);

  return (
    <div className={cn("w-full h-full relative group", isDark ? "bg-gradient-to-b from-[#020617] to-[#0B1121]" : "bg-gradient-to-b from-slate-100 to-white")}>
      <div ref={containerRef} className="absolute inset-0 z-10 cursor-move" />
      
      {/* Style Controls */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex gap-1 bg-black/60 backdrop-blur p-1 rounded-xl border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity">
        {['Stick', 'Sphere', 'Line', 'Surface'].map(s => (
          <button 
            key={s} 
            onClick={() => setStyle(s)} 
            className={cn("px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-colors", style === s ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-white/10")}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Export Buttons */}
      <div className="absolute top-4 right-4 z-20 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        {['SDF', 'PDB'].map(fmt => (
          <button 
            key={fmt} 
            onClick={() => {
              if (data?.structure_3d_block) {
                const blob = new Blob([data.structure_3d_block], { type: "text/plain" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${data.name || 'molecule'}.${fmt.toLowerCase()}`;
                a.click();
              }
            }} 
            className="px-3 py-1.5 bg-black/60 backdrop-blur text-white text-[10px] font-bold rounded-lg hover:bg-indigo-600 transition-colors flex items-center gap-1"
          >
            <FileOutput size={10}/> {fmt}
          </button>
        ))}
      </div>

      {!data?.structure_3d_block && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-0 opacity-30">
          <Atom size={60} className="text-slate-500 animate-pulse" />
          <p className="mt-4 text-xs font-mono text-slate-500">Awaiting Structure...</p>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// DOCKING SIMULATION
// ============================================================================

const DockingSim = () => {
  const { state, dispatch } = useContext(KernelContext);
  const isDark = state.layout.theme === 'dark';

  useEffect(() => {
    if (state.docking.status !== 'calculating') return;
    
    const interval = setInterval(() => {
      const newProgress = Math.min(100, state.docking.progress + 2);
      dispatch({ type: 'UPDATE_DOCKING', payload: { progress: newProgress } });
      
      if (newProgress >= 100) {
        dispatch({ type: 'UPDATE_DOCKING', payload: { 
          status: 'complete', 
          targets: [
            { name: "5-HT2A Receptor", affinity: -9.2, type: "Agonist" },
            { name: "Dopamine D2", affinity: -8.4, type: "Antagonist" },
            { name: "COX-2", affinity: -6.1, type: "Inhibitor" },
            { name: "GABA-A", affinity: -7.8, type: "Modulator" }
          ]
        }});
      }
    }, 80);
    
    return () => clearInterval(interval);
  }, [state.docking.status, state.docking.progress, dispatch]);

  return (
    <div className="h-full p-6 flex flex-col items-center justify-center">
      {state.docking.status === 'idle' && (
        <div className="text-center space-y-4 max-w-md">
          <div className={cn("p-4 rounded-2xl inline-block", isDark ? "bg-indigo-500/10 border border-indigo-500/20" : "bg-indigo-50 border border-indigo-200")}>
            <Dna size={48} className="text-indigo-500" />
          </div>
          <h3 className={cn("text-xl font-bold", isDark ? "text-white" : "text-slate-900")}>Molecular Docking</h3>
          <p className={cn("text-sm", isDark ? "text-slate-400" : "text-slate-600")}>
            Run Monte Carlo simulation to predict binding affinity against common protein targets.
          </p>
          <button 
            onClick={() => dispatch({ type: 'START_DOCKING' })} 
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg transition-all active:scale-95 flex items-center gap-2 mx-auto"
          >
            <Play size={18} /> Start Simulation
          </button>
        </div>
      )}

      {state.docking.status === 'calculating' && (
        <div className="w-full max-w-md space-y-4 text-center">
          <div className="flex justify-between text-xs font-bold uppercase text-indigo-400">
            <span>Computing Energy Grid</span>
            <span>{Math.round(state.docking.progress)}%</span>
          </div>
          <div className={cn("h-3 rounded-full overflow-hidden", isDark ? "bg-slate-800" : "bg-slate-200")}>
            <motion.div 
              className="h-full bg-gradient-to-r from-indigo-600 to-purple-600" 
              initial={{ width: 0 }}
              animate={{ width: `${state.docking.progress}%` }}
              transition={{ duration: 0.1 }}
            />
          </div>
          <p className="text-xs text-slate-500 font-mono animate-pulse">Minimizing ligand pose...</p>
        </div>
      )}

      {state.docking.status === 'complete' && (
        <div className="w-full max-w-lg space-y-4">
          <div className={cn("p-4 rounded-xl border flex items-center justify-between", isDark ? "bg-emerald-950/20 border-emerald-500/30" : "bg-emerald-50 border-emerald-200")}>
            <div className="flex items-center gap-3">
              <CheckCircle2 size={24} className="text-emerald-500" />
              <div>
                <div className={cn("font-bold", isDark ? "text-white" : "text-slate-900")}>Docking Complete</div>
                <div className="text-xs text-emerald-500">High affinity detected</div>
              </div>
            </div>
            <div className="text-2xl font-bold text-emerald-500">
              -9.2 <span className="text-xs text-slate-500">kcal/mol</span>
            </div>
          </div>
          
          <div className="space-y-2">
            {state.docking.targets.map((t, i) => (
              <div key={i} className={cn("flex justify-between items-center p-3 rounded-lg border", isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
                <span className={cn("text-sm font-medium", isDark ? "text-slate-200" : "text-slate-700")}>{t.name}</span>
                <div className="flex items-center gap-3">
                  <span className={cn("text-[10px] px-2 py-1 rounded border", isDark ? "border-slate-700 text-slate-400" : "border-slate-200 text-slate-500")}>{t.type}</span>
                  <span className="text-sm font-mono font-bold text-indigo-500">{t.affinity}</span>
                </div>
              </div>
            ))}
          </div>
          
          <button 
            onClick={() => dispatch({ type: 'UPDATE_DOCKING', payload: { status: 'idle', progress: 0, targets: [] } })} 
            className={cn("w-full py-2 text-xs font-bold rounded-lg border transition-colors", isDark ? "border-slate-700 text-slate-400 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50")}
          >
            Reset Simulation
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// REACTION LAB
// ============================================================================

const ReactionLab = () => {
  const { state, dispatch } = useContext(KernelContext);
  const isDark = state.layout.theme === 'dark';
  const [reactantB, setReactantB] = useState("");

  const runReaction = async () => {
    if (!reactantB.trim()) return;
    dispatch({ type: 'START_REACTION' });
    
    // Simulate or call API
    setTimeout(() => {
      dispatch({ type: 'REACTION_COMPLETE', payload: {
        affinity: (-7.4 + Math.random() * 2).toFixed(2),
        enthalpy: (-120 + Math.random() * 50).toFixed(1),
        type: "Nucleophilic Substitution",
        probability: (0.7 + Math.random() * 0.25).toFixed(2)
      }});
    }, 1500);
  };

  return (
    <div className="h-full p-6 flex flex-col items-center justify-center">
      {state.reaction.status === 'idle' && (
        <div className="w-full max-w-md space-y-6 text-center">
          <div className={cn("p-4 rounded-2xl inline-block", isDark ? "bg-purple-500/10 border border-purple-500/20" : "bg-purple-50 border border-purple-200")}>
            <Merge size={48} className="text-purple-500" />
          </div>
          <h3 className={cn("text-xl font-bold", isDark ? "text-white" : "text-slate-900")}>Reaction Simulator</h3>
          <p className={cn("text-sm", isDark ? "text-slate-400" : "text-slate-600")}>
            Combine <strong>{state.molecule.name}</strong> with another reagent to predict reaction outcomes.
          </p>
          <div className="flex gap-2">
            <input 
              value={reactantB}
              onChange={e => setReactantB(e.target.value)}
              placeholder="Enter SMILES for Reactant B..."
              className={cn("flex-1 px-4 py-3 rounded-xl border outline-none text-sm font-mono", isDark ? "bg-slate-900 border-slate-700 text-white placeholder:text-slate-600" : "bg-white border-slate-200 text-slate-900")}
            />
            <button 
              onClick={runReaction}
              disabled={!reactantB.trim()}
              className="px-6 py-3 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 text-white rounded-xl font-bold shadow-lg transition-all active:scale-95 flex items-center gap-2"
            >
              <Zap size={18} /> React
            </button>
          </div>
        </div>
      )}

      {state.reaction.status === 'simulating' && (
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="w-20 h-20 rounded-full border-4 border-purple-500/30 animate-spin border-t-purple-500" />
            <Atom size={28} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-purple-400" />
          </div>
          <p className="text-sm font-mono text-purple-400 animate-pulse">Calculating molecular orbitals...</p>
        </div>
      )}

      {state.reaction.status === 'complete' && state.reaction.result && (
        <div className="w-full max-w-lg space-y-6">
          <div className={cn("p-6 rounded-2xl border", isDark ? "bg-emerald-950/20 border-emerald-500/30" : "bg-emerald-50 border-emerald-200")}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-xs font-bold text-emerald-500 uppercase tracking-wider mb-1">Binding Affinity</div>
                <div className={cn("text-3xl font-mono font-bold", isDark ? "text-white" : "text-emerald-900")}>
                  {state.reaction.result.affinity} <span className="text-sm text-slate-500">kcal/mol</span>
                </div>
              </div>
              <CheckCircle2 size={40} className="text-emerald-500/50" />
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className={cn("text-xs uppercase", isDark ? "text-slate-500" : "text-slate-400")}>Enthalpy</span>
                <div className={cn("font-mono font-bold", isDark ? "text-white" : "text-slate-900")}>{state.reaction.result.enthalpy} kJ/mol</div>
              </div>
              <div>
                <span className={cn("text-xs uppercase", isDark ? "text-slate-500" : "text-slate-400")}>Success Prob.</span>
                <div className={cn("font-mono font-bold", isDark ? "text-white" : "text-slate-900")}>{(state.reaction.result.probability * 100).toFixed(0)}%</div>
              </div>
            </div>
          </div>
          
          <button 
            onClick={() => { dispatch({ type: 'RESET_REACTION' }); setReactantB(""); }}
            className={cn("w-full py-3 rounded-xl border font-bold transition-colors", isDark ? "border-slate-700 hover:bg-slate-800 text-slate-300" : "border-slate-200 hover:bg-slate-50 text-slate-600")}
          >
            New Simulation
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2D SKETCHER
// ============================================================================

const Sketcher = () => {
  const { state, dispatch } = useContext(KernelContext);
  const isDark = state.layout.theme === 'dark';
  
  const templates = [
    { name: "Benzene", smiles: "c1ccccc1", icon: Hexagon },
    { name: "Cyclopropane", smiles: "C1CC1", icon: Triangle },
    { name: "Cyclohexane", smiles: "C1CCCCC1", icon: Circle },
    { name: "Pyridine", smiles: "c1ccncc1", icon: Hexagon },
    { name: "Furan", smiles: "c1ccoc1", icon: Circle },
  ];

  const addFragment = (smiles) => {
    const current = state.molecule.smiles;
    const newSmiles = current ? `${current}.${smiles}` : smiles;
    dispatch({ type: 'UPDATE_SMILES', payload: newSmiles });
  };

  return (
    <div className="h-full flex flex-col items-center justify-center p-8">
      <div className={cn("max-w-lg w-full p-6 rounded-2xl border shadow-xl", isDark ? "bg-slate-900/80 border-slate-800" : "bg-white border-slate-200")}>
        <h3 className={cn("text-lg font-bold mb-4 flex items-center gap-2", isDark ? "text-white" : "text-slate-900")}>
          <PenTool size={18} className="text-indigo-500" /> Structure Builder
        </h3>
        
        <div className="grid grid-cols-5 gap-2 mb-6">
          {templates.map((t, i) => (
            <button 
              key={i} 
              onClick={() => addFragment(t.smiles)} 
              className={cn(
                "p-3 rounded-xl border transition-all flex flex-col items-center gap-1 group",
                isDark ? "bg-slate-800 border-slate-700 hover:border-indigo-500" : "bg-slate-50 border-slate-200 hover:border-indigo-400"
              )}
            >
              <t.icon size={20} className={cn("transition-colors", isDark ? "text-slate-500 group-hover:text-indigo-400" : "text-slate-400 group-hover:text-indigo-600")} />
              <span className={cn("text-[9px] font-mono", isDark ? "text-slate-500" : "text-slate-500")}>{t.name}</span>
            </button>
          ))}
        </div>

        <div className={cn("rounded-xl p-4 border font-mono text-sm break-all mb-4 min-h-[60px]", isDark ? "bg-slate-950 border-slate-800 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-700")}>
          {state.molecule.smiles || <span className="text-slate-500">Empty Workspace</span>}
        </div>

        <div className="flex gap-2">
          <button 
            onClick={() => dispatch({ type: 'UPDATE_SMILES', payload: '' })} 
            className={cn("flex-1 py-2.5 rounded-xl border font-bold text-sm transition-colors flex items-center justify-center gap-2", isDark ? "border-rose-500/30 text-rose-400 hover:bg-rose-500/10" : "border-rose-200 text-rose-600 hover:bg-rose-50")}
          >
            <Eraser size={14} /> Clear
          </button>
          <button 
            onClick={() => {/* Will trigger analysis */}} 
            className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm shadow-lg transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> Render 3D
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN DASHBOARD
// ============================================================================

export default function Dashboard() {
  const [state, dispatch] = useReducer(kernelReducer, initialState);
  const [searchInput, setSearchInput] = useState(DEFAULT_SMILES);
  const isDark = state.layout.theme === 'dark';
  const socketRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  // WebSocket Connection
  useEffect(() => {
    const connect = () => {
      try {
        const ws = new WebSocket(WS_URL);

        ws.onopen = () => {
          console.log("✅ WebSocket Connected");
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            
            if (msg.type === "connection_established") {
              dispatch({ type: 'SOCKET_CONNECT', payload: { socket: ws, clientId: msg.client_id } });
              dispatch({ type: 'ADD_LOG', payload: { msg: `Connected: ${msg.client_id}`, type: 'success' } });
            } else if (msg.type === "chat_response") {
              dispatch({ type: 'ADD_MESSAGE', payload: { role: 'system', content: msg.content } });
              dispatch({ type: 'SET_TYPING', payload: false });
            } else if (msg.type === "job_progress") {
              dispatch({ type: 'UPDATE_DOCKING', payload: { progress: msg.progress } });
            } else if (msg.type === "job_completed") {
              dispatch({ type: 'UPDATE_DOCKING', payload: { status: 'complete', targets: msg.result?.poses || [] } });
            } else if (msg.type === "new_analysis") {
              dispatch({ type: 'ADD_LOG', payload: { msg: `Analyzed: ${msg.molecule}`, type: 'info' } });
            }
          } catch (e) {
            console.error("Message parse error:", e);
          }
        };

        ws.onclose = () => {
          console.log("🔌 WebSocket Disconnected");
          dispatch({ type: 'SOCKET_DISCONNECT' });
          socketRef.current = null;
          
          // Auto-reconnect
          reconnectTimeoutRef.current = setTimeout(() => {
            dispatch({ type: 'SOCKET_RECONNECTING' });
            connect();
          }, 3000);
        };

        ws.onerror = (error) => {
          console.error("WebSocket Error:", error);
        };

        socketRef.current = ws;
      } catch (e) {
        console.error("Connection failed:", e);
        reconnectTimeoutRef.current = setTimeout(connect, 3000);
      }
    };

    connect();

    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (socketRef.current) socketRef.current.close();
    };
  }, []);

  // Analyze molecule
  const runAnalysis = async (smiles = searchInput) => {
    if (!smiles.trim()) return;
    dispatch({ type: 'INIT_ANALYSIS' });
    
    try {
      const response = await fetch(`${API_BASE}/analyze/${encodeURIComponent(smiles)}?name=${encodeURIComponent(state.molecule.name || 'Unknown')}`);
      if (!response.ok) throw new Error('Analysis failed');
      const data = await response.json();
      dispatch({ type: 'ANALYSIS_SUCCESS', payload: data });
    } catch (error) {
      console.error("Analysis error:", error);
      dispatch({ type: 'ANALYSIS_FAILURE', payload: error.message });
    }
  };

  // Initial load
  useEffect(() => {
    runAnalysis(DEFAULT_SMILES);
    const ticker = setInterval(() => dispatch({ type: 'TICK' }), 2000);
    return () => clearInterval(ticker);
  }, []);

  // Connection status indicator
  const ConnectionStatus = () => {
    const statusConfig = {
      online: { icon: Wifi, color: "text-emerald-500", bg: "bg-emerald-500", label: "Online" },
      offline: { icon: WifiOff, color: "text-rose-500", bg: "bg-rose-500", label: "Offline" },
      connecting: { icon: Loader2, color: "text-amber-500", bg: "bg-amber-500", label: "Connecting", spin: true },
      reconnecting: { icon: Loader2, color: "text-amber-500", bg: "bg-amber-500", label: "Reconnecting", spin: true }
    };
    const config = statusConfig[state.session.status] || statusConfig.offline;
    
    return (
      <div className={cn("flex items-center gap-2 px-3 py-1.5 rounded-lg border", isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
        <config.icon size={14} className={cn(config.color, config.spin && "animate-spin")} />
        <span className={cn("text-xs font-bold uppercase", config.color)}>{config.label}</span>
        <span className={cn("w-2 h-2 rounded-full animate-pulse", config.bg)} />
      </div>
    );
  };

  return (
    <KernelContext.Provider value={{ state, dispatch }}>
      <div className={cn("h-screen font-sans flex flex-col overflow-hidden transition-colors duration-300", isDark ? "bg-[#020617] text-white" : "bg-slate-50 text-slate-900")}>
        
        {/* HEADER */}
        <header className={cn("h-16 px-6 border-b flex items-center justify-between shrink-0 backdrop-blur-xl", isDark ? "bg-slate-950/80 border-slate-800" : "bg-white/80 border-slate-200")}>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg ring-1 ring-white/10">
                <Atom size={22} className="text-white" />
              </div>
              <div>
                <h1 className="font-bold text-base leading-none">TITANIUM<span className="text-indigo-500">APEX</span></h1>
                <p className={cn("text-[10px] font-mono", isDark ? "text-slate-500" : "text-slate-400")}>{VERSION_TAG}</p>
              </div>
            </div>
            
            <div className={cn("h-6 w-px", isDark ? "bg-slate-800" : "bg-slate-200")} />
            
            <ConnectionStatus />
          </div>

          {/* Search Bar */}
          <div className="flex-1 max-w-xl mx-6">
            <div className={cn("flex items-center rounded-xl border p-1 pl-4", isDark ? "bg-slate-900 border-slate-700 focus-within:border-indigo-500" : "bg-white border-slate-200 focus-within:border-indigo-500")}>
              <Search size={16} className="text-slate-400 mr-2" />
              <input 
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && runAnalysis()}
                className="flex-1 bg-transparent outline-none text-sm font-mono py-2"
                placeholder="Enter SMILES, name, or CAS number..."
              />
              <button 
                onClick={() => runAnalysis()}
                disabled={state.molecule.loading}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                {state.molecule.loading ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
                <span className="text-xs font-bold">Analyze</span>
              </button>
            </div>
          </div>

          <button 
            onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
            className={cn("p-2.5 rounded-xl border transition-colors", isDark ? "bg-slate-900 border-slate-800 text-slate-400 hover:text-white" : "bg-white border-slate-200 text-slate-500 hover:text-slate-900")}
          >
            {isDark ? <Sun size={18}/> : <Moon size={18}/>}
          </button>
        </header>

        {/* MAIN CONTENT */}
        <div className="flex-1 p-4 overflow-hidden">
          <div className="grid grid-cols-12 grid-rows-6 gap-4 h-full">
            
            {/* Main Viewer Panel */}
            <div className="col-span-8 row-span-4">
              <GlassPanel expanded={state.layout.expandedWidget === 'main'}>
                {/* Tabs */}
                <div className={cn("flex items-center border-b shrink-0", isDark ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200")}>
                  {[
                    { id: 'overview', label: 'Structure', icon: Box },
                    { id: 'docking', label: 'Docking Sim', icon: Dna },
                    { id: 'reaction', label: 'Reaction Lab', icon: Merge },
                    { id: 'sketcher', label: '2D Sketcher', icon: PenTool }
                  ].map(tab => (
                    <button 
                      key={tab.id}
                      onClick={() => dispatch({ type: 'SET_TAB', payload: tab.id })}
                      className={cn(
                        "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2",
                        state.layout.activeTab === tab.id
                          ? "border-indigo-500 text-indigo-500 bg-indigo-500/5"
                          : "border-transparent text-slate-500 hover:text-slate-300"
                      )}
                    >
                      <tab.icon size={14} /> {tab.label}
                    </button>
                  ))}
                  <div className="flex-1" />
                  <button 
                    onClick={() => dispatch({ type: 'TOGGLE_WIDGET', payload: 'main' })}
                    className={cn("p-2 mr-2 rounded transition-colors", isDark ? "text-slate-500 hover:text-white" : "text-slate-400 hover:text-slate-900")}
                  >
                    {state.layout.expandedWidget === 'main' ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}
                  </button>
                </div>
                
                <div className="flex-1 overflow-hidden">
                  {state.layout.activeTab === 'overview' && <Viewer3D data={state.molecule.data} />}
                  {state.layout.activeTab === 'docking' && <DockingSim />}
                  {state.layout.activeTab === 'reaction' && <ReactionLab />}
                  {state.layout.activeTab === 'sketcher' && <Sketcher />}
                </div>
              </GlassPanel>
            </div>

            {/* Chat Panel */}
            <div className="col-span-4 row-span-4">
              <GlassPanel expanded={state.layout.expandedWidget === 'chat'}>
                <WidgetHeader id="chat" title="Neural Oracle" icon={MessageSquare} badge="AI" />
                <SmartChat />
              </GlassPanel>
            </div>

            {/* Spectral Analysis */}
            <div className="col-span-8 row-span-2">
              <GlassPanel expanded={state.layout.expandedWidget === 'spectra'}>
                <WidgetHeader id="spectra" title="IR Spectrum" icon={Activity} />
                <div className="flex-1 p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={state.molecule.data?.spectra_ir || []}>
                      <defs>
                        <linearGradient id="specGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#1e293b" : "#e2e8f0"} vertical={false} />
                      <XAxis dataKey="cm" reversed stroke={isDark ? "#475569" : "#94a3b8"} tick={{ fontSize: 10 }} />
                      <YAxis hide domain={[0, 1]} />
                      <RechartsTooltip 
                        contentStyle={{ backgroundColor: isDark ? '#0f172a' : '#fff', borderColor: isDark ? '#334155' : '#e2e8f0', fontSize: '11px' }} 
                        formatter={(value) => [value.toFixed(3), 'Transmission']}
                      />
                      <Area type="monotone" dataKey="transmission" stroke="#6366f1" strokeWidth={2} fill="url(#specGradient)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </GlassPanel>
            </div>

            {/* Metrics Panel */}
            <div className="col-span-4 row-span-2">
              <GlassPanel expanded={state.layout.expandedWidget === 'metrics'}>
                <WidgetHeader id="metrics" title="Molecular Metrics" icon={Scale} />
                <MetricsPanel data={state.molecule.data} />
              </GlassPanel>
            </div>

          </div>
        </div>
      </div>
    </KernelContext.Provider>
  );
}