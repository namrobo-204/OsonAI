import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

export interface FileAttachment {
  name: string;
  type: string;
  data: string;
  size: number;
}

export interface WebSource {
  url: string;
  title?: string;
}

export type MessageFeedbackRating = "up" | "down";

export interface Message {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string; // ISO string format for safe serialization
  attachments?: FileAttachment[];
  sources?: WebSource[];
  feedback?: MessageFeedbackRating | null;
  feedbackNote?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: string; // ISO string format
  updatedAt?: string;
  userId: string;
  pinned?: boolean;
  archived?: boolean;
}

export interface ProjectFile {
  name: string;
  type: string;
  data: string;
  size: number;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  customInstructions: string;
  files?: ProjectFile[];
  createdAt: string;
  userId?: string;
  color?: string;
}

export interface CustomGem {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  icon: string;
  color: string;
  createdAt: string;
  userId?: string;
  isBuiltIn?: boolean;
}

export interface UserMemorySettings {
  userId?: string;
  memoryEnabled: boolean;
  memoryFacts: string[];
  customInstructions: string;
}

export interface SharedChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
  sources?: WebSource[];
}

export interface SharedChat {
  shareId: string;
  ownerId: string;
  conversationId: string;
  title: string;
  messages: SharedChatMessage[];
  createdAt?: any;
}

export interface MessageFeedbackDoc {
  userId: string;
  conversationId: string;
  messageId: string;
  rating: MessageFeedbackRating;
  reason?: string;
  note?: string;
}

export function sanitizeWebUrl(raw: string): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeSources(raw: unknown): WebSource[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: WebSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const url = sanitizeWebUrl((item as any).url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const titleRaw = typeof (item as any).title === "string" ? (item as any).title.trim().slice(0, 140) : "";
    out.push(titleRaw ? { url, title: titleRaw } : { url });
    if (out.length >= 8) break;
  }
  return out;
}

export function sanitizeMemoryFacts(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((f) => (typeof f === "string" ? f.trim().slice(0, 220) : ""))
    .filter(Boolean)
    .slice(0, 30);
}

function makeFeedbackDocId(userId: string, conversationId: string, messageId: string): string {
  const clean = `${userId}_${conversationId}_${messageId}`.replace(/[^a-zA-Z0-9_-]/g, "_");
  return clean.slice(0, 128);
}

function generateShareId(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `sh_${hex}`;
}

function cleanMessageForFirestore(m: Message): Record<string, any> {
  const entry: Record<string, any> = {
    id: String(m.id || "").slice(0, 128),
    role: m.role === "user" ? "user" : "model",
    text: String(m.text || ""),
    timestamp: typeof m.timestamp === "string" ? m.timestamp : new Date().toISOString(),
    attachments: Array.isArray(m.attachments) ? m.attachments : [],
  };
  const safeSources = sanitizeSources(m.sources);
  if (safeSources.length > 0) {
    entry.sources = safeSources;
  }
  if (m.feedback === "up" || m.feedback === "down") {
    entry.feedback = m.feedback;
  }
  if (typeof m.feedbackNote === "string" && m.feedbackNote.trim()) {
    entry.feedbackNote = m.feedbackNote.trim().slice(0, 500);
  }
  return entry;
}

// Save or update conversation in Firestore
export const saveConversation = async (conversation: Conversation) => {
  try {
    const docRef = doc(db, "conversations", conversation.id);
    await setDoc(docRef, {
      id: conversation.id,
      title: String(conversation.title || "Yangi suhbat").slice(0, 200),
      messages: (conversation.messages || []).slice(0, 500).map(cleanMessageForFirestore),
      createdAt: conversation.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      userId: conversation.userId,
      pinned: Boolean(conversation.pinned),
      archived: Boolean(conversation.archived),
    });
  } catch (error) {
    console.error("Firestore save error: ", error);
  }
};

// Load all conversations for a user, sorted by createdAt
export const loadConversations = async (userId: string): Promise<Conversation[]> => {
  try {
    const q = query(collection(db, "conversations"), where("userId", "==", userId), limit(150));
    const querySnapshot = await getDocs(q);
    const conversations: Conversation[] = [];

    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data() as Conversation;
      conversations.push({
        id: data.id,
        title: data.title || "Yangi suhbat",
        messages: data.messages || [],
        createdAt: data.createdAt || new Date().toISOString(),
        updatedAt: data.updatedAt,
        userId: data.userId,
        pinned: Boolean(data.pinned),
        archived: Boolean(data.archived),
      });
    });

    return conversations.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    console.error("Firestore load error: ", error);
    return [];
  }
};

// Delete conversation from Firestore
export const deleteConversationDoc = async (conversationId: string) => {
  try {
    const docRef = doc(db, "conversations", conversationId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error("Firestore delete error: ", error);
  }
};

// Projects Firestore operations
export const saveProject = async (project: Project) => {
  try {
    const docRef = doc(db, "projects", project.id);
    await setDoc(docRef, {
      ...project,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Firestore save project error: ", error);
  }
};

export const loadProjects = async (userId: string): Promise<Project[]> => {
  try {
    const q = query(collection(db, "projects"), where("userId", "==", userId), limit(50));
    const querySnapshot = await getDocs(q);
    const projects: Project[] = [];
    querySnapshot.forEach((docSnap) => {
      projects.push(docSnap.data() as Project);
    });
    return projects.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    console.error("Firestore load projects error: ", error);
    return [];
  }
};

export const deleteProjectDoc = async (projectId: string) => {
  try {
    const docRef = doc(db, "projects", projectId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error("Firestore delete project error: ", error);
  }
};

// Custom Gems Firestore operations
export const saveCustomGem = async (gem: CustomGem) => {
  try {
    const docRef = doc(db, "customGems", gem.id);
    await setDoc(docRef, {
      ...gem,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Firestore save custom gem error: ", error);
  }
};

export const loadCustomGems = async (userId: string): Promise<CustomGem[]> => {
  try {
    const q = query(collection(db, "customGems"), where("userId", "==", userId), limit(50));
    const querySnapshot = await getDocs(q);
    const gems: CustomGem[] = [];
    querySnapshot.forEach((docSnap) => {
      gems.push(docSnap.data() as CustomGem);
    });
    return gems.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    console.error("Firestore load custom gems error: ", error);
    return [];
  }
};

export const deleteCustomGemDoc = async (gemId: string) => {
  try {
    const docRef = doc(db, "customGems", gemId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error("Firestore delete custom gem error: ", error);
  }
};

// User Memory & Custom Instructions (strictly owner-only)
export const loadUserMemorySettings = async (userId: string): Promise<UserMemorySettings | null> => {
  try {
    const docRef = doc(db, "userSettings", userId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      userId,
      memoryEnabled: Boolean(data.memoryEnabled),
      memoryFacts: sanitizeMemoryFacts(data.memoryFacts),
      customInstructions:
        typeof data.customInstructions === "string"
          ? data.customInstructions.slice(0, 2000)
          : "",
    };
  } catch (error) {
    console.error("Firestore load userSettings error: ", error);
    return null;
  }
};

export const saveUserMemorySettings = async (
  userId: string,
  settings: UserMemorySettings
): Promise<boolean> => {
  try {
    const docRef = doc(db, "userSettings", userId);
    await setDoc(docRef, {
      userId,
      memoryEnabled: Boolean(settings.memoryEnabled),
      memoryFacts: sanitizeMemoryFacts(settings.memoryFacts),
      customInstructions: String(settings.customInstructions || "").slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.error("Firestore save userSettings error: ", error);
    return false;
  }
};

// Shared Chats (public get by unguessable shareId, zero PII/attachments)
export const createSharedChat = async (
  ownerId: string,
  conversationId: string,
  title: string,
  messages: Array<{
    id: string;
    role: "user" | "model";
    text: string;
    timestamp: string | Date;
    sources?: WebSource[];
  }>
): Promise<SharedChat> => {
  const shareId = generateShareId();
  const safeMessages: SharedChatMessage[] = messages
    .filter((m) => m && typeof m.text === "string" && m.text.trim().length > 0)
    .slice(0, 200)
    .map((m) => {
      const msg: SharedChatMessage = {
        id: String(m.id || "").slice(0, 128),
        role: m.role === "user" ? "user" : "model",
        text: m.text.slice(0, 24000),
        timestamp:
          m.timestamp instanceof Date
            ? m.timestamp.toISOString()
            : typeof m.timestamp === "string"
              ? m.timestamp
              : new Date().toISOString(),
      };
      const safeSources = sanitizeSources(m.sources);
      if (safeSources.length > 0) {
        msg.sources = safeSources;
      }
      return msg;
    });

  if (safeMessages.length === 0) {
    throw new Error("Ulashish uchun kamida bitta xabar bo‘lishi kerak.");
  }

  const safeTitle = String(title || "Ulashilgan suhbat").trim().slice(0, 200);
  const payload = {
    shareId,
    ownerId,
    conversationId: String(conversationId || "").slice(0, 128),
    title: safeTitle,
    messages: safeMessages,
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, "sharedChats", shareId), payload);
  return {
    shareId,
    ownerId,
    conversationId,
    title: safeTitle,
    messages: safeMessages,
  };
};

export const getSharedChat = async (shareId: string): Promise<SharedChat | null> => {
  if (!shareId || !/^[a-zA-Z0-9_-]{8,128}$/.test(shareId)) {
    return null;
  }
  const snap = await getDoc(doc(db, "sharedChats", shareId));
  if (!snap.exists()) return null;
  const data = snap.data() as SharedChat;
  return {
    shareId: data.shareId,
    ownerId: data.ownerId,
    conversationId: data.conversationId,
    title: data.title || "Ulashilgan suhbat",
    messages: Array.isArray(data.messages) ? data.messages : [],
    createdAt: data.createdAt,
  };
};

export const listMySharedChats = async (
  ownerId: string,
  conversationId?: string
): Promise<SharedChat[]> => {
  try {
    const q = query(
      collection(db, "sharedChats"),
      where("ownerId", "==", ownerId),
      limit(30)
    );
    const snap = await getDocs(q);
    const out: SharedChat[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as SharedChat;
      if (!conversationId || data.conversationId === conversationId) {
        out.push(data);
      }
    });
    return out;
  } catch (error) {
    console.error("Firestore list sharedChats error: ", error);
    return [];
  }
};

export const deleteSharedChat = async (shareId: string): Promise<void> => {
  await deleteDoc(doc(db, "sharedChats", shareId));
};

// Message Feedback (owner-only)
export const saveMessageFeedback = async (
  feedback: MessageFeedbackDoc
): Promise<boolean> => {
  try {
    const id = makeFeedbackDocId(
      feedback.userId,
      feedback.conversationId,
      feedback.messageId
    );
    const payload: Record<string, any> = {
      userId: feedback.userId,
      conversationId: String(feedback.conversationId).slice(0, 128),
      messageId: String(feedback.messageId).slice(0, 128),
      rating: feedback.rating,
      updatedAt: serverTimestamp(),
    };
    if (feedback.reason && feedback.reason.trim()) {
      payload.reason = feedback.reason.trim().slice(0, 80);
    }
    if (feedback.note && feedback.note.trim()) {
      payload.note = feedback.note.trim().slice(0, 500);
    }
    await setDoc(doc(db, "messageFeedback", id), payload);
    return true;
  } catch (error) {
    console.error("Firestore save feedback error: ", error);
    return false;
  }
};

// Sync local storage conversations to Firestore on login
export const syncLocalConversationsToCloud = async (
  userId: string,
  localConversations: any[]
) => {
  try {
    for (const conv of localConversations) {
      const safeId =
        typeof conv.id === "string" && /^[a-zA-Z0-9._-]+$/.test(conv.id)
          ? conv.id
          : `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

      const cloudConv: Conversation = {
        id: safeId,
        title: conv.title || "Yangi suhbat",
        userId,
        pinned: Boolean(conv.pinned),
        archived: Boolean(conv.archived),
        createdAt:
          conv.createdAt instanceof Date
            ? conv.createdAt.toISOString()
            : new Date(conv.createdAt).toISOString(),
        messages: (conv.messages || []).map((m: any) => ({
          id: String(m.id || "").slice(0, 128),
          role: m.role === "user" ? "user" : "model",
          text: String(m.text || ""),
          timestamp:
            m.timestamp instanceof Date
              ? m.timestamp.toISOString()
              : new Date(m.timestamp).toISOString(),
          ...(Array.isArray(m.sources) ? { sources: sanitizeSources(m.sources) } : {}),
        })),
      };
      await saveConversation(cloudConv);
    }
  } catch (error) {
    console.error("Error syncing local conversations: ", error);
  }
};
