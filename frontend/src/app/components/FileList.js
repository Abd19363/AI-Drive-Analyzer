"use client";

import { useState } from "react";
import {
  FileText,
  ShieldAlert,
  ShieldCheck,
  Clock,
  Database,
  ExternalLink,
  RefreshCw,
  Check,
  Search,
  CheckCircle2,
  X,
  FileSpreadsheet,
  File,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Loader2,
  FolderPlus,
  HardDrive,
  History,
  Mail,
} from "lucide-react";

export default function FileList({
  files = [],
  historyFiles = [],
  historyAccounts = [],
  googleEmail = "",
  isLoading,
  isLoadingHistory = false,
  isReloading,
  driveError,
  isConnected,
  onReconnect,
  onReloadFiles,
  onRefreshHistory,
  onFetchFolderChildren,
  onOpenGooglePicker,
  isPickingFiles,
  selectedFileIds = [],
  onToggleSelectFile,
  onSelectAll,
  onClearSelection,
  compact = false,
  isDisconnecting = false,
}) {
  const [searchFilter, setSearchFilter] = useState("");
  const [activeTab, setActiveTab] = useState("all"); // "all", "folders", "docs", "sheets", "pdfs", "history"
  const [historyAccountFilter, setHistoryAccountFilter] = useState("all");
  const [expandedFolderIds, setExpandedFolderIds] = useState(new Set());
  const [loadingFolderIds, setLoadingFolderIds] = useState(new Set());

  const isFolder = (file) =>
    Boolean(
      file.is_folder ||
      file.mime_type === "application/vnd.google-apps.folder" ||
      file.mimeType === "application/vnd.google-apps.folder"
    );

  const getChildrenOf = (parentId) => {
    return files.filter((f) => f.parent_id === parentId);
  };

  const handleToggleFolder = async (folderId) => {
    const isExpanding = !expandedFolderIds.has(folderId);
    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });

    if (isExpanding) {
      const hasChildren = files.some((f) => f.parent_id === folderId);
      if (!hasChildren && onFetchFolderChildren) {
        setLoadingFolderIds((prev) => new Set(prev).add(folderId));
        try {
          await onFetchFolderChildren(folderId);
        } finally {
          setLoadingFolderIds((prev) => {
            const next = new Set(prev);
            next.delete(folderId);
            return next;
          });
        }
      }
    }
  };

  if (isLoading) {
    return (
      <div className={`bg-white border border-slate-200/80 rounded-2xl ${compact ? "p-3" : "p-5"} shadow-xs`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-heading text-sm font-bold text-slate-900">Drive Catalog</h3>
          <span className="text-[10px] font-medium text-slate-400 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-full">
            Loading...
          </span>
        </div>
        <div className="flex items-center gap-2.5 text-slate-500 text-xs py-8 justify-center">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          Fetching catalog...
        </div>
      </div>
    );
  }

  if (driveError) {
    return (
      <div className={`bg-white border border-amber-300 rounded-2xl ${compact ? "p-3" : "p-5"} shadow-xs`}>
        <div className="flex items-center gap-2 text-amber-700 mb-2">
          <ShieldAlert size={18} className="flex-shrink-0 text-amber-600" />
          <h3 className="font-heading text-sm font-bold text-slate-900">Drive Permission Required</h3>
        </div>
        <p className="text-xs text-slate-600 mb-3 leading-relaxed">
          {driveError.message}
        </p>
        <div className="p-3 mb-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-slate-700 space-y-1">
          <p className="font-semibold text-amber-900">⚠️ Secure Per-File Access:</p>
          <p className="text-[11px] text-slate-600">
            This application uses Google&apos;s verified <code className="text-amber-900 font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-amber-200">drive.file</code> scope with Google Picker. Please reconnect and select your documents.
          </p>
        </div>
        <button
          onClick={onReconnect}
          className="btn-primary w-full justify-center text-xs py-2"
        >
          <RefreshCw size={13} /> Reconnect with Drive Access
        </button>
      </div>
    );
  }

  // Filter by category tab
  const categoryFiltered = files.filter((f) => {
    const isF = isFolder(f);
    if (activeTab === "folders") {
      return isF;
    }
    if (activeTab === "docs") {
      if (isF) return false;
      const name = (f.name || "").toLowerCase();
      const mime = (f.mime_type || f.mimeType || "").toLowerCase();
      return (
        mime.includes("document") ||
        mime.includes("word") ||
        mime.includes("text") ||
        name.endsWith(".docx") ||
        name.endsWith(".doc") ||
        name.endsWith(".txt")
      );
    }
    if (activeTab === "sheets") {
      if (isF) return false;
      const name = (f.name || "").toLowerCase();
      const mime = (f.mime_type || f.mimeType || "").toLowerCase();
      return (
        mime.includes("spreadsheet") ||
        mime.includes("excel") ||
        mime.includes("csv") ||
        name.endsWith(".xlsx") ||
        name.endsWith(".xls") ||
        name.endsWith(".csv")
      );
    }
    if (activeTab === "pdfs") {
      if (isF) return false;
      const name = (f.name || "").toLowerCase();
      const mime = (f.mime_type || f.mimeType || "").toLowerCase();
      return mime.includes("pdf") || name.endsWith(".pdf");
    }
    if (activeTab === "all") {
      return !isF; // All Files tab displays all documents & data files directly
    }
    return true;
  });

  const isHistoryTab = activeTab === "history";

  // Search filter
  const isSearching = Boolean(searchFilter.trim());
  const normalizedSearch = searchFilter.toLowerCase().trim();
  const searchMatchedFiles = categoryFiltered.filter((f) =>
    (f.name || "").toLowerCase().includes(normalizedSearch) ||
    (f.google_email || "").toLowerCase().includes(normalizedSearch)
  );

  // History filtering (by previous account email + search)
  const effectiveHistoryAccount =
    historyAccountFilter !== "all" && historyAccounts.includes(historyAccountFilter)
      ? historyAccountFilter
      : "all";

  const filteredHistoryFiles = historyFiles.filter((f) => {
    if (effectiveHistoryAccount !== "all" && f.google_email !== effectiveHistoryAccount) {
      return false;
    }
    if (normalizedSearch) {
      return (
        (f.name || "").toLowerCase().includes(normalizedSearch) ||
        (f.google_email || "").toLowerCase().includes(normalizedSearch)
      );
    }
    return true;
  });

  // Group into hierarchical roots when viewing folders, or flat list for file categories
  const allFolderIds = new Set(files.filter(isFolder).map((f) => f.id));
  const rootDisplayItems = isSearching
    ? searchMatchedFiles
    : activeTab === "folders"
    ? categoryFiltered.filter((f) => isFolder(f) && (!f.parent_id || !allFolderIds.has(f.parent_id)))
    : categoryFiltered;

  const tabCount = isHistoryTab
    ? filteredHistoryFiles.length
    : isSearching
    ? searchMatchedFiles.length
    : activeTab === "folders"
    ? categoryFiltered.length
    : rootDisplayItems.length;

  const getTabCountLabel = () => {
    if (isHistoryTab) {
      return `${tabCount} in history`;
    }
    const labels = {
      all: ["file", "files"],
      folders: ["folder", "folders"],
      docs: ["doc", "docs"],
      sheets: ["sheet", "sheets"],
      pdfs: ["PDF", "PDFs"],
    };
    const [singular, plural] = labels[activeTab] || ["file", "files"];
    return `${tabCount} ${tabCount === 1 ? singular : plural} loaded`;
  };

  const allFilteredSelected =
    rootDisplayItems.length > 0 &&
    rootDisplayItems.every((f) => selectedFileIds.includes(f.id));

  const filterTabs = [
    { key: "all", label: "All Files" },
    { key: "folders", label: "Folders" },
    { key: "docs", label: "Docs" },
    { key: "sheets", label: "Sheets" },
    { key: "pdfs", label: "PDFs" },
    { key: "history", label: "History", count: historyFiles.length },
  ];

  const renderFilterTab = (tab) => {
    const isActive = activeTab === tab.key;
    return (
      <button
        key={tab.key}
        type="button"
        onClick={() => {
          setActiveTab(tab.key);
          if (tab.key === "history" && onRefreshHistory) {
            onRefreshHistory();
          }
        }}
        className={`inline-flex items-center gap-1 font-medium rounded-lg transition-all flex-shrink-0 cursor-pointer ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
        } ${
          isActive
            ? tab.key === "history"
              ? "bg-indigo-50 text-indigo-800 font-semibold shadow-2xs border border-indigo-200/80"
              : "bg-slate-100 text-slate-900 font-semibold shadow-2xs border border-slate-200/60"
            : "text-slate-400 hover:text-slate-700 hover:bg-slate-50"
        }`}
      >
        {tab.key === "history" && <History size={11} />}
        <span>{tab.label}</span>
        {typeof tab.count === "number" && tab.count > 0 && (
          <span
            className={`text-[9px] px-1.5 py-0.2 rounded-full font-semibold ${
              isActive
                ? "bg-indigo-100 text-indigo-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {tab.count}
          </span>
        )}
      </button>
    );
  };

  const getFileIcon = (file, isExpanded = false) => {
    if (isFolder(file)) {
      return isExpanded ? (
        <FolderOpen size={14} className="text-amber-600 fill-amber-500/20" />
      ) : (
        <Folder size={14} className="text-amber-500 fill-amber-500/20" />
      );
    }
    const name = (file.name || "").toLowerCase();
    const mime = (file.mime_type || file.mimeType || "").toLowerCase();
    if (mime.includes("spreadsheet") || name.endsWith(".xlsx") || name.endsWith(".csv")) {
      return <FileSpreadsheet size={14} className="text-emerald-600" />;
    }
    if (mime.includes("pdf") || name.endsWith(".pdf")) {
      return <FileText size={14} className="text-rose-500" />;
    }
    return <File size={14} className="text-blue-500" />;
  };

  // Recursive renderer for files and expandable folders/sub-folders
  const renderTreeItem = (file, depth = 0) => {
    const isFolderItem = isFolder(file);
    const isSelected = selectedFileIds.includes(file.id);
    const isConfidential = file.guardrail_status === "FLAGGED_CONFIDENTIAL";
    const isPassed = file.guardrail_status === "PASSED";
    const isExpanded = expandedFolderIds.has(file.id);
    const isLoadingThisFolder = loadingFolderIds.has(file.id);
    const children = isFolderItem ? getChildrenOf(file.id) : [];

    return (
      <div key={file.id} className="flex flex-col">
        <div
          onClick={() => {
            if (isFolderItem) {
              handleToggleFolder(file.id);
            } else if (onToggleSelectFile) {
              onToggleSelectFile(file.id);
            }
          }}
          className={`group cursor-pointer flex items-center justify-between rounded-xl border transition-all duration-150 select-none ${
            compact ? "px-2 py-1" : "px-3 py-2"
          } ${
            isSelected
              ? "bg-blue-50/70 border-blue-200 text-slate-900 shadow-2xs"
              : isFolderItem && isExpanded
              ? "bg-amber-50/40 border-amber-200/80 text-slate-900 shadow-2xs"
              : "bg-white border-slate-100 hover:border-slate-200 hover:bg-slate-50/60 text-slate-700"
          }`}
        >
          {/* Checkbox & File / Folder Info */}
          <div className={`flex items-center min-w-0 ${compact ? "gap-1.5" : "gap-2.5"}`}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelectFile && onToggleSelectFile(file.id);
              }}
              className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${
                isSelected
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "border-slate-300 hover:border-slate-400 bg-white"
              }`}
              title={isSelected ? "Deselect item" : "Select item"}
            >
              {isSelected && <Check size={11} className="stroke-[3]" />}
            </button>

            <div
              className={`${compact ? "w-5 h-5 rounded-md" : "w-7 h-7 rounded-lg"} flex items-center justify-center flex-shrink-0 border ${
                isFolderItem
                  ? "bg-amber-50 border-amber-100/80"
                  : "bg-slate-50 border-slate-100"
              }`}
            >
              {getFileIcon(file, isExpanded)}
            </div>

            <div className="min-w-0">
              <p
                className={`${compact ? "text-[11px]" : "text-xs"} truncate max-w-[150px] ${
                  isSelected || (isFolderItem && isExpanded)
                    ? "font-semibold text-slate-900"
                    : "font-medium text-slate-800"
                }`}
                title={file.name}
              >
                {file.name}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                {isFolderItem ? (
                  <span className="flex items-center gap-1 text-[10px] text-amber-700 font-medium">
                    <Folder size={9} /> Folder
                    {children.length > 0 && ` (${children.length})`}
                  </span>
                ) : file.is_embedded ? (
                  <span className="flex items-center gap-1 text-[10px] text-blue-600 font-medium">
                    <Database size={9} /> Indexed
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Clock size={9} /> Ready
                  </span>
                )}
                {file.folder_name && isSearching && (
                  <span className="text-[9px] text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded truncate max-w-[90px]">
                    in: {file.folder_name}
                  </span>
                )}
                {!compact && (file.google_email || googleEmail) && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[9px] text-slate-500 bg-slate-100/90 px-1.5 py-0.2 rounded truncate max-w-[125px]"
                    title={`Account: ${file.google_email || googleEmail}`}
                  >
                    <Mail size={8} className="flex-shrink-0 text-slate-400" />
                    <span className="truncate">{file.google_email || googleEmail}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Badges & Right Action (Chevron for Folders, External Link for Files) */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {isConfidential && (
              <span
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-600 border border-rose-200 flex items-center gap-1"
                title={file.confidentiality_reason || "Sensitive document"}
              >
                <ShieldAlert size={10} /> Blocked
              </span>
            )}
            {isPassed && (
              <span
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1"
                title="Verified Safe"
              >
                <ShieldCheck size={10} /> Clean
              </span>
            )}

            {/* FOR FOLDERS / SUB-FOLDERS: Arrow toggles inline view in the same UI place */}
            {isFolderItem ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleFolder(file.id);
                }}
                className={`p-1 rounded-md transition-all ${
                  isExpanded
                    ? "text-blue-700 bg-blue-100 hover:bg-blue-200/80"
                    : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                }`}
                title={isExpanded ? "Collapse folder contents" : "Show sub-files and sub-folders"}
              >
                {isLoadingThisFolder ? (
                  <Loader2 size={13} className="animate-spin text-blue-600" />
                ) : isExpanded ? (
                  <ChevronDown size={14} className="stroke-[2.5]" />
                ) : (
                  <ChevronRight size={14} className="stroke-[2.5]" />
                )}
              </button>
            ) : (
              /* FOR FILES: Arrow / Link opens file in new tab in Google Drive */
              file.web_view_link && (
                <a
                  href={file.web_view_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-slate-400 hover:text-slate-700 transition-colors p-1 rounded hover:bg-slate-100"
                  title="Open in Google Drive"
                >
                  <ExternalLink size={12} />
                </a>
              )
            )}
          </div>
        </div>

        {/* INLINE SUB-ITEMS: Shows sub-files and sub-folders in the same UI place */}
        {isFolderItem && isExpanded && (
          <div className="pl-3.5 ml-3 my-1 border-l-2 border-amber-300/80 flex flex-col gap-1.5 animate-fade-in">
            {children.length === 0 ? (
              <div className="text-[11px] text-slate-400 py-1.5 pl-2 italic flex items-center gap-1.5">
                {isLoadingThisFolder ? (
                  <>
                    <Loader2 size={11} className="animate-spin text-blue-500" />
                    <span>Loading folder contents...</span>
                  </>
                ) : (
                  <span>No sub-files or folders inside</span>
                )}
              </div>
            ) : (
              children.map((child) => renderTreeItem(child, depth + 1))
            )}
          </div>
        )}
      </div>
    );
  };

  const renderHistoryItem = (file) => {
    const isFolderItem = isFolder(file);
    const isConfidential = file.guardrail_status === "FLAGGED_CONFIDENTIAL";
    const isPassed = file.guardrail_status === "PASSED";
    const accountLabel = file.google_email || "Previously connected account";

    return (
      <div
        key={`${file.db_id || file.id}-${accountLabel}`}
        className={`flex items-center justify-between border border-slate-100 bg-slate-50/40 hover:bg-slate-50 hover:border-slate-200 transition-all ${
          compact ? "px-2 py-1.5 rounded-lg" : "px-3 py-2.5 rounded-xl"
        }`}
      >
        <div className={`flex items-center min-w-0 ${compact ? "gap-1.5" : "gap-2.5"}`}>
          <div
            className={`${compact ? "w-5 h-5 rounded-md" : "w-7 h-7 rounded-lg"} flex items-center justify-center flex-shrink-0 border ${
              isFolderItem
                ? "bg-amber-50 border-amber-100/80"
                : "bg-white border-slate-200/80"
            }`}
          >
            {getFileIcon(file, false)}
          </div>

          <div className="min-w-0">
            <p className={`${compact ? "text-[11px]" : "text-xs"} font-medium text-slate-800 truncate max-w-[180px]`} title={file.name}>
              {file.name}
            </p>
            <div className={`flex items-center gap-1.5 flex-wrap ${compact ? "mt-0.5" : "mt-1"}`}>
              <span
                className={`inline-flex items-center gap-1 font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/80 rounded-md truncate max-w-[175px] ${
                  compact ? "text-[9px] px-1 py-0" : "text-[10px] px-1.5 py-0.5"
                }`}
                title={`Belongs to: ${accountLabel}`}
              >
                <Mail size={9} className="flex-shrink-0 text-indigo-500" />
                <span className="truncate">{accountLabel}</span>
              </span>

              {isFolderItem ? (
                <span className="flex items-center gap-1 text-[10px] text-amber-700 font-medium">
                  <Folder size={9} /> Folder
                </span>
              ) : file.is_embedded ? (
                <span className="flex items-center gap-1 text-[10px] text-blue-600 font-medium">
                  <Database size={9} /> Indexed
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[10px] text-slate-400">
                  <Clock size={9} /> Saved
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {isConfidential && (
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-600 border border-rose-200 flex items-center gap-1"
              title={file.confidentiality_reason || "Sensitive document"}
            >
              <ShieldAlert size={10} /> Blocked
            </span>
          )}
          {isPassed && (
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1"
              title="Verified Safe"
            >
              <ShieldCheck size={10} /> Clean
            </span>
          )}
          {file.web_view_link && (
            <a
              href={file.web_view_link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 hover:text-slate-700 transition-colors p-1 rounded hover:bg-slate-200/60"
              title="Open in Google Drive"
            >
              <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`bg-white border border-slate-200/80 rounded-2xl shadow-xs flex flex-col ${
      compact ? "p-3 gap-2 min-h-0 shrink-0" : "p-5 gap-3 min-h-[580px]"
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-heading text-sm font-bold text-slate-900">
              {compact ? "Drive Files" : "Drive Catalog"}
            </h3>
            <span className="text-[10px] font-medium text-slate-500 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-full">
              {compact ? files.length : getTabCountLabel()}
            </span>
          </div>
          {googleEmail && !isHistoryTab ? (
            <p className={`text-slate-500 flex items-center gap-1 truncate ${
              compact ? "min-w-0 text-[10px] mt-0" : "text-[11px] mt-0.5"
            }`} title={googleEmail}>
              <Mail size={10} className="text-emerald-600 flex-shrink-0" />
              <span className="truncate">Active: <span className="font-medium text-slate-700">{googleEmail}</span></span>
            </p>
          ) : (
            <p
              className={`text-slate-400 leading-normal ${
                compact ? "text-[10px] mt-0 truncate" : "text-[11px] mt-0.5"
              }`}
              title={isHistoryTab
                ? "Files from previously connected Gmail accounts."
                : "Select file(s) to query, or ask without selecting to auto-discover."}
            >
              {isHistoryTab
                ? "Files from previously connected Gmail accounts."
                : "Select file(s) to query, or ask without selecting to auto-discover."}
            </p>
          )}
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {compact && isConnected && (
            <>
              <button
                type="button"
                onClick={onReloadFiles}
                disabled={isReloading || isLoading || isPickingFiles || isDisconnecting}
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                title="Reload Google Drive files"
                aria-label="Reload Google Drive files"
              >
                <RefreshCw size={11} className={isReloading ? "animate-spin" : ""} />
              </button>
            </>
          )}
          {!compact && isConnected && onOpenGooglePicker && (
            <button
              type="button"
              onClick={onOpenGooglePicker}
              disabled={isPickingFiles || isReloading || isLoading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50 shadow-2xs cursor-pointer"
              title="Select files from Google Drive using Google Picker"
            >
              {isPickingFiles ? (
                <Loader2 size={11} className="animate-spin text-white" />
              ) : (
                <FolderPlus size={11} />
              )}
              <span>{isPickingFiles ? "Opening..." : "Select Files"}</span>
            </button>
          )}

          {!compact && isConnected && (
            <button
              type="button"
              onClick={onReloadFiles}
              disabled={isReloading || isLoading || isPickingFiles}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 hover:border-slate-300 active:scale-95 transition-all disabled:opacity-50 shadow-2xs"
              title="Re-load files from Google Drive"
            >
              <RefreshCw
                size={11}
                className={isReloading ? "animate-spin text-blue-600" : "text-slate-500"}
              />
              <span>{isReloading ? "Reloading..." : "Re-load"}</span>
            </button>
          )}

          {/* Selected badge */}
          {selectedFileIds.length > 0 && !compact && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 animate-fade-in flex-shrink-0">
              <CheckCircle2 size={12} />
              {selectedFileIds.length}
            </span>
          )}
        </div>
      </div>

      {compact && isConnected && (
        <div className="flex items-center gap-1.5">
          {onOpenGooglePicker && (
            <button
              type="button"
              onClick={onOpenGooglePicker}
              disabled={isPickingFiles || isReloading || isDisconnecting}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#bd1e1e] px-2.5 py-1.5 text-[10px] font-semibold text-white transition-colors hover:bg-[#a71919] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              title="Select files from Google Drive using Google Picker"
            >
              {isPickingFiles ? <Loader2 size={12} className="animate-spin" /> : <FolderPlus size={12} />}
              <span>{isPickingFiles ? "Opening..." : "Select Files from Drive"}</span>
            </button>
          )}
        </div>
      )}

      {/* Filter Tabs: All Files | Folders | Docs | Sheets | PDFs | History */}
      <div className={`flex border-b border-slate-100 ${
        compact
          ? "flex-col items-stretch gap-0 pt-0 pb-1.5"
          : "items-center flex-wrap gap-1 pt-1 pb-2.5"
      }`}>
        <div className={`flex items-center gap-1 ${
          compact ? "overflow-x-auto flex-nowrap scrollbar-none" : "flex-wrap"
        }`}>
          {filterTabs.filter((tab) => tab.key !== "history").map(renderFilterTab)}
        </div>
        {compact
          ? <div className="flex items-center">{renderFilterTab(filterTabs[filterTabs.length - 1])}</div>
          : renderFilterTab(filterTabs[filterTabs.length - 1])}
      </div>

      {/* History Tab View */}
      {isHistoryTab ? (
        <div className={`flex flex-col ${compact ? "gap-1.5" : "gap-2.5"}`}>
          {historyFiles.length > 0 && (
            <>
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Search history by file or email..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className={`w-full bg-slate-50/70 border border-slate-200/90 rounded-lg pl-7 pr-7 ${
                    compact ? "py-1" : "py-1.5"
                  } text-xs text-slate-700 placeholder-slate-400 outline-none focus:border-indigo-500 focus:bg-white focus:ring-1 focus:ring-indigo-100 transition-all`}
                />
                {searchFilter && (
                  <button
                    type="button"
                    onClick={() => setSearchFilter("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {historyAccounts.length > 1 && (
                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setHistoryAccountFilter("all")}
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                      effectiveHistoryAccount === "all"
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    All Accounts ({historyFiles.length})
                  </button>
                  {historyAccounts.map((accEmail) => {
                    const count = historyFiles.filter((f) => f.google_email === accEmail).length;
                    const selected = effectiveHistoryAccount === accEmail;
                    return (
                      <button
                        key={accEmail}
                        type="button"
                        onClick={() => setHistoryAccountFilter(accEmail)}
                        className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md border transition-all max-w-[180px] cursor-pointer ${
                          selected
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                        title={accEmail}
                      >
                        <Mail size={9} className="flex-shrink-0" />
                        <span className="truncate">{accEmail}</span>
                        <span className="opacity-75">({count})</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {isLoadingHistory ? (
            <div className="flex items-center gap-2 text-slate-500 text-xs py-10 justify-center">
              <Loader2 size={14} className="animate-spin text-indigo-600" />
              <span>Loading history...</span>
            </div>
          ) : historyFiles.length === 0 ? (
            <div className={`flex flex-col items-center justify-center px-3 text-center ${
              compact ? "py-4" : "py-12"
            }`}>
              <div className={`rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-400 ${
                compact ? "w-8 h-8 mb-1.5" : "w-11 h-11 mb-3"
              }`}>
                <History size={20} />
              </div>
              <p className="font-semibold text-slate-800 text-xs">No previous account history</p>
              <p className="text-[11px] text-slate-500 mt-1 max-w-[240px] leading-relaxed">
                When you switch or disconnect a Google Drive account, its files will appear here labeled with that account&apos;s email.
              </p>
            </div>
          ) : filteredHistoryFiles.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              No history files match your filter.
            </div>
          ) : (
            <div className={`flex flex-col gap-1.5 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-200 ${
              compact ? "max-h-[180px]" : "max-h-[430px]"
            }`}>
              {filteredHistoryFiles.map((item) => renderHistoryItem(item))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Search & Bulk selection if files exist */}
          {files.length > 0 && (
            <div className={`flex flex-col ${compact ? "gap-1 pt-0" : "gap-2 pt-0.5"}`}>
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Search files..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className={`w-full bg-slate-50/70 border border-slate-200/90 rounded-lg pl-7 ${
                    compact ? "pr-20 py-1" : "pr-7 py-1.5"
                  } text-xs text-slate-700 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white focus:ring-1 focus:ring-blue-100 transition-all`}
                />
                {searchFilter && (
                  <button
                    onClick={() => setSearchFilter("")}
                    className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 ${
                      compact ? "right-14" : "right-2"
                    }`}
                  >
                    <X size={12} />
                  </button>
                )}
                {compact && (
                  <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                    <button
                      type="button"
                      onClick={allFilteredSelected ? onClearSelection : onSelectAll}
                      className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 hover:text-[#bd1e1e]"
                      title={allFilteredSelected ? "Deselect all files" : "Select all files"}
                      aria-label={allFilteredSelected ? "Deselect all files" : "Select all files"}
                    >
                      <CheckCircle2 size={12} />
                    </button>
                    {selectedFileIds.length > 0 && (
                      <span className="text-[9px] font-semibold tabular-nums text-slate-500">
                        {selectedFileIds.length}
                      </span>
                    )}
                    {selectedFileIds.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearSelection}
                        className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Clear selection"
                        aria-label="Clear selection"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!compact && <div className="flex items-center justify-between text-xs text-slate-500 px-0.5">
                <button
                  type="button"
                  onClick={allFilteredSelected ? onClearSelection : onSelectAll}
                  className="hover:text-blue-600 transition-colors font-medium text-[11px]"
                >
                  {allFilteredSelected ? "Deselect All" : "Select All"}
                </button>
                {selectedFileIds.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearSelection}
                    className="text-slate-400 hover:text-rose-600 transition-colors text-[11px]"
                  >
                    Clear Selection
                  </button>
                )}
              </div>}
            </div>
          )}

          {/* Empty State / File Tree List */}
          {files.length === 0 ? (
            <div className={`flex flex-col items-center justify-center my-auto px-2 text-center ${
              compact ? "py-4" : "py-12"
            }`}>
              <div className={`rounded-2xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-blue-600 shadow-2xs ${
                compact ? "w-8 h-8 mb-1.5" : "w-12 h-12 mb-3"
              }`}>
                <HardDrive size={22} className="stroke-[1.8]" />
              </div>
              <p className="font-semibold text-slate-800 text-xs">No files selected yet</p>
              <p className="text-[11px] text-slate-500 mt-1 max-w-[240px] mx-auto leading-relaxed">
                {isConnected
                  ? "Use the secure Google Drive Picker to choose the documents or folders you want the AI assistant to analyze."
                  : "Connect your Google Drive account above to choose files using Google Picker."}
              </p>
              {isConnected && onOpenGooglePicker && (
                <button
                  type="button"
                  onClick={onOpenGooglePicker}
                  disabled={isPickingFiles || isReloading || isLoading}
                  className="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50 shadow-xs cursor-pointer"
                >
                  {isPickingFiles ? (
                    <Loader2 size={13} className="animate-spin text-white" />
                  ) : (
                    <FolderPlus size={13} />
                  )}
                  <span>{isPickingFiles ? "Opening Picker..." : "Select Files from Drive"}</span>
                </button>
              )}
              {isConnected && (
                <button
                  type="button"
                  onClick={onReloadFiles}
                  disabled={isReloading || isLoading || isPickingFiles}
                  className="mt-2 text-[11px] font-medium text-slate-500 hover:text-slate-800 transition-colors"
                >
                  {isReloading ? "Reloading..." : "or Re-load existing files"}
                </button>
              )}
            </div>
          ) : rootDisplayItems.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              {searchFilter
                ? `No items match "${searchFilter}".`
                : activeTab === "folders"
                ? "No folders found in Google Drive."
                : `No items found in ${activeTab}.`}
            </div>
          ) : (
            <div className={`flex flex-col gap-1.5 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-200 ${
              compact ? "max-h-[220px] min-h-[72px]" : "max-h-[460px]"
            }`}>
              {rootDisplayItems.map((item) => renderTreeItem(item, 0))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
