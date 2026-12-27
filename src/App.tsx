import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Sparkles,
  Send,
  Trash2,
  Copy,
  Check,
  Cpu,
  User,
  Bot,
  MessageSquare,
  Plus,
  Compass,
  Code,
  BookOpen,
  ArrowUp,
  Brain,
  Settings,
  HelpCircle,
  LogOut,
  LogIn,
  Lock,
  Menu,
  X,
  Pencil,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Edit2,
  RotateCcw,
  Paperclip,
  Image as ImageIcon,
  FileText,
  File,
  Download,
  Maximize2,
  Eye,
  FolderGit2,
  Wand2,
  Network,
  Layers,
  AlertCircle,
  RefreshCw,
  FolderPlus,
  Play,
  QrCode,
  AudioLines,
  Loader2,
  Search,
  Pin,
  Archive,
  ArchiveRestore,
  Globe,
  ExternalLink,
  ThumbsUp,
  ThumbsDown,
  ChevronDown,
  ChevronUp,
  Square,
  ArrowDown,
  EyeOff,
  GitBranch,
  BookMarked,
  Keyboard,
  SlidersHorizontal
} from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, signInWithGoogle, logout } from "./firebase";
import { 
  saveConversation as firestoreSaveConversation, 
  deleteConversationDoc, 
  syncLocalConversationsToCloud,
  loadConversations,
  Project,
  CustomGem,
  saveProject,
  loadProjects,
  deleteProjectDoc,
  saveCustomGem,
  loadCustomGems,
  deleteCustomGemDoc,
  loadUserMemorySettings,
  saveUserMemorySettings,
  saveMessageFeedback,
  sanitizeWebUrl,
  sanitizeSources,
  type UserMemorySettings,
  type WebSource,
  type MessageFeedbackRating
} from "./db";
import {
  playSpeech,
  stopSpeech,
  DetectedLang,
  VOICE_ACTORS,
  getSavedVoiceActorId,
  saveVoiceActorId
} from "./utils/speech";
import { SpeechToTextInput } from "./components/SpeechToTextInput";
import { useSpeechToText } from "./utils/useSpeechToText";
import { LiveCanvasModal } from "./components/LiveCanvasModal";
import { GemsModal, BUILT_IN_GEMS } from "./components/GemsModal";
import { ProjectsModal } from "./components/ProjectsModal";
import { MindmapModal } from "./components/MindmapModal";
import { TelegramBotModal } from "./components/TelegramBotModal";
import { WebsiteQrModal } from "./components/WebsiteQrModal";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { PWAInstallBanner } from "./components/PWAInstallBanner";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { apiUrl, safeJsonResponse } from "./utils/api";
import { SoftMarkdown } from "./components/SoftMarkdown";
import { VoiceStudioModal, VoiceStudioTab } from "./components/VoiceStudioModal";
import { ModelSelector } from "./components/ModelSelector";
import { LiveVoiceModal } from "./components/LiveVoiceModal";
import {
  OsonModel,
  getSavedModelId,
  saveModelId,
  getModelById,
} from "./utils/models";
import { safeGetItem, safeSetItem, safeRemoveItem } from "./utils/safeStorage";
import { useAppRouter } from "./utils/router";
import {
  fetchCurrentTelegramUser,
  logoutTelegramUser,
  type TelegramUserProfile,
} from "./utils/telegramAuth";
import { LoginPage, RegisterPage } from "./components/AuthPages";
import { TermsPage, PrivacyPage } from "./components/LegalPages";
import { SettingsPage } from "./components/SettingsPage";
import { NotFoundPage } from "./components/NotFoundPage";
import { SearchChatsModal } from "./components/SearchChatsModal";
import { ExportChatMenu } from "./components/ExportChatMenu";
import { ShareChatModal } from "./components/ShareChatModal";
import { SharedChatPage } from "./components/SharedChatPage";
import { PromptLibraryModal } from "./components/PromptLibraryModal";
import { ShortcutsModal } from "./components/ShortcutsModal";

export interface FileAttachment {
  name: string;
  type: string;
  data: string;
  size: number;
}

// Chat Message structure
interface Message {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: Date | string;
  attachments?: FileAttachment[];
  sources?: WebSource[];
  feedback?: MessageFeedbackRating | null;
  feedbackNote?: string;
}

// Conversation structure
interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date | string;
  userId?: string;
  pinned?: boolean;
  archived?: boolean;
}

// Quick prompts for the home screen
interface QuickPrompt {
  icon: any;
  title: string;
  subtitle: string;
  prompt: string;
}

export default function App() {
  // LocalStorage keys
  const CONVS_KEY = "osonai_conversations";
  const ACTIVE_CONV_KEY = "osonai_active_conv_id";
  const GEMS_KEY = "osonai_custom_gems";
  const PROJECTS_KEY = "osonai_projects";
  const MEMORY_KEY = "osonai_memory_settings";

  // URL Router
  const { route, navigate } = useAppRouter();

  // Auth State (Firebase + Telegram bot session)
  const [user, setUser] = useState<any | null>(null);
  const [telegramUser, setTelegramUser] = useState<TelegramUserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Conversations list
  const [conversations, setConversations] = useState<Conversation[]>([]);

  // Active conversation ID
  const [activeId, setActiveId] = useState<string | null>(() => {
    return route.conversationId || safeGetItem(ACTIVE_CONV_KEY);
  });

  const [inputMsg, setInputMsg] = useState("");
  const [isAiPending, setIsAiPending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // Responsive Layout States (YouTube-like sidebar collapse and mobile drawer)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Official AI Features: Search, Share, Archive, Web Search, Memory, Feedback, Temp Chat, Prompts, Shortcuts
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isPromptLibraryOpen, setIsPromptLibraryOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isArchiveExpanded, setIsArchiveExpanded] = useState(false);
  const [isWebSearchEnabled, setIsWebSearchEnabled] = useState(false);
  const [isTempChat, setIsTempChat] = useState(false);
  const [tempConv, setTempConv] = useState<Conversation | null>(null);
  const [refineMenuMsgId, setRefineMenuMsgId] = useState<string | null>(null);
  const [memorySettings, setMemorySettings] = useState<UserMemorySettings>(() => {
    try {
      const saved = safeGetItem(MEMORY_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          memoryEnabled: parsed.memoryEnabled !== false,
          memoryFacts: Array.isArray(parsed.memoryFacts) ? parsed.memoryFacts : [],
          customInstructions: typeof parsed.customInstructions === "string" ? parsed.customInstructions : "",
        };
      }
    } catch {}
    return { memoryEnabled: true, memoryFacts: [], customInstructions: "" };
  });
  const [dislikeDraft, setDislikeDraft] = useState<{
    convId: string;
    msgId: string;
    reason: string;
    note: string;
  } | null>(null);

  // Conversation rename states
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>("");

  // Theme states ("light" or "dark")
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return (safeGetItem("osonai_theme") as "light" | "dark") || "light";
  });

  const toggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    safeSetItem("osonai_theme", nextTheme);
  };

  // Sync Tailwind v4 .dark class on <html> so all dark:* utilities follow app theme
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#13161d" : "#f7f8fa");
    }
  }, [theme]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = composerTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [inputMsg]);

  // Close refine menu when clicking outside
  useEffect(() => {
    if (!refineMenuMsgId) return;
    const onClick = () => setRefineMenuMsgId(null);
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, [refineMenuMsgId]);

  // Track the ID of a freshly arrived AI message for smooth streaming reveal
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);

  // Neural Voice Actor (TTS) state
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [loadingSpeechMsgId, setLoadingSpeechMsgId] = useState<string | null>(null);
  const [speakingLang, setSpeakingLang] = useState<DetectedLang | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(() => getSavedVoiceActorId());
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [voiceModalTab, setVoiceModalTab] = useState<VoiceStudioTab>("mp3");

  // Selectable AI Model & Live Voice Conversation states
  const [selectedModelId, setSelectedModelId] = useState<OsonModel["id"]>(() => getSavedModelId());
  const [isLiveModalOpen, setIsLiveModalOpen] = useState(false);
  const activeModel = getModelById(selectedModelId);

  const handleSelectModel = (id: OsonModel["id"]) => {
    setSelectedModelId(id);
    saveModelId(id);
  };

  const activeVoiceActor = VOICE_ACTORS.find((v) => v.id === selectedVoiceId) || VOICE_ACTORS[0];

  const handleSelectVoice = (voiceId: string) => {
    setSelectedVoiceId(voiceId);
    saveVoiceActorId(voiceId);
  };

  // Edit user message state
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState<string>("");

  // Attachments & Preview states
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);

  // Gems & Personas State
  const [customGems, setCustomGems] = useState<CustomGem[]>([]);
  const [activeGem, setActiveGem] = useState<CustomGem | null>(null);
  const [isGemsModalOpen, setIsGemsModalOpen] = useState(false);

  // Projects / Workspaces State
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState(false);

  // Live Canvas Sandbox Modal State
  const [liveCanvasCode, setLiveCanvasCode] = useState<{ code: string; language: string } | null>(null);

  // Mindmap Visualizer State
  const [mindmapSource, setMindmapSource] = useState<string | null>(null);

  // Prompt Enhancer State
  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState(false);

  // Telegram Bot Integration Modal State
  const [isTelegramModalOpen, setIsTelegramModalOpen] = useState(false);

  // Website QR Code Modal State (for listeners & presentation)
  const [isWebsiteQrModalOpen, setIsWebsiteQrModalOpen] = useState(false);

  // Speech-to-Text (STT) Hook & Handlers
  const {
    isRecording: isSttRecording,
    isTranscribing: isSttTranscribing,
    formattedDuration: sttDuration,
    audioLevel: sttAudioLevel,
    fullLiveTranscript: sttLiveTranscript,
    selectedLang: sttLang,
    setSelectedLang: setSttLang,
    errorMsg: sttError,
    startRecording: startSttRecording,
    stopRecording: stopSttRecording,
    cancelRecording: cancelSttRecording,
    // Audio device & sensitivity settings
    audioDevices: sttAudioDevices,
    selectedDeviceId: sttSelectedDeviceId,
    setSelectedDeviceId: setSttSelectedDeviceId,
    refreshDevices: refreshSttDevices,
    sensitivity: sttSensitivity,
    setSensitivity: setSttSensitivity,
    threshold: sttThreshold,
    setThreshold: setSttThreshold,
    noiseSuppression: sttNoiseSuppression,
    setNoiseSuppression: setSttNoiseSuppression,
    echoCancellation: sttEchoCancellation,
    setEchoCancellation: setSttEchoCancellation,
    resetSettings: resetSttSettings,
    isTestingMic: isSttTestingMic,
    toggleMicTest: toggleSttMicTest,
    testAudioLevel: sttTestAudioLevel,
  } = useSpeechToText();

  const handleSttApply = async () => {
    const finalText = await stopSttRecording();
    if (finalText && finalText.trim()) {
      setInputMsg((prev) => (prev ? `${prev.trim()} ${finalText.trim()}` : finalText.trim()));
    }
  };

  const handleSttSend = async () => {
    const finalText = await stopSttRecording();
    const textToSend = (inputMsg ? `${inputMsg.trim()} ${finalText || ""}` : (finalText || "")).trim();
    if (textToSend) {
      handleSendMessage(textToSend);
      setInputMsg("");
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file: File) => {
      if (file.size > 25 * 1024 * 1024) {
        alert(`'${file.name}' faylining hajmi o'ta katta (Maksimal: 25MB).`);
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          setAttachments((prev) => [
            ...prev,
            {
              name: file.name,
              type: file.type || "application/octet-stream",
              data: result,
              size: file.size
            }
          ]);
        }
      };
      reader.readAsDataURL(file);
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const speakText = (text: string, msgId: string) => {
    setSpeechError(null);

    if (speakingMsgId === msgId || loadingSpeechMsgId === msgId) {
      stopSpeech();
      setSpeakingMsgId(null);
      setLoadingSpeechMsgId(null);
      setSpeakingLang(null);
      return;
    }

    playSpeech(text, selectedVoiceId, {
      onLoading: (lang) => {
        setLoadingSpeechMsgId(msgId);
        setSpeakingMsgId(null);
        setSpeakingLang(lang);
      },
      onStart: (lang) => {
        setLoadingSpeechMsgId(null);
        setSpeakingMsgId(msgId);
        setSpeakingLang(lang);
      },
      onEnd: () => {
        setLoadingSpeechMsgId(null);
        setSpeakingMsgId(null);
        setSpeakingLang(null);
      },
      onError: (message) => {
        setLoadingSpeechMsgId(null);
        setSpeakingMsgId(null);
        setSpeakingLang(null);
        setSpeechError(message);
        window.setTimeout(() => {
          setSpeechError((prev) => (prev === message ? null : prev));
        }, 4500);
      },
    });
  };

  // Auth state change listener & cloud data sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
      
      if (currentUser) {
        // Load cloud conversations, projects, custom gems, and memory settings
        const [cloudConvs, cloudProjects, cloudGems, cloudMemory] = await Promise.all([
          loadConversations(currentUser.uid),
          loadProjects(currentUser.uid),
          loadCustomGems(currentUser.uid),
          loadUserMemorySettings(currentUser.uid),
        ]);

        setProjects(cloudProjects);
        setCustomGems(cloudGems);
        if (cloudMemory) {
          setMemorySettings(cloudMemory);
        }
        
        // If the user has local conversations, sync them
        const localSaved = safeGetItem(CONVS_KEY);
        if (localSaved) {
          try {
            const localParsed = JSON.parse(localSaved);
            const meaningfulLocal = localParsed.filter((c: any) => 
              c.messages.length > 1 || (c.messages.length === 1 && c.messages[0].id !== "welcome")
            );
            
            if (meaningfulLocal.length > 0) {
              await syncLocalConversationsToCloud(currentUser.uid, meaningfulLocal);
              safeRemoveItem(CONVS_KEY);
              const mergedConvs = await loadConversations(currentUser.uid);
              setConversations(mergedConvs);
              return;
            }
          } catch (e) {
            console.error("Local sync error:", e);
          }
        }
        
        setConversations(cloudConvs);
      } else {
        // Logged out: load from localstorage
        const saved = safeGetItem(CONVS_KEY);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            setConversations(parsed);
          } catch (e) {
            console.error(e);
          }
        } else {
          setConversations([]);
        }

        const savedProjects = safeGetItem(PROJECTS_KEY);
        if (savedProjects) {
          try { setProjects(JSON.parse(savedProjects)); } catch(e){}
        }

        const savedGems = safeGetItem(GEMS_KEY);
        if (savedGems) {
          try { setCustomGems(JSON.parse(savedGems)); } catch(e){}
        }
      }
    });
    
    return () => unsubscribe();
  }, []);

  // Restore Telegram verified cookie session on mount (no localStorage token)
  useEffect(() => {
    let active = true;
    fetchCurrentTelegramUser().then((tg) => {
      if (active && tg) setTelegramUser(tg);
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep section modals synced with URL routes
  useEffect(() => {
    setIsVoiceModalOpen(route.name === "voice");
    setIsLiveModalOpen(route.name === "live-voice");
    setIsGemsModalOpen(route.name === "gems");
    setIsProjectsModalOpen(route.name === "projects");
    setIsTelegramModalOpen(route.name === "telegram");
  }, [route.name]);

  // Deep-link /c/:conversationId selection
  useEffect(() => {
    if (route.name === "chat" && route.conversationId) {
      if (conversations.some((c) => c.id === route.conversationId)) {
        setActiveId(route.conversationId);
      }
    }
  }, [route.name, route.conversationId, conversations]);

  const handleCloseSectionRoute = () => {
    if (route.name !== "chat") {
      navigate(activeId ? `/c/${encodeURIComponent(activeId)}` : "/");
    }
  };

  const handleUnifiedLogout = async () => {
    if (user) {
      await logout().catch(() => {});
    }
    if (telegramUser) {
      await logoutTelegramUser();
      setTelegramUser(null);
    }
    navigate("/");
  };

  // Sync to localstorage (only if NOT logged in)
  useEffect(() => {
    if (!user && conversations.length > 0) {
      safeSetItem(CONVS_KEY, JSON.stringify(conversations));
    }
  }, [conversations, user]);

  useEffect(() => {
    if (!user) {
      safeSetItem(PROJECTS_KEY, JSON.stringify(projects));
      safeSetItem(GEMS_KEY, JSON.stringify(customGems));
    }
  }, [projects, customGems, user]);

  useEffect(() => {
    if (activeId) {
      safeSetItem(ACTIVE_CONV_KEY, activeId);
    } else {
      safeRemoveItem(ACTIVE_CONV_KEY);
    }
  }, [activeId]);

  // Current active conversation structure (ephemeral tempConv when Temporary Chat is on)
  const activeConv = isTempChat
    ? tempConv
    : conversations.find((c) => c.id === activeId) || null;

  // Auto-sync active conversation to Firestore on change (skip Temporary Chat!)
  useEffect(() => {
    if (user && !isTempChat && activeConv) {
      firestoreSaveConversation({
        id: activeConv.id,
        title: activeConv.title,
        pinned: Boolean(activeConv.pinned),
        archived: Boolean(activeConv.archived),
        messages: activeConv.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          timestamp: typeof m.timestamp === "string" ? m.timestamp : m.timestamp.toISOString(),
          attachments: m.attachments || [],
          ...(m.sources && m.sources.length > 0 ? { sources: sanitizeSources(m.sources) } : {}),
          ...(m.feedback === "up" || m.feedback === "down" ? { feedback: m.feedback } : {}),
          ...(m.feedbackNote ? { feedbackNote: m.feedbackNote } : {}),
        })),
        createdAt: typeof activeConv.createdAt === "string" ? activeConv.createdAt : activeConv.createdAt.toISOString(),
        userId: user.uid
      });
    }
  }, [conversations, activeId, user, isTempChat]);

  const handleSaveMemorySettings = async (next: UserMemorySettings) => {
    setMemorySettings(next);
    safeSetItem(MEMORY_KEY, JSON.stringify(next));
    if (user) {
      await saveUserMemorySettings(user.uid, next);
    }
  };

  // Scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages, isAiPending]);

  // Quick prompt suggestions tailored to active persona/project
  const suggestions: QuickPrompt[] = activeGem?.id === "gem-coder" ? [
    { icon: Code, title: "React & Tailwind", subtitle: "Zamonaviy Glassmorphism UI", prompt: "React va Tailwind CSS yordamida zamonaviy Glassmorphism kartochkasi va interaktiv animatsiyali komponent kodini yozib ber." },
    { icon: Brain, title: "API Arxitekturasi", subtitle: "Express REST API va xavfsizlik", prompt: "JWT autentifikatsiyasi va rate limiting bilan himoyalangan Node.js Express API arxitekturasini tuzib ber." },
    { icon: Compass, title: "Algoritm", subtitle: "Optimizatsiya va Binary Search", prompt: "Binary search algoritmini va uning vaqt murakkabligini vizual misol bilan tushuntirib ber." }
  ] : [
    {
      icon: Code,
      title: "Kod yozish & Sandbox",
      subtitle: "HTML/CSS da neon tugma yaratib ber",
      prompt: "Menga HTML va CSS yordamida ajoyib neon effektiga ega, hover qilganda reaktiv o'zgaradigan tugma kodini yozib ber."
    },
    {
      icon: Compass,
      title: "Sayohat rejasi",
      subtitle: "Samarqand bo'ylab 3 kunlik sayohat",
      prompt: "Samarqand shahrini 3 kun davomida aylanib ko'rish uchun mukammal sayohat marshruti va rejasi tuzib ber."
    },
    {
      icon: Brain,
      title: "G'oya & Startap",
      subtitle: "Mobil ilova uchun yangi startap",
      prompt: "O'zbekiston bozori uchun hozirda dolzarb bo'lgan 3 ta foydali mobil ilova startap g'oyasini taqdim et."
    },
    {
      icon: BookOpen,
      title: "Tushuntirish",
      subtitle: "Kvant fizikasini bolalarga tushuntir",
      prompt: "Kvant fizikasi nima ekanligini 10 yoshli bolaga tushunarli bo'lgan sodda o'xshatishlar bilan tushuntirib ber."
    }
  ];

  const makeTempConversation = (): Conversation => ({
    id: `temp_${Date.now().toString(36)}`,
    title: "Vaqtinchalik suhbat",
    messages: [
      {
        id: "welcome",
        role: "model",
        text: "Bu **vaqtinchalik suhbat** — u tarixga saqlanmaydi va xotirangizga ta’sir qilmaydi.",
        timestamp: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
  });

  // Start a new blank conversation
  const createNewChat = (syncUrl = true) => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
      chatAbortRef.current = null;
      setIsAiPending(false);
    }
    setIsTempChat(false);
    setTempConv(null);
    const newId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const newConv: Conversation = {
      id: newId,
      title: "Yangi suhbat",
      messages: [
        {
          id: "welcome",
          role: "model",
          text: activeGem 
            ? `Salom! Men **${activeGem.name}** sifatida xizmatingizdaman. ${activeGem.description}\n\nQanday vazifa ustida ishlaymiz?`
            : "Salom! Men **OsonAI** — sizning universal sun'iy intellekt hamrohingizman. Matnlar yozish, dasturlash, hisob-kitoblar, loyihalash va tahlilda yordam beraman. Bugun nima haqida suhbatlashamiz?",
          timestamp: new Date().toISOString()
        }
      ],
      createdAt: new Date().toISOString(),
      userId: user ? user.uid : undefined
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveId(newId);
    if (syncUrl && route.name === "chat") {
      navigate(`/c/${encodeURIComponent(newId)}`);
    }
    window.setTimeout(() => composerTextareaRef.current?.focus(), 40);
  };

  const toggleTempChat = () => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
      chatAbortRef.current = null;
      setIsAiPending(false);
    }
    if (isTempChat) {
      setIsTempChat(false);
      setTempConv(null);
    } else {
      setIsTempChat(true);
      setTempConv(makeTempConversation());
      if (route.name !== "chat") navigate("/");
    }
    window.setTimeout(() => composerTextareaRef.current?.focus(), 40);
  };

  const handleStopGeneration = () => {
    if (chatAbortRef.current) {
      chatAbortRef.current.abort();
      chatAbortRef.current = null;
    }
    setIsAiPending(false);
  };

  const handleForkConversation = (msgIndex: number) => {
    if (!activeConv) return;
    const sliced = activeConv.messages.slice(0, msgIndex + 1);
    const newId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const forked: Conversation = {
      id: newId,
      title: `${activeConv.title.slice(0, 22)} · nusxa`,
      messages: sliced.map((m) => ({ ...m })),
      createdAt: new Date().toISOString(),
      userId: user ? user.uid : undefined,
    };
    setIsTempChat(false);
    setTempConv(null);
    setConversations((prev) => [forked, ...prev]);
    setActiveId(newId);
    navigate(`/c/${encodeURIComponent(newId)}`);
    setSpeechError("Suhbat shu joydan nusxalandi!");
    window.setTimeout(() => setSpeechError(null), 2600);
  };

  // Global keyboard shortcuts (Ctrl+Shift+O = New chat, Ctrl+K = Search, Ctrl+Shift+P = Temp, Ctrl+Shift+S = Sidebar, Ctrl+Shift+I = Web search, Ctrl+/ = Help)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && e.shiftKey && key === "o") {
        e.preventDefault();
        if (route.name !== "chat") navigate("/");
        createNewChat(true);
        return;
      }
      if (mod && !e.shiftKey && key === "k") {
        e.preventDefault();
        setIsSearchModalOpen((v) => !v);
        return;
      }
      if (mod && e.shiftKey && key === "p") {
        e.preventDefault();
        toggleTempChat();
        return;
      }
      if (mod && e.shiftKey && key === "s") {
        e.preventDefault();
        setIsSidebarCollapsed((v) => !v);
        return;
      }
      if (mod && e.shiftKey && key === "i") {
        e.preventDefault();
        setIsWebSearchEnabled((v) => !v);
        return;
      }
      if (mod && key === "/") {
        e.preventDefault();
        setIsShortcutsOpen((v) => !v);
        return;
      }
      if (e.key === "Escape" && isAiPending) {
        handleStopGeneration();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Ensure we have at least one active conversation
  useEffect(() => {
    if (conversations.length === 0) {
      createNewChat(false);
    } else if (!activeId || !conversations.some((c) => c.id === activeId)) {
      if (route.name === "chat" && route.conversationId && isAuthLoading) return;
      setActiveId(conversations[0].id);
    }
  }, [conversations, activeId, route.name, route.conversationId, isAuthLoading]);

  // Handle Smart Prompt Enhancer
  const handleEnhancePrompt = async () => {
    if (!inputMsg.trim() || isEnhancingPrompt) return;
    setIsEnhancingPrompt(true);
    try {
      const res = await fetch(apiUrl("/api/enhance-prompt"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: inputMsg })
      });
      const data = await safeJsonResponse(res);
      if (res.ok && data.enhancedPrompt) {
        setInputMsg(data.enhancedPrompt);
      }
    } catch (e) {
      console.error("Enhance error:", e);
    } finally {
      setIsEnhancingPrompt(false);
    }
  };

  // Send message
  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText !== undefined ? customText.trim() : inputMsg.trim();
    if ((!textToSend && attachments.length === 0) || isAiPending) return;

    if (customText === undefined) {
      setInputMsg("");
    }

    const currentAttachments = [...attachments];
    setAttachments([]);

    // Prepare message IDs
    const userMsgId = Math.random().toString();
    const newUserMsg: Message = {
      id: userMsgId,
      role: "user",
      text: textToSend,
      timestamp: new Date().toISOString(),
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined
    };

    const isCurrentTemp = isTempChat && Boolean(tempConv);
    let targetConvId = isCurrentTemp ? tempConv!.id : activeId;
    let activeMessagesForHistory: Message[] = [];

    if (isCurrentTemp) {
      const isFirstRealMsg =
        tempConv!.messages.length === 1 && tempConv!.messages[0].id === "welcome";
      const updatedMsgs = isFirstRealMsg ? [newUserMsg] : [...tempConv!.messages, newUserMsg];
      activeMessagesForHistory = updatedMsgs;
      setTempConv({
        ...tempConv!,
        title: "Vaqtinchalik suhbat",
        messages: updatedMsgs,
      });
    } else {
      let currentConversations = [...conversations];

      if (!targetConvId || !conversations.some((c) => c.id === targetConvId)) {
        const newId = `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        targetConvId = newId;
        const titleText =
          textToSend || (currentAttachments.length > 0 ? currentAttachments[0].name : "Yangi suhbat");
        const newConv: Conversation = {
          id: newId,
          title: titleText.length > 26 ? titleText.slice(0, 26) + "..." : titleText,
          messages: [newUserMsg],
          createdAt: new Date().toISOString(),
          userId: user ? user.uid : undefined,
        };
        currentConversations = [newConv, ...currentConversations];
        activeMessagesForHistory = [newUserMsg];
        setConversations(currentConversations);
        setActiveId(newId);
      } else {
        currentConversations = currentConversations.map((c) => {
          if (c.id === targetConvId) {
            const isFirstRealMsg = c.messages.length === 1 && c.messages[0].id === "welcome";
            const updatedMsgs = isFirstRealMsg ? [newUserMsg] : [...c.messages, newUserMsg];
            activeMessagesForHistory = updatedMsgs;
            const titleText =
              textToSend || (currentAttachments.length > 0 ? currentAttachments[0].name : "Yangi suhbat");
            const newTitle = isFirstRealMsg
              ? titleText.length > 26
                ? titleText.slice(0, 26) + "..."
                : titleText
              : c.title;

            return {
              ...c,
              title: newTitle,
              messages: updatedMsgs,
            };
          }
          return c;
        });
        setConversations(currentConversations);
      }
    }

    const abortController = new AbortController();
    chatAbortRef.current = abortController;
    setIsAiPending(true);

    try {
      const history = activeMessagesForHistory.map((m) => ({
        role: m.role,
        text: m.text,
        attachments: m.attachments,
      }));

      // Context injection from active Gem & Project
      const projectContextString = activeProject
        ? `FAOL LOYIHA: ${activeProject.title}\nTavsif: ${activeProject.description}\nMaxsus ko'rsatma: ${activeProject.customInstructions || ""}\n${
            activeProject.files && activeProject.files.length > 0
              ? `Loyiha bilimlari:\n` +
                activeProject.files.map((f) => `--- Fayl: ${f.name} ---\n${f.data}`).join("\n\n")
              : ""
          }`
        : undefined;

      const res = await fetch(apiUrl("/api/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abortController.signal,
        body: JSON.stringify({
          message: textToSend,
          history: history.slice(0, -1),
          attachments: currentAttachments,
          customSystemPrompt: activeGem?.systemPrompt || activeProject?.customInstructions,
          gemName: activeGem?.name,
          projectContext: projectContextString,
          modelId: selectedModelId,
          webSearch: isWebSearchEnabled,
          memoryFacts:
            !isCurrentTemp && memorySettings.memoryEnabled ? memorySettings.memoryFacts : [],
          customInstructions:
            !isCurrentTemp && memorySettings.memoryEnabled
              ? memorySettings.customInstructions
              : "",
        }),
      });

      const data = await safeJsonResponse(res);
      if (res.ok && data.reply) {
        if (data.webSearchFallback) {
          setSpeechError("Internet qidiruv limiti hozir band — oddiy rejimda javob berildi.");
          window.setTimeout(() => setSpeechError(null), 4500);
        }
        const safeSources = sanitizeSources(data.sources);
        const responseMsg: Message = {
          id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          role: "model",
          text: data.reply,
          timestamp: new Date().toISOString(),
          ...(safeSources.length > 0 ? { sources: safeSources } : {}),
        };

        setStreamingMsgId(responseMsg.id);
        if (isCurrentTemp) {
          setTempConv((prev) =>
            prev ? { ...prev, messages: [...prev.messages, responseMsg] } : prev
          );
        } else {
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id === targetConvId) {
                return {
                  ...c,
                  messages: [...c.messages, responseMsg],
                };
              }
              return c;
            })
          );
        }
      } else {
        throw new Error(data.error || "Something went wrong while generating the response.");
      }
    } catch (error: any) {
      if (error?.name === "AbortError") {
        return;
      }
      const errorMsg: Message = {
        id: `err_${Date.now().toString(36)}`,
        role: "model",
        text: `⚠️ Something went wrong while generating the response. Please reload the response.\n\nDetails: ${error.message || "Server connection failure"}`,
        timestamp: new Date().toISOString(),
      };

      if (isCurrentTemp) {
        setTempConv((prev) =>
          prev ? { ...prev, messages: [...prev.messages, errorMsg] } : prev
        );
      } else {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id === targetConvId) {
              return {
                ...c,
                messages: [...c.messages, errorMsg],
              };
            }
            return c;
          })
        );
      }
    } finally {
      if (chatAbortRef.current === abortController) {
        chatAbortRef.current = null;
      }
      setIsAiPending(false);
    }
  };

  // Reload the response (Regenerate from specific model turn)
  const handleReloadResponse = async (modelMsgIndex?: number) => {
    const isCurrentTemp = isTempChat && Boolean(tempConv);
    const activeC = isCurrentTemp ? tempConv : conversations.find((c) => c.id === activeId);
    if (!activeC || isAiPending || activeC.messages.length === 0) return;
    const targetConvId = activeC.id;

    let targetIdx = modelMsgIndex !== undefined ? modelMsgIndex : activeC.messages.length - 1;
    
    // Find the nearest preceding user message
    let userMsgIdx = -1;
    for (let i = targetIdx; i >= 0; i--) {
      if (activeC.messages[i].role === "user") {
        userMsgIdx = i;
        break;
      }
    }

    if (userMsgIdx === -1) return;

    const userMessage = activeC.messages[userMsgIdx];
    
    // Remove the failed/old model message and re-run
    const truncatedMessages = activeC.messages.slice(0, userMsgIdx + 1);
    if (isCurrentTemp) {
      setTempConv((prev) => (prev ? { ...prev, messages: truncatedMessages } : prev));
    } else {
      setConversations((prev) =>
        prev.map((c) => (c.id === targetConvId ? { ...c, messages: truncatedMessages } : c))
      );
    }

    const abortController = new AbortController();
    chatAbortRef.current = abortController;
    setIsAiPending(true);

    try {
      const history = truncatedMessages.slice(0, -1).map((m) => ({
        role: m.role,
        text: m.text,
        attachments: m.attachments,
      }));

      const projectContextString = activeProject
        ? `FAOL LOYIHA: ${activeProject.title}\nTavsif: ${activeProject.description}\nMaxsus ko'rsatma: ${activeProject.customInstructions || ""}\n${
            activeProject.files && activeProject.files.length > 0
              ? `Loyiha bilimlari:\n` +
                activeProject.files.map((f) => `--- Fayl: ${f.name} ---\n${f.data}`).join("\n\n")
              : ""
          }`
        : undefined;

      const res = await fetch(apiUrl("/api/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abortController.signal,
        body: JSON.stringify({
          message: userMessage.text,
          history: history,
          attachments: userMessage.attachments || [],
          customSystemPrompt: activeGem?.systemPrompt || activeProject?.customInstructions,
          gemName: activeGem?.name,
          projectContext: projectContextString,
          modelId: selectedModelId,
          webSearch: isWebSearchEnabled,
          memoryFacts:
            !isCurrentTemp && memorySettings.memoryEnabled ? memorySettings.memoryFacts : [],
          customInstructions:
            !isCurrentTemp && memorySettings.memoryEnabled
              ? memorySettings.customInstructions
              : "",
        }),
      });

      const data = await safeJsonResponse(res);
      if (res.ok && data.reply) {
        if (data.webSearchFallback) {
          setSpeechError("Internet qidiruv limiti hozir band — oddiy rejimda javob berildi.");
          window.setTimeout(() => setSpeechError(null), 4500);
        }
        const safeSources = sanitizeSources(data.sources);
        const newModelMsg: Message = {
          id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          role: "model",
          text: data.reply,
          timestamp: new Date().toISOString(),
          ...(safeSources.length > 0 ? { sources: safeSources } : {}),
        };

        setStreamingMsgId(newModelMsg.id);
        if (isCurrentTemp) {
          setTempConv((prev) =>
            prev ? { ...prev, messages: [...truncatedMessages, newModelMsg] } : prev
          );
        } else {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? { ...c, messages: [...truncatedMessages, newModelMsg] }
                : c
            )
          );
        }
      } else {
        throw new Error(data.error || "Failed to reload response");
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return;
      }
      const errModelMsg: Message = {
        id: `err_${Date.now().toString(36)}`,
        role: "model",
        text: `⚠️ Something went wrong while generating the response. Please reload the response.\n\nDetails: ${err.message || "Server connection failure"}`,
        timestamp: new Date().toISOString(),
      };

      if (isCurrentTemp) {
        setTempConv((prev) =>
          prev ? { ...prev, messages: [...truncatedMessages, errModelMsg] } : prev
        );
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? { ...c, messages: [...truncatedMessages, errModelMsg] }
              : c
          )
        );
      }
    } finally {
      if (chatAbortRef.current === abortController) {
        chatAbortRef.current = null;
      }
      setIsAiPending(false);
    }
  };

  // Edit user message and regenerate AI response from that point
  const handleEditUserMessage = async (msgId: string, newText: string) => {
    const textToSend = newText.trim();
    const isCurrentTemp = isTempChat && Boolean(tempConv);
    const activeC = isCurrentTemp ? tempConv : conversations.find((c) => c.id === activeId);
    if (!textToSend || !activeC || isAiPending) return;

    setEditingMsgId(null);
    setEditingMsgText("");

    const targetConvId = activeC.id;

    const msgIndex = activeC.messages.findIndex((m) => m.id === msgId);
    if (msgIndex === -1) return;

    const updatedMessages = activeC.messages.slice(0, msgIndex + 1).map((m, idx) => {
      if (idx === msgIndex) {
        return {
          ...m,
          text: textToSend,
          timestamp: new Date().toISOString(),
        };
      }
      return m;
    });

    if (isCurrentTemp) {
      setTempConv((prev) => (prev ? { ...prev, messages: updatedMessages } : prev));
    } else {
      setConversations((prev) =>
        prev.map((c) => (c.id === targetConvId ? { ...c, messages: updatedMessages } : c))
      );
    }

    const abortController = new AbortController();
    chatAbortRef.current = abortController;
    setIsAiPending(true);

    try {
      const history = updatedMessages.slice(0, -1).map((m) => ({
        role: m.role,
        text: m.text,
        attachments: m.attachments,
      }));

      const projectContextString = activeProject
        ? `FAOL LOYIHA: ${activeProject.title}\nTavsif: ${activeProject.description}\nMaxsus ko'rsatma: ${activeProject.customInstructions || ""}`
        : undefined;

      const res = await fetch(apiUrl("/api/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abortController.signal,
        body: JSON.stringify({
          message: textToSend,
          history: history,
          attachments: updatedMessages[msgIndex].attachments || [],
          customSystemPrompt: activeGem?.systemPrompt || activeProject?.customInstructions,
          gemName: activeGem?.name,
          projectContext: projectContextString,
          modelId: selectedModelId,
          webSearch: isWebSearchEnabled,
          memoryFacts:
            !isCurrentTemp && memorySettings.memoryEnabled ? memorySettings.memoryFacts : [],
          customInstructions:
            !isCurrentTemp && memorySettings.memoryEnabled
              ? memorySettings.customInstructions
              : "",
        }),
      });

      const data = await safeJsonResponse(res);
      if (res.ok && data.reply) {
        if (data.webSearchFallback) {
          setSpeechError("Internet qidiruv limiti hozir band — oddiy rejimda javob berildi.");
          window.setTimeout(() => setSpeechError(null), 4500);
        }
        const safeSources = sanitizeSources(data.sources);
        const responseMsg: Message = {
          id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          role: "model",
          text: data.reply,
          timestamp: new Date().toISOString(),
          ...(safeSources.length > 0 ? { sources: safeSources } : {}),
        };

        setStreamingMsgId(responseMsg.id);
        if (isCurrentTemp) {
          setTempConv((prev) =>
            prev ? { ...prev, messages: [...updatedMessages, responseMsg] } : prev
          );
        } else {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === targetConvId
                ? { ...c, messages: [...updatedMessages, responseMsg] }
                : c
            )
          );
        }
      } else {
        throw new Error(data.error || "Something went wrong while generating the response.");
      }
    } catch (error: any) {
      if (error?.name === "AbortError") {
        return;
      }
      const errorMsg: Message = {
        id: `err_${Date.now().toString(36)}`,
        role: "model",
        text: `⚠️ Something went wrong while generating the response. Please reload the response.\n\nDetails: ${error.message || "Connection error"}`,
        timestamp: new Date().toISOString(),
      };

      if (isCurrentTemp) {
        setTempConv((prev) =>
          prev ? { ...prev, messages: [...updatedMessages, errorMsg] } : prev
        );
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? { ...c, messages: [...updatedMessages, errorMsg] }
              : c
          )
        );
      }
    } finally {
      if (chatAbortRef.current === abortController) {
        chatAbortRef.current = null;
      }
      setIsAiPending(false);
    }
  };

  // Delete conversation
  const deleteConversation = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    if (user) {
      await deleteConversationDoc(id);
    }

    const updated = conversations.filter((c) => c.id !== id);
    setConversations(updated);

    if (activeId === id) {
      if (updated.length > 0) {
        setActiveId(updated[0].id);
      } else {
        createNewChat();
      }
    }
  };

  // Start renaming conversation
  const startEditingTitle = (id: string, currentTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingConvId(id);
    setEditingTitle(currentTitle);
  };

  // Save new title
  const saveEditedTitle = (id: string) => {
    if (!editingTitle.trim()) {
      setEditingConvId(null);
      return;
    }

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          return { ...c, title: editingTitle.trim() };
        }
        return c;
      })
    );
    setEditingConvId(null);
  };

  // Pin / unpin conversation
  const togglePinConversation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, pinned: !c.pinned, archived: false } : c
      )
    );
  };

  // Archive / restore conversation
  const toggleArchiveConversation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, archived: !c.archived, pinned: c.archived ? c.pinned : false }
          : c
      )
    );
  };

  // Rate AI message (Like / Dislike + optional reason/note)
  const handleRateMessage = async (
    convId: string,
    msgId: string,
    rating: MessageFeedbackRating,
    reason?: string,
    note?: string
  ) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== convId) return c;
        return {
          ...c,
          messages: c.messages.map((m) =>
            m.id === msgId
              ? { ...m, feedback: rating, ...(note ? { feedbackNote: note } : {}) }
              : m
          ),
        };
      })
    );
    if (user) {
      await saveMessageFeedback({
        userId: user.uid,
        conversationId: convId,
        messageId: msgId,
        rating,
        reason,
        note,
      });
    }
  };

  // Copy helper
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Custom Gems CRUD Handlers
  const handleCreateGem = async (gem: CustomGem) => {
    setCustomGems(prev => [gem, ...prev]);
    if (user) {
      await saveCustomGem({ ...gem, userId: user.uid });
    }
  };

  const handleDeleteGem = async (gemId: string) => {
    setCustomGems(prev => prev.filter(g => g.id !== gemId));
    if (activeGem?.id === gemId) {
      setActiveGem(null);
    }
    if (user) {
      await deleteCustomGemDoc(gemId);
    }
  };

  // Projects CRUD Handlers
  const handleCreateProject = async (proj: Project) => {
    setProjects(prev => [proj, ...prev]);
    if (user) {
      await saveProject({ ...proj, userId: user.uid });
    }
  };

  const handleUpdateProject = async (proj: Project) => {
    setProjects(prev => prev.map(p => p.id === proj.id ? proj : p));
    if (activeProject?.id === proj.id) {
      setActiveProject(proj);
    }
    if (user) {
      await saveProject({ ...proj, userId: user.uid });
    }
  };

  const handleDeleteProject = async (projId: string) => {
    setProjects(prev => prev.filter(p => p.id !== projId));
    if (activeProject?.id === projId) {
      setActiveProject(null);
    }
    if (user) {
      await deleteProjectDoc(projId);
    }
  };

  // Sidebar width logic
  const sidebarWidthClass = isSidebarCollapsed ? "w-[72px]" : "w-[270px]";

  // Render Sidebar Content (Shared between desktop and mobile drawer)
  const renderSidebarContent = (isMobile: boolean) => {
    const isNarrow = isSidebarCollapsed && !isMobile;
    const isLight = theme === "light";

    return (
      <div
        className={`h-full flex flex-col justify-between soft-sidebar border-r transition-colors duration-200 ${
          isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
        }`}
      >
        {/* TOP SECTION: Brand & Navigation */}
        <div className="flex flex-col gap-3 p-3.5 min-w-0 flex-1 overflow-hidden">
          {/* Logo Row */}
          <div className="flex items-center justify-between px-1.5 h-9 shrink-0">
            <button
              type="button"
              className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
              onClick={() => {
                createNewChat();
                if (isMobile) setIsMobileSidebarOpen(false);
              }}
            >
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-[0_4px_14px_-4px_rgba(37,99,235,0.45)] transition-transform duration-200 group-hover:scale-[1.04]">
                <Sparkles className="h-4 w-4" />
              </div>
              {(!isNarrow || isMobile) && (
                <span
                  className={`font-semibold tracking-tight text-[15px] ${
                    isLight ? "text-slate-900" : "text-slate-100"
                  }`}
                >
                  OsonAI
                </span>
              )}
            </button>

            {isMobile && (
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(false)}
                className={`p-1.5 rounded-xl transition cursor-pointer ${
                  isLight
                    ? "hover:bg-slate-900/[0.06] text-slate-500"
                    : "hover:bg-white/[0.07] text-slate-400"
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* New Chat Button */}
          <button
            type="button"
            onClick={() => {
              createNewChat();
              if (isMobile) setIsMobileSidebarOpen(false);
            }}
            className={`flex items-center justify-between gap-2 rounded-2xl transition-all duration-150 font-medium cursor-pointer active:scale-[0.98] shrink-0 ${
              isLight
                ? "bg-white/90 hover:bg-white text-slate-800 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] border border-slate-900/[0.05]"
                : "bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.06]"
            } ${isNarrow ? "h-10 w-10 mx-auto justify-center" : "w-full px-3.5 py-2.5 text-[13px]"}`}
            title="Yangi suhbat boshlash (Ctrl+Shift+O)"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Plus className="h-4 w-4 text-blue-500 dark:text-blue-400 shrink-0" />
              {(!isNarrow || isMobile) && <span className="truncate">Yangi suhbat</span>}
            </span>
            {(!isNarrow || isMobile) && (
              <span className="hidden sm:inline text-[10px] font-mono tabular-nums opacity-50 shrink-0">
                Ctrl+Shift+O
              </span>
            )}
          </button>

          {/* Hubs: Gems & Projects */}
          <div className="flex flex-col gap-0.5 pt-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigate("/gems");
                if (isMobile) setIsMobileSidebarOpen(false);
              }}
              className={`flex items-center gap-2.5 rounded-xl transition-colors duration-150 text-[13px] font-medium cursor-pointer ${
                activeGem || route.name === "gems"
                  ? isLight
                    ? "bg-blue-600/10 text-blue-700"
                    : "bg-blue-400/15 text-blue-300"
                  : isLight
                    ? "hover:bg-slate-900/[0.045] text-slate-600 hover:text-slate-900"
                    : "hover:bg-white/[0.055] text-slate-400 hover:text-slate-100"
              } ${isNarrow ? "h-10 w-10 justify-center mx-auto" : "px-3 py-2 w-full justify-between"}`}
              title="Gems & AI Personalar"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="h-4 w-4 shrink-0 opacity-85" />
                {(!isNarrow || isMobile) && <span className="truncate">Gems</span>}
              </div>
              {(!isNarrow || isMobile) && activeGem && (
                <span className="text-[11px] opacity-75 truncate max-w-[90px]">
                  {activeGem.name}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                navigate("/projects");
                if (isMobile) setIsMobileSidebarOpen(false);
              }}
              className={`flex items-center gap-2.5 rounded-xl transition-colors duration-150 text-[13px] font-medium cursor-pointer ${
                activeProject || route.name === "projects"
                  ? isLight
                    ? "bg-blue-600/10 text-blue-700"
                    : "bg-blue-400/15 text-blue-300"
                  : isLight
                    ? "hover:bg-slate-900/[0.045] text-slate-600 hover:text-slate-900"
                    : "hover:bg-white/[0.055] text-slate-400 hover:text-slate-100"
              } ${isNarrow ? "h-10 w-10 justify-center mx-auto" : "px-3 py-2 w-full justify-between"}`}
              title="Projects (Loyihalar Markazi)"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FolderGit2 className="h-4 w-4 shrink-0 opacity-85" />
                {(!isNarrow || isMobile) && <span className="truncate">Loyihalar</span>}
              </div>
              {(!isNarrow || isMobile) && activeProject && (
                <span className="text-[11px] opacity-75 truncate max-w-[90px]">
                  {activeProject.title}
                </span>
              )}
            </button>
          </div>

          {/* Quick Search Button (Ctrl+K) */}
          <button
            type="button"
            onClick={() => {
              setIsSearchModalOpen(true);
              if (isMobile) setIsMobileSidebarOpen(false);
            }}
            className={`flex items-center rounded-xl transition-colors duration-150 text-[13px] cursor-pointer shrink-0 ${
              isLight
                ? "hover:bg-slate-900/[0.045] text-slate-500 hover:text-slate-900"
                : "hover:bg-white/[0.055] text-slate-400 hover:text-slate-100"
            } ${isNarrow ? "h-10 w-10 justify-center mx-auto" : "px-3 py-2 w-full justify-between"}`}
            title="Suhbatlardan qidiruv (Ctrl+K)"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Search className="h-4 w-4 shrink-0" />
              {(!isNarrow || isMobile) && <span className="truncate">Qidirish...</span>}
            </div>
            {(!isNarrow || isMobile) && (
              <span className="text-[11px] font-mono tabular-nums opacity-60">Ctrl+K</span>
            )}
          </button>

          {/* Conversations History List (Pinned / Recent / Archived) */}
          {(() => {
            const pinnedConvs = conversations.filter((c) => c.pinned && !c.archived);
            const recentConvs = conversations.filter((c) => !c.pinned && !c.archived);
            const archivedConvs = conversations.filter((c) => c.archived);

            const renderConvRow = (conv: Conversation) => {
              const isActive = conv.id === activeId;
              const isEditing = conv.id === editingConvId;

              if (isNarrow) {
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveId(conv.id);
                      navigate(`/c/${encodeURIComponent(conv.id)}`);
                    }}
                    className={`h-10 w-10 mx-auto rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                      isActive
                        ? isLight
                          ? "bg-blue-600/10 text-blue-700"
                          : "bg-blue-400/15 text-blue-300"
                        : isLight
                          ? "text-slate-500 hover:bg-slate-900/[0.045]"
                          : "text-slate-400 hover:bg-white/[0.055]"
                    }`}
                    title={conv.title}
                  >
                    {conv.pinned ? <Pin className="h-3.5 w-3.5" /> : <MessageSquare className="h-4 w-4" />}
                  </button>
                );
              }

              return (
                <div
                  key={conv.id}
                  onClick={() => {
                    setActiveId(conv.id);
                    navigate(`/c/${encodeURIComponent(conv.id)}`);
                    if (isMobile) setIsMobileSidebarOpen(false);
                  }}
                  className={`group relative flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? isLight
                        ? "bg-blue-600/[0.09] text-slate-900 font-medium"
                        : "bg-white/[0.08] text-slate-50 font-medium"
                      : isLight
                        ? "text-slate-600 hover:bg-slate-900/[0.045] hover:text-slate-900"
                        : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {isEditing ? (
                      <input
                        type="text"
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onBlur={() => saveEditedTitle(conv.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEditedTitle(conv.id);
                          if (e.key === "Escape") setEditingConvId(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full text-[13px] px-2 py-0.5 rounded-lg outline-none border ${
                          isLight
                            ? "bg-white border-blue-400 text-slate-900"
                            : "bg-[#13161d] border-blue-400/70 text-slate-100"
                        }`}
                      />
                    ) : (
                      <>
                        {conv.pinned && (
                          <Pin className="h-3 w-3 text-blue-500 shrink-0" />
                        )}
                        <span className="truncate">{conv.title}</span>
                      </>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0 pl-1">
                      <button
                        type="button"
                        onClick={(e) => togglePinConversation(conv.id, e)}
                        className={`p-1 rounded-lg transition cursor-pointer ${
                          conv.pinned
                            ? "text-blue-600 dark:text-blue-400"
                            : isLight
                              ? "hover:bg-slate-900/[0.07] text-slate-500"
                              : "hover:bg-white/[0.09] text-slate-400"
                        }`}
                        title={conv.pinned ? "Qadashni olib tashlash" : "Tepaga qadash"}
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => toggleArchiveConversation(conv.id, e)}
                        className={`p-1 rounded-lg transition cursor-pointer ${
                          isLight
                            ? "hover:bg-slate-900/[0.07] text-slate-500"
                            : "hover:bg-white/[0.09] text-slate-400"
                        }`}
                        title={conv.archived ? "Arxivdan chiqarish" : "Arxivlash"}
                      >
                        {conv.archived ? (
                          <ArchiveRestore className="h-3 w-3" />
                        ) : (
                          <Archive className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => startEditingTitle(conv.id, conv.title, e)}
                        className={`p-1 rounded-lg transition cursor-pointer ${
                          isLight
                            ? "hover:bg-slate-900/[0.07] text-slate-500"
                            : "hover:bg-white/[0.09] text-slate-400"
                        }`}
                        title="Nomini o'zgartirish"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => deleteConversation(conv.id, e)}
                        className={`p-1 rounded-lg transition cursor-pointer ${
                          isLight
                            ? "hover:bg-rose-500/10 text-slate-500 hover:text-rose-600"
                            : "hover:bg-rose-500/15 text-slate-400 hover:text-rose-400"
                        }`}
                        title="O'chirish"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div className="flex-1 overflow-y-auto soft-scroll space-y-1 pr-0.5 pt-1">
                {pinnedConvs.length > 0 && (
                  <div className="space-y-0.5">
                    {(!isNarrow || isMobile) && (
                      <div className="px-2.5 pt-1 pb-0.5">
                        <span
                          className={`text-[11px] font-medium ${
                            isLight ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          Qadalganlar · {pinnedConvs.length}
                        </span>
                      </div>
                    )}
                    {pinnedConvs.map(renderConvRow)}
                  </div>
                )}

                <div className="space-y-0.5">
                  {(!isNarrow || isMobile) && (
                    <div className="px-2.5 pt-2 pb-0.5">
                      <span
                        className={`text-[11px] font-medium ${
                          isLight ? "text-slate-400" : "text-slate-500"
                        }`}
                      >
                        So'nggi suhbatlar · {recentConvs.length}
                      </span>
                    </div>
                  )}
                  {recentConvs.map(renderConvRow)}
                </div>

                {archivedConvs.length > 0 && (!isNarrow || isMobile) && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setIsArchiveExpanded((v) => !v)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition ${
                        isLight
                          ? "text-slate-400 hover:text-slate-700 hover:bg-slate-900/[0.03]"
                          : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.03]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Archive className="h-3 w-3" />
                        Arxiv · {archivedConvs.length}
                      </span>
                      {isArchiveExpanded ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>
                    {isArchiveExpanded && (
                      <div className="space-y-0.5 mt-0.5 opacity-85">
                        {archivedConvs.map(renderConvRow)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* BOTTOM SECTION: Theme & User Account */}
        <div
          className={`p-3 border-t flex flex-col gap-1.5 shrink-0 ${
            isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
          }`}
        >
          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className={`flex items-center rounded-xl transition-colors text-[13px] font-medium cursor-pointer ${
              isLight
                ? "hover:bg-slate-900/[0.045] text-slate-600 hover:text-slate-900"
                : "hover:bg-white/[0.055] text-slate-400 hover:text-slate-100"
            } ${isNarrow ? "h-9 w-9 mx-auto justify-center" : "w-full justify-between px-3 py-2"}`}
            title={isLight ? "Tungi rejimga o'tish" : "Kunduzgi rejimga o'tish"}
          >
            <div className="flex items-center gap-2.5">
              {isLight ? (
                <Moon className="h-4 w-4 shrink-0" />
              ) : (
                <Sun className="h-4 w-4 text-amber-400 shrink-0" />
              )}
              {(!isNarrow || isMobile) && <span>{isLight ? "Tungi rejim" : "Kunduzgi rejim"}</span>}
            </div>
          </button>

          {/* Settings Link */}
          <button
            type="button"
            onClick={() => {
              navigate("/settings");
              if (isMobile) setIsMobileSidebarOpen(false);
            }}
            className={`flex items-center rounded-xl transition-colors text-[13px] font-medium cursor-pointer ${
              isLight
                ? "hover:bg-slate-900/[0.045] text-slate-600 hover:text-slate-900"
                : "hover:bg-white/[0.055] text-slate-400 hover:text-slate-100"
            } ${isNarrow ? "h-9 w-9 mx-auto justify-center" : "w-full gap-2.5 px-3 py-2"}`}
            title="Sozlamalar"
          >
            <Settings className="h-4 w-4 shrink-0" />
            {(!isNarrow || isMobile) && <span>Sozlamalar</span>}
          </button>

          {/* Auth Section */}
          {isAuthLoading ? (
            <div className="h-10 flex items-center justify-center">
              <div className="h-4 w-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : user || telegramUser ? (
            <div
              className={`flex items-center gap-2.5 rounded-xl px-2 py-2 ${
                isNarrow ? "justify-center px-0" : ""
              }`}
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="h-8 w-8 rounded-full object-cover shrink-0 ring-1 ring-slate-500/20"
                  referrerPolicy="no-referrer"
                />
              ) : telegramUser && !user ? (
                <div className="h-8 w-8 rounded-full bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <Send className="h-3.5 w-3.5" />
                </div>
              ) : (
                <div className="h-8 w-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-xs shrink-0">
                  {(user?.displayName || user?.email || "U")[0].toUpperCase()}
                </div>
              )}
              {(!isNarrow || isMobile) && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate("/settings")}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p
                      className={`text-[13px] font-medium truncate ${
                        isLight ? "text-slate-800" : "text-slate-100"
                      }`}
                    >
                      {user?.displayName || telegramUser?.displayName || "Foydalanuvchi"}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {user?.email ||
                        (telegramUser?.username ? `@${telegramUser.username}` : "Telegram hisob")}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={handleUnifiedLogout}
                    className={`p-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                      isLight
                        ? "hover:bg-slate-900/[0.06] text-slate-400 hover:text-rose-600"
                        : "hover:bg-white/[0.08] text-slate-500 hover:text-rose-400"
                    }`}
                    title="Chiqish"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                navigate("/login");
                if (isMobile) setIsMobileSidebarOpen(false);
              }}
              className={`flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                isLight
                  ? "bg-slate-900 hover:bg-slate-800 text-white"
                  : "bg-slate-100 hover:bg-white text-slate-900"
              } ${isNarrow ? "h-9 w-9 mx-auto" : "w-full px-3 py-2 text-[13px]"}`}
              title="Hisobga kirish"
            >
              <LogIn className="h-4 w-4 shrink-0" />
              {(!isNarrow || isMobile) && <span>Kirish</span>}
            </button>
          )}

          {(!isNarrow || isMobile) && (
            <div className="flex items-center justify-between px-2.5 pt-1 text-[11px] text-slate-400 dark:text-slate-500">
              <button
                type="button"
                onClick={() => {
                  navigate("/terms");
                  if (isMobile) setIsMobileSidebarOpen(false);
                }}
                className="hover:underline cursor-pointer"
              >
                Shartlar
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  navigate("/privacy");
                  if (isMobile) setIsMobileSidebarOpen(false);
                }}
                className="hover:underline cursor-pointer"
              >
                Maxfiylik
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  setIsShortcutsOpen(true);
                  if (isMobile) setIsMobileSidebarOpen(false);
                }}
                className="hover:underline cursor-pointer inline-flex items-center gap-1"
                title="Klaviatura qisqartmalari (Ctrl+/)"
              >
                <Keyboard className="h-3 w-3" />
                <span>Tugmalar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Dedicated full-page routes (rendered after all hooks to satisfy Rules of Hooks)
  if (route.name === "login") {
    return (
      <LoginPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        onTelegramAuthSuccess={(tg) => setTelegramUser(tg)}
      />
    );
  }
  if (route.name === "register") {
    return (
      <RegisterPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        onTelegramAuthSuccess={(tg) => setTelegramUser(tg)}
      />
    );
  }
  if (route.name === "terms") {
    return <TermsPage theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  }
  if (route.name === "privacy") {
    return <PrivacyPage theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  }
  if (route.name === "share" && route.shareId) {
    return (
      <SharedChatPage
        shareId={route.shareId}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />
    );
  }
  if (route.name === "settings") {
    return (
      <SettingsPage
        theme={theme}
        onToggleTheme={toggleTheme}
        firebaseUser={user}
        telegramUser={telegramUser}
        selectedVoiceId={selectedVoiceId}
        onSelectVoice={handleSelectVoice}
        memorySettings={memorySettings}
        onSaveMemorySettings={handleSaveMemorySettings}
        onLinkGoogle={async () => {
          await signInWithGoogle().catch(() => {});
        }}
        onLogout={handleUnifiedLogout}
        onNavigate={navigate}
      />
    );
  }
  if (route.name === "not-found") {
    return <NotFoundPage theme={theme} pathname={route.pathname} onNavigate={navigate} />;
  }

  return (
    <div className="flex h-screen w-full font-sans overflow-hidden soft-canvas transition-colors duration-200">
      {/* MOBILE DRAWER BACKDROP */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setIsMobileSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[2px] md:hidden"
          />
        )}
      </AnimatePresence>

      {/* MOBILE DRAWER CONTENT */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-y-0 left-0 z-50 w-[270px] shrink-0 md:hidden shadow-2xl"
          >
            {renderSidebarContent(true)}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* DESKTOP SIDEBAR */}
      <aside
        className={`hidden md:block shrink-0 h-full transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${sidebarWidthClass}`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* RIGHT WORKSPACE */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden relative soft-canvas">
        {/* Soft Glass Header */}
        <header
          className={`h-14 md:h-15 px-3 sm:px-5 flex items-center justify-between shrink-0 z-20 soft-glass border-b transition-colors ${
            theme === "light" ? "border-slate-900/[0.06]" : "border-white/[0.06]"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className={`p-2 rounded-xl md:hidden transition-colors cursor-pointer shrink-0 ${
                theme === "light"
                  ? "hover:bg-slate-900/[0.05] text-slate-600"
                  : "hover:bg-white/[0.07] text-slate-300"
              }`}
              title="Menyu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop Sidebar Collapse */}
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className={`hidden md:flex p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                theme === "light"
                  ? "hover:bg-slate-900/[0.05] text-slate-600"
                  : "hover:bg-white/[0.07] text-slate-300"
              }`}
              title={isSidebarCollapsed ? "Yon panelni kengaytirish" : "Yon panelni yig'ish"}
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <h2 className="hidden sm:block font-semibold text-[14px] md:text-[15px] tracking-tight truncate max-w-[140px] md:max-w-[200px]">
                {activeConv?.title && activeConv.title !== "Yangi suhbat"
                  ? activeConv.title
                  : "OsonAI"}
              </h2>

              <ModelSelector
                selectedModelId={selectedModelId}
                onSelectModel={handleSelectModel}
                theme={theme}
              />

              {activeGem && (
                <button
                  type="button"
                  onClick={() => setActiveGem(null)}
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[12px] font-medium transition cursor-pointer ${
                    theme === "light"
                      ? "bg-blue-600/10 text-blue-700 hover:bg-blue-600/15"
                      : "bg-blue-400/15 text-blue-300 hover:bg-blue-400/20"
                  }`}
                  title="Gemdan chiqish"
                >
                  <Sparkles className="h-3 w-3" />
                  <span className="truncate max-w-[110px]">{activeGem.name}</span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              )}

              {activeProject && (
                <button
                  type="button"
                  onClick={() => setActiveProject(null)}
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[12px] font-medium transition cursor-pointer ${
                    theme === "light"
                      ? "bg-slate-900/[0.06] text-slate-700 hover:bg-slate-900/[0.1]"
                      : "bg-white/[0.08] text-slate-200 hover:bg-white/[0.12]"
                  }`}
                  title="Loyihadan chiqish"
                >
                  <FolderGit2 className="h-3 w-3" />
                  <span className="truncate max-w-[110px]">{activeProject.title}</span>
                  <X className="h-3 w-3 opacity-70" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/gems")}
              className={`px-2.5 py-2 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                theme === "light"
                  ? "hover:bg-slate-900/[0.05] text-slate-600 hover:text-slate-900"
                  : "hover:bg-white/[0.07] text-slate-300 hover:text-white"
              }`}
              title="Gems & Personalar"
            >
              <Sparkles className="h-4 w-4 text-blue-500 dark:text-blue-400" />
              <span className="hidden lg:inline">Gems</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/projects")}
              className={`px-2.5 py-2 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                theme === "light"
                  ? "hover:bg-slate-900/[0.05] text-slate-600 hover:text-slate-900"
                  : "hover:bg-white/[0.07] text-slate-300 hover:text-white"
              }`}
              title="Projects (Loyihalar)"
            >
              <FolderGit2 className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <span className="hidden lg:inline">Loyihalar</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/telegram")}
              className={`px-2.5 py-2 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                theme === "light"
                  ? "hover:bg-sky-500/10 text-sky-700"
                  : "hover:bg-sky-400/15 text-sky-300"
              }`}
              title="OsonAI Telegram Boti (@osonaiuzbot)"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Telegram</span>
            </button>

            <button
              type="button"
              onClick={() => setIsWebsiteQrModalOpen(true)}
              className={`hidden sm:flex px-2.5 py-2 rounded-xl text-[13px] font-medium items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                theme === "light"
                  ? "hover:bg-slate-900/[0.05] text-slate-600 hover:text-slate-900"
                  : "hover:bg-white/[0.07] text-slate-300 hover:text-white"
              }`}
              title="Veb-saytga kirish QR-kodi"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden xl:inline">Sayt QR</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setVoiceModalTab("mp3");
                navigate("/voice");
              }}
              className={`px-2.5 py-2 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                speakingMsgId || loadingSpeechMsgId
                  ? theme === "light"
                    ? "bg-blue-600/10 text-blue-700"
                    : "bg-blue-400/15 text-blue-300"
                  : theme === "light"
                    ? "hover:bg-slate-900/[0.05] text-slate-600 hover:text-slate-900"
                    : "hover:bg-white/[0.07] text-slate-300 hover:text-white"
              }`}
              title="Ovoz Studiyasi — bepul o'zbekcha MP3 yaratish"
            >
              {loadingSpeechMsgId ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <AudioLines className="h-4 w-4" />
              )}
              <span className="hidden md:inline">{activeVoiceActor.name} · MP3</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSearchModalOpen(true)}
              className={`px-2 py-2 rounded-xl text-[13px] font-medium flex items-center justify-center transition-colors cursor-pointer shrink-0 min-w-[36px] min-h-[36px] ${
                theme === "light"
                  ? "hover:bg-slate-900/[0.05] text-slate-600 hover:text-slate-900"
                  : "hover:bg-white/[0.07] text-slate-300 hover:text-white"
              }`}
              title="Suhbatlardan qidiruv (Ctrl+K)"
              aria-label="Suhbatlardan qidiruv"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleTempChat}
              aria-pressed={isTempChat}
              className={`px-2 py-2 rounded-xl text-[13px] font-medium flex items-center justify-center transition-colors cursor-pointer shrink-0 min-w-[36px] min-h-[36px] ${
                isTempChat
                  ? theme === "light"
                    ? "bg-amber-500/15 text-amber-800"
                    : "bg-amber-400/20 text-amber-200"
                  : theme === "light"
                    ? "hover:bg-slate-900/[0.05] text-slate-600 hover:text-slate-900"
                    : "hover:bg-white/[0.07] text-slate-300 hover:text-white"
              }`}
              title={
                isTempChat
                  ? "Vaqtinchalik suhbat faol (o‘chirish)"
                  : "Vaqtinchalik suhbat (Ctrl+Shift+P)"
              }
              aria-label="Vaqtinchalik suhbat"
            >
              <EyeOff className="h-4 w-4" />
            </button>

            {!isTempChat && activeConv && activeConv.messages.length > 0 && (
              <ExportChatMenu
                theme={theme}
                title={activeConv.title}
                messages={activeConv.messages}
                onOpenShare={() => setIsShareModalOpen(true)}
              />
            )}

            <PWAInstallButton theme={theme} />

            {!user && !telegramUser && !isAuthLoading && (
              <button
                type="button"
                onClick={() => navigate("/login")}
                className={`ml-1 min-h-[36px] px-3 sm:px-3.5 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                  theme === "light"
                    ? "bg-slate-900 hover:bg-slate-800 text-white"
                    : "bg-slate-100 hover:bg-white text-slate-900"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Kirish</span>
              </button>
            )}
          </div>
        </header>

        {/* Temporary Chat Indicator Banner */}
        {isTempChat && (
          <div
            className={`px-4 py-2 text-[12.5px] flex items-center justify-center gap-2 border-b shrink-0 ${
              theme === "light"
                ? "bg-amber-50/90 border-amber-200/70 text-amber-900"
                : "bg-amber-500/10 border-amber-400/20 text-amber-200"
            }`}
          >
            <EyeOff className="h-3.5 w-3.5 shrink-0" />
            <span>Vaqtinchalik suhbat — tarixga saqlanmaydi va xotira ishlatilmaydi.</span>
            <button
              type="button"
              onClick={toggleTempChat}
              className="underline font-medium cursor-pointer ml-1"
            >
              Chiqish
            </button>
          </div>
        )}

        {/* CHAT MESSAGES SCROLL CONTAINER */}
        <div
          ref={chatScrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
            setShowScrollBottom(distFromBottom > 180);
          }}
          className="flex-1 overflow-y-auto soft-scroll px-4 sm:px-6 pt-6 pb-8 flex flex-col relative"
        >
          {/* Home / Empty State */}
          {activeConv && activeConv.messages.length <= 1 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl mx-auto w-full my-auto py-8 sm:py-12 flex flex-col items-center text-center"
            >
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white mb-6 shadow-[0_12px_28px_-8px_rgba(37,99,235,0.42)]">
                <Sparkles className="h-7 w-7" />
              </div>

              <h1
                className={`text-3xl sm:text-[36px] font-semibold tracking-tight leading-[1.18] mb-3 ${
                  theme === "light" ? "text-slate-900" : "text-slate-50"
                }`}
              >
                {activeGem
                  ? activeGem.name
                  : activeProject
                    ? activeProject.title
                    : "Bugun nima ustida ishlaymiz?"}
              </h1>

              <p
                className={`text-[15px] max-w-md mb-9 leading-relaxed ${
                  theme === "light" ? "text-slate-500" : "text-slate-400"
                }`}
              >
                {activeGem
                  ? activeGem.description
                  : activeProject
                    ? activeProject.description
                    : "Yozish, dasturlash, tahlil qilish va g'oyalarni birgalikda rivojlantirish uchun sokin ish maydoni."}
              </p>

              {/* Soft Suggestion Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
                {suggestions.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <motion.button
                      key={idx}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.99 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => handleSendMessage(item.prompt)}
                      className="p-4 rounded-2xl soft-card transition-all cursor-pointer group text-left"
                    >
                      <div className="flex items-center gap-3 mb-1.5">
                        <div
                          className={`p-2 rounded-xl shrink-0 transition-colors ${
                            theme === "light"
                              ? "bg-slate-100 text-blue-600 group-hover:bg-blue-50"
                              : "bg-white/[0.06] text-blue-400 group-hover:bg-blue-400/15"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <h4
                          className={`font-semibold text-[14px] ${
                            theme === "light" ? "text-slate-800" : "text-slate-100"
                          }`}
                        >
                          {item.title}
                        </h4>
                      </div>
                      <p
                        className={`text-[13px] leading-snug pl-[44px] ${
                          theme === "light" ? "text-slate-500" : "text-slate-400"
                        }`}
                      >
                        {item.subtitle}
                      </p>
                    </motion.button>
                  );
                })}
              </div>

              {/* Free Uzbek Text-to-MP3 Studio Shortcut */}
              <button
                type="button"
                onClick={() => {
                  setVoiceModalTab("mp3");
                  navigate("/voice");
                }}
                className="w-full mt-3 p-3.5 rounded-2xl soft-card flex items-center justify-between gap-3 cursor-pointer transition-all hover:-translate-y-0.5 active:scale-[0.99] group text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shrink-0 flex items-center justify-center">
                    <AudioLines className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`font-semibold text-[13px] truncate ${
                        theme === "light" ? "text-slate-800" : "text-slate-100"
                      }`}
                    >
                      Matndan o&apos;zbekcha MP3 yaratish
                    </div>
                    <div
                      className={`text-[12px] truncate ${
                        theme === "light" ? "text-slate-500" : "text-slate-400"
                      }`}
                    >
                      5 ta tabiiy ovoz — tinglang va MP3 qilib bepul yuklab oling
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[12px] font-medium whitespace-nowrap shrink-0 px-3 py-1.5 rounded-xl transition ${
                    theme === "light"
                      ? "bg-blue-600/[0.08] text-blue-700 group-hover:bg-blue-600 group-hover:text-white"
                      : "bg-blue-400/[0.14] text-blue-200 group-hover:bg-blue-500 group-hover:text-white"
                  }`}
                >
                  Ochish
                </span>
              </button>

              {/* Quiet Dual QR Access Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full mt-5">
                <button
                  type="button"
                  onClick={() => setIsWebsiteQrModalOpen(true)}
                  className="p-3.5 rounded-2xl soft-card flex items-center justify-between gap-3 cursor-pointer transition-all hover:-translate-y-0.5 active:scale-[0.99] group text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-white p-1 shadow-xs shrink-0 flex items-center justify-center overflow-hidden">
                      <img
                        src="/assets/aistudio/URL_QR_Code_974b4945.png"
                        alt="Sayt QR"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`font-semibold text-[13px] truncate ${
                          theme === "light" ? "text-slate-800" : "text-slate-100"
                        }`}
                      >
                        Saytga kirish · QR
                      </div>
                      <p
                        className={`text-[12px] truncate ${
                          theme === "light" ? "text-slate-500" : "text-slate-400"
                        }`}
                      >
                        Kamerani qaratib, darhol oching
                      </p>
                    </div>
                  </div>
                  <ArrowUp className="w-4 h-4 rotate-45 text-slate-400 group-hover:text-blue-500 transition-colors shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/telegram")}
                  className="p-3.5 rounded-2xl soft-card flex items-center justify-between gap-3 cursor-pointer transition-all hover:-translate-y-0.5 active:scale-[0.99] group text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-white p-1 shadow-xs shrink-0 flex items-center justify-center overflow-hidden">
                      <img
                        src="/assets/aistudio/OsonAI___Bot_7e7e535c.png"
                        alt="Telegram Bot QR"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`font-semibold text-[13px] truncate ${
                          theme === "light" ? "text-slate-800" : "text-slate-100"
                        }`}
                      >
                        Telegram · @osonaiuzbot
                      </div>
                      <p
                        className={`text-[12px] truncate ${
                          theme === "light" ? "text-slate-500" : "text-slate-400"
                        }`}
                      >
                        Messenjerda tezkor yordamchi
                      </p>
                    </div>
                  </div>
                  <ArrowUp className="w-4 h-4 rotate-45 text-slate-400 group-hover:text-sky-500 transition-colors shrink-0" />
                </button>
              </div>
            </motion.div>
          )}

          {/* Render real message list */}
          {activeConv && activeConv.messages.length > 1 && (
            <div className="max-w-3xl mx-auto w-full space-y-8 pb-6">
              {activeConv.messages.map((msg, index) => {
                const isUser = msg.role === "user";
                const isLight = theme === "light";
                const shouldStream = !isUser && msg.id === streamingMsgId;

                return (
                  <motion.div
                    key={msg.id || index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className={isUser ? "flex flex-col items-end group" : "flex gap-3.5 sm:gap-4 items-start group"}
                  >
                    {/* Subtle AI mark (only for model messages, like Gemini/ChatGPT) */}
                    {!isUser && (
                      <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shrink-0 mt-0.5 shadow-[0_4px_12px_-4px_rgba(37,99,235,0.45)]">
                        <Sparkles className="h-4 w-4" />
                      </div>
                    )}

                    {/* Message Body */}
                    <div
                      className={`flex flex-col gap-1.5 min-w-0 ${
                        isUser ? "max-w-[85%] sm:max-w-[75%] items-end" : "flex-1"
                      }`}
                    >
                      {/* Inline Editing for User Message */}
                      {editingMsgId === msg.id && isUser ? (
                        <div className="w-full p-3.5 rounded-3xl soft-composer min-w-[260px] sm:min-w-[380px]">
                          <textarea
                            value={editingMsgText}
                            onChange={(e) => setEditingMsgText(e.target.value)}
                            className="w-full text-[15px] bg-transparent outline-none resize-none leading-relaxed"
                            rows={3}
                            autoFocus
                          />
                          <div className="flex justify-end gap-2 mt-2.5">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className={`px-3 py-1.5 rounded-xl text-[13px] font-medium transition cursor-pointer ${
                                isLight
                                  ? "text-slate-600 hover:bg-slate-900/[0.06]"
                                  : "text-slate-300 hover:bg-white/[0.08]"
                              }`}
                            >
                              Bekor qilish
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditUserMessage(msg.id, editingMsgText)}
                              className="px-4 py-1.5 rounded-xl text-[13px] font-medium bg-blue-600 hover:bg-blue-500 text-white transition cursor-pointer active:scale-[0.98]"
                            >
                              Saqlash va yuborish
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={
                            isUser
                              ? "rounded-3xl px-5 py-3 text-[15px] leading-[1.6] soft-user-bubble select-text"
                              : `w-full select-text ${isLight ? "text-slate-800" : "text-slate-200"}`
                          }
                        >
                          {/* Display uploaded attachments if any */}
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 mb-3">
                              {msg.attachments.map((att, attIdx) => (
                                <div
                                  key={attIdx}
                                  className={`overflow-hidden rounded-2xl border p-1 ${
                                    isLight
                                      ? "border-slate-900/[0.08] bg-white/80"
                                      : "border-white/[0.08] bg-black/20"
                                  }`}
                                >
                                  {att.type.startsWith("image/") ? (
                                    <div
                                      className="relative group/img cursor-pointer"
                                      onClick={() => setPreviewImageModal(att.data)}
                                    >
                                      <img
                                        src={att.data}
                                        alt={att.name}
                                        className="max-h-52 max-w-xs object-cover rounded-xl transition group-hover/img:opacity-90"
                                        referrerPolicy="no-referrer"
                                      />
                                      <div className="absolute inset-0 bg-slate-950/35 opacity-0 group-hover/img:opacity-100 transition flex items-center justify-center rounded-xl">
                                        <Eye className="h-5 w-5 text-white" />
                                      </div>
                                    </div>
                                  ) : (
                                    <a
                                      href={att.data}
                                      download={att.name}
                                      className={`flex items-center gap-2 px-3 py-2 text-[13px] font-medium ${
                                        isLight ? "text-blue-700" : "text-blue-300"
                                      }`}
                                    >
                                      <File className="h-4 w-4 shrink-0" />
                                      <span className="truncate max-w-[160px]">{att.name}</span>
                                      <span className="text-[11px] opacity-60 tabular-nums">
                                        {formatFileSize(att.size)}
                                      </span>
                                      <Download className="h-3.5 w-3.5 ml-1" />
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {isUser ? (
                            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                          ) : (
                            <SoftMarkdown
                              text={msg.text}
                              msgId={msg.id || String(index)}
                              theme={theme}
                              stream={shouldStream}
                              copiedId={copiedId}
                              onCopy={handleCopy}
                              onLivePreview={(payload) => setLiveCanvasCode(payload)}
                              onPreviewImage={(url) => setPreviewImageModal(url)}
                              onStreamComplete={() => {
                                if (streamingMsgId === msg.id) {
                                  setStreamingMsgId(null);
                                }
                              }}
                            />
                          )}
                        </div>
                      )}

                      {/* Grounded web sources (strictly http/https) */}
                      {!isUser && msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-[12px] text-slate-500 dark:text-slate-400">
                          <Globe className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                          <span className="font-medium">Manbalar:</span>
                          {msg.sources.map((src, sIdx) => {
                            const safeHref = sanitizeWebUrl(src.url);
                            if (!safeHref) return null;
                            let label = src.title || "";
                            if (!label) {
                              try {
                                label = new URL(safeHref).hostname.replace(/^www\./, "");
                              } catch {
                                label = safeHref;
                              }
                            }
                            return (
                              <React.Fragment key={safeHref}>
                                {sIdx > 0 && <span aria-hidden="true">·</span>}
                                <a
                                  href={safeHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline max-w-[210px] truncate"
                                >
                                  <span className="truncate">{label}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      )}

                      {/* Quiet unboxed action buttons */}
                      {!isUser ? (
                        <div className="flex flex-col gap-2 pt-0.5">
                          <div className="flex flex-wrap items-center gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.text, `msg-${msg.id}`)}
                              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-medium transition-colors cursor-pointer ${
                                copiedId === `msg-${msg.id}`
                                  ? isLight
                                    ? "text-emerald-700 bg-emerald-500/10"
                                    : "text-emerald-400 bg-emerald-500/15"
                                  : isLight
                                    ? "text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.05]"
                                    : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.07]"
                              }`}
                              title="Javobni nusxalash"
                            >
                              {copiedId === `msg-${msg.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Nusxalandi</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Nusxalash</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => speakText(msg.text, msg.id)}
                              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-medium transition-colors cursor-pointer ${
                                speakingMsgId === msg.id || loadingSpeechMsgId === msg.id
                                  ? isLight
                                    ? "text-blue-700 bg-blue-600/10"
                                    : "text-blue-300 bg-blue-400/15"
                                  : isLight
                                    ? "text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.05]"
                                    : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.07]"
                              }`}
                              title={
                                loadingSpeechMsgId === msg.id
                                  ? "Bekor qilish"
                                  : speakingMsgId === msg.id
                                    ? "Ovozni to'xtatish"
                                    : `${activeVoiceActor.name} ovozida tinglash`
                              }
                            >
                              {loadingSpeechMsgId === msg.id ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  <span>Tayyorlanmoqda...</span>
                                </>
                              ) : speakingMsgId === msg.id ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5" />
                                  <span>To'xtatish</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" />
                                  <span>Tinglash</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setMindmapSource(msg.text)}
                              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-medium transition-colors cursor-pointer ${
                                isLight
                                  ? "text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.05]"
                                  : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.07]"
                              }`}
                              title="Javobni MindMap xaritasida ko'rish"
                            >
                              <Network className="h-3.5 w-3.5" />
                              <span>MindMap</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleReloadResponse(index)}
                              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-medium transition-colors cursor-pointer ${
                                msg.text.includes("Something went wrong") || msg.text.includes("xatolik")
                                  ? "text-rose-500 bg-rose-500/10 hover:bg-rose-500/15"
                                  : isLight
                                    ? "text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.05]"
                                    : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.07]"
                              }`}
                              title="Qayta javob olish"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Qayta</span>
                            </button>

                            {/* Quick Refine / Style menu */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRefineMenuMsgId((prev) =>
                                    prev === msg.id ? null : msg.id
                                  );
                                }}
                                className={`flex items-center gap-1 px-2 py-1.5 rounded-xl text-[12px] font-medium transition-colors cursor-pointer ${
                                  isLight
                                    ? "text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.05]"
                                    : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.07]"
                                }`}
                                title="Javobni tahrirlash / davom ettirish"
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Moslash</span>
                              </button>
                              {refineMenuMsgId === msg.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className={`absolute left-0 bottom-full mb-1.5 w-40 rounded-2xl border p-1 shadow-xl z-30 ${
                                    isLight
                                      ? "bg-white border-slate-900/[0.08] text-slate-800"
                                      : "bg-[#1a1f29] border-white/[0.09] text-slate-100"
                                  }`}
                                >
                                  {[
                                    { label: "Qisqaroq qil", prompt: "Yuqoridagi javobingni qisqa va londa qilib qayta yoz." },
                                    { label: "Batafsilroq qil", prompt: "Yuqoridagi javobingni batafsilroq va misollar bilan kengaytir." },
                                    { label: "Soddaroq tushuntir", prompt: "Yuqoridagi javobingni yanada sodda, hammaga tushunarli tilda tushuntir." },
                                    { label: "Davom ettir", prompt: "Yuqoridagi javobingni kelgan joyidan davom ettir." },
                                  ].map((opt) => (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => {
                                        setRefineMenuMsgId(null);
                                        handleSendMessage(opt.prompt);
                                      }}
                                      className={`w-full text-left px-3 py-2 rounded-xl text-[12.5px] transition cursor-pointer ${
                                        isLight
                                          ? "hover:bg-slate-900/[0.05]"
                                          : "hover:bg-white/[0.08]"
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            {!isTempChat && (
                              <button
                                type="button"
                                onClick={() => handleForkConversation(index)}
                                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                                  isLight
                                    ? "text-slate-400 hover:text-blue-700 hover:bg-slate-900/[0.05]"
                                    : "text-slate-500 hover:text-blue-300 hover:bg-white/[0.07]"
                                }`}
                                title="Shu joydan alohida suhbat ochish (nusxa)"
                                aria-label="Shu joydan suhbatni nusxalash"
                              >
                                <GitBranch className="h-3.5 w-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                if (activeConv) {
                                  handleRateMessage(activeConv.id, msg.id, "up");
                                  if (dislikeDraft?.msgId === msg.id) setDislikeDraft(null);
                                }
                              }}
                              aria-label="Javob yoqdi"
                              title="Yoqdi"
                              className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                                msg.feedback === "up"
                                  ? isLight
                                    ? "text-emerald-700 bg-emerald-500/10"
                                    : "text-emerald-400 bg-emerald-500/15"
                                  : isLight
                                    ? "text-slate-400 hover:text-emerald-700 hover:bg-slate-900/[0.05]"
                                    : "text-slate-500 hover:text-emerald-400 hover:bg-white/[0.07]"
                              }`}
                            >
                              <ThumbsUp className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (!activeConv) return;
                                setDislikeDraft((prev) =>
                                  prev?.msgId === msg.id
                                    ? null
                                    : { convId: activeConv.id, msgId: msg.id, reason: "", note: "" }
                                );
                              }}
                              aria-label="Javob yoqmadi"
                              title="Yoqmadi"
                              className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                                msg.feedback === "down"
                                  ? isLight
                                    ? "text-rose-700 bg-rose-500/10"
                                    : "text-rose-400 bg-rose-500/15"
                                  : isLight
                                    ? "text-slate-400 hover:text-rose-600 hover:bg-slate-900/[0.05]"
                                    : "text-slate-500 hover:text-rose-400 hover:bg-white/[0.07]"
                              }`}
                            >
                              <ThumbsDown className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {dislikeDraft && dislikeDraft.msgId === msg.id && (
                            <div
                              className={`p-3 rounded-2xl border max-w-md space-y-2.5 ${
                                isLight
                                  ? "bg-white border-slate-900/[0.08]"
                                  : "bg-[#1a1f29] border-white/[0.08]"
                              }`}
                            >
                              <div className="text-[12px] font-medium text-slate-600 dark:text-slate-300">
                                Nima yoqmadi? (ixtiyoriy)
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {["Noto‘g‘ri", "To‘liq emas", "Tushunarsiz", "Boshqa"].map((reason) => {
                                  const selected = dislikeDraft.reason === reason;
                                  return (
                                    <button
                                      key={reason}
                                      type="button"
                                      onClick={() =>
                                        setDislikeDraft((prev) =>
                                          prev ? { ...prev, reason: selected ? "" : reason } : null
                                        )
                                      }
                                      className={`px-2.5 py-1 rounded-lg text-[12px] border transition cursor-pointer ${
                                        selected
                                          ? isLight
                                            ? "bg-rose-50 border-rose-300 text-rose-700"
                                            : "bg-rose-500/20 border-rose-400/40 text-rose-200"
                                          : isLight
                                            ? "bg-slate-50 border-slate-900/[0.07] text-slate-600"
                                            : "bg-white/[0.04] border-white/[0.08] text-slate-300"
                                      }`}
                                    >
                                      {reason}
                                    </button>
                                  );
                                })}
                              </div>
                              <input
                                type="text"
                                value={dislikeDraft.note}
                                onChange={(e) =>
                                  setDislikeDraft((prev) =>
                                    prev ? { ...prev, note: e.target.value.slice(0, 500) } : null
                                  )
                                }
                                placeholder="Qisqa izoh..."
                                className={`w-full rounded-xl px-3 py-2 text-[12.5px] outline-none border ${
                                  isLight
                                    ? "bg-slate-50 border-slate-900/[0.08] text-slate-800"
                                    : "bg-white/[0.04] border-white/[0.08] text-slate-100"
                                }`}
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDislikeDraft(null)}
                                  className="px-3 py-1.5 rounded-lg text-[12px] text-slate-500 hover:bg-slate-500/10 cursor-pointer"
                                >
                                  Bekor qilish
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleRateMessage(
                                      dislikeDraft.convId,
                                      dislikeDraft.msgId,
                                      "down",
                                      dislikeDraft.reason,
                                      dislikeDraft.note
                                    );
                                    setDislikeDraft(null);
                                  }}
                                  className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                                >
                                  Yuborish
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        editingMsgId !== msg.id && (
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity pr-1">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.text, `msg-${msg.id}`)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isLight
                                  ? "text-slate-400 hover:text-slate-700 hover:bg-slate-900/[0.05]"
                                  : "text-slate-500 hover:text-slate-200 hover:bg-white/[0.07]"
                              }`}
                              title="Savolni nusxalash"
                            >
                              {copiedId === `msg-${msg.id}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingMsgText(msg.text);
                              }}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isLight
                                  ? "text-slate-400 hover:text-slate-700 hover:bg-slate-900/[0.05]"
                                  : "text-slate-500 hover:text-slate-200 hover:bg-white/[0.07]"
                              }`}
                              title="Xabarni tahrirlash"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {/* Gentle breathing typing indicator */}
              {isAiPending && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex gap-3.5 sm:gap-4 items-center"
                >
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-[0_4px_12px_-4px_rgba(37,99,235,0.45)]">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="flex items-center gap-1.5 py-2">
                    <span
                      className={`h-2 w-2 rounded-full soft-dot ${
                        theme === "light" ? "bg-slate-400" : "bg-slate-500"
                      }`}
                    />
                    <span
                      className={`h-2 w-2 rounded-full soft-dot ${
                        theme === "light" ? "bg-slate-400" : "bg-slate-500"
                      }`}
                    />
                    <span
                      className={`h-2 w-2 rounded-full soft-dot ${
                        theme === "light" ? "bg-slate-400" : "bg-slate-500"
                      }`}
                    />
                  </div>
                </motion.div>
              )}

              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        {/* FLOATING SOFT COMPOSER */}
        <footer className="relative px-4 sm:px-6 pb-4 pt-2 shrink-0 soft-canvas">
          {showScrollBottom && activeConv && activeConv.messages.length > 2 && (
            <button
              type="button"
              onClick={() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" })}
              aria-label="Pastga tushish"
              title="Oxiriga tushish"
              className={`absolute -top-11 left-1/2 -translate-x-1/2 h-9 w-9 rounded-full border shadow-md flex items-center justify-center transition cursor-pointer z-20 ${
                theme === "light"
                  ? "bg-white border-slate-900/[0.08] text-slate-700 hover:bg-slate-50"
                  : "bg-[#1a1f29] border-white/[0.12] text-slate-200 hover:bg-[#232938]"
              }`}
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}
          <div className="max-w-3xl mx-auto w-full flex flex-col gap-2">
            {/* Attachment preview strip */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 px-1 max-h-28 overflow-y-auto soft-scroll">
                {attachments.map((att, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 pl-2 pr-1.5 py-1.5 rounded-2xl text-[12px] border shadow-xs ${
                      theme === "light"
                        ? "bg-white border-slate-900/[0.08] text-slate-700"
                        : "bg-[#1a1e27] border-white/[0.08] text-slate-200"
                    }`}
                  >
                    {att.type.startsWith("image/") ? (
                      <img src={att.data} alt={att.name} className="h-6 w-6 rounded-lg object-cover" />
                    ) : (
                      <FileText className="h-4 w-4 text-blue-500 dark:text-blue-400 shrink-0" />
                    )}
                    <span className="max-w-[140px] truncate font-medium">{att.name}</span>
                    <span className="text-[11px] opacity-60 tabular-nums">
                      {formatFileSize(att.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAttachment(idx)}
                      className={`p-1 rounded-full transition cursor-pointer ${
                        theme === "light"
                          ? "hover:bg-slate-900/[0.07] text-slate-400 hover:text-slate-700"
                          : "hover:bg-white/[0.1] text-slate-500 hover:text-slate-200"
                      }`}
                      title="Faylni o'chirish"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Input Capsule */}
            {isSttRecording || isSttTranscribing ? (
              <SpeechToTextInput
                isRecording={isSttRecording}
                isTranscribing={isSttTranscribing}
                duration={sttDuration}
                audioLevel={sttAudioLevel}
                liveTranscript={sttLiveTranscript}
                selectedLang={sttLang}
                onSelectLang={setSttLang}
                onStartRecording={startSttRecording}
                onStopAndApply={handleSttApply}
                onStopAndSend={handleSttSend}
                onCancel={cancelSttRecording}
                errorMsg={sttError}
                theme={theme}
                disabled={isAiPending}
                audioDevices={sttAudioDevices}
                selectedDeviceId={sttSelectedDeviceId}
                onSelectDevice={setSttSelectedDeviceId}
                sensitivity={sttSensitivity}
                onChangeSensitivity={setSttSensitivity}
                threshold={sttThreshold}
                onChangeThreshold={setSttThreshold}
                noiseSuppression={sttNoiseSuppression}
                onChangeNoiseSuppression={setSttNoiseSuppression}
                echoCancellation={sttEchoCancellation}
                onChangeEchoCancellation={setSttEchoCancellation}
                onResetSettings={resetSttSettings}
                onRefreshDevices={refreshSttDevices}
                isTestingMic={isSttTestingMic}
                onToggleMicTest={toggleSttMicTest}
                testAudioLevel={sttTestAudioLevel}
              />
            ) : (
              <div className="relative flex items-center gap-1.5 rounded-[28px] px-2.5 py-2 soft-composer transition-all duration-150">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-2.5 rounded-full transition-colors cursor-pointer shrink-0 active:scale-95 ${
                    theme === "light"
                      ? "hover:bg-slate-900/[0.06] text-slate-500 hover:text-slate-900"
                      : "hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
                  }`}
                  title="Fayl biriktirish (Rasm, PDF, Kod, Hujjatlar)"
                >
                  <Paperclip className="h-[18px] w-[18px]" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsPromptLibraryOpen(true)}
                  className={`hidden sm:flex p-2.5 rounded-full transition-colors cursor-pointer shrink-0 active:scale-95 ${
                    theme === "light"
                      ? "hover:bg-slate-900/[0.06] text-slate-500 hover:text-slate-900"
                      : "hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
                  }`}
                  title="Tayyor promptlar kutubxonasi (/)"
                  aria-label="Promptlar kutubxonasi"
                >
                  <BookMarked className="h-[18px] w-[18px]" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsWebSearchEnabled((v) => !v)}
                  aria-pressed={isWebSearchEnabled}
                  className={`p-2.5 rounded-full transition-colors cursor-pointer shrink-0 active:scale-95 ${
                    isWebSearchEnabled
                      ? theme === "light"
                        ? "bg-blue-600/12 text-blue-700"
                        : "bg-blue-400/20 text-blue-300"
                      : theme === "light"
                        ? "hover:bg-slate-900/[0.06] text-slate-500 hover:text-slate-900"
                        : "hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
                  }`}
                  title={
                    isWebSearchEnabled
                      ? "Internetdan qidirish faol (Ctrl+Shift+I)"
                      : "Internetdan qidirish (Ctrl+Shift+I)"
                  }
                >
                  <Globe className="h-[18px] w-[18px]" />
                </button>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  multiple
                  className="hidden"
                />

                <textarea
                  ref={composerTextareaRef}
                  value={inputMsg}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "/") {
                      setIsPromptLibraryOpen(true);
                      setInputMsg("");
                      return;
                    }
                    setInputMsg(val);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={
                    isTempChat
                      ? "Vaqtinchalik savol yozing..."
                      : activeGem
                        ? `${activeGem.name}ga savol bering...`
                        : activeProject
                          ? `${activeProject.title} bo'yicha so'rang...`
                          : "OsonAI ga savol bering... (/ — shablonlar)"
                  }
                  rows={1}
                  className={`w-full text-[15px] bg-transparent outline-none resize-none leading-relaxed px-2 py-1.5 max-h-36 ${
                    theme === "light"
                      ? "text-slate-800 placeholder:text-slate-400"
                      : "text-slate-100 placeholder:text-slate-500"
                  }`}
                />

                <SpeechToTextInput
                  isRecording={isSttRecording}
                  isTranscribing={isSttTranscribing}
                  duration={sttDuration}
                  audioLevel={sttAudioLevel}
                  liveTranscript={sttLiveTranscript}
                  selectedLang={sttLang}
                  onSelectLang={setSttLang}
                  onStartRecording={startSttRecording}
                  onStopAndApply={handleSttApply}
                  onStopAndSend={handleSttSend}
                  onCancel={cancelSttRecording}
                  errorMsg={sttError}
                  theme={theme}
                  disabled={isAiPending}
                  audioDevices={sttAudioDevices}
                  selectedDeviceId={sttSelectedDeviceId}
                  onSelectDevice={setSttSelectedDeviceId}
                  sensitivity={sttSensitivity}
                  onChangeSensitivity={setSttSensitivity}
                  threshold={sttThreshold}
                  onChangeThreshold={setSttThreshold}
                  noiseSuppression={sttNoiseSuppression}
                  onChangeNoiseSuppression={setSttNoiseSuppression}
                  echoCancellation={sttEchoCancellation}
                  onChangeEchoCancellation={setSttEchoCancellation}
                  onResetSettings={resetSttSettings}
                  onRefreshDevices={refreshSttDevices}
                  isTestingMic={isSttTestingMic}
                  onToggleMicTest={toggleSttMicTest}
                  testAudioLevel={sttTestAudioLevel}
                />

                {inputMsg.trim().length > 3 && !isAiPending && (
                  <button
                    type="button"
                    onClick={handleEnhancePrompt}
                    disabled={isEnhancingPrompt}
                    className={`p-2.5 rounded-full transition-colors cursor-pointer shrink-0 active:scale-95 ${
                      isEnhancingPrompt
                        ? "bg-blue-500/15 text-blue-500"
                        : theme === "light"
                          ? "hover:bg-blue-600/10 text-blue-600"
                          : "hover:bg-blue-400/15 text-blue-400"
                    }`}
                    title="Promptni boyitish"
                  >
                    <Wand2 className={`h-[18px] w-[18px] ${isEnhancingPrompt ? "animate-spin" : ""}`} />
                  </button>
                )}

                {isAiPending ? (
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    className={`p-2.5 rounded-full transition-all duration-150 cursor-pointer shrink-0 active:scale-95 ${
                      theme === "light"
                        ? "bg-slate-900 hover:bg-slate-800 text-white"
                        : "bg-slate-100 hover:bg-white text-slate-900"
                    }`}
                    title="Javobni to‘xtatish (Esc)"
                    aria-label="Javobni to‘xtatish"
                  >
                    <Square className="h-[15px] w-[15px] fill-current" />
                  </button>
                ) : !inputMsg.trim() && attachments.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeech();
                      setSpeakingMsgId(null);
                      setLoadingSpeechMsgId(null);
                      navigate("/live-voice");
                    }}
                    className="p-2.5 rounded-full transition-all duration-150 cursor-pointer shrink-0 active:scale-95 bg-gradient-to-br from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white shadow-[0_6px_18px_-6px_rgba(37,99,235,0.55)]"
                    title="Jonli ovozli suhbat"
                  >
                    <AudioLines className="h-[18px] w-[18px]" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={!inputMsg.trim() && attachments.length === 0}
                    className={`p-2.5 rounded-full transition-all duration-150 cursor-pointer shrink-0 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed ${
                      theme === "light"
                        ? "bg-slate-900 hover:bg-slate-800 text-white"
                        : "bg-slate-100 hover:bg-white text-slate-900"
                    }`}
                    title="Yuborish (Enter)"
                  >
                    <ArrowUp className="h-[18px] w-[18px] stroke-[2.25]" />
                  </button>
                )}
              </div>
            )}

            <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center">
              OsonAI noto'g'ri ma'lumot berishi mumkin. Muhim ma'lumotlarni tekshiring.
            </p>
          </div>
        </footer>
      </main>

      {/* MODALS */}
      {/* Docked Soft Live Preview Panel (Claude Artifacts / Gemini Canvas style) */}
      <AnimatePresence>
        {liveCanvasCode && (
          <LiveCanvasModal
            key="live-preview-panel"
            initialCode={liveCanvasCode.code}
            language={liveCanvasCode.language}
            theme={theme}
            onClose={() => setLiveCanvasCode(null)}
          />
        )}
      </AnimatePresence>

      {/* Gems & Personas Modal */}
      {isGemsModalOpen && (
        <GemsModal
          activeGem={activeGem}
          customGems={customGems}
          theme={theme}
          onSelectGem={(gem) => setActiveGem(gem)}
          onCreateGem={handleCreateGem}
          onDeleteGem={handleDeleteGem}
          onClose={handleCloseSectionRoute}
        />
      )}

      {/* Projects / Workspaces Modal */}
      {isProjectsModalOpen && (
        <ProjectsModal
          activeProject={activeProject}
          projects={projects}
          theme={theme}
          onSelectProject={(proj) => setActiveProject(proj)}
          onCreateProject={handleCreateProject}
          onUpdateProject={handleUpdateProject}
          onDeleteProject={handleDeleteProject}
          onClose={handleCloseSectionRoute}
        />
      )}

      {/* Concept MindMap Visualizer Modal */}
      {mindmapSource && (
        <MindmapModal
          sourceText={mindmapSource}
          theme={theme}
          onClose={() => setMindmapSource(null)}
        />
      )}

      {/* Telegram Bot Modal */}
      <TelegramBotModal
        isOpen={isTelegramModalOpen}
        onClose={handleCloseSectionRoute}
        theme={theme}
        onOpenWebsiteQrModal={() => setIsWebsiteQrModalOpen(true)}
      />

      {/* Website QR Code Modal */}
      <WebsiteQrModal
        isOpen={isWebsiteQrModalOpen}
        onClose={() => setIsWebsiteQrModalOpen(false)}
        theme={theme}
        onOpenTelegramModal={() => navigate("/telegram")}
      />

      {/* Fullscreen Image Preview Modal */}
      {previewImageModal && (
        <div 
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setPreviewImageModal(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <img
              src={previewImageModal}
              alt="Katta rasm"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl border border-slate-700/50"
              referrerPolicy="no-referrer"
            />
            <button
              onClick={() => setPreviewImageModal(null)}
              className="absolute top-4 right-4 p-2.5 rounded-full bg-black/70 hover:bg-black/90 text-white transition shadow-lg"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Voice Studio & MP3 Generator Modal (/voice) */}
      <VoiceStudioModal
        isOpen={isVoiceModalOpen}
        initialTab={voiceModalTab}
        onClose={handleCloseSectionRoute}
        selectedVoiceId={selectedVoiceId}
        onSelectVoice={handleSelectVoice}
        theme={theme}
      />

      {/* Real-time Live Voice Conversation Modal (/live-voice) */}
      <LiveVoiceModal
        isOpen={isLiveModalOpen}
        onClose={handleCloseSectionRoute}
        selectedVoiceId={selectedVoiceId}
        onSelectVoice={handleSelectVoice}
        selectedModelId={selectedModelId}
        theme={theme}
      />

      {/* Non-blocking voice error toast */}
      <AnimatePresence>
        {speechError && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl bg-rose-600/95 backdrop-blur-md text-white text-[13px] font-medium shadow-[var(--shadow-card)] flex items-center gap-2.5"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{speechError}</span>
            <button
              type="button"
              onClick={() => setSpeechError(null)}
              className="ml-1 opacity-80 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <SearchChatsModal
        isOpen={isSearchModalOpen}
        theme={theme}
        conversations={conversations}
        activeId={activeId}
        onSelect={(id) => {
          setActiveId(id);
          navigate(`/c/${encodeURIComponent(id)}`);
        }}
        onClose={() => setIsSearchModalOpen(false)}
      />

      <ShareChatModal
        isOpen={isShareModalOpen}
        theme={theme}
        firebaseUser={user}
        conversationId={activeConv?.id || null}
        title={activeConv?.title || "Yangi suhbat"}
        messages={activeConv?.messages || []}
        onNavigateLogin={() => navigate("/login")}
        onClose={() => setIsShareModalOpen(false)}
      />

      <PromptLibraryModal
        isOpen={isPromptLibraryOpen}
        theme={theme}
        onSelectPrompt={(prompt) => {
          setInputMsg(prompt);
          window.setTimeout(() => composerTextareaRef.current?.focus(), 40);
        }}
        onClose={() => setIsPromptLibraryOpen(false)}
      />

      <ShortcutsModal
        isOpen={isShortcutsOpen}
        theme={theme}
        onClose={() => setIsShortcutsOpen(false)}
      />

      <PWAInstallBanner theme={theme} />
      <OfflineIndicator />
    </div>
  );
}
