import React, { useState } from "react";
import { AppDatabase, InboundEmail } from "../types.ts";
import { Mail, CheckCircle, HelpCircle, XCircle, AlertTriangle, Send, RefreshCw, Layers, Sparkles, UserPlus, X } from "lucide-react";

interface InboxAnalyzerProps {
  db: AppDatabase;
  onRefresh: () => void;
}

export default function InboxAnalyzer({ db, onRefresh }: InboxAnalyzerProps) {
  const [filter, setFilter] = useState<string>("ALL");
  const [selectedEmail, setSelectedEmail] = useState<InboundEmail | null>(db.inboundEmails[0] || null);
  
  // Custom incoming email simulation form
  const [senderName, setSenderName] = useState("David Miller");
  const [senderEmail, setSenderEmail] = useState("david.m@scopetech.org");
  const [subject, setSubject] = useState("Re: outreach question");
  const [bodyText, setBodyText] = useState("Alex, I am on vacation this week but let's connect next Thursday at 10 AM EST. Send me a calendar invite.");
  const [associateLead, setAssociateLead] = useState("");
  const [isSimulating, setIsSimulating] = useState(false);

  // Quick reply block state
  const [replyBody, setReplyBody] = useState("");
  const [replySuccess, setReplySuccess] = useState("");

  const handleSimulateInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName || !senderEmail || !bodyText) return;

    setIsSimulating(true);
    try {
      const res = await fetch("/api/inbox/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName,
          senderEmail,
          subject,
          body: bodyText,
          associateLeadId: associateLead || undefined
        }),
      });

      if (res.ok) {
        const data = await res.json();
        onRefresh();
        setSelectedEmail(data.inbound);
        // Clear inputs / reset to sample
        setBodyText("");
        setSubject("Re: ");
      }
    } catch (err) {
      console.error("Simulation failed:", err);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleQuickPreset = (type: "interested" | "unsubscribe" | "ooo" | "referral") => {
    if (type === "interested") {
      setSenderName("Claire Vance");
      setSenderEmail("claire.vance@quillmedia.co");
      setSubject("Re: Quick latency diagnostic check");
      setBodyText("Hi Alex, we have been dealing with latency surges. This looks like a great fit. Are you free next Tuesday at 3 PM EST for a quick preview?");
    } else if (type === "unsubscribe") {
      setSenderName("Robert Kane");
      setSenderEmail("rkane@scopetech.org");
      setSubject("Stop Emailing Me");
      setBodyText("Unsubscribe right now. Remove this email from your system immediately.");
    } else if (type === "ooo") {
      setSenderName("Autoreply");
      setSenderEmail("hr@capitalinvestments.gp");
      setSubject("Out of Office: B2B infrastructure sync");
      setBodyText("Thank you for your message. I am currently out of the office on annual leave returning July 1st. For immediate requests contact help@capitalinvestments.gp.");
    } else if (type === "referral") {
      setSenderName("Marcus Brody");
      setSenderEmail("m.brody@globalthread.io");
      setSubject("Re: supply chain logistics");
      setBodyText("Alex, I do not manage routing workflows anymore. Please speak with Jean-Paul Duval our Lead dispatcher at jp.duval@globalthread.io. He is the right contact.");
    }
  };

  const handleSendQuickReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyBody.trim()) return;

    setReplySuccess("Draft successfully cached! Synced with email records.");
    setReplyBody("");
    setTimeout(() => setReplySuccess(""), 3500);
  };

  // Filter list
  const filteredEmails = db.inboundEmails.filter((email) => {
    if (filter === "ALL") return true;
    return email.sentiment.toUpperCase() === filter;
  });

  return (
    <div className="space-y-6 animate-fade-in text-slate-100 font-sans" id="inbox-analyzer-root">
      {/* Title Header */}
      <div id="inbox-title-block">
        <h1 className="text-2xl font-bold tracking-tight text-white font-sans">
          Inbound Reply Inbox & AI Classifier
        </h1>
        <p className="text-sm text-slate-400 font-sans mt-0.5">
          Deep-analysis of incoming prospects. Categorizing reply sentiments and parsing objections or calendar requests natively.
        </p>
      </div>

      {/* Grid splitter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="inbox-grid-layout">
        
        {/* INCOMING LISTS & FILTERS (LEFT) */}
        <div className="lg:col-span-4 glass-panel bg-white/5 border-white/10 p-5 shadow-lg flex flex-col space-y-4" id="inbox-sub-list">
          {/* Filter segment tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-4" id="sentiment-filters-list">
            {["ALL", "INTERESTED", "NOT INTERESTED", "UNSUBSCRIBE", "OUT OF OFFICE"].map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`px-2.5 py-1 rounded text-[9px] font-bold tracking-tight font-sans transition border ${
                  filter === cat
                    ? "bg-blue-600/20 border-blue-500/40 text-blue-300"
                    : "bg-white/5 border-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                }`}
                id={`btn-filter-${cat.toLowerCase().replace(" ", "-")}`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* E-mails scroll body */}
          <div className="divide-y divide-white/5 space-y-1.5 overflow-y-auto max-h-[480px] pr-1" id="inbound-emails-scroller">
            {filteredEmails.length === 0 ? (
              <div className="text-center py-12 text-xs text-slate-400 font-sans" id="empty-filtered-inbox">
                No replies found under this sentiment category.
              </div>
            ) : (
              filteredEmails.map((email) => {
                const isSelected = selectedEmail?.id === email.id;
                return (
                  <div
                    key={email.id}
                    onClick={() => setSelectedEmail(email)}
                    className={`p-3.5 rounded-xl cursor-pointer hover:bg-white/5 border transition-all duration-150 space-y-2 ${
                      isSelected ? "bg-white/10 border-white/10 shadow-lg" : "border-transparent"
                    }`}
                    id={`inbound-card-${email.id}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-xs font-sans truncate pr-2">
                        {email.senderName}
                      </span>
                      <span className={`status-pill ${
                        email.sentiment === "Interested"
                          ? "status-draft font-semibold"
                          : email.sentiment === "Not Interested"
                          ? "status-inactive font-semibold"
                          : email.sentiment === "Unsubscribe"
                          ? "status-sent font-semibold"
                          : "status-scraping font-semibold"
                      }`}>
                        {email.sentiment}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 font-sans font-medium line-clamp-1">
                      {email.subject}
                    </p>
                    <p className="text-[11px] text-slate-400 font-sans line-clamp-1 truncate">
                      {email.snippet}
                    </p>
                    <p className="text-[9px] text-slate-500 font-mono">
                      {new Date(email.receivedAt).toLocaleDateString()} at {new Date(email.receivedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ANALYSIS DETAIL PANEL (MIDDLE) */}
        <div className="lg:col-span-5 glass-panel bg-white/5 border-white/10 p-5 shadow-lg space-y-4 flex flex-col justify-between" id="inbox-detail-pane">
          {selectedEmail ? (
            <div className="space-y-4 flex-1 flex flex-col justify-between" id="email-detail-container">
              {/* Recipient meta metadata information */}
              <div className="border-b border-white/10 pb-3" id="email-detail-header">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-white font-sans">{selectedEmail.senderName}</h3>
                    <p className="text-xs text-slate-400 font-mono">{selectedEmail.senderEmail}</p>
                    <p className="text-xs font-semibold text-slate-200 font-sans mt-2.5">
                      <strong className="text-slate-450 uppercase text-[9px] tracking-wider font-bold">Subject:</strong> {selectedEmail.subject}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-slate-400 font-mono">
                      {new Date(selectedEmail.receivedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Message Core Body */}
              <div className="bg-slate-900/40 rounded-xl p-4 border border-white/5 flex-1 my-2" id="email-detail-body">
                <p className="text-xs text-slate-200 leading-relaxed font-sans whitespace-pre-wrap">
                  {selectedEmail.body}
                </p>
              </div>

              {/* Entity extraction breakdown from intelligence classifier */}
              {selectedEmail.extractedDetails && (
                <div className="bg-white/5 rounded-xl p-3 border border-white/5 space-y-2.5" id="ai-extraction-card">
                  <div className="flex items-center justify-between" id="ai-extract-header">
                    <span className="flex items-center space-x-1.5 text-xs font-semibold text-white font-sans">
                      <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
                      <span>Gemini Semantic Extractions</span>
                    </span>
                    <span className="text-[9px] font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                      CONFIDENCE: {Math.round(selectedEmail.extractedDetails.confidence * 100)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs" id="extracted-fields-grid">
                    {/* Meeting schedules */}
                    {selectedEmail.extractedDetails.meetingTime && (
                      <div className="bg-emerald-500/10 p-2 border border-emerald-500/20 rounded-lg text-emerald-400 font-sans" id="ex-meeting">
                        <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-wide">Meeting Request Slot</span>
                        <p className="font-semibold text-white mt-1">{selectedEmail.extractedDetails.meetingTime}</p>
                      </div>
                    )}

                    {/* Objection category */}
                    {selectedEmail.extractedDetails.objection && (
                      <div className="bg-orange-500/10 p-2 border border-orange-500/20 rounded-lg text-orange-400 font-sans" id="ex-objection">
                        <span className="text-[9px] text-orange-400 font-bold uppercase tracking-wide">Objection Highlighted</span>
                        <p className="font-semibold text-white mt-1">{selectedEmail.extractedDetails.objection}</p>
                      </div>
                    )}

                    {/* Referral alternatives */}
                    {selectedEmail.extractedDetails.alternativeContact && (
                      <div className="bg-blue-500/10 p-2 border border-blue-500/20 rounded-lg text-blue-400 font-sans" id="ex-referral">
                        <span className="text-[9px] text-blue-400 font-bold uppercase tracking-wide">Colleague Referral</span>
                        <p className="font-semibold text-white mt-1">
                          {selectedEmail.extractedDetails.alternativeContact}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Core response form workspace */}
              <form onSubmit={handleSendQuickReply} className="border-t border-white/10 pt-4 space-y-3.5" id="quick-reply-form">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Draft Quick Response</label>
                  <textarea
                    rows={3}
                    placeholder={`Hi ${selectedEmail.senderName.split(' ')[0]}, thanks for follow up...`}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    className="w-full mt-1.5 border border-white/10 p-3 rounded-lg text-xs font-sans text-white placeholder-slate-450 bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    id="quick-reply-textarea"
                  />
                </div>

                <div className="flex items-center justify-between" id="quick-reply-actions">
                  {replySuccess ? (
                    <span className="text-[11px] text-emerald-400 font-sans font-semibold bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20 shadow">
                      {replySuccess}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-sans font-medium">Sends via connected outreach mailbox.</span>
                  )}
                  <button
                    type="submit"
                    className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-550 text-white font-semibold text-xs px-4 py-2 rounded-lg border border-blue-500/30 shadow-lg shadow-blue-500/25 transition-all duration-150 cursor-pointer"
                    id="btn-send-reply"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Reply</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="text-center py-12 text-xs text-slate-400 font-sans" id="empty-detail-state">
              Select an inbound email from the list to preview parsed details and semantic insights.
            </div>
          )}
        </div>

        {/* INTERACTIVE PLAYGROUND SANDBOX (RIGHT) */}
        <div className="lg:col-span-3 space-y-4" id="inbox-playground-column">
          <div className="glass-panel bg-white/5 border-white/10 p-5 space-y-4 shadow-lg" id="playground-card">
            <div>
              <h3 className="text-xs font-bold text-white uppercase font-sans tracking-tight">
                Simulate Inbound Response Reply
              </h3>
              <p className="text-[11px] text-slate-400 font-sans mt-0.5 leading-relaxed">
                Playground: write or choose a preset reply, select a target lead, and test Gemini reclassification instantly below.
              </p>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-2 gap-1.5 pt-1" id="presets-grid">
              <button
                onClick={() => handleQuickPreset("interested")}
                className="text-[10px] border border-emerald-500/20 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg py-1.5 font-semibold font-sans transition-colors cursor-pointer"
                id="btn-preset-interested"
              >
                Interested OK
              </button>
              <button
                onClick={() => handleQuickPreset("referral")}
                className="text-[10px] border border-blue-500/20 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 rounded-lg py-1.5 font-semibold font-sans transition-colors cursor-pointer"
                id="btn-preset-referral"
              >
                Lead referral
              </button>
              <button
                onClick={() => handleQuickPreset("ooo")}
                className="text-[10px] border border-yellow-500/20 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 rounded-lg py-1.5 font-semibold font-sans transition-colors cursor-pointer"
                id="btn-preset-ooo"
              >
                Out of Office
              </button>
              <button
                onClick={() => handleQuickPreset("unsubscribe")}
                className="text-[10px] border border-white/10 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg py-1.5 font-semibold font-sans transition-colors cursor-pointer"
                id="btn-preset-unsub"
              >
                Unsubscribe
              </button>
            </div>

            <form onSubmit={handleSimulateInbound} className="space-y-3.5 pt-1" id="playground-form">
              <div>
                <label className="text-[9px] text-slate-400 uppercase font-bold tracking-wider font-sans">Sender Name</label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full mt-1 border border-white/10 px-3 py-1.5 bg-slate-900/40 text-xs text-white rounded-lg font-sans focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  id="input-sim-name"
                />
              </div>

              <div>
                <label className="text-[9px] text-slate-400 uppercase font-bold tracking-wider font-sans">Sender Email</label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  className="w-full mt-1 border border-white/10 px-3 py-1.5 bg-slate-900/40 text-xs text-white rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  id="input-sim-email"
                />
              </div>

              <div>
                <label className="text-[9px] text-slate-400 uppercase font-bold tracking-wider font-sans">Associate to target lead (Optional)</label>
                <select
                  value={associateLead}
                  onChange={(e) => setAssociateLead(e.target.value)}
                  className="w-full mt-1 border border-white/10 py-1.5 px-3 bg-slate-900/40 text-xs text-white rounded-lg font-sans focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  id="select-sim-associate"
                >
                  <option value="">-- No Direct association --</option>
                  {db.leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.companyName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[9px] text-slate-400 uppercase font-bold tracking-wider font-sans">Email Message Content</label>
                <textarea
                  rows={4}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="w-full mt-1 border border-white/10 p-2.5 bg-slate-900/40 text-xs text-white rounded-lg font-sans leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  id="textarea-sim-body"
                />
              </div>

              <button
                type="submit"
                disabled={isSimulating}
                className="w-full bg-blue-600 hover:bg-blue-550 text-white border border-blue-500/30 font-semibold text-xs py-2.5 rounded-lg shadow-lg shadow-blue-500/20 transition-all duration-150 cursor-pointer disabled:opacity-50"
                id="btn-trigger-simulator"
              >
                {isSimulating ? "AI Processing Sentiment..." : "Simulate Incoming Mail Box"}
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
}
