/**
 * MOLECULE MIND - TITANIUM DISCOVERY ULTRA v90.0
 * ==============================================
 * A federated search engine integrating Local Assets and the 
 * Global PubChem Knowledge Base.
 * * FEATURES:
 * - Dual-Mode Search (Internal/External)
 * - Real-time 3D Structure Preview (SDF Fetching)
 * - Advanced Physicochemical Filtering
 * - Batch Import Pipeline
 */

import React, { 
  useState, useEffect, useRef, useMemo, 
  useReducer, useCallback 
} from 'react';
import axios from 'axios';
import * as $3Dmol from '3dmol/build/3Dmol.js';
import { 
  Search, Globe, Database, ArrowRight, Loader2, 
  CloudLightning, CheckCircle2, FlaskConical, Filter,
  X, ChevronDown, ChevronUp, SlidersHorizontal, 
  History, Trash2, Maximize2, RotateCcw, Download,
  Play, Pause, Info, AlertTriangle, Box
} from 'lucide-react';
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell 
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- CONSTANTS ---
const API_BASE = "http://127.0.0.1:8000/api/v1";
const PUBCHEM_API = "https://pubchem.ncbi.nlm.nih.gov/rest/pug";

// --- UTILS ---
function cn(...inputs) { return twMerge(clsx(inputs)); }
const formatNum = (n) => typeof n === 'number' ? n.toFixed(2) : "0.00";

// ============================================================================
// 1. STATE MANAGEMENT
// ============================================================================

const initialState = {
  mode: 'global', // 'local' | 'global'
  query: "",
  results: [],
  loading: false,
  error: null,
  history: JSON.parse(localStorage.getItem('mm_search_history') || '[]'),
  filters: {
    mw: [0, 1000],
    logp: [-5, 10],
    tpsa: [0, 200]
  },
  filtersOpen: false,
  previewItem: null, // Item selected for 3D preview
  importQueue: [] // Array of names being imported
};

function searchReducer(state, action) {
  switch (action.type) {
    case 'SET_MODE': return { ...state, mode: action.payload, results: [] };
    case 'SET_QUERY': return { ...state, query: action.payload };
    case 'SET_LOADING': return { ...state, loading: action.payload, error: null };
    case 'SET_RESULTS': return { ...state, results: action.payload, loading: false };
    case 'SET_ERROR': return { ...state, error: action.payload, loading: false };
    case 'TOGGLE_FILTERS': return { ...state, filtersOpen: !state.filtersOpen };
    case 'UPDATE_FILTER': return { ...state, filters: { ...state.filters, ...action.payload } };
    case 'ADD_HISTORY': 
      const newHistory = [action.payload, ...state.history.filter(h => h !== action.payload)].slice(0, 10);
      localStorage.setItem('mm_search_history', JSON.stringify(newHistory));
      return { ...state, history: newHistory };
    case 'CLEAR_HISTORY':
      localStorage.removeItem('mm_search_history');
      return { ...state, history: [] };
    case 'SET_PREVIEW': return { ...state, previewItem: action.payload };
    case 'ADD_IMPORT': return { ...state, importQueue: [...state.importQueue, action.payload] };
    case 'REMOVE_IMPORT': return { ...state, importQueue: state.importQueue.filter(i => i !== action.payload) };
    default: return state;
  }
}

// ============================================================================
// 2. SUB-COMPONENTS
// ============================================================================

const RangeSlider = ({ label, min, max, value, onChange, unit }) => (
  <div className="space-y-3">
    <div className="flex justify-between text-xs font-bold uppercase text-slate-500">
      <span>{label}</span>
      <span className="text-indigo-400">{value[0]} - {value[1]} {unit}</span>
    </div>
    <div className="relative h-1.5 bg-slate-800 rounded-full">
      <div 
        className="absolute h-full bg-indigo-500 rounded-full" 
        style={{ left: `${((value[0]-min)/(max-min))*100}%`, right: `${100 - ((value[1]-min)/(max-min))*100}%` }} 
      />
      <input 
        type="range" min={min} max={max} value={value[0]} 
        onChange={(e) => {
          const val = Math.min(Number(e.target.value), value[1] - 1);
          onChange([val, value[1]]);
        }}
        className="absolute w-full h-full opacity-0 cursor-pointer z-10"
      />
      <input 
        type="range" min={min} max={max} value={value[1]} 
        onChange={(e) => {
          const val = Math.max(Number(e.target.value), value[0] + 1);
          onChange([value[0], val]);
        }}
        className="absolute w-full h-full opacity-0 cursor-pointer z-10"
      />
      <div className="absolute w-3 h-3 bg-white rounded-full shadow top-1/2 -translate-y-1/2 -ml-1.5 pointer-events-none" style={{ left: `${((value[0]-min)/(max-min))*100}%` }} />
      <div className="absolute w-3 h-3 bg-white rounded-full shadow top-1/2 -translate-y-1/2 -ml-1.5 pointer-events-none" style={{ left: `${((value[1]-min)/(max-min))*100}%` }} />
    </div>
  </div>
);

const Molecule3D = ({ cid, smiles }) => {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    
    const loadStructure = async () => {
      if (!containerRef.current) return;
      
      // Init Viewer
      if (!viewerRef.current) {
        viewerRef.current = $3Dmol.createViewer(containerRef.current, { backgroundColor: '#02061700' });
      }
      const v = viewerRef.current;
      v.clear();

      try {
        // Try fetch SDF from PubChem
        let sdfData = "";
        if (cid) {
          const res = await axios.get(`${PUBCHEM_API}/compound/cid/${cid}/SDF?record_type=3d`);
          sdfData = res.data;
        }
        
        if (active && sdfData) {
          v.addModel(sdfData, "sdf");
          v.setStyle({}, { stick: { radius: 0.15, colorscheme: 'Jmol' }, sphere: { scale: 0.3, colorscheme: 'Jmol' } });
          v.zoomTo();
          v.render();
          v.spin('y', 0.4);
        } else if (active) {
          // Fallback if no 3D record
          throw new Error("No 3D Record");
        }
      } catch (e) {
        // Fallback visual
      } finally {
        if (active) setLoading(false);
      }
    };

    loadStructure();
    return () => { active = false; };
  }, [cid]);

  return (
    <div className="w-full h-full relative bg-gradient-to-b from-slate-900 to-slate-950 rounded-xl overflow-hidden border border-slate-800">
      <div ref={containerRef} className="absolute inset-0 z-10 cursor-move" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 z-20">
          <Loader2 className="animate-spin text-indigo-500" size={32} />
        </div>
      )}
      <div className="absolute bottom-3 right-3 z-20 text-[10px] bg-slate-950/80 px-2 py-1 rounded border border-slate-800 text-slate-400">
        WebGL Preview
      </div>
    </div>
  );
};

// ============================================================================
// 3. MAIN COMPONENT
// ============================================================================

export default function SearchPage() {
  const [state, dispatch] = useReducer(searchReducer, initialState);

  // --- ACTIONS ---

  const searchPubChem = async (term) => {
    try {
      // 1. Get CIDs (Autocomplete)
      const searchRes = await axios.get(`${PUBCHEM_API}/compound/name/${term}/cids/JSON`);
      const cids = searchRes.data.IdentifierList?.CID || [];
      
      if (cids.length === 0) return [];

      // 2. Get Details for Top 20
      const topCids = cids.slice(0, 12).join(',');
      const propsRes = await axios.get(`${PUBCHEM_API}/compound/cid/${topCids}/property/MolecularFormula,MolecularWeight,CanonicalSMILES,IUPACName,XLogP,TPSA/JSON`);
      
      return propsRes.data.PropertyTable.Properties.map(p => ({
        cid: p.CID,
        name: p.IUPACName || term,
        smiles: p.CanonicalSMILES,
        formula: p.MolecularFormula,
        properties: {
          molecular_weight: parseFloat(p.MolecularWeight),
          logp: parseFloat(p.XLogP || 0),
          tpsa: parseFloat(p.TPSA || 0)
        },
        source: 'PubChem'
      }));
    } catch (e) {
      console.warn("PubChem Error", e);
      return [];
    }
  };

  const executeSearch = async () => {
    if (!state.query.trim()) return;
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'ADD_HISTORY', payload: state.query });

    try {
      let results = [];
      if (state.mode === 'local') {
        const res = await axios.post(`${API_BASE}/search`, { query: state.query });
        results = res.data.local || [];
      } else {
        results = await searchPubChem(state.query);
      }
      dispatch({ type: 'SET_RESULTS', payload: results });
    } catch (e) {
      dispatch({ type: 'SET_ERROR', payload: "Search failed. Check connection." });
    }
  };

  const handleImport = async (item) => {
    dispatch({ type: 'ADD_IMPORT', payload: item.cid || item.id });
    try {
      // Trigger backend analysis to persist
      await axios.get(`${API_BASE}/analyze/${encodeURIComponent(item.name)}`);
      // Update local cache state if needed
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => dispatch({ type: 'REMOVE_IMPORT', payload: item.cid || item.id }), 1000);
    }
  };

  // --- FILTERING LOGIC ---
  const filteredResults = useMemo(() => {
    return state.results.filter(item => 
      item.properties.molecular_weight >= state.filters.mw[0] &&
      item.properties.molecular_weight <= state.filters.mw[1] &&
      item.properties.logp >= state.filters.logp[0] &&
      item.properties.logp <= state.filters.logp[1]
    );
  }, [state.results, state.filters]);

  // --- ANALYTICS DATA ---
  const chartData = useMemo(() => {
    if (!filteredResults.length) return [];
    return filteredResults.slice(0, 10).map(i => ({
      name: i.name.substring(0, 10),
      mw: i.properties.molecular_weight,
      logp: i.properties.logp
    }));
  }, [filteredResults]);

  return (
    <div className="h-[calc(100vh-80px)] flex flex-col bg-[#020617] text-white relative overflow-hidden">
      
      {/* 1. DISCOVERY HEADER */}
      <div className="shrink-0 px-8 py-8 bg-slate-950 border-b border-slate-800 z-30">
        <div className="max-w-5xl mx-auto text-center space-y-6">
          <motion.div initial={{opacity:0, y:-20}} animate={{opacity:1, y:0}} className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-indigo-400 text-xs font-bold uppercase tracking-wider">
            <Globe size={12} /> Global Federation Active
          </motion.div>
          <h1 className="text-5xl font-bold tracking-tight text-white drop-shadow-xl">
            Molecular Discovery Engine
          </h1>
          
          {/* OMNIBAR */}
          <div className="relative max-w-2xl mx-auto group">
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl blur-xl opacity-20 group-hover:opacity-30 transition-opacity duration-500" />
            <div className="relative bg-slate-900 border border-slate-700 rounded-2xl flex items-center p-2 shadow-2xl">
              
              {/* Mode Switcher */}
              <div className="flex bg-slate-950 rounded-xl p-1 mr-2 border border-slate-800">
                <button 
                  onClick={() => dispatch({type: 'SET_MODE', payload: 'global'})}
                  className={cn("px-3 py-1.5 rounded-lg text-xs font-bold transition-all", state.mode === 'global' ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:text-white")}
                >
                  Global
                </button>
                <button 
                  onClick={() => dispatch({type: 'SET_MODE', payload: 'local'})}
                  className={cn("px-3 py-1.5 rounded-lg text-xs font-bold transition-all", state.mode === 'local' ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:text-white")}
                >
                  Local
                </button>
              </div>

              <input 
                value={state.query} onChange={e => dispatch({type: 'SET_QUERY', payload: e.target.value})}
                onKeyDown={e => e.key === 'Enter' && executeSearch()}
                className="flex-1 bg-transparent text-lg px-4 outline-none text-white placeholder:text-slate-600"
                placeholder={state.mode === 'global' ? "Search 111M+ Compounds (e.g. Aspirin)..." : "Search internal registry..."}
                autoFocus
              />
              
              <button 
                onClick={executeSearch}
                disabled={state.loading}
                className="p-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all shadow-lg disabled:opacity-50"
              >
                {state.loading ? <Loader2 className="animate-spin" /> : <ArrowRight />}
              </button>
            </div>
          </div>

          {/* QUICK ACTIONS */}
          <div className="flex justify-center gap-4 text-sm text-slate-400">
            <button onClick={() => dispatch({type: 'TOGGLE_FILTERS'})} className={cn("flex items-center gap-2 hover:text-white transition-colors", state.filtersOpen && "text-indigo-400")}>
              <SlidersHorizontal size={16} /> Advanced Filters
            </button>
            <div className="w-px h-4 bg-slate-800" />
            <div className="flex gap-2">
              {state.history.slice(0,3).map((h,i) => (
                <button key={i} onClick={() => { dispatch({type:'SET_QUERY', payload:h}); executeSearch(); }} className="hover:text-white underline decoration-slate-700 underline-offset-4">{h}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        
        {/* 2. FILTER SIDEBAR */}
        <AnimatePresence>
          {state.filtersOpen && (
            <motion.div 
              initial={{ width: 0, opacity: 0 }} animate={{ width: 320, opacity: 1 }} exit={{ width: 0, opacity: 0 }}
              className="bg-slate-900 border-r border-slate-800 overflow-hidden flex flex-col"
            >
              <div className="p-6 space-y-8 min-w-[320px]">
                <div>
                  <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2"><Filter size={16} className="text-indigo-500"/> Physicochemical Filters</h3>
                  <RangeSlider label="Molecular Weight" min={0} max={1000} unit="Da" value={state.filters.mw} onChange={v => dispatch({type: 'UPDATE_FILTER', payload: {mw: v}})} />
                  <div className="h-4" />
                  <RangeSlider label="LogP (Lipophilicity)" min={-5} max={10} unit="" value={state.filters.logp} onChange={v => dispatch({type: 'UPDATE_FILTER', payload: {logp: v}})} />
                </div>

                <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
                  <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Result Distribution</h4>
                  <div className="h-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <Bar dataKey="mw" fill="#6366f1" radius={[2,2,0,0]} />
                        <Tooltip cursor={{fill: 'transparent'}} contentStyle={{backgroundColor: '#020617', border: '1px solid #1e293b'}} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 3. RESULTS GRID */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-[#020617] relative">
          
          {!state.loading && filteredResults.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600">
              <FlaskConical size={64} className="opacity-20 mb-4" />
              <p className="text-lg font-medium">No compounds found.</p>
              <p className="text-sm opacity-60">Try adjusting filters or switching to Global Mode.</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
            <AnimatePresence>
              {filteredResults.map((item, i) => (
                <motion.div
                  key={item.cid || i}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden hover:border-indigo-500/40 transition-all group flex flex-col shadow-lg"
                >
                  {/* Card Image */}
                  <div className="h-48 bg-white relative p-4 flex items-center justify-center cursor-pointer overflow-hidden" onClick={() => dispatch({ type: 'SET_PREVIEW', payload: item })}>
                    <img 
                      src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${item.cid}/PNG?image_size=large`} 
                      alt={item.name}
                      className="max-h-full max-w-full object-contain group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-indigo-900/0 group-hover:bg-indigo-900/10 transition-colors" />
                    <div className="absolute top-3 right-3 bg-white/90 backdrop-blur px-2 py-1 rounded-md text-[10px] font-bold text-slate-800 shadow-sm border border-slate-200">
                      CID: {item.cid}
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="bg-black/70 text-white px-4 py-2 rounded-full backdrop-blur-md font-bold text-xs flex items-center gap-2 transform translate-y-4 group-hover:translate-y-0 transition-transform">
                        <Box size={14} /> 3D Preview
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="mb-4">
                      <h3 className="text-lg font-bold text-white leading-tight mb-1 truncate" title={item.name}>{item.name}</h3>
                      <p className="text-xs text-slate-500 font-mono truncate">{item.formula}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-5">
                      <div className="bg-slate-950 p-2 rounded border border-slate-800 text-center">
                        <div className="text-[10px] text-slate-500 uppercase font-bold">MW</div>
                        <div className="text-sm font-mono text-slate-200">{formatNum(item.properties.molecular_weight)}</div>
                      </div>
                      <div className="bg-slate-950 p-2 rounded border border-slate-800 text-center">
                        <div className="text-[10px] text-slate-500 uppercase font-bold">LogP</div>
                        <div className="text-sm font-mono text-slate-200">{formatNum(item.properties.logp)}</div>
                      </div>
                      <div className="bg-slate-950 p-2 rounded border border-slate-800 text-center">
                        <div className="text-[10px] text-slate-500 uppercase font-bold">TPSA</div>
                        <div className="text-sm font-mono text-slate-200">{formatNum(item.properties.tpsa)}</div>
                      </div>
                    </div>

                    <button 
                      onClick={(e) => { e.stopPropagation(); handleImport(item); }}
                      disabled={state.importQueue.includes(item.cid)}
                      className={cn(
                        "mt-auto w-full py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all",
                        state.importQueue.includes(item.cid) 
                          ? "bg-emerald-500/20 text-emerald-400 cursor-default" 
                          : "bg-slate-800 hover:bg-indigo-600 text-white shadow-lg"
                      )}
                    >
                      {state.importQueue.includes(item.cid) ? (
                        <><CheckCircle2 size={16}/> Imported</>
                      ) : (
                        <><CloudLightning size={16}/> Import Asset</>
                      )}
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* 4. PREVIEW DRAWER */}
      <AnimatePresence>
        {state.previewItem && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm" onClick={() => dispatch({type: 'SET_PREVIEW', payload: null})}>
            <motion.div 
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="w-full max-w-2xl bg-slate-900 border-l border-slate-800 h-full shadow-2xl flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 border-b border-slate-800 flex justify-between items-start bg-slate-950">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded text-[10px] font-bold uppercase">PubChem Live</span>
                    <span className="bg-slate-800 text-slate-400 px-2 py-0.5 rounded text-[10px] font-mono">CID: {state.previewItem.cid}</span>
                  </div>
                  <h2 className="text-3xl font-bold text-white leading-tight">{state.previewItem.name}</h2>
                </div>
                <button onClick={() => dispatch({type: 'SET_PREVIEW', payload: null})} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"><X size={24}/></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* 3D Viewer */}
                <div className="aspect-[4/3] w-full">
                  <Molecule3D cid={state.previewItem.cid} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => handleImport(state.previewItem)}
                    disabled={state.importQueue.includes(state.previewItem.cid)}
                    className="py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                  >
                    {state.importQueue.includes(state.previewItem.cid) ? <CheckCircle2 /> : <CloudLightning />}
                    {state.importQueue.includes(state.previewItem.cid) ? "Analysis Queued" : "Import & Analyze"}
                  </button>
                  <button className="py-4 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold flex items-center justify-center gap-2">
                    <Download size={20} /> Download SDF
                  </button>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-white mb-4">Chemical Identifiers</h3>
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-500">SMILES</span>
                      <span className="text-slate-300 text-right break-all max-w-[70%]">{state.previewItem.smiles}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-2">
                      <span className="text-slate-500">Formula</span>
                      <span className="text-slate-300">{state.previewItem.formula}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">InChI Key</span>
                      <span className="text-slate-300">Loading...</span>
                    </div>
                  </div>
                </div>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}