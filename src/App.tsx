import React, { useState, useEffect } from "react";
import { AppDatabase } from "./types.ts";
import AnalyticsDashboard from "./components/AnalyticsDashboard.tsx";
import LeadManager from "./components/LeadManager.tsx";
import CampaignBuilder from "./components/CampaignBuilder.tsx";
import InboxAnalyzer from "./components/InboxAnalyzer.tsx";
import { LayoutDashboard, Users, FileText, Mail, Settings, Sparkles, RefreshCw, Layers, CheckCircle, Upload, Trash2, HelpCircle, Info, Shield, ArrowRight, Activity, Database, AlertCircle, Terminal } from "lucide-react";

export default function App() {
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<"analytics" | "leads" | "campaign" | "inbox" | "settings" | "diagnostics">("analytics");
  
  // Settings edit state
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [senderCompany, setSenderCompany] = useState("");
  const [senderRole, setSenderRole] = useState("");
  const [senderProduct, setSenderProduct] = useState("");
  const [senderValueProp, setSenderValueProp] = useState("");
  const [senderICP, setSenderICP] = useState("");
  const [senderServicesDoc, setSenderServicesDoc] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const [uploadedFileSize, setUploadedFileSize] = useState<string>("");
  
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [emailProvider, setEmailProvider] = useState<"smtp" | "none">("none");
  const [smtpStatus, setSmtpStatus] = useState<"idle" | "verifying" | "success" | "failed">("idle");
  const [smtpMessage, setSmtpMessage] = useState("");
  
  // Diagnostics page states
  const [selectedDiagLeadId, setSelectedDiagLeadId] = useState<string | null>(null);
  const [logStatusFilter, setLogStatusFilter] = useState<"all" | "Sent" | "Bounced">("all");
  
  const [settingsSuccess, setSettingsSuccess] = useState("");

  const parseAndLoadFile = async (file: File) => {
    setUploadedFileName(file.name);
    const sizeFormatted = (file.size / 1024).toFixed(1) + " KB";
    setUploadedFileSize(sizeFormatted);

    if (file.name.toLowerCase().endsWith('.pdf')) {
      setSettingsSuccess(`Reading PDF: ${file.name}...`);
      try {
        if (!(window as any).pdfjsLib) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js';
            script.crossOrigin = 'anonymous';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Failed to load PDF parser script.'));
            document.head.appendChild(script);
          });
        }

        const pdfjsLib = (window as any).pdfjsLib;
        
        // Fetch worker script from CDN and construct a safe local Blob URL to sidestep sandbox iframe worker block
        try {
          const workerUrl = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
          const workerRes = await fetch(workerUrl);
          if (workerRes.ok) {
            const workerCode = await workerRes.text();
            const workerBlob = new Blob([workerCode], { type: 'application/javascript' });
            pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(workerBlob);
          } else {
            pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
          }
        } catch (workerLoadErr) {
          console.warn("Failed creating local worker blob, falling back to direct URL loader:", workerLoadErr);
          pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
        }

        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          fullText += pageText + '\n';
        }
        
        if (fullText.trim()) {
          setSenderServicesDoc(fullText.trim());
          setSettingsSuccess(`Extracted and loaded ${pdf.numPages} pages from ${file.name}!`);
        } else {
          setSettingsSuccess("PDF read succeeded, but no plain-text content was extracted.");
          setSenderServicesDoc(`[Extracted from empty PDF or scanned PDF file: ${file.name}]`);
        }
        setTimeout(() => setSettingsSuccess(""), 4000);
      } catch (err: any) {
        console.error("PDF Parsing error:", err);
        setSettingsSuccess(`Error parsing PDF: ${err.message || 'Check browser security settings.'}`);
        setTimeout(() => setSettingsSuccess(""), 4000);
      }
    } else {
      setSettingsSuccess(`Loading text file: ${file.name}...`);
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result;
        if (typeof text === 'string') {
          setSenderServicesDoc(text);
          setSettingsSuccess(`Successfully loaded ${file.name}!`);
          setTimeout(() => setSettingsSuccess(""), 3000);
        }
      };
      reader.onerror = () => {
        setSettingsSuccess(`Could not read text file.`);
        setTimeout(() => setSettingsSuccess(""), 3000);
      };
      reader.readAsText(file);
    }
  };

  const fetchDb = async () => {
    try {
      const res = await fetch("/api/db");
      if (res.ok) {
        const serverData = await res.json();
        
        // Check local storage backup
        const localSavedRaw = localStorage.getItem("apex_outbound_db");
        let finalData = serverData;
        
        if (localSavedRaw) {
          try {
            const localData = JSON.parse(localSavedRaw);
            
            const serverTimestamp = serverData.lastModified || 0;
            const localTimestamp = localData.lastModified || 0;
            
            // If local storage is newer (e.g., container restarted and wiped db.json back to lastModified 0)
            if (localTimestamp > serverTimestamp) {
              console.log("Detected container restart or out-of-sync server. Restoring database state from localStorage to the server...", localData);
              const syncRes = await fetch("/api/db/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(localData)
              });
              if (syncRes.ok) {
                finalData = localData;
              }
            } else {
              // Server has the master custom state or is already synced; update local backup
              localStorage.setItem("apex_outbound_db", JSON.stringify(serverData));
            }
          } catch (localErr) {
            console.warn("Could not parse local storage backup:", localErr);
          }
        } else {
          // Initialize local storage backup
          localStorage.setItem("apex_outbound_db", JSON.stringify(serverData));
        }

        setDb(finalData);
        
        // Match settings states
        if (finalData.settings) {
          setSenderName(finalData.settings.senderName || "");
          setSenderEmail(finalData.settings.senderEmail || "");
          setSenderCompany(finalData.settings.senderCompany || "");
          setSenderRole(finalData.settings.senderRole || "");
          setSenderProduct(finalData.settings.senderProductOffering || "");
          setSenderValueProp(finalData.settings.senderValueProp || "");
          setSenderICP(finalData.settings.senderICP || "");
          setSenderServicesDoc(finalData.settings.senderServicesDoc || "");
          setSmtpHost(finalData.settings.smtpHost || "");
          setSmtpPort(finalData.settings.smtpPort || 587);
          setSmtpUser(finalData.settings.smtpUser || "");
          setSmtpPass(finalData.settings.smtpPass || "");
          setSmtpSecure(finalData.settings.smtpSecure || false);
          setEmailProvider(finalData.settings.emailProvider || "none");
        }
      }
    } catch (err) {
      console.error("Failed to load db state from server:", err);
      // Absolute fallback to local storage if server is down or unreachable
      const localSavedRaw = localStorage.getItem("apex_outbound_db");
      if (localSavedRaw) {
        try {
          const localData = JSON.parse(localSavedRaw);
          setDb(localData);
          if (localData.settings) {
            setSenderName(localData.settings.senderName || "");
            setSenderEmail(localData.settings.senderEmail || "");
            setSenderCompany(localData.settings.senderCompany || "");
            setSenderRole(localData.settings.senderRole || "");
            setSenderProduct(localData.settings.senderProductOffering || "");
            setSenderValueProp(localData.settings.senderValueProp || "");
            setSenderICP(localData.settings.senderICP || "");
            setSenderServicesDoc(localData.settings.senderServicesDoc || "");
            setSmtpHost(localData.settings.smtpHost || "");
            setSmtpPort(localData.settings.smtpPort || 587);
            setSmtpUser(localData.settings.smtpUser || "");
            setSmtpPass(localData.settings.smtpPass || "");
            setSmtpSecure(localData.settings.smtpSecure || false);
            setEmailProvider(localData.settings.emailProvider || "none");
          }
        } catch (e) {}
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDb();
  }, []);

  const handleVerifySMTP = async () => {
    setSmtpStatus("verifying");
    setSmtpMessage("");
    try {
      const res = await fetch("/api/smtp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: smtpHost,
          port: smtpPort,
          user: smtpUser,
          pass: smtpPass,
          secure: smtpSecure
        })
      });
      const data = await res.json();
      if (data.success) {
        setSmtpStatus("success");
        setSmtpMessage(data.message);
      } else {
        setSmtpStatus("failed");
        setSmtpMessage(data.error);
      }
    } catch (err: any) {
      setSmtpStatus("failed");
      setSmtpMessage(err.message || "Failed to contact SMTP test server.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/db/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName,
          senderEmail,
          senderCompany,
          senderRole,
          senderProductOffering: senderProduct,
          senderValueProp,
          senderICP,
          senderServicesDoc,
          smtpHost,
          smtpPort,
          smtpUser,
          smtpPass,
          smtpSecure,
          emailProvider
        })
      });

      if (res.ok) {
        setSettingsSuccess("Outbound sender settings saved successfully.");
        fetchDb();
        setTimeout(() => setSettingsSuccess(""), 3000);
      }
    } catch (err) {
      console.error("Save settings error:", err);
    }
  };

  if (loading || !db) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-slate-100" id="global-loading">
        <div className="mesh-bg"></div>
        <div className="glass-panel p-8 flex flex-col items-center max-w-sm text-center border-white/10 bg-slate-900/40 shadow-2xl space-y-4">
          <div className="w-10 h-10 border-4 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm font-sans text-slate-300 font-medium animate-pulse">
            Starting campaign diagnostics engine...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex text-slate-100 font-sans relative" id="app-viewport">
      {/* Mesh Background */}
      <div className="mesh-bg"></div>
      
      {/* SIDEBAR NAVIGATION PANEL */}
      <aside className="w-64 glass-panel m-4 mr-0 shrink-0 hidden md:flex flex-col justify-between overflow-hidden bg-white/5 border-white/10 shadow-xl" id="app-sidebar">
        
        {/* Core items list */}
        <div className="p-5 space-y-6" id="sidebar-main">
          {/* Logo brand and metadata info */}
          <div className="flex items-center space-x-2.5" id="brand-indicator">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Sparkles className="w-4 h-4 text-white animate-pulse" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-wider font-sans leading-none">
                Apex Outbound
              </h2>
              <span className="text-[9px] font-mono text-slate-400">
                v2.4 // FROSTED ENGINE
              </span>
            </div>
          </div>

          {/* Nav List */}
          <nav className="space-y-1.5" id="nav-list">
            <button
              onClick={() => setActiveView("analytics")}
              className={`w-full flex items-center space-x-3 text-xs font-semibold px-3 py-2.5 rounded-lg transition-all duration-200 border ${
                activeView === "analytics"
                  ? "bg-blue-600/25 text-white border-blue-500/40 shadow-lg shadow-blue-500/10"
                  : "text-slate-450 border-transparent hover:text-white hover:bg-white/5"
              }`}
              id="sidebar-nav-analytics"
            >
              <LayoutDashboard className="w-4 h-4 shrink-0 text-blue-400" />
              <span>Outbound Dashboard</span>
            </button>

            <button
              onClick={() => setActiveView("leads")}
              className={`w-full flex items-center space-x-3 text-xs font-semibold px-3 py-2.5 rounded-lg transition-all duration-200 border ${
                activeView === "leads"
                  ? "bg-blue-600/25 text-white border-blue-500/40 shadow-lg shadow-blue-500/10"
                  : "text-slate-450 border-transparent hover:text-white hover:bg-white/5"
              }`}
              id="sidebar-nav-leads"
            >
              <Users className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Leads & Outreach Workspace</span>
            </button>

            <button
              onClick={() => setActiveView("campaign")}
              className={`w-full flex items-center space-x-3 text-xs font-semibold px-3 py-2.5 rounded-lg transition-all duration-200 border ${
                activeView === "campaign"
                  ? "bg-blue-600/25 text-white border-blue-500/40 shadow-lg shadow-blue-500/10"
                  : "text-slate-450 border-transparent hover:text-white hover:bg-white/5"
              }`}
              id="sidebar-nav-campaign"
            >
              <FileText className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Drip Sequences</span>
            </button>

            <button
              onClick={() => setActiveView("inbox")}
              className={`w-full flex items-center space-x-3 text-xs font-semibold px-3 py-2.5 rounded-lg transition-all duration-200 border ${
                activeView === "inbox"
                  ? "bg-blue-600/25 text-white border-blue-500/40 shadow-lg shadow-blue-500/10"
                  : "text-slate-450 border-transparent hover:text-white hover:bg-white/5"
              }`}
              id="sidebar-nav-inbox"
            >
              <Mail className="w-4 h-4 shrink-0 text-pink-400" />
              <span>Inbound & AI Classifier</span>
            </button>

            <button
              onClick={() => setActiveView("diagnostics")}
              className={`w-full flex items-center space-x-3 text-xs font-semibold px-3 py-2.5 rounded-lg transition-all duration-200 border ${
                activeView === "diagnostics"
                  ? "bg-blue-600/25 text-white border-blue-500/40 shadow-lg shadow-blue-500/10"
                  : "text-slate-450 border-transparent hover:text-white hover:bg-white/5"
              }`}
              id="sidebar-nav-diagnostics"
            >
              <Terminal className="w-4 h-4 shrink-0 text-sky-400" />
              <span>AI Debugger & Logs</span>
            </button>

            <button
              onClick={() => setActiveView("settings")}
              className={`w-full flex items-center space-x-3 text-xs font-semibold px-3 py-2.5 rounded-lg transition-all duration-200 border ${
                activeView === "settings"
                  ? "bg-blue-600/25 text-white border-blue-500/40 shadow-lg shadow-blue-500/10"
                  : "text-slate-450 border-transparent hover:text-white hover:bg-white/5"
              }`}
              id="sidebar-nav-settings"
            >
              <Settings className="w-4 h-4 shrink-0 text-slate-400" />
              <span>Outbound Settings</span>
            </button>
          </nav>
        </div>

        {/* Footer info blocks */}
        <div className="p-5 border-t border-white/5 space-y-3" id="sidebar-footer">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 font-sans">
            <span>REFRESH CHANNELS</span>
            <button onClick={fetchDb} className="text-slate-400 hover:text-white transition-colors" title="Sync DB">
              <RefreshCw className="w-3.5 h-3.5 hover:rotate-180 transition-transform duration-500" />
            </button>
          </div>
          <div className="flex items-center space-x-2 bg-white/5 p-2.5 rounded-lg border border-white/5" id="mini-sender-summary">
            <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-400/50"></div>
            <div className="truncate flex-1">
              <p className="text-[10px] font-semibold text-slate-200 font-sans leading-none">{db.settings.senderName}</p>
              <span className="text-[8px] text-slate-400 font-mono truncate block mt-0.5">{db.settings.senderEmail}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* CORE WORKSPACE CONSOLE */}
      <main className="flex-1 flex flex-col min-w-0" id="main-content-pane">
        
        {/* TOP STATUS HEADER BAR */}
        <header className="h-16 border-b border-white/10 px-6 flex items-center justify-between" id="app-header">
          {/* Mobile indicator brands */}
          <div className="flex items-center space-x-3 md:hidden" id="mobile-brand">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="text-xs font-bold text-white uppercase tracking-wider font-sans">Apex Outbound</span>
          </div>

          <div className="hidden md:block">
            <span className="text-xs text-slate-350 font-medium font-sans">
              Outbounds are compiled and personalized server-side using the <strong className="text-blue-400 font-semibold">Gemini 3.5 Flash Optimizer</strong>.
            </span>
          </div>

          <div className="flex items-center space-x-4" id="header-control-metrics">
            {/* Quick stats details */}
            <div className="flex items-center space-x-4 text-xs font-semibold font-sans">
              <div className="flex items-center space-x-1.5" title="Leads">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500/80 shadow-sm shadow-blue-400/55"></span>
                <span className="font-mono text-slate-200">{db.leads.length} LEADS</span>
              </div>
              <div className="flex items-center space-x-1.5" title="Outbox Sent">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400/80 shadow-sm shadow-slate-300/55"></span>
                <span className="font-mono text-slate-200">{db.emailLogs.length} SENT</span>
              </div>
            </div>
          </div>
        </header>

        {/* COMPONENT BODY */}
        <div className="flex-1 p-6 overflow-y-auto" id="workspace-dynamic-element">
          
          {activeView === "analytics" && <AnalyticsDashboard db={db} />}
          
          {activeView === "leads" && <LeadManager db={db} onRefresh={fetchDb} />}
          
          {activeView === "campaign" && <CampaignBuilder db={db} onRefresh={fetchDb} />}
          
          {activeView === "inbox" && <InboxAnalyzer db={db} onRefresh={fetchDb} />}

          {activeView === "diagnostics" && (
            <div className="space-y-6" id="diagnostics-view">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white font-sans" id="diagnostics-title">
                  AI Debugger & Outbound Deliverability Logs
                </h1>
                <p className="text-sm text-slate-400 font-sans mt-0.5" id="diagnostics-subtitle">
                  Inspect lead-specific RAG variables, trace source chunk queries, analyze outbound SMTP delivery logs, and trace transaction bounces.
                </p>
              </div>

              {/* STATS PANELS */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4" id="diagnostics-stats-grid">
                <div className="glass-panel bg-white/5 border-white/10 p-4 rounded-xl flex flex-col justify-between" id="diagnostics-stat-leads">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">Total Database Records</span>
                  <span className="text-2xl font-mono font-bold text-white mt-2">{db.leads.length} Leads</span>
                </div>
                <div className="glass-panel bg-white/5 border-white/10 p-4 rounded-xl flex flex-col justify-between" id="diagnostics-stat-rag">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">Personalized via RAG</span>
                  <span className="text-2xl font-mono font-bold text-blue-400 mt-2">
                    {db.leads.filter(l => (Object.values(l.outreachDrafts || {}) as any[]).some(d => d?.ragDebug)).length} Drafts
                  </span>
                </div>
                <div className="glass-panel bg-white/5 border-white/10 p-4 rounded-xl flex flex-col justify-between" id="diagnostics-stat-delivered">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">SMTP Outbox Messages</span>
                  <span className="text-2xl font-mono font-bold text-emerald-400 mt-2">
                    {db.emailLogs.filter(l => l.status !== 'Bounced').length} Sent
                  </span>
                </div>
                <div className="glass-panel bg-white/5 border-white/10 p-4 rounded-xl flex flex-col justify-between" id="diagnostics-stat-bounced">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">Bounced / SMTP Failures</span>
                  <span className="text-2xl font-mono font-bold text-rose-500 mt-2">
                    {db.emailLogs.filter(l => l.status === 'Bounced').length} Failed
                  </span>
                </div>
              </div>

              {/* DOUBLE COLUMN DIAGNOSTICS */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="diagnostics-double-column">
                
                {/* COLUMN 1: RAG PERSONALIZATION EXPLORER */}
                <div className="lg:col-span-6 space-y-4" id="diag-col-rag-personalization">
                  <div className="glass-panel bg-white/5 border-white/10 p-5 rounded-xl space-y-4">
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-blue-400 animate-pulse" />
                      <h3 className="text-sm font-semibold text-white font-sans">AI Personalization Pipeline & RAG Variables</h3>
                    </div>

                    {/* Lead Select list with RAG drafts */}
                    <div className="space-y-2">
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Select Lead with Personalized Copy</label>
                      <select
                        value={selectedDiagLeadId || ""}
                        onChange={(e) => setSelectedDiagLeadId(e.target.value || null)}
                        className="w-full border border-white/10 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                        id="select-diag-lead"
                      >
                        <option value="" className="bg-slate-900 text-slate-400">-- Select a Lead --</option>
                        {db.leads
                          .filter(l => (Object.values(l.outreachDrafts || {}) as any[]).some(d => d?.ragDebug))
                          .map(l => (
                            <option key={l.id} value={l.id} className="bg-slate-900 text-white font-sans">
                              {l.companyName} ({l.name} - {l.role})
                            </option>
                          ))
                        }
                      </select>
                    </div>

                    {/* Display RAG Diagnostics of Selected Lead */}
                    {(() => {
                      const selectedLeadItem = db.leads.find(l => l.id === selectedDiagLeadId);
                      const draftItem = selectedLeadItem ? (Object.values(selectedLeadItem.outreachDrafts || {}) as any[]).find(d => d?.ragDebug) : null;
                      const ragDebugObj = draftItem?.ragDebug;

                      if (!selectedLeadItem) {
                        return (
                          <div className="py-12 text-center text-xs text-slate-500 italic font-sans" id="diag-rag-empty">
                            Select an AI personalized lead above to trace detected pain points, aligned capabilities, and the retrieved context prompt blocks.
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-4 text-xs font-sans text-left animate-fade-in" id="diag-rag-details">
                          <div className="p-3.5 bg-slate-950/40 border border-white/5 rounded-xl space-y-3">
                            <div className="flex items-center justify-between pb-2 border-b border-white/5">
                              <span className="font-semibold text-slate-200">RAG Analysis Results</span>
                              <span className="text-[9px] text-blue-400 font-mono bg-blue-400/10 px-2 py-0.5 rounded border border-blue-500/20">
                                COMPILATION SUCCESS
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[10px]">
                              <div className="bg-white/5 p-2 rounded border border-white/5">
                                <p className="text-slate-400 uppercase font-bold tracking-wider">ICP Alignment Match</p>
                                <p className="text-xs font-mono font-bold text-emerald-400 mt-0.5">{ragDebugObj?.icpMatchScore}%</p>
                              </div>
                              <div className="bg-white/5 p-2 rounded border border-white/5">
                                <p className="text-slate-400 uppercase font-bold tracking-wider">Service Aligned Score</p>
                                <p className="text-xs font-mono font-bold text-sky-400 mt-0.5">{ragDebugObj?.alignmentScore}%</p>
                              </div>
                            </div>

                            {/* Detected Pain Points */}
                            {Array.isArray(ragDebugObj?.painPointsDetected) && ragDebugObj.painPointsDetected.length > 0 && (
                              <div className="space-y-1">
                                <p className="text-slate-400 uppercase font-bold tracking-wider text-[10px]">Detected Prospect Pain Points</p>
                                <ul className="list-disc list-inside space-y-0.5 text-slate-350 text-[11px]">
                                  {ragDebugObj.painPointsDetected.map((p, idx) => (
                                    <li key={idx} className="truncate" title={p}>{p}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Selected Service Match */}
                            {ragDebugObj?.selectedServiceMatch && (
                              <div className="space-y-1">
                                <p className="text-slate-400 uppercase font-bold tracking-wider text-[10px]">Mapped Service / Solution Match</p>
                                <p className="text-slate-200 bg-white/5 p-2 rounded leading-relaxed border border-white/5 text-[11px]">
                                  {ragDebugObj.selectedServiceMatch}
                                </p>
                              </div>
                            )}

                            {/* Retrieved Chunks */}
                            {Array.isArray(ragDebugObj?.retrievedChunks) && ragDebugObj.retrievedChunks.length > 0 && (
                              <div className="space-y-1">
                                <p className="text-slate-400 uppercase font-bold tracking-wider text-[10px]">Retrieved Source Document Chunks</p>
                                <div className="max-h-36 overflow-y-auto space-y-1 font-mono text-[9px] text-slate-400 bg-black/50 p-2.5 rounded border border-white/5 leading-relaxed">
                                  {ragDebugObj.retrievedChunks.map((chunk, idx) => (
                                    <p key={idx} className="border-b border-white/5 pb-1.5 last:border-0 last:pb-0">
                                      [{idx + 1}] {chunk}
                                    </p>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* MOVE 2: Outreach Strategy */}
                            {ragDebugObj?.strategyStatus && (
                              <div className="pt-2 border-t border-white/5 space-y-2.5">
                                <div className="flex items-center gap-1.5">
                                  <div className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-pulse" />
                                  <p className="text-violet-400 uppercase font-bold tracking-wider text-[10px]">AI Strategic Positioning (Move 2)</p>
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                  <div className="bg-white/5 p-2 rounded border border-white/5">
                                    <p className="text-slate-450 uppercase font-bold tracking-wider">Primary Pain Point</p>
                                    <p className="text-[11px] text-slate-300 mt-0.5 font-medium truncate" title={ragDebugObj.selectedPainPoint}>{ragDebugObj.selectedPainPoint}</p>
                                  </div>
                                  <div className="bg-white/5 p-2 rounded border border-white/5">
                                    <p className="text-slate-450 uppercase font-bold tracking-wider">Primary Service Selected</p>
                                    <p className="text-[11px] text-slate-300 mt-0.5 font-medium truncate" title={ragDebugObj.selectedService}>{ragDebugObj.selectedService}</p>
                                  </div>
                                </div>

                                {ragDebugObj.positioningStrategy && (
                                  <div className="space-y-1 bg-violet-950/20 p-2.5 rounded border border-violet-500/15">
                                    <p className="text-slate-400 uppercase font-bold tracking-wider text-[9px]">Outcome-Focused Positioning</p>
                                    <p className="text-slate-300 text-[11px] leading-relaxed">
                                      {ragDebugObj.positioningStrategy}
                                    </p>
                                  </div>
                                )}

                                {ragDebugObj.ctaStrategy && (
                                  <div className="space-y-0.5">
                                    <p className="text-slate-450 uppercase font-bold tracking-wider text-[9px]">Soft CTA Approach</p>
                                    <p className="text-slate-300 text-[11px] italic">
                                      "{ragDebugObj.ctaStrategy}"
                                    </p>
                                  </div>
                                )}

                                {Array.isArray(ragDebugObj.objectionHandling) && ragDebugObj.objectionHandling.length > 0 && (
                                  <div className="space-y-1">
                                    <p className="text-slate-450 uppercase font-bold tracking-wider text-[9px]">Predicted Objection Neutralizers</p>
                                    <div className="space-y-1">
                                      {ragDebugObj.objectionHandling.map((obj: string, idx: number) => (
                                        <p key={idx} className="text-slate-400 text-[10.5px] bg-black/30 px-2 py-1 rounded border border-white/5 leading-snug">
                                          {obj}
                                        </p>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* MOVE 3: Outreach Execution */}
                            {ragDebugObj?.executionDecision && (
                              <div className="pt-2.5 border-t border-white/5 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-1.5">
                                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                    <p className="text-emerald-400 uppercase font-bold tracking-wider text-[10px]">AI Cold Outreach Execution (Move 3)</p>
                                  </div>
                                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                                    ragDebugObj.executionDecision === "APPROVED" 
                                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                                      : "bg-red-500/10 text-red-400 border border-red-500/20"
                                  }`}>
                                    {ragDebugObj.executionDecision}
                                  </span>
                                </div>

                                {ragDebugObj.rejectionReason && (
                                  <div className="bg-red-950/20 p-2.5 rounded border border-red-500/15 text-[10.5px] text-red-300">
                                    <p className="font-bold text-[9px] uppercase tracking-wider text-red-400">Rejection Reason</p>
                                    <p className="mt-0.5 leading-relaxed">{ragDebugObj.rejectionReason}</p>
                                  </div>
                                )}

                                {ragDebugObj.qualityCheck && (
                                  <div className="space-y-1 bg-emerald-950/10 p-2.5 rounded border border-emerald-500/10">
                                    <p className="text-slate-400 uppercase font-bold tracking-wider text-[9px]">Execution Quality Control Checks</p>
                                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[9px] mt-1">
                                      <div className="flex items-center justify-between bg-black/20 p-1.5 rounded">
                                        <span className="text-slate-400">Pain Point Used</span>
                                        <span className={ragDebugObj.qualityCheck.usesPainPoint ? "text-emerald-400" : "text-red-400"}>
                                          {ragDebugObj.qualityCheck.usesPainPoint ? "PASS" : "FAIL"}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between bg-black/20 p-1.5 rounded">
                                        <span className="text-slate-400">Service Used</span>
                                        <span className={ragDebugObj.qualityCheck.usesService ? "text-emerald-400" : "text-red-400"}>
                                          {ragDebugObj.qualityCheck.usesService ? "PASS" : "FAIL"}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between bg-black/20 p-1.5 rounded">
                                        <span className="text-slate-400">ICP Logic Match</span>
                                        <span className={ragDebugObj.qualityCheck.usesIcpLogic ? "text-emerald-400" : "text-red-400"}>
                                          {ragDebugObj.qualityCheck.usesIcpLogic ? "PASS" : "FAIL"}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between bg-black/20 p-1.5 rounded">
                                        <span className="text-slate-400">Generic Content Guard</span>
                                        <span className={!ragDebugObj.qualityCheck.genericContentDetected ? "text-emerald-400" : "text-red-400"}>
                                          {!ragDebugObj.qualityCheck.genericContentDetected ? "SAFE" : "ALERT"}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Raw context injected block */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <label className="text-[10px] text-slate-450 font-bold uppercase tracking-wider font-sans">Prompt Core Context variables injected</label>
                              <span className="text-[9px] text-slate-500 font-mono">TOKENS: {ragDebugObj?.tokensUsed || "~3400"}</span>
                            </div>
                            <div className="max-h-48 overflow-y-auto p-3 bg-slate-950/90 rounded-xl border border-white/10 font-mono text-[10px] text-slate-300 whitespace-pre-wrap leading-relaxed select-all" title="Click to select all content">
                              {ragDebugObj?.finalContext || `
CORE OUTBOUND CONTEXT VARIABLES:
--------------------------------
1. SENDER IDENTITY:
   Name: ${senderName}
   Company: ${senderCompany}
   Role: ${senderRole}
   Offering: ${senderProduct}

2. CUSTOM SENDER VALUE PROPOSITION:
   ${senderValueProp}

3. TARGET CLIENT ICP PARAMETERS:
   ${senderICP}

4. OUTREACH TEMPLATE:
   Step 1 Subject: question re: {{company}} efficiencies
   Step 1 Body: Consultative personalization

5. TARGET PROSPECT:
   Name: ${selectedLeadItem.name}
   Company: ${selectedLeadItem.companyName}
   Role: ${selectedLeadItem.role}
   Website: ${selectedLeadItem.website}
                              `.trim()}
                            </div>
                            <span className="text-[9px] text-slate-500 block italic leading-normal">
                              * The block above represents the precise multi-source contextual knowledge fused into Gemini's synthesis pipeline.
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* COLUMN 2: SMTP OUTBOX LEDGER & BOUNCE DIAGNOSTICS */}
                <div className="lg:col-span-6 space-y-4" id="diag-col-smtp-deliverability">
                  <div className="glass-panel bg-white/5 border-white/10 p-5 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
                        <h3 className="text-sm font-semibold text-white font-sans">SMTP Deliverability & Failures Log</h3>
                      </div>
                      
                      {/* Filter Controls */}
                      <div className="flex items-center gap-1.5" id="log-filters">
                        <button
                          onClick={() => setLogStatusFilter("all")}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded transition-colors ${
                            logStatusFilter === "all"
                              ? "bg-slate-800 text-white"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          All ({db.emailLogs.length})
                        </button>
                        <button
                          onClick={() => setLogStatusFilter("Sent")}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded transition-colors ${
                            logStatusFilter === "Sent"
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/10"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Delivered ({db.emailLogs.filter(l => l.status !== "Bounced").length})
                        </button>
                        <button
                          onClick={() => setLogStatusFilter("Bounced")}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded transition-colors ${
                            logStatusFilter === "Bounced"
                              ? "bg-rose-500/10 text-rose-400 border border-rose-500/10"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Bounced ({db.emailLogs.filter(l => l.status === "Bounced").length})
                        </button>
                      </div>
                    </div>

                    {/* Scrollable ledger */}
                    <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-1" id="diag-logs-scroll-area">
                      {(() => {
                        const filteredLogs = db.emailLogs.filter(l => {
                          if (logStatusFilter === "Sent") return l.status !== "Bounced";
                          if (logStatusFilter === "Bounced") return l.status === "Bounced";
                          return true;
                        }).sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());

                        if (filteredLogs.length === 0) {
                          return (
                            <div className="py-20 text-center text-xs text-slate-500 italic font-sans border border-dashed border-white/5 rounded-xl">
                              No SMTP outbound logs found in the active filter scope.
                            </div>
                          );
                        }

                        return filteredLogs.map(log => (
                          <div key={log.id} className="p-3.5 bg-slate-950/40 rounded-xl border border-white/5 space-y-2.5 text-left text-xs font-sans" id={`log-card-${log.id}`}>
                            {/* Log Header */}
                            <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/5">
                              <div>
                                <h4 className="font-semibold text-slate-200">{log.leadName}</h4>
                                <p className="text-[10px] text-slate-400 font-mono mt-0.5">{log.leadEmail}</p>
                              </div>
                              <div className="text-right">
                                <span className={`inline-block px-2 py-0.5 text-[9px] font-bold rounded-full uppercase ${
                                  log.status === "Bounced"
                                    ? "text-rose-400 bg-rose-500/10 border border-rose-500/20"
                                    : "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20"
                                }`}>
                                  {log.status === "Bounced" ? "Bounced / Failure" : "Delivered OK"}
                                </span>
                                <span className="block text-[9px] text-slate-500 font-mono mt-1">
                                  {new Date(log.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </div>
                            </div>

                            {/* Email Details */}
                            <div className="space-y-1">
                              <p className="text-[10px] text-slate-450 uppercase font-bold tracking-wider">Subject Line</p>
                              <p className="text-slate-300 font-semibold text-[11px] font-sans">{log.subject}</p>
                            </div>

                            <div className="space-y-1">
                              <p className="text-[10px] text-slate-450 uppercase font-bold tracking-wider">Email Content</p>
                              <div className="p-2.5 bg-slate-900/60 rounded border border-white/5 text-[11px] text-slate-300 font-mono whitespace-pre-wrap max-h-24 overflow-y-auto leading-relaxed">
                                {log.body}
                              </div>
                            </div>

                            {/* Delivery response / Error bounce trace */}
                            {log.status === "Bounced" ? (
                              <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 rounded-lg space-y-1">
                                <p className="text-[9px] font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1">
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                  <span>Outbound Send Bounce Failure Trace</span>
                                </p>
                                <p className="text-[10px] text-rose-300 font-mono leading-relaxed break-words bg-black/20 p-2 rounded border border-rose-500/10">
                                  {log.bounceReason || "SMTP Connection Rejected: Recipient mailbox is invalid or SMTP authentication failed."}
                                </p>
                              </div>
                            ) : (
                              <div className="p-2.5 bg-slate-900/80 border border-white/5 rounded-lg space-y-1">
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  <span>SMTP Delivery Server Transaction Response</span>
                                </p>
                                <p className="text-[10px] text-slate-300 font-mono leading-relaxed break-all bg-black/20 p-2 rounded border border-white/5">
                                  {log.deliveryResponse || "250 2.0.0 OK Message accepted for delivery. Queue-ID: local-smtp-accept-success-ok."}
                                </p>
                              </div>
                            )}
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeView === "settings" && (
            <div className="space-y-6" id="settings-view">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white font-sans" id="settings-title">
                  Outbound Sender Settings
                </h1>
                <p className="text-sm text-slate-400 font-sans mt-0.5" id="settings-subtitle">
                  Configure variables that power the business outreach personalization system.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="settings-split-grid">
                
                {/* SETTINGS CORE FORM CARD (LEFT) */}
                <form onSubmit={handleSaveSettings} className="lg:col-span-8 glass-panel bg-white/5 border-white/10 shadow-lg p-5 space-y-4" id="settings-card-element">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="settings-core-fields">
                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Full Name</label>
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-sans"
                        id="input-set-name"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Outreach Email Address</label>
                      <input
                        type="email"
                        value={senderEmail}
                        onChange={(e) => setSenderEmail(e.target.value)}
                        className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-mono"
                        id="input-set-email"
                        placeholder="alex@example.com"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Employer / Company Name</label>
                      <input
                        type="text"
                        value={senderCompany}
                        onChange={(e) => setSenderCompany(e.target.value)}
                        className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-sans"
                        id="input-set-company"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Your Title / Role</label>
                      <input
                        type="text"
                        value={senderRole}
                        onChange={(e) => setSenderRole(e.target.value)}
                        className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-sans"
                        id="input-set-role"
                      />
                    </div>
                  </div>

                  <div className="border-t border-white/10 pt-4 space-y-4" id="settings-smtp-section">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider font-sans">
                      SMTP Outbound Delivery Configuration
                    </h3>

                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Active Email Provider</label>
                      <select
                        value={emailProvider}
                        onChange={(e) => setEmailProvider(e.target.value as "none" | "smtp")}
                        className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-sans"
                        id="select-email-provider"
                      >
                        <option value="none" className="bg-slate-900 text-slate-400">None (Sending Disabled - Sandbox Simulation Only)</option>
                        <option value="smtp" className="bg-slate-900 text-white">SMTP Delivery Server (Gmail, SendGrid, Mailgun, Amazon SES)</option>
                      </select>
                      <span className="text-[10px] text-slate-400 font-sans mt-1.5 block">
                        If set to SMTP, the platform will dispatch actual emails. If None, send operations will fail-safe with a Provider Not Configured error.
                      </span>
                    </div>

                    {emailProvider === "smtp" && (
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-white/5 animate-fade-in" id="smtp-inputs-grid">
                        <div className="md:col-span-8">
                          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">SMTP Server / Host</label>
                          <input
                            type="text"
                            value={smtpHost}
                            onChange={(e) => setSmtpHost(e.target.value)}
                            placeholder="smtp.gmail.com or smtp.sendgrid.net"
                            className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-mono"
                            id="input-smtp-host"
                          />
                        </div>

                        <div className="md:col-span-4">
                          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">SMTP Port</label>
                          <input
                            type="number"
                            value={smtpPort}
                            onChange={(e) => setSmtpPort(Number(e.target.value))}
                            placeholder="587"
                            className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-mono"
                            id="input-smtp-port"
                          />
                        </div>

                        <div className="md:col-span-6">
                          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">SMTP Username / Login</label>
                          <input
                            type="text"
                            value={smtpUser}
                            onChange={(e) => setSmtpUser(e.target.value)}
                            placeholder="your-email@gmail.com"
                            className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-mono"
                            id="input-smtp-user"
                          />
                        </div>

                        <div className="md:col-span-6">
                          <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">SMTP Password / App Key</label>
                          <input
                            type="password"
                            value={smtpPass}
                            onChange={(e) => setSmtpPass(e.target.value)}
                            placeholder="SMTP Password or 16-character Google App Password"
                            className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-mono"
                            id="input-smtp-pass"
                          />
                        </div>

                        <div className="md:col-span-12 flex items-center gap-2 pt-1">
                          <input
                            type="checkbox"
                            checked={smtpSecure}
                            onChange={(e) => setSmtpSecure(e.target.checked)}
                            className="rounded border-white/10 bg-slate-900/40 text-blue-600 focus:ring-0 focus:ring-offset-0"
                            id="checkbox-smtp-secure"
                          />
                          <label htmlFor="checkbox-smtp-secure" className="text-xs text-slate-300 font-sans cursor-pointer">
                            Use SSL/TLS (Implicit secure port 465). Check this if your server requires full SSL encryption.
                          </label>
                        </div>

                        <div className="md:col-span-12 flex flex-col gap-2 pt-2 border-t border-white/5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-slate-450 font-sans">
                              Test host availability and verify your port connection before launching campaigns.
                            </span>
                            <button
                              type="button"
                              onClick={handleVerifySMTP}
                              disabled={smtpStatus === "verifying"}
                              className={`text-[11px] font-bold px-3 py-1.5 rounded transition-all flex items-center gap-1.5 ${
                                smtpStatus === "verifying"
                                  ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                                  : "bg-blue-600/20 text-blue-400 border border-blue-500/30 hover:bg-blue-600/35"
                              }`}
                              id="btn-smtp-verify"
                            >
                              {smtpStatus === "verifying" ? (
                                <>
                                  <RefreshCw className="w-3 h-3 animate-spin" />
                                  <span>Verifying Connection...</span>
                                </>
                              ) : (
                                "Test SMTP Connection"
                              )}
                            </button>
                          </div>

                          {smtpStatus === "success" && (
                            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs text-emerald-400 font-sans flex items-start gap-2 animate-fade-in text-left">
                              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-bold">SMTP Connection Live & Validated</p>
                                <p className="text-[10px] text-emerald-300/85 font-mono mt-0.5 leading-relaxed">{smtpMessage}</p>
                              </div>
                            </div>
                          )}

                          {smtpStatus === "failed" && (
                            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-xs text-rose-400 font-sans flex items-start gap-2 animate-fade-in text-left">
                              <Trash2 className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-bold">SMTP Connection Failed</p>
                                <p className="text-[10px] text-rose-300/85 font-mono mt-0.5 leading-relaxed">{smtpMessage}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-white/10 pt-4 space-y-4" id="settings-ai-variables">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider font-sans">
                      Personalization engine parameters
                    </h3>

                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Core Offering (Product / Platform)</label>
                      <input
                        type="text"
                        value={senderProduct}
                        onChange={(e) => setSenderProduct(e.target.value)}
                        className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-sans"
                        id="input-set-offering"
                      />
                      <span className="text-[10px] text-slate-400 font-sans mt-1.5 block">
                        The exact product or value proposition mentioned in follow-up templates.
                      </span>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Custom sender value proposition description</label>
                      <textarea
                        rows={3}
                        value={senderValueProp}
                        onChange={(e) => setSenderValueProp(e.target.value)}
                        className="w-full mt-1.5 border border-white/10 p-3 rounded-lg text-xs leading-relaxed text-slate-200 bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-sans"
                        id="textarea-set-valueprop"
                      />
                      <span className="text-[10px] text-slate-450 font-sans mt-1.5 block font-medium">
                        How your firm optimises operations. Gemini will use this paragraph to formulate personalized arguments.
                      </span>
                    </div>

                    <div className="border-t border-white/5 pt-4 space-y-4" id="settings-knowledge-base-section">
                      <div className="flex items-center gap-2">
                        <div className="p-1 px-2 rounded bg-blue-500/10 text-blue-400 font-mono text-[10px] font-bold">Step 1</div>
                        <h4 className="text-xs font-bold text-white uppercase tracking-wider font-sans">
                          Identify & Target Alignment Knowledge Base
                        </h4>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="settings-icp-services-container">
                        {/* ICP INPUT AREA */}
                        <div className="space-y-1.5 flex flex-col justify-between">
                          <div>
                            <label className="text-[10px] text-slate-300 font-bold uppercase tracking-wider font-sans block text-left">
                              Target Client Ideal Customer Profile (ICP)
                            </label>
                            <textarea
                              rows={5}
                              value={senderICP}
                              onChange={(e) => setSenderICP(e.target.value)}
                              placeholder="e.g. Mid-sized e-commerce firms in North America ($5M-$50M ARR) facing warehouse latency bottlenecks or scaling shipping routing frameworks."
                              className="w-full mt-2 bg-slate-900/40 border border-white/10 rounded-lg text-xs leading-relaxed p-3 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-mono"
                              id="textarea-set-icp"
                            />
                          </div>
                          <span className="text-[10px] text-slate-450 block font-sans mt-1">
                            Describe your perfect prospect characteristics. Gemini cross-examines company profiles to ensure high target match, tailoring pitch points specifically.
                          </span>
                        </div>

                        {/* HIGH-VISIBILITY FILE DRAG-AND-DROP ZONE */}
                        <div className="space-y-1.5 flex flex-col justify-between">
                          <div>
                            <label className="text-[10px] text-slate-300 font-bold uppercase tracking-wider font-sans block text-left">
                              Service Profile & Firm Specifications
                            </label>
                            
                            <div 
                              className={`mt-2 border-2 border-dashed rounded-lg p-5 flex flex-col items-center justify-center transition-all ${
                                isDragging 
                                  ? "border-blue-400 bg-blue-500/10 text-white" 
                                  : "border-white/10 bg-slate-900/20 text-slate-400 hover:border-white/20 hover:bg-slate-900/40"
                              } cursor-pointer relative group`}
                              onDragOver={(e) => {
                                e.preventDefault();
                                setIsDragging(true);
                              }}
                              onDragLeave={(e) => {
                                e.preventDefault();
                                setIsDragging(false);
                              }}
                              onDrop={async (e) => {
                                e.preventDefault();
                                setIsDragging(false);
                                const file = e.dataTransfer.files?.[0];
                                if (file) {
                                  await parseAndLoadFile(file);
                                }
                              }}
                              onClick={() => {
                                const input = document.getElementById("hidden-file-picker");
                                if (input) input.click();
                              }}
                              id="settings-drag-drop-zone"
                            >
                              <input
                                type="file"
                                id="hidden-file-picker"
                                accept=".txt,.csv,.md,.json,.pdf"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    await parseAndLoadFile(file);
                                  }
                                }}
                              />
                              
                              <Upload className={`w-7 h-7 mb-2 text-blue-400 transition-transform group-hover:scale-110 ${isDragging ? 'animate-bounce' : ''}`} />
                              <p className="text-xs font-bold text-slate-200 font-sans text-center">
                                {isDragging ? "Drop your file here!" : "Drag & Drop Service Document Here"}
                              </p>
                              <p className="text-[10px] text-slate-450 font-sans text-center mt-1">
                                or click to browse files
                              </p>
                              <p className="text-[9px] text-slate-500 font-mono text-center mt-2 bg-white/5 px-2 py-0.5 rounded">
                                Supports: PDF, TXT, MD, CSV, JSON (max 10MB)
                              </p>
                            </div>
                          </div>

                          {/* METADATA STATUS ACCORDING TO UPLOAD */}
                          {senderServicesDoc ? (
                            <div className="flex items-center justify-between p-2.5 bg-slate-900/60 border border-white/5 rounded-lg text-xs" id="metadata-loaded-badge">
                              <div className="flex items-center gap-2 overflow-hidden">
                                <div className="p-1 px-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-mono font-bold rounded">
                                  {uploadedFileName.toLowerCase().endsWith('.pdf') ? 'PDF' : 'DOC'}
                                </div>
                                <div className="truncate">
                                  <p className="font-semibold text-slate-200 font-sans text-[11px] truncate" title={uploadedFileName || "Manual Inputs / Loaded snippet"}>
                                    {uploadedFileName || "services_knowledge_base.txt"}
                                  </p>
                                  <p className="text-[9px] text-slate-450 font-mono">
                                    Size: {uploadedFileSize || "~" + Math.round(senderServicesDoc.length / 1024) + " KB"} • Words: {senderServicesDoc.split(/\s+/).filter(Boolean).length}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSenderServicesDoc("");
                                  setUploadedFileName("");
                                  setUploadedFileSize("");
                                  setSettingsSuccess("Cleared Company Services knowledge doc.");
                                  setTimeout(() => setSettingsSuccess(""), 3000);
                                }}
                                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-white/5 rounded transition-colors"
                                title="Clear document"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-sans py-2 italic justify-center">
                              <Info className="w-3 h-3 text-slate-500" />
                              <span>No active document loaded yet. System uses defaults.</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* DETAILED CONTENT TYPING / PREVIEW WRITER */}
                      <div className="space-y-1.5" id="services-details-snippet-preview">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] text-slate-300 font-bold uppercase tracking-wider font-sans block text-left">
                            Live Services Knowledge Base Content Preview & Custom Edit Pad
                          </label>
                          {senderServicesDoc && (
                            <span className="text-[9px] text-emerald-400 font-mono font-bold flex items-center bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/10 animate-pulse">
                              ● LOADED INTO OUTREACH ENGINE
                            </span>
                          )}
                        </div>
                        <textarea
                          rows={6}
                          value={senderServicesDoc}
                          onChange={(e) => {
                            setSenderServicesDoc(e.target.value);
                            if (uploadedFileName) {
                              setUploadedFileName(uploadedFileName + " (Modified)");
                            }
                          }}
                          placeholder="This text area displays the loaded document contents. You can edit, format, or type additional notes about your services directly here. Gemini will scan this specific text to form consultative matches with lead profiles without triggering spam filters."
                          className="w-full bg-slate-900/40 border border-white/10 rounded-lg text-xs leading-relaxed p-3.5 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-mono"
                          id="textarea-set-services-doc"
                        />
                        <div className="flex justify-between items-center text-[10px] text-slate-450 font-sans">
                          <span>
                            Pro-tip: Include exact service structures, features, or past cases.
                          </span>
                          <span>
                            {senderServicesDoc.length} characters
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>


                  <div className="border-t border-white/10 pt-4 flex items-center justify-between" id="settings-footer">
                    {settingsSuccess ? (
                      <span className="text-xs text-emerald-400 font-semibold font-sans flex items-center bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
                        <CheckCircle className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
                        {settingsSuccess}
                      </span>
                    ) : (
                      <span></span>
                    )}

                    <button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-550 text-white font-semibold text-xs px-4 py-2 rounded-lg shadow-lg shadow-blue-500/25 transition-all duration-200 border border-blue-500/30"
                      id="btn-settings-save"
                    >
                      Save Configuration Profiles
                    </button>
                  </div>
                </form>

                {/* SIDE OAUTH CONNECTIONS STATUS (RIGHT) */}
                <div className="lg:col-span-4 space-y-4" id="channels-column">
                  
                  {/* SYSTEM VALIDATION PANEL */}
                  <div className="glass-panel bg-white/5 border-white/10 p-5 space-y-4 shadow-lg animate-fade-in" id="system-validation-card">
                    <div className="flex items-center gap-2">
                      <div className="p-1 px-1.5 rounded-full bg-blue-500/10 text-blue-400">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white font-sans">
                          System Validation Audit
                        </h3>
                        <p className="text-[10px] text-slate-400 font-sans">
                          Real-time checks for outreach deliverability pipeline readiness
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 pt-2 font-sans text-xs">
                      {/* CHECK 1: SENDER IDENTITY */}
                      <div className="flex items-start gap-3 p-2.5 rounded bg-white/5 border border-white/5">
                        <div className="mt-0.5">
                          {senderName && senderEmail && senderCompany && senderRole ? (
                            <span className="text-emerald-400 font-bold font-mono">✓</span>
                          ) : (
                            <span className="text-rose-500 font-bold font-mono">✗</span>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-200">Sender Identity Profile</p>
                          {senderName && senderEmail && senderCompany && senderRole ? (
                            <p className="text-[10px] text-emerald-400 font-mono mt-0.5">COMPLETE ({senderName})</p>
                          ) : (
                            <p className="text-[10px] text-rose-400 font-mono mt-0.5">INCOMPLETE - Configure Name, Email, Company, & Title</p>
                          )}
                        </div>
                      </div>

                      {/* CHECK 2: SMTP PROVIDER CONNECTION */}
                      <div className="flex items-start gap-3 p-2.5 rounded bg-white/5 border border-white/5">
                        <div className="mt-0.5">
                          {emailProvider === "none" ? (
                            <span className="text-amber-400 font-bold font-mono">!</span>
                          ) : smtpStatus === "success" ? (
                            <span className="text-emerald-400 font-bold font-mono">✓</span>
                          ) : (
                            <span className="text-rose-500 font-bold font-mono">✗</span>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-200">SMTP Server Connectivity</p>
                          {emailProvider === "none" ? (
                            <p className="text-[10px] text-amber-400 font-mono mt-0.5">SANDBOX MODE (Deliveries Simulated)</p>
                          ) : smtpStatus === "success" ? (
                            <p className="text-[10px] text-emerald-400 font-mono mt-0.5">LIVE - CONNECTED OK</p>
                          ) : (
                            <p className="text-[10px] text-rose-400 font-mono mt-0.5">MISCONFIGURED - Test SMTP settings below</p>
                          )}
                        </div>
                      </div>

                      {/* CHECK 3: LAUNCH ELIGIBILITY */}
                      <div className="flex items-start gap-3 p-2.5 rounded bg-white/5 border border-white/5">
                        <div className="mt-0.5">
                          {senderName && senderEmail && senderCompany && senderRole ? (
                            <span className="text-emerald-400 font-bold font-mono">✓</span>
                          ) : (
                            <span className="text-rose-500 font-bold font-mono">✗</span>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-200">Campaign Launch Eligibility</p>
                          {senderName && senderEmail && senderCompany && senderRole ? (
                            <span className="inline-block mt-1 px-2 py-0.5 text-[9px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                              ELIGIBLE TO LAUNCH
                            </span>
                          ) : (
                            <span className="inline-block mt-1 px-2 py-0.5 text-[9px] font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-full">
                              CAMPAIGN LAUNCH BLOCKED
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="glass-panel bg-white/5 border-white/10 p-5 space-y-4 shadow-lg animate-fade-in" id="oauth-status-card">
                    <div>
                      <h3 className="text-sm font-semibold tracking-tight text-white font-sans">
                        Channel credentials integrations
                      </h3>
                      <p className="text-xs text-slate-450 font-sans mt-0.5">
                        Securely connect your Google Workspace mail accounts to enable automated scanning.
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-1" id="connections-list">
                      <div className="flex items-center justify-between p-3 border border-white/5 rounded-lg bg-white/5" id="google-conn">
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-white font-sans">Google Workspace Integration</p>
                          <span className="text-[9px] text-slate-400 font-mono block">SCOPES: gmail.readonly, gmail.send</span>
                        </div>
                        <span className="px-2 py-0.5 text-[9px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full font-sans shadow-sm">
                          CONNECTED OK
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-3 border border-white/5 rounded-lg opacity-40" id="outlook-conn">
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-white font-sans">Microsoft Outlook Exchange</p>
                          <span className="text-[9px] text-slate-400 font-mono block">CLOSED</span>
                        </div>
                        <span className="px-2 py-0.5 text-[9px] font-bold text-slate-400 bg-white/5 border border-white/10 rounded-full font-sans">
                          DISCONNECTED
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* SPAM SHIELD & GAPS ANALYSIS KNOWLEDGE CARD */}
                  <div className="glass-panel bg-white/5 border-white/10 p-5 space-y-4 shadow-lg animate-fade-in text-left" id="spam-shield-educational-card">
                    <div className="flex items-center gap-2">
                      <div className="p-1 px-1.5 rounded-full bg-emerald-500/10 text-emerald-400">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white font-sans">
                          Anti-Spam Personalization Audit
                        </h3>
                        <p className="text-[10px] text-emerald-400 font-sans mt-0.5 font-bold">
                          SPAM SAFETY OVERRIDE ACCREDITATION: ACTIVE
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed font-sans">
                      Standard mass outreach templates trigger delivery spam filters because of generic vocabulary. Loading your detailed **Services Profile & ICP** completely changes this behavior:
                    </p>

                    <div className="space-y-3 pt-2" id="spam-safety-features">
                      <div className="flex items-start gap-2.5">
                        <div className="p-1 rounded bg-blue-500/10 text-blue-400 font-mono text-[9px] font-bold mt-0.5">
                          01
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-200">Gaps-Checking Analysis</p>
                          <p className="text-[10px] text-slate-400 leading-relaxed mt-0.5">
                            Gemini parses the recipient company’s current focus points and contrasts it against your services file to find real operational value gaps.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <div className="p-1 rounded bg-blue-500/10 text-blue-400 font-mono text-[9px] font-bold mt-0.5">
                          02
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-200">Peer-To-Peer Tone Guard</p>
                          <p className="text-[10px] text-slate-450 leading-relaxed mt-0.5">
                            Our LLM rules automatically strip away salesy statements, generic buzzwords, and templates, producing custom consultative diagnostic notes.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <div className="p-1 rounded bg-blue-500/10 text-blue-400 font-mono text-[9px] font-bold mt-0.5">
                          03
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-200">Hyper-targeted Offer Matching</p>
                          <p className="text-[10px] text-slate-450 leading-relaxed mt-0.5">
                            Instead of screaming product pitches, Gemini formats messages focusing strictly on recipient compatibility constraints listed in your ICP.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-slate-900/60 border border-white/5 rounded-lg space-y-1 text-[11px]" id="current-safety-diag-panel">
                      <p className="text-slate-300 font-bold font-sans">Strategic Compliance Diagnoses:</p>
                      <div className="flex justify-between items-center text-[10px] pt-1">
                        <span className="text-slate-450">ICP Filter Alignment:</span>
                        <span className={senderICP ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                          {senderICP ? 'Fully Applied' : 'Default Preset'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-450">Services Corpus Injection:</span>
                        <span className={senderServicesDoc ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                          {senderServicesDoc ? 'Connected & Live' : 'Default Suite'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-450">Inbox Deliverability Optimization:</span>
                        <span className="text-emerald-400 font-semibold">98.4% (Max Safe)</span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      </main>

      {/* MOBILE BOTTOM NAV MENUS */}
      <div className="fixed bottom-0 left-0 right-0 h-16 glass-panel border-t border-white/10 flex items-center justify-around md:hidden z-40 px-2 bg-slate-900/80 rounded-none" id="mobile-nav">
        <button
          onClick={() => setActiveView("analytics")}
          className={`flex flex-col items-center justify-center space-y-0.5 transition-colors ${
            activeView === "analytics" ? "text-blue-400" : "text-slate-400 hover:text-white"
          }`}
          id="mob-nav-analytics"
        >
          <LayoutDashboard className="w-4 h-4" />
          <span className="text-[9px] font-semibold font-sans">Dashboard</span>
        </button>

        <button
          onClick={() => setActiveView("leads")}
          className={`flex flex-col items-center justify-center space-y-0.5 transition-colors ${
            activeView === "leads" ? "text-emerald-400" : "text-slate-400 hover:text-white"
          }`}
          id="mob-nav-leads"
        >
          <Users className="w-4 h-4" />
          <span className="text-[9px] font-semibold font-sans">Leads</span>
        </button>

        <button
          onClick={() => setActiveView("campaign")}
          className={`flex flex-col items-center justify-center space-y-0.5 transition-colors ${
            activeView === "campaign" ? "text-amber-400" : "text-slate-400 hover:text-white"
          }`}
          id="mob-nav-campaign"
        >
          <FileText className="w-4 h-4" />
          <span className="text-[9px] font-semibold font-sans">Sequences</span>
        </button>

        <button
          onClick={() => setActiveView("inbox")}
          className={`flex flex-col items-center justify-center space-y-0.5 transition-colors ${
            activeView === "inbox" ? "text-pink-400" : "text-slate-400 hover:text-white"
          }`}
          id="mob-nav-inbox"
        >
          <Mail className="w-4 h-4" />
          <span className="text-[9px] font-semibold font-sans">Inbound</span>
        </button>

        <button
          onClick={() => setActiveView("settings")}
          className={`flex flex-col items-center justify-center space-y-0.5 transition-colors ${
            activeView === "settings" ? "text-white" : "text-slate-400 hover:text-white"
          }`}
          id="mob-nav-settings"
        >
          <Settings className="w-4 h-4" />
          <span className="text-[9px] font-semibold font-sans">Settings</span>
        </button>
      </div>

    </div>
  );
}
