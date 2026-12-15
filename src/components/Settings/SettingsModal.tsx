import React, { useState, useEffect } from 'react';
import { X, Moon, Sun, Monitor, Palette, Power, Save, Trash2, AlertTriangle, Coffee, Type, ImageDown, FileImage, Link2, SpellCheck, Captions, Languages, KeyRound, Play } from 'lucide-react';
import { getSessionApiKey, setSessionApiKey } from '../../shared/aiSession';
import { useAppStore, THEME_PRESETS, EDITOR_FONTS, PAGE_WIDTHS, DEFAULT_EDITOR_PREFS, normalizeEditorPrefs, applyEditorPrefs, normalizeImageStorage, type EditorPrefs, type ImageStorage } from '../../stores/appStore';
import { useShallow } from 'zustand/react/shallow';

type AppearanceMode = 'light' | 'dark' | 'system' | 'eye-protection';

const IMAGE_STORAGES: { id: ImageStorage; label: string }[] = [
  { id: 'assets', label: '文档旁的文件夹' },
  { id: 'inline', label: '文档里' },
];

const APPEARANCE_OPTIONS: { id: AppearanceMode; name: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: 'system', name: '系统', icon: Monitor },
  { id: 'light', name: '亮色', icon: Sun },
  { id: 'dark', name: '深色', icon: Moon },
  { id: 'eye-protection', name: '护眼', icon: Coffee },
];

interface Props {
  /** 主窗口内浮层模式的关闭回调；独立窗口（?window=settings）不需要 */
  onClose?: () => void;
}

/** 全局设置：改动先缓存在本地，保存时一次写盘；外观与主题改动实时预览。既可作主窗口内的浮层，也可作独立窗口 */
export const SettingsModal: React.FC<Props> = ({ onClose }) => {
  const isStandalone = new URLSearchParams(window.location.search).get('window') === 'settings';
  const isMac = window.api.app.platform === 'darwin';
  const { setTheme, applyAppearance, loadSettings } = useAppStore(useShallow((s) => ({ setTheme: s.setTheme, applyAppearance: s.applyAppearance, loadSettings: s.loadSettings })));
  const isOpen = isStandalone || !!onClose;

  const [local, setLocal] = useState({
    appearanceMode: 'light' as string,
    startupBehavior: 'restore' as string,
    autoSave: false,
    themeId: 'indigo',
    editorPrefs: DEFAULT_EDITOR_PREFS as EditorPrefs,
    imageCompression: true,
    imageStorage: 'assets' as ImageStorage,
    fetchLinkTitle: true,
    spellcheck: false,
    showImageCaption: false,
    aiBaseUrl: 'http://127.0.0.1:8090/v1',
    aiModel: '',
    aiApiMode: 'auto',
    aiAutoStart: true,
    aiServerExecutable: "D:\\software\\llama-vulkan-x64\\llama.exe",
    aiServerHost: '127.0.0.1',
    aiTranslationModelPath: "D:\\software\\crispasr-vulkan\\models\\plamo-3-translate-0.8b-Q4_K_M.gguf",
    aiTranslationPort: 8090,
    aiTranslationArgs: "-m \"{model}\" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}",
    aiSummaryModelPath: "C:\\Users\\dxb\\AppData\\Local\\hy-mt-browser-host\\models\\mt3-llama-1.0.2.gguf",
    aiSummaryPort: 8091,
    aiSummaryArgs: "-m \"{model}\" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}",
  });
  const [apiKey, setApiKey] = useState(getSessionApiKey());

  // 从磁盘加载并预览
  useEffect(() => {
    if (!isOpen) return;
    window.api.app.getSettings().then((settings: any) => {
      if (!settings) return;
      // Migration: legacy settings used one shared API URL/model and may have aiAutoStart=false.
      // When the new task-specific model profiles are absent, enable per-task auto-start once.
      const hasTaskModelProfiles =
        typeof settings.aiTranslationModelPath === 'string' &&
        typeof settings.aiSummaryModelPath === 'string';
      setLocal({
        appearanceMode: settings.appearanceMode || 'light',
        startupBehavior: settings.startupBehavior === 'restore' ? 'restore' : 'blank',
        autoSave: !!settings.autoSave,
        themeId: settings.themeId || 'indigo',
        editorPrefs: normalizeEditorPrefs(settings.editorPrefs),
        imageCompression: settings.imageCompression ?? true,
        imageStorage: normalizeImageStorage(settings.imageStorage),
        fetchLinkTitle: settings.fetchLinkTitle ?? true,
        spellcheck: !!settings.spellcheck,
        showImageCaption: !!settings.showImageCaption,
        aiBaseUrl: typeof settings.aiBaseUrl === 'string' && settings.aiBaseUrl ? settings.aiBaseUrl : 'http://127.0.0.1:8090/v1',
        aiModel: typeof settings.aiModel === 'string' ? settings.aiModel : '',
        aiApiMode: settings.aiApiMode === 'plamo_pfml3' || settings.aiApiMode === 'openai_chat' ? settings.aiApiMode : 'auto',
        autoStart: hasTaskModelProfiles ? settings.aiAutoStart === true : true,
        aiServerExecutable: typeof settings.aiServerExecutable === 'string' ? settings.aiServerExecutable : "D:\\software\\llama-vulkan-x64\\llama.exe",
        aiServerHost: typeof settings.aiServerHost === 'string' && settings.aiServerHost ? settings.aiServerHost : '127.0.0.1',
        aiTranslationModelPath: typeof settings.aiTranslationModelPath === 'string' ? settings.aiTranslationModelPath : "D:\\software\\crispasr-vulkan\\models\\plamo-3-translate-0.8b-Q4_K_M.gguf",
        aiTranslationPort: Number.isInteger(settings.aiTranslationPort) ? settings.aiTranslationPort : 8090,
        aiTranslationArgs: typeof settings.aiTranslationArgs === 'string' ? settings.aiTranslationArgs : "-m \"{model}\" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}",
        aiSummaryModelPath: typeof settings.aiSummaryModelPath === 'string' ? settings.aiSummaryModelPath : "C:\\Users\\dxb\\AppData\\Local\\hy-mt-browser-host\\models\\mt3-llama-1.0.2.gguf",
        aiSummaryPort: Number.isInteger(settings.aiSummaryPort) ? settings.aiSummaryPort : 8091,
        aiSummaryArgs: typeof settings.aiSummaryArgs === 'string' ? settings.aiSummaryArgs : "-m \"{model}\" --host {host} --port {port} -ngl 99 -c 8192 --alias {model_name}",
      });
      setApiKey(getSessionApiKey());
      applyAppearance(settings.appearanceMode || 'light');
      setTheme(settings.themeId || 'indigo');
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const close = () => (isStandalone ? window.close() : onClose?.());

  const setAppearance = (mode: AppearanceMode) => {
    const next = { ...local, appearanceMode: mode };
    setLocal(next);
    applyAppearance(mode);
    window.api.app.previewSettings(next);
  };
  const setThemeId = (themeId: string) => {
    const next = { ...local, themeId };
    setLocal(next);
    setTheme(themeId);
    window.api.app.previewSettings(next);
  };
  // 排版改动实时预览；取消时 loadSettings 会从磁盘恢复
  const setPrefs = (patch: Partial<EditorPrefs>) => {
    const editorPrefs = normalizeEditorPrefs({ ...local.editorPrefs, ...patch });
    setLocal((s) => ({ ...s, editorPrefs }));
    applyEditorPrefs(editorPrefs);
  };
  const toggleRow = (key: 'imageCompression' | 'fetchLinkTitle' | 'spellcheck' | 'showImageCaption', icon: React.ReactNode, title: string, desc: string) => (
    <div className="settings-row">
      <div className="settings-row__label">
        {icon}
        <div>
          <div className="settings-row__title">{title}</div>
          <div className="settings-row__desc">{desc}</div>
        </div>
      </div>
      <label className={`toggle ${local[key] ? 'toggle--on' : ''}`}>
        <input type="checkbox" checked={local[key]} onChange={(e) => setLocal((s) => ({ ...s, [key]: e.target.checked }))} />
        <span className="toggle__track"><span className="toggle__thumb" /></span>
      </label>
    </div>
  );
  const chooseAiServerExecutable = async () => {
    const filters = window.api.app.platform === 'win32'
      ? [{ name: 'Windows 可执行程序', extensions: ['exe'] }]
      : undefined;
    const picked = await window.api.dialog.open({ properties: ['openFile'], filters });
    if (picked?.[0]) setLocal((current) => ({ ...current, aiServerExecutable: picked[0] }));
  };

  const chooseAiModelPath = async (field: 'aiTranslationModelPath' | 'aiSummaryModelPath') => {
    const picked = await window.api.dialog.open({
      properties: ['openFile'],
      filters: [{ name: '本地模型文件', extensions: ['gguf', 'bin', 'safetensors', 'ggml'] }],
    });
    if (picked?.[0]) setLocal((current) => ({ ...current, [field]: picked[0] }));
  };

  const handleClearSession = () => {
    if (window.confirm('这会清空上次的现场：打开着的标签页、还没保存的修改、最近打开的记录。磁盘上的文件不受影响。\n确认后窗口会立即重载，要继续吗？')) {
      // 会话只存在于主窗口，这里通知主窗口清空并重载
      window.api.app.clearSession();
      close();
    }
  };
  const handleSave = async () => {
    // API Key 只保存在当前运行会话的内存中，不写入设置文件。
    setSessionApiKey(apiKey.trim());
    // English → 简体中文是此轻量版的固定翻译方向；覆盖旧版本可能遗留的“日本語”配置。
    await window.api.app.saveSettings({ ...local, aiTargetLanguage: '简体中文' });
    if (!isStandalone) await loadSettings();
    close();
  };
  const handleCancel = () => {
    if (isStandalone) window.api.app.revertSettings(); // 通知主窗口从磁盘恢复
    else loadSettings(); // 浮层就在主窗口里，直接从磁盘恢复
    close();
  };

  return (
    <div className={isStandalone ? 'standalone' : 'modal-backdrop'} onClick={isStandalone ? undefined : handleCancel}>
      {isStandalone && <div className="standalone-drag" />}
      <div className={isStandalone ? 'standalone-card' : 'modal-card modal-card--wide modal-card--flush'} onClick={(e) => e.stopPropagation()}>
        <header className={`modal-head ${isStandalone ? 'modal-head--standalone' : ''}`}>
          <h2 className="modal-title">设置</h2>
          {(!isStandalone || !isMac) && <button onClick={handleCancel} className="icon-btn" title="关闭"><X size={20} /></button>}
        </header>
        <div className={isStandalone ? 'standalone-scroll standalone-scroll--headed' : 'modal-body modal-body--headed'}>

          <div className="col gap-24">
            <section>
              <h3 className="settings-section-title">外观界面</h3>
              <div className="settings-card settings-card--grid">
                {APPEARANCE_OPTIONS.map((item) => (
                  <button key={item.id} onClick={() => setAppearance(item.id)} className={`appearance-btn ${local.appearanceMode === item.id ? 'appearance-btn--active' : ''}`}>
                    <item.icon size={18} />
                    <span className="text-sm fw-500">{item.name}</span>
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h3 className="settings-section-title"><Palette size={14} /> 品牌主题</h3>
              <div className="settings-card settings-card--grid2">
                {THEME_PRESETS.map((p) => {
                  const active = local.themeId === p.id;
                  return (
                    <button key={p.id} onClick={() => setThemeId(p.id)} className={`theme-btn ${active ? 'theme-btn--active' : ''}`}>
                      <div className="theme-btn__swatch" style={{ background: p.gradient, boxShadow: active ? `0 0 10px ${p.shadow}` : 'none' }} />
                      <span className={`text-sm ${active ? 'fw-600' : ''}`}>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="settings-section-title"><Type size={14} /> 正文排版</h3>
              <div className="settings-card">
                <div className="settings-row">
                  <div>
                    <div className="settings-row__title">正文字体</div>
                    <div className="settings-row__desc">富文本与预览的正文；代码始终用等宽字体</div>
                  </div>
                  <select className="settings-select" value={local.editorPrefs.font} onChange={(e) => setPrefs({ font: e.target.value as EditorPrefs['font'] })}>
                    {(Object.keys(EDITOR_FONTS) as EditorPrefs['font'][]).map((id) => <option key={id} value={id}>{EDITOR_FONTS[id].label}</option>)}
                  </select>
                </div>
                <div className="settings-divider" />
                <div className="settings-row">
                  <div><div className="settings-row__title">字号</div></div>
                  <div className="settings-range">
                    <input type="range" min={13} max={22} step={1} value={local.editorPrefs.fontSize} onChange={(e) => setPrefs({ fontSize: Number(e.target.value) })} />
                    <span className="settings-range__value">{local.editorPrefs.fontSize}px</span>
                  </div>
                </div>
                <div className="settings-divider" />
                <div className="settings-row">
                  <div><div className="settings-row__title">行距</div></div>
                  <div className="settings-range">
                    <input type="range" min={1.3} max={2.4} step={0.1} value={local.editorPrefs.lineHeight} onChange={(e) => setPrefs({ lineHeight: Number(e.target.value) })} />
                    <span className="settings-range__value">{local.editorPrefs.lineHeight.toFixed(1)}</span>
                  </div>
                </div>
                <div className="settings-divider" />
                <div className="settings-row">
                  <div><div className="settings-row__title">页面宽度</div></div>
                  <div className="seg-switch">
                    {(Object.keys(PAGE_WIDTHS) as EditorPrefs['pageWidth'][]).map((id) => (
                      <button key={id} onClick={() => setPrefs({ pageWidth: id })} className={`seg-switch__btn ${local.editorPrefs.pageWidth === id ? 'seg-switch__btn--active' : ''}`}>{PAGE_WIDTHS[id].label}</button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section>
              <h3 className="settings-section-title">粘贴与输入</h3>
              <div className="settings-card">
                {toggleRow('imageCompression', <ImageDown size={18} color="var(--text-muted)" />, '粘贴图片时压缩', '截图等大图转成 WebP 再存进文档旁的 assets/，体积通常小一半以上；动图、矢量图不动')}
                <div className="settings-divider" />
                <div className="settings-row">
                  <div className="settings-row__label">
                    <FileImage size={18} color="var(--text-muted)" />
                    <div>
                      <div className="settings-row__title">图片存放位置</div>
                      <div className="settings-row__desc">写进文档后只有一个文件，但体积大三分之一</div>
                    </div>
                  </div>
                  <div className="seg-switch">
                    {IMAGE_STORAGES.map(({ id, label }) => (
                      <button key={id} onClick={() => setLocal((s) => ({ ...s, imageStorage: id }))} className={`seg-switch__btn ${local.imageStorage === id ? 'seg-switch__btn--active' : ''}`}>{label}</button>
                    ))}
                  </div>
                </div>
                <div className="settings-divider" />
                {toggleRow('showImageCaption', <Captions size={18} color="var(--text-muted)" />, '图下显示图片描述', '没填描述的图不显示；只在富文本模式生效')}
                <div className="settings-divider" />
                {toggleRow('fetchLinkTitle', <Link2 size={18} color="var(--text-muted)" />, '粘贴网址时取网页标题', '贴进来的只是一个网址时，访问它一次取标题，变成 [标题](网址)')}
                <div className="settings-divider" />
                {toggleRow('spellcheck', <SpellCheck size={18} color="var(--text-muted)" />, '拼写检查', '用系统词典给拼错的英文单词标红；中文文档建议关闭')}
              </div>
            </section>

            <section>
              <h3 className="settings-section-title"><Languages size={14} /> AI 翻译与摘要配置</h3>
              <div className="settings-card">
                <div className="col gap-10">
                  <div>
                    <label className="text-sm text-secondary fw-500">手动 / 远程 API Base URL（关闭自动启动时使用）</label>
                    <input value={local.aiBaseUrl} onChange={(e) => setLocal((s) => ({ ...s, aiBaseUrl: e.target.value }))} placeholder="http://127.0.0.1:8090/v1" className="field-input field-input--xs" spellCheck={false} />
                  </div>
                  <div>
                    <label className="text-sm text-secondary fw-500">手动 / 远程模型名称（Model）</label>
                    <input value={local.aiModel} onChange={(e) => setLocal((s) => ({ ...s, aiModel: e.target.value }))} placeholder="填写 llama.cpp /v1/models 返回的模型 ID" className="field-input field-input--xs" spellCheck={false} />
                  </div>
                  <div>
                    <label className="text-sm text-secondary fw-500">模型接口协议</label>
                    <select value={local.aiApiMode} onChange={(e) => setLocal((s) => ({ ...s, aiApiMode: e.target.value }))} className="field-input field-input--xs">
                      <option value="auto">自动判断（仅 PLaMo Translate 使用 PFML3）</option>
                      <option value="plamo_pfml3">PLaMo 3 Translate（原生 PFML3 /v1/completions）</option>
                      <option value="openai_chat">通用 OpenAI 兼容（/v1/chat/completions）</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm text-secondary fw-500"><KeyRound size={13} /> API Key <span className="text-muted fw-400">（可留空）</span></label>
                    <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="本地 llama.cpp 通常留空" className="field-input field-input--xs" autoComplete="off" />
                  </div>
                  <div className="settings-divider" />
                  <div className="settings-row">
                    <div className="settings-row__label">
                      <Play size={18} color="var(--text-muted)" />
                      <div>
                        <div className="settings-row__title">点击 AI 操作时自动启动本地模型</div>
                        <div className="settings-row__desc">先检查 API 是否可用；未启动时运行下方程序并等待模型就绪</div>
                      </div>
                    </div>
                    <label className={`toggle ${local.aiAutoStart ? 'toggle--on' : ''}`}>
                      <input type="checkbox" checked={local.aiAutoStart} onChange={(e) => setLocal((current) => ({ ...current, aiAutoStart: e.target.checked }))} />
                      <span className="toggle__track"><span className="toggle__thumb" /></span>
                    </label>
                  </div>
                  {local.aiAutoStart && (
                    <div className="col gap-12">
                      <div>
                        <label className="text-sm text-secondary fw-500">模型服务启动程序（通用引擎）</label>
                        <div className="row gap-8">
                          <input value={local.aiServerExecutable} onChange={(e) => setLocal((current) => ({ ...current, aiServerExecutable: e.target.value }))} placeholder="选择 llama-server.exe 或兼容 HTTP Server 的启动程序" className="field-input field-input--xs" spellCheck={false} />
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void chooseAiServerExecutable()}>选择…</button>
                        </div>
                        <p className="text-xs text-muted">需要支持 HTTP Server 模式的可执行文件。标准 llama.cpp 通常提供 llama-server.exe；若使用自定义 llama.exe，请确认它接受下方参数并提供对应 API。</p>
                      </div>
                      <div>
                        <label className="text-sm text-secondary fw-500">本机监听地址（仅限 127.0.0.1 / localhost）</label>
                        <input value={local.aiServerHost} onChange={(e) => setLocal((current) => ({ ...current, aiServerHost: e.target.value }))} placeholder="127.0.0.1" className="field-input field-input--xs" spellCheck={false} />
                      </div>
                      <div className="settings-divider" />
                      <div className="col gap-8">
                        <div className="settings-section-title">翻译任务：PLaMo</div>
                        <label className="text-sm text-secondary fw-500">翻译模型文件路径</label>
                        <div className="row gap-8">
                          <input value={local.aiTranslationModelPath} onChange={(e) => setLocal((current) => ({ ...current, aiTranslationModelPath: e.target.value }))} placeholder="选择 PLaMo .gguf 模型文件" className="field-input field-input--xs" spellCheck={false} />
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void chooseAiModelPath('aiTranslationModelPath')}>选择…</button>
                        </div>
                        <div>
                          <label className="text-sm text-secondary fw-500">翻译服务端口</label>
                          <input type="number" min={1} max={65535} value={local.aiTranslationPort} onChange={(e) => setLocal((current) => ({ ...current, aiTranslationPort: Number(e.target.value) || 8090 }))} className="field-input field-input--xs" />
                        </div>
                        <div>
                          <label className="text-sm text-secondary fw-500">翻译启动参数模板</label>
                          <textarea value={local.aiTranslationArgs} onChange={(e) => setLocal((current) => ({ ...current, aiTranslationArgs: e.target.value }))} className="field-input field-input--xs" rows={2} spellCheck={false} />
                        </div>
                      </div>
                      <div className="settings-divider" />
                      <div className="col gap-8">
                        <div className="settings-section-title">摘要任务：MT3 / 通用模型</div>
                        <label className="text-sm text-secondary fw-500">摘要模型文件路径</label>
                        <div className="row gap-8">
                          <input value={local.aiSummaryModelPath} onChange={(e) => setLocal((current) => ({ ...current, aiSummaryModelPath: e.target.value }))} placeholder="选择摘要使用的 GGUF 模型文件" className="field-input field-input--xs" spellCheck={false} />
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void chooseAiModelPath('aiSummaryModelPath')}>选择…</button>
                        </div>
                        <div>
                          <label className="text-sm text-secondary fw-500">摘要服务端口</label>
                          <input type="number" min={1} max={65535} value={local.aiSummaryPort} onChange={(e) => setLocal((current) => ({ ...current, aiSummaryPort: Number(e.target.value) || 8091 }))} className="field-input field-input--xs" />
                        </div>
                        <div>
                          <label className="text-sm text-secondary fw-500">摘要启动参数模板</label>
                          <textarea value={local.aiSummaryArgs} onChange={(e) => setLocal((current) => ({ ...current, aiSummaryArgs: e.target.value }))} className="field-input field-input--xs" rows={2} spellCheck={false} />
                        </div>
                        <p className="text-xs text-muted">官方 Hy-MT3 是专用翻译模型，摘要能力未经官方保证。这里保留可编辑路径，建议摘要改用 Qwen、Llama 等通用指令模型。</p>
                      </div>
                      <p className="text-xs text-muted">参数模板支持 {'{model}'}、{'{host}'}、{'{port}'}、{'{model_name}'}。模型路径会作为一个独立参数传入，含空格也不会拆开。两个任务使用不同端口，应用会自动将对应 API 地址传给翻译或摘要请求。</p>
                    </div>
                  )}
                  <p className="text-xs text-muted">自动启动时，翻译使用 PLaMo 模型文件和 PFML3 协议；摘要使用摘要模型文件和 Chat Completions。关闭自动启动后，两项操作共用上方手动 / 远程 API 设置。注意：标准 llama.cpp 通常使用 llama-server.exe；请选择支持 HTTP Server 模式的程序。API Key 不会写入设置文件，仅在本次应用运行期间保留。</p>
                </div>
              </div>
            </section>

            <section>
              <h3 className="settings-section-title">常规选项</h3>
              <div className="settings-card">
                <div className="settings-row">
                  <div className="settings-row__label">
                    <Power size={18} color="var(--text-muted)" />
                    <div>
                      <div className="settings-row__title">启动时</div>
                      <div className="settings-row__desc">接着上次的标签页继续，或者每次都从一篇空白文档开始</div>
                    </div>
                  </div>
                  <div className="seg-switch">
                    <button onClick={() => setLocal((s) => ({ ...s, startupBehavior: 'restore' }))} className={`seg-switch__btn ${local.startupBehavior === 'restore' ? 'seg-switch__btn--active' : ''}`}>恢复上次的标签页</button>
                    <button onClick={() => setLocal((s) => ({ ...s, startupBehavior: 'blank' }))} className={`seg-switch__btn ${local.startupBehavior === 'blank' ? 'seg-switch__btn--active' : ''}`}>空白文档</button>
                  </div>
                </div>

                <div className="settings-divider" />

                <div className="settings-row">
                  <div className="settings-row__label">
                    <Save size={18} color="var(--text-muted)" />
                    <div>
                      <div className="settings-row__title">自动保存</div>
                      <div className="settings-row__desc">点到编辑器外面时，把改过的文件存盘。未命名文档不会被悄悄建成文件；没保存的内容重启后也还在</div>
                    </div>
                  </div>
                  <label className={`toggle ${local.autoSave ? 'toggle--on' : ''}`}>
                    <input type="checkbox" checked={local.autoSave} onChange={(e) => setLocal((s) => ({ ...s, autoSave: e.target.checked }))} />
                    <span className="toggle__track"><span className="toggle__thumb" /></span>
                  </label>
                </div>
              </div>
            </section>

            <section>
              <h3 className="settings-section-title settings-section-title--danger"><AlertTriangle size={14} /> 出了问题时</h3>
              <div className="settings-card settings-card--danger">
                <div>
                  <div className="settings-row__title settings-row__title--danger">清空上次的现场</div>
                  <div className="settings-row__desc">标签页、没保存的修改、最近打开的记录一并清掉，窗口重载。磁盘上的文件不动。</div>
                </div>
                <button onClick={handleClearSession} className="btn btn-danger"><Trash2 size={14} /> 清空</button>
              </div>
            </section>
          </div>
        </div>

        <div className={isStandalone ? 'standalone-footer' : 'modal-footer'}>
          <button onClick={handleSave} className="btn btn-primary btn-block">保存</button>
          <button onClick={handleCancel} className="btn btn-secondary btn-wide">取消</button>
        </div>
      </div>
    </div>
  );
};
