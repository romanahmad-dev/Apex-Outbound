import React, { useState } from "react";
import { Campaign, CampaignStep, AppDatabase } from "../types.ts";
import { Plus, Trash2, Save, Calendar, Sparkles, Mail, Sliders, Play, Award, CheckCircle } from "lucide-react";

interface CampaignBuilderProps {
  db: AppDatabase;
  onRefresh: () => void;
}

export default function CampaignBuilder({ db, onRefresh }: CampaignBuilderProps) {
  // Select first campaign as active for sequencing editing
  const existingCampaign = db.campaigns[0] || {
    id: "camp-1",
    name: "Enterprise Tech Infrastructure Campaign",
    status: "Active" as const,
    steps: [
      {
        id: "step-1",
        day: 1,
        subjectTemplate: "question re: database latencies",
        bodyTemplate: "Hi {name},\n\nI was looking into {company_name}'s recent operations. Navigating high-scale infrastructure performance is notoriously tough, especially when optimizing database latencies.\n\nWe work with {role}s like you to reduce lag by up to 30% through automated cache routing in our {sender_product}.\n\nAre you open to a 10-minute slot next Thursday at 2 PM EST to share experiences?\n\nBest,\n{sender_name}",
        type: "email" as const
      }
    ],
    leadsCount: db.leads.length,
    activeLeadsCount: db.leads.length,
    createdAt: new Date().toISOString()
  };

  const [campaign, setCampaign] = useState<Campaign>(existingCampaign);
  const [successMessage, setSuccessMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"sequence" | "variables">("sequence");

  React.useEffect(() => {
    const updatedCampaign = db.campaigns[0];
    if (updatedCampaign) {
      setCampaign(updatedCampaign);
    }
  }, [db.campaigns]);

  // Add sequence step
  const handleAddStep = () => {
    const nextStepNum = campaign.steps.length + 1;
    const prevStep = campaign.steps[campaign.steps.length - 1];
    const newStep: CampaignStep = {
      id: `step-${Date.now()}`,
      day: prevStep ? prevStep.day + 3 : 1,
      subjectTemplate: `bump re: previous note`,
      bodyTemplate: `Hi {name},\n\nHope your week is going well.\n\nJust bumping this in case database latency or cost optimization is a priority right now at {company_name}.\n\nLet me know if you would like to run a quick diagnostic benchmarking sync next Tuesday.\n\nBest,\n{sender_name}`,
      type: "email"
    };

    setCampaign({
      ...campaign,
      steps: [...campaign.steps, newStep]
    });
  };

  // Delete sequence step
  const handleDeleteStep = (id: string) => {
    if (campaign.steps.length <= 1) {
      alert("At least one campaign step is required for cold email sequences.");
      return;
    }
    const updatedSteps = campaign.steps.filter((s) => s.id !== id);
    setCampaign({
      ...campaign,
      steps: updatedSteps
    });
  };

  const handleUpdateStep = (stepId: string, fields: Partial<CampaignStep>) => {
    const updatedSteps = campaign.steps.map((s) => {
      if (s.id === stepId) {
        return { ...s, ...fields };
      }
      return s;
    });
    setCampaign({
      ...campaign,
      steps: updatedSteps
    });
  };

  const handleUpdateCampaign = (fields: Partial<Campaign>) => {
    setCampaign({
      ...campaign,
      ...fields
    });
  };

  // Submit and save database state
  const handleSaveCampaign = async () => {
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaign }),
      });

      if (res.ok) {
        setSuccessMessage("Sequence metrics updated & successfully saved.");
        onRefresh();
        setTimeout(() => setSuccessMessage(""), 3000);
      }
    } catch (err) {
      console.error("Save sequence error:", err);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-100 font-sans font-sans" id="campaign-builder-root">
      {/* Title & Save status tracking header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="campaign-header-row">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white font-sans" id="campaign-title">
            Campaign Drip Sequences
          </h1>
          <p className="text-sm text-slate-400 font-sans mt-0.5" id="campaign-subtitle">
            Configure automated scheduling cadences and hyper-specific outreach template files.
          </p>
        </div>

        <div className="flex items-center space-x-2" id="campaign-actions-group">
          {successMessage && (
            <span className="text-xs text-emerald-400 font-sans font-medium flex items-center bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20 shadow" id="campaign-save-alert">
              <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
              {successMessage}
            </span>
          )}

          <button
            onClick={handleSaveCampaign}
            className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-550 text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-lg shadow-blue-500/25 transition-all duration-200 border border-blue-500/30"
            id="btn-save-campaign"
          >
            <Save className="w-4 h-4" />
            <span>Save Outreach Campaign</span>
          </button>
        </div>
      </div>

      {/* Main visual panel layout splitter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="campaign-sequence-layout-panel">
        {/* SETUP SETTINGS CONFIGURATORS (LEFT) */}
        <div className="lg:col-span-8 space-y-5" id="sequence-panel">
          {/* Active Campaigns core descriptor card */}
          <div className="glass-panel bg-white/5 border-white/10 shadow-lg p-5 space-y-4" id="campaign-meta-card">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="meta-card-fields">
              <div>
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Campaign Nomenclature name</label>
                <input
                  type="text"
                  value={campaign.name}
                  onChange={(e) => handleUpdateCampaign({ name: e.target.value })}
                  className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  id="campaign-name-editor"
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Sequence status state</label>
                <select
                  value={campaign.status}
                  onChange={(e) => handleUpdateCampaign({ status: e.target.value as any })}
                  className="w-full mt-1.5 border border-white/10 px-3 py-2.5 rounded-lg text-xs font-semibold text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  id="campaign-status-selector"
                >
                  <option value="Draft">Draft (Manual Approvals required)</option>
                  <option value="Active">Active (Real-time sending approved)</option>
                  <option value="Paused">Paused (Outbound queuing frozen)</option>
                </select>
              </div>
            </div>
          </div>

          {/* DRIP STEPS TIMELINE GROUP */}
          <div className="space-y-4" id="drip-steps-timeline">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wilder font-sans">
              OUTREACH SEQUENCE PIPELINE Cadence
            </h3>

            {campaign.steps.map((step, sIdx) => (
              <div
                key={step.id}
                className="glass-panel bg-white/5 border-white/10 shadow-lg overflow-hidden flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-white/10"
                id={`step-card-${step.id}`}
              >
                {/* Left side timing indicator pane */}
                <div className="md:w-48 bg-white/2 p-4 shrink-0 flex items-center justify-between md:flex-col md:justify-center md:items-center space-y-3" id="timing-pane">
                  <div className="text-center space-y-1.5" id="time-badge">
                    <Calendar className="w-5 h-5 text-slate-400 mx-auto hidden md:block" />
                    <span className="text-[10px] text-slate-400 font-bold uppercase font-sans tracking-tight">Sequence Day delay</span>
                    <div className="flex items-center justify-center space-x-1.5 mt-1">
                      <span className="text-[10px] text-slate-400 font-sans mt-0.5">Day</span>
                      <input
                        type="number"
                        min={1}
                        value={step.day}
                        onChange={(e) => handleUpdateStep(step.id, { day: parseInt(e.target.value) || 1 })}
                        className="w-12 border border-white/10 rounded text-center py-0.5 text-xs font-semibold font-mono text-white bg-slate-900/40"
                        id={`input-step-day-${step.id}`}
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeleteStep(step.id)}
                    className="p-1 px-2 border border-red-500/20 bg-red-550/10 text-red-400 hover:bg-red-550/20 rounded text-[10px] font-semibold font-sans transition flex items-center space-x-1 cursor-pointer"
                    title="Remove Step"
                    id={`btn-delete-step-${step.id}`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>

                {/* Right side template forms */}
                <div className="flex-1 p-5 space-y-4" id="template-forms-pane">
                  <div className="flex items-center justify-between" id="step-id-header">
                    <span className="inline-flex items-center space-x-2 text-xs font-semibold text-white font-sans">
                      <Mail className="w-3.5 h-3.5 text-blue-400" />
                      <span>Step {sIdx + 1}: Automated Outbound Outreach</span>
                    </span>
                    <span className="text-[9px] font-mono text-slate-300 bg-white/10 border border-white/5 px-2 py-0.5 rounded">
                      EMAIL ACTION
                    </span>
                  </div>

                  <div className="space-y-3" id={`step-fields-${step.id}`}>
                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Subject Outreach Template</label>
                      <input
                        type="text"
                        value={step.subjectTemplate}
                        onChange={(e) => handleUpdateStep(step.id, { subjectTemplate: e.target.value })}
                        className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs text-white font-semibold bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40 font-sans"
                        id={`input-step-subject-template-${step.id}`}
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-sans">Body Outreach Template</label>
                      <textarea
                        rows={6}
                        value={step.bodyTemplate}
                        onChange={(e) => handleUpdateStep(step.id, { bodyTemplate: e.target.value })}
                        className="w-full mt-1.5 border border-white/10 p-3 rounded-lg text-xs leading-relaxed text-slate-200 bg-slate-900/40 font-sans focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                        id={`textarea-step-body-template-${step.id}`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Add next step CTE */}
            <button
              onClick={handleAddStep}
              className="w-full bg-white/5 hover:bg-white/10 transition border border-dashed border-white/10 py-3.5 rounded-xl flex items-center justify-center space-x-1.5 text-slate-300 text-xs font-semibold font-sans mt-2 shadow cursor-pointer text-center"
              id="btn-add-step"
            >
              <Plus className="w-4 h-4 text-blue-400" />
              <span>Insert Follow-up Sequence Step</span>
            </button>
          </div>
        </div>

        {/* GUIDES AND HELP INFO (RIGHT) */}
        <div className="lg:col-span-4 space-y-4" id="variables-column">
          <div className="glass-panel bg-white/5 border-white/10 p-5 space-y-4 shadow-lg" id="guides-card-variables">
            <div>
              <h3 className="text-sm font-semibold tracking-tight text-white font-sans">
                Outreach Dynamic Variable Variables
              </h3>
              <p className="text-xs text-slate-400 font-sans mt-0.5 leading-relaxed">
                Utilize these placeholders natively in outreach sequences. Gemini will substitute corresponding leads data intelligently.
              </p>
            </div>

            <div className="space-y-2 text-xs divide-y divide-white/5 pt-1" id="variables-definitions-list">
              <div className="py-2.5" id="var-name">
                <code className="bg-white/10 text-blue-300 border border-white/5 font-bold tracking-tight px-1.5 py-0.5 rounded font-mono text-[10px]">{"{name}"}</code>
                <p className="text-[11px] text-slate-400 font-sans mt-1">
                  Recipient's full or parsed first name (e.g. "Sarah").
                </p>
              </div>

              <div className="py-2.5" id="var-company">
                <code className="bg-white/10 text-emerald-300 border border-white/5 font-bold tracking-tight px-1.5 py-0.5 rounded font-mono text-[10px]">{"{company_name}"}</code>
                <p className="text-[11px] text-slate-400 font-sans mt-1">
                  Lead's target commercial enterprise (e.g. "TechCorp Solutions").
                </p>
              </div>

              <div className="py-2.5" id="var-role">
                <code className="bg-white/10 text-pink-300 border border-white/5 font-bold tracking-tight px-1.5 py-0.5 rounded font-mono text-[10px]">{"{role}"}</code>
                <p className="text-[11px] text-slate-400 font-sans mt-1">
                  Recipient's formal hierarchical title in the company (e.g. "VP of Engineering").
                </p>
              </div>

              <div className="py-2.5" id="var-sender-name">
                <code className="bg-white/10 text-purple-300 border border-white/5 font-bold tracking-tight px-1.5 py-0.5 rounded font-mono text-[10px]">{"{sender_name}"}</code>
                <p className="text-[11px] text-slate-400 font-sans mt-1">
                  Your name configured under settings (e.g. "Alex Mercer").
                </p>
              </div>
            </div>
          </div>

          <div className="bg-slate-900/60 border border-white/10 text-white rounded-xl shadow-lg p-4 space-y-3" id="guides-card-bestpractices">
            <div className="flex items-center space-x-1.5 text-xs font-semibold font-sans tracking-tight" id="badge-quality">
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>High Deliverability Guide</span>
            </div>
            
            <p className="text-[11px] leading-relaxed text-slate-300 font-sans">
              To bypass spam folder algorithms, ensure subject lines are entirely open-ended (4 words or less, uncapitalized). 
              Keep copy under 125 words, and propose a specific sync hour—this drastically improves conversion rates.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
