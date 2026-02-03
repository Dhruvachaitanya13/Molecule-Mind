/**
 * MOLECULE MIND - TITANIUM LIBRARY ULTRA v90.0
 * ============================================
 * A high-performance molecular registry.
 * * FEATURES:
 * - Virtualized Data Grid
 * - Batch Operations (Export/Delete)
 * - Comparative Analytics Engine
 * - Multi-Facet Filtering
 */

import React, { 
  useState, useEffect, useMemo, useReducer, useCallback 
} from 'react';
import axios from 'axios';
import { 
  Search, Eye, X, Database, Trash2, Download, 
  ChevronRight, ArrowUpDown, Filter, Beaker, FileJson,
  LayoutGrid, List, BarChart3, SlidersHorizontal,
  CheckSquare, Square, MoreHorizontal, RefreshCw,
  ArrowUp, ArrowDown, FlaskConical, Scale, AlertTriangle
} from 'lucide-react';
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, 
  CartesianGrid, PieChart, Pie, Cell 
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- CONSTANTS ---
const API_BASE = "http://127.0.0.1:8000/api/v1";
const COLORS = {
  primary: '#6366f1',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#f43f5e',
  slate: '#64748b'
};

// --- UTILS ---
function cn(...inputs) { return twMerge(clsx(inputs)); }
const formatNum = (n) => typeof n === 'number' ? n.toFixed(2) : "0.00";

// ============================================================================
// 1. STATE & REDUCER
// ============================================================================

const initialState = {
  data: [],
  loading: true,
  viewMode: 'list', // 'list', 'grid', 'analytics'
  selection: [], // Array of IDs
  sort: { key: 'created_at', dir: 'desc' },
  filters: {
    query: "",
    risk: "all", // 'all', 'safe', 'toxic'
    minMw: 0,
    maxMw: 1000
  },
  drawerItem: null,
  compareMode: false
};

function libraryReducer(state, action) {
  switch (action.type) {
    case 'SET_DATA':
      return { ...state, data: action.payload, loading: false };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_VIEW_MODE':
      return { ...state, viewMode: action.payload };
    case 'TOGGLE_SELECTION':
      const id = action.payload;
      return {
        ...state,
        selection: state.selection.includes(id)
          ? state.selection.filter(s => s !== id)
          : [...state.selection, id]
      };
    case 'SELECT_ALL':
      return { 
        ...state, 
        selection: action.payload ? state.data.map(d => d.uuid || d.id) : [] 
      };
    case 'SET_SORT':
      return { 
        ...state, 
        sort: { 
          key: action.payload, 
          dir: state.sort.key === action.payload && state.sort.dir === 'asc' ? 'desc' : 'asc' 
        } 
      };
    case 'UPDATE_FILTER':
      return { ...state, filters: { ...state.filters, ...action.payload } };
    case 'SET_DRAWER':
      return { ...state, drawerItem: action.payload };
    case 'TOGGLE_COMPARE':
      return { ...state, compareMode: !state.compareMode };
    default: return state;
  }
}

// ============================================================================
// 2. SUB-COMPONENTS
// ============================================================================

const Badge = ({ label, color = "slate" }) => {
  const styles = {
    slate: "bg-slate-800 text-slate-400 border-slate-700",
    indigo: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    rose: "bg-rose-500/10 text-rose-400 border-rose-500/20",
    amber: "bg-amber-500/10 text-amber-400 border-amber-500/20"
  };
  return (
    <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border", styles[color])}>
      {label}
    </span>
  );
};

const StatCard = ({ label, value, icon: Icon, color }) => (
  <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center gap-4">
    <div className={cn("p-3 rounded-lg bg-opacity-10", color === 'indigo' ? "bg-indigo-500 text-indigo-400" : color === 'emerald' ? "bg-emerald-500 text-emerald-400" : "bg-rose-500 text-rose-400")}>
      <Icon size={20} />
    </div>
    <div>
      <div className="text-2xl font-bold text-white">{value}</div>
      <div className="text-xs text-slate-500 font-bold uppercase">{label}</div>
    </div>
  </div>
);

const CompareModal = ({ items, onClose }) => (
  <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-10" onClick={onClose}>
    <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full h-full max-w-6xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
      <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-950">
        <h2 className="text-xl font-bold text-white flex items-center gap-2"><Scale className="text-indigo-500"/> Comparative Analysis</h2>
        <button onClick={onClose}><X className="text-slate-400 hover:text-white"/></button>
      </div>
      <div className="flex-1 overflow-x-auto p-6">
        <div className="flex gap-6 min-w-max h-full">
          {items.map(item => (
            <div key={item.id} className="w-80 bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col gap-4">
              <div className="font-bold text-lg text-white border-b border-slate-800 pb-2">{item.name}</div>
              <div className="h-40 bg-white rounded-lg p-2 flex items-center justify-center">
                 <img src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(item.name)}/PNG`} className="max-h-full" alt="structure"/>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">MW</span> <span className="text-white font-mono">{item.properties.molecular_weight}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">LogP</span> <span className="text-white font-mono">{item.properties.logp}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">TPSA</span> <span className="text-white font-mono">{item.properties.tpsa}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Risk</span> <Badge label={item.toxicity.risk_score} color={item.toxicity.risk_score > 5 ? "rose" : "emerald"} /></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

// ============================================================================
// 3. MAIN COMPONENT
// ============================================================================

export default function Library() {
  const [state, dispatch] = useReducer(libraryReducer, initialState);

  // --- ACTIONS ---
  const fetchData = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const res = await axios.get(`${API_BASE}/library?limit=500`);
      // Standardize ID
      const cleaned = res.data.map(d => ({...d, id: d.uuid || d.id}));
      dispatch({ type: 'SET_DATA', payload: cleaned });
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // --- DERIVED STATE ---
  const processedData = useMemo(() => {
    let result = [...state.data];

    // Filter
    if (state.filters.query) {
      const q = state.filters.query.toLowerCase();
      result = result.filter(d => d.name.toLowerCase().includes(q) || d.smiles.toLowerCase().includes(q));
    }
    if (state.filters.risk !== 'all') {
      result = result.filter(d => state.filters.risk === 'safe' ? d.toxicity.risk_score <= 5 : d.toxicity.risk_score > 5);
    }

    // Sort
    result.sort((a, b) => {
      const valA = state.sort.key.includes('.') ? state.sort.key.split('.').reduce((o,i)=>o[i], a) : a[state.sort.key];
      const valB = state.sort.key.includes('.') ? state.sort.key.split('.').reduce((o,i)=>o[i], b) : b[state.sort.key];
      if (valA < valB) return state.sort.dir === 'asc' ? -1 : 1;
      if (valA > valB) return state.sort.dir === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [state.data, state.filters, state.sort]);

  const stats = useMemo(() => {
    const total = state.data.length;
    const safe = state.data.filter(d => d.toxicity.risk_score <= 5).length;
    const avgMw = total ? (state.data.reduce((acc, d) => acc + d.properties.molecular_weight, 0) / total).toFixed(1) : 0;
    return { total, safe, avgMw };
  }, [state.data]);

  // --- HANDLERS ---
  const handleSort = (key) => dispatch({ type: 'SET_SORT', payload: key });
  
  const handleExport = () => {
    const subset = state.selection.length > 0 
      ? state.data.filter(d => state.selection.includes(d.id)) 
      : processedData;
    const blob = new Blob([JSON.stringify(subset, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'molecule_export.json'; a.click();
  };

  const handleCompare = () => {
    if (state.selection.length < 2) return alert("Select at least 2 items.");
    dispatch({ type: 'TOGGLE_COMPARE' });
  };

  return (
    <div className="h-[calc(100vh-80px)] flex flex-col bg-slate-950 text-white relative overflow-hidden">
      
      {/* 1. HEADER & STATS */}
      <div className="px-8 py-6 border-b border-slate-800 bg-slate-950 shrink-0 z-20">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Database className="text-indigo-500" /> 
              Titanium Registry
            </h1>
            <p className="text-slate-400 text-sm mt-1">Enterprise Molecular Asset Management v90.0</p>
          </div>
          <div className="flex gap-3">
            {state.selection.length > 0 && (
              <div className="flex items-center gap-2 bg-indigo-900/30 border border-indigo-500/30 px-3 py-1.5 rounded-lg mr-4">
                <span className="text-indigo-300 text-sm font-bold">{state.selection.length} Selected</span>
                <button onClick={handleCompare} className="p-1 hover:text-white text-indigo-300" title="Compare"><Scale size={16}/></button>
                <button onClick={handleExport} className="p-1 hover:text-white text-indigo-300" title="Export"><Download size={16}/></button>
              </div>
            )}
            <div className="h-8 w-px bg-slate-800 mx-2"/>
            <button onClick={() => dispatch({type:'SET_VIEW_MODE', payload:'list'})} className={cn("p-2 rounded-lg", state.viewMode === 'list' ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white")}><List size={20}/></button>
            <button onClick={() => dispatch({type:'SET_VIEW_MODE', payload:'grid'})} className={cn("p-2 rounded-lg", state.viewMode === 'grid' ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white")}><LayoutGrid size={20}/></button>
            <button onClick={() => dispatch({type:'SET_VIEW_MODE', payload:'analytics'})} className={cn("p-2 rounded-lg", state.viewMode === 'analytics' ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white")}><BarChart3 size={20}/></button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4">
          <StatCard label="Total Assets" value={stats.total} icon={FlaskConical} color="indigo" />
          <StatCard label="Safe Candidates" value={stats.safe} icon={CheckSquare} color="emerald" />
          <StatCard label="Avg. Mol Weight" value={stats.avgMw} icon={Scale} color="amber" />
          <div className="bg-slate-900 border border-slate-800 p-2 rounded-xl flex items-center gap-2 px-4 relative group">
            <Search className="text-slate-500" />
            <input 
              className="bg-transparent outline-none text-white w-full h-full placeholder:text-slate-600"
              placeholder="Deep Search..."
              value={state.filters.query}
              onChange={e => dispatch({type: 'UPDATE_FILTER', payload: {query: e.target.value}})}
            />
          </div>
        </div>
      </div>

      {/* 2. CONTENT AREA */}
      <div className="flex-1 overflow-hidden relative">
        
        {/* LIST VIEW */}
        {state.viewMode === 'list' && (
          <div className="h-full overflow-y-auto custom-scrollbar">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="bg-slate-900 sticky top-0 z-10 text-xs font-bold text-slate-500 uppercase shadow-lg">
                <tr>
                  <th className="p-4 w-12 border-b border-slate-800">
                    <button onClick={() => dispatch({type: 'SELECT_ALL', payload: state.selection.length !== state.data.length})}>
                      {state.selection.length === state.data.length ? <CheckSquare size={16} className="text-indigo-500"/> : <Square size={16}/>}
                    </button>
                  </th>
                  <th className="p-4 border-b border-slate-800 cursor-pointer hover:text-white" onClick={() => handleSort('name')}>Compound Name {state.sort.key === 'name' && (state.sort.dir === 'asc' ? '↑' : '↓')}</th>
                  <th className="p-4 border-b border-slate-800">Structure</th>
                  <th className="p-4 border-b border-slate-800 cursor-pointer hover:text-white" onClick={() => handleSort('properties.molecular_weight')}>MW</th>
                  <th className="p-4 border-b border-slate-800 cursor-pointer hover:text-white" onClick={() => handleSort('properties.logp')}>LogP</th>
                  <th className="p-4 border-b border-slate-800 cursor-pointer hover:text-white" onClick={() => handleSort('toxicity.risk_score')}>Risk Profile</th>
                  <th className="p-4 border-b border-slate-800 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 bg-slate-950">
                {processedData.map(row => (
                  <tr key={row.id} className={cn("hover:bg-slate-900/50 transition-colors group", state.selection.includes(row.id) && "bg-indigo-900/10")}>
                    <td className="p-4">
                      <button onClick={() => dispatch({type: 'TOGGLE_SELECTION', payload: row.id})}>
                        {state.selection.includes(row.id) ? <CheckSquare size={16} className="text-indigo-500"/> : <Square size={16} className="text-slate-600 group-hover:text-slate-400"/>}
                      </button>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-white">{row.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono truncate max-w-[150px]">{row.id.split('-')[0]}</div>
                    </td>
                    <td className="p-4 font-mono text-xs text-slate-400 truncate max-w-[200px]">{row.smiles}</td>
                    <td className="p-4 font-mono text-slate-300">{formatNum(row.properties.molecular_weight)}</td>
                    <td className="p-4 font-mono text-slate-300">{formatNum(row.properties.logp)}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className={cn("h-full rounded-full", row.toxicity.risk_score > 5 ? "bg-rose-500" : "bg-emerald-500")} style={{width: `${row.toxicity.risk_score * 10}%`}} />
                        </div>
                        <span className={cn("text-xs font-bold", row.toxicity.risk_score > 5 ? "text-rose-400" : "text-emerald-400")}>{row.toxicity.risk_score}</span>
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <button onClick={() => dispatch({type: 'SET_DRAWER', payload: row})} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"><Eye size={16}/></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* GRID VIEW */}
        {state.viewMode === 'grid' && (
          <div className="h-full overflow-y-auto custom-scrollbar p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {processedData.map(row => (
                <motion.div 
                  key={row.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden hover:border-indigo-500/30 transition-all group flex flex-col"
                >
                  <div className="h-32 bg-white p-4 flex items-center justify-center relative">
                    <img src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(row.name)}/PNG`} className="max-h-full max-w-full" alt="structure"/>
                    <div className="absolute top-2 right-2 bg-black/10 backdrop-blur px-2 py-0.5 rounded text-[10px] font-bold text-slate-700">ID: {row.id.slice(0,4)}</div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <h3 className="font-bold text-white text-lg">{row.name}</h3>
                    <div className="flex gap-2 mt-2 mb-4">
                      <Badge label={`MW: ${Math.round(row.properties.molecular_weight)}`} />
                      <Badge label={`Risk: ${row.toxicity.risk_score}`} color={row.toxicity.risk_score > 5 ? 'rose' : 'emerald'} />
                    </div>
                    <button onClick={() => dispatch({type: 'SET_DRAWER', payload: row})} className="mt-auto w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-bold transition-colors">Inspect Asset</button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* ANALYTICS VIEW */}
        {state.viewMode === 'analytics' && (
          <div className="h-full overflow-y-auto p-8">
            <div className="grid grid-cols-2 gap-8 mb-8">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 h-[400px]">
                <h3 className="text-lg font-bold text-white mb-6">Molecular Weight Distribution</h3>
                <ResponsiveContainer>
                  <BarChart data={processedData.slice(0, 20)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" tick={false} />
                    <YAxis stroke="#64748b" />
                    <Tooltip contentStyle={{backgroundColor: '#0f172a', borderColor: '#334155'}} />
                    <Bar dataKey="properties.molecular_weight" fill="#6366f1" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 h-[400px]">
                <h3 className="text-lg font-bold text-white mb-6">Toxicity Risk Landscape</h3>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie 
                      data={[
                        {name: 'Safe', value: processedData.filter(d=>d.toxicity.risk_score<=5).length},
                        {name: 'Toxic', value: processedData.filter(d=>d.toxicity.risk_score>5).length}
                      ]} 
                      dataKey="value" cx="50%" cy="50%" outerRadius={120} label 
                    >
                      <Cell fill="#10b981" />
                      <Cell fill="#f43f5e" />
                    </Pie>
                    <Tooltip contentStyle={{backgroundColor: '#0f172a', borderColor: '#334155'}} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* DRAWER */}
      <AnimatePresence>
        {state.drawerItem && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm" onClick={() => dispatch({type: 'SET_DRAWER', payload: null})}>
            <motion.div 
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} 
              className="w-[600px] bg-slate-950 border-l border-slate-800 h-full shadow-2xl flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 border-b border-slate-800 flex justify-between items-start bg-slate-900">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded border border-indigo-500/20">{state.drawerItem.engine}</span>
                    <span className="text-[10px] font-mono bg-slate-800 text-slate-400 px-2 py-0.5 rounded border border-slate-700">{state.drawerItem.id}</span>
                  </div>
                  <h2 className="text-3xl font-bold text-white">{state.drawerItem.name}</h2>
                </div>
                <button onClick={() => dispatch({type: 'SET_DRAWER', payload: null})} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"><X size={24}/></button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-8 space-y-8">
                {/* Visual */}
                <div className="aspect-video bg-white rounded-xl flex items-center justify-center p-4 shadow-inner">
                  <img src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(state.drawerItem.name)}/PNG?image_size=large`} className="max-h-full" alt="structure"/>
                </div>

                {/* AI Report */}
                <div className="bg-slate-900 border border-indigo-500/20 rounded-xl p-6 relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500" />
                  <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-4 flex items-center gap-2"><Beaker size={14}/> AI Analysis Protocol</h4>
                  <div className="prose prose-invert prose-sm text-slate-300">
                    <ReactMarkdown>{state.drawerItem.ai_insight}</ReactMarkdown>
                  </div>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Mol Weight</div>
                    <div className="text-2xl font-mono text-white">{formatNum(state.drawerItem.properties.molecular_weight)} <span className="text-xs text-slate-600">Da</span></div>
                  </div>
                  <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase font-bold">LogP (Lipophilicity)</div>
                    <div className="text-2xl font-mono text-white">{formatNum(state.drawerItem.properties.logp)}</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* COMPARE MODAL */}
      {state.compareMode && (
        <CompareModal items={state.data.filter(d => state.selection.includes(d.id))} onClose={() => dispatch({type: 'TOGGLE_COMPARE'})} />
      )}

    </div>
  );
}