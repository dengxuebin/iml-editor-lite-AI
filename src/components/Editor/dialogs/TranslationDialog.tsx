import React, { useEffect, useRef, useState } from 'react';
import { Copy, Languages, LoaderCircle, RefreshCw, X, ArrowLeftRight, Settings2 } from 'lucide-react';
import { getSessionApiKey } from '../../../shared/aiSession';
import { useAppStore } from '../../../stores/appStore';

interface TranslationDialogProps {
  sourceText: string;
  position: { left: number; top: number };
  onApply: (translatedText: string) => boolean;
  onClose: () => void;
}

interface AiConfig {
  baseUrl: string;
  model: string;
  targetLanguage: string;
}

const DEFAULT_BASE_URL = 'http://127.0.0.1:8090/v1';
const DEFAULT_TARGET_LANGUAGE = '简体中文';

/** 选区旁的轻量翻译浮窗。连接参数统一放在「设置 → AI 翻译配置」，打开浮窗即自动翻译。 */
export const TranslationDialog: React.FC<TranslationDialogProps> = ({ sourceText, position, onApply, onClose }) => {
  const [config, setConfig] = useState<AiConfig>({ baseUrl: DEFAULT_BASE_URL, model: '', targetLanguage: DEFAULT_TARGET_LANGUAGE });
  const [translated, setTranslated] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const requestTranslation = async (currentConfig: AiConfig) => {
    if (!currentConfig.baseUrl.trim() || !currentConfig.model.trim()) {
      setError('请先在「设置 → AI 翻译配置」中填写 API Base URL 和模型名称。');
      setLoading(false);
      return;
    }
    setLoading(true); setError(''); setTranslated(''); setCopied(false);
    try {
      const result = await window.api.ai.translate({
        baseUrl: currentConfig.baseUrl.trim(),
        apiKey: getSessionApiKey().trim(),
        model: currentConfig.model.trim(),
        text: sourceText,
        targetLanguage: currentConfig.targetLanguage.trim() || DEFAULT_TARGET_LANGUAGE,
      });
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
          targetLanguage: typeof settings.aiTargetLanguage === 'string' && settings.aiTargetLanguage.trim() ? settings.aiTargetLanguage.trim() : DEFAULT_TARGET_LANGUAGE,
        };
        setConfig(nextConfig);
        if (!nextConfig.model) {
          setError('请先在「设置 → AI 翻译配置」中填写模型名称。');
          setLoading(false);
          return;
        }
        const result = await window.api.ai.translate({
          baseUrl: nextConfig.baseUrl,
          apiKey: getSessionApiKey().trim(),
          model: nextConfig.model,
          text: sourceText,
          targetLanguage: nextConfig.targetLanguage,
        });
        if (active) setTranslated(result);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadAndTranslate();
    return () => { active = false; };
  }, [sourceText]);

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
    else setError('原文或标签页已发生变化。为避免覆盖新内容，未替换；请重新选择文字翻译。');
  };
  const openSettings = () => { onClose(); useAppStore.getState().openDialog('settings'); };

  const left = Math.max(12, Math.min(position.left, window.innerWidth - 444));
  const top = Math.max(12, Math.min(position.top, window.innerHeight - 330));

  return (
    <div ref={panelRef} className="ai-translation-popover" role="dialog" aria-label="AI 翻译" style={{ left, top }} onMouseDown={(event) => event.stopPropagation()}>
      <div className="ai-translation-popover__head">
        <div className="ai-translation-popover__title"><Languages size={16} /> AI 翻译</div>
        <span className="ai-translation-popover__count">{sourceText.length.toLocaleString()} 字符</span>
        <button className="ai-translation-popover__close" onClick={onClose} title="关闭" aria-label="关闭"><X size={16} /></button>
      </div>
      <div className="ai-translation-popover__body">
        <div className="ai-translation-popover__label">原文</div>
        <div className="ai-translation-text ai-translation-text--source">{sourceText}</div>
        <div className="ai-translation-popover__label">
          <span>译文</span>
          {loading && <span className="ai-translation-popover__loading"><LoaderCircle size={13} className="ai-translation-spin" /> 正在翻译</span>}
        </div>
        <div className="ai-translation-text ai-translation-text--result">{translated || (loading ? '正在等待模型返回结果…' : '翻译结果会显示在这里')}</div>
        {error && <div className="ai-translation-error" role="alert">{error}</div>}
      </div>
      <div className="ai-translation-popover__footer">
        {error && !config.model.trim() ? (
          <button className="btn btn-primary btn-sm" onClick={openSettings}><Settings2 size={14} /> 配置 AI</button>
        ) : (
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => void requestTranslation(config)} disabled={loading || !config.model.trim()}><RefreshCw size={13} /> 重试</button>
            <button className="btn btn-ghost btn-sm" onClick={() => void copyTranslation()} disabled={!translated || loading}><Copy size={13} /> {copied ? '已复制' : '复制'}</button>
            <button className="btn btn-primary btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={applyTranslation} disabled={!translated || loading}><ArrowLeftRight size={13} /> 替换原文</button>
          </>
        )}
      </div>
    </div>
  );
};
