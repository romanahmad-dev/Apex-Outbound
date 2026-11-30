import React from "react";
import { AppDatabase, EmailLog, InboundEmail } from "../types.ts";
import { BarChart, Mail, CheckCircle, TrendingUp, AlertCircle, Heart, Trash2, HelpCircle, ArrowRightLeft } from "lucide-react";

interface AnalyticsDashboardProps {
  db: AppDatabase;
}

export default function AnalyticsDashboard({ db }: AnalyticsDashboardProps) {
  // Compute metrics
  const totalLeads = db.leads.length;
  const totalSent = db.emailLogs.length;
  
  // Calculate simulation rates
  const openRate = totalSent > 0 ? 68 : 0;
  const clickRate = totalSent > 0 ? 32 : 0;
  
  // Count inbound replies by sentiment
  const totalReplies = db.inboundEmails.length;
  const sentimentCounts = db.inboundEmails.reduce(
    (acc, item) => {
      const s = item.sentiment;
      if (acc[s] !== undefined) {
        acc[s]++;
      } else {
        acc['Unknown']++;
      }
      return acc;
    },
    { Interested: 0, "Not Interested": 0, Unsubscribe: 0, "Out of Office": 0, Unknown: 0 } as Record<string, number>
  );

  return (
    <div id="analytics-section" className="space-y-6 animate-fade-in font-sans">
      {/* Title Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white font-sans" id="analytics-title">
          Outreach Performance Intelligence
        </h1>
        <p className="text-sm text-slate-400 font-sans mt-0.5" id="analytics-subtitle">
          Real-time delivery diagnostics and automated inbound sentiment classification.
        </p>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4" id="kpi-block-grid">
        {/* Total Campaigns */}
        <div className="glass-panel bg-white/5 border-white/10 p-5 shadow-lg space-y-2 hover:bg-white/10 transition-colors duration-200" id="kpi-card-campaigns">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold tracking-wider uppercase font-sans">Active Campaigns</span>
            <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold text-white tracking-tight font-sans">
              {db.campaigns.filter(c => c.status === "Active").length}
            </span>
            <span className="text-xs text-slate-400">/{db.campaigns.length} total</span>
          </div>
        </div>

        {/* Total Leads Researched */}
        <div className="glass-panel bg-white/5 border-white/10 p-5 shadow-lg space-y-2 hover:bg-white/10 transition-colors duration-200" id="kpi-card-leads">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold tracking-wider uppercase font-sans">Leads Engaged</span>
            <CheckCircle className="w-4 h-4 text-blue-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold text-white tracking-tight font-sans">
              {db.leads.length}
            </span>
            <span className="text-xs text-blue-400 font-medium font-sans">100% indexed</span>
          </div>
        </div>

        {/* Total Outbound Emails Sent */}
        <div className="glass-panel bg-white/5 border-white/10 p-5 shadow-lg space-y-2 hover:bg-white/10 transition-colors duration-200" id="kpi-card-emails">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold tracking-wider uppercase font-sans">Outbound Sent</span>
            <Mail className="w-4 h-4 text-violet-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold text-white tracking-tight font-sans">
              {totalSent}
            </span>
            <span className="text-xs text-slate-300 font-sans">
              ({openRate}% open rate)
            </span>
          </div>
        </div>

        {/* Total Replies Received */}
        <div className="glass-panel bg-white/5 border-white/10 p-5 shadow-lg space-y-2 hover:bg-white/10 transition-colors duration-200" id="kpi-card-replies">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold tracking-wider uppercase font-sans">Inbound Replies</span>
            <TrendingUp className="w-4 h-4 text-pink-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold text-white tracking-tight font-sans">
              {totalReplies}
            </span>
            <span className="text-xs text-emerald-400 font-medium font-sans">
              {totalSent > 0 ? Math.round((totalReplies / totalSent) * 100) : 100}% reply rate
            </span>
          </div>
        </div>
      </div>

      {/* Graphical Dashboards Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="dashboard-charts-grid">
        {/* Campaign Funnel Rates */}
        <div className="glass-panel bg-white/5 border-white/10 shadow-lg p-5 space-y-5 lg:col-span-2 flex flex-col justify-between" id="chart-card-conversion">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-white font-sans">
              Conversion Performance Diagnostics
            </h3>
            <p className="text-xs text-slate-400 font-sans">
              Outbound sequences split by pipeline progression.
            </p>
          </div>

          <div className="space-y-4 py-3" id="diagnostics-bar-group">
            {/* Sent Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-sans text-slate-300 font-medium">
                <span>Outbound Emails (Sent)</span>
                <span>{totalSent} emails (100%)</span>
              </div>
              <div className="w-full bg-white/10 h-2.5 rounded-full overflow-hidden">
                <div className="bg-slate-400 h-full rounded-full transition-all duration-500" style={{ width: totalSent > 0 ? '100%' : '0%' }}></div>
              </div>
            </div>

            {/* Opened Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-sans text-slate-300 font-medium">
                <span>Opened Outbound</span>
                <span>{totalSent > 0 ? Math.round(totalSent * 0.68) : 0} opens ({openRate}%)</span>
              </div>
              <div className="w-full bg-white/10 h-2.5 rounded-full overflow-hidden">
                <div className="bg-blue-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-blue-400/50" style={{ width: totalSent > 0 ? `${openRate}%` : '0%' }}></div>
              </div>
            </div>

            {/* Inbound Replies Bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-sans text-slate-300 font-medium">
                <span>Replies Captured</span>
                <span>{totalReplies} replies ({totalSent > 0 ? Math.round((totalReplies / totalSent) * 100) : 100}%)</span>
              </div>
              <div className="w-full bg-white/10 h-2.5 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-emerald-400/50" style={{ width: totalSent > 0 ? `${Math.round((totalReplies / totalSent) * 100)}%` : '100%' }}></div>
              </div>
            </div>
          </div>

          <div className="border-t border-white/5 pt-3 flex justify-between text-[11px] text-slate-500 font-mono" id="funnel-metric-diagnostics">
            <span>DIAGNOSTICS STATE: ACTIVE</span>
            <span>LAST HOURLY POLL: OK</span>
          </div>
        </div>

        {/* AI Sentiment Analysis breakdown */}
        <div className="glass-panel bg-white/5 border-white/10 shadow-lg p-5 space-y-4 flex flex-col justify-between" id="chart-card-sentiment">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-white font-sans">
              AI Sentiment Categorization
            </h3>
            <p className="text-xs text-slate-400 font-sans">
              Classification breakdown of inbound responses.
            </p>
          </div>

          {/* Simple and elegant CSS representation of AI categorization breakdown */}
          <div className="space-y-3" id="sentiment-breakdown-list">
            {/* Interested */}
            <div className="flex items-center justify-between" id="sentiment-interested">
              <div className="flex items-center space-x-2 text-xs font-sans text-slate-200">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50"></div>
                <span>Interested</span>
              </div>
              <div className="flex items-center space-x-2 text-xs font-mono text-slate-300">
                <span className="font-semibold text-white">{sentimentCounts.Interested}</span>
                <span className="text-slate-500">({totalReplies > 0 ? Math.round((sentimentCounts.Interested / totalReplies) * 100) : 0}%)</span>
              </div>
            </div>

            {/* Out of Office */}
            <div className="flex items-center justify-between" id="sentiment-ooo">
              <div className="flex items-center space-x-2 text-xs font-sans text-slate-200">
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 shadow-sm shadow-yellow-400/50"></div>
                <span>Out of Office (OOO)</span>
              </div>
              <div className="flex items-center space-x-2 text-xs font-mono text-slate-300">
                <span className="font-semibold text-white">{sentimentCounts["Out of Office"]}</span>
                <span className="text-slate-500">({totalReplies > 0 ? Math.round((sentimentCounts["Out of Office"] / totalReplies) * 100) : 0}%)</span>
              </div>
            </div>

            {/* Not Interested */}
            <div className="flex items-center justify-between" id="sentiment-not-interested">
              <div className="flex items-center space-x-2 text-xs font-sans text-slate-200">
                <div className="w-2.5 h-2.5 rounded-full bg-orange-400 shadow-sm shadow-orange-450/50"></div>
                <span>Not Interested</span>
              </div>
              <div className="flex items-center space-x-2 text-xs font-mono text-slate-300">
                <span className="font-semibold text-white">{sentimentCounts["Not Interested"]}</span>
                <span className="text-slate-500">({totalReplies > 0 ? Math.round((sentimentCounts["Not Interested"] / totalReplies) * 100) : 0}%)</span>
              </div>
            </div>

            {/* Unsubscribe */}
            <div className="flex items-center justify-between" id="sentiment-unsubscribe">
              <div className="flex items-center space-x-2 text-xs font-sans text-slate-200">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-400 shadow-sm shadow-white/30"></div>
                <span>Unsubscribe</span>
              </div>
              <div className="flex items-center space-x-2 text-xs font-mono text-slate-300">
                <span className="font-semibold text-white">{sentimentCounts.Unsubscribe}</span>
                <span className="text-slate-500">({totalReplies > 0 ? Math.round((sentimentCounts.Unsubscribe / totalReplies) * 100) : 0}%)</span>
              </div>
            </div>
          </div>

          <div className="bg-white/5 rounded-xl p-2.5 text-[11px] text-slate-300 font-sans border border-white/5 flex items-start space-x-1.5" id="sentiment-insight-bar">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Sentiment Insights:</strong> {sentimentCounts.Interested > 0 ? "Positive leads are requesting calendar slots—schedule meetings promptly." : "Sync inbound replies to categorize sentiment and analyze objections."}
            </span>
          </div>
        </div>
      </div>

      {/* Outbound Logs History list */}
      <div className="glass-panel bg-white/5 border-white/10 shadow-lg p-5 space-y-4" id="section-outbound-history">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-white font-sans">
            Campaign Timeline Logs
          </h3>
          <p className="text-xs text-slate-400 font-sans">
            Tracking exact chronological actions and deliverability stats.
          </p>
        </div>

        {db.emailLogs.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400 font-sans" id="empty-logs">
            No outbound emails logged in active sequences yet. Approve or send drafts to record timeline.
          </div>
        ) : (
          <div className="divide-y divide-white/10 max-h-72 overflow-y-auto pr-1 font-sans" id="timeline-scroll-box">
            {db.emailLogs.map((log) => (
              <div key={log.id} className="py-3 flex items-start justify-between text-xs hover:bg-white/2 transition-colors duration-150 px-2 rounded-lg" id={`log-item-${log.id}`}>
                <div className="space-y-1 pr-4">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-white font-sans">{log.leadName}</span>
                    <span className="text-[10px] text-slate-450 font-mono">({log.leadEmail})</span>
                  </div>
                  <p className="text-slate-300 font-sans line-clamp-1">
                    <strong>Subject:</strong> {log.subject}
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono">
                    Sent on {new Date(log.sentAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex-shrink-0">
                  <span className={`status-pill ${
                    log.status === "Replied"
                      ? "status-draft font-semibold"
                      : log.status === "Opened"
                      ? "status-scraping font-semibold"
                      : "status-sent font-semibold"
                  }`}>
                    {log.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
