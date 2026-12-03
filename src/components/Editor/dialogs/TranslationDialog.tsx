import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Copy, Languages, LoaderCircle, Sparkles } from 'lucide-react';
import { getSessionApiKey, setSessionApiKey } from '../../../shared/aiSession';

interface TranslationDialogProps {
  sourceText: string;
  onApply: (translatedText: string) => boolean;
  onClose: () => void;
}

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_MODEL = 'gpt-4o-mini';

/** 两种编辑模式共用的翻译面板。API Key 只存内存，不写入 app-settings.json。 */
export const TranslationDialog: React.FC<TranslationDialogProps> = ({
  sourceText,
  onApply,
  onClose,
}) => {
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [targetLanguage, setTargetLanguage] = useState('简体中文');
  const [apiKey, setApiKey] = useState(getSessionApiKey());
  const [translated, setTranslated] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    window.api.app.getSettings().then((settings: Record<string, unknown>) => {
      if (!alive) return;
      if (typeof settings.aiBaseUrl === 'string' && settings.aiBaseUrl) setBaseUrl(settings.aiBaseUrl);
      if (typeof settings.aiModel === 'string' && settings.aiModel) setModel(settings.aiModel);
      if (typeof settings.aiTargetLanguage === 'string' && settings.aiTargetLanguage) setTargetLanguage(settings.aiTargetLanguage);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const translate = async () => {
    if (!sourceText.trim() || !baseUrl.trim() || !model.trim() || !targetLanguage.trim()) return;
    setLoading(true);
    setError('');
    setTranslated('');
    setCopied(false);
    setSessionApiKey(apiKey);
    try {
      const result = await window.api.ai.translate({
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        model: model.trim(),
        text: sourceText,
        targetLanguage: targetLanguage.trim(),
      });
      setTranslated(result);
      void window.api.app.saveSettings({
        aiBaseUrl: baseUrl.trim(),
        aiModel: model.trim(),
        aiTargetLanguage: targetLanguage.trim(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const copyTranslation = async () => {
    if (!translated) return;
    try {
      await navigator.clipboard.writeText(translated);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('复制失败，请检查系统剪贴板权限');
    }
  };

  const applyTranslation = () => {
    if (!translated) return;
    if (onApply(translated)) onClose();
    else setError('原文或标签页已发生变化。为避免覆盖新内容，未替换；请关闭窗口后重新选择文字翻译。');
  };

  return (
    <div className="modal-backdrop modal-backdrop--light" onMouseDown={(e) => { if (e.target === e.currentTarget && !loading) onClose(); }}>
      <div className="modal-card image-dialog ai-translation-dialog" role="dialog" aria-modal="true" aria-label="AI 翻译">
        <div className="image-dialog__head">
          <h3 className="modal-title modal-title--sm"><Languages size={17} /> AI 翻译</h3>
          <span className="text-xs text-muted">选中 {sourceText.length.toLocaleString()} 字符</span>
        </div>

        <div className="image-dialog__body">
          <div className="ai-translation-config">
            <div className="col gap-4">
              <label className="text-sm text-secondary fw-500">API Base URL</label>
              <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" className="field-input field-input--xs" spellCheck={false} />
            </div>
            <div className="ai-translation-config__row">
              <div className="col gap-4">
                <label className="text-sm text-secondary fw-500">Model</label>
                <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-4o-mini" className="field-input field-input--xs" spellCheck={false} />
              </div>
              <div className="col gap-4">
                <label className="text-sm text-secondary fw-500">目标语言</label>
                <select value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)} className="field-input field-input--xs">
                  <option value="简体中文">简体中文</option>
                  <option value="繁體中文">繁體中文</option>
                  <option value="English">English</option>
                  <option value="日本語">日本語</option>
                  <option value="한국어">한국어</option>
                </select>
              </div>
            </div>
            <div className="col gap-4">
              <label className="text-sm text-secondary fw-500">API Key <span className="text-muted fw-400">（本次运行期间保留，不写入设置文件）</span></label>
              <input type="password" value={apiKey} onChange={(e) => { setApiKey(e.target.value); setSessionApiKey(e.target.value); }} placeholder="sk-..." className="field-input field-input--xs" autoComplete="off" />
            </div>
            <p className="text-xs text-muted">Ollama 可填写 http://localhost:11434/v1；LM Studio 常用 http://localhost:1234/v1。远程服务需使用 HTTPS。</p>
          </div>

          <div className="col gap-4">
            <label className="text-sm text-secondary fw-500">原文</label>
            <div className="ai-translation-text ai-translation-text--source">{sourceText}</div>
          </div>

          <div className="col gap-4">
            <div className="row align-center justify-between">
              <label className="text-sm text-secondary fw-500">译文</label>
              {loading && <span className="text-xs text-muted row align-center gap-4"><LoaderCircle size={13} className="ai-translation-spin" /> 正在翻译</span>}
            </div>
            <div className="ai-translation-text">
              {translated || (loading ? '正在等待模型返回结果…' : '翻译结果将显示在这里')}
            </div>
          </div>

          {error && <div className="ai-translation-error" role="alert">{error}</div>}

          <div className="row gap-10 mt-2">
            <button onClick={onClose} disabled={loading} className="btn btn-ghost btn-sm btn-block">关闭</button>
            <button onClick={translate} disabled={loading || !sourceText.trim() || !baseUrl.trim() || !model.trim() || !targetLanguage.trim()} className="btn btn-primary btn-sm btn-block">
              <Sparkles size={14} /> {translated ? '重新翻译' : '开始翻译'}
            </button>
            <button onClick={copyTranslation} disabled={!translated || loading} className="btn btn-ghost btn-sm btn-block">
              <Copy size={14} /> {copied ? '已复制' : '复制译文'}
            </button>
            <button onClick={applyTranslation} disabled={!translated || loading} className="btn btn-primary btn-sm btn-block">
              <ArrowLeftRight size={14} /> 替换原文
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
