import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  query, 
  onSnapshot, 
  serverTimestamp, 
  getDocs, 
  setDoc, 
  getDoc,
  getDocFromServer,
  limit 
} from "firebase/firestore";
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  browserLocalPersistence, 
  setPersistence,
  User 
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

// Environment variable overrides with fallback to firebase-applet-config.json
const env = (import.meta as any).env || {};

// Optional custom Firebase configuration override (e.g., carelog-dfd39)
let customConfig: any = null;
try {
  const saved = typeof window !== "undefined" ? localStorage.getItem("carelog_custom_firebase_config") : null;
  if (saved) {
    customConfig = JSON.parse(saved);
  }
} catch {}

export const firebaseOptions = {
  apiKey: customConfig?.apiKey || env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey,
  authDomain: customConfig?.authDomain || env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
  projectId: customConfig?.projectId || env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
  storageBucket: customConfig?.storageBucket || env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket,
  messagingSenderId: customConfig?.messagingSenderId || env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
  appId: customConfig?.appId || env.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
};

export const activeFirestoreDatabaseId = customConfig?.firestoreDatabaseId || (firebaseConfig as any).firestoreDatabaseId || "(default)";

// Initialize Firebase App instance
export const app = getApps().length === 0 ? initializeApp(firebaseOptions) : getApp();

// Initialize Firestore using the provisioned or custom database ID
export const db = getFirestore(app, activeFirestoreDatabaseId);

// Initialize Authentication using the EXACT SAME Firebase App instance
export const auth = getAuth(app);

// Ensure local persistence for seamless page reload and return sessions
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn("Firebase Auth persistence configuration warning:", err);
});

// Google Auth Provider setup
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// Error handling specification
export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Optional background connection test probe
async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.warn("Firebase notice: client is offline.");
    }
  }
}
testConnection();

// Authentication Helpers
export const signInWithGoogle = async (): Promise<User | null> => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: any) {
    // 1. User canceled or closed popup - normal user flow, silently return null
    if (
      error?.code === "auth/popup-closed-by-user" || 
      error?.code === "auth/cancelled-popup-request"
    ) {
      console.log("Google sign-in popup was dismissed by user.");
      return null;
    }

    // 2. Unauthorized domain (only when domain is genuinely unlisted)
    if (error?.code === "auth/unauthorized-domain") {
      console.warn("Firebase Auth: Current domain is not registered under Authorized Domains.", {
        domain: typeof window !== "undefined" ? window.location.hostname : "",
        projectId: firebaseConfig.projectId,
      });
      const customErr: any = new Error("FIREBASE_AUTH_UNAUTHORIZED_DOMAIN");
      customErr.code = "auth/unauthorized-domain";
      customErr.domain = typeof window !== "undefined" ? window.location.hostname : "";
      customErr.projectId = firebaseConfig.projectId;
      throw customErr;
    }

    // 3. Any other error - log diagnostic info accurately without distorting error code
    console.warn("Google Sign-In notice:", {
      code: error?.code,
      message: error?.message,
    });
    throw error;
  }
};

export const logoutUser = async (): Promise<void> => {
  await signOut(auth);
};

export const subscribeToAuthState = (callback: (user: User | null) => void) => {
  return onAuthStateChanged(auth, callback);
};

export const getCurrentUser = (): User | null => {
  return auth.currentUser;
};

// Data Models
export interface SavedLogItem {
  id?: string;
  userId: string;
  clientName: string;
  date: string;
  type: "생활일지" | "프로그램일지";
  content: string;
  inputs?: any;
  createdAt?: any;
  updatedAt?: any;
}

export interface CareDraft {
  userId: string;
  name: string;
  date: string;
  type: "생활일지" | "프로그램일지";
  transit?: string;
  hygiene?: string;
  diet?: string;
  health?: string;
  program?: string;
  others?: string;
  programName?: string;
  observation?: string;
  support?: string;
  reaction?: string;
  plan?: string;
  isBatchMode?: boolean;
  batchClients?: any[];
  result?: string;
  updatedAt?: any;
}

// 1. Add a generated log to user's isolated records (/users/{uid}/records)
export const saveLogToFirestore = async (logData: {
  clientName: string;
  date: string;
  type: "생활일지" | "프로그램일지";
  content: string;
  inputs?: any;
}): Promise<string | null> => {
  const user = auth.currentUser;
  if (!user) {
    console.warn("saveLogToFirestore called without authenticated user.");
    return null;
  }

  const path = `users/${user.uid}/records`;
  try {
    const docRef = await addDoc(collection(db, "users", user.uid, "records"), {
      userId: user.uid,
      clientName: logData.clientName,
      date: logData.date,
      type: logData.type,
      content: logData.content,
      inputs: logData.inputs || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

// 2. Batch save logs to user's isolated records (/users/{uid}/records)
export const batchSaveLogsToFirestore = async (logs: {
  clientName: string;
  date: string;
  type: "생활일지" | "프로그램일지";
  content: string;
  inputs?: any;
}[]): Promise<number> => {
  const user = auth.currentUser;
  if (!user) {
    console.warn("batchSaveLogsToFirestore called without authenticated user.");
    return 0;
  }

  const path = `users/${user.uid}/records`;
  let count = 0;
  try {
    for (const log of logs) {
      if (log.clientName && log.content) {
        await addDoc(collection(db, "users", user.uid, "records"), {
          userId: user.uid,
          clientName: log.clientName,
          date: log.date,
          type: log.type,
          content: log.content,
          inputs: log.inputs || null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        count++;
      }
    }
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

// 3. Delete a saved log from user's isolated records
export const deleteLogFromFirestore = async (logId: string): Promise<boolean> => {
  const user = auth.currentUser;
  if (!user) return false;

  const path = `users/${user.uid}/records/${logId}`;
  try {
    await deleteDoc(doc(db, "users", user.uid, "records", logId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

// 4. Delete multiple logs from user's isolated records
export const deleteMultipleLogsFromFirestore = async (logIds: string[]): Promise<number> => {
  const user = auth.currentUser;
  if (!user) return 0;

  let deletedCount = 0;
  for (const id of logIds) {
    if (id) {
      const path = `users/${user.uid}/records/${id}`;
      try {
        await deleteDoc(doc(db, "users", user.uid, "records", id));
        deletedCount++;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  }
  return deletedCount;
};

// 5. Delete all logs from user's isolated records
export const deleteAllLogsFromFirestore = async (): Promise<boolean> => {
  const user = auth.currentUser;
  if (!user) return false;

  const path = `users/${user.uid}/records`;
  try {
    const snapshot = await getDocs(collection(db, "users", user.uid, "records"));
    for (const docSnap of snapshot.docs) {
      await deleteDoc(doc(db, "users", user.uid, "records", docSnap.id));
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

// 6. Real-time subscription to user's isolated care logs
export const subscribeToCareLogs = (
  callback: (logs: SavedLogItem[]) => void,
  onStatusChange?: (status: "connected" | "error" | "disconnected") => void
) => {
  let unsubscribeSnapshot: (() => void) | null = null;

  const updateListener = (user: User | null) => {
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
      unsubscribeSnapshot = null;
    }

    if (!user) {
      callback([]);
      if (onStatusChange) onStatusChange("disconnected");
      return;
    }

    const path = `users/${user.uid}/records`;
    try {
      const q = query(
        collection(db, "users", user.uid, "records"),
        limit(200)
      );

      unsubscribeSnapshot = onSnapshot(
        q,
        (snapshot) => {
          const items: SavedLogItem[] = [];
          snapshot.forEach((docSnap) => {
            items.push({
              id: docSnap.id,
              ...(docSnap.data() as Omit<SavedLogItem, "id">),
            });
          });
          // Sort descending by creation timestamp in memory
          items.sort((a, b) => {
            const timeA = a.createdAt?.seconds || 0;
            const timeB = b.createdAt?.seconds || 0;
            return timeB - timeA;
          });
          callback(items);
          if (onStatusChange) onStatusChange("connected");
        },
        (error) => {
          if (onStatusChange) onStatusChange("error");
          console.warn("Firestore subscription notice:", error?.message || error);
        }
      );
    } catch (e) {
      if (onStatusChange) onStatusChange("error");
      console.warn("Firestore subscription init notice:", e);
    }
  };

  const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
    updateListener(user);
  });

  return () => {
    if (unsubscribeSnapshot) unsubscribeSnapshot();
    unsubscribeAuth();
  };
};

// 7. Save batch client preset to user's isolated storage
export const saveBatchClientsToCloud = async (clients: any[]): Promise<boolean> => {
  const user = auth.currentUser;
  if (!user) return false;

  const path = `users/${user.uid}/batch_presets/default`;
  try {
    await setDoc(doc(db, "users", user.uid, "batch_presets", "default"), {
      userId: user.uid,
      name: "default",
      clients,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

// 8. Load batch client preset from user's isolated storage
export const loadBatchClientsFromCloud = async (): Promise<any[] | null> => {
  const user = auth.currentUser;
  if (!user) return null;

  const path = `users/${user.uid}/batch_presets/default`;
  try {
    const docSnap = await getDoc(doc(db, "users", user.uid, "batch_presets", "default"));
    if (docSnap.exists()) {
      const data = docSnap.data();
      return data.clients || null;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
};

// 9. Auto-save current working draft (/users/{uid}/draft/current)
export const saveDraftToCloud = async (draftData: Omit<CareDraft, "userId" | "updatedAt">): Promise<boolean> => {
  const user = auth.currentUser;
  if (!user) return false;

  const path = `users/${user.uid}/draft/current`;
  try {
    await setDoc(doc(db, "users", user.uid, "draft", "current"), {
      ...draftData,
      userId: user.uid,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

// 10. Load current working draft from cloud (/users/{uid}/draft/current)
export const loadDraftFromCloud = async (): Promise<CareDraft | null> => {
  const user = auth.currentUser;
  if (!user) return null;

  const path = `users/${user.uid}/draft/current`;
  try {
    const docSnap = await getDoc(doc(db, "users", user.uid, "draft", "current"));
    if (docSnap.exists()) {
      return docSnap.data() as CareDraft;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
};

// 11. Managed Client Profiles & Behavioral Traits (Up to 30 clients per user)
export interface ManagedClient {
  id: string;
  userId?: string;
  name: string;
  gender?: "남" | "여" | "";
  birth?: string;
  personality?: string;
  communication?: string;
  behaviorTraits?: string;
  notes?: string;
  updatedAt?: any;
}

export const saveManagedClientToFirestore = async (client: ManagedClient): Promise<string | null> => {
  const user = auth.currentUser;
  if (!user) return null;

  const path = `users/${user.uid}/managed_clients/${client.id}`;
  try {
    await setDoc(doc(db, "users", user.uid, "managed_clients", client.id), {
      ...client,
      userId: user.uid,
      updatedAt: serverTimestamp(),
    });
    return client.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

export const deleteManagedClientFromFirestore = async (clientId: string): Promise<boolean> => {
  const user = auth.currentUser;
  if (!user) return false;

  const path = `users/${user.uid}/managed_clients/${clientId}`;
  try {
    await deleteDoc(doc(db, "users", user.uid, "managed_clients", clientId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

export const subscribeToManagedClients = (callback: (clients: ManagedClient[]) => void) => {
  let unsubscribeSnapshot: (() => void) | null = null;

  const updateListener = (user: User | null) => {
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
      unsubscribeSnapshot = null;
    }

    if (!user) {
      // Do NOT emit empty array when user is unauthenticated, preserving local data
      return;
    }

    const path = `users/${user.uid}/managed_clients`;
    try {
      const q = query(
        collection(db, "users", user.uid, "managed_clients"),
        limit(30)
      );

      unsubscribeSnapshot = onSnapshot(
        q,
        (snapshot) => {
          const items: ManagedClient[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            items.push({
              id: docSnap.id,
              name: data.name || "",
              gender: data.gender || "",
              birth: data.birth || "",
              personality: data.personality || "",
              communication: data.communication || "",
              behaviorTraits: data.behaviorTraits || "",
              notes: data.notes || "",
              updatedAt: data.updatedAt,
            });
          });
          // Sort by name or update time
          items.sort((a, b) => a.name.localeCompare(b.name, "ko"));
          callback(items);
        },
        (error) => {
          console.warn("Firestore managed_clients subscription notice:", error?.message || error);
        }
      );
    } catch (e) {
      console.warn("Firestore managed_clients subscription init notice:", e);
    }
  };

  const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
    updateListener(user);
  });

  return () => {
    if (unsubscribeSnapshot) unsubscribeSnapshot();
    unsubscribeAuth();
  };
};

/**
 * Legacy Project Recovery: Fetch managed clients and saved care logs
 * from the user's original carelog-dfd39 Firebase project.
 */
export async function fetchLegacyDataFromCarelogDfd(
  apiKey: string,
  targetUid?: string
): Promise<{
  clients: ManagedClient[];
  logs: SavedLogItem[];
  error?: string;
}> {
  try {
    const legacyAppName = `legacy-carelog-${Date.now()}`;
    const legacyApp = initializeApp(
      {
        apiKey: apiKey.trim(),
        authDomain: "carelog-dfd39.firebaseapp.com",
        projectId: "carelog-dfd39",
        storageBucket: "carelog-dfd39.firebasestorage.app",
        messagingSenderId: "806270087266",
        appId: "1:806270087266:web:carelog-dfd39",
      },
      legacyAppName
    );

    const legacyDb = getFirestore(legacyApp, "(default)");
    const clients: ManagedClient[] = [];
    const logs: SavedLogItem[] = [];

    const uid = targetUid || auth.currentUser?.uid;

    if (uid) {
      // 1. Fetch managed_clients from carelog-dfd39
      try {
        const clientsSnap = await getDocs(
          collection(legacyDb, "users", uid, "managed_clients")
        );
        clientsSnap.forEach((docSnap) => {
          const d = docSnap.data();
          clients.push({
            id: docSnap.id,
            name: d.name || "",
            gender: d.gender || "",
            birth: d.birth || "",
            personality: d.personality || "",
            communication: d.communication || "",
            behaviorTraits: d.behaviorTraits || "",
            notes: d.notes || "",
            updatedAt: d.updatedAt,
          });
        });
      } catch (err: any) {
        console.warn("Legacy carelog-dfd39 managed_clients fetch notice:", err?.message || err);
      }

      // 2. Fetch care log records from carelog-dfd39
      try {
        const recordsSnap = await getDocs(
          collection(legacyDb, "users", uid, "records")
        );
        recordsSnap.forEach((docSnap) => {
          const d = docSnap.data();
          logs.push({
            id: docSnap.id,
            userId: uid,
            clientName: d.clientName || "",
            date: d.date || "",
            type: d.type || "생활일지",
            content: d.content || "",
            inputs: d.inputs || null,
            createdAt: d.createdAt || null,
          });
        });
      } catch (err: any) {
        console.warn("Legacy carelog-dfd39 records fetch notice:", err?.message || err);
      }
    }

    return { clients, logs };
  } catch (error: any) {
    return {
      clients: [],
      logs: [],
      error: error?.message || "carelog-dfd39 프로젝트 연결 중 오류가 발생했습니다.",
    };
  }
}

/**
 * Switch active Firebase project to user's custom configuration (e.g. carelog-dfd39)
 */
export function switchFirebaseProject(config: {
  apiKey: string;
  projectId: string;
  authDomain: string;
  storageBucket?: string;
  firestoreDatabaseId?: string;
}) {
  localStorage.setItem("carelog_custom_firebase_config", JSON.stringify(config));
  window.location.reload();
}

/**
 * Reset Firebase project back to default configuration
 */
export function resetFirebaseProject() {
  localStorage.removeItem("carelog_custom_firebase_config");
  window.location.reload();
}


