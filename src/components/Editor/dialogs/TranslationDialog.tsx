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
  serverHost: string;
  translationModelPath: string;
  translationPort: number;
  translationArgs: string;
  summaryModelPath: string;
  summaryPort: number;
  summaryArgs: string;
}

const DEFAULT_BASE_URL = 'http://127.0.0.1:8090/v1';

function makeAiRequest(config: AiConfig, mode: 'translate' | 'summarize', text: string, apiKey: string) {
  const isSummary = mode === 'summarize';
  const modelPath = isSummary ? config.summaryModelPath : config.translationModelPath;
  const port = isSummary ? config.summaryPort : config.translationPort;
  const serverArgs = isSummary ? config.summaryArgs : config.translationArgs;
  const fileName = modelPath.split(/[\\/]/).pop() || '';
  const model = config.autoStart
    ? fileName.replace(/\.[^.]+$/, '')
    : config.model.trim();
  const apiMode = isSummary ? 'openai_chat' as const : config.apiMode;
  const useNativePfml3 = !isSummary && (
    apiMode === 'plamo_pfml3' ||
    (apiMode === 'auto' && model.toLowerCase().includes('plamo') && model.toLowerCase().includes('translate'))
  );
  // PFML3 原生 completions 在服务根路径；Chat Completions 使用 /v1。
  const baseUrl = config.autoStart
    ? 'http://127.0.0.1:' + port + (useNativePfml3 ? '' : '/v1')
    : config.baseUrl.trim();

  return {
    baseUrl,
    apiKey,
    model,
    text,
    apiMode,
    autoStart: config.autoStart,
    serverExecutable: config.serverExecutable,
    serverArgs,
    modelPath: config.autoStart ? modelPath : '',
    serverHost: config.serverHost,
    serverPort: port,
  };
}

/** 选区旁的轻量 AI 浮窗：翻译或摘要均复用配置与结果操作。 */
export const TranslationDialog: React.FC<TranslationDialogProps> = ({ sourceText, position, mode = 'translate', onApply, onClose }) => {
  const taskLabel = mode === 'summarize' ? '摘要' : '翻译';
  const outputLabel = mode === 'summarize' ? '摘要' : '译文';
  const [config, setConfig] = useState<AiConfig>({
    baseUrl: DEFAULT_BASE_URL, model: '', apiMode: 'auto',
    autoStart: true,
    serverExecutable: String.raw`D:\software\llama-vulkan-x64\llama.exe`,
    serverHost: '127.0.0.1',
    translationModelPath: String.raw`D:\software\crispasr-vulkan\models\plamo-3-translate-0.8b-Q4_K_M.gguf`,
    translationPort: 8090,
    translationArgs: '-m "{model}" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}',
    summaryModelPath: String.raw`C:\Users\dxb\AppData\Local\hy-mt-browser-host\models\mt3-llama-1.0.2.gguf`,
    summaryPort: 8091,
    summaryArgs: '-m "{model}" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}',
  });
  const [translated, setTranslated] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const requestTask = async (currentConfig: AiConfig) => {
    if (!currentConfig.autoStart && (!currentConfig.baseUrl.trim() || !currentConfig.model.trim())) {
      setError('请先在「设置 → AI 翻译配置」中填写手动 / 远程 API Base URL 和模型名称。');
      setLoading(false);
      return;
    }
    if (currentConfig.autoStart) {
      const modelPath = mode === 'summarize' ? currentConfig.summaryModelPath : currentConfig.translationModelPath;
      if (!currentConfig.serverExecutable.trim() || !modelPath.trim()) {
        setError('请先在设置中填写模型服务程序和当前任务的模型文件路径。');
        setLoading(false);
        return;
      }
      if (currentConfig.translationPort === currentConfig.summaryPort) {
        setError('翻译和摘要服务必须使用不同端口。');
        setLoading(false);
        return;
      }
    }
    setLoading(true); setError(''); setTranslated(''); setCopied(false);
    try {
      const request = makeAiRequest(currentConfig, mode, sourceText, getSessionApiKey().trim());
      if (!request.baseUrl || !request.model) {
        throw new Error(currentConfig.autoStart
          ? '请先填写当前任务的模型文件路径。'
          : '请填写手动 / 远程 API Base URL 和模型名称。');
      }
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
        // Migrate old shared-API settings: if per-task model paths do not exist yet,
        // prefer the new separate local translation/summary launch profiles.
        const hasTaskModelProfiles =
          typeof settings.aiTranslationModelPath === 'string' &&
          typeof settings.aiSummaryModelPath === 'string';
        const nextConfig: AiConfig = {
          baseUrl: typeof settings.aiBaseUrl === 'string' && settings.aiBaseUrl.trim() ? settings.aiBaseUrl.trim() : DEFAULT_BASE_URL,
          model: typeof settings.aiModel === 'string' ? settings.aiModel.trim() : '',
          apiMode: settings.aiApiMode === 'plamo_pfml3' || settings.aiApiMode === 'openai_chat' ? settings.aiApiMode : 'auto',
          autoStart: hasTaskModelProfiles ? settings.aiAutoStart === true : true,
          serverExecutable: typeof settings.aiServerExecutable === 'string' ? settings.aiServerExecutable : String.raw`D:\software\llama-vulkan-x64\llama.exe`,
          serverHost: typeof settings.aiServerHost === 'string' && settings.aiServerHost ? settings.aiServerHost : '127.0.0.1',
          translationModelPath: typeof settings.aiTranslationModelPath === 'string' ? settings.aiTranslationModelPath : String.raw`D:\software\crispasr-vulkan\models\plamo-3-translate-0.8b-Q4_K_M.gguf`,
          translationPort: Number.isInteger(settings.aiTranslationPort) ? settings.aiTranslationPort : 8090,
          translationArgs: typeof settings.aiTranslationArgs === 'string' ? settings.aiTranslationArgs : '-m "{model}" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}',
          summaryModelPath: typeof settings.aiSummaryModelPath === 'string' ? settings.aiSummaryModelPath : String.raw`C:\Users\dxb\AppData\Local\hy-mt-browser-host\models\mt3-llama-1.0.2.gguf`,
          summaryPort: Number.isInteger(settings.aiSummaryPort) ? settings.aiSummaryPort : 8091,
          summaryArgs: typeof settings.aiSummaryArgs === 'string' ? settings.aiSummaryArgs : '-m "{model}" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}',
        };
        setConfig(nextConfig);
        if (!nextConfig.autoStart && !nextConfig.model) {
          setError('请先在「设置 → AI 翻译配置」中填写手动 / 远程模型名称。');
          setLoading(false);
          return;
        }
        if (nextConfig.autoStart) {
          const modelPath = mode === 'summarize' ? nextConfig.summaryModelPath : nextConfig.translationModelPath;
          if (!nextConfig.serverExecutable.trim() || !modelPath.trim()) {
            throw new Error('请先在设置中填写模型服务程序和当前任务的模型文件路径。');
          }
          if (nextConfig.translationPort === nextConfig.summaryPort) {
            throw new Error('翻译和摘要服务必须使用不同端口。');
          }
        }
        const request = makeAiRequest(nextConfig, mode, sourceText, getSessionApiKey().trim());
        if (!request.baseUrl || !request.model) {
          throw new Error(nextConfig.autoStart
            ? '请先填写当前任务的模型文件路径。'
            : '请填写手动 / 远程 API Base URL 和模型名称。');
        }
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
          {loading && <span className="ai-translation-popover__loading"><LoaderCircle size={13} className="ai-translation-spin" /> {config.autoStart ? '正在启动/连接当前任务模型并' : '正在'}{mode === 'summarize' ? '生成摘要' : '翻译'}</span>}
        </div>
        <div className="ai-translation-text ai-translation-text--result">{translated || (loading ? '正在等待模型返回' + taskLabel + '…' : taskLabel + '结果会显示在这里')}</div>
        {error && <div className="ai-translation-error" role="alert">{error}</div>}
      </div>
      <div className="ai-translation-popover__footer">
        {error && (!config.autoStart && !config.model.trim()) ? (
          <button className="btn btn-primary btn-sm" onClick={openSettings}><Settings2 size={14} /> 配置 AI</button>
        ) : (
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => void requestTask(config)} disabled={loading || (!config.autoStart && !config.model.trim())}><RefreshCw size={13} /> 重试</button>
            <button className="btn btn-ghost btn-sm" onClick={() => void copyTranslation()} disabled={!translated || loading}><Copy size={13} /> {copied ? '已复制' : '复制'}</button>
            <button className="btn btn-primary btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={applyTranslation} disabled={!translated || loading}><ArrowLeftRight size={13} /> 替换原文</button>
          </>
        )}
      </div>
    </div>
  );
};
