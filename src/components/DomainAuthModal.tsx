import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Globe, 
  Copy, 
  Check, 
  ExternalLink, 
  X, 
  ShieldAlert, 
  CheckCircle2, 
  Sparkles 
} from "lucide-react";

interface DomainAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId?: string;
}

export const DomainAuthModal: React.FC<DomainAuthModalProps> = ({
  isOpen,
  onClose,
  projectId = "carelog-dfd39",
}) => {
  const [copiedDev, setCopiedDev] = useState(false);
  const [copiedPre, setCopiedPre] = useState(false);

  if (!isOpen) return null;

  const currentHost = typeof window !== "undefined" ? window.location.hostname : "";
  const devDomain = currentHost || "ais-dev-ghfa2cdwbk3myq6lvrrnjs-316581972876.asia-northeast1.run.app";
  const preDomain = "ais-pre-ghfa2cdwbk3myq6lvrrnjs-316581972876.asia-northeast1.run.app";

  const consoleSettingsUrl = `https://console.firebase.google.com/project/${projectId}/authentication/settings`;

  const copyToClipboard = async (text: string, isDev: boolean) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }

      if (isDev) {
        setCopiedDev(true);
        setTimeout(() => setCopiedDev(false), 2500);
      } else {
        setCopiedPre(true);
        setTimeout(() => setCopiedPre(false), 2500);
      }
    } catch {
      // Fallback
    }
  };

  return (
    <AnimatePresence>
      <div 
        id="domain-auth-modal-backdrop"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
      >
        <motion.div
          id="domain-auth-modal-dialog"
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-amber-50/60">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 leading-snug">
                  Google 로그인 승인 도메인 등록 안내
                </h3>
                <p className="text-xs text-amber-800/80 font-medium">
                  Firebase 보안 정책 (auth/invalid-continue-uri · auth/unauthorized-domain)
                </p>
              </div>
            </div>
            <button
              id="domain-auth-close-btn"
              type="button"
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-200/50 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-5 overflow-y-auto space-y-4 text-xs sm:text-sm text-gray-700 leading-relaxed">
            {/* Informative Status Banner */}
            <div className="p-3.5 bg-blue-50/90 border border-blue-200 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-blue-900 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>안내: 로그인 및 로컬 저장 모드 지원</span>
              </div>
              <p className="text-xs text-blue-800 leading-relaxed pl-6">
                Google 로그인을 하지 않아도 작성 중인 모든 일지와 설정은 브라우저(로컬 스토리지)에 실시간으로 안전하게 자동 보존됩니다.
              </p>
            </div>

            <p className="text-gray-600">
              Firebase Authentication 서비스 연결 시 도메인 인증 정보가 필요할 경우 아래 승인 도메인을 확인해 주세요.
            </p>

            {/* Domains list to copy */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-800">
                등록할 앱 도메인 (클릭하여 복사):
              </label>

              {/* Dev Domain */}
              <div className="flex items-center justify-between gap-2 p-2.5 bg-gray-50 border border-gray-200 rounded-xl">
                <div className="flex items-center gap-2 overflow-hidden">
                  <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="font-mono text-xs text-gray-800 truncate select-all">
                    {devDomain}
                  </span>
                </div>
                <button
                  id="domain-auth-copy-dev-btn"
                  type="button"
                  onClick={() => copyToClipboard(devDomain, true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer ${
                    copiedDev
                      ? "bg-emerald-600 text-white"
                      : "bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 shadow-2xs active:scale-95"
                  }`}
                >
                  {copiedDev ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>복사됨!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>복사</span>
                    </>
                  )}
                </button>
              </div>

              {/* Pre/Shared Domain if different */}
              {devDomain !== preDomain && (
                <div className="flex items-center justify-between gap-2 p-2.5 bg-gray-50 border border-gray-200 rounded-xl">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <Globe className="w-4 h-4 text-purple-600 shrink-0" />
                    <span className="font-mono text-xs text-gray-800 truncate select-all">
                      {preDomain}
                    </span>
                  </div>
                  <button
                    id="domain-auth-copy-pre-btn"
                    type="button"
                    onClick={() => copyToClipboard(preDomain, false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer ${
                      copiedPre
                        ? "bg-emerald-600 text-white"
                        : "bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 shadow-2xs active:scale-95"
                    }`}
                  >
                    {copiedPre ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>복사됨!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>복사</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Step-by-Step Guide */}
            <div className="bg-gray-50/80 rounded-xl p-4 border border-gray-200/80 space-y-2.5">
              <h4 className="font-bold text-gray-900 text-xs flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600" />
                <span>안내 사항:</span>
              </h4>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-gray-700 pl-1 leading-relaxed">
                <li>
                  <strong className="text-gray-800 font-semibold">로컬 자동 저장:</strong> 모든 일지와 설정은 로그인 여부와 무관하게 브라우저 로컬 저장소에 상시 보관됩니다.
                </li>
                <li>
                  <strong className="text-gray-800 font-semibold">클라우드 동기화:</strong> Google 계정으로 로그인 시 클라우드 보관함에 보관 내역이 안전하게 실시간 동기화됩니다.
                </li>
              </ul>
            </div>

            {/* Direct Link to Firebase Console */}
            <div className="flex flex-col sm:flex-row gap-2">
              <a
                id="domain-auth-open-console-link"
                href={consoleSettingsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer text-center text-xs sm:text-sm"
              >
                <span>Firebase 콘솔 열기</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            {/* Reassurance Note */}
            <div className="p-3 bg-emerald-50/80 border border-emerald-200/70 rounded-xl flex items-start gap-2 text-xs text-emerald-900">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>중요 안내 (Google 로그인 vs 일지 생성):</strong>
                <p className="mt-0.5 text-emerald-800">
                  Google 로그인은 <strong>클라우드 보관함 동기화 전용</strong>입니다. AI 일지 <strong>'생성' 기능</strong>은 상단 <strong>[API 키 및 모델 설정]</strong>의 Gemini API 키로 동작하므로, 로그인을 하지 않으셔도 일지 작성과 AI 생성은 100% 정상 작동합니다.
                </p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
            <button
              id="domain-auth-confirm-btn"
              type="button"
              onClick={onClose}
              className="px-5 py-2 bg-gray-900 hover:bg-gray-800 text-white text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer"
            >
              확인 (로컬 모드로 계속 사용)
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
