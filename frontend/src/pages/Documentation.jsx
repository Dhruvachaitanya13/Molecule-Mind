/**
 * MOLECULE MIND - KNOWLEDGE BASE v25.1
 * ====================================
 * FIXED VERSION: Added missing 'Microscope' import.
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Book, Search, Terminal, ChevronRight, ChevronDown, 
  Shield, Code, Globe, Database, Zap, Cpu, 
  ExternalLink, Copy, Check, Play, AlertCircle,
  Menu, X, ThumbsUp, ThumbsDown, Hash, Microscope // <--- ADDED HERE
} from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- UTILS ---
function cn(...inputs) { return twMerge(clsx(inputs)); }

// ============================================================================
// 1. CONTENT DATABASE (CMS)
// ============================================================================

const VERSIONS = ["v25.0 (Titan)", "v24.5 (Stable)", "v23.0 (Legacy)"];

const DOCS_DB = [
  {
    id: "getting-started",
    title: "Getting Started",
    icon: Zap,
    pages: [
      {
        id: "intro",
        title: "Introduction",
        content: [
          { type: "h1", text: "Welcome to MoleculeMind Enterprise" },
          { type: "p", text: "MoleculeMind is a cloud-native computational chemistry platform designed to accelerate drug discovery pipelines through high-throughput screening and AI-driven ADMET prediction." },
          { type: "alert", variant: "info", text: "You are viewing the documentation for the Titan Release (v25.0)." },
          { type: "h2", text: "Core Capabilities" },
          { type: "list", items: [
            "**Real-time 3D Rendering**: WebGL-powered visualization of molecular geometries using MMFF94 force fields.",
            "**Federated Search**: Simultaneous querying of internal asset libraries and the NCBI PubChem database.",
            "**Toxicity Profiling**: Heuristic-based prediction of mutagenicity, irritant potential, and reproductive toxicity.",
            "**API-First Design**: Fully headless architecture allowing programmatic access via REST and WebSocket."
          ]},
          { type: "h2", text: "System Requirements" },
          { type: "table", headers: ["Component", "Minimum", "Recommended"], rows: [
            ["Client Browser", "Chrome 90+", "Chrome 110+ (WebGL 2.0)"],
            ["Network Speed", "10 Mbps", "100 Mbps (For large SDF downloads)"],
            ["Screen Resolution", "1366x768", "1920x1080"]
          ]}
        ]
      },
      {
        id: "quickstart",
        title: "Quick Start Guide",
        content: [
          { type: "h1", text: "Quick Start" },
          { type: "p", text: "Follow these steps to analyze your first compound." },
          { type: "step", number: 1, title: "Access the Dashboard", text: "Navigate to the main Command Center using the sidebar." },
          { type: "step", number: 2, title: "Enter a SMILES String", text: "In the input field, type a valid SMILES (e.g., 'CC(=O)OC1=CC=CC=C1C(=O)O' for Aspirin) or a common chemical name." },
          { type: "step", number: 3, title: "Run Simulation", text: "Click the 'Simulate' button or press Ctrl+Enter. The system will perform energy minimization and generate a 3D conformer." },
          { type: "code", lang: "bash", text: "# Example CLI command equivalent\ncurl -X GET https://api.moleculemind.io/v1/analyze/aspirin" }
        ]
      }
    ]
  },
  {
    id: "api-reference",
    title: "API Reference",
    icon: Terminal,
    pages: [
      {
        id: "auth-api",
        title: "Authentication",
        content: [
          { type: "h1", text: "Authentication" },
          { type: "p", text: "All API requests must be authenticated using a Bearer Token." },
          { type: "code", lang: "http", text: "Authorization: Bearer <your_jwt_token>" },
          { type: "playground", method: "POST", endpoint: "/auth/login", body: { username: "admin", password: "***" } }
        ]
      },
      {
        id: "analysis-api",
        title: "Analysis Endpoints",
        content: [
          { type: "h1", text: "Molecular Analysis" },
          { type: "p", text: "The core endpoint for generating chemical data." },
          { type: "h3", text: "GET /api/v1/analyze/{smiles}" },
          { type: "p", text: "Computes physicochemical properties and 3D coordinates." },
          { type: "playground", method: "GET", endpoint: "/analyze/CN1C=NC2=C1C(=O)N(C(=O)N2C)C" }
        ]
      }
    ]
  },
  {
    id: "science",
    title: "Scientific Methodology",
    icon: Microscope,
    pages: [
      {
        id: "force-fields",
        title: "Force Fields",
        content: [
          { type: "h1", text: "Force Field Implementation" },
          { type: "p", text: "We utilize the Merck Molecular Force Field (MMFF94) for organic small molecules." }
        ]
      },
      {
        id: "admet-scoring",
        title: "ADMET Scoring",
        content: [
          { type: "h1", text: "Toxicity Prediction Models" },
          { type: "p", text: "Our ADMET score is a composite index derived from structural alerts." }
        ]
      }
    ]
  }
];

// ============================================================================
// 2. UI COMPONENTS
// ============================================================================

const CodeBlock = ({ lang, text }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-6 rounded-xl overflow-hidden border border-slate-800 bg-[#0d1117] shadow-lg group">
      <div className="flex justify-between items-center px-4 py-2 bg-slate-900/50 border-b border-slate-800">
        <span className="text-xs font-mono text-slate-500 lowercase">{lang}</span>
        <button 
          onClick={handleCopy}
          className="text-slate-500 hover:text-white transition-colors"
        >
          {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm font-mono text-slate-300 leading-relaxed scrollbar-thin scrollbar-thumb-slate-700">
        <code>{text}</code>
      </pre>
    </div>
  );
};

const ApiPlayground = ({ method, endpoint, body }) => {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [status, setStatus] = useState(null);

  const execute = () => {
    setLoading(true);
    setResponse(null);
    setStatus(null);
    
    // Simulate Network Request
    setTimeout(() => {
      setLoading(false);
      setStatus(200);
      setResponse({
        status: "success",
        data: {
          id: "mol_839201",
          properties: { mw: 194.19, logp: 0.8 },
          coordinates: "..."
        }
      });
    }, 1500);
  };

  return (
    <div className="my-8 border border-indigo-500/30 rounded-xl overflow-hidden bg-slate-900/50">
      <div className="p-4 bg-indigo-500/10 border-b border-indigo-500/20 flex items-center gap-2">
        <Terminal size={16} className="text-indigo-400" />
        <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">Live Console</span>
      </div>
      
      <div className="p-6 space-y-4">
        <div className="flex gap-2">
          <span className={cn(
            "px-3 py-2 rounded-lg font-mono font-bold text-sm",
            method === "GET" ? "bg-blue-500/20 text-blue-400" : "bg-emerald-500/20 text-emerald-400"
          )}>{method}</span>
          <div className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 font-mono text-sm text-slate-300 flex items-center">
            <span className="text-slate-600 mr-1">https://api.moleculemind.io/v1</span>
            {endpoint}
          </div>
          <button 
            onClick={execute}
            disabled={loading}
            className="px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {loading ? <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"/> : <Play size={16} />}
            Run
          </button>
        </div>

        {body && (
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase">Request Body</label>
            <textarea 
              readOnly 
              value={JSON.stringify(body, null, 2)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-xs text-slate-400 h-24"
            />
          </div>
        )}

        <AnimatePresence>
          {response && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }} 
              animate={{ opacity: 1, height: "auto" }}
              className="space-y-2"
            >
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-500 uppercase">Response</label>
                <span className="text-xs font-mono text-emerald-400">Status: {status} OK</span>
              </div>
              <div className="bg-black border border-slate-800 rounded-lg p-4 overflow-hidden">
                <pre className="text-xs font-mono text-emerald-400">
                  {JSON.stringify(response, null, 2)}
                </pre>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// ============================================================================
// 3. MAIN DOCUMENTATION ENGINE
// ============================================================================

export default function Documentation() {
  const [activeSection, setActiveSection] = useState(DOCS_DB[0].id);
  const [activePage, setActivePage] = useState(DOCS_DB[0].pages[0].id);
  const [searchQuery, setSearchQuery] = useState("");
  const [version, setVersion] = useState(VERSIONS[0]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // --- Derived State ---
  const currentCategory = DOCS_DB.find(c => c.id === activeSection);
  const currentPage = currentCategory?.pages.find(p => p.id === activePage);

  // --- Renderers ---
  const renderContent = (block, idx) => {
    switch(block.type) {
      case 'h1': return <h1 key={idx} className="text-4xl font-bold text-white mb-6 tracking-tight">{block.text}</h1>;
      case 'h2': return <h2 key={idx} className="text-2xl font-bold text-white mt-10 mb-4 border-b border-slate-800 pb-2">{block.text}</h2>;
      case 'h3': return <h3 key={idx} className="text-xl font-bold text-indigo-400 mt-8 mb-3">{block.text}</h3>;
      case 'p': return <p key={idx} className="text-slate-400 leading-relaxed mb-4 text-lg">{block.text}</p>;
      case 'alert': 
        return (
          <div key={idx} className="my-6 p-4 bg-blue-500/10 border-l-4 border-blue-500 rounded-r-lg flex gap-3 text-blue-300">
            <AlertCircle className="shrink-0" />
            <p className="text-sm">{block.text}</p>
          </div>
        );
      case 'list':
        return (
          <ul key={idx} className="list-disc pl-6 space-y-2 mb-6 text-slate-400">
            {block.items.map((item, i) => (
              <li key={i} dangerouslySetInnerHTML={{ __html: item.replace(/\*\*(.*?)\*\*/g, '<strong class="text-slate-200">$1</strong>') }} />
            ))}
          </ul>
        );
      case 'table':
        return (
          <div key={idx} className="my-6 overflow-hidden rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 border-b border-slate-800 text-slate-200">
                <tr>{block.headers.map((h, i) => <th key={i} className="p-4 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950/50">
                {block.rows.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-900/50">
                    {row.map((cell, j) => <td key={j} className="p-4 text-slate-400">{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 'step':
        return (
          <div key={idx} className="flex gap-4 mb-6 group">
            <div className="flex flex-col items-center">
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-sm font-bold text-white group-hover:border-indigo-500 transition-colors">
                {block.number}
              </div>
              <div className="w-px h-full bg-slate-800 my-2 group-last:hidden" />
            </div>
            <div className="pt-1">
              <h4 className="text-white font-bold text-lg mb-1">{block.title}</h4>
              <p className="text-slate-400">{block.text}</p>
            </div>
          </div>
        );
      case 'code': return <CodeBlock key={idx} lang={block.lang} text={block.text} />;
      case 'playground': return <ApiPlayground key={idx} {...block} />;
      default: return null;
    }
  };

  return (
    <div className="flex h-[calc(100vh-80px)] bg-slate-950 overflow-hidden relative">
      
      {/* 1. SIDEBAR NAVIGATION */}
      <div className={cn(
        "w-80 bg-slate-900 border-r border-slate-800 flex flex-col absolute z-20 h-full lg:static transition-transform duration-300",
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        {/* Version Selector */}
        <div className="p-6 border-b border-slate-800">
          <button className="w-full flex items-center justify-between px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-300 hover:border-slate-600 transition-colors group">
            <span className="font-mono">{version}</span>
            <ChevronDown size={14} className="text-slate-500 group-hover:text-white" />
          </button>
        </div>

        {/* Search */}
        <div className="px-6 py-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-500" size={14} />
            <input 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:border-indigo-500 outline-none transition-all placeholder:text-slate-600"
              placeholder="Search docs..."
            />
          </div>
        </div>

        {/* Navigation Tree */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-6">
          {DOCS_DB.map(section => (
            <div key={section.id}>
              <div className="flex items-center gap-2 px-2 mb-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <section.icon size={14} /> {section.title}
              </div>
              <div className="space-y-0.5">
                {section.pages.map(page => (
                  <button
                    key={page.id}
                    onClick={() => {
                      setActiveSection(section.id);
                      setActivePage(page.id);
                      setMobileMenuOpen(false);
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-lg text-sm transition-all border border-transparent",
                      activePage === page.id 
                        ? "bg-indigo-600 text-white font-medium shadow-md" 
                        : "text-slate-400 hover:bg-slate-800 hover:text-white"
                    )}
                  >
                    {page.title}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. MAIN CONTENT */}
      <div className="flex-1 overflow-y-auto custom-scrollbar scroll-smooth relative">
        {/* Mobile Header */}
        <div className="lg:hidden p-4 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-slate-950/80 backdrop-blur z-10">
          <span className="font-bold text-white">Documentation</span>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 text-slate-400">
            {mobileMenuOpen ? <X /> : <Menu />}
          </button>
        </div>

        <div className="max-w-4xl mx-auto px-8 py-12">
          
          {/* Breadcrumbs */}
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-8">
            <span>Docs</span>
            <ChevronRight size={12} />
            <span>{currentCategory?.title}</span>
            <ChevronRight size={12} />
            <span className="text-indigo-400 font-medium">{currentPage?.title}</span>
          </div>

          {/* Render Page */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {currentPage?.content.map((block, idx) => renderContent(block, idx))}
            </motion.div>
          </AnimatePresence>

          {/* Feedback */}
          <div className="mt-20 pt-8 border-t border-slate-800 flex items-center justify-between">
            <div className="text-sm text-slate-500">
              Last updated: <span className="text-slate-300">October 24, 2026</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-slate-400">Was this page helpful?</span>
              <div className="flex gap-2">
                <button className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-400 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors">
                  <ThumbsUp size={16} />
                </button>
                <button className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-400 hover:text-rose-400 hover:border-rose-500/50 transition-colors">
                  <ThumbsDown size={16} />
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* 3. TABLE OF CONTENTS (Right Rail) */}
      <div className="hidden xl:block w-64 p-8 border-l border-slate-800 bg-slate-950/50">
        <div className="sticky top-8">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
            <Hash size={12} /> On This Page
          </h4>
          <ul className="space-y-3 border-l border-slate-800">
            {currentPage?.content
              .filter(b => b.type === 'h2' || b.type === 'h3')
              .map((h, i) => (
                <li key={i} className={cn("pl-4 text-sm transition-colors cursor-pointer hover:text-indigo-400", h.type === 'h2' ? "text-slate-300 font-medium" : "text-slate-500 ml-2")}>
                  {h.text}
                </li>
              ))}
          </ul>
        </div>
      </div>

    </div>
  );
}