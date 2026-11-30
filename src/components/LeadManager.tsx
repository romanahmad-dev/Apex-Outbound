import React, { useState } from "react";
import * as XLSX from "xlsx";
import { Lead, Campaign, AppDatabase } from "../types.ts";
import { 
  Search, 
  Upload, 
  Download,
  Sparkles, 
  Check, 
  Edit3, 
  ArrowRight, 
  ArrowLeft,
  CornerDownRight, 
  Plus, 
  AlertCircle, 
  FileSpreadsheet, 
  Send, 
  FileText, 
  ChevronRight, 
  X,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  Database,
  Activity,
  CheckCircle2,
  Clock,
  RefreshCw,
  Trash2,
  Globe,
  Building
} from "lucide-react";

interface LeadManagerProps {
  db: AppDatabase;
  onRefresh: () => void;
}

export default function LeadManager({ db, onRefresh }: LeadManagerProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [csvText, setCsvText] = useState("");
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [dashboardMode, setDashboardMode] = useState<"standard" | "campaign">("standard");
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [inputAnalysis, setInputAnalysis] = useState<any | null>(null);
  const [isAnalyzingInput, setIsAnalyzingInput] = useState(false);

  const runInputIntelligence = async (headers: string[], rows: any[][]) => {
    setIsAnalyzingInput(true);
    setFileParseError(null);
    try {
      const csvSample = [
        headers.join(","),
        ...rows.slice(0, 50).map(r => r.map(cell => {
          const val = cell !== undefined && cell !== null ? String(cell) : "";
          if (val.includes(",") || val.includes('"') || val.includes("\n")) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        }).join(","))
      ].join("\n");

      const res = await fetch("/api/leads/analyze-input", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawDataString: csvSample })
      });

      if (!res.ok) {
        throw new Error("Failed to scan raw dataset with AI.");
      }

      const data = await res.json();
      if (data.success && data.analysis) {
        setInputAnalysis(data.analysis);
        
        // Auto-align mappings if returned from standard schema
        const schema = data.analysis.normalized_schema;
        if (schema) {
          setHeaderMapping({
            name: schema.contact_person || "",
            email: schema.email || "",
            companyName: schema.company_name || "",
            website: schema.website || "",
            role: headers.find(h => h.toLowerCase().includes("role") || h.toLowerCase().includes("title") || h.toLowerCase().includes("job")) || ""
          });
        }
      }
    } catch (err: any) {
      console.error(err);
      setFileParseError(err.message || "Intelligence analysis failed.");
    } finally {
      setIsAnalyzingInput(false);
    }
  };

  // Directly Excel / CSV import state parameters
  const [importMethod, setImportMethod] = useState<"file" | "text">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileHeaders, setFileHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<any[][]>([]);
  const [fileParseError, setFileParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [headerMapping, setHeaderMapping] = useState({
    name: "",
    email: "",
    companyName: "",
    website: "",
    role: ""
  });

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFileSelection(files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelection(files[0]);
    }
  };

  const handleFileSelection = (file: File) => {
    setIsProcessingFile(true);
    setFileParseError(null);
    setSelectedFile(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Read headers and data rows
        const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
        if (rawRows.length === 0) {
          throw new Error("This spreadsheet document is empty.");
        }

        const headers = (rawRows[0] || []).map(h => String(h || "").trim()).filter(Boolean);
        const dataRows = rawRows.slice(1).filter(row => row.some(cell => cell !== null && cell !== undefined && String(cell).trim() !== ""));

        if (headers.length === 0) {
          throw new Error("Could not detect any headers in the first row.");
        }

        setFileHeaders(headers);
        setParsedRows(dataRows);

        // Attempt smart fuzzy auto-mapping
        const autoMap = {
          name: "",
          email: "",
          companyName: "",
          website: "",
          role: ""
        };

        headers.forEach((h: string) => {
          const lower = h.toLowerCase();
          if (lower === "name" || lower === "full name" || lower === "prospect" || lower === "contact name" || (lower.includes("name") && !lower.includes("company"))) {
            autoMap.name = h;
          } else if (lower.includes("email") || lower.includes("mail") || lower === "e-mail") {
            autoMap.email = h;
          } else if (lower.includes("company") || lower.includes("firm") || lower.includes("org") || lower.includes("brand")) {
            autoMap.companyName = h;
          } else if (lower.includes("website") || lower.includes("web") || lower.includes("url") || lower.includes("link") || lower.includes("site")) {
            autoMap.website = h;
          } else if (lower.includes("role") || lower.includes("title") || lower.includes("job") || lower.includes("position") || lower.includes("designation")) {
            autoMap.role = h;
          }
        });

        // Fail-safe default fallback triggers
        if (!autoMap.name) autoMap.name = headers.find(h => h.toLowerCase().includes("name")) || headers[0] || "";
        if (!autoMap.email) autoMap.email = headers.find(h => h.toLowerCase().includes("email") || h.toLowerCase().includes("mail")) || headers[1] || "";
        if (!autoMap.companyName) autoMap.companyName = headers.find(h => h.toLowerCase().includes("comp") || h.toLowerCase().includes("firm")) || headers[2] || "";
        if (!autoMap.website) autoMap.website = headers.find(h => h.toLowerCase().includes("web") || h.toLowerCase().includes("site")) || headers[3] || "";
        if (!autoMap.role) autoMap.role = headers.find(h => h.toLowerCase().includes("role") || h.toLowerCase().includes("title") || h.toLowerCase().includes("job")) || headers[4] || "";

        setHeaderMapping(autoMap);
      } catch (err: any) {
        console.error(err);
        setFileParseError(err.message || "Spreadsheet parsing error.");
      } finally {
        setIsProcessingFile(false);
      }
    };

    reader.onerror = () => {
      setFileParseError("FileReader failed to load file.");
      setIsProcessingFile(false);
    };

    reader.readAsArrayBuffer(file);
  };

  const handleFileImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedRows.length === 0) return;

    const nameIdx = fileHeaders.indexOf(headerMapping.name);
    const emailIdx = fileHeaders.indexOf(headerMapping.email);
    const companyIdx = fileHeaders.indexOf(headerMapping.companyName);
    const websiteIdx = fileHeaders.indexOf(headerMapping.website);
    const roleIdx = fileHeaders.indexOf(headerMapping.role);

    const leadsToImport = parsedRows.map((row) => {
      const emailVal = emailIdx !== -1 && row[emailIdx] !== undefined ? String(row[emailIdx]).trim() : "unknown@domain.com";
      const nameVal = nameIdx !== -1 && row[nameIdx] !== undefined ? String(row[nameIdx]).trim() : "Unnamed Prospect";
      const companyVal = companyIdx !== -1 && row[companyIdx] !== undefined ? String(row[companyIdx]).trim() : "Unknown Company";
      const websiteVal = websiteIdx !== -1 && row[websiteIdx] !== undefined ? String(row[websiteIdx]).trim() : "unknown.com";
      const roleVal = roleIdx !== -1 && row[roleIdx] !== undefined ? String(row[roleIdx]).trim() : "Professional";

      return {
        name: nameVal,
        email: emailVal,
        companyName: companyVal,
        website: websiteVal,
        role: roleVal
      };
    }).filter(lead => lead.name !== "Unnamed Prospect" || lead.email !== "unknown@domain.com");

    if (leadsToImport.length === 0) {
      setFileParseError("No valid records found based on selected header mapping fields.");
      return;
    }

    try {
      const res = await fetch("/api/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leads: leadsToImport }),
      });

      if (res.ok) {
        // Reset states
        setSelectedFile(null);
        setParsedRows([]);
        setFileHeaders([]);
        setShowImportModal(false);
        setBulkMessage({ text: `Successfully imported ${leadsToImport.length} prospective leads directly from ${selectedFile?.name}.`, type: "success" });
        onRefresh();
        setCurrentPage(1);
      } else {
        const errorData = await res.json();
        setFileParseError(errorData.error || "System failed to import compiled lead payloads.");
      }
    } catch (err) {
      console.error(err);
      setFileParseError("Failed connection during spreadsheet synchronization.");
    }
  };

  const handleClearSelectedFile = () => {
    setSelectedFile(null);
    setParsedRows([]);
    setFileHeaders([]);
    setFileParseError(null);
    setInputAnalysis(null);
    setHeaderMapping({
      name: "",
      email: "",
      companyName: "",
      website: "",
      role: ""
    });
  };
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);

  // Status Filtration State
  const [statusFilter, setStatusFilter] = useState<string>("All");

  // Loading/Transaction states
  const [researchingLeadId, setResearchingLeadId] = useState<string | null>(null);
  const [draftingLeadId, setDraftingLeadId] = useState<string | null>(null);
  const [sendingLeadId, setSendingLeadId] = useState<string | null>(null);
  
  // Bulk action states
  const [isBulkSeeding, setIsBulkSeeding] = useState(false);
  const [isBulkDrafting, setIsBulkDrafting] = useState(false);
  const [isBulkSending, setIsBulkSending] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);
  const [bulkMessage, setBulkMessage] = useState<{ text: string; type: "success" | "info" | "error" } | null>(null);

  // Draft review & edit state
  const [editedSubject, setEditedSubject] = useState("");
  const [editedBody, setEditedBody] = useState("");
  const [draftStepId, setDraftStepId] = useState("step-1");
  const [activeResearchTab, setActiveResearchTab] = useState<"profile" | "signals">("profile");

  // Relative Time text formatter for high-fidelity statuses
  const getRelativeTimeText = (lead: Lead) => {
    if (lead.status === "New" || lead.status === "Researching" || lead.status === "Researched") {
      return "Pending Outbox";
    }
    if (lead.status === "Drafting" || lead.status === "Drafted") {
      return "Awaiting Approval";
    }
    
    // If Sent or Replied, calculate or extract relative age
    if (!lead.sentAt) {
      return "Sent";
    }

    const diffMs = Date.now() - new Date(lead.sentAt).getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHrs = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHrs / 24);

    if (diffSecs < 120) return "1m ago";
    if (diffHrs < 24) {
      if (diffHrs <= 1) return "1h ago";
      return `${diffHrs}h ago`;
    }
    if (diffDays <= 1) return "1day ago";
    if (diffDays < 7) return `${diffDays} days ago`;
    return "1week ago";
  };

  // EXPORT TO EXCEL (.xlsx)
  const handleExportExcel = () => {
    try {
      const dataToExport = filteredLeads.map(lead => {
        const activeDraft = lead.outreachDrafts?.[draftStepId];
        const rag = activeDraft?.ragDebug;
        return {
          "Lead ID": lead.id,
          "Name": lead.name,
          "Email": lead.email,
          "Company Name": lead.companyName,
          "Website": lead.website,
          "Role": lead.role,
          "Status": lead.status,
          "Industry": lead.industry || "",
          "Sent At": lead.sentAt || "",
          "Follow-up Status": lead.followupStatus || "",
          "ICP Match Score %": rag?.icpMatchScore ?? "",
          "ICP Tier": rag?.icpTier ?? "",
          "Service Alignment Score %": rag?.alignmentScore ?? "",
          "Service Tier": rag?.serviceTier ?? "",
          "Lead Quality": rag?.leadQuality ?? "",
          "Recommended Email Style": rag?.recommendedEmailStyle ?? "",
          "Expected Personalization": rag?.expectedPersonalizationLevel ?? "",
          "Suggested CTA": rag?.suggestedCta ?? "",
          "Business Confidence": rag?.businessConfidence ?? "",
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");
      
      XLSX.writeFile(workbook, `leads_export_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (error) {
      console.error("Failed to export Excel:", error);
      alert("Failed to export Excel file.");
    }
  };

  // EXPORT TO CSV (.csv)
  const handleExportCSV = () => {
    try {
      const dataToExport = filteredLeads.map(lead => {
        const activeDraft = lead.outreachDrafts?.[draftStepId];
        const rag = activeDraft?.ragDebug;
        return {
          "Lead ID": lead.id,
          "Name": lead.name,
          "Email": lead.email,
          "Company Name": lead.companyName,
          "Website": lead.website,
          "Role": lead.role,
          "Status": lead.status,
          "Industry": lead.industry || "",
          "Sent At": lead.sentAt || "",
          "Follow-up Status": lead.followupStatus || "",
          "ICP Match Score %": rag?.icpMatchScore ?? "",
          "ICP Tier": rag?.icpTier ?? "",
          "Service Alignment Score %": rag?.alignmentScore ?? "",
          "Service Tier": rag?.serviceTier ?? "",
          "Lead Quality": rag?.leadQuality ?? "",
          "Recommended Email Style": rag?.recommendedEmailStyle ?? "",
          "Expected Personalization": rag?.expectedPersonalizationLevel ?? "",
          "Suggested CTA": rag?.suggestedCta ?? "",
          "Business Confidence": rag?.businessConfidence ?? "",
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
      
      const blob = new Blob([csvOutput], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `leads_export_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to export CSV:", error);
      alert("Failed to export CSV file.");
    }
  };

  // Filter leads based on Search AND Tab filters
  const filteredLeads = db.leads.filter(lead => {
    // 1. Text Search
    const term = searchTerm.toLowerCase();
    const matchesSearch = (
      lead.name.toLowerCase().includes(term) ||
      lead.email.toLowerCase().includes(term) ||
      lead.companyName.toLowerCase().includes(term) ||
      lead.role.toLowerCase().includes(term)
    );

    // 2. Tab Filter
    if (statusFilter === "All") return matchesSearch;
    if (statusFilter === "Pending") return matchesSearch && (lead.status === "New" || lead.status === "Researched");
    if (statusFilter === "Drafted") return matchesSearch && lead.status === "Drafted";
    if (statusFilter === "Sent") return matchesSearch && lead.status === "Sent";
    if (statusFilter === "Replied") return matchesSearch && lead.status === "Replied";
    if (statusFilter === "Followups") return matchesSearch && !!lead.followupStatus;

    return matchesSearch;
  });

  // Calculate Paginated Leads
  const totalItems = filteredLeads.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const paginatedLeads = filteredLeads.slice(startIndex, startIndex + itemsPerPage);

  // Reset pagination if search or filter changes
  const handleSearchChange = (val: string) => {
    setSearchTerm(val);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (filter: string) => {
    setStatusFilter(filter);
    setCurrentPage(1);
  };

  // DELETE A SINGLE LEAD
  const handleDeleteLead = async (leadId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation(); // Avoid selecting the lead row
    }

    setDeletingLeadId(leadId);
    setBulkMessage(null);

    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "DELETE"
      });

      if (res.ok) {
        setBulkMessage({
          text: "Prospect deleted successfully.",
          type: "success"
        });
        if (selectedLead?.id === leadId) {
          setSelectedLead(null);
        }
        onRefresh();
      } else {
        const errData = await res.json();
        setBulkMessage({
          text: errData.error || "Failed to delete the selected prospect.",
          type: "error"
        });
      }
    } catch (err) {
      console.error(err);
      setBulkMessage({ text: "Connection error during lead deletion.", type: "error" });
    } finally {
      setDeletingLeadId(null);
    }
  };

  // DELETE ALL LEADS
  const handleDeleteAllLeads = async () => {
    setIsDeletingAll(true);
    setBulkMessage(null);
    setShowDeleteAllConfirm(false);

    try {
      const res = await fetch("/api/leads/delete-all", {
        method: "POST"
      });

      if (res.ok) {
        setBulkMessage({
          text: "Successfully deleted all prospect leads from the database.",
          type: "success"
        });
        setSelectedLead(null);
        onRefresh();
        setCurrentPage(1);
      } else {
        setBulkMessage({ text: "Failed to clear the lead database.", type: "error" });
      }
    } catch (err) {
      console.error(err);
      setBulkMessage({ text: "Connection error during bulk database clearing.", type: "error" });
    } finally {
      setIsDeletingAll(false);
    }
  };

  // BULK ACTION 1: Generate 1,000 High-Fidelity Leads
  const triggerBulkSeedThousand = async () => {
    setIsBulkSeeding(true);
    setBulkMessage(null);
    try {
      const res = await fetch("/api/leads/generate-thousand", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      if (res.ok) {
        setBulkMessage({
          text: "Successfully generated 1,000 corporate leads with microtime sent logs, pending queues, and active follow-up schedules!",
          type: "success"
        });
        onRefresh();
        setCurrentPage(1);
      } else {
        setBulkMessage({ text: "Failed to generate scale lead dataset.", type: "error" });
      }
    } catch (err) {
      console.error(err);
      setBulkMessage({ text: "Connection error during lead seeding.", type: "error" });
    } finally {
      setIsBulkSeeding(false);
    }
  };

  // BULK ACTION 2: Run Gemini Personalization Copywriter in Bulk
  const triggerBulkPersonalize = async () => {
    setIsBulkDrafting(true);
    setBulkMessage(null);
    try {
      const res = await fetch("/api/leads/bulk-personalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      if (res.ok) {
        const data = await res.json();
        setBulkMessage({
          text: `Gemini bulk personalization completed! Auto-drafted personalized copy for ${data.count} new leads successfully.`,
          type: "success"
        });
        onRefresh();
      } else {
        setBulkMessage({ text: "Bulk personalization command failed.", type: "error" });
      }
    } catch (err) {
      console.error(err);
      setBulkMessage({ text: "Error during bulk draft composition.", type: "error" });
    } finally {
      setIsBulkDrafting(false);
    }
  };

  // BULK ACTION 3: Bulk Dispatch Outbound Queue
  const triggerBulkSend = async () => {
    setIsBulkSending(true);
    setBulkMessage(null);
    try {
      const res = await fetch("/api/leads/bulk-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      if (res.ok) {
        const data = await res.json();
        setBulkMessage({
          text: `Bulk delivery dispatched! Personalized emails successfully sent to ${data.count} Approved/Drafted targets instantly. Statuses logged!`,
          type: "success"
        });
        onRefresh();
      } else {
        setBulkMessage({ text: "Failed to process bulk dispatch queue.", type: "error" });
      }
    } catch (err) {
      console.error(err);
      setBulkMessage({ text: "Failed to trigger bulk dispatcher.", type: "error" });
    } finally {
      setIsBulkSending(false);
    }
  };

  // Handle CSV Import manual text parse
  const handleCSVImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;

    try {
      const lines = csvText.split("\n").map(l => l.trim()).filter(Boolean);
      if (lines.length === 0) return;

      const rawHeaders = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
      const dataRows = lines.slice(1).map(line => {
        return line.split(",").map(cell => cell.trim().replace(/^"|"$/g, ""));
      }).filter(row => row.length > 0 && row.some(cell => cell !== ""));

      if (rawHeaders.length === 0) {
        setFileParseError("No headers detected in first line of text.");
        return;
      }

      setFileHeaders(rawHeaders);
      setParsedRows(dataRows);
      
      // Auto-align mapping values using fuzzy logic
      const autoMap = {
        name: "",
        email: "",
        companyName: "",
        website: "",
        role: ""
      };

      rawHeaders.forEach((h: string) => {
        const lower = h.toLowerCase();
        if (lower === "name" || lower === "full name" || lower === "prospect" || lower === "contact name" || (lower.includes("name") && !lower.includes("company"))) {
          autoMap.name = h;
        } else if (lower.includes("email") || lower.includes("mail") || lower === "e-mail") {
          autoMap.email = h;
        } else if (lower.includes("company") || lower.includes("firm") || lower.includes("org") || lower.includes("brand")) {
          autoMap.companyName = h;
        } else if (lower.includes("website") || lower.includes("web") || lower.includes("url") || lower.includes("link") || lower.includes("site")) {
          autoMap.website = h;
        } else if (lower.includes("role") || lower.includes("title") || lower.includes("job") || lower.includes("position") || lower.includes("designation")) {
          autoMap.role = h;
        }
      });

      if (!autoMap.name) autoMap.name = rawHeaders.find(h => h.toLowerCase().includes("name")) || rawHeaders[0] || "";
      if (!autoMap.email) autoMap.email = rawHeaders.find(h => h.toLowerCase().includes("email") || h.toLowerCase().includes("mail")) || rawHeaders[1] || "";
      if (!autoMap.companyName) autoMap.companyName = rawHeaders.find(h => h.toLowerCase().includes("comp") || h.toLowerCase().includes("firm")) || rawHeaders[2] || "";
      if (!autoMap.website) autoMap.website = rawHeaders.find(h => h.toLowerCase().includes("web") || h.toLowerCase().includes("site")) || rawHeaders[3] || "";
      if (!autoMap.role) autoMap.role = rawHeaders.find(h => h.toLowerCase().includes("role") || h.toLowerCase().includes("title") || h.toLowerCase().includes("job")) || rawHeaders[4] || "";

      setHeaderMapping(autoMap);
      setSelectedFile(new File([csvText], "pasted-csv-data.csv", { type: "text/csv" }));
      setImportMethod("file"); // This triggers the mapping and audit screen!
      setFileParseError(null);
    } catch (err: any) {
      console.error("CSV Import Error:", err);
      setFileParseError(err.message || "Failed to process manual text input.");
    }
  };

  // Trigger Deep Research Scraper via Gemini Grounding
  const triggerResearch = async (leadId: string) => {
    setResearchingLeadId(leadId);
    try {
      const res = await fetch("/api/leads/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      if (res.ok) {
        const data = await res.json();
        onRefresh();
        if (selectedLead && selectedLead.id === leadId) {
          setSelectedLead(data.lead);
        }
      }
    } catch (err) {
      console.error("Research failed:", err);
    } finally {
      setResearchingLeadId(null);
    }
  };

  // Trigger personalized draft generator
  const triggerDrafting = async (leadId: string) => {
    setDraftingLeadId(leadId);
    try {
      const activeCamp = db.campaigns[0] || { id: "camp-1" };
      const res = await fetch("/api/leads/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          campaignId: activeCamp.id,
          stepId: draftStepId
        }),
      });

      if (res.ok) {
        const data = await res.json();
        onRefresh();
        if (selectedLead && selectedLead.id === leadId) {
          setSelectedLead(data.lead);
          const currentDraft = data.lead.outreachDrafts?.[draftStepId];
          if (currentDraft) {
            setEditedSubject(currentDraft.subject);
            setEditedBody(currentDraft.body);
          }
        }
      }
    } catch (err) {
      console.error("Drafting failed:", err);
    } finally {
      setDraftingLeadId(null);
    }
  };

  const handleSaveDraft = async (leadId: string, approved: boolean) => {
    try {
      const res = await fetch("/api/leads/approve-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          stepId: draftStepId,
          subject: editedSubject,
          body: editedBody,
          approved
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onRefresh();
        setSelectedLead(data.lead);
      }
    } catch (err) {
      console.error("Failed to approve draft:", err);
    }
  };

  const executeSend = async (leadId: string) => {
    setSendingLeadId(leadId);
    try {
      const res = await fetch("/api/leads/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, stepId: draftStepId }),
      });
      if (res.ok) {
        const data = await res.json();
        onRefresh();
        setSelectedLead(data.lead);
      }
    } catch (err) {
      console.error("Failed to send outreach:", err);
    } finally {
      setSendingLeadId(null);
    }
  };

  const handleSelectLead = (lead: Lead) => {
    setSelectedLead(lead);
    const stepDraft = lead.outreachDrafts?.[draftStepId];
    if (stepDraft) {
      setEditedSubject(stepDraft.subject);
      setEditedBody(stepDraft.body);
    } else {
      setEditedSubject("");
      setEditedBody("");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans text-slate-100" id="lead-manager-root">
      
      {/* Services Knowledge Base Informational banner to locate document uploader */}
      <div className="p-4 rounded-xl border border-blue-500/15 bg-blue-500/5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-lg text-left" id="services-uploader-notice-banner">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 mt-0.5">
            <Sparkles className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-blue-400 block font-mono">
              SERVICES KNOWLEDGE BASE STATUS
            </span>
            {db.settings?.senderServicesDoc ? (
              <>
                <p className="text-xs font-bold text-white mt-1">
                  ✓ Services Profile Connected: Active & Loaded ({db.settings.senderServicesDoc.split(/\s+/).filter(Boolean).length} words).
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  The researcher & AI copywriter dynamically checks corporate gaps matching your specialty services. This guarantees hyper-personalized consultative emails that do not land in spam folders.
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-bold text-amber-400 mt-1">
                  ⚠️ No Corporate Services Profile Document Uploaded (Using default fallback)
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  Go to <strong className="text-blue-400">Settings</strong> to upload active services PDFs, docs, or type target Customer Profiles (ICP) to enable custom consultative outreach scoring.
                </p>
              </>
            )}
          </div>
        </div>
        <div className="flex-shrink-0">
          <div className="text-[10px] text-slate-400 font-mono bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${db.settings?.senderServicesDoc ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]' : 'bg-amber-400'}`}></span>
            <span>Uploader: <strong>Settings Tab</strong></span>
          </div>
        </div>
      </div>

      {/* 1. Header Column */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="lead-manager-header">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white font-sans" id="lead-manager-title">
            Lead Engine & Campaign Dispatcher
          </h1>
          <p className="text-sm text-slate-400 font-sans mt-0.5" id="lead-manager-subtitle">
            Index massive pipelines, generate hyper-personalized outreach at scale, and handle 1,000+ lead actions.
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center space-x-2 bg-slate-850 hover:bg-slate-800 text-slate-200 border border-white/10 font-medium text-xs px-4 py-2.5 rounded-lg transition-all duration-155"
            id="btn-import-csv"
          >
            <Upload className="w-3.5 h-3.5 text-blue-400" />
            <span>Import CSV</span>
          </button>

          {/* Export Dropdown */}
          <div className="relative" id="export-dropdown-container">
            <button
              onClick={() => setShowExportDropdown(!showExportDropdown)}
              className="inline-flex items-center space-x-2 bg-slate-850 hover:bg-slate-800 text-slate-200 border border-white/10 font-medium text-xs px-4 py-2.5 rounded-lg transition-all duration-155 cursor-pointer"
              id="btn-export-leads"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Export Leads ({filteredLeads.length})</span>
              <span className="text-[9px] text-slate-400">▼</span>
            </button>
            {showExportDropdown && (
              <>
                <div 
                  className="fixed inset-0 z-30" 
                  onClick={() => setShowExportDropdown(false)} 
                />
                <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-white/10 rounded-lg shadow-xl z-40 py-1.5" id="export-dropdown-menu">
                  <button
                    onClick={() => {
                      handleExportCSV();
                      setShowExportDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-200 hover:bg-white/5 flex items-center space-x-2 transition cursor-pointer"
                    id="btn-export-csv-action"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-400" />
                    <span>Export as CSV</span>
                  </button>
                  <button
                    onClick={() => {
                      handleExportExcel();
                      setShowExportDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-200 hover:bg-white/5 flex items-center space-x-2 transition cursor-pointer"
                    id="btn-export-excel-action"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Export as Excel</span>
                  </button>
                </div>
              </>
            )}
          </div>
          
          <button
            onClick={triggerBulkSeedThousand}
            disabled={isBulkSeeding}
            className="inline-flex items-center space-x-2 bg-gradient-to-r from-blue-600/30 to-purple-600/30 hover:to-purple-600/50 hover:from-blue-600/50 text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-lg border border-white/15 transition-all duration-155"
            id="btn-generate-thousand"
          >
            {isBulkSeeding ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-purple-400" />
            ) : (
              <Database className="w-3.5 h-3.5 text-blue-400" />
            )}
            <span>Seed 1,000 Sample Leads</span>
          </button>
        </div>
      </div>

      {/* 2. SCALE AUTOMATION QUEUE BAR */}
      <div className="glass-panel bg-white/5 border-white/10 p-5 rounded-xl space-y-4" id="scale-automation-bar">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-white/5 pb-3">
          <div className="flex items-center space-x-2">
            <Activity className="w-4 h-4 text-purple-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-350">
              Bulk Progression Suite (Targeting Up to 1,000 Records)
            </h3>
          </div>
          <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-mono mt-2 md:mt-0">
            SYSTEM PERFORMANCE READY
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="bulk-controls-row">
          {/* Step A */}
          <div className="bg-slate-950/40 p-3.5 rounded-lg border border-white/5 flex flex-col justify-between" id="bulk-step-a">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase">Phase 1</span>
              <h4 className="text-xs font-bold text-white mt-1">Populate High-Scale Pipeline</h4>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Add 1,000 corporate target records with realistic variables, custom indices, and simulated relative historical logs.
              </p>
            </div>
            <button
              onClick={triggerBulkSeedThousand}
              disabled={isBulkSeeding}
              className="mt-3.5 w-full bg-indigo-600/15 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/20 text-[11px] py-1.5 rounded font-bold transition duration-150"
            >
              {isBulkSeeding ? "Generating database entries..." : "Seed 1,000 Target Records"}
            </button>
          </div>

          {/* Step B */}
          <div className="bg-slate-950/40 p-3.5 rounded-lg border border-white/5 flex flex-col justify-between" id="bulk-step-b">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase font-mono">Phase 2</span>
              <h4 className="text-xs font-bold text-white mt-1">Bulk Gemini Copywriter AI</h4>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Orchestrate Gemini to automatically compose hyper-personalized drafts for All target records awaiting outreach templates.
              </p>
              
              {/* ICP Alignment & Services Doc Status Indicators */}
              <div className="mt-2 pt-2 border-t border-white/5 space-y-1.5" id="settings-personalize-status">
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span className={`w-1.5 h-1.5 rounded-full ${db.settings.senderICP ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]' : 'bg-amber-400'}`}></span>
                  <span>Target Client ICP: <strong className="text-slate-200">{db.settings.senderICP ? "Set & Active" : "Using Default"}</strong></span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span className={`w-1.5 h-1.5 rounded-full ${db.settings.senderServicesDoc ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]' : 'bg-amber-400'}`}></span>
                  <span>Services Doc Info: <strong className="text-slate-200">{db.settings.senderServicesDoc ? "Loaded & Active" : "Using Default"}</strong></span>
                </div>
              </div>
            </div>
            <button
              onClick={triggerBulkPersonalize}
              disabled={isBulkDrafting}
              className="mt-3.5 w-full bg-amber-600/15 hover:bg-amber-600/30 text-amber-300 border border-amber-500/20 text-[11px] py-1.5 rounded font-bold transition duration-150"
            >
              {isBulkDrafting ? "Autocomposing drafts in bulk..." : "Bulk Personalize All (Gemini)"}
            </button>
          </div>

          {/* Step C */}
          <div className="bg-slate-950/40 p-3.5 rounded-lg border border-white/5 flex flex-col justify-between" id="bulk-step-c">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase font-mono">Phase 3</span>
              <h4 className="text-xs font-bold text-white mt-1">Bulk Delivery Dispatch</h4>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Simulate transactional sending of all approved drafts instantly. This shifts lead states and records delivery timeline diagnostics.
              </p>
            </div>
            <button
              onClick={triggerBulkSend}
              disabled={isBulkSending}
              className="mt-3.5 w-full bg-emerald-600/15 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/20 text-[11px] py-1.5 rounded font-bold transition duration-150"
            >
              {isBulkSending ? "Sending outreach batches..." : "Bulk Send Approved Queue"}
            </button>
          </div>
        </div>

        {/* Display Bulk notifications */}
        {bulkMessage && (
          <div className={`p-3 rounded-lg flex items-start space-x-2 text-xs font-sans ${
            bulkMessage.type === "success" 
              ? "bg-emerald-500/15 border border-emerald-500/20 text-emerald-300"
              : bulkMessage.type === "info"
              ? "bg-blue-500/15 border border-blue-500/20 text-blue-300" 
              : "bg-rose-500/15 border border-rose-500/20 text-rose-300"
          }`} id="bulk-notification-alert">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-400" />
            <div className="flex-1">
              {bulkMessage.text}
            </div>
            <button onClick={() => setBulkMessage(null)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 3. Main Split Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="lead-manager-grid">
        
        {/* LEADS LIST PANEL (LEFT) */}
        <div className={`${dashboardMode === "campaign" ? "lg:col-span-12" : "lg:col-span-7"} glass-panel bg-white/5 border-white/10 p-5 shadow-lg space-y-4 flex flex-col justify-between transition-all duration-300`} id="leads-list-card">
          
          <div className="space-y-3" id="filters-headers">
            {/* List Search */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3" id="leads-search-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search 1,000+ leads by name, email, company, role..."
                  value={searchTerm}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-white/10 rounded-lg text-xs font-sans text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-transparent placeholder-slate-450 bg-slate-900/40"
                  id="search-leads-input"
                />
              </div>
              <div className="text-[10px] font-mono text-slate-450 flex-shrink-0 bg-white/5 border border-white/5 px-2.5 py-1.5 rounded flex items-center justify-center">
                INDEX: {filteredLeads.length} / {db.leads.length} TARGETS
              </div>
              
              {showDeleteAllConfirm ? (
                <div className="flex items-center gap-1.5 flex-shrink-0 bg-rose-500/5 border border-rose-500/15 p-1 px-2 rounded-lg" id="delete-all-confirm-group">
                  <span className="text-[10px] text-rose-400 font-bold font-mono animate-pulse">Confirm wipe?</span>
                  <button
                    type="button"
                    onClick={handleDeleteAllLeads}
                    disabled={isDeletingAll}
                    className="text-[10px] font-sans font-semibold bg-rose-600 hover:bg-rose-500 text-white px-2 py-0.5 rounded transition duration-150"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteAllConfirm(false)}
                    className="text-[10px] font-sans font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 px-2 py-0.5 rounded border border-white/10 transition duration-150"
                  >
                    No
                  </button>
                </div>
              ) : (
                db.leads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowDeleteAllConfirm(true)}
                    className="text-[10px] font-sans font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-rose-500/15 px-2.5 py-1.5 rounded flex items-center gap-1.5 transition duration-150 flex-shrink-0 cursor-pointer"
                    id="btn-trigger-delete-all"
                    title="Clear entire lead list"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>Delete All</span>
                  </button>
                )
              )}
            </div>

            {/* Status Navigation Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-white/5 pb-2.5" id="status-quick-tabs">
              {[
                { label: "All Target Leads", value: "All" },
                { label: "Pending", value: "Pending" },
                { label: "Drafted", value: "Drafted" },
                { label: "Sent", value: "Sent" },
                { label: "Replied", value: "Replied" },
                { label: "Follow-ups", value: "Followups" }
              ].map((tab) => {
                const isActive = statusFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    onClick={() => handleStatusFilterChange(tab.value)}
                    className={`text-[11px] font-bold px-3 py-1.5 rounded-md transition border duration-150 ${
                      isActive 
                        ? "bg-slate-800 text-white border-white/10 shadow-sm"
                        : "text-slate-400 hover:text-slate-200 bg-transparent border-transparent"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Workspace View Mode Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pt-2 gap-2 border-b border-white/5 pb-2">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-mono">Workspace View Mode:</span>
              <div className="flex bg-slate-950/80 p-0.5 rounded-lg border border-white/5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setDashboardMode("standard")}
                  className={`text-[10px] font-bold px-3 py-1 rounded-md transition ${
                    dashboardMode === "standard"
                      ? "bg-blue-600/30 border border-blue-500/30 text-white shadow"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Standard List
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardMode("campaign")}
                  className={`text-[10px] font-bold px-3 py-1 rounded-md transition flex items-center gap-1 ${
                    dashboardMode === "campaign"
                      ? "bg-purple-600/30 border border-purple-500/30 text-white shadow"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
                  Campaign Dashboard (Outreach Tiers)
                </button>
              </div>
            </div>
          </div>

          {/* TABLE - paginated to comfortably handle thousands without freezing DOM */}
          <div className="overflow-x-auto min-h-[400px]" id="table-wrapper">
            {dashboardMode === "standard" ? (
              <table className="min-w-full divide-y divide-white/10 table-fixed" id="leads-table">
                <thead>
                  <tr className="text-left text-[11px] text-slate-400 font-semibold uppercase tracking-wider font-sans bg-white/5 animate-fade-in" id="table-header-row">
                    <th className="py-2.5 px-3 w-[45%] rounded-l-lg">Prospect Details</th>
                    <th className="py-2.5 px-3 w-[35%]">Chronology & Status</th>
                    <th className="py-2.5 px-3 w-[20%] text-right rounded-r-lg">Context</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5" id="leads-table-body">
                  {paginatedLeads.length === 0 ? (
                    <tr id="empty-leads-row">
                      <td colSpan={3} className="py-20 text-center text-xs text-slate-400 font-sans">
                        No matching leads in this status. Add records or trigger the seed options above.
                      </td>
                    </tr>
                  ) : (
                    paginatedLeads.map((lead) => {
                      const isSelected = selectedLead?.id === lead.id;
                      const relativeTime = getRelativeTimeText(lead);

                      return (
                        <tr
                          key={lead.id}
                          onClick={() => handleSelectLead(lead)}
                          className={`group cursor-pointer hover:bg-white/4 transition-colors duration-150 relative ${
                            isSelected ? "bg-white/10 border-l-2 border-l-blue-500" : ""
                          }`}
                          id={`lead-row-${lead.id}`}
                        >
                          {/* Prospect Details */}
                          <td className="py-3 px-3">
                            <div className="space-y-0.5">
                              <p className="font-bold text-white text-xs font-sans line-clamp-1 group-hover:text-blue-300 transition-colors">
                                {lead.name}
                              </p>
                              <div className="flex items-center space-x-1 text-[11px] text-slate-400 font-sans font-medium">
                                <span className="truncate max-w-[130px]" title={lead.role}>{lead.role}</span>
                                <span className="text-slate-600">•</span>
                                <span className="text-slate-350 truncate max-w-[120px]" title={lead.companyName}>{lead.companyName}</span>
                              </div>
                              <span className="text-[10px] text-slate-450 font-mono block truncate">
                                {lead.email}
                              </span>
                            </div>
                          </td>

                          {/* Chronology & Status */}
                          <td className="py-3 px-3">
                            <div className="space-y-1">
                              <div className="flex items-center space-x-1.5">
                                <span className={`status-pill ${
                                  lead.status === "Replied"
                                    ? "status-draft font-semibold text-[10px]"
                                    : lead.status === "Sent"
                                    ? "status-sent font-semibold text-[10px]"
                                    : lead.status === "Drafted"
                                    ? "status-scraping font-semibold text-[10px]"
                                    : lead.status === "Researched"
                                    ? "status-active font-semibold text-[10px]"
                                    : lead.status === "Researching" || lead.status === "Drafting"
                                    ? "status-queued font-semibold animate-pulse text-[10px]"
                                    : "status-inactive font-semibold text-[10px]"
                                }`}>
                                  {lead.status}
                                </span>

                                {/* Relative Date display tag, matching "1m ago", "1day", "1week" etc */}
                                {lead.status === "Sent" && (
                                  <span className="text-[10px] font-mono text-blue-400 bg-blue-500/10 px-1.5 py-0.2 rounded border border-blue-500/15 inline-flex items-center">
                                    <Clock className="w-2.5 h-2.5 mr-1" />
                                    {relativeTime}
                                  </span>
                                )}
                              </div>

                              {/* Show follow up status label if present */}
                              {lead.followupStatus ? (
                                <p className="text-[10px] font-semibold text-purple-400 flex items-center">
                                  <CornerDownRight className="w-2.5 h-2.5 mr-0.5" />
                                  {lead.followupStatus}
                                </p>
                              ) : lead.status === "Sent" ? (
                                <p className="text-[9px] text-slate-500 font-mono">
                                  Steps Completed: Follow-up 1 scheduled
                                </p>
                              ) : null}
                            </div>
                          </td>

                          {/* Fast View indicator & Delete button */}
                          <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={(e) => handleDeleteLead(lead.id, e)}
                                disabled={deletingLeadId === lead.id}
                                className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                                title="Delete Prospect"
                              >
                                {deletingLeadId === lead.id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-rose-400" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                onClick={() => handleSelectLead(lead)}
                                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition"
                                title="Inspect Prospect Details"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="min-w-full divide-y divide-white/10 table-auto" id="campaign-dashboard-table">
                <thead>
                  <tr className="text-left text-[11px] text-slate-400 font-semibold uppercase tracking-wider font-sans bg-white/5 animate-fade-in" id="campaign-table-header-row">
                    <th className="py-2.5 px-3 rounded-l-lg">Prospect Details</th>
                    <th className="py-2.5 px-3">ICP Tier & Score</th>
                    <th className="py-2.5 px-3">Service Tier & Score</th>
                    <th className="py-2.5 px-3">Lead Quality</th>
                    <th className="py-2.5 px-3">Email Style</th>
                    <th className="py-2.5 px-3">Expected Personalization</th>
                    <th className="py-2.5 px-3">Suggested CTA</th>
                    <th className="py-2.5 px-3">Business Confidence</th>
                    <th className="py-2.5 px-3 text-right rounded-r-lg">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5" id="campaign-table-body">
                  {paginatedLeads.length === 0 ? (
                    <tr id="empty-campaign-row">
                      <td colSpan={9} className="py-20 text-center text-xs text-slate-400 font-sans">
                        No matching leads. Add records or trigger the seed options above.
                      </td>
                    </tr>
                  ) : (
                    paginatedLeads.map((lead) => {
                      const isSelected = selectedLead?.id === lead.id;
                      const stepDraft = lead.outreachDrafts?.[draftStepId];
                      const rag = stepDraft?.ragDebug;

                      return (
                        <tr
                          key={lead.id}
                          onClick={() => handleSelectLead(lead)}
                          className={`group cursor-pointer hover:bg-white/4 transition-colors duration-150 text-xs ${
                            isSelected ? "bg-white/10 border-l-2 border-l-purple-500" : ""
                          }`}
                          id={`campaign-lead-row-${lead.id}`}
                        >
                          {/* Prospect Details */}
                          <td className="py-3 px-3">
                            <div className="space-y-0.5 max-w-[180px]">
                              <p className="font-bold text-white text-xs font-sans line-clamp-1 group-hover:text-purple-300 transition-colors">
                                {lead.name}
                              </p>
                              <p className="text-[11px] text-slate-400 font-sans truncate" title={lead.role}>
                                {lead.role}
                              </p>
                              <p className="text-[10px] text-slate-350 font-mono truncate" title={lead.companyName}>
                                {lead.companyName}
                              </p>
                            </div>
                          </td>

                          {/* ICP Tier & Score */}
                          <td className="py-3 px-3">
                            {rag ? (
                              <div className="space-y-0.5">
                                <span className="font-semibold text-white block">
                                  {rag.icpTier || "Tier N/A"}
                                </span>
                                <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/15">
                                  {rag.icpMatchScore}% Score
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-500 italic font-sans text-[11px]">Pending RAG</span>
                            )}
                          </td>

                          {/* Service Tier & Score */}
                          <td className="py-3 px-3">
                            {rag ? (
                              <div className="space-y-0.5">
                                <span className="font-semibold text-white block">
                                  {rag.serviceTier || "Tier N/A"}
                                </span>
                                <span className="text-[10px] text-sky-400 font-mono bg-sky-500/10 px-1.5 py-0.2 rounded border border-sky-500/15">
                                  {rag.alignmentScore}% Score
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-500 italic font-sans text-[11px]">Pending RAG</span>
                            )}
                          </td>

                          {/* Lead Quality */}
                          <td className="py-3 px-3">
                            {rag ? (
                              <span className={`font-semibold px-2 py-0.5 rounded text-[10px] font-sans ${
                                rag.leadQuality === "Ideal Match" || rag.leadQuality === "Ideal"
                                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/20"
                                  : rag.leadQuality === "Strong Match" || rag.leadQuality === "Strong"
                                  ? "bg-blue-500/15 text-blue-300 border border-blue-500/20"
                                  : rag.leadQuality === "Medium Match" || rag.leadQuality === "Medium"
                                  ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/20"
                                  : rag.leadQuality === "Exploratory Prospect" || rag.leadQuality === "Exploratory"
                                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/20"
                                  : "bg-rose-500/15 text-rose-300 border border-rose-500/20"
                              }`}>
                                {rag.leadQuality || "Exploratory"}
                              </span>
                            ) : (
                              <span className="text-slate-500 italic font-sans text-[11px]">Pending RAG</span>
                            )}
                          </td>

                          {/* Recommended Email Style */}
                          <td className="py-3 px-3">
                            {rag ? (
                              <span className="text-slate-200 line-clamp-1 max-w-[120px]" title={rag.recommendedEmailStyle}>
                                {rag.recommendedEmailStyle || "Educational"}
                              </span>
                            ) : (
                              <span className="text-slate-500 italic font-sans text-[11px]">Pending RAG</span>
                            )}
                          </td>

                          {/* Expected Personalization Level */}
                          <td className="py-3 px-3">
                            {rag ? (
                              <span className="text-slate-300 line-clamp-1 max-w-[120px]" title={rag.expectedPersonalizationLevel}>
                                {rag.expectedPersonalizationLevel || "Dynamic"}
                              </span>
                            ) : (
                              <span className="text-slate-500 italic font-sans text-[11px]">Pending RAG</span>
                            )}
                          </td>

                          {/* Suggested CTA */}
                          <td className="py-3 px-3">
                            {rag ? (
                              <span className="text-slate-300 italic font-sans line-clamp-1 max-w-[140px]" title={rag.suggestedCta}>
                                "{rag.suggestedCta || "Soft Educational CTA"}"
                              </span>
                            ) : (
                              <span className="text-slate-500 italic font-sans text-[11px]">Pending RAG</span>
                            )}
                          </td>

                          {/* Business Confidence */}
                          <td className="py-3 px-3">
                            {rag ? (
                              <span className={`font-mono font-bold text-[11px] ${
                                rag.businessConfidence === "High" || rag.businessConfidence?.includes("High")
                                  ? "text-emerald-400"
                                  : rag.businessConfidence === "Medium" || rag.businessConfidence?.includes("Medium")
                                  ? "text-amber-400"
                                  : "text-slate-400"
                              }`}>
                                {rag.businessConfidence || "Medium"}
                              </span>
                            ) : (
                              <span className="text-slate-500 italic font-sans text-[11px]">Pending RAG</span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={(e) => handleDeleteLead(lead.id, e)}
                                disabled={deletingLeadId === lead.id}
                                className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                                title="Delete Prospect"
                              >
                                {deletingLeadId === lead.id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-rose-400" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                onClick={() => handleSelectLead(lead)}
                                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition"
                                title="Inspect Prospect Details"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Interactive Pagination footer */}
          {totalPages > 1 && (
            <div className="border-t border-white/5 pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 font-sans text-xs text-slate-400 bg-white/2 p-3 rounded-b-xl" id="pagination-controls">
              <div>
                Showing <span className="text-white font-semibold">{startIndex + 1}</span> to{" "}
                <span className="text-white font-semibold">{endIndex}</span> of{" "}
                <span className="text-white font-semibold">{totalItems}</span> targets matching
              </div>

              <div className="flex items-center space-x-1" id="pagination-buttons">
                {/* First page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-md border border-white/5 hover:bg-white/10 text-slate-350 disabled:opacity-40"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>

                {/* Prev */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-md border border-white/5 hover:bg-white/10 text-slate-350 disabled:opacity-40 flex items-center space-x-0.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="sr-only">Prev</span>
                </button>

                {/* Numbered indicators */}
                <span className="px-3.5 py-1 text-xs font-mono bg-white/5 text-white border border-white/5 rounded-md">
                  {currentPage} / {totalPages}
                </span>

                {/* Next */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-md border border-white/5 hover:bg-white/10 text-slate-350 disabled:opacity-40 flex items-center space-x-0.5"
                >
                  <span className="sr-only">Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>

                {/* Last page */}
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-md border border-white/5 hover:bg-white/10 text-slate-350 disabled:opacity-40"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* PROSPECT DEEP PEEK PANEL (RIGHT) */}
        <div className={`${dashboardMode === "campaign" ? "lg:col-span-12" : "lg:col-span-12 xl:col-span-5"} space-y-4`} id="prospect-detail-column">
          {selectedLead ? (
            <div className="glass-panel bg-white/5 border-white/10 shadow-lg overflow-hidden flex flex-col" id="lead-peek-card">
              {/* Header Box */}
              <div className="p-4 border-b border-white/10 bg-white/2" id="peek-header">
                <div className="flex items-start justify-between">
                  <div className="space-y-0.5">
                    <h2 className="text-sm font-bold text-white font-sans">
                      {selectedLead.name}
                    </h2>
                    <p className="text-xs text-slate-350 font-sans">
                      {selectedLead.role} at <span className="font-semibold text-blue-300">{selectedLead.companyName}</span>
                    </p>
                    <a
                      href={`https://${selectedLead.website}`}
                      target="_blank"
                      rel="noreferrer referrer"
                      className="text-[10px] text-blue-400 font-mono hover:underline line-clamp-1 block mt-1"
                    >
                      {selectedLead.website}
                    </a>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="text-[9px] font-mono tracking-wider bg-white/10 text-white px-2.5 py-1 rounded border border-white/5">
                      {selectedLead.status.toUpperCase()}
                    </span>
                    <button
                      onClick={(e) => handleDeleteLead(selectedLead.id, e)}
                      disabled={deletingLeadId === selectedLead.id}
                      className="text-[10px] font-sans font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-rose-500/15 py-1 px-2.5 rounded flex items-center gap-1 transition duration-150 cursor-pointer"
                      title="Delete this lead"
                    >
                      {deletingLeadId === selectedLead.id ? (
                        <RefreshCw className="w-2.5 h-2.5 animate-spin text-rose-400" />
                      ) : (
                        <Trash2 className="w-2.5 h-2.5 text-rose-400" />
                      )}
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
              {/* Research Summary Section */}
              <div className="p-4 space-y-4 max-h-[500px] overflow-y-auto font-sans" id="peek-body-scroll">
                {selectedLead.companyProfile ? (
                  <div className="space-y-4" id="company-analysis-profile">
                    {/* Tab Selector if researchProfile is available */}
                    {selectedLead.companyProfile.researchProfile && (
                      <div className="flex bg-slate-900/50 p-1 rounded-lg border border-white/5 space-x-1">
                        <button
                          onClick={() => setActiveResearchTab("profile")}
                          className={`flex-1 py-1.5 text-xs font-bold uppercase tracking-wider text-center rounded-md transition-all ${activeResearchTab === "profile" ? "bg-purple-600/20 text-purple-400 border border-purple-500/30" : "text-slate-400 hover:text-slate-200 border border-transparent"}`}
                        >
                          Corporate Identity (Module 2)
                        </button>
                        <button
                          onClick={() => setActiveResearchTab("signals")}
                          className={`flex-1 py-1.5 text-xs font-bold uppercase tracking-wider text-center rounded-md transition-all ${activeResearchTab === "signals" ? "bg-indigo-600/20 text-indigo-400 border border-indigo-500/30" : "text-slate-400 hover:text-slate-200 border border-transparent"}`}
                        >
                          <span className="inline-flex items-center space-x-1 justify-center w-full">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            <span>Evidence & Signals (Module 3)</span>
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Rendering Tab Content */}
                    {activeResearchTab === "profile" || !selectedLead.companyProfile.researchProfile ? (
                      selectedLead.companyProfile.researchProfile ? (() => {
                        const rp = selectedLead.companyProfile.researchProfile;
                        const confColor = rp.confidence_score >= 80 ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" : rp.confidence_score >= 50 ? "text-amber-400 bg-amber-500/10 border-amber-500/20" : "text-rose-400 bg-rose-500/10 border-rose-500/20";
                        
                        return (
                          <div className="space-y-4 text-left font-sans animate-fade-in">
                            {/* Top Status & Confidence Bar */}
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-900/60 p-3 rounded-xl border border-white/5 shadow-sm">
                              <div className="flex items-center space-x-2.5">
                                <div className="bg-purple-500/15 border border-purple-500/20 p-2 rounded-lg text-purple-400">
                                  <Building className="w-4 h-4" />
                                </div>
                                <div>
                                  <h4 className="text-xs font-bold text-slate-100 uppercase tracking-wide">
                                    AI Company Research Engine
                                  </h4>
                                  <p className="text-[10px] text-slate-450">
                                    Strictly grounded evidence-based corporate analysis
                                  </p>
                                </div>
                              </div>
                              <div className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold font-mono ${confColor}`}>
                                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                                <span>{rp.confidence_score}% Confidence</span>
                              </div>
                            </div>

                            {/* 1. Verified Identity */}
                            <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-2">
                              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center space-x-1">
                                <span>Verified Identity Status</span>
                              </h5>
                              <div className="grid grid-cols-2 gap-3.5 pt-0.5">
                                <div className="flex items-center justify-between p-2 bg-slate-900/30 rounded-lg border border-white/2">
                                  <span className="text-[11px] text-slate-400">Name Match Consistency</span>
                                  {rp.verified_identity.name_match ? (
                                    <span className="inline-flex items-center text-[10px] text-emerald-400 font-bold bg-emerald-500/5 px-1.5 py-0.5 rounded border border-emerald-500/10">
                                      <Check className="w-2.5 h-2.5 mr-0.5" /> Consistent
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center text-[10px] text-amber-400 font-bold bg-amber-500/5 px-1.5 py-0.5 rounded border border-amber-500/10">
                                      <AlertCircle className="w-2.5 h-2.5 mr-0.5" /> Inconsistent
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between p-2 bg-slate-900/30 rounded-lg border border-white/2">
                                  <span className="text-[11px] text-slate-400">Website Relevance Valid</span>
                                  {rp.verified_identity.website_valid ? (
                                    <span className="inline-flex items-center text-[10px] text-emerald-400 font-bold bg-emerald-500/5 px-1.5 py-0.5 rounded border border-emerald-500/10">
                                      <Check className="w-2.5 h-2.5 mr-0.5" /> Verified
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center text-[10px] text-rose-400 font-bold bg-rose-500/5 px-1.5 py-0.5 rounded border border-rose-500/10">
                                      <AlertCircle className="w-2.5 h-2.5 mr-0.5" /> Invalid/Missing
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* 2. Core Business Profile */}
                            <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-3">
                              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                Core Business Information
                              </h5>
                              <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                  <span className="text-[10px] text-slate-500 block">Industry Sectors</span>
                                  <span className="text-slate-200 font-medium">{rp.business_profile.industry || "unknown"}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-500 block">Business Model</span>
                                  <span className="text-slate-200 font-medium">{rp.business_profile.business_model || "unknown"}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-500 block">Location Headquarters</span>
                                  <span className="text-slate-200 font-medium">{rp.business_profile.location || "unknown"}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-500 block">Company Size Signal</span>
                                  <span className="text-slate-200 font-medium">{rp.business_profile.company_size_signals || "unknown"}</span>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-white/5">
                                <span className="text-[10px] text-slate-500 block mb-1">Target Customer Profile</span>
                                <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/50 p-2 rounded border border-white/2">
                                  {rp.business_profile.target_customers || "unknown"}
                                </p>
                              </div>

                              <div className="pt-2">
                                <span className="text-[10px] text-slate-500 block mb-1.5">Products or Services Offering</span>
                                <div className="flex flex-wrap gap-1.5">
                                  {rp.business_profile.products_services?.length > 0 ? (
                                    rp.business_profile.products_services.map((ps: string, idx: number) => (
                                      <span key={idx} className="text-[10px] font-medium text-purple-400 bg-purple-500/10 border border-purple-500/15 px-2 py-0.5 rounded-md">
                                        {ps}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-xs text-slate-500 italic">unknown</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* 3. Website Signal Analysis */}
                            <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-3">
                              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                Observable Website Signal Analysis
                              </h5>
                              <div className="grid grid-cols-2 gap-2.5">
                                {/* Clarity */}
                                <div className="bg-slate-900/40 p-2 rounded-lg border border-white/2 flex flex-col justify-between">
                                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Clarity of Offering</span>
                                  <span className={`text-[11px] font-bold uppercase tracking-wide mt-1 ${rp.website_signals.clarity === "clear" ? "text-emerald-400" : rp.website_signals.clarity === "unclear" ? "text-amber-400" : "text-slate-500"}`}>
                                    {rp.website_signals.clarity}
                                  </span>
                                </div>

                                {/* Digital Maturity */}
                                <div className="bg-slate-900/40 p-2 rounded-lg border border-white/2 flex flex-col justify-between">
                                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Digital Maturity</span>
                                  <span className={`text-[11px] font-bold uppercase tracking-wide mt-1 ${rp.website_signals.digital_maturity === "high" ? "text-emerald-400" : rp.website_signals.digital_maturity === "medium" ? "text-blue-400" : rp.website_signals.digital_maturity === "low" ? "text-amber-400" : "text-slate-500"}`}>
                                    {rp.website_signals.digital_maturity}
                                  </span>
                                </div>

                                {/* Automation */}
                                <div className="bg-slate-900/40 p-2 rounded-lg border border-white/2 flex flex-col justify-between">
                                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Automation Level</span>
                                  <span className={`text-[11px] font-bold uppercase tracking-wide mt-1 ${rp.website_signals.automation_level === "advanced" ? "text-emerald-400" : rp.website_signals.automation_level === "semi" ? "text-blue-400" : rp.website_signals.automation_level === "manual" ? "text-amber-400" : "text-slate-500"}`}>
                                    {rp.website_signals.automation_level}
                                  </span>
                                </div>

                                {/* Sales Model */}
                                <div className="bg-slate-900/40 p-2 rounded-lg border border-white/2 flex flex-col justify-between">
                                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Engagement Model</span>
                                  <span className={`text-[11px] font-bold uppercase tracking-wide mt-1 ${rp.website_signals.sales_model === "self-serve" ? "text-emerald-400" : rp.website_signals.sales_model === "hybrid" ? "text-blue-400" : rp.website_signals.sales_model === "sales-led" ? "text-amber-400" : "text-slate-500"}`}>
                                    {rp.website_signals.sales_model}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* 5. Business Summary */}
                            <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-2">
                              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                Factual Business Summary
                              </h5>
                              <p className="text-xs text-slate-200 leading-relaxed bg-slate-900/35 p-2.5 rounded-lg border border-white/5">
                                {rp.business_summary || "No factual summary is available."}
                              </p>
                              <span className="text-[9px] text-slate-500 italic block leading-tight">
                                * Strictly evidence-grounded: maximum 3-5 lines, contains zero marketing fluff or guess assumptions.
                              </span>
                            </div>

                            {/* 4. Evidence Collection */}
                            <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-2.5">
                              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                Grounded Evidence Logs
                              </h5>
                              <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
                                {rp.evidence && rp.evidence.length > 0 ? (
                                  rp.evidence.map((ev: any, idx: number) => (
                                    <div key={idx} className="bg-slate-900/50 p-2 rounded border border-white/2 text-[11px] space-y-1">
                                      <p className="text-slate-200 leading-normal">{ev.fact}</p>
                                      <div className="flex items-center space-x-2 text-[9px] text-slate-500 font-mono">
                                        <span className="bg-slate-950 px-1.5 py-0.5 rounded border border-white/5">
                                          Type: {ev.evidence_type}
                                        </span>
                                        <span className="bg-slate-950 px-1.5 py-0.5 rounded border border-white/5">
                                          Source: {ev.source}
                                        </span>
                                      </div>
                                    </div>
                                  ))
                                ) : (
                                  <span className="text-xs text-slate-500 italic">No explicit evidence logs recorded.</span>
                                )}
                              </div>
                            </div>

                            {/* 6. Missing Information Detection */}
                            <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-2">
                              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                Missing & Ignored Fields Detection
                              </h5>
                              <div className="flex flex-wrap gap-1.5">
                                {rp.missing_information && rp.missing_information.length > 0 ? (
                                  rp.missing_information.map((m: string, idx: number) => (
                                    <span key={idx} className="text-[9px] font-mono font-medium text-slate-450 bg-slate-900 border border-white/5 px-2 py-0.5 rounded">
                                      {m}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-xs text-slate-500 italic">No missing fields reported.</span>
                                )}
                              </div>
                              <p className="text-[9px] text-slate-500 leading-relaxed">
                                * Information is classified as missing rather than hallucinating services, products, or decision makers without explicit proof.
                              </p>
                            </div>

                            {/* Trigger Re-research option */}
                            <div className="pt-2 flex justify-end">
                              <button
                                onClick={() => triggerResearch(selectedLead.id)}
                                disabled={researchingLeadId !== null}
                                className="inline-flex items-center space-x-1.5 text-slate-400 hover:text-white text-[11px] font-semibold bg-white/3 hover:bg-white/8 py-1 px-2.5 rounded-lg border border-white/5 transition-all"
                              >
                                <RefreshCw className={`w-3 h-3 ${researchingLeadId === selectedLead.id ? "animate-spin" : ""}`} />
                                <span>Re-run Scraper Research</span>
                              </button>
                            </div>
                          </div>
                        );
                      })() : (
                        /* Classic fallback layout for pre-existing lead profiles */
                        <div className="space-y-3.5 text-left animate-fade-in">
                          <div>
                            <h4 className="text-[10px] uppercase tracking-wider text-slate-450 font-bold font-sans">
                              Identified Value Proposition
                            </h4>
                            <p className="text-xs text-slate-200 font-sans mt-1.5 leading-relaxed bg-slate-900/40 rounded-lg p-2.5 border border-white/5">
                              {selectedLead.companyProfile.valueProposition}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-3" id="core-offerings-launches-grid">
                            <div>
                              <h4 className="text-[10px] uppercase tracking-wider text-slate-455 font-bold font-sans">
                                Core Offerings
                              </h4>
                              <ul className="list-disc list-inside text-xs text-slate-300 mt-1.5 space-y-1 pl-0.5 font-sans">
                                {selectedLead.companyProfile.coreOfferings.map((off, oIdx) => (
                                  <li key={oIdx} className="truncate">{off}</li>
                                ))}
                              </ul>
                            </div>

                            <div>
                              <h4 className="text-[10px] uppercase tracking-wider text-slate-455 font-bold font-sans">
                                Recent news / Highlights
                              </h4>
                              <ul className="list-disc list-inside text-xs text-slate-300 mt-1.5 space-y-1 pl-0.5 font-sans">
                                {selectedLead.companyProfile.recentLaunchesOrNews.map((news, nIdx) => (
                                  <li key={nIdx} className="line-clamp-2 leading-relaxed mb-1">{news}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div>
                            <h4 className="text-[10px] uppercase tracking-wider text-slate-455 font-bold font-sans">
                              Target Market Audience
                            </h4>
                            <p className="text-xs text-slate-300 font-sans mt-1">
                              {selectedLead.companyProfile.targetAudience}
                            </p>
                          </div>

                          {/* Upgrade button banner */}
                          <div className="bg-gradient-to-r from-purple-500/10 to-indigo-500/10 border border-purple-500/20 rounded-xl p-3 mt-4 space-y-2">
                            <div className="flex items-center space-x-1.5 text-purple-400">
                              <Sparkles className="w-3.5 h-3.5" />
                              <span className="text-xs font-bold font-sans uppercase tracking-wide">Structured Profile Upgrade Available</span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-normal">
                              Enhance this company profile with our strict, evidence-based AI Research Engine. Extract locations, digital maturity metrics, and verification logs automatically.
                            </p>
                            <button
                              onClick={() => triggerResearch(selectedLead.id)}
                              disabled={researchingLeadId !== null}
                              className="w-full inline-flex items-center justify-center space-x-2 bg-purple-600 hover:bg-purple-550 text-white font-bold text-xs py-1.5 px-3 rounded-lg shadow-md hover:scale-[1.01] transition-all"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${researchingLeadId === selectedLead.id ? "animate-spin text-slate-200" : "text-white"}`} />
                              <span>Upgrade with Research Engine</span>
                            </button>
                          </div>
                        </div>
                      )
                    ) : (
                      /* Tab Content: Signals & Evidence Intelligence */
                      (() => {
                        const sp = selectedLead.companyProfile.signalProfile;
                        
                        return (
                          <div className="space-y-4 text-left font-sans animate-fade-in">
                            {sp ? (
                              <>
                                {/* Signal Confidence Banner */}
                                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-900/60 p-3 rounded-xl border border-white/5 shadow-sm">
                                  <div className="flex items-center space-x-2.5">
                                    <div className="bg-indigo-500/15 border border-indigo-500/20 p-2 rounded-lg text-indigo-400">
                                      <Globe className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <h4 className="text-xs font-bold text-slate-100 uppercase tracking-wide">
                                        Signal & Evidence Intelligence
                                      </h4>
                                      <p className="text-[10px] text-slate-450">
                                        Weak signals transformed into structured evidence
                                      </p>
                                    </div>
                                  </div>
                                  <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full border border-indigo-500/20 text-indigo-400 bg-indigo-500/10 text-[11px] font-bold font-mono">
                                    <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                                    <span>{sp.confidence_score}% Signal Score</span>
                                  </div>
                                </div>

                                {/* 1. Verified Signals Map */}
                                <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-2.5">
                                  <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Verified Signals Map
                                  </h5>
                                  <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                                    {sp.verified_signals && sp.verified_signals.length > 0 ? (
                                      sp.verified_signals.map((vs, idx) => {
                                        const strengthColor = vs.strength === "strong" ? "text-emerald-400 bg-emerald-500/5 border-emerald-500/10" : vs.strength === "medium" ? "text-blue-400 bg-blue-500/5 border-blue-500/10" : "text-amber-400 bg-amber-500/5 border-amber-500/10";
                                        return (
                                          <div key={idx} className="bg-slate-900/40 p-2.5 rounded-lg border border-white/2 space-y-1.5">
                                            <div className="flex items-start justify-between gap-2">
                                              <p className="text-xs text-slate-200 leading-normal font-medium">{vs.signal}</p>
                                              <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border flex-shrink-0 ${strengthColor}`}>
                                                {vs.strength}
                                              </span>
                                            </div>
                                            <div className="text-[9px] text-slate-500 font-mono">
                                              Ref: <span className="text-slate-400">{vs.evidence_reference}</span>
                                            </div>
                                          </div>
                                        );
                                      })
                                    ) : (
                                      <p className="text-xs text-slate-500 italic">No verified signals present.</p>
                                    )}
                                  </div>
                                </div>

                                {/* 2. Deep Business Intelligence variables */}
                                <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-3">
                                  <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Business Intelligence Metrics
                                  </h5>
                                  <div className="grid grid-cols-2 gap-2.5">
                                    {/* Customer Journey */}
                                    <div className="bg-slate-900/40 p-2.5 rounded-lg border border-white/2">
                                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Customer Journey</span>
                                      <span className="text-xs font-semibold text-slate-200 mt-1 block capitalize">
                                        {sp.business_intelligence?.customer_journey || "unknown"}
                                      </span>
                                    </div>

                                    {/* Service Complexity */}
                                    <div className="bg-slate-900/40 p-2.5 rounded-lg border border-white/2">
                                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Service Complexity</span>
                                      <span className="text-xs font-semibold text-slate-200 mt-1 block capitalize">
                                        {sp.business_intelligence?.service_complexity || "unknown"}
                                      </span>
                                    </div>

                                    {/* Sales Dependency */}
                                    <div className="bg-slate-900/40 p-2.5 rounded-lg border border-white/2">
                                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Sales Dependency</span>
                                      <span className="text-xs font-semibold text-slate-200 mt-1 block capitalize">
                                        {sp.business_intelligence?.sales_dependency || "unknown"}
                                      </span>
                                    </div>

                                    {/* Digital Maturity */}
                                    <div className="bg-slate-900/40 p-2.5 rounded-lg border border-white/2">
                                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Digital Maturity</span>
                                      <span className="text-xs font-semibold text-slate-200 mt-1 block capitalize">
                                        {sp.business_intelligence?.digital_maturity || "unknown"}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* 3. Inferred Signals */}
                                <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-2.5">
                                  <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Inferred Operational Signals
                                  </h5>
                                  <div className="space-y-2.5">
                                    {sp.inferred_signals && sp.inferred_signals.length > 0 ? (
                                      sp.inferred_signals.map((is, idx) => (
                                        <div key={idx} className="bg-slate-900/35 p-2.5 rounded-lg border border-white/2 space-y-2">
                                          <div className="flex items-center justify-between">
                                            <p className="text-xs font-semibold text-slate-200 leading-normal">{is.hypothesis}</p>
                                            <span className="text-[10px] font-bold font-mono text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/15">
                                              {is.confidence}% Confidence
                                            </span>
                                          </div>
                                          <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${is.confidence}%` }}></div>
                                          </div>
                                          <p className="text-[10px] text-slate-450">
                                            <span className="font-semibold text-slate-400">Supporting Signal:</span> {is.supporting_signal}
                                          </p>
                                        </div>
                                      ))
                                    ) : (
                                      <p className="text-xs text-slate-500 italic">No inferred signals recorded.</p>
                                    )}
                                  </div>
                                </div>

                                {/* 4. Opportunity Hypotheses */}
                                <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-2.5">
                                  <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Early Opportunity Hypotheses
                                  </h5>
                                  <div className="space-y-2.5">
                                    {sp.opportunity_hypotheses && sp.opportunity_hypotheses.length > 0 ? (
                                      sp.opportunity_hypotheses.map((oh, idx) => (
                                        <div key={idx} className="bg-slate-900/35 p-2.5 rounded-lg border border-white/2 space-y-1.5">
                                          <div className="flex items-start justify-between gap-2">
                                            <p className="text-xs font-bold text-amber-400 leading-normal">{oh.opportunity}</p>
                                            <span className="text-[10px] font-bold font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/15 flex-shrink-0">
                                              {oh.confidence}% Score
                                            </span>
                                          </div>
                                          <p className="text-[11px] text-slate-300 leading-normal">{oh.reason}</p>
                                        </div>
                                      ))
                                    ) : (
                                      <p className="text-xs text-slate-500 italic">No opportunity hypotheses present.</p>
                                    )}
                                  </div>
                                </div>

                                {/* 5. Insight Compression */}
                                <div className="bg-slate-950/40 rounded-xl p-3 border border-white/5 space-y-3">
                                  <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Intelligence Compression Summary
                                  </h5>
                                  <div className="space-y-2.5 text-xs">
                                    <div>
                                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Key Verified Signals</span>
                                      <ul className="list-disc list-inside space-y-1 pl-1 text-slate-300">
                                        {sp.insight_summary?.key_signals?.map((ks, idx) => (
                                          <li key={idx} className="leading-relaxed">{ks}</li>
                                        )) || <li className="text-slate-500 italic">none</li>}
                                      </ul>
                                    </div>

                                    <div className="pt-2 border-t border-white/2">
                                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Key Inferences</span>
                                      <ul className="list-disc list-inside space-y-1 pl-1 text-slate-300">
                                        {sp.insight_summary?.key_inferences?.map((ki, idx) => (
                                          <li key={idx} className="leading-relaxed">{ki}</li>
                                        )) || <li className="text-slate-500 italic">none</li>}
                                      </ul>
                                    </div>

                                    <div className="pt-2 border-t border-white/2">
                                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Top Opportunities</span>
                                      <ul className="list-disc list-inside space-y-1 pl-1 text-amber-400/90">
                                        {sp.insight_summary?.top_opportunities?.map((to, idx) => (
                                          <li key={idx} className="leading-relaxed">{to}</li>
                                        )) || <li className="text-slate-500 italic">none</li>}
                                      </ul>
                                    </div>
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="py-8 text-center space-y-3 bg-slate-900/30 rounded-xl border border-dashed border-white/10 p-4">
                                <Sparkles className="w-8 h-8 text-indigo-400/70 animate-pulse mx-auto" />
                                <div className="space-y-1">
                                  <p className="text-xs font-bold text-white uppercase tracking-wider">Signals Locked</p>
                                  <p className="text-[11px] text-slate-450 max-w-xs mx-auto">
                                    This lead has not been evaluated with the Evidence & Signal Intelligence Engine. Re-run research to generate deep signals.
                                  </p>
                                </div>
                                <button
                                  onClick={() => triggerResearch(selectedLead.id)}
                                  disabled={researchingLeadId !== null}
                                  className="inline-flex items-center space-x-1.5 text-xs text-white bg-indigo-600 hover:bg-indigo-550 font-bold py-1.5 px-3.5 rounded-lg shadow-md hover:scale-[1.01] transition-all"
                                >
                                  <RefreshCw className={`w-3.5 h-3.5 ${researchingLeadId === selectedLead.id ? "animate-spin text-indigo-200" : ""}`} />
                                  <span>Execute Signal Detection</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </div>
                ) : (
                  <div className="py-6 text-center border border-dashed border-white/10 rounded-lg p-4 bg-white/2" id="prompt-research">
                    <p className="text-xs text-slate-400 font-sans mb-3">
                      No business intelligence indexed for {selectedLead.companyName} yet.
                    </p>
                    <button
                      onClick={() => triggerResearch(selectedLead.id)}
                      disabled={researchingLeadId !== null}
                      className="inline-flex items-center space-x-2 bg-purple-600 hover:bg-purple-550 text-white font-semibold text-xs py-1.5 px-3 rounded-lg shadow-lg shadow-purple-500/25 transition-all border border-purple-500/30 font-sans"
                      id={`btn-trigger-research-${selectedLead.id}`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-white" />
                      <span>{researchingLeadId === selectedLead.id ? "Analyzing web..." : "Trigger AI Web Research"}</span>
                    </button>
                  </div>
                )}

                {/* Draft Outbox Section */}
                <div className="border-t border-white/10 pt-4" id="section-draft-outreach">
                  <h3 className="text-xs font-semibold tracking-tight text-white font-sans mb-3">
                    Outreach Sequence Editor (Step 1)
                  </h3>

                  {selectedLead.outreachDrafts?.[draftStepId] ? (
                    <div className="space-y-3.5" id="draft-editing-box">
                      {/* Subject Field */}
                      <div>
                        <label className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase font-sans">Subject Line</label>
                        <input
                           type="text"
                           value={editedSubject}
                           onChange={(e) => setEditedSubject(e.target.value)}
                           className="w-full mt-1.5 border border-white/10 px-3 py-2 rounded-lg text-xs font-semibold font-sans text-white bg-slate-900/40 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                           id="input-draft-subject"
                        />
                      </div>

                      {/* Body area */}
                      <div>
                        <label className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase font-sans">Email Body</label>
                        <textarea
                          rows={7}
                          value={editedBody}
                          onChange={(e) => setEditedBody(e.target.value)}
                          className="w-full mt-1.5 border border-white/10 p-3 rounded-lg text-xs leading-relaxed text-slate-200 bg-slate-900/40 font-sans focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                          id="textarea-draft-body"
                        />
                      </div>

                      {/* AI Quality evaluation from Gemini */}
                      {selectedLead.outreachDrafts[draftStepId].scoreExplanation && (
                        <div className="bg-white/5 rounded-xl p-3 border border-white/10" id="ai-evaluation-panel">
                          <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-200 font-sans">
                            <Sparkles className="w-4 h-4 text-amber-400" />
                            <span>Outreach Quality Score: High Deliverability</span>
                          </div>
                          <p className="text-[11px] text-slate-400 font-sans mt-1 leading-relaxed">
                            {selectedLead.outreachDrafts[draftStepId].scoreExplanation}
                          </p>
                        </div>
                      )}

                      {/* AI Personalization RAG Pipeline Debug Logs */}
                      {selectedLead.outreachDrafts[draftStepId].ragDebug && (
                        <div className="bg-slate-950/60 rounded-xl p-3 border border-blue-500/10 space-y-2 text-left" id="ai-rag-debug-panel">
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-200 font-sans pb-1.5 border-b border-white/5">
                            <span className="flex items-center space-x-1.5 text-blue-400">
                              <Database className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                              <span>AI Personalization RAG Audit</span>
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              TOKENS: {selectedLead.outreachDrafts[draftStepId].ragDebug.tokensUsed || "~3400"}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[10px] font-sans pb-1">
                            <div className="bg-white/5 p-2 rounded">
                              <p className="text-slate-450 uppercase font-bold tracking-wider">ICP Alignment Match</p>
                              <p className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                                {selectedLead.outreachDrafts[draftStepId].ragDebug.icpMatchScore}%
                              </p>
                            </div>
                            <div className="bg-white/5 p-2 rounded">
                              <p className="text-slate-450 uppercase font-bold tracking-wider">Service Solution Alignment</p>
                              <p className="text-xs font-mono font-bold text-sky-400 mt-0.5">
                                {selectedLead.outreachDrafts[draftStepId].ragDebug.alignmentScore}%
                              </p>
                            </div>
                          </div>

                          {Array.isArray(selectedLead.outreachDrafts[draftStepId].ragDebug.painPointsDetected) && selectedLead.outreachDrafts[draftStepId].ragDebug.painPointsDetected.length > 0 && (
                            <div className="space-y-1 text-[10px] font-sans">
                              <p className="text-slate-450 font-bold uppercase tracking-wider">Identified Pain Points</p>
                              <ul className="list-disc list-inside space-y-0.5 text-slate-300">
                                {selectedLead.outreachDrafts[draftStepId].ragDebug.painPointsDetected.map((p, i) => (
                                  <li key={i} className="truncate" title={p}>{p}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {selectedLead.outreachDrafts[draftStepId].ragDebug.selectedServiceMatch && (
                            <div className="space-y-1 text-[10px] font-sans">
                              <p className="text-slate-450 font-bold uppercase tracking-wider">Matched Service Capability</p>
                              <p className="text-slate-300 bg-white/5 px-2 py-1 rounded leading-relaxed border border-white/5">
                                {selectedLead.outreachDrafts[draftStepId].ragDebug.selectedServiceMatch}
                              </p>
                            </div>
                          )}

                          {Array.isArray(selectedLead.outreachDrafts[draftStepId].ragDebug.retrievedChunks) && selectedLead.outreachDrafts[draftStepId].ragDebug.retrievedChunks.length > 0 && (
                            <div className="space-y-1 text-[10px] font-sans">
                              <p className="text-slate-450 font-bold uppercase tracking-wider">Retrieved Source Documents (Chunks)</p>
                              <div className="max-h-24 overflow-y-auto space-y-1 font-mono text-[9px] text-slate-400 bg-black/40 p-2 rounded border border-white/5 leading-relaxed">
                                {selectedLead.outreachDrafts[draftStepId].ragDebug.retrievedChunks.map((chunk, idx) => (
                                  <p key={idx} className="border-b border-white/5 pb-1 last:border-0 last:pb-0">
                                    [{idx + 1}] {chunk}
                                  </p>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* CTA Panel */}
                      <div className="flex items-center justify-between pt-3 border-t border-white/5" id="draft-call-actions">
                        <button
                          onClick={() => handleSaveDraft(selectedLead.id, !selectedLead.outreachDrafts?.[draftStepId]?.approved)}
                          className={`inline-flex items-center space-x-1.5 font-semibold text-xs px-3.5 py-1.5 rounded-lg border transition-all duration-150 ${
                            selectedLead.outreachDrafts[draftStepId].approved
                              ? "bg-emerald-500/20 border-emerald-500/30 text-emerald-400"
                              : "bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10"
                          }`}
                          id="btn-approve-toggle"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{selectedLead.outreachDrafts[draftStepId].approved ? "Approved OK" : "Approve Copy"}</span>
                        </button>

                        <button
                          onClick={() => executeSend(selectedLead.id)}
                          disabled={sendingLeadId !== null}
                          className="inline-flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-550 text-white font-semibold text-xs px-4 py-1.5 rounded-lg border border-blue-500/30 shadow-lg shadow-blue-500/20 transition-all duration-150 disabled:opacity-50"
                          id="btn-simulate-send"
                        >
                          {sendingLeadId ? (
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>Send Outreach</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-8 text-center border border-white/10 rounded-lg p-4 bg-white/2" id="prompt-generate-draft">
                      <p className="text-xs text-slate-400 font-sans mb-3">
                        {selectedLead.companyProfile 
                          ? "Outreach drafts have not been constructed for this lead yet." 
                          : "Run diagnostics research first to unblock personalization draft engine."}
                      </p>
                      <button
                        onClick={() => triggerDrafting(selectedLead.id)}
                        disabled={!selectedLead.companyProfile || draftingLeadId !== null}
                        className="inline-flex items-center space-x-1.5 bg-amber-600/20 disabled:opacity-40 border border-amber-500/20 text-amber-300 font-semibold text-xs py-1.5 px-3.5 rounded-lg hover:bg-amber-500/30 shadow-sm"
                        id={`btn-inline-draft-${selectedLead.id}`}
                      >
                        <FileText className="w-3.5 h-3.5 text-amber-400" />
                        <span>{draftingLeadId === selectedLead.id ? "Composing..." : "Draft with Gemini"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-panel bg-white/5 border-white/10 shadow-lg p-12 text-center text-slate-400 flex flex-col items-center justify-center space-y-3.5 h-[260px] lg:h-[400px]" id="no-lead-selected">
              <FileSpreadsheet className="w-10 h-10 text-slate-500" />
              <p className="text-sm font-semibold text-slate-200 font-sans">No Lead Selected</p>
              <p className="text-xs text-slate-400 font-sans leading-relaxed">
                Select a lead card from the left-hand column list to preview intelligence parameters, see relative sent times, or compose customized drafts.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* IMPORT LEAD CSV TEXT MODAL POPUP */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 transition duration-300" id="modal-container">
          <div className="glass-panel bg-slate-900 border border-white/15 max-w-2xl w-full shadow-2xl overflow-hidden animate-fade-in rounded-xl" id="import-modal">
            {/* Header */}
            <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/2" id="modal-header">
              <div>
                <h3 className="text-base font-bold text-white font-sans flex items-center space-x-2">
                  <FileSpreadsheet className="w-5 h-5 text-blue-400" />
                  <span>Import Prospect Leads</span>
                </h3>
                <p className="text-xs text-slate-400 font-sans mt-1">
                  Upload an Excel (.xlsx / .xls) or CSV file with automatic header mapping alignment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowImportModal(false);
                  handleClearSelectedFile();
                }}
                className="text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 p-1.5 rounded-full text-xs cursor-pointer transition"
                id="modal-close-header"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Methods Tab */}
            <div className="flex border-b border-white/5 bg-slate-950/30 p-1" id="import-tabs">
              <button
                type="button"
                onClick={() => setImportMethod("file")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  importMethod === "file" 
                    ? "bg-slate-800 text-white shadow-sm" 
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Direct File Upload (Excel & CSV)
              </button>
              <button
                type="button"
                onClick={() => setImportMethod("text")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  importMethod === "text" 
                    ? "bg-slate-800 text-white shadow-sm" 
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Copy & Paste Text (CSV Layout)
              </button>
            </div>

            {/* Error Message */}
            {fileParseError && (
              <div className="px-5 pt-4">
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg p-3 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{fileParseError}</span>
                </div>
              </div>
            )}

            {importMethod === "file" ? (
              <div className="p-5 space-y-5" id="file-import-container">
                {!selectedFile ? (
                  /* DRAG ZONE TRIGGER */
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => document.getElementById("file-uploader-direct")?.click()}
                    className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-150 flex flex-col items-center justify-center space-y-4 ${
                      isDragging 
                        ? "border-blue-500 bg-blue-500/5 shadow-inner" 
                        : "border-white/15 hover:border-white/30 hover:bg-white/2"
                    }`}
                    id="dropzone-area"
                  >
                    <input
                      type="file"
                      accept=".csv, .xlsx, .xls"
                      className="hidden"
                      id="file-uploader-direct"
                      onChange={handleFileChange}
                    />
                    
                    <div className="p-4 bg-white/5 rounded-full border border-white/10 text-blue-400">
                      <Upload className="w-8 h-8 animate-bounce" />
                    </div>

                    <div className="space-y-1">
                      <p className="text-sm font-bold text-white">
                        Drag & Drop your file here
                      </p>
                      <p className="text-xs text-slate-400">
                        Supports Excel formatted <code className="text-slate-200 font-mono">.xlsx</code>, <code className="text-slate-200 font-mono">.xls</code>, or standard <code className="text-slate-205 font-mono">.csv</code> files
                      </p>
                    </div>

                    <button
                      type="button"
                      className="bg-blue-600 hover:bg-blue-550 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow transition"
                    >
                      Browse Documents
                    </button>
                  </div>
                ) : (
                  /* FILE PREVIEW & COLUMN MAPPER */
                  <form onSubmit={handleFileImportSubmit} className="space-y-4" id="file-mapper-form">
                    
                    {/* Top Row with Back Button */}
                    <div className="flex items-center justify-between px-1 mb-2" id="file-mapper-navigation">
                      <button
                        type="button"
                        onClick={handleClearSelectedFile}
                        className="inline-flex items-center space-x-1.5 text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors"
                        id="btn-back-to-drag-zone"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>← Back to Upload</span>
                      </button>
                      <span className="text-[10px] text-slate-500 font-mono tracking-wider font-bold">
                        STEP 2: FIELDS MAPPING
                      </span>
                    </div>

                    {/* Scrollable mapper fields container */}
                    <div className="max-h-[46vh] overflow-y-auto pr-1.5 space-y-4 border-t border-b border-white/5 py-3" id="file-mapper-scroller-body">
                      
                      {/* File Header Details */}
                      <div className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                          <div>
                            <p className="text-xs font-bold text-white max-w-[280px] sm:max-w-md truncate">{selectedFile.name}</p>
                            <p className="text-[10px] text-slate-400">
                              {(selectedFile.size / 1024).toFixed(1)} KB • Found{" "}
                              <span className="text-emerald-400 font-mono font-bold">
                                {parsedRows.length}
                              </span>{" "}
                              rows ready
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearSelectedFile}
                          className="text-slate-450 hover:text-white hover:bg-white/10 px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider transition-colors"
                        >
                          Change File
                        </button>
                      </div>

                      {isProcessingFile ? (
                        <div className="flex items-center justify-center space-x-2 py-12 text-slate-400 text-xs">
                          <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
                          <span>Processing and scanning rows...</span>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          
                          {/* 🤖 AI INPUT INTELLIGENCE ENGINE AUDIT SECTION */}
                          <div className="bg-slate-950/65 border border-white/5 rounded-xl p-4 space-y-4 overflow-hidden shadow-inner">
                            {inputAnalysis === null && !isAnalyzingInput ? (
                              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                <div className="space-y-1 text-left">
                                  <div className="flex items-center space-x-2">
                                    <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
                                    <span className="text-xs font-bold text-slate-200 tracking-wide uppercase font-sans">
                                      AI Input Intelligence Engine
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-455 leading-relaxed max-w-md">
                                    Audit your dataset structural design and detect quality issues before importing. Align mappings and verify research readiness automatically.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => runInputIntelligence(fileHeaders, parsedRows)}
                                  className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs py-2 px-3.5 rounded-lg shadow-lg shadow-blue-500/10 border border-blue-400/20 hover:scale-[1.02] transition-all cursor-pointer"
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                  <span>Evaluate with AI Engine</span>
                                </button>
                              </div>
                            ) : isAnalyzingInput ? (
                              <div className="flex flex-col items-center justify-center py-6 space-y-3.5 text-center">
                                <div className="relative">
                                  <RefreshCw className="w-8 h-8 animate-spin text-blue-400" />
                                  <Sparkles className="w-3.5 h-3.5 text-amber-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                                </div>
                                <div className="space-y-1">
                                  <p className="text-xs font-bold text-white tracking-wide">
                                    Activating Input Intelligence Engine...
                                  </p>
                                  <p className="text-[10px] text-slate-450 animate-pulse">
                                    Analyzing column headers, computing completeness, and verifying quality benchmarks
                                  </p>
                                </div>
                              </div>
                            ) : (
                              /* 🤖 DETAILED AUDIT DASHBOARD REPORT */
                              <div className="space-y-4 animate-fade-in text-left">
                                {/* Header / Stats Overview */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-white/5">
                                  <div className="flex items-center space-x-2">
                                    <div className="bg-blue-500/10 border border-blue-500/20 text-blue-400 p-1.5 rounded-lg">
                                      <Sparkles className="w-4 h-4 text-blue-400" />
                                    </div>
                                    <div>
                                      <h5 className="text-xs font-bold text-white uppercase tracking-wider font-sans">
                                        Dataset Audit Report
                                      </h5>
                                      <p className="text-[10px] text-slate-400">
                                        Scan complete • Checked <span className="text-blue-400 font-mono font-bold">{inputAnalysis.dataset_summary?.total_rows || 0}</span> data rows
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap gap-2">
                                    {/* Confidence Pill */}
                                    <div className="inline-flex items-center space-x-1 bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
                                      <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></div>
                                      <span className="text-[10px] font-mono text-slate-300 font-bold">
                                        {inputAnalysis.confidence || 95}% AI Confidence
                                      </span>
                                    </div>

                                    {/* Research Ready Status */}
                                    {inputAnalysis.research_ready ? (
                                      <div className="inline-flex items-center space-x-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">
                                        <Check className="w-3 h-3" />
                                        <span className="text-[10px] font-bold tracking-wide">
                                          Research Ready
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="inline-flex items-center space-x-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">
                                        <AlertCircle className="w-3 h-3" />
                                        <span className="text-[10px] font-bold tracking-wide">
                                          Incomplete Identifiers
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Bento Grid Stats */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                  {/* Total Rows Box */}
                                  <div className="bg-white/2 border border-white/5 rounded-xl px-3 py-2.5">
                                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                                      Total Rows
                                    </p>
                                    <p className="text-base font-bold text-slate-100 font-mono mt-0.5">
                                      {inputAnalysis.dataset_summary?.total_rows || 0}
                                    </p>
                                  </div>

                                  {/* Valid Rows Box */}
                                  <div className="bg-emerald-500/5 border border-emerald-500/5 rounded-xl px-3 py-2.5">
                                    <p className="text-[9px] font-bold text-emerald-500/75 uppercase tracking-widest">
                                      Valid Rows
                                    </p>
                                    <p className="text-base font-bold text-emerald-400 font-mono mt-0.5">
                                      {inputAnalysis.dataset_summary?.valid_rows || 0}
                                    </p>
                                  </div>

                                  {/* Completeness score Box */}
                                  <div className="bg-white/2 border border-white/5 rounded-xl px-3 py-2.5">
                                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                                      Completeness
                                    </p>
                                    <div className="flex items-center space-x-2 mt-0.5">
                                      <p className="text-base font-bold text-blue-400 font-mono">
                                        {inputAnalysis.data_quality?.completeness_score || 0}%
                                      </p>
                                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                          className="h-full bg-blue-500 rounded-full"
                                          style={{ width: `${inputAnalysis.data_quality?.completeness_score || 0}%` }}
                                        ></div>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Duplicates Box */}
                                  <div className="bg-white/2 border border-white/5 rounded-xl px-3 py-2.5">
                                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                                      Duplicates Merged
                                    </p>
                                    <p className="text-base font-bold text-amber-400 font-mono mt-0.5">
                                      {inputAnalysis.dataset_summary?.duplicate_columns_detected?.length || 0}
                                    </p>
                                  </div>
                                </div>

                                {/* Duplicates warning pill if found */}
                                {inputAnalysis.dataset_summary?.duplicate_columns_detected?.length > 0 && (
                                  <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg p-2.5 text-[10px] flex items-start space-x-2">
                                    <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                                    <div>
                                      <span className="font-bold">Duplicate columns consolidated:</span>{" "}
                                      {inputAnalysis.dataset_summary.duplicate_columns_detected.join(", ")}. Mapped values mapped to standard fields successfully.
                                    </div>
                                  </div>
                                )}

                                {/* Standard Alignment Schema Table */}
                                <div className="space-y-1.5">
                                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                    Standard outreach fields normalization
                                  </p>
                                  <div className="grid grid-cols-2 gap-2 bg-slate-900/50 p-2.5 rounded-lg border border-white/5">
                                    {Object.entries(inputAnalysis.normalized_schema || {}).map(([stdKey, rawVal]) => (
                                      <div key={stdKey} className="flex items-center justify-between py-1 px-1.5 hover:bg-white/2 rounded">
                                        <span className="text-[10px] font-mono font-medium text-slate-400">
                                          {stdKey}
                                        </span>
                                        <span className={`text-[10px] font-semibold truncate max-w-[130px] ${rawVal ? "text-blue-400 font-mono" : "text-slate-600 italic"}`}>
                                          {rawVal ? String(rawVal) : "Not found"}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Missing Global Enrichment fields */}
                                {inputAnalysis.data_quality?.missing_fields_global?.length > 0 && (
                                  <div className="space-y-1.5">
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                      Ignored/Missing Enrichment Fields (Global)
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {inputAnalysis.data_quality.missing_fields_global.map((f: string) => (
                                        <span key={f} className="text-[9px] font-mono px-2 py-0.5 bg-slate-900 border border-white/5 text-slate-450 rounded-md">
                                          {f}
                                        </span>
                                      ))}
                                    </div>
                                    <p className="text-[9px] text-slate-500 leading-tight">
                                      * Note: The Input Intelligence Engine obeys strict rules — no guessing, no research, and no business insights are populated during normalization.
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Column Mapper Selector Fields */}
                          <div className="space-y-3">
                            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-left">
                              Match columns to target fields
                            </h4>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-slate-950/45 p-4 rounded-xl border border-white/5">
                              {/* Target Name */}
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block text-left">Prospect Full Name</label>
                                <select
                                  value={headerMapping.name}
                                  onChange={(e) => setHeaderMapping(prev => ({ ...prev, name: e.target.value }))}
                                  className="w-full mt-1.5 bg-slate-900 border border-white/10 rounded-lg text-xs p-2 text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  <option value="">-- Ignore / Not Present --</option>
                                  {fileHeaders.map(h => (
                                    <option key={h} value={h}>{h}</option>
                                  ))}
                                </select>
                              </div>

                              {/* Target Email (Required) */}
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block text-left">Email Address (Primary)</label>
                                <select
                                  value={headerMapping.email}
                                  onChange={(e) => setHeaderMapping(prev => ({ ...prev, email: e.target.value }))}
                                  className="w-full mt-1.5 bg-slate-900 border border-white/10 rounded-lg text-xs p-2 text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  <option value="">-- Ignore / Not Present --</option>
                                  {fileHeaders.map(h => (
                                    <option key={h} value={h}>{h}</option>
                                  ))}
                                </select>
                              </div>

                              {/* Target Company Name */}
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block text-left">Company Name</label>
                                <select
                                  value={headerMapping.companyName}
                                  onChange={(e) => setHeaderMapping(prev => ({ ...prev, companyName: e.target.value }))}
                                  className="w-full mt-1.5 bg-slate-900 border border-white/10 rounded-lg text-xs p-2 text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  <option value="">-- Ignore / Not Present --</option>
                                  {fileHeaders.map(h => (
                                    <option key={h} value={h}>{h}</option>
                                  ))}
                                </select>
                              </div>

                              {/* Target Website */}
                              <div>
                                <label className="text-[10px] font-bold text-slate-400 uppercase block text-left">Company Website</label>
                                <select
                                  value={headerMapping.website}
                                  onChange={(e) => setHeaderMapping(prev => ({ ...prev, website: e.target.value }))}
                                  className="w-full mt-1.5 bg-slate-900 border border-white/10 rounded-lg text-xs p-2 text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  <option value="">-- Ignore / Not Present --</option>
                                  {fileHeaders.map(h => (
                                    <option key={h} value={h}>{h}</option>
                                  ))}
                                </select>
                              </div>

                              {/* Target Job Title / Role */}
                              <div className="sm:col-span-2">
                                <label className="text-[10px] font-bold text-slate-400 uppercase block text-left">Job Title / Corporate Role</label>
                                <select
                                  value={headerMapping.role}
                                  onChange={(e) => setHeaderMapping(prev => ({ ...prev, role: e.target.value }))}
                                  className="w-full mt-1.5 bg-slate-900 border border-white/10 rounded-lg text-xs p-2 text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  <option value="">-- Ignore / Not Present --</option>
                                  {fileHeaders.map(h => (
                                    <option key={h} value={h}>{h}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>

                          {/* Interactive Sheet Preview Section */}
                          {parsedRows.length > 0 && (
                            <div className="space-y-1.5">
                              <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest text-left">
                                Data Preview (First 3 Records)
                              </h4>
                              <div className="overflow-x-auto border border-white/5 rounded-lg bg-slate-950/20">
                                <table className="min-w-full divide-y divide-white/5 text-[11px] text-slate-300">
                                  <thead>
                                    <tr className="bg-white/2 text-slate-400 font-semibold text-left">
                                      {fileHeaders.map((hdr) => {
                                        const isMapped = Object.values(headerMapping).includes(hdr);
                                        return (
                                          <th key={hdr} className={`px-2.5 py-1.5 truncate max-w-[125px] ${isMapped ? "text-blue-400 border-b border-b-blue-500/30 font-bold" : ""}`}>
                                            {hdr}
                                          </th>
                                        );
                                      })}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {parsedRows.slice(0, 3).map((row, rowIdx) => (
                                      <tr key={rowIdx} className="divide-x divide-white/5">
                                        {fileHeaders.map((_, colIdx) => (
                                          <td key={colIdx} className="px-2.5 py-1 text-slate-400 truncate max-w-[125px]">
                                            {row[colIdx] !== undefined ? String(row[colIdx]) : ""}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Footer Submit Buttons */}
                    <div className="flex items-center justify-between border-t border-white/10 pt-4" id="modal-footer-row">
                      <button
                        type="button"
                        onClick={handleClearSelectedFile}
                        className="inline-flex items-center space-x-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-semibold text-xs px-3.5 py-2 rounded-lg transition-colors"
                        id="btn-back-footer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back</span>
                      </button>

                      <div className="flex space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowImportModal(false);
                            handleClearSelectedFile();
                          }}
                          className="bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 font-semibold text-xs px-4 py-2 rounded-lg transition-colors"
                        >
                          Cancel
                        </button>

                        <button
                          type="submit"
                          disabled={parsedRows.length === 0 || isProcessingFile}
                          className="bg-blue-600 hover:bg-blue-550 text-white font-semibold text-xs px-5 py-2.5 rounded-lg shadow-lg shadow-blue-500/20 border border-blue-500/30 transition disabled:opacity-40"
                        >
                          Directly Import {parsedRows.length} Leads
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              /* COPIED MANUAL TEXT AREA IMPORT FALLBACK */
              <form onSubmit={handleCSVImport} className="p-5 space-y-4" id="csv-import-form">
                <div>
                  <label className="text-[11px] font-semibold text-slate-350 uppercase font-sans">Prospect Rows (One per line)</label>
                  <textarea
                    rows={8}
                    placeholder="name,email,companyName,website,role&#10;Alice Smith,alice@acmegroup.com,Acme Group,acmegroup.com,VP of Procurement&#10;Bob Rogers,bob@vancetech.io,Vance Tech,vancetech.io,Operations Director"
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="w-full mt-1.5 border border-white/10 p-3 rounded-xl text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 bg-slate-950/50"
                    id="csv-text-editor"
                  />
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-4" id="text-footer-row">
                  <button
                    type="button"
                    onClick={() => setShowImportModal(false)}
                    className="bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-semibold text-xs px-4 py-2.5 rounded-lg transition-colors"
                    id="btn-cancel-import"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-550 text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-lg shadow-blue-500/20 border border-blue-500/30 transition-colors"
                    id="btn-submit-csv"
                  >
                    Perform Bulk Parse
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
