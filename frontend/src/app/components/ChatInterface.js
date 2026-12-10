"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send,
  Square,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Search,
  CheckCircle2,
  Copy,
  Check,
  ThumbsUp,
  X,
  ChevronRight,
  FileCheck2,
  MessageSquare,
  Plus,
  Trash2,
  RotateCcw,
  ChevronDown,
  ArrowDownToLine,
  Download,
  Upload,
} from "lucide-react";
import MarkdownRenderer from "./MarkdownRenderer";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

const PIPELINE_STEPS = [
  { key: "ANALYZING", stepNum: "1", label: "Finding Relevant Files" },
  { key: "GUARDRAILS", stepNum: "2", label: "Privacy & Security Check" },
  { key: "EMBEDDING", stepNum: "3", label: "Reading Content" },
  { key: "ANSWERING", stepNum: "4", label: "Generating Answer" },
];

const STEP_ORDER = ["ANALYZING", "GUARDRAILS", "EMBEDDING", "ANSWERING"];

function getStepState(stepKey, currentStep) {
  if (!currentStep) return "idle";
  if (currentStep === "DIRECT_ANSWER") {
    return stepKey === "ANSWERING" ? "active" : "idle";
  }
  const ci = STEP_ORDER.indexOf(currentStep);
  const si = STEP_ORDER.indexOf(stepKey);
  if (si < ci) return "completed";
  if (si === ci) return "active";
  return "idle";
}

function getWelcomeMessage(isGeneral = false) {
  if (isGeneral) {
    return {
      id: "welcome-general",
      sender: "ai",
      text: "Hello! I'm your AI Assistant for general questions. You can ask me anything about programming, drafting, mathematics, or conceptual problem-solving without connecting your Google Drive.",
      time: "Just now",
      showSecurityNotice: false,
      citations: [],
      blockedFiles: [],
    };
  }
  return {
    id: "welcome-drive",
    sender: "ai",
    text: "Hello! I'm your AI Drive Assistant. You can select specific documents from your Google Drive catalog on the left, or simply ask a question and I'll automatically find the relevant files for you. Your documents are protected by built-in privacy and security checks.",
    time: "Just now",
    showSecurityNotice: true,
    citations: [],
    blockedFiles: [],
  };
}

export default function ChatInterface({
  userId,
  portalEmail,
  aiProviderHeaders = {},
  onAskQuestion,
  onResponseDisplayed,
  onCancelQuery,
  onRecordFallbackDecision,
  isProcessing,
  currentStep,
  selectedFiles = [],
  selectedFileIds = [],
  onDeselectFile,
  isGeneralMode = false,
  compactWorkspace = false,
  renderSidebar,
  workspacePanel = null,
}) {
  const [messages, setMessages] = useState(() => [getWelcomeMessage(isGeneralMode)]);
  const [inputQuery, setInputQuery] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const messagesEndRef = useRef(null);

  const modeKey = isGeneralMode ? "general" : "drive";

  // Sessions State
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [isSessionMenuOpen, setIsSessionMenuOpen] = useState(false);
  const sessionMenuRef = useRef(null);

  // Import Modal State (Cross-Mode & External File Import)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [otherModeSessions, setOtherModeSessions] = useState([]);
  const [isLoadingOtherSessions, setIsLoadingOtherSessions] = useState(false);
  const [importingSessionId, setImportingSessionId] = useState(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState("");
  const fileInputRef = useRef(null);

  // Close session dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (sessionMenuRef.current && !sessionMenuRef.current.contains(event.target)) {
        setIsSessionMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 1. Zero-delay Hydration from localStorage on mount (mode-scoped)
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    try {
      const savedSessionId = localStorage.getItem(`ai_drive_active_session_${userId}_${modeKey}`);
      if (savedSessionId) {
        setActiveSessionId(savedSessionId);
        const cached = localStorage.getItem(`ai_drive_session_msgs_${savedSessionId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMessages(parsed);
          }
        }
      }
    } catch (e) {
      console.error("[Chat] Error reading localStorage session cache:", e);
    }
  }, [userId, modeKey]);

  // 2. Fetch Sessions List & sync with server (filtered by mode)
  const loadSessions = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/rag/sessions?user_id=${encodeURIComponent(userId)}&mode=${modeKey}`);
      if (res.ok) {
        const data = await res.json();
        const sessionList = data.sessions || [];
        setSessions(sessionList);

        if (sessionList.length > 0) {
          const savedSessionId = localStorage.getItem(`ai_drive_active_session_${userId}_${modeKey}`);
          const targetSession = sessionList.find((s) => s.id === savedSessionId) || sessionList[0];
          setActiveSessionId(targetSession.id);
          localStorage.setItem(`ai_drive_active_session_${userId}_${modeKey}`, targetSession.id);

          // Fetch full messages from server for target session
          const msgUrl = userId
            ? `${BACKEND_URL}/api/rag/sessions/${targetSession.id}?user_id=${encodeURIComponent(userId)}`
            : `${BACKEND_URL}/api/rag/sessions/${targetSession.id}`;
          const msgRes = await fetch(msgUrl);
          if (msgRes.ok) {
            const sData = await msgRes.json();
            if (Array.isArray(sData.messages) && sData.messages.length > 0) {
              setMessages(sData.messages);
              localStorage.setItem(`ai_drive_session_msgs_${targetSession.id}`, JSON.stringify(sData.messages));
            } else {
              const welcomeMessages = [
                {
                  ...getWelcomeMessage(isGeneralMode),
                  id: `welcome-${Date.now()}`,
                  time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                },
              ];
              setMessages(welcomeMessages);
              localStorage.setItem(
                `ai_drive_session_msgs_${targetSession.id}`,
                JSON.stringify(welcomeMessages)
              );
            }
          }
        } else {
          // No active sessions in this mode
          setActiveSessionId(null);
          setMessages([getWelcomeMessage(isGeneralMode)]);
        }
      }
    } catch (err) {
      console.error("[Chat] Failed to load sessions from server:", err);
    }
  }, [userId, modeKey, isGeneralMode]);

  useEffect(() => {
    if (userId) {
      loadSessions();
    }
  }, [userId, loadSessions]);

  // 3. Auto-save messages to localStorage & sync to backend whenever messages change
  useEffect(() => {
    if (!activeSessionId || messages.length === 0 || typeof window === "undefined") return;
    try {
      localStorage.setItem(`ai_drive_session_msgs_${activeSessionId}`, JSON.stringify(messages));
    } catch (e) {
      console.error("[Chat] Failed to store messages locally:", e);
    }

    if (userId) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        fetch(`${BACKEND_URL}/api/rag/sessions/${activeSessionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            messages: messages,
          }),
          signal: controller.signal,
        }).catch(() => {});
      }, 600);

      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }
  }, [messages, activeSessionId, userId]);

  // Auto-scroll to bottom whenever messages change or processing state changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isProcessing]);

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const reportResponseDisplayed = async (queryId, startedAt, status) => {
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    try {
      await onResponseDisplayed?.(
        queryId,
        performance.now() - startedAt,
        status
      );
    } catch (err) {
      console.error("[Chat] Failed to report response display time:", err);
    }
  };

  // Create a new session (scoped to current mode)
  const createNewSession = async (title = "New Chat") => {
    if (!userId) return;
    const initialMsgs = [
      {
        ...getWelcomeMessage(isGeneralMode),
        id: `welcome-${Date.now()}`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ];
    try {
      const res = await fetch(`${BACKEND_URL}/api/rag/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          mode: modeKey,
          title: title,
          messages: initialMsgs,
        }),
      });
      if (res.ok) {
        const newSession = await res.json();
        setSessions((prev) => [newSession, ...prev]);
        setActiveSessionId(newSession.id);
        setMessages(initialMsgs);
        localStorage.setItem(`ai_drive_active_session_${userId}_${modeKey}`, newSession.id);
        localStorage.setItem(`ai_drive_session_msgs_${newSession.id}`, JSON.stringify(initialMsgs));
        setIsSessionMenuOpen(false);
        return newSession;
      }
    } catch (err) {
      console.error("[Chat] Failed to create new session:", err);
    }
  };

  // Open modal to import sessions from the other mode
  const handleOpenImportModal = async () => {
    setIsSessionMenuOpen(false);
    setIsImportModalOpen(true);
    setImportSuccessMsg("");
    setIsLoadingOtherSessions(true);
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/rag/sessions/other_mode?user_id=${encodeURIComponent(userId)}&current_mode=${modeKey}`
      );
      if (res.ok) {
        const data = await res.json();
        setOtherModeSessions(data.sessions || []);
      }
    } catch (err) {
      console.error("[Chat] Failed to load sessions from other mode:", err);
    } finally {
      setIsLoadingOtherSessions(false);
    }
  };

  // Import a session from the other mode into the current mode
  const handleImportSession = async (sessionId) => {
    setImportingSessionId(sessionId);
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/rag/sessions/${sessionId}/import_to_mode`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            target_mode: modeKey,
          }),
        }
      );
      if (res.ok) {
        const imported = await res.json();
        setSessions((prev) => [imported, ...prev]);
        setActiveSessionId(imported.id);
        setMessages(imported.messages || []);
        localStorage.setItem(`ai_drive_active_session_${userId}_${modeKey}`, imported.id);
        localStorage.setItem(`ai_drive_session_msgs_${imported.id}`, JSON.stringify(imported.messages || []));
        setImportSuccessMsg(`Session imported successfully!`);
        setTimeout(() => {
          setIsImportModalOpen(false);
          setImportSuccessMsg("");
        }, 1100);
      }
    } catch (err) {
      console.error("[Chat] Failed to import session:", err);
    } finally {
      setImportingSessionId(null);
    }
  };

  // Export a chat session as a JSON file
  const handleExportSession = (e, sessionId) => {
    e.stopPropagation();
    const sess = sessions.find((s) => s.id === sessionId);
    if (!sess) return;
    const msgsToExport =
      sessionId === activeSessionId && messages.length > 0
        ? messages
        : JSON.parse(localStorage.getItem(`ai_drive_session_msgs_${sessionId}`) || "[]");
    const exportData = {
      title: sess.title || "Chat Session",
      mode: modeKey,
      exported_at: new Date().toISOString(),
      messages: msgsToExport,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(sess.title || "chat").replace(/[^a-z0-9]/gi, "_").toLowerCase()}_export.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Import a chat session from external JSON file
  const handleImportJsonFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const msgs = Array.isArray(parsed.messages)
        ? parsed.messages
        : Array.isArray(parsed)
        ? parsed
        : null;
      if (!msgs) {
        alert("Invalid chat file format. Expected a list of messages.");
        return;
      }
      const title = parsed.title ? `[Imported] ${parsed.title}` : `Imported ${file.name.replace(".json", "")}`;
      const res = await fetch(`${BACKEND_URL}/api/rag/sessions/import_json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          mode: modeKey,
          title: title,
          messages: msgs,
        }),
      });
      if (res.ok) {
        const imported = await res.json();
        setSessions((prev) => [imported, ...prev]);
        setActiveSessionId(imported.id);
        setMessages(imported.messages || []);
        localStorage.setItem(`ai_drive_active_session_${userId}_${modeKey}`, imported.id);
        localStorage.setItem(`ai_drive_session_msgs_${imported.id}`, JSON.stringify(imported.messages || []));
        setImportSuccessMsg(`Chat file imported successfully!`);
        setTimeout(() => {
          setIsImportModalOpen(false);
          setImportSuccessMsg("");
        }, 1100);
      }
    } catch (err) {
      console.error("[Chat] Failed to parse JSON file:", err);
      alert("Failed to parse JSON chat file.");
    }
  };

  // Select an existing session
  const handleSelectSession = async (sessionId) => {
    if (sessionId === activeSessionId) {
      setIsSessionMenuOpen(false);
      return;
    }
    setActiveSessionId(sessionId);
    localStorage.setItem(`ai_drive_active_session_${userId}_${modeKey}`, sessionId);
    setIsSessionMenuOpen(false);

    // Read cached messages immediately
    const cached = localStorage.getItem(`ai_drive_session_msgs_${sessionId}`);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
        }
      } catch (e) {}
    }

    // Refresh from server
    try {
      const url = userId
        ? `${BACKEND_URL}/api/rag/sessions/${sessionId}?user_id=${encodeURIComponent(userId)}`
        : `${BACKEND_URL}/api/rag/sessions/${sessionId}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setMessages(data.messages);
          localStorage.setItem(`ai_drive_session_msgs_${sessionId}`, JSON.stringify(data.messages));
        }
      }
    } catch (err) {
      console.error("[Chat] Failed to fetch session messages:", err);
    }
  };

  // Delete a session
  const handleDeleteSession = async (e, sessionId) => {
    e.stopPropagation();
    try {
      const url = userId
        ? `${BACKEND_URL}/api/rag/sessions/${sessionId}?user_id=${encodeURIComponent(userId)}`
        : `${BACKEND_URL}/api/rag/sessions/${sessionId}`;
      const res = await fetch(url, {
        method: "DELETE",
      });
      if (res.ok) {
        localStorage.removeItem(`ai_drive_session_msgs_${sessionId}`);
        const remaining = sessions.filter((s) => s.id !== sessionId);

        if (remaining.length > 0) {
          setSessions(remaining);
          if (activeSessionId === sessionId) {
            const nextSession = remaining[0];
            setActiveSessionId(nextSession.id);
            localStorage.setItem(`ai_drive_active_session_${userId}_${modeKey}`, nextSession.id);
            // Fetch messages for next active session
            try {
              const nextMsgUrl = userId
                ? `${BACKEND_URL}/api/rag/sessions/${nextSession.id}?user_id=${encodeURIComponent(userId)}`
                : `${BACKEND_URL}/api/rag/sessions/${nextSession.id}`;
              const nextRes = await fetch(nextMsgUrl);
              if (nextRes.ok) {
                const nextData = await nextRes.json();
                const msgs = Array.isArray(nextData.messages) && nextData.messages.length > 0
                  ? nextData.messages
                  : [
                      {
                        ...getWelcomeMessage(isGeneralMode),
                        id: `welcome-${Date.now()}`,
                        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                      },
                    ];
                setMessages(msgs);
                localStorage.setItem(`ai_drive_session_msgs_${nextSession.id}`, JSON.stringify(msgs));
              }
            } catch (err) {
              console.error("[Chat] Failed to load next session messages:", err);
            }
          }
        } else {
          // If NO sessions remain: cleanly delete without resurrecting a new chat
          setSessions([]);
          setActiveSessionId(null);
          setMessages([]);
          localStorage.removeItem(`ai_drive_active_session_${userId}_${modeKey}`);
        }
      }
    } catch (err) {
      console.error("[Chat] Failed to delete session:", err);
    }
  };

  // Explicit Clear Chat button
  const handleClearChat = async () => {
    const clearedMessages = [
      {
        ...getWelcomeMessage(isGeneralMode),
        id: `welcome-${Date.now()}`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ];
    setMessages(clearedMessages);
    if (activeSessionId) {
      localStorage.setItem(`ai_drive_session_msgs_${activeSessionId}`, JSON.stringify(clearedMessages));
      try {
        const url = userId
          ? `${BACKEND_URL}/api/rag/sessions/${activeSessionId}/clear?user_id=${encodeURIComponent(userId)}`
          : `${BACKEND_URL}/api/rag/sessions/${activeSessionId}/clear`;
        await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        });
      } catch (err) {
        console.error("[Chat] Failed to clear chat on backend:", err);
      }
    }
  };

  // Auto-name session from first query with Gemini-generated 3 to 4 word summary
  const checkAndUpdateSessionTitle = async (
    queryText,
    targetSessionId = activeSessionId,
    queryId = null
  ) => {
    if (!targetSessionId || !userId) return;
    const currentSession = sessions.find((s) => s.id === targetSessionId);
    if (!currentSession || currentSession.title === "New Chat" || !currentSession.title || currentSession.title === "Untitled Chat") {
      try {
        const res = await fetch(`${BACKEND_URL}/api/rag/generate-title`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...aiProviderHeaders },
          body: JSON.stringify({
            query: queryText,
            user_id: userId,
            query_id: queryId,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const cleanTitle = data.title;
          if (cleanTitle) {
            setSessions((prev) =>
              prev.map((s) => (s.id === targetSessionId ? { ...s, title: cleanTitle } : s))
            );
            fetch(`${BACKEND_URL}/api/rag/sessions/${targetSessionId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                user_id: userId,
                title: cleanTitle,
              }),
            }).catch(() => {});
          }
        }
      } catch (err) {
        console.error("[Chat] Failed to generate summarized session title:", err);
      }
    }
  };

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    if (!inputQuery.trim() || isProcessing) return;

    let targetSessionId = activeSessionId;
    if (!targetSessionId) {
      const freshSession = await createNewSession("New Chat");
      if (freshSession) {
        targetSessionId = freshSession.id;
      }
    }

    const startedAt = performance.now();
    const queryId = crypto.randomUUID();
    const userText = inputQuery.trim();
    setInputQuery("");

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const userMsgId = `user-${Date.now()}`;
    const aiMsgId = `ai-${Date.now() + 1}`;

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        sender: "user",
        text: userText,
        time: timeStr,
      },
    ]);

    checkAndUpdateSessionTitle(userText, targetSessionId, queryId);
    console.log("[Chat] Sending query:", userText);

    try {
      const response = await onAskQuestion(
        userText,
        isGeneralMode ? [] : selectedFileIds,
        isGeneralMode ? true : false,
        [],
        false,
        queryId,
        targetSessionId
      );
      console.log("[RAG Response]", response);
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          sender: "ai",
          text: response?.answer || "No response received.",
          time: timeStr,
          citations: isGeneralMode ? [] : (Array.isArray(response?.retrieved_sources) ? response.retrieved_sources : []),
          blockedFiles: isGeneralMode ? [] : (Array.isArray(response?.blocked_confidential_files) ? response.blocked_confidential_files : []),
          autoDiscovered: isGeneralMode ? false : (response?.auto_discovered || false),
          candidateFiles: isGeneralMode ? [] : (Array.isArray(response?.candidate_files) ? response.candidate_files.filter(Boolean) : []),
          answerSource: isGeneralMode ? "general_knowledge" : response?.answer_source,
          aiUsage: response?.ai_usage || null,
          needsGeneralConfirmation: isGeneralMode ? false : (response?.needs_general_confirmation || false),
          originalQuery: userText,
          originalFileIds: isGeneralMode ? [] : [...selectedFileIds],
          matchedFileIds: isGeneralMode ? [] : (response?.matched_file_ids || []),
          intent: response?.intent || "general",
        },
      ]);
      await reportResponseDisplayed(queryId, startedAt, "success");
    } catch (err) {
      if (err.name === "AbortError") {
        setMessages((prev) => [
          ...prev,
          {
            id: aiMsgId,
            sender: "ai",
            text: "Query cancelled.",
            time: timeStr,
            citations: [],
            blockedFiles: [],
            candidateFiles: [],
          },
        ]);
        await reportResponseDisplayed(queryId, startedAt, "cancelled");
        return;
      }
      console.error("[Chat] Query error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          sender: "ai",
          text: `Error: ${err.message || "Failed to process query."}`,
          time: timeStr,
          isError: true,
          citations: [],
          blockedFiles: [],
          candidateFiles: [],
        },
      ]);
      await reportResponseDisplayed(queryId, startedAt, "error");
    }
  };

  const handleSuggestionClick = (queryText) => {
    setInputQuery(queryText);
  };

  const handleGeneralConfirmation = async (message, approved) => {
    if (!approved) {
      setMessages((prev) => [
        ...prev.map((item) =>
          item.id === message.id
            ? { ...item, needsGeneralConfirmation: false }
            : item
        ),
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: "Understood. Please feel free to select specific files from the left sidebar or clarify your question so I can search more effectively.",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          answerSource: "assistant",
        },
      ]);
      try {
        await onRecordFallbackDecision?.(message, "declined");
      } catch (err) {
        console.error("[Chat] Failed to record fallback decision:", err);
      }
      return;
    }

    if (isProcessing) return;

    const timeStr = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const startedAt = performance.now();
    const queryId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev.map((item) =>
        item.id === message.id
          ? { ...item, needsGeneralConfirmation: false }
          : item
      ),
      {
        id: `user-${Date.now()}`,
        sender: "user",
        text: "Yes, please answer generally.",
        time: timeStr,
      },
    ]);

    try {
      const response = await onAskQuestion(
        message.originalQuery,
        message.originalFileIds,
        true,
        message.matchedFileIds || [],
        false,
        queryId,
        activeSessionId
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: response?.answer || "No response received.",
          time: timeStr,
          citations: Array.isArray(response?.retrieved_sources) ? response.retrieved_sources : [],
          blockedFiles: Array.isArray(response?.blocked_confidential_files) ? response.blocked_confidential_files : [],
          autoDiscovered: response?.auto_discovered || false,
          candidateFiles: Array.isArray(response?.candidate_files) ? response.candidate_files.filter(Boolean) : [],
          answerSource: response?.answer_source,
          originalQuery: message.originalQuery,
          originalFileIds: message.originalFileIds,
        },
      ]);
      await reportResponseDisplayed(queryId, startedAt, "success");
    } catch (err) {
      console.error("[Chat] General answer error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: `Error: ${err.message || "Failed to process query."}`,
          time: timeStr,
          isError: true,
        },
      ]);
      await reportResponseDisplayed(queryId, startedAt, "error");
    }
  };

  const handleForceDriveSearch = async (message) => {
    if (isProcessing) return;
    const startedAt = performance.now();
    const queryId = crypto.randomUUID();
    const timeStr = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    setMessages((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}`,
        sender: "user",
        text: `Search Drive files for: "${message.originalQuery}"`,
        time: timeStr,
      },
    ]);
    try {
      const response = await onAskQuestion(
        message.originalQuery,
        message.originalFileIds || [],
        false,
        message.matchedFileIds || [],
        true,
        queryId,
        activeSessionId
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: response?.answer || "No response received.",
          time: timeStr,
          citations: Array.isArray(response?.retrieved_sources) ? response.retrieved_sources : [],
          blockedFiles: Array.isArray(response?.blocked_confidential_files) ? response.blocked_confidential_files : [],
          autoDiscovered: response?.auto_discovered || false,
          candidateFiles: Array.isArray(response?.candidate_files) ? response.candidate_files.filter(Boolean) : [],
          answerSource: response?.answer_source,
          originalQuery: message.originalQuery,
          originalFileIds: message.originalFileIds,
          fromDriveSearch: true,
        },
      ]);
      await reportResponseDisplayed(queryId, startedAt, "success");
    } catch (err) {
      console.error("[Chat] Force Drive search error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: `Error: ${err.message || "Failed to search Drive files."}`,
          time: timeStr,
          isError: true,
        },
      ]);
      await reportResponseDisplayed(queryId, startedAt, "error");
    }
  };

  const currentSessionTitle =
    sessions.find((s) => s.id === activeSessionId)?.title ||
    (sessions.length === 0 ? "No Active Chat" : "Active Chat");

  return (
    <div
      className={
        renderSidebar
          ? `grid grid-cols-1 gap-3 p-3 md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] ${
              isGeneralMode
                ? "md:h-[calc(100dvh-4.5rem)]"
                : "md:h-[calc(100dvh-3rem)]"
            } md:min-h-[620px]`
          : "contents"
      }
    >
      {renderSidebar?.({
        sessions,
        activeSessionId,
        onSelectSession: handleSelectSession,
        onImportSession: handleOpenImportModal,
        onExportSession: handleExportSession,
        onDeleteSession: handleDeleteSession,
        onCreateSession: () => createNewSession("New Chat"),
      })}
      <div className={`bg-white border border-slate-200/80 rounded-2xl shadow-xs flex flex-col overflow-hidden ${
        compactWorkspace
          ? "h-[calc(100dvh-4rem)] min-h-[560px] md:h-full md:min-h-0"
          : "h-[700px]"
      }`}>
      {workspacePanel ? (
        <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
          {workspacePanel}
        </div>
      ) : (
      <>
      {/* 0. Top Chat Sessions Navigation Bar */}
      {(!compactWorkspace || isGeneralMode) && (
      <div className={`flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 ${
        compactWorkspace ? "px-3 py-2 sm:px-4" : "px-6 py-2.5"
      }`}>
        <div className="relative" ref={sessionMenuRef}>
          <button
            type="button"
            onClick={() => setIsSessionMenuOpen(!isSessionMenuOpen)}
            className="inline-flex min-w-0 items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition-all hover:bg-slate-50 cursor-pointer"
            title="Switch chat session"
          >
            <MessageSquare size={13} className="flex-shrink-0 text-[#bd1e1e]" />
            <span className="truncate max-w-[100px] sm:max-w-[180px]">
              {currentSessionTitle}
            </span>
            <ChevronDown size={13} className="text-slate-400 flex-shrink-0" />
          </button>

          {isSessionMenuOpen && (
            <div className="absolute left-0 z-50 mt-1.5 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg animate-fade-in">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between border-b border-slate-100">
                <span>{isGeneralMode ? "General Chats" : "Drive Chats"} ({sessions.length})</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenImportModal}
                    className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-medium normal-case cursor-pointer text-[11px]"
                    title={`Import chat from ${isGeneralMode ? "Google Drive" : "General Questions"}`}
                  >
                    <ArrowDownToLine size={11} /> Import
                  </button>
                  <button
                    type="button"
                    onClick={() => createNewSession("New Chat")}
                    className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 font-medium normal-case cursor-pointer text-[11px]"
                  >
                    <Plus size={11} /> New
                  </button>
                </div>
              </div>
              <div className="max-h-60 overflow-y-auto py-1">
                {sessions.length === 0 ? (
                  <div className="px-4 py-3 text-center text-xs text-slate-400">
                    No active chat sessions in this mode.
                  </div>
                ) : (
                  sessions.map((sess) => {
                    const isActive = sess.id === activeSessionId;
                    return (
                      <div
                        key={sess.id}
                        onClick={() => handleSelectSession(sess.id)}
                        className={`px-3 py-2 flex items-center justify-between cursor-pointer transition-colors ${
                          isActive ? "bg-blue-50 text-blue-900 font-semibold" : "hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 pr-2">
                          <MessageSquare size={12} className={isActive ? "text-blue-600" : "text-slate-400"} />
                          <span className="text-xs truncate">{sess.title || "Untitled Chat"}</span>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {sess.message_count > 0 && (
                            <span className="text-[10px] text-slate-400 px-1 rounded bg-slate-100">
                              {sess.message_count}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleExportSession(e, sess.id)}
                            className="p-1 text-slate-400 hover:text-indigo-600 rounded transition-colors"
                            title="Export session as JSON"
                          >
                            <Download size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSession(e, sess.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                            title="Delete session"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {isGeneralMode && (
          <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600 sm:inline-flex">
            General Reasoning Mode
          </span>
        )}

        <div className="flex flex-shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={handleOpenImportModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 cursor-pointer sm:px-3"
            title={`Import a chat session from ${isGeneralMode ? "Google Drive mode" : "General Questions"}`}
          >
            <ArrowDownToLine size={13} className="text-[#bd1e1e]" />
            <span className="hidden sm:inline">Import</span>
          </button>

          <button
            type="button"
            onClick={() => createNewSession("New Chat")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 cursor-pointer sm:px-3"
            title="Create a new chat session"
          >
            <Plus size={13} className="text-[#bd1e1e]" />
            <span className="hidden sm:inline">New Chat</span>
          </button>

          <button
            type="button"
            onClick={handleClearChat}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2 py-1.5 text-xs font-medium text-slate-600 shadow-2xs transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer sm:px-3"
            title="Clear current chat messages"
          >
            <RotateCcw size={12} />
            <span className="hidden sm:inline">Clear Chat</span>
          </button>
        </div>
      </div>
      )}

      {/* Google Drive Document Pipeline & Discovery Banners (Only in Drive Mode) */}
      {!isGeneralMode && (
        <>
          {/* 1. Stepper Bar */}
          <div className={`px-4 sm:px-6 pt-3 pb-2 ${compactWorkspace ? "flex items-center justify-between gap-3" : ""}`}>
            <div className={`flex items-center gap-2 overflow-x-auto scrollbar-none py-1 ${
              compactWorkspace ? "min-w-0 flex-1" : ""
            }`}>
              {PIPELINE_STEPS.map((step, idx) => {
                const state = getStepState(step.key, currentStep);
                const isFirst = idx === 0 && !currentStep; // Highlight first step as idle default
                const isActive = state === "active" || (isFirst && !currentStep);
                const isCompleted = state === "completed";

                return (
                  <div key={step.key} className="flex items-center gap-2 flex-shrink-0">
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-full py-1 font-medium transition-all ${
                        compactWorkspace ? "px-2 text-[10px]" : "px-3 text-xs"
                      } ${
                        isActive
                          ? "bg-blue-50/80 border border-blue-200 text-blue-700 font-semibold shadow-2xs"
                          : isCompleted
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "text-slate-400"
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          isActive
                            ? "bg-blue-600 text-white"
                            : isCompleted
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {isCompleted ? "✓" : step.stepNum}
                      </span>
                      <span>
                        {compactWorkspace
                          ? ["Finding Files", "Privacy Check", "Reading", "Answer"][idx]
                          : step.label}
                      </span>
                    </div>

                    {idx < PIPELINE_STEPS.length - 1 && (
                      <ChevronRight size={13} className="text-slate-300 flex-shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
            {compactWorkspace && (
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                  Smart Index Mode
                </span>
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="inline-flex items-center justify-center rounded-full border border-slate-200 px-2 py-1 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-colors"
                  title="Clear current chat messages"
                  aria-label="Clear current chat messages"
                >
                  <RotateCcw size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => createNewSession("New Chat")}
                  className="inline-flex items-center gap-1 rounded-full bg-[#bd1e1e] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#a71919] transition-colors"
                  title="Create a new chat session"
                >
                  <Plus size={12} />
                  <span className="hidden sm:inline">New Chat</span>
                </button>
              </div>
            )}
          </div>

          {/* 2. Target Files / Auto-Discovery Banner */}
          {!compactWorkspace && <div className="px-6 pt-1">
            {selectedFiles.length > 0 ? (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50/70 border border-blue-200/70 text-xs text-blue-950 overflow-x-auto scrollbar-none">
                <span className="flex items-center gap-1 font-semibold text-blue-700 flex-shrink-0">
                  <FileCheck2 size={14} />
                  Query Target ({selectedFiles.length}):
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {selectedFiles.map((sf) => (
                    <span
                      key={sf.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-slate-700 text-[11px] font-medium border border-blue-200/60 shadow-2xs"
                      title={sf.name}
                    >
                      <span className="truncate max-w-[140px]">{sf.name}</span>
                      {onDeselectFile && (
                        <button
                          type="button"
                          onClick={() => onDeselectFile(sf.id)}
                          className="text-slate-400 hover:text-rose-500 transition-colors ml-0.5"
                        >
                          <X size={11} />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-purple-50/70 border border-purple-200/60 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Search size={14} className="text-purple-600 flex-shrink-0" />
                  <span className="truncate text-slate-700">
                    <strong className="text-purple-900 font-semibold">Smart Query Routing:</strong>{" "}
                    Drive-related questions search relevant documents; general questions are answered directly.
                  </span>
                </div>
                <span className="bg-purple-100 text-purple-700 font-semibold text-[10px] px-2.5 py-0.5 rounded-full flex-shrink-0">
                  Smart Index Mode
                </span>
              </div>
            )}
          </div>}
        </>
      )}

      {/* 3. Messages Stream */}
      <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5 scrollbar-thin scrollbar-thumb-slate-200">
        {(!activeSessionId || sessions.length === 0) && (!compactWorkspace || isGeneralMode) ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 px-4 text-center my-auto animate-fade-in">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl border border-rose-200/80 bg-rose-50 text-[#bd1e1e] shadow-sm shadow-red-900/10">
              <MessageSquare size={30} />
            </div>
            <h3 className="font-heading text-lg font-bold text-slate-800 mb-1.5">
              {isGeneralMode ? "General Knowledge Assistant" : "No Active Chat Session"}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mb-6 leading-relaxed">
              {isGeneralMode
                ? "Start a conversation to ask questions, solve programming problems, or explore concepts with AI Assistant."
                : "Start a new conversation to ask questions about your documents, analyze spreadsheets, or chat with AI Drive Assistant."}
            </p>
            <button
              type="button"
              onClick={() => createNewSession("New Chat")}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#bd1e1e] px-6 py-3 text-xs font-bold text-white shadow-lg shadow-red-900/15 transition-all hover:bg-[#a71919] active:scale-95 cursor-pointer"
            >
              <Plus size={16} />
              <span>Start Chat</span>
            </button>
          </div>
        ) : (
          (messages.length > 0 ? messages : [getWelcomeMessage(isGeneralMode)]).map((msg) => {
          const isUser = msg.sender === "user";

          if (isUser) {
            return (
              <div key={msg.id} className="flex flex-col items-end gap-1 self-end max-w-[80%] animate-slide-up">
                {/* User Header */}
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 pr-1">
                  <span>{msg.time || "12:34 PM"}</span>
                  <span className="font-medium text-slate-600">You</span>
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center">
                    U
                  </span>
                </div>

                {/* User Bubble (matching royal blue bubble in screenshot) */}
                <div className="bg-blue-600 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-xs shadow-sm leading-relaxed">
                  {msg.text}
                </div>
              </div>
            );
          }

          // Assistant message
          return (
            <div key={msg.id} className="flex items-start gap-3 self-start max-w-[85%] animate-slide-up">
              {/* AI Avatar */}
              <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs mt-0.5">
                <Sparkles size={14} />
              </div>

              {/* Message Container */}
              <div className="flex flex-col gap-1 min-w-0">
                {/* Assistant Header */}
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="font-bold text-slate-800">AI Drive Assistant</span>
                  <span className="text-slate-400 text-[10px]">{msg.time || "Just now"}</span>
                </div>

                {/* Bubble (clean white card with subtle border) */}
                <div className="bg-white border border-slate-200/80 rounded-2xl rounded-tl-sm p-4 text-xs text-slate-700 leading-relaxed shadow-xs">
                  {/* Auto-discovered source files banner (Only in Drive Mode) */}
                  {!isGeneralMode && msg.answerSource !== "guardrail_protection" && msg.autoDiscovered && msg.candidateFiles?.length > 0 && (
                    <div className="mb-2.5 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50/70 border border-blue-200/60 text-xs text-blue-900">
                      <Search size={13} className="text-blue-600 flex-shrink-0" />
                      <span>
                        <strong>Identified Document(s):</strong> {msg.candidateFiles.join(", ")}
                      </span>
                    </div>
                  )}

                  {msg.answerSource && (
                    <div className="mb-1">
                      {isGeneralMode || msg.answerSource === "general_knowledge" ? (
                        <span className="inline-flex w-fit rounded-full bg-indigo-50 border border-indigo-200/70 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                          Direct AI Response
                        </span>
                      ) : msg.answerSource === "guardrail_protection" ? (
                        <span className="inline-flex w-fit rounded-full bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700">
                          Privacy Guardrail Protected
                        </span>
                      ) : msg.answerSource === "google_drive" ? (
                        <span className="inline-flex w-fit rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          Based on Google Drive documents
                        </span>
                      ) : msg.answerSource === "insufficient_drive_evidence" ? (
                        <span className="inline-flex w-fit rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          No sufficient document evidence
                        </span>
                      ) : (
                        <span className="inline-flex w-fit rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          Assistant information
                        </span>
                      )}
                    </div>
                  )}
                  <MarkdownRenderer content={msg.text} />

                  {msg.answerSource === "general_knowledge" && !msg.fromDriveSearch && msg.originalQuery && !isGeneralMode && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Answered from general knowledge.</span>
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleForceDriveSearch(msg)}
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                      >
                        <Search size={11} />
                        Search Drive documents instead
                      </button>
                    </div>
                  )}

                  {msg.needsGeneralConfirmation && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleGeneralConfirmation(msg, true)}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                      >
                        Yes, answer generally
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleGeneralConfirmation(msg, false)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                      >
                        No, clarify query
                      </button>
                    </div>
                  )}

                  {/* Confidential Notice */}
                  {msg.blockedFiles?.length > 0 && (
                    <div className="mt-3 bg-rose-50 border-l-4 border-rose-500 rounded-lg px-3.5 py-2.5">
                      <div className="flex items-center gap-1.5 font-semibold text-xs text-rose-800 mb-1">
                        <AlertTriangle size={13} className="text-rose-600" />
                        Privacy Notice — Sensitive Information Protected
                      </div>
                      {msg.blockedFiles.map((b, bi) => (
                        <p key={bi} className="text-[11px] text-rose-700 mt-0.5">
                          • <strong>{b.name}</strong>: {b.reason}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Citations */}
                  {msg.citations?.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-100">
                      <span className="text-[10px] font-semibold text-slate-400 block mb-1 uppercase tracking-wider">
                        Referenced Sources:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.citations.map((c, ci) => (
                          <span
                            key={ci}
                            className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md text-[11px] font-mono"
                          >
                            <FileText size={11} className="text-blue-500" />
                            {c?.file_name} ({Math.round((c?.similarity ?? 0) * 100)}% match)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bottom Bar: Security Notice & Action Icons (matching screenshot) */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3 text-[11px] text-slate-400">
                    <div className="flex items-center gap-1.5 text-emerald-700 font-medium text-[11px]">
                      <ShieldCheck size={13} className="text-emerald-600 flex-shrink-0" />
                      <span>Protected by built-in privacy and security checks</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="p-1 rounded hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
                        title="Copy answer"
                      >
                        {copiedId === msg.id ? (
                          <Check size={12} className="text-emerald-600" />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                      <button
                        type="button"
                        className="p-1 rounded hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
                        title="Helpful"
                      >
                        <ThumbsUp size={12} />
                      </button>
                    </div>
                  </div>
                  {msg.aiUsage && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      Your provider usage: {msg.aiUsage.prompt_tokens.toLocaleString()} input /{" "}
                      {msg.aiUsage.completion_tokens.toLocaleString()} output tokens
                      {" · "}
                      {msg.aiUsage.cost_usd === null
                        ? "Cost unavailable for this model"
                        : `${msg.aiUsage.cost_basis === "provider" ? "Provider-reported" : "Estimated"} cost $${Number(msg.aiUsage.cost_usd).toFixed(6)}`}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}

        {/* Processing Spinner Indicator */}
        {isProcessing && (
          <div className="flex items-start gap-3 self-start animate-fade-in">
            <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <Sparkles size={14} className="animate-spin" />
            </div>
            <div className="flex flex-col gap-1">
              <div className="bg-white border border-slate-200/80 rounded-2xl rounded-tl-sm px-4 py-2.5 text-xs text-slate-600 shadow-xs flex items-center gap-2.5">
                <div className="w-3.5 h-3.5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                <span>
                  {isGeneralMode
                    ? "Generating answer..."
                    : "Checking files and preparing your answer..."}
                </span>
                <button
                  type="button"
                  onClick={onCancelQuery}
                  className="ml-2 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Cancel the current query"
                >
                  <Square size={10} fill="currentColor" />
                  Cancel
                </button>
              </div>
              {!isGeneralMode && (
                <p className="mt-0.5 ml-1 text-[10px] leading-relaxed text-slate-400">
                  First-time checks and indexing can take longer. Safe files are indexed to speed up follow-up questions.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Clear Chat Button at the end of each chat */}
        {messages.length > 1 && (
          <div className="flex justify-center my-3 animate-fade-in">
            <button
              type="button"
              onClick={handleClearChat}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-slate-500 bg-slate-100 hover:bg-slate-200 hover:text-rose-600 border border-slate-200/80 transition-all shadow-2xs cursor-pointer"
              title="Clear all messages in this chat session"
            >
              <RotateCcw size={12} />
              <span>Clear Chat</span>
            </button>
          </div>
        )}

        {/* Auto-scroll anchor */}
        <div ref={messagesEndRef} />
      </div>

      {/* 4. Bottom Input Bar & Suggestion Pills (matching screenshot) */}
      <div className={`border-t border-slate-100 bg-white ${
        compactWorkspace ? "px-3 py-3 sm:px-5 sm:py-4" : "px-6 py-4"
      }`}>
        <form onSubmit={handleSend} className="relative flex items-center">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="w-full bg-slate-50/80 border border-slate-200/90 rounded-2xl pl-9 pr-24 py-2.5 text-xs text-slate-800 placeholder-slate-400 outline-none transition-all focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 font-sans"
            placeholder={
              isGeneralMode
                ? "Ask any question on programming, drafting, math, or concepts..."
                : selectedFiles.length > 0
                ? `Ask anything about ${selectedFiles.length === 1 ? selectedFiles[0].name : `${selectedFiles.length} selected files`}...`
                : "Ask a question — I'll answer generally or search relevant Drive files..."
            }
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            disabled={isProcessing}
          />

          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            <span className="text-[10px] text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded font-mono shadow-2xs">
              Enter ↵
            </span>
            <button
              type="submit"
              disabled={isProcessing || !inputQuery.trim()}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#bd1e1e] text-white shadow-sm shadow-red-900/15 transition-all hover:bg-[#a71919] active:bg-[#991b1b] disabled:opacity-40 disabled:shadow-none cursor-pointer"
              title="Submit query"
            >
              <Send size={13} className="ml-0.5" />
            </button>
          </div>
        </form>

        {/* Suggestion Pills below input (Only in Google Drive Mode) */}
        {(
          <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto scrollbar-none text-xs">
            <span className="text-[11px] text-slate-400 font-medium mr-0.5 flex-shrink-0">
              Try asking:
            </span>
            {(isGeneralMode
              ? ["Debug a Python function", "Draft an executive summary", "Explain system architecture"]
              : ["Summarize my documents", "Find important agreements", "Analyze my files"]
            ).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => handleSuggestionClick(suggestion)}
                className="flex-shrink-0 rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 text-[11px] text-slate-600 shadow-2xs transition-colors hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
      </>
      )}

      {/* ── Import Session Modal (Cross-Mode & External File Import) ── */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden flex flex-col max-h-[85vh] animate-scale-in">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-600 shadow-2xs">
                  <ArrowDownToLine size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 font-heading">
                    Import Chat Session
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Import to {isGeneralMode ? "General Questions" : "Google Drive"} Mode
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {importSuccessMsg ? (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
                  <span>{importSuccessMsg}</span>
                </div>
              ) : null}

              <div className="text-[11px] text-slate-600 bg-blue-50/60 border border-blue-200/70 rounded-xl p-3 leading-relaxed">
                {isGeneralMode ? (
                  <>
                    Available sessions from your <strong>Google Drive Mode</strong>. Importing creates a copy in General Questions mode so you can continue exploring concepts or coding.
                  </>
                ) : (
                  <>
                    Available sessions from your <strong>General Questions Mode</strong>. Importing creates a copy in Google Drive mode so you can ground the conversation against your Drive documents.
                  </>
                )}
              </div>

              {/* Sessions List from other mode */}
              <div>
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                  {isGeneralMode ? "Google Drive Mode Sessions" : "General Questions Sessions"}
                </span>

                {isLoadingOtherSessions ? (
                  <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                    <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                    <span>Loading sessions...</span>
                  </div>
                ) : otherModeSessions.length === 0 ? (
                  <div className="py-6 px-4 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-400">
                    No sessions found in {isGeneralMode ? "Google Drive" : "General Questions"} mode yet.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {otherModeSessions.map((os) => (
                      <div
                        key={os.id}
                        className="p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {os.title || "Untitled Chat"}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                            <span>{os.message_count} messages</span>
                            <span>•</span>
                            <span>
                              {os.updated_at
                                ? new Date(os.updated_at).toLocaleDateString([], {
                                    month: "short",
                                    day: "numeric",
                                  })
                                : "Recent"}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={importingSessionId === os.id}
                          onClick={() => handleImportSession(os.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
                        >
                          {importingSessionId === os.id ? (
                            <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <ArrowDownToLine size={12} />
                          )}
                          <span>Import</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Alternative: JSON file upload */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  Or import from exported file:
                </span>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".json"
                  onChange={handleImportJsonFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload size={12} className="text-slate-500" />
                  <span>Choose JSON</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
