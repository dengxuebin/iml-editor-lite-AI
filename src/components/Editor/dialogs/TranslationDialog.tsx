import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight, BrainCircuit, Copy, FileText, FolderOpen, Languages,
  LoaderCircle, RefreshCw, X,
} from 'lucide-react';

interface TranslationDialogProps {
  sourceText: string;
  position: { left: number; top: number };
  mode?: 'translate' | 'summarize';
  onApply: (resultText: string) => boolean;
  onClose: () => void;
}

interface AiConfig {
  translationModelPath: string;
  summaryModelPath: string;
  serverExecutable: string;
}

const DEFAULT_TRANSLATION_MODEL = String.raw`D:\software\crispasr-vulkan\models\plamo-3-translate-0.8b-Q4_K_M.gguf`;
const DEFAULT_SUMMARY_MODEL = String.raw`C:\Users\dxb\AppData\Local\hy-mt-browser-host\models\mt3-llama-1.0.2.gguf`;
const DEFAULT_LLAMA_EXE = String.raw`D:\software\llama-vulkan-x64\llama.exe`;
const TRANSLATION_PORT = 8090;
const SUMMARY_PORT = 8091;
// 端口、API 地址和启动参数由程序内部管理，不要求用户填写。
const LOCAL_SERVER_ARGS = '-m "{model}" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}';

function modelFileName(path: string) {
  return path.split(/[\\/]/).pop() || '';
}

function modelIdFromPath(path: string) {
  return modelFileName(path).replace(/\.[^.]+$/, '');
}

function makeAiRequest(config: AiConfig, mode: 'translate' | 'summarize', text: string) {
  const isSummary = mode === 'summarize';
  const modelPath = isSummary ? config.summaryModelPath : config.translationModelPath;
  const model = modelIdFromPath(modelPath);
  const apiMode = !isSummary &&
    model.toLowerCase().includes('plamo') &&
    model.toLowerCase().includes('translate')
      ? 'plamo_pfml3' as const
      : 'openai_chat' as const;
  const port = isSummary ? SUMMARY_PORT : TRANSLATION_PORT;
  const baseUrl = `http://127.0.0.1:${port}${apiMode === 'plamo_pfml3' ? '' : '/v1'}`;

  return {
    baseUrl,
    apiKey: '',
    model,
    text,
    apiMode,
    autoStart: true,
    serverExecutable: config.serverExecutable,
    serverArgs: LOCAL_SERVER_ARGS,
    modelPath,
    serverHost: '127.0.0.1',
    serverPort: port,
  };
}

function configFromSettings(settings: any): AiConfig {
  return {
    translationModelPath: typeof settings?.aiTranslationModelPath === 'string' && settings.aiTranslationModelPath.trim()
      ? settings.aiTranslationModelPath
      : DEFAULT_TRANSLATION_MODEL,
    summaryModelPath: typeof settings?.aiSummaryModelPath === 'string' && settings.aiSummaryModelPath.trim()
      ? settings.aiSummaryModelPath
      : DEFAULT_SUMMARY_MODEL,
    serverExecutable: typeof settings?.aiServerExecutable === 'string' && settings.aiServerExecutable.trim()
      ? settings.aiServerExecutable
      : DEFAULT_LLAMA_EXE,
  };
}

/** 选区旁的轻量 AI 浮窗；模型路径通过浮窗中的图标选择并自动记忆。 */
export const TranslationDialog: React.FC<TranslationDialogProps> = ({
  sourceText, position, mode = 'translate', onApply, onClose,
}) => {
  const taskLabel = mode === 'summarize' ? '摘要' : '翻译';
  const outputLabel = mode === 'summarize' ? '摘要' : '译文';
  const [config, setConfig] = useState<AiConfig>({
    translationModelPath: DEFAULT_TRANSLATION_MODEL,
    summaryModelPath: DEFAULT_SUMMARY_MODEL,
    serverExecutable: DEFAULT_LLAMA_EXE,
  });
  const [translated, setTranslated] = useState('');
  const [loading, setLoading] = useState(true);
  const [pickingModel, setPickingModel] = useState(false);
  const [configReady, setConfigReady] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const runTask = async (currentConfig: AiConfig) => {
    const modelPath = mode === 'summarize'
      ? currentConfig.summaryModelPath
      : currentConfig.translationModelPath;
    if (!modelPath.trim()) {
      setError('尚未选择模型文件。点击上方模型图标，先选择 GGUF，再选择 llama 程序。');
      setLoading(false);
      return;
    }
    if (!currentConfig.serverExecutable.trim()) {
      setError('尚未选择 llama 启动程序。点击上方模型图标重新选择。');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    setTranslated('');
    setCopied(false);
    try {
      const request = makeAiRequest(currentConfig, mode, sourceText);
      const result = mode === 'summarize'
        ? await window.api.ai.summarize(request)
        : await window.api.ai.translate(request);
      setTranslated(result);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (message.includes('找不到模型文件') || message.includes('找不到模型服务程序')) {
        setError(message + '。点击上方模型图标重新选择文件路径。');
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const chooseModelFiles = async () => {
    if (pickingModel) return;
    setPickingModel(true);
    setError('');
    try {
      // 每次更换模型时先选当前任务的 GGUF，再选提供 HTTP Server 的 llama 程序。
      const pickedModel = await window.api.dialog.open({
        properties: ['openFile'],
        filters: [{ name: 'GGUF 模型文件', extensions: ['gguf'] }],
      });
      if (!pickedModel?.[0]) return;

      const pickedLlama = await window.api.dialog.open({
        properties: ['openFile'],
        filters: [{ name: 'llama 启动程序', extensions: ['exe'] }],
      });
      if (!pickedLlama?.[0]) return;

      const nextConfig: AiConfig = {
        ...config,
        ...(mode === 'summarize'
          ? { summaryModelPath: pickedModel[0] }
          : { translationModelPath: pickedModel[0] }),
        serverExecutable: pickedLlama[0],
      };
      const settings = await window.api.app.getSettings();
      const saved = await window.api.app.saveSettings({
        ...(settings || {}),
        aiTranslationModelPath: nextConfig.translationModelPath,
        aiSummaryModelPath: nextConfig.summaryModelPath,
        aiServerExecutable: nextConfig.serverExecutable,
        aiServerHost: '127.0.0.1',
        aiTranslationPort: TRANSLATION_PORT,
        aiSummaryPort: SUMMARY_PORT,
        aiTranslationArgs: LOCAL_SERVER_ARGS,
        aiSummaryArgs: LOCAL_SERVER_ARGS,
        aiAutoStart: true,
      });
      if (!saved.success) throw new Error(saved.error || '保存模型路径失败');

      setConfig(nextConfig);
      await runTask(nextConfig);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPickingModel(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadAndRun = async () => {
      setLoading(true);
      setError('');
      try {
        const settings = await window.api.app.getSettings();
        if (!active) return;
        const nextConfig = configFromSettings(settings);
        setConfig(nextConfig);
        setConfigReady(true);
        const modelPath = mode === 'summarize'
          ? nextConfig.summaryModelPath
          : nextConfig.translationModelPath;
        if (!modelPath.trim() || !nextConfig.serverExecutable.trim()) {
          setError('点击上方模型图标，先选择 GGUF 模型文件，再选择 llama 启动程序。');
          setLoading(false);
          return;
        }
        const request = makeAiRequest(nextConfig, mode, sourceText);
        const result = mode === 'summarize'
          ? await window.api.ai.summarize(request)
          : await window.api.ai.translate(request);
        if (active) setTranslated(result);
      } catch (e) {
        if (active) {
          const message = e instanceof Error ? e.message : String(e);
          setError(message.includes('找不到模型文件') || message.includes('找不到模型服务程序')
            ? message + '。点击上方模型图标重新选择文件路径。'
            : message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadAndRun();
    return () => { active = false; };
  }, [sourceText, mode]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const copyTranslation = async () => {
    if (!translated) return;
    try {
      await navigator.clipboard.writeText(translated);
      setCopied(true);
    } catch {
      setError('复制失败，请检查系统剪贴板权限。');
    }
  };

  const applyTranslation = () => {
    if (!translated) return;
    if (onApply(translated)) onClose();
    else setError('原文或标签页已发生变化。为避免覆盖新内容，未替换；请重新选择文字后重试。');
  };

  const left = Math.max(12, Math.min(position.left, window.innerWidth - 444));
  const top = Math.max(12, Math.min(position.top, window.innerHeight - 330));
  const TaskIcon = mode === 'summarize' ? FileText : Languages;
  const currentModelPath = mode === 'summarize' ? config.summaryModelPath : config.translationModelPath;
  const currentModelName = modelFileName(currentModelPath) || '选择模型';

  return (
    <div
      ref={panelRef}
      className="ai-translation-popover"
      role="dialog"
      aria-label={"AI " + taskLabel}
      style={{ left, top }}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className="ai-translation-popover__head">
        <div className="ai-translation-popover__title"><TaskIcon size={16} /> AI {taskLabel}</div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => void chooseModelFiles()}
          disabled={pickingModel || !configReady}
          title="选择 GGUF 模型和 llama 程序；若同目录存在 llama-server.exe，会优先使用服务器版本"
          style={{ maxWidth: 170, minWidth: 0 }}
        >
          <BrainCircuit size={14} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {pickingModel ? '正在选择…' : currentModelName}
          </span>
          <FolderOpen size={13} />
        </button>
        <span className="ai-translation-popover__count">{sourceText.length.toLocaleString()} 字符</span>
        <button className="ai-translation-popover__close" onClick={onClose} title="关闭" aria-label="关闭"><X size={16} /></button>
      </div>
      <div className="ai-translation-popover__body">
        <div className="ai-translation-popover__label">原文</div>
        <div className="ai-translation-text ai-translation-text--source">{sourceText}</div>
        <div className="ai-translation-popover__label">
          <span>{outputLabel}</span>
          {loading && (
            <span className="ai-translation-popover__loading">
              <LoaderCircle size={13} className="ai-translation-spin" />
              正在启动/连接本地模型并{mode === 'summarize' ? '生成摘要' : '翻译'}
            </span>
          )}
        </div>
        <div className="ai-translation-text ai-translation-text--result">
          {translated || (loading ? '正在等待模型返回' + taskLabel + '…' : taskLabel + '结果会显示在这里')}
        </div>
        {error && <div className="ai-translation-error" role="alert">{error}</div>}
      </div>
      <div className="ai-translation-popover__footer">
        <button className="btn btn-ghost btn-sm" onClick={() => void runTask(config)} disabled={loading || pickingModel}>
          <RefreshCw size={13} /> 重试
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => void copyTranslation()} disabled={!translated || loading}>
          <Copy size={13} /> {copied ? '已复制' : '复制'}
        </button>
        <button
          className="btn btn-primary btn-sm"
          onMouseDown={(event) => event.preventDefault()}
          onClick={applyTranslation}
          disabled={!translated || loading}
        >
          <ArrowLeftRight size={13} /> 替换原文
        </button>
      </div>
    </div>
  );
};
