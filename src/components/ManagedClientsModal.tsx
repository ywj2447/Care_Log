import React, { useState, useRef } from "react";
import { 
  Users, 
  Plus, 
  Trash2, 
  Edit3, 
  Search, 
  X, 
  Check, 
  UserCheck, 
  Sparkles, 
  MessageSquare, 
  AlertTriangle, 
  HelpCircle,
  FileText,
  Download,
  Upload,
  FileSpreadsheet
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  ManagedClient, 
  saveManagedClientToFirestore, 
  deleteManagedClientFromFirestore
} from "../lib/firebase";

interface ManagedClientsModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: ManagedClient[];
  onSelectClient?: (client: ManagedClient) => void;
  onSelectMultipleClients?: (selectedClients: ManagedClient[]) => void;
  selectionMode?: "none" | "single" | "multiple";
  isLoggedIn: boolean;
  onOpenLogin: () => void;
  onClientsChange?: (clients: ManagedClient[]) => void;
}

export const ManagedClientsModal: React.FC<ManagedClientsModalProps> = ({
  isOpen,
  onClose,
  clients,
  onSelectClient,
  onSelectMultipleClients,
  selectionMode = "none",
  isLoggedIn,
  onOpenLogin,
  onClientsChange
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [gender, setGender] = useState<"남" | "여" | "">("");
  const [birth, setBirth] = useState("");
  const [personality, setPersonality] = useState("");
  const [communication, setCommunication] = useState("");
  const [behaviorTraits, setBehaviorTraits] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Sub-modals for recovery and batch operations
  const [showBatchPasteModal, setShowBatchPasteModal] = useState(false);
  const [batchPasteText, setBatchPasteText] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Multiple selection for batch mode insertion
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  if (!isOpen) return null;

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.personality && c.personality.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (c.behaviorTraits && c.behaviorTraits.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const resetForm = () => {
    setName("");
    setGender("");
    setBirth("");
    setPersonality("");
    setCommunication("");
    setBehaviorTraits("");
    setNotes("");
    setFormError("");
    setEditingId(null);
    setIsEditing(false);
  };

  const handleStartAdd = () => {
    if (clients.length >= 30) {
      alert("담당 이용인은 최대 30명까지 등록할 수 있습니다.");
      return;
    }
    resetForm();
    setIsEditing(true);
  };

  const handleStartEdit = (client: ManagedClient) => {
    setEditingId(client.id);
    setName(client.name);
    setGender(client.gender || "");
    setBirth(client.birth || "");
    setPersonality(client.personality || "");
    setCommunication(client.communication || "");
    setBehaviorTraits(client.behaviorTraits || "");
    setNotes(client.notes || "");
    setFormError("");
    setIsEditing(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("이용인 성함은 필수 입력 항목입니다.");
      return;
    }

    setIsSaving(true);
    setFormError("");

    const clientToSave: ManagedClient = {
      id: editingId || `client_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      gender,
      birth: birth.trim(),
      personality: personality.trim(),
      communication: communication.trim(),
      behaviorTraits: behaviorTraits.trim(),
      notes: notes.trim(),
    };

    // 1. Always update local state immediately
    const updated = editingId
      ? clients.map(c => c.id === editingId ? clientToSave : c)
      : [...clients, clientToSave];

    if (onClientsChange) onClientsChange(updated);
    try {
      localStorage.setItem("carelog_managed_clients", JSON.stringify(updated));
      localStorage.setItem("carelog_managed_clients_backup", JSON.stringify(updated));
    } catch {}

    // 2. If logged in, also sync to Firestore
    if (isLoggedIn) {
      try {
        await saveManagedClientToFirestore(clientToSave);
      } catch (err: any) {
        console.warn("Firestore sync notice:", err);
      }
    }

    resetForm();
    setIsSaving(false);
  };

  const handleDelete = async (clientId: string, clientName: string) => {
    if (!confirm(`'${clientName}' 이용인 정보를 정말 삭제하시겠습니까?`)) {
      return;
    }

    const updated = clients.filter(c => c.id !== clientId);
    if (onClientsChange) onClientsChange(updated);
    try {
      localStorage.setItem("carelog_managed_clients", JSON.stringify(updated));
      localStorage.setItem("carelog_managed_clients_backup", JSON.stringify(updated));
    } catch {}

    if (editingId === clientId) {
      resetForm();
    }

    if (isLoggedIn) {
      try {
        await deleteManagedClientFromFirestore(clientId);
      } catch (err: any) {
        console.warn("Firestore delete notice:", err);
      }
    }
  };

  // 1. Enhanced Auto Recovery: Extracts full behavioral traits & notes from all storage keys
  const handleAutoRecover = () => {
    try {
      const recoveredMap = new Map<string, ManagedClient>();

      // Preserve existing clients
      clients.forEach(c => {
        if (c?.name?.trim()) recoveredMap.set(c.name.trim(), c);
      });

      // 1. Check backup key
      const backup = localStorage.getItem("carelog_managed_clients_backup");
      if (backup) {
        try {
          const parsed = JSON.parse(backup);
          if (Array.isArray(parsed)) {
            parsed.forEach((c: any) => {
              if (c?.name?.trim() && !recoveredMap.has(c.name.trim())) {
                recoveredMap.set(c.name.trim(), {
                  id: c.id || `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  name: c.name.trim(),
                  gender: c.gender || "",
                  birth: c.birth || "",
                  personality: c.personality || "",
                  communication: c.communication || "",
                  behaviorTraits: c.behaviorTraits || "",
                  notes: c.notes || "백업에서 복원됨",
                });
              }
            });
          }
        } catch {}
      }

      // 2. Check batch writing slots (extracting rich characteristics!)
      const batchStr = localStorage.getItem("carelog_batch_clients");
      if (batchStr) {
        try {
          const batchParsed = JSON.parse(batchStr);
          if (Array.isArray(batchParsed)) {
            batchParsed.forEach((b: any, idx: number) => {
              if (b?.name && b.name.trim().length > 0) {
                const bName = b.name.trim();
                const existing = recoveredMap.get(bName);
                const recovered: ManagedClient = {
                  id: existing?.id || `rec_batch_${idx}_${Date.now()}`,
                  name: bName,
                  gender: existing?.gender || "",
                  birth: existing?.birth || "",
                  personality: existing?.personality || b.program || b.others || "",
                  communication: existing?.communication || b.reaction || "",
                  behaviorTraits: existing?.behaviorTraits || b.observation || b.support || "",
                  notes: existing?.notes || (b.diet || b.health ? `식사: ${b.diet || '-'} / 건강: ${b.health || '-'}` : "작성 슬롯에서 복원됨"),
                };
                recoveredMap.set(bName, recovered);
              }
            });
          }
        } catch {}
      }

      // 3. Check single name and inputs
      const singleName = localStorage.getItem("w_name");
      if (singleName && singleName.trim().length > 0) {
        const sName = singleName.trim();
        const existing = recoveredMap.get(sName);
        const sObs = localStorage.getItem("w_observation") || "";
        const sSupp = localStorage.getItem("w_support") || "";
        const sReact = localStorage.getItem("w_reaction") || "";
        const sProg = localStorage.getItem("w_program") || "";
        const sOthers = localStorage.getItem("w_others") || "";
        recoveredMap.set(sName, {
          id: existing?.id || `rec_single_${Date.now()}`,
          name: sName,
          gender: existing?.gender || "",
          birth: existing?.birth || "",
          personality: existing?.personality || sProg || sOthers || "",
          communication: existing?.communication || sReact || "",
          behaviorTraits: existing?.behaviorTraits || sObs || sSupp || "",
          notes: existing?.notes || "단일 작성 슬롯에서 복원됨",
        });
      }

      // 4. Check saved logs (extracting clientName and full traits from generated content)
      const savedLogsStr = localStorage.getItem("carelog_local_saved_logs");
      if (savedLogsStr) {
        try {
          const parsedLogs = JSON.parse(savedLogsStr);
          if (Array.isArray(parsedLogs)) {
            parsedLogs.forEach((l: any, idx: number) => {
              if (l?.clientName && l.clientName.trim().length > 0) {
                const cName = l.clientName.trim();
                const existing = recoveredMap.get(cName);
                let extractedTraits = "";
                if (typeof l.content === "string") {
                  const lines = l.content.split("\n").filter((line: string) => 
                    line.includes("관찰") || line.includes("행동") || line.includes("지원") || line.includes("성향") || line.includes("특성")
                  );
                  if (lines.length > 0) {
                    extractedTraits = lines.slice(0, 2).join(" / ").replace(/[#*\[\]]/g, "").trim();
                  }
                }

                if (!existing) {
                  recoveredMap.set(cName, {
                    id: `rec_log_${idx}_${Date.now()}`,
                    name: cName,
                    gender: "",
                    birth: "",
                    personality: "",
                    communication: "",
                    behaviorTraits: extractedTraits || "",
                    notes: `과거 ${l.date || ''} 일지 기록에서 복원됨`,
                  });
                } else if (!existing.behaviorTraits && extractedTraits) {
                  existing.behaviorTraits = extractedTraits;
                }
              }
            });
          }
        } catch {}
      }

      const merged = Array.from(recoveredMap.values());
      const addedCount = merged.length - clients.length;
      if (addedCount > 0) {
        if (onClientsChange) onClientsChange(merged);
        try {
          localStorage.setItem("carelog_managed_clients", JSON.stringify(merged));
          localStorage.setItem("carelog_managed_clients_backup", JSON.stringify(merged));
        } catch {}
        alert(`총 ${merged.length}명의 담당 이용인 정보(성향 및 관찰 특성 포함)가 성공적으로 복원되었습니다!`);
      } else if (merged.length > 0) {
        if (onClientsChange) onClientsChange(merged);
        alert(`이미 모든 이용인(${merged.length}명) 정보가 정상 등록되어 있습니다.`);
      } else {
        alert("브라우저 로컬 저장소 및 과거 기록에서 복원할 수 있는 이용인 데이터가 없습니다. 상단 [carelog-dfd39 복구]를 통해 기존 클라우드 데이터베이스에서 가져와주세요.");
      }
    } catch {
      alert("복원 중 오류가 발생했습니다.");
    }
  };

  // 2. Batch Text Paste: Excel or comma/slash separated paste
  const handleBatchPasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchPasteText.trim()) return;

    const lines = batchPasteText.split(/\r?\n/).filter(l => l.trim().length > 0);
    const parsedList: ManagedClient[] = [];

    lines.forEach((line, idx) => {
      let parts: string[] = [];
      if (line.includes("\t")) {
        parts = line.split("\t");
      } else if (line.includes("/")) {
        parts = line.split("/");
      } else if (line.includes(",")) {
        parts = line.split(",");
      } else {
        parts = [line];
      }

      parts = parts.map(p => p.trim());
      const cName = parts[0] || "";
      if (cName) {
        parsedList.push({
          id: `batch_paste_${Date.now()}_${idx}`,
          name: cName,
          gender: (parts[1] === "남" || parts[1] === "여") ? (parts[1] as "남" | "여") : "",
          birth: parts[2] || "",
          personality: parts[3] || "",
          communication: parts[4] || "",
          behaviorTraits: parts[5] || "",
          notes: parts[6] || "",
        });
      }
    });

    if (parsedList.length === 0) {
      alert("유효한 이용인 이름을 찾을 수 없습니다.");
      return;
    }

    const currentMap = new Map<string, ManagedClient>();
    clients.forEach(c => currentMap.set(c.name.trim(), c));
    parsedList.forEach(p => currentMap.set(p.name.trim(), p));

    const updated = Array.from(currentMap.values()).slice(0, 30);
    if (onClientsChange) onClientsChange(updated);
    try {
      localStorage.setItem("carelog_managed_clients", JSON.stringify(updated));
      localStorage.setItem("carelog_managed_clients_backup", JSON.stringify(updated));
    } catch {}

    alert(`${parsedList.length}명의 이용인이 등록되었습니다. (총 ${updated.length}명)`);
    setShowBatchPasteModal(false);
    setBatchPasteText("");
  };

  // 3. JSON Export & Import
  const handleExportJson = () => {
    if (clients.length === 0) {
      alert("내보낼 담당 이용인 데이터가 없습니다.");
      return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(clients, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `carelog_clients_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter(p => p && typeof p.name === "string" && p.name.trim().length > 0);
          if (valid.length > 0) {
            const currentMap = new Map<string, ManagedClient>();
            clients.forEach(c => currentMap.set(c.name.trim(), c));
            valid.forEach((p: any, idx: number) => {
              currentMap.set(p.name.trim(), {
                id: p.id || `json_imp_${Date.now()}_${idx}`,
                name: p.name.trim(),
                gender: p.gender || "",
                birth: p.birth || "",
                personality: p.personality || "",
                communication: p.communication || "",
                behaviorTraits: p.behaviorTraits || "",
                notes: p.notes || "",
              });
            });
            const merged = Array.from(currentMap.values()).slice(0, 30);
            if (onClientsChange) onClientsChange(merged);
            try {
              localStorage.setItem("carelog_managed_clients", JSON.stringify(merged));
              localStorage.setItem("carelog_managed_clients_backup", JSON.stringify(merged));
            } catch {}
            alert(`${valid.length}명의 이용인 정보가 백업 파일에서 복원되었습니다.`);
          }
        }
      } catch {
        alert("올바른 JSON 백업 파일이 아닙니다.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : (prev.length < 6 ? [...prev, id] : prev)
    );
  };

  const handleApplySelectedBatch = () => {
    if (!onSelectMultipleClients) return;
    const chosen = clients.filter(c => selectedIds.includes(c.id));
    onSelectMultipleClients(chosen);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-gray-800"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-gray-900 leading-tight">담당 이용인 관리</h3>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                  {clients.length} / 30명 등록됨
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                등록된 특징(성향, 소통방식, 주의사항)은 일지 생성 시 AI가 안전하게 참고합니다.
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Not logged in warning banner */}
        {!isLoggedIn && (
          <div className="bg-amber-50 border-b border-amber-200 px-5 py-2.5 flex items-center justify-between gap-3 text-amber-800 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                로그인하지 않아도 브라우저 로컬 저장소에 상시 안전하게 자동 보존됩니다.
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-3 py-1 bg-amber-600 text-white rounded-md text-xs font-bold hover:bg-amber-700 transition-colors whitespace-nowrap shadow-2xs cursor-pointer"
            >
              Google 로그인하기
            </button>
          </div>
        )}

        {/* Body content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col lg:flex-row gap-5">
          {/* Left panel: List & Search */}
          <div className={`flex flex-col gap-3 ${isEditing ? "lg:w-1/2" : "w-full"}`}>
            {/* Action Bar */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="이름, 성향, 키워드 검색..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-gray-50/50"
                />
              </div>

              {!isEditing && (
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {/* Auto-recover button */}
                  <button
                    type="button"
                    onClick={handleAutoRecover}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 shadow-2xs transition-all whitespace-nowrap active:scale-95 cursor-pointer"
                    title="최근 작성 슬롯이나 과거 일지 기록에서 이용인 정보를 찾아 즉시 복원합니다"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    <span>기록 자동 복원</span>
                  </button>

                  {/* Batch paste button */}
                  <button
                    type="button"
                    onClick={() => setShowBatchPasteModal(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 shadow-2xs transition-all whitespace-nowrap active:scale-95 cursor-pointer"
                    title="엑셀이나 텍스트로 이용인 목록을 한 번에 붙여넣어 등록합니다"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-gray-600" />
                    <span>일괄 붙여넣기</span>
                  </button>

                  {/* JSON Backup Export & Import */}
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                    title="JSON 파일로 백업 다운로드"
                  >
                    <Download className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                    title="JSON 백업 파일 불러오기"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleImportJson} 
                    accept=".json" 
                    className="hidden" 
                  />

                  {/* Add New Client button */}
                  <button
                    type="button"
                    onClick={handleStartAdd}
                    disabled={clients.length >= 30}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-2xs transition-all disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>새 등록</span>
                  </button>
                </div>
              )}
            </div>

            {/* Batch mode multi-selection banner */}
            {selectionMode === "multiple" && clients.length > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 flex items-center justify-between text-xs text-blue-900">
                <div className="flex items-center gap-1.5 font-medium">
                  <UserCheck className="w-4 h-4 text-blue-600" />
                  <span>일괄 작성 슬롯에 적용할 이용인 선택 ({selectedIds.length}/6명)</span>
                </div>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleApplySelectedBatch}
                    className="px-2.5 py-1 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-2xs text-xs"
                  >
                    선택한 {selectedIds.length}명 일괄 적용
                  </button>
                )}
              </div>
            )}

            {/* Clients List or Empty State */}
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
              {clients.length === 0 ? (
                <div className="p-6 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto shadow-xs">
                    <Sparkles className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-gray-900">
                      등록된 담당 이용인이 비어 있나요? (이전 기록 복원 안내)
                    </h4>
                    <p className="text-xs text-gray-600 mt-1.5 max-w-md mx-auto leading-relaxed">
                      구글 로그인 연동 프로젝트가 갱신되었거나 브라우저 캐시 변경 시, 아래 <strong>원클릭 복원 도구</strong>로 이전에 작성해 두셨던 이용인의 성향, 소통방식, 주의사항을 즉시 되살릴 수 있습니다.
                    </p>
                  </div>

                  {/* 4 Direct Recovery Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-lg mx-auto pt-2">
                    <button
                      type="button"
                      onClick={handleAutoRecover}
                      className="p-3 bg-white hover:bg-indigo-50 border border-indigo-200 hover:border-indigo-300 rounded-xl text-left shadow-2xs transition-all active:scale-98 cursor-pointer flex items-start gap-2.5"
                    >
                      <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold text-indigo-950">1. 기록에서 자동 복원</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">과거 일지 및 작성 슬롯에서 자동 추출</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowBatchPasteModal(true)}
                      className="p-3 bg-white hover:bg-gray-100 border border-gray-200 rounded-xl text-left shadow-2xs transition-all active:scale-98 cursor-pointer flex items-start gap-2.5"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-gray-700 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold text-gray-900">2. 엑셀/텍스트 일괄 등록</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">목록을 한 번에 복사/붙여넣기</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={handleStartAdd}
                      className="p-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-left shadow-2xs transition-all active:scale-98 cursor-pointer flex items-start gap-2.5 sm:col-span-2"
                    >
                      <Plus className="w-4 h-4 text-white shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold text-white">3. 새로 직접 등록하기</div>
                        <div className="text-[11px] text-blue-100 mt-0.5">첫 이용인 프로필 직접 작성</div>
                      </div>
                    </button>
                  </div>
                </div>
              ) : filteredClients.length === 0 ? (
                <div className="text-center py-8 text-gray-400 text-xs">
                  검색 결과와 일치하는 이용인이 없습니다.
                </div>
              ) : (
                filteredClients.map((client) => {
                  const isChecked = selectedIds.includes(client.id);
                  return (
                    <div 
                      key={client.id}
                      className={`p-3.5 rounded-xl border transition-all duration-150 ${
                        editingId === client.id 
                          ? "border-blue-500 bg-blue-50/40 shadow-xs" 
                          : isChecked
                            ? "border-blue-400 bg-blue-50/20"
                            : "border-gray-200/90 bg-white hover:border-gray-300 hover:shadow-2xs"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 flex-1 min-w-0">
                          {selectionMode === "multiple" && (
                            <input 
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelectId(client.id)}
                              className="mt-1 w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-sm font-bold text-gray-900">{client.name}</h4>
                              {client.gender && (
                                <span className="text-[11px] font-semibold px-1.5 py-0.2 rounded bg-gray-100 text-gray-600">
                                  {client.gender}
                                </span>
                              )}
                              {client.birth && (
                                <span className="text-[11px] text-gray-400">
                                  ({client.birth})
                                </span>
                              )}
                            </div>

                            {/* Traits summary */}
                            <div className="mt-1.5 space-y-1 text-xs">
                              {client.personality && (
                                <div className="flex items-center gap-1.5 text-gray-700">
                                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                  <span className="font-semibold text-gray-500 text-[11px] shrink-0">성향:</span>
                                  <span className="truncate">{client.personality}</span>
                                </div>
                              )}
                              {client.communication && (
                                <div className="flex items-center gap-1.5 text-gray-700">
                                  <MessageSquare className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                  <span className="font-semibold text-gray-500 text-[11px] shrink-0">소통:</span>
                                  <span className="truncate">{client.communication}</span>
                                </div>
                              )}
                              {client.behaviorTraits && (
                                <div className="flex items-center gap-1.5 text-gray-700">
                                  <AlertTriangle className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                                  <span className="font-semibold text-gray-500 text-[11px] shrink-0">주의/특성:</span>
                                  <span className="truncate">{client.behaviorTraits}</span>
                                </div>
                              )}
                              {client.notes && (
                                <div className="flex items-center gap-1.5 text-gray-500 text-[11px]">
                                  <FileText className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                  <span className="truncate">{client.notes}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          {selectionMode === "single" && onSelectClient && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectClient(client);
                                onClose();
                              }}
                              className="px-2.5 py-1 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
                            >
                              선택
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleStartEdit(client)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                            title="수정"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(client.id, client.name)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right panel: Add/Edit Form */}
          {isEditing && (
            <div className="lg:w-1/2 bg-slate-50/70 p-4 rounded-2xl border border-gray-200 flex flex-col justify-between">
              <form onSubmit={handleSaveForm} className="space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-gray-200">
                  <h4 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-blue-600" />
                    <span>{editingId ? "이용인 정보 및 특징 수정" : "새 담당 이용인 등록"}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
                  >
                    닫기
                  </button>
                </div>

                {formError && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Name & Gender & Birth */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      성함 <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="text" 
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="예: 홍길동"
                      className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      성별
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white cursor-pointer"
                    >
                      <option value="">선택 안 함</option>
                      <option value="남">남성</option>
                      <option value="여">여성</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      생년월일/연령
                    </label>
                    <input 
                      type="text" 
                      value={birth}
                      onChange={(e) => setBirth(e.target.value)}
                      placeholder="예: 95.04.12 또는 20대"
                      className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                    />
                  </div>
                </div>

                {/* Personality & Preferences */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>성향 및 기분 / 선호 활동</span>
                  </label>
                  <input 
                    type="text" 
                    value={personality}
                    onChange={(e) => setPersonality(e.target.value)}
                    placeholder="예: 밝고 활발함, 클래식 음악을 들을 때 안정됨, 차분한 활동 선호"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                  />
                </div>

                {/* Communication */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                    <span>의사소통 방식</span>
                  </label>
                  <input 
                    type="text" 
                    value={communication}
                    onChange={(e) => setCommunication(e.target.value)}
                    placeholder="예: 구어 소통 원활 / 단어 카드로 의사표현 / 간단한 단어 및 손짓 사용"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                  />
                </div>

                {/* Behavior Traits & Warnings */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                    <span>행동 특성 및 지원 시 주의사항</span>
                  </label>
                  <textarea 
                    value={behaviorTraits}
                    onChange={(e) => setBehaviorTraits(e.target.value)}
                    rows={2}
                    placeholder="예: 갑작스러운 큰 소음에 민감하여 귀를 막을 수 있음, 일정 전환 시 사전 언어적 안내 필요 등"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white resize-none"
                  />
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    * AI는 이 내용을 지원 어조나 환경 참고용으로만 활용하며, 발생하지 않은 허위 행동을 지어내지 않습니다.
                  </p>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    기타 참고 메모
                  </label>
                  <input 
                    type="text" 
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="예: 특정 반찬 선호, 식사 시 보조도구 사용 등"
                    className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                  />
                </div>

                {/* Submit buttons */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-3.5 py-1.5 rounded-lg border border-gray-300 text-gray-600 text-xs font-semibold hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 active:bg-blue-800 transition-all shadow-2xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isSaving ? "저장 중..." : "저장 완료"}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 flex items-center justify-between text-xs text-gray-500 flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-blue-500 shrink-0" />
            <span>
              등록된 이용인 특성은 일지 작성 시 AI가 배경 맥락으로 안전하게 반영합니다.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white border border-gray-300 text-gray-700 font-semibold hover:bg-gray-50 transition-colors shadow-2xs cursor-pointer"
          >
            닫기
          </button>
        </div>
      </motion.div>

      {/* Sub-Modal: Batch Paste from Excel/Text */}
      {showBatchPasteModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-lg w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2 text-gray-800">
                <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                <h4 className="font-bold text-sm">
                  엑셀 / 텍스트 목록으로 일괄 등록
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchPasteModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBatchPasteSubmit} className="space-y-3">
              <p className="text-xs text-gray-600 leading-relaxed">
                엑셀에서 복사하거나, 슬래시(<code>/</code>) 또는 쉼표(<code>,</code>)로 구분된 이용인 목록을 붙여넣으세요:
              </p>
              <textarea
                value={batchPasteText}
                onChange={(e) => setBatchPasteText(e.target.value)}
                rows={6}
                placeholder={"홍길동 / 남 / 95.04.12 / 밝고 온화함 / 구어 소통 / 소음에 민감 / 보조도구\n김철수 / 남 / 20대 / 차분함 / 단어 카드 / 일정 변경 시 사전 안내\n이영희 / 여 / 30대 / 활발함 / 표현 명확 / 특별한 주의사항 없음"}
                className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-gray-50"
              />
              <p className="text-[11px] text-gray-400">
                순서: 이름 / 성별 / 생년월일 / 성향 / 의사소통 / 행동주의사항 / 메모 (이름만 입력해도 등록 가능)
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBatchPasteModal(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-300 text-gray-600 text-xs font-semibold hover:bg-gray-100 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={!batchPasteText.trim()}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
                >
                  일괄 등록 실행
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
