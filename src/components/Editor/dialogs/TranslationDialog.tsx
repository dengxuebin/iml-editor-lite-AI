import React, { useEffect, useRef, useState } from 'react';
import { Copy, Languages, LoaderCircle, RefreshCw, X, ArrowLeftRight, Settings2, FileText } from 'lucide-react';
import { getSessionApiKey } from '../../../shared/aiSession';
import { useAppStore } from '../../../stores/appStore';

interface TranslationDialogProps {
  sourceText: string;
  position: { left: number; top: number };
  mode?: 'translate' | 'summarize';
  onApply: (resultText: string) => boolean;
  onClose: () => void;
}

interface AiConfig {
  baseUrl: string;
  model: string;
  apiMode: 'auto' | 'plamo_pfml3' | 'openai_chat';
  autoStart: boolean;
  serverExecutable: string;
  serverArgs: string;
}

const DEFAULT_BASE_URL = 'http://127.0.0.1:8090/v1';
const PFML3_SUMMARY_ERROR =
  '当前配置的是 PLaMo 3 Translate 专用翻译模型，不支持摘要。请改用通用指令模型（例如 PLaMo 3.1 Prime、Qwen 或 Llama），并将接口协议设为「通用 OpenAI 兼容」。';

function unsupportedSummaryModel(mode: 'translate' | 'summarize', current: AiConfig) {
  return mode === 'summarize' &&
    (current.apiMode === 'plamo_pfml3' ||
      (current.apiMode === 'auto' &&
        current.model.toLowerCase().includes('plamo') &&
        current.model.toLowerCase().includes('translate')));
}

/** 选区旁的轻量 AI 浮窗：翻译或摘要均复用配置与结果操作。 */
export const TranslationDialog: React.FC<TranslationDialogProps> = ({ sourceText, position, mode = 'translate', onApply, onClose }) => {
  const taskLabel = mode === 'summarize' ? '摘要' : '翻译';
  const outputLabel = mode === 'summarize' ? '摘要' : '译文';
  const [config, setConfig] = useState<AiConfig>({
    baseUrl: DEFAULT_BASE_URL, model: '', apiMode: 'auto',
    autoStart: false, serverExecutable: '', serverArgs: '',
  });
  const [translated, setTranslated] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const requestTask = async (currentConfig: AiConfig) => {
    if (!currentConfig.baseUrl.trim() || !currentConfig.model.trim()) {
      setError('请先在「设置 → AI 翻译配置」中填写 API Base URL 和模型名称。');
      setLoading(false);
      return;
    }
    if (unsupportedSummaryModel(mode, currentConfig)) {
      setError(PFML3_SUMMARY_ERROR);
      setLoading(false);
      return;
    }
    setLoading(true); setError(''); setTranslated(''); setCopied(false);
    try {
      const request = {
        baseUrl: currentConfig.baseUrl.trim(),
        apiKey: getSessionApiKey().trim(),
        model: currentConfig.model.trim(),
        text: sourceText,
        apiMode: currentConfig.apiMode,
        autoStart: currentConfig.autoStart,
        serverExecutable: currentConfig.serverExecutable,
        serverArgs: currentConfig.serverArgs,
      };
      const result = mode === 'summarize'
        ? await window.api.ai.summarize(request)
        : await window.api.ai.translate(request);
      setTranslated(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadAndTranslate = async () => {
      setLoading(true); setError('');
      try {
        const settings = await window.api.app.getSettings();
        if (!active) return;
        const nextConfig: AiConfig = {
          baseUrl: typeof settings.aiBaseUrl === 'string' && settings.aiBaseUrl.trim() ? settings.aiBaseUrl.trim() : DEFAULT_BASE_URL,
          model: typeof settings.aiModel === 'string' ? settings.aiModel.trim() : '',
          apiMode: settings.aiApiMode === 'plamo_pfml3' || settings.aiApiMode === 'openai_chat' ? settings.aiApiMode : 'auto',
          autoStart: settings.aiAutoStart === true,
          serverExecutable: typeof settings.aiServerExecutable === 'string' ? settings.aiServerExecutable : '',
          serverArgs: typeof settings.aiServerArgs === 'string' ? settings.aiServerArgs : '',
        };
        setConfig(nextConfig);
        if (!nextConfig.model) {
          setError('请先在「设置 → AI 翻译配置」中填写模型名称。');
          setLoading(false);
          return;
        }
        if (unsupportedSummaryModel(mode, nextConfig)) {
          setError(PFML3_SUMMARY_ERROR);
          setLoading(false);
          return;
        }
        const request = {
          baseUrl: nextConfig.baseUrl,
          apiKey: getSessionApiKey().trim(),
          model: nextConfig.model,
          text: sourceText,
          apiMode: nextConfig.apiMode,
          autoStart: nextConfig.autoStart,
          serverExecutable: nextConfig.serverExecutable,
          serverArgs: nextConfig.serverArgs,
        };
        const result = mode === 'summarize'
          ? await window.api.ai.summarize(request)
          : await window.api.ai.translate(request);
        if (active) setTranslated(result);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadAndTranslate();
    return () => { active = false; };
  }, [sourceText, mode]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('mousedown', onPointerDown); window.removeEventListener('keydown', onKeyDown); };
  }, [onClose]);

  const copyTranslation = async () => {
    if (!translated) return;
    try { await navigator.clipboard.writeText(translated); setCopied(true); }
    catch { setError('复制失败，请检查系统剪贴板权限。'); }
  };
  const applyTranslation = () => {
    if (!translated) return;
    if (onApply(translated)) onClose();
    else setError('原文或标签页已发生变化。为避免覆盖新内容，未替换；请重新选择文字后重试。');
  };
  const openSettings = () => { onClose(); useAppStore.getState().openDialog('settings'); };

  const left = Math.max(12, Math.min(position.left, window.innerWidth - 444));
  const top = Math.max(12, Math.min(position.top, window.innerHeight - 330));

  const TaskIcon = mode === 'summarize' ? FileText : Languages;

  return (
    <div ref={panelRef} className="ai-translation-popover" role="dialog" aria-label={"AI " + taskLabel} style={{ left, top }} onMouseDown={(event) => event.stopPropagation()}>
      <div className="ai-translation-popover__head">
        <div className="ai-translation-popover__title"><TaskIcon size={16} /> AI {taskLabel}</div>
        <span className="ai-translation-popover__count">{sourceText.length.toLocaleString()} 字符</span>
        <button className="ai-translation-popover__close" onClick={onClose} title="关闭" aria-label="关闭"><X size={16} /></button>
      </div>
      <div className="ai-translation-popover__body">
        <div className="ai-translation-popover__label">原文</div>
        <div className="ai-translation-text ai-translation-text--source">{sourceText}</div>
        <div className="ai-translation-popover__label">
          <span>{outputLabel}</span>
          {loading && <span className="ai-translation-popover__loading"><LoaderCircle size={13} className="ai-translation-spin" /> {config.autoStart ? '正在启动/连接模型并' : '正在'}{mode === 'summarize' ? '生成摘要' : '翻译'}</span>}
        </div>
        <div className="ai-translation-text ai-translation-text--result">{translated || (loading ? '正在等待模型返回' + taskLabel + '…' : taskLabel + '结果会显示在这里')}</div>
        {error && <div className="ai-translation-error" role="alert">{error}</div>}
      </div>
      <div className="ai-translation-popover__footer">
        {error && (!config.model.trim() || unsupportedSummaryModel(mode, config)) ? (
          <button className="btn btn-primary btn-sm" onClick={openSettings}><Settings2 size={14} /> 配置 AI</button>
        ) : (
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => void requestTask(config)} disabled={loading || !config.model.trim()}><RefreshCw size={13} /> 重试</button>
            <button className="btn btn-ghost btn-sm" onClick={() => void copyTranslation()} disabled={!translated || loading}><Copy size={13} /> {copied ? '已复制' : '复制'}</button>
            <button className="btn btn-primary btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={applyTranslation} disabled={!translated || loading}><ArrowLeftRight size={13} /> 替换原文</button>
          </>
        )}
      </div>
    </div>
  );
};
