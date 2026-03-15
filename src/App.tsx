import React, { useState, useEffect } from 'react';
import './types';
import { extractAssets, generateAssetImage, generateStoryboardStream, adaptScript, fetchCustomModels } from './services/ai';
import { callThirdPartyApi } from './services/api';
import { getErrorMessage } from './utils/error';
import { Settings, FileText, Users, Clapperboard, ChevronRight, Image as ImageIcon, Loader2, Sparkles, Wand2, Eye, X, Archive, Save, Plus, RefreshCw, FolderOpen, FilePlus, Trash2, FileCode, Globe } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { get, set } from 'idb-keyval';
import { DEFAULT_TEMPLATES, LEARNED_TEMPLATES, type TemplateType } from './templates';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const STEPS = [
  { id: 1, name: '全局设定', icon: Settings, desc: '项目基础配置' },
  { id: 2, name: '提示词模版', icon: FileCode, desc: '管理 AI 提示词' },
  { id: 3, name: '剧本输入', icon: FileText, desc: '输入网文/小说' },
  { id: 4, name: '角色场景', icon: Users, desc: '提取并生成资产' },
  { id: 5, name: '分镜脚本', icon: Clapperboard, desc: '生成分镜提示词' },
  { id: 6, name: '资产仓库', icon: Archive, desc: '管理已保存的资产' },
];

const VISUAL_STYLES = [
  { name: '2D动画', desc: '经典日系赛璐璐，色彩明快，线条清晰，光影通透', image: '/2D动画.png' },
  { name: '2D电影', desc: '2D手绘电影质感，宽银幕构图，细腻光影，叙事感强', image: '/2D电影.png' },
  { name: '2DQ版', desc: '可爱萌系，二头身/三头身比例，色彩鲜艳，夸张表情', image: '/2DQ版.png' },
  { name: '3D写实', desc: '物理真实光影，高精度材质，次世代引擎画质，逼真细节', image: '/3D写实.png' },
  { name: '真人古装', desc: '传统古装影视，精美服化道，古典气韵', image: '/真人古装.png' },
  { name: '真实光晕', desc: '强调镜头光晕(Lens Flare)，逆光唯美，空气感，梦幻光影', image: '/真实光晕.png' },
  { name: '真人电影', desc: '现代院线大片质感，8K高清，真实物理光影，浅景深', image: '/真人电影.png' },
  { name: '2D诡异都市', desc: '都市怪谈风格，暗黑压抑，冷色调，高对比度，神秘诡异氛围', image: '/2D诡异都市.png' },
  { name: '2D吉卜力', desc: '宫崎骏动画风格，清新自然，水彩背景，色彩丰富柔和，治愈系', image: '/2D吉卜力.png' },
  { name: '2D奇幻动画', desc: '充满想象力的魔法世界，绚丽光影，奇特生物，史诗感', image: '/2D奇幻动画.png' },
  { name: '2D死亡之神', desc: '死神动漫风格，凌厉线条，黑白红主色调，战斗感强，酷炫特效', image: '/2D死亡之神.png' },
  { name: '3D复古港片', desc: '90年代香港电影质感，王家卫式光影，霓虹灯，胶片颗粒，高饱和度', image: '/3D复古港片.png' },
  { name: '3D手游', desc: '次世代二次元/3D手游画风，精致建模，卡通渲染(Cel-shading)，华丽特效', image: '/3D手游.png' },
  { name: '3D玄幻', desc: '东方仙侠玄幻，仙气飘飘，宏大场景，华丽服饰，粒子光效', image: '/3D玄幻.png' },
  { name: '韩式动画', desc: '韩国条漫/动画风格，精致唯美，修长比例，时尚穿搭，细腻光影', image: '/韩式动画.png' },
];

const DIRECTOR_STYLES = [
  { name: '爆款短剧 (默认)', desc: '极快节奏、怼脸特写、强情绪反应、高频反转、视觉冲击', image: 'https://images.unsplash.com/photo-1533227260879-1090f116895c?auto=format&fit=crop&w=400&q=80' },
  { name: '王家卫', desc: '抽帧慢镜、霓虹光影、特写情绪、碎片化叙事、遮挡构图', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Wong_Kar-wai_2008.jpg/400px-Wong_Kar-wai_2008.jpg' },
  { name: '诺兰', desc: '交叉剪辑、宏大实景、冷色调、非线性叙事、旋转镜头', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Christopher_Nolan_Cannes_2018.jpg/400px-Christopher_Nolan_Cannes_2018.jpg' },
  { name: '韦斯·安德森', desc: '绝对对称构图、高饱和马卡龙色、平移镜头、童话感', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/Wes_Anderson_Cannes_2012.jpg/400px-Wes_Anderson_Cannes_2012.jpg' },
  { name: '扎克·施奈德', desc: '极致慢动作升格、高对比暗黑调、史诗油画感、大特写', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Zack_Snyder_by_Gage_Skidmore_2.jpg/400px-Zack_Snyder_by_Gage_Skidmore_2.jpg' },
  { name: '昆汀', desc: '暴力美学、低角度仰拍(后备箱视角)、极度特写、高反差', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Quentin_Tarantino_by_Gage_Skidmore.jpg/400px-Quentin_Tarantino_by_Gage_Skidmore.jpg' },
  { name: '迈克尔·贝', desc: '快速剪辑、360度环绕跟拍、高饱和、动感爆棚、低视角', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/18/Michael_Bay_2014.jpg/400px-Michael_Bay_2014.jpg' },
  { name: '新海诚', desc: '极致光影、唯美天空、长焦镜头、细腻情感、高饱和度', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/82/Makoto_Shinkai_2019.jpg/400px-Makoto_Shinkai_2019.jpg' },
  { name: '张艺谋', desc: '浓烈色彩对比、大场面群像、仪式感对称构图、中国风美学', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/70/Zhang_Yimou_at_the_Asian_Film_Awards_2010.jpg/400px-Zhang_Yimou_at_the_Asian_Film_Awards_2010.jpg' },
];

// Error Boundary Component
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-zinc-900 border border-red-500/20 rounded-2xl p-8 text-center shadow-2xl">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <X className="w-8 h-8 text-red-500" />
            </div>
            <h1 className="text-xl font-semibold text-white mb-2">出错了</h1>
            <p className="text-zinc-400 text-sm mb-6">
              应用程序遇到了一个意外错误。您可以尝试刷新页面或重置数据。
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => window.location.reload()}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-colors"
              >
                刷新页面
              </button>
              <button
                onClick={() => {
                  if (confirm('确定要重置所有数据吗？这将清除所有项目和设置。')) {
                    localStorage.clear();
                    indexedDB.deleteDatabase('keyval-store');
                    window.location.reload();
                  }
                }}
                className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl font-medium transition-colors"
              >
                重置所有数据
              </button>
            </div>
            {this.state.error && (
              <pre className="mt-6 p-4 bg-black/50 rounded-lg text-[10px] text-zinc-500 font-mono text-left overflow-auto max-h-32">
                {this.state.error.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function App() {
  const [currentStep, setCurrentStep] = useState(1);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Step 1 State
  const [settings, setSettings] = useState({
    projectName: '',
    visualStyle: '2D动画',
    aspectRatio: '16:9',
    directorStyle: '爆款短剧 (默认)'
  });

  // Global API Settings (Persisted independently of projects)
  const [globalApiSettings, setGlobalApiSettings] = useState({
    customLlmEndpoint: '',
    customLlmKey: '',
    customLlmModel: '',
    customImageEndpoint: '',
    customImageKey: '',
    customImageModel: '',
    useCustomLlm: false,
    useCustomImage: false
  });

  // Step 2 State
  const [scriptContent, setScriptContent] = useState('');
  const [lastExtractedScript, setLastExtractedScript] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [isAdaptingScript, setIsAdaptingScript] = useState(false);

  // Step 3 State
  const [assets, setAssets] = useState<{
    roles: {name: string, description: string, referenceImage?: string}[],
    scenes: {name: string, description: string, referenceImage?: string}[],
    props: {name: string, description: string, referenceImage?: string}[]
  }>({ roles: [], scenes: [], props: [] });
  const [assetImages, setAssetImages] = useState<Record<string, string>>({});
  const [isGeneratingImage, setIsGeneratingImage] = useState<Record<string, boolean>>({});
  const [editingAsset, setEditingAsset] = useState<{type: string, index: number, data: any} | null>(null);

  // Step 4 State
  const [storyboardContent, setStoryboardContent] = useState('');
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);

  // Step 5 State (Repository)
  const [repository, setRepository] = useState<{
    roles: {name: string, description: string, referenceImage?: string}[],
    scenes: {name: string, description: string, referenceImage?: string}[],
    props: {name: string, description: string, referenceImage?: string}[]
  }>({ roles: [], scenes: [], props: [] });

  // Step 6 State (Templates)
  const [userTemplates, setUserTemplates] = useState<{id: string, categoryId: TemplateType, name: string, content: string}[]>([]);
  const [activeTemplateIds, setActiveTemplateIds] = useState<Record<TemplateType, string>>({
    reasoning: DEFAULT_TEMPLATES.reasoning.id,
    roleExtraction: DEFAULT_TEMPLATES.roleExtraction.id,
    sceneExtraction: DEFAULT_TEMPLATES.sceneExtraction.id,
    propExtraction: DEFAULT_TEMPLATES.propExtraction.id,
    storyboard: DEFAULT_TEMPLATES.storyboard.id,
    scriptAdaptation: DEFAULT_TEMPLATES.scriptAdaptation.id,
  });
  const [editingTemplateId, setEditingTemplateId] = useState<string>(DEFAULT_TEMPLATES.reasoning.id);
  const [selectedCategory, setSelectedCategory] = useState<TemplateType>('reasoning');

  const [projectId, setProjectId] = useState<string>(() => Date.now().toString());
  const [projects, setProjects] = useState<any[]>([]);
  const [showProjectList, setShowProjectList] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean, message: string, onConfirm: () => void } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Model fetching state
  const [llmModels, setLlmModels] = useState<string[]>([]);
  const [imageModels, setImageModels] = useState<string[]>([]);
  const [isLoadingLlmModels, setIsLoadingLlmModels] = useState(false);
  const [isLoadingImageModels, setIsLoadingImageModels] = useState(false);
  const [showLlmDropdown, setShowLlmDropdown] = useState(false);
  const [showImageDropdown, setShowImageDropdown] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const confirmAction = (message: string, onConfirm: () => void) => {
    setConfirmDialog({ isOpen: true, message, onConfirm });
  };

  const handleFetchLlmModels = async () => {
    try {
      setIsLoadingLlmModels(true);
      const models = await fetchCustomModels(globalApiSettings.customLlmEndpoint, globalApiSettings.customLlmKey);
      setLlmModels(models);
      setShowLlmDropdown(true);
      showToast(`成功获取 ${models.length} 个模型`);
    } catch (e: any) {
      showToast(`获取模型失败: ${getErrorMessage(e)}`);
    } finally {
      setIsLoadingLlmModels(false);
    }
  };

  const handleFetchImageModels = async () => {
    try {
      setIsLoadingImageModels(true);
      const models = await fetchCustomModels(globalApiSettings.customImageEndpoint, globalApiSettings.customImageKey);
      
      // Keywords that typically indicate an image generation model
      const imageKeywords = ['image', 'dall-e', 'dalle', 'midjourney', 'mj', 'flux', 'sd', 'stable-diffusion', 'imagen', 'nano', 'banana', 'cogview', 'kolors', 'draw', 'paint', 'art', 'vision'];
      
      const filteredModels = models.filter(m => {
        const lowerM = m.toLowerCase();
        return imageKeywords.some(kw => lowerM.includes(kw));
      });

      // If filtering results in empty list, fallback to all models just in case
      const finalModels = filteredModels.length > 0 ? filteredModels : models;
      
      setImageModels(finalModels);
      setShowImageDropdown(true);
      
      if (filteredModels.length > 0 && filteredModels.length < models.length) {
        showToast(`成功获取 ${models.length} 个模型，已为您筛选出 ${filteredModels.length} 个生图模型`);
      } else {
        showToast(`成功获取 ${models.length} 个模型`);
      }
    } catch (e: any) {
      showToast(`获取模型失败: ${getErrorMessage(e)}`);
    } finally {
      setIsLoadingImageModels(false);
    }
  };

  const [isLoaded, setIsLoaded] = useState(false);
  const [showJsonModal, setShowJsonModal] = useState(false);

  // Load from local storage on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        let savedProjects = await get('ai-comic-projects');
        if (!savedProjects) {
          const localProjects = localStorage.getItem('ai-comic-projects');
          if (localProjects) {
            savedProjects = JSON.parse(localProjects);
            await set('ai-comic-projects', savedProjects);
          }
        }
        if (savedProjects) {
          setProjects(savedProjects || []);
        }
      } catch (e) {
        console.error("Failed to load projects", getErrorMessage(e));
      }

      try {
        let savedRepo = await get('ai-comic-repository');
        if (!savedRepo) {
          const localRepo = localStorage.getItem('ai-comic-repository');
          if (localRepo) {
            savedRepo = JSON.parse(localRepo);
            await set('ai-comic-repository', savedRepo);
          }
        }
        if (savedRepo) {
          setRepository({
            roles: savedRepo.roles || [],
            scenes: savedRepo.scenes || [],
            props: savedRepo.props || []
          });
        }
      } catch (e) {
        console.error("Failed to load repository", getErrorMessage(e));
      }

      try {
        let savedApiSettings = await get('ai-comic-global-api-settings');
        if (savedApiSettings) {
          setGlobalApiSettings(savedApiSettings);
        }
      } catch (e) {
        console.error("Failed to load global API settings", getErrorMessage(e));
      }

      try {
        let savedTemplates = await get('ai-comic-templates');
        if (!savedTemplates) {
          const localTemplates = localStorage.getItem('ai-comic-templates');
          if (localTemplates) {
            savedTemplates = JSON.parse(localTemplates);
            await set('ai-comic-templates', savedTemplates);
          }
        }
        
        let migratedUserTemplates: {id: string, categoryId: TemplateType, name: string, content: string}[] = [];
        let migratedActiveIds: Record<TemplateType, string> = {
          reasoning: DEFAULT_TEMPLATES.reasoning.id,
          roleExtraction: DEFAULT_TEMPLATES.roleExtraction.id,
          sceneExtraction: DEFAULT_TEMPLATES.sceneExtraction.id,
          propExtraction: DEFAULT_TEMPLATES.propExtraction.id,
          storyboard: DEFAULT_TEMPLATES.storyboard.id,
          scriptAdaptation: DEFAULT_TEMPLATES.scriptAdaptation.id,
        };

        if (savedTemplates) {
          (Object.keys(DEFAULT_TEMPLATES) as TemplateType[]).forEach(key => {
            if (savedTemplates[key] && savedTemplates[key] !== DEFAULT_TEMPLATES[key].content) {
              const id = 'custom-' + key + '-' + Date.now();
              migratedUserTemplates.push({
                id,
                categoryId: key,
                name: '自定义' + DEFAULT_TEMPLATES[key].name,
                content: savedTemplates[key]
              });
              migratedActiveIds[key] = id;
            }
          });
        }

        const savedUserTemplates = await get('ai-comic-user-templates-v2');
        let finalUserTemplates = savedUserTemplates || (migratedUserTemplates.length > 0 ? migratedUserTemplates : []);
        
        // Inject learned templates if not already present
        let injected = false;
        LEARNED_TEMPLATES.forEach(learned => {
          if (!finalUserTemplates.find((t: any) => t.id === learned.id)) {
            finalUserTemplates.push(learned);
            injected = true;
          }
        });
        
        setUserTemplates(finalUserTemplates);
        if (injected) {
          await set('ai-comic-user-templates-v2', finalUserTemplates);
        }

        const savedActiveIds = await get('ai-comic-active-templates');
        if (savedActiveIds) {
          setActiveTemplateIds(savedActiveIds);
          setEditingTemplateId(savedActiveIds['reasoning']);
        } else if (Object.keys(migratedActiveIds).length > 0) {
          setActiveTemplateIds(migratedActiveIds);
          setEditingTemplateId(migratedActiveIds['reasoning']);
        }
      } catch (e) {
        console.error("Failed to load templates", getErrorMessage(e));
      }
      
      setIsLoaded(true);
    };
    
    loadData();
  }, []);

  // Save current project to projects list on change
  useEffect(() => {
    if (!isLoaded) return;
    
    // Only save if there's actual script content
    if (!(scriptContent || '').trim()) return;

    setProjects(prev => {
      const prevArray = Array.isArray(prev) ? prev : [];
      const existingIndex = prevArray.findIndex(p => p.id === projectId);
      const projectData = {
        id: projectId,
        name: settings.projectName || '未命名项目',
        updatedAt: Date.now(),
        settings,
        scriptContent,
        assets,
        assetImages,
        storyboardContent,
        currentStep,
        lastExtractedScript
      };
      
      let newProjects;
      if (existingIndex >= 0) {
        newProjects = [...prevArray];
        newProjects[existingIndex] = projectData;
      } else {
        newProjects = [projectData, ...prevArray];
      }
      
      set('ai-comic-projects', newProjects).catch(e => {
        console.error('Failed to save projects to IndexedDB:', getErrorMessage(e));
      });
      
      return newProjects;
    });
  }, [projectId, settings, scriptContent, assets, assetImages, storyboardContent, currentStep, lastExtractedScript, isLoaded]);

  // Save repository to local storage on change
  useEffect(() => {
    if (!isLoaded) return;
    set('ai-comic-repository', repository).catch(e => {
      console.error('Failed to save repository to IndexedDB:', getErrorMessage(e));
    });
  }, [repository, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    set('ai-comic-active-templates', activeTemplateIds).catch(e => {
      console.error('Failed to save active templates to IndexedDB:', getErrorMessage(e));
    });
  }, [activeTemplateIds, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    set('ai-comic-user-templates-v2', userTemplates).catch(e => {
      console.error('Failed to save user templates to IndexedDB:', getErrorMessage(e));
    });
  }, [userTemplates, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    set('ai-comic-global-api-settings', globalApiSettings).catch(e => {
      console.error('Failed to save global API settings to IndexedDB:', getErrorMessage(e));
    });
  }, [globalApiSettings, isLoaded]);

  const createNewProject = () => {
    setProjectId(Date.now().toString());
    setSettings({
      projectName: '',
      visualStyle: '2D动画',
      aspectRatio: '16:9',
      directorStyle: '爆款短剧 (默认)'
    });
    setScriptContent('');
    setAssets({ roles: [], scenes: [], props: [] });
    setAssetImages({});
    setStoryboardContent('');
    setCurrentStep(1);
    setLastExtractedScript('');
    setShowProjectList(false);
    showToast('已创建新项目');
  };

  const loadProject = (project: any) => {
    setProjectId(project.id);
    setSettings({
      projectName: project.settings?.projectName || project.name || '',
      visualStyle: project.settings?.visualStyle || project.settings?.style || '2D动画',
      aspectRatio: project.settings?.aspectRatio || '16:9',
      directorStyle: project.settings?.directorStyle || project.settings?.additionalPrompt || '爆款短剧 (默认)'
    });
    setScriptContent(project.scriptContent || '');
    setAssets(project.assets || { roles: [], scenes: [], props: [] });
    setAssetImages(project.assetImages || {});
    setStoryboardContent(project.storyboardContent || '');
    setCurrentStep(project.currentStep || 1);
    setLastExtractedScript(project.lastExtractedScript || '');
    setShowProjectList(false);
    showToast(`已加载项目：${project.name}`);
  };

  const deleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    confirmAction('确定要删除这个项目吗？此操作不可恢复。', () => {
      setProjects(prev => {
        const prevArray = Array.isArray(prev) ? prev : [];
        const newProjects = prevArray.filter(p => p.id !== id);
        set('ai-comic-projects', newProjects).catch(e => {
          console.error('Failed to save after delete:', getErrorMessage(e));
        });
        return newProjects;
      });
      if (id === projectId) {
        createNewProject();
      }
      showToast('项目已删除');
    });
  };

  const handleSaveToRepository = (type: string, item: any, imageUrl: string | undefined) => {
    const itemToSave = { ...item, referenceImage: imageUrl || item.referenceImage };
    setRepository(prev => {
      const newItems = [...(prev[type as keyof typeof repository] || [])];
      const existingIndex = newItems.findIndex(i => i.name === item.name);
      if (existingIndex >= 0) {
        newItems[existingIndex] = itemToSave;
      } else {
        newItems.push(itemToSave);
      }
      return { ...prev, [type]: newItems };
    });
    showToast(`已保存到${type === 'roles' ? '角色' : type === 'scenes' ? '场景' : '道具'}仓库`);
  };

  const handleExtractAssets = async () => {
    if (!scriptContent.trim()) return;
    setIsExtracting(true);
    try {
      const enrichedSettings = { ...settings, ...globalApiSettings };
      const extracted = await extractAssets(scriptContent, enrichedSettings, getResolvedTemplates());
      setAssets({
        roles: extracted.roles || [],
        scenes: extracted.scenes || [],
        props: extracted.props || []
      });
      setLastExtractedScript(scriptContent);
      setCurrentStep(4);
    } catch (error: any) {
      console.error('Extraction failed:', getErrorMessage(error));
      const errorMsg = getErrorMessage(error);
      if (errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('RESOURCE_EXHAUSTED')) {
        showToast('API配额已用完 (429 Resource Exhausted)。请检查您的 API Key 账单或稍后再试。');
      } else if (errorMsg.includes('xhr error') || errorMsg.includes('Rpc failed')) {
        showToast('网络请求失败 (XHR Error)。这可能是由于网络不稳定、浏览器插件（如广告拦截器）拦截或请求内容过大导致。请检查网络或禁用拦截插件后重试。');
      } else {
        showToast('资产提取失败，请重试');
      }
    } finally {
      setIsExtracting(false);
    }
  };

  const handleGenerateImage = async (type: string, item: any, index: number) => {
    const key = `${type}-${index}-${item.name}`;
    setIsGeneratingImage(prev => ({ ...prev, [key]: true }));
    try {
      const typeSpecific = type === 'roles' ? '角色设计（必须纯白底色）' : type === 'scenes' ? '场景设计（必须全景视角）' : '道具设计（必须纯白底色）';
      let prompt = `【${settings.visualStyle}】风格。${typeSpecific}：${item.name}。`;
      if (type === 'roles') {
        const tags = [
          item.gender && `性别：${item.gender}`,
          item.height && `身高：${item.height}`,
          item.bodyType && `体型：${item.bodyType}`,
          item.faceShape && `脸型：${item.faceShape}`,
          item.hairStyle && `发型：${item.hairStyle}`,
          item.hairColor && `发色：${item.hairColor}`,
          item.skinColor && `肤色：${item.skinColor}`,
          item.clothing && `服装：${item.clothing}`,
          item.features && `特征：${item.features}`
        ].filter(Boolean).join('，');
        if (tags) {
          prompt += `特征标签：${tags}。`;
        }
      }
      prompt += `详细描述：${item.description}`;
      const enrichedSettings = { ...settings, ...globalApiSettings };
      const imageUrl = await generateAssetImage(prompt, type, enrichedSettings, "1:1", item.referenceImage);
      if (imageUrl) {
        setAssetImages(prev => ({ ...prev, [key]: imageUrl }));
      } else {
        showToast('图片生成失败：模型未返回有效图像，请重试');
      }
    } catch (error: any) {
      console.error('Image generation failed:', getErrorMessage(error));
      const errorMsg = getErrorMessage(error);
      if (errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('RESOURCE_EXHAUSTED')) {
        showToast('API配额已用完 (429 Resource Exhausted)。请检查您的 API Key 账单或稍后再试。');
      } else if (errorMsg.includes('xhr error') || errorMsg.includes('Rpc failed')) {
        showToast('网络请求失败 (XHR Error)。请检查网络连接或禁用广告拦截插件后重试。');
      } else {
        showToast(`图片生成失败: ${errorMsg.substring(0, 50)}...`);
      }
    } finally {
      setIsGeneratingImage(prev => ({ ...prev, [key]: false }));
    }
  };

  const handleAddAsset = (type: 'roles' | 'scenes' | 'props') => {
    const newAsset = type === 'roles' 
      ? { name: '新角色', gender: '', height: '', bodyType: '', faceShape: '', hairStyle: '', hairColor: '', skinColor: '', clothing: '', features: '', description: '请输入描述...' }
      : { name: '新资产', description: '请输入描述...' };
    setAssets(prev => ({
      ...prev,
      [type]: [...(prev[type] || []), newAsset]
    }));
    setEditingAsset({ type, index: (assets[type] || []).length, data: newAsset });
  };

  const handleUpdateAsset = (type: string, index: number, data: any) => {
    setAssets(prev => {
      const newItems = [...(prev[type as keyof typeof assets] || [])];
      newItems[index] = data;
      return { ...prev, [type]: newItems };
    });
    setEditingAsset(null);
  };

  const handleDeleteAsset = (type: string, index: number) => {
    confirmAction('确定要删除这个资产吗？', () => {
      setAssets(prev => {
        const newItems = [...(prev[type as keyof typeof assets] || [])];
        newItems.splice(index, 1);
        return { ...prev, [type]: newItems };
      });
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: string, index: number) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setAssets(prev => {
        const newItems = [...(prev[type as keyof typeof assets] || [])];
        newItems[index] = { ...newItems[index], referenceImage: base64 };
        return { ...prev, [type]: newItems };
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAdaptScript = async () => {
    if (!scriptContent.trim()) return;
    setIsAdaptingScript(true);
    try {
      const enrichedSettings = { ...settings, ...globalApiSettings };
      const adapted = await adaptScript(scriptContent, getResolvedTemplates().scriptAdaptation, enrichedSettings);
      setScriptContent(adapted);
      showToast('剧本改编完成');
    } catch (error: any) {
      console.error('Adaptation failed:', getErrorMessage(error));
      showToast(`改编失败: ${getErrorMessage(error)}`);
    } finally {
      setIsAdaptingScript(false);
    }
  };

  const getResolvedTemplates = () => {
    const resolved: Record<TemplateType, string> = {} as any;
    (Object.keys(DEFAULT_TEMPLATES) as TemplateType[]).forEach(key => {
      const activeId = activeTemplateIds[key];
      if (activeId === DEFAULT_TEMPLATES[key].id) {
        resolved[key] = DEFAULT_TEMPLATES[key].content;
      } else {
        const custom = userTemplates.find(t => t.id === activeId);
        resolved[key] = custom ? custom.content : DEFAULT_TEMPLATES[key].content;
      }
    });
    return resolved;
  };

  const handleGenerateStoryboard = async () => {
    setCurrentStep(5);
    setIsGeneratingStoryboard(true);
    setStoryboardContent('');
    try {
      const selectedVisual = VISUAL_STYLES.find(s => s.name === settings.visualStyle);
      const visualPrompt = selectedVisual ? `${selectedVisual.name}（${selectedVisual.desc}）` : settings.visualStyle;

      const selectedDirector = DIRECTOR_STYLES.find(s => s.name === settings.directorStyle);
      const directorPrompt = selectedDirector ? `${selectedDirector.name}（${selectedDirector.desc}）` : settings.directorStyle;

      const enrichedSettings = {
        ...settings,
        ...globalApiSettings,
        visualStyle: visualPrompt,
        directorStyle: directorPrompt
      };

      const stream = generateStoryboardStream(enrichedSettings, scriptContent, assets, getResolvedTemplates());
      for await (const chunk of stream) {
        setStoryboardContent(prev => prev + chunk);
      }
    } catch (error: any) {
      console.error('Storyboard generation failed:', getErrorMessage(error));
      const errorMsg = getErrorMessage(error);
      if (errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('RESOURCE_EXHAUSTED')) {
        setStoryboardContent(prev => prev + '\n\n**API配额已用完 (429 Resource Exhausted)。请检查您的 API Key 账单或稍后再试。**');
      } else if (errorMsg.includes('xhr error') || errorMsg.includes('Rpc failed')) {
        setStoryboardContent(prev => prev + '\n\n**网络请求失败 (XHR Error)。请检查网络连接或禁用广告拦截插件后重试。**');
      } else {
        setStoryboardContent(prev => prev + `\n\n**生成失败: ${errorMsg}**`);
      }
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-50 font-sans overflow-hidden">
      {/* Sidebar */}
      <div className="w-64 border-r border-zinc-800 bg-zinc-900/50 flex flex-col">
        <div className="p-6 flex items-center gap-3 border-b border-zinc-800">
          <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <h1 className="font-bold text-lg tracking-tight">沐北AICG</h1>
        </div>
        
        <div className="flex-1 overflow-y-auto py-4">
          <div className="px-4 mb-2 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
            创作流程
          </div>
          <nav className="space-y-1 px-2">
            {STEPS.map((step) => {
              const Icon = step.icon;
              const isActive = currentStep === step.id;
              
              const canAccessStep = (id: number) => {
                if (id === 1 || id === 2) return true;
                if (id === 3) return (settings.projectName || '').trim().length > 0;
                if (id === 4) return lastExtractedScript.length > 0;
                if (id === 5) return storyboardContent.length > 0;
                if (id === 6) return true; // Repository is always accessible
                return false;
              };
              const isAccessible = canAccessStep(step.id);

              return (
                <button
                  key={step.id}
                  onClick={() => setCurrentStep(step.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                    isActive 
                      ? "bg-indigo-500/10 text-indigo-400" 
                      : isAccessible
                        ? "text-zinc-300 hover:bg-zinc-800/50"
                        : "text-zinc-500 cursor-not-allowed"
                  )}
                  disabled={!isAccessible && !isActive}
                >
                  <Icon className={cn("w-4 h-4", isActive ? "text-indigo-400" : isAccessible ? "text-zinc-400" : "text-zinc-600")} />
                  <div className="flex flex-col items-start">
                    <span>{step.name}</span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
        
        <div className="mt-auto p-4 border-t border-zinc-800 space-y-2">
          <button 
            onClick={() => setShowProjectList(true)}
            className="w-full flex items-center gap-2 px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800/50 rounded-lg transition-colors text-sm"
          >
            <FolderOpen className="w-4 h-4" />
            项目仓库
          </button>
          <button 
            onClick={createNewProject}
            className="w-full flex items-center gap-2 px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800/50 rounded-lg transition-colors text-sm"
          >
            <FilePlus className="w-4 h-4" />
            新建项目
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-zinc-950">
        {/* Header */}
        <header className="h-16 border-b border-zinc-800 flex items-center px-6 bg-zinc-900/30">
          <div className="flex items-center gap-2">
            <span className="text-zinc-400 text-sm">当前步骤：</span>
            <span className="px-2.5 py-1 rounded-md bg-zinc-800 text-zinc-200 text-sm font-medium border border-zinc-700">
              {STEPS.find(s => s.id === currentStep)?.name}
            </span>
            <span className="text-zinc-500 text-sm ml-2">
              {STEPS.find(s => s.id === currentStep)?.desc}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <button
              onClick={() => setShowJsonModal(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm transition-colors border border-white/5"
            >
              <FileText className="w-4 h-4" />
              导出 JSON
            </button>
          </div>
        </header>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-4xl mx-auto">
            
            {/* Step 1: 全局设定 */}
            {currentStep === 1 && (
              <div className="space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700 pb-12">
                <div className="relative">
                  <div className="absolute -top-10 -left-10 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
                  <h2 className="text-3xl font-light tracking-tight text-white mb-3">全局设定</h2>
                  <p className="text-zinc-400 text-sm font-light tracking-wide">配置您的漫剧项目基础信息，这将影响后续的所有生成内容与视觉呈现。</p>
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                  {/* 项目名称 */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-1 h-4 bg-indigo-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                      <label className="text-sm font-medium text-zinc-200 tracking-wide">项目名称</label>
                    </div>
                    <input 
                      type="text" 
                      value={settings.projectName}
                      onChange={e => setSettings({...settings, projectName: e.target.value})}
                      placeholder="输入项目名称，例如：霸道总裁爱上我"
                      className="w-full bg-zinc-900/40 border border-white/10 rounded-xl px-5 py-3.5 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 focus:bg-zinc-900/80 transition-all duration-300 shadow-inner"
                    />
                  </div>

                  {/* 画面比例 */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-1 h-4 bg-indigo-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                      <label className="text-sm font-medium text-zinc-200 tracking-wide">画面比例</label>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {['16:9', '9:16', '1:1', '4:3', '3:4'].map(ratio => (
                        <button
                          key={ratio}
                          onClick={() => setSettings({...settings, aspectRatio: ratio})}
                          className={cn(
                            "px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 border",
                            settings.aspectRatio === ratio
                              ? "bg-indigo-500/20 border-indigo-500/50 text-indigo-300 shadow-[0_0_15px_rgba(99,102,241,0.2)]"
                              : "bg-zinc-900/40 border-white/5 text-zinc-400 hover:text-zinc-200 hover:border-white/10 hover:bg-zinc-800/50"
                          )}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 画面风格 */}
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-1 h-4 bg-indigo-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                      <label className="text-sm font-medium text-zinc-200 tracking-wide">画面风格</label>
                    </div>
                    <input 
                      type="text" 
                      value={settings.visualStyle}
                      onChange={e => setSettings({...settings, visualStyle: e.target.value})}
                      placeholder="自定义风格..."
                      className="w-64 bg-zinc-900/40 border border-white/10 rounded-full px-4 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-all duration-300"
                    />
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {VISUAL_STYLES.map(style => (
                      <div key={style.name} className="relative group">
                        <button
                          onClick={() => setSettings({...settings, visualStyle: style.name})}
                          className={cn(
                            "w-full text-left rounded-2xl border transition-all duration-500 overflow-hidden h-36 relative block",
                            settings.visualStyle === style.name
                              ? "border-indigo-500 shadow-[0_0_30px_rgba(99,102,241,0.4)] scale-[1.02] ring-2 ring-indigo-500"
                              : "border-white/10 hover:border-white/30 hover:scale-[1.01]"
                          )}
                        >
                          <img src={style.image} alt={style.name} className={cn(
                            "absolute inset-0 w-full h-full object-cover transition-all duration-500",
                            settings.visualStyle === style.name ? "opacity-100" : "opacity-60 group-hover:opacity-80"
                          )} referrerPolicy="no-referrer" />
                          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-900/40 to-transparent" />
                          {settings.visualStyle === style.name && (
                            <div className="absolute inset-0 bg-indigo-500/10 mix-blend-overlay" />
                          )}
                          <div className="absolute bottom-0 left-0 right-0 p-3 z-10">
                            <div className={cn(
                              "font-medium text-sm mb-1 transition-colors duration-300 drop-shadow-md",
                              settings.visualStyle === style.name ? "text-indigo-300" : "text-zinc-100 group-hover:text-white"
                            )}>{style.name}</div>
                            <div className="text-[10px] text-zinc-300 leading-relaxed line-clamp-2 drop-shadow-md">{style.desc}</div>
                          </div>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImage(style.image);
                          }}
                          className={cn(
                            "absolute top-2 right-2 p-1.5 bg-black/50 hover:bg-black/80 text-white rounded-lg transition-opacity duration-300 z-20 backdrop-blur-sm",
                            settings.visualStyle === style.name ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                          )}
                          title="查看大图"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 导演风格 */}
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-1 h-4 bg-indigo-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                      <label className="text-sm font-medium text-zinc-200 tracking-wide">导演风格 <span className="text-zinc-500 font-normal ml-1">(运镜与镜头语言)</span></label>
                    </div>
                    <input 
                      type="text" 
                      value={settings.directorStyle}
                      onChange={e => setSettings({...settings, directorStyle: e.target.value})}
                      placeholder="自定义风格..."
                      className="w-64 bg-zinc-900/40 border border-white/10 rounded-full px-4 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-all duration-300"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {DIRECTOR_STYLES.map(style => (
                      <button
                        key={style.name}
                        onClick={() => setSettings({...settings, directorStyle: style.name})}
                        className={cn(
                          "group relative flex items-center gap-4 text-left p-4 rounded-2xl border transition-all duration-500 overflow-hidden",
                          settings.directorStyle === style.name
                            ? "bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border-indigo-500/50 shadow-[0_0_30px_rgba(99,102,241,0.15)] scale-[1.02]"
                            : "bg-zinc-900/30 border-white/5 hover:border-white/10 hover:bg-zinc-800/40 hover:scale-[1.01]"
                        )}
                      >
                        {settings.directorStyle === style.name && (
                          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 to-transparent opacity-30 pointer-events-none" />
                        )}
                        <div className="relative z-10 flex-shrink-0">
                          <img src={style.image} alt={style.name} className="w-14 h-14 rounded-full object-cover border-2 border-zinc-800 group-hover:border-indigo-500/50 transition-colors" referrerPolicy="no-referrer" />
                        </div>
                        <div className="relative z-10 flex-1 min-w-0">
                          <div className={cn(
                            "font-medium text-base mb-1 transition-colors duration-300 truncate",
                            settings.directorStyle === style.name ? "text-indigo-300" : "text-zinc-200 group-hover:text-white"
                          )}>{style.name}</div>
                          <div className="text-xs text-zinc-500 leading-relaxed line-clamp-2">{style.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 第三方 API 接口测试 */}
                <div className="space-y-6 p-8 bg-zinc-900/30 rounded-3xl border border-white/5 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                        <Globe className="w-5 h-5 text-indigo-400" />
                      </div>
                      <div>
                        <h3 className="text-xl font-medium text-white">自定义模型接口 (API)</h3>
                        <p className="text-zinc-500 text-sm mt-0.5">配置第三方大语言模型与生图模型，扩展创作能力。</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* LLM 配置 */}
                    <div className="space-y-5 p-6 bg-zinc-950/40 rounded-2xl border border-white/5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-400" />
                          <span className="text-sm font-medium text-zinc-200">大语言模型 (LLM)</span>
                        </div>
                        <button 
                          onClick={() => setGlobalApiSettings({...globalApiSettings, useCustomLlm: !globalApiSettings.useCustomLlm})}
                          className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all",
                            globalApiSettings.useCustomLlm ? "bg-indigo-500 text-white" : "bg-zinc-800 text-zinc-500"
                          )}
                        >
                          {globalApiSettings.useCustomLlm ? '已启用' : '已禁用'}
                        </button>
                      </div>
                      
                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-500 uppercase font-bold ml-1">API 接口地址</label>
                          <input 
                            type="text" 
                            value={globalApiSettings.customLlmEndpoint}
                            onChange={e => setGlobalApiSettings({...globalApiSettings, customLlmEndpoint: e.target.value})}
                            placeholder="例如: https://api.openai.com/v1/chat/completions"
                            className="w-full bg-zinc-900/60 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500/50 transition-all"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-zinc-500 uppercase font-bold ml-1">API Key</label>
                            <input 
                              type="password" 
                              value={globalApiSettings.customLlmKey}
                              onChange={e => setGlobalApiSettings({...globalApiSettings, customLlmKey: e.target.value})}
                              placeholder="sk-..."
                              className="w-full bg-zinc-900/60 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500/50 transition-all"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                              <label className="text-[10px] text-zinc-500 uppercase font-bold ml-1">模型名称</label>
                              <button 
                                onClick={handleFetchLlmModels}
                                disabled={isLoadingLlmModels || !globalApiSettings.customLlmEndpoint || !globalApiSettings.customLlmKey}
                                className="text-[10px] text-indigo-400 hover:text-indigo-300 disabled:opacity-50 disabled:hover:text-indigo-400 flex items-center gap-1 transition-colors"
                                title="从接口获取可用模型列表"
                              >
                                {isLoadingLlmModels ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                                获取列表
                              </button>
                            </div>
                            <div className="relative">
                              <input 
                                type="text" 
                                value={globalApiSettings.customLlmModel}
                                onChange={e => setGlobalApiSettings({...globalApiSettings, customLlmModel: e.target.value})}
                                onFocus={() => setShowLlmDropdown(true)}
                                onBlur={() => setTimeout(() => setShowLlmDropdown(false), 200)}
                                placeholder="gpt-4o"
                                className="w-full bg-zinc-900/60 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500/50 transition-all"
                              />
                              {showLlmDropdown && llmModels.length > 0 && (
                                <div className="absolute z-50 w-full mt-1 bg-zinc-800 border border-white/10 rounded-xl shadow-xl max-h-60 overflow-y-auto">
                                  {llmModels.filter(m => m.toLowerCase().includes((globalApiSettings.customLlmModel || '').toLowerCase())).map(m => (
                                    <div 
                                      key={m} 
                                      className="px-4 py-2 text-sm text-zinc-300 hover:bg-indigo-500/20 hover:text-indigo-300 cursor-pointer transition-colors"
                                      onClick={() => {
                                        setGlobalApiSettings({...globalApiSettings, customLlmModel: m});
                                        setShowLlmDropdown(false);
                                      }}
                                    >
                                      {m}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Image 配置 */}
                    <div className="space-y-5 p-6 bg-zinc-950/40 rounded-2xl border border-white/5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-emerald-400" />
                          <span className="text-sm font-medium text-zinc-200">生图模型 (Image)</span>
                        </div>
                        <button 
                          onClick={() => setGlobalApiSettings({...globalApiSettings, useCustomImage: !globalApiSettings.useCustomImage})}
                          className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all",
                            globalApiSettings.useCustomImage ? "bg-emerald-500 text-white" : "bg-zinc-800 text-zinc-500"
                          )}
                        >
                          {globalApiSettings.useCustomImage ? '已启用' : '已禁用'}
                        </button>
                      </div>
                      
                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-500 uppercase font-bold ml-1">API 接口地址</label>
                          <input 
                            type="text" 
                            value={globalApiSettings.customImageEndpoint}
                            onChange={e => setGlobalApiSettings({...globalApiSettings, customImageEndpoint: e.target.value})}
                            placeholder="例如: https://api.openai.com/v1/images/generations"
                            className="w-full bg-zinc-900/60 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/50 transition-all"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-zinc-500 uppercase font-bold ml-1">API Key</label>
                            <input 
                              type="password" 
                              value={globalApiSettings.customImageKey}
                              onChange={e => setGlobalApiSettings({...globalApiSettings, customImageKey: e.target.value})}
                              placeholder="sk-..."
                              className="w-full bg-zinc-900/60 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/50 transition-all"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                              <label className="text-[10px] text-zinc-500 uppercase font-bold ml-1">模型名称</label>
                              <button 
                                onClick={handleFetchImageModels}
                                disabled={isLoadingImageModels || !globalApiSettings.customImageEndpoint || !globalApiSettings.customImageKey}
                                className="text-[10px] text-emerald-400 hover:text-emerald-300 disabled:opacity-50 disabled:hover:text-emerald-400 flex items-center gap-1 transition-colors"
                                title="从接口获取可用模型列表"
                              >
                                {isLoadingImageModels ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                                获取列表
                              </button>
                            </div>
                            <div className="relative">
                              <input 
                                type="text" 
                                value={globalApiSettings.customImageModel}
                                onChange={e => setGlobalApiSettings({...globalApiSettings, customImageModel: e.target.value})}
                                onFocus={() => setShowImageDropdown(true)}
                                onBlur={() => setTimeout(() => setShowImageDropdown(false), 200)}
                                placeholder="flux-1-dev"
                                className="w-full bg-zinc-900/60 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/50 transition-all"
                              />
                              {showImageDropdown && imageModels.length > 0 && (
                                <div className="absolute z-50 w-full mt-1 bg-zinc-800 border border-white/10 rounded-xl shadow-xl max-h-60 overflow-y-auto">
                                  {imageModels.filter(m => m.toLowerCase().includes((globalApiSettings.customImageModel || '').toLowerCase())).map(m => (
                                    <div 
                                      key={m} 
                                      className="px-4 py-2 text-sm text-zinc-300 hover:bg-emerald-500/20 hover:text-emerald-300 cursor-pointer transition-colors"
                                      onClick={() => {
                                        setGlobalApiSettings({...globalApiSettings, customImageModel: m});
                                        setShowImageDropdown(false);
                                      }}
                                    >
                                      {m}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-center pt-2">
                    <button
                      onClick={async () => {
                        try {
                          showToast('正在通过代理测试接口...');
                          const data = await callThirdPartyApi('https://jsonplaceholder.typicode.com/todos/1');
                          showToast(`连接成功: ${data.title.substring(0, 20)}...`);
                        } catch (error: any) {
                          showToast(`连接失败: ${error.message}`);
                        }
                      }}
                      className="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs transition-all border border-white/5 flex items-center gap-2"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      测试代理连通性
                    </button>
                  </div>
                </div>

                <div className="pt-8 flex justify-end border-t border-white/5">
                  <button 
                    onClick={() => setCurrentStep(2)}
                    disabled={!(settings.projectName || '').trim()}
                    className="group relative flex items-center gap-2 px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white rounded-xl font-medium transition-all duration-300 overflow-hidden shadow-[0_0_20px_rgba(99,102,241,0.2)] hover:shadow-[0_0_30px_rgba(99,102,241,0.4)] disabled:shadow-none"
                  >
                    <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
                    <span className="relative z-10">下一步：提示词模版</span>
                    <ChevronRight className="w-4 h-4 relative z-10 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: 提示词模版 */}
            {currentStep === 2 && (
              <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 h-full flex flex-col">
                <div className="flex justify-between items-center bg-zinc-900/50 p-6 rounded-2xl border border-white/5 flex-shrink-0">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                      <FileCode className="w-6 h-6 text-indigo-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-light text-white">提示词模版</h2>
                      <p className="text-zinc-500 text-sm mt-1">自定义 AI 在各个环节使用的提示词，以获得更符合您期望的生成结果。</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setCurrentStep(1)}
                      className="px-4 py-2 text-zinc-400 hover:text-zinc-200 font-medium transition-colors text-sm"
                    >
                      返回上一步
                    </button>
                    <button 
                      onClick={() => {
                        confirmAction('确定要恢复所有模版到默认状态吗？此操作不可逆。', () => {
                          setActiveTemplateIds({
                            reasoning: DEFAULT_TEMPLATES.reasoning.id,
                            roleExtraction: DEFAULT_TEMPLATES.roleExtraction.id,
                            sceneExtraction: DEFAULT_TEMPLATES.sceneExtraction.id,
                            propExtraction: DEFAULT_TEMPLATES.propExtraction.id,
                            storyboard: DEFAULT_TEMPLATES.storyboard.id,
                            scriptAdaptation: DEFAULT_TEMPLATES.scriptAdaptation.id,
                          });
                          showToast('已恢复默认模版');
                        });
                      }}
                      className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg font-medium text-sm transition-colors border border-white/5"
                    >
                      <RefreshCw className="w-4 h-4" />
                      恢复默认
                    </button>
                    <button 
                      onClick={() => setCurrentStep(3)}
                      className="flex items-center gap-2 px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium transition-colors"
                    >
                      下一步：剧本输入
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-4 flex-1 min-h-0">
                  {/* Category Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(DEFAULT_TEMPLATES) as TemplateType[]).map((category) => {
                      const isSelected = selectedCategory === category;
                      return (
                        <button
                          key={category}
                          onClick={() => {
                            setSelectedCategory(category);
                            // Auto-select the active template for this category when switching
                            setEditingTemplateId(activeTemplateIds[category]);
                          }}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 border",
                            isSelected 
                              ? "bg-indigo-600 border-indigo-500 text-white shadow-[0_2px_0_rgb(67,56,202)] translate-y-[-1px]" 
                              : "bg-zinc-900/50 border-white/5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 shadow-none translate-y-0"
                          )}
                        >
                          {DEFAULT_TEMPLATES[category].name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-6 flex-1 min-h-0">
                    {/* Template Selection Sidebar */}
                    <div className="w-64 flex-shrink-0 flex flex-col bg-zinc-900/30 border border-white/5 rounded-2xl overflow-hidden">
                      <div className="p-3 border-b border-white/5 bg-zinc-900/50 flex justify-between items-center">
                        <span className="text-sm font-medium text-zinc-300">保存的模版</span>
                        <button
                          onClick={() => {
                            if (!selectedCategory) return;
                            const id = 'custom-' + Date.now();
                            setUserTemplates([...userTemplates, { id, categoryId: selectedCategory, name: '新模版', content: DEFAULT_TEMPLATES[selectedCategory].content }]);
                            setEditingTemplateId(id);
                          }}
                          className="p-1.5 rounded-lg bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 transition-colors border border-indigo-500/20"
                          title="新建模版"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                        {selectedCategory && (() => {
                          const category = selectedCategory;
                          const defaultTemplate = DEFAULT_TEMPLATES[category];
                          const categoryUserTemplates = userTemplates.filter(t => t.categoryId === category);
                          
                          return (
                            <>
                              {/* Default Template */}
                              <button
                                onClick={() => {
                                  setEditingTemplateId(defaultTemplate.id);
                                }}
                                className={cn(
                                  "w-full text-left px-3 py-2.5 rounded-lg transition-all duration-200 border text-sm",
                                  editingTemplateId === defaultTemplate.id 
                                    ? "bg-zinc-800 border-zinc-700 text-white" 
                                    : "bg-transparent border-transparent text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200",
                                  activeTemplateIds[category] === defaultTemplate.id && editingTemplateId !== defaultTemplate.id && "border-indigo-500/30 text-indigo-300"
                                )}
                              >
                                <div className="flex justify-between items-center">
                                  <span>系统默认</span>
                                  {activeTemplateIds[category] === defaultTemplate.id && <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded">生效中</span>}
                                </div>
                              </button>

                              {/* User Templates */}
                              {categoryUserTemplates.map(template => (
                                <button
                                  key={template.id}
                                  onClick={() => {
                                    setEditingTemplateId(template.id);
                                  }}
                                  className={cn(
                                    "w-full text-left px-3 py-2.5 rounded-lg transition-all duration-200 border text-sm group",
                                    editingTemplateId === template.id 
                                      ? "bg-zinc-800 border-zinc-700 text-white" 
                                      : "bg-transparent border-transparent text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200",
                                    activeTemplateIds[category] === template.id && editingTemplateId !== template.id && "border-indigo-500/30 text-indigo-300"
                                  )}
                                >
                                  <div className="flex justify-between items-center">
                                    <span className="truncate pr-2">{template.name}</span>
                                    <div className="flex items-center gap-1">
                                      {activeTemplateIds[category] === template.id && <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded">生效中</span>}
                                      <div 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          confirmAction('确定要删除此模版吗？', () => {
                                            setUserTemplates(userTemplates.filter(t => t.id !== template.id));
                                            if (activeTemplateIds[category] === template.id) {
                                              setActiveTemplateIds(prev => ({ ...prev, [category]: defaultTemplate.id }));
                                            }
                                            if (editingTemplateId === template.id) {
                                              setEditingTemplateId(defaultTemplate.id);
                                            }
                                          });
                                        }}
                                        className={cn(
                                          "opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-red-500/20",
                                          editingTemplateId === template.id ? "text-zinc-400 hover:text-red-400" : "text-zinc-500 hover:text-red-400"
                                        )}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </div>
                                    </div>
                                  </div>
                                </button>
                              ))}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Template Editor */}
                    <div className="flex-1 flex flex-col bg-zinc-900/30 border border-white/5 rounded-2xl overflow-hidden min-h-[600px]">
                    {(() => {
                      let isDefault = false;
                      let editingCategory: TemplateType = 'scriptAdaptation';
                      let currentName = '';
                      let currentContent = '';

                      const defaultMatch = (Object.keys(DEFAULT_TEMPLATES) as TemplateType[]).find(k => DEFAULT_TEMPLATES[k].id === editingTemplateId);
                      if (defaultMatch) {
                        isDefault = true;
                        editingCategory = defaultMatch;
                        currentName = DEFAULT_TEMPLATES[defaultMatch].name + ' (系统默认)';
                        currentContent = DEFAULT_TEMPLATES[defaultMatch].content;
                      } else {
                        const userMatch = userTemplates.find(t => t.id === editingTemplateId);
                        if (userMatch) {
                          editingCategory = userMatch.categoryId;
                          currentName = userMatch.name;
                          currentContent = userMatch.content;
                        }
                      }

                      return (
                        <>
                          <div className="p-4 border-b border-white/5 bg-zinc-900/50 flex justify-between items-center">
                            {isDefault ? (
                              <h3 className="font-medium text-zinc-200 flex items-center gap-2">
                                <FileCode className="w-4 h-4 text-zinc-500" />
                                {currentName}
                              </h3>
                            ) : (
                              <div className="flex items-center gap-2 flex-1 mr-4">
                                <Wand2 className="w-4 h-4 text-indigo-400" />
                                <input 
                                  type="text" 
                                  value={currentName}
                                  onChange={(e) => {
                                    setUserTemplates(userTemplates.map(t => t.id === editingTemplateId ? { ...t, name: e.target.value } : t));
                                  }}
                                  className="bg-zinc-800/50 border border-white/10 rounded px-2 py-1 text-zinc-200 font-medium focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all w-full max-w-xs"
                                  placeholder="输入模版名称..."
                                />
                              </div>
                            )}
                            <div className="flex items-center gap-2">
                              {activeTemplateIds[editingCategory] !== editingTemplateId && (
                                <button
                                  onClick={() => setActiveTemplateIds(prev => ({ ...prev, [editingCategory]: editingTemplateId }))}
                                  className="text-xs px-3 py-1.5 rounded-lg bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 transition-colors border border-indigo-500/20"
                                >
                                  设为生效
                                </button>
                              )}
                            </div>
                          </div>
                          
                          <div className="flex-1 flex flex-col min-h-0">
                            <div className="p-3 bg-indigo-500/10 border-b border-white/5 text-xs font-medium text-indigo-300 flex justify-between items-center">
                              <span>模版内容 (JSON或纯文本)</span>
                              {isDefault && <span className="bg-zinc-500/20 text-zinc-400 px-2 py-0.5 rounded text-[10px]">不可修改</span>}
                            </div>
                            <textarea
                              readOnly={isDefault}
                              value={currentContent}
                              onChange={(e) => {
                                if (!isDefault) {
                                  setUserTemplates(userTemplates.map(t => t.id === editingTemplateId ? { ...t, content: e.target.value } : t));
                                }
                              }}
                              className={cn(
                                "flex-1 w-full bg-transparent p-6 text-sm font-mono resize-none focus:outline-none leading-relaxed transition-colors custom-scrollbar",
                                isDefault ? "text-zinc-500" : "text-zinc-300 focus:bg-zinc-800/20"
                              )}
                              placeholder="在此输入提示词模版内容..."
                            />
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: 剧本输入 */}
            {currentStep === 3 && (
              <div className="space-y-6 h-full flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div>
                  <h2 className="text-2xl font-semibold mb-2">剧本输入</h2>
                  <p className="text-zinc-400 text-sm">粘贴您的网文、小说或大纲，AI将自动提取角色、场景和道具资产。</p>
                </div>
                
                <textarea
                  value={scriptContent}
                  onChange={(e) => setScriptContent(e.target.value)}
                  placeholder="在此粘贴您的网文内容..."
                  className="w-full h-96 bg-zinc-900 border border-zinc-800 rounded-xl p-6 text-zinc-300 resize-none focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all leading-relaxed"
                />

                <div className="flex justify-between items-center">
                  <button 
                    onClick={() => setCurrentStep(2)}
                    className="px-6 py-2.5 text-zinc-400 hover:text-zinc-200 font-medium transition-colors"
                  >
                    返回上一步
                  </button>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={handleAdaptScript}
                      disabled={isAdaptingScript || !scriptContent.trim()}
                      className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 text-zinc-300 rounded-lg font-medium transition-colors border border-white/5"
                    >
                      {isAdaptingScript ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                      剧本改编
                    </button>
                    {lastExtractedScript && scriptContent === lastExtractedScript ? (
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => {
                            confirmAction('重新提取将覆盖当前已提取的资产，确定要继续吗？', () => {
                              handleExtractAssets();
                            });
                          }}
                          disabled={isExtracting}
                          className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 text-zinc-300 rounded-lg font-medium transition-colors border border-white/5"
                        >
                          {isExtracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                          重新提取资产
                        </button>
                        <button 
                          onClick={() => setCurrentStep(4)}
                          className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium transition-colors"
                        >
                          下一步：角色场景
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={handleExtractAssets}
                        disabled={isExtracting || !scriptContent.trim()}
                        className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white rounded-lg font-medium transition-colors"
                      >
                        {isExtracting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            正在提取资产...
                          </>
                        ) : (
                          <>
                            提取资产
                            <ChevronRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: 角色场景 */}
            {currentStep === 4 && (
              <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
                <div className="flex justify-between items-center bg-zinc-900/50 p-6 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                      <Users className="w-6 h-6 text-indigo-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-light text-white">角色场景资产</h2>
                      <p className="text-zinc-500 text-sm mt-1">AI 已根据剧本提取核心资产，您可以进行自定义修改或生成参考图。</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setCurrentStep(3)}
                      className="px-4 py-2 text-zinc-400 hover:text-zinc-200 font-medium transition-colors text-sm"
                    >
                      返回上一步
                    </button>
                    <button 
                      onClick={() => {
                        confirmAction('重新提取将覆盖当前已提取的资产，确定要继续吗？', () => {
                          handleExtractAssets();
                        });
                      }}
                      disabled={isExtracting}
                      className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 text-zinc-300 rounded-xl font-medium text-sm transition-all border border-white/5"
                    >
                      {isExtracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                      重新提取资产
                    </button>
                    {storyboardContent && (
                      <button 
                        onClick={() => {
                          confirmAction('重新生成将覆盖当前的分镜脚本，确定要继续吗？', () => {
                            handleGenerateStoryboard();
                          });
                        }}
                        disabled={isGeneratingStoryboard}
                        className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 text-zinc-300 rounded-xl font-medium text-sm transition-all border border-white/5"
                      >
                        {isGeneratingStoryboard ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                        重新生成分镜
                      </button>
                    )}
                    <button 
                      onClick={() => storyboardContent ? setCurrentStep(5) : handleGenerateStoryboard()}
                      disabled={isGeneratingStoryboard}
                      className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-indigo-500/20"
                    >
                      {isGeneratingStoryboard ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          {storyboardContent ? '查看分镜脚本' : '生成分镜脚本'}
                          <ChevronRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {['roles', 'scenes', 'props'].map((type) => {
                  const items = assets[type as keyof typeof assets] || [];
                  const title = type === 'roles' ? '核心角色' : type === 'scenes' ? '关键场景' : '重要道具';
                  const icon = type === 'roles' ? <Users className="w-4 h-4" /> : type === 'scenes' ? <ImageIcon className="w-4 h-4" /> : <Wand2 className="w-4 h-4" />;
                  
                  return (
                    <div key={type} className="space-y-6">
                      <div className="flex items-center justify-between border-b border-white/5 pb-3">
                        <div className="flex items-center gap-3">
                          <div className="text-indigo-400">{icon}</div>
                          <h3 className="text-lg font-medium text-zinc-200">{title}</h3>
                          <span className="text-xs bg-zinc-800 text-zinc-500 px-2 py-0.5 rounded-full">{items.length}</span>
                        </div>
                        <button 
                          onClick={() => handleAddAsset(type as any)}
                          className="text-xs flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 rounded-lg border border-white/5 transition-all"
                        >
                          <X className="w-3 h-3 rotate-45" />
                          添加{title.slice(2)}
                        </button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {items.map((item, idx) => {
                          const key = `${type}-${idx}-${item.name}`;
                          const imageUrl = assetImages[key];
                          const isGenerating = isGeneratingImage[key];

                          return (
                            <div key={idx} className="group bg-zinc-900/30 border border-white/5 rounded-2xl p-5 flex gap-5 hover:border-white/10 hover:bg-zinc-900/50 transition-all relative">
                              <div className="flex-1 space-y-3">
                                <div className="flex items-center justify-between">
                                  <h4 className="font-semibold text-indigo-300 text-lg">{item.name}</h4>
                                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button 
                                      onClick={() => handleSaveToRepository(type, item, imageUrl)}
                                      className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-indigo-400 transition-colors"
                                      title="保存到仓库"
                                    >
                                      <Save className="w-4 h-4" />
                                    </button>
                                    <button 
                                      onClick={() => setEditingAsset({type, index: idx, data: item})}
                                      className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-300 transition-colors"
                                      title="编辑"
                                    >
                                      <Wand2 className="w-4 h-4" />
                                    </button>
                                    <button 
                                      onClick={() => handleDeleteAsset(type, idx)}
                                      className="p-1.5 hover:bg-red-500/10 rounded-lg text-zinc-500 hover:text-red-400 transition-colors"
                                      title="删除"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                                <p className="text-sm text-zinc-400 leading-relaxed line-clamp-3">{item.description}</p>
                                {type === 'roles' && (
                                  <div className="flex flex-wrap gap-1.5 mt-2">
                                    {[
                                      { key: 'gender', label: '性别' },
                                      { key: 'height', label: '身高' },
                                      { key: 'bodyType', label: '体型' },
                                      { key: 'faceShape', label: '脸型' },
                                      { key: 'hairStyle', label: '发型' },
                                      { key: 'hairColor', label: '发色' },
                                      { key: 'skinColor', label: '肤色' },
                                      { key: 'clothing', label: '服装' },
                                      { key: 'features', label: '特征' }
                                    ].map(field => {
                                      if (item[field.key]) {
                                        return (
                                          <span key={field.key} className="px-2 py-0.5 bg-zinc-800 text-zinc-300 text-[10px] rounded-md border border-white/5">
                                            {field.label}: {item[field.key]}
                                          </span>
                                        );
                                      }
                                      return null;
                                    })}
                                  </div>
                                )}
                                
                                {item.referenceImage && (
                                  <div className="flex items-center gap-2 mt-2">
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider">参考图:</span>
                                    <div className="relative group/ref">
                                      <img src={item.referenceImage} className="w-8 h-8 rounded border border-white/10 object-cover" referrerPolicy="no-referrer" />
                                      <button 
                                        onClick={() => {
                                          setAssets(prev => {
                                            const newItems = [...(prev[type as keyof typeof assets] || [])];
                                            const { referenceImage, ...rest } = newItems[idx];
                                            newItems[idx] = rest;
                                            return { ...prev, [type]: newItems };
                                          });
                                        }}
                                        className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover/ref:opacity-100 transition-opacity"
                                      >
                                        <X className="w-2 h-2" />
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                              
                              <div className="w-36 flex flex-col gap-3 border-l border-white/5 pl-5">
                                <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-zinc-800/50 border border-white/5 group/img">
                                  {imageUrl ? (
                                    <>
                                      <img src={imageUrl} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                      <button 
                                        onClick={() => setPreviewImage(imageUrl)}
                                        className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-lg opacity-0 group-hover/img:opacity-100 transition-opacity backdrop-blur-sm"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600 gap-2">
                                      <ImageIcon className="w-6 h-6" />
                                      <span className="text-[10px]">未生成</span>
                                    </div>
                                  )}
                                  {isGenerating && (
                                    <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center">
                                      <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
                                    </div>
                                  )}
                                </div>
                                
                                <div className="flex flex-col gap-2">
                                  <button
                                    onClick={() => handleGenerateImage(type, item, idx)}
                                    disabled={isGenerating}
                                    className="w-full py-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 border border-indigo-500/20"
                                  >
                                    {isGenerating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                                    {imageUrl ? '重新生成' : '生成资产图'}
                                  </button>
                                  
                                  <label className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-xs font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 border border-white/5 cursor-pointer">
                                    <ImageIcon className="w-3 h-3" />
                                    上传参考图
                                    <input 
                                      type="file" 
                                      className="hidden" 
                                      accept="image/*"
                                      onChange={(e) => handleFileUpload(e, type, idx)}
                                    />
                                  </label>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Step 5: 分镜脚本 */}
            {currentStep === 5 && (
              <div className="space-y-6 h-full flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex justify-between items-center bg-zinc-900/50 p-6 rounded-2xl border border-white/5">
                  <div>
                    <h2 className="text-2xl font-light text-white">分镜脚本与提示词</h2>
                    <p className="text-zinc-500 text-sm mt-1">已为您生成可直接用于 Seedance 2.0 的分镜提示词。</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setCurrentStep(4)}
                      className="px-4 py-2 text-zinc-400 hover:text-zinc-200 font-medium transition-colors text-sm"
                    >
                      返回上一步
                    </button>
                    <button 
                      onClick={() => {
                        confirmAction('重新生成将覆盖当前的分镜脚本，确定要继续吗？', () => {
                          handleGenerateStoryboard();
                        });
                      }}
                      disabled={isGeneratingStoryboard}
                      className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 text-zinc-300 rounded-xl font-medium text-sm transition-all border border-white/5"
                    >
                      {isGeneratingStoryboard ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                      重新生成分镜
                    </button>
                  </div>
                </div>

                <div className="flex-1 bg-zinc-900/50 border border-zinc-800 rounded-xl p-8 overflow-y-auto min-h-[500px]">
                  {storyboardContent ? (
                    <div className="prose prose-invert prose-zinc max-w-none prose-headings:font-semibold prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg prose-p:leading-relaxed prose-pre:bg-zinc-950 prose-pre:border prose-pre:border-zinc-800 prose-blockquote:border-l-indigo-500 prose-blockquote:bg-indigo-500/5 prose-blockquote:py-2 prose-blockquote:px-4 prose-blockquote:rounded-r-lg">
                      <Markdown remarkPlugins={[remarkGfm]}>{storyboardContent}</Markdown>
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-4">
                      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                      <p className="text-sm">正在为您生成高质量分镜提示词，请稍候...</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 6: 资产仓库 */}
            {currentStep === 6 && (
              <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
                <div className="flex justify-between items-center bg-zinc-900/50 p-6 rounded-2xl border border-white/5">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                      <Archive className="w-6 h-6 text-indigo-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-light text-white">资产仓库</h2>
                      <p className="text-zinc-500 text-sm mt-1">管理您跨项目保存的通用角色、场景和道具资产。</p>
                    </div>
                  </div>
                </div>

                {['roles', 'scenes', 'props'].map((type) => {
                  const items = repository[type as keyof typeof repository] || [];
                  const title = type === 'roles' ? '角色仓库' : type === 'scenes' ? '场景仓库' : '道具仓库';
                  const icon = type === 'roles' ? <Users className="w-4 h-4" /> : type === 'scenes' ? <ImageIcon className="w-4 h-4" /> : <Wand2 className="w-4 h-4" />;
                  
                  return (
                    <div key={type} className="space-y-6">
                      <div className="flex items-center justify-between border-b border-white/5 pb-3">
                        <div className="flex items-center gap-3">
                          <div className="text-indigo-400">{icon}</div>
                          <h3 className="text-lg font-medium text-zinc-200">{title}</h3>
                          <span className="text-xs bg-zinc-800 text-zinc-500 px-2 py-0.5 rounded-full">{items.length}</span>
                        </div>
                      </div>
                      
                      {items.length === 0 ? (
                        <div className="text-center py-10 text-zinc-500 text-sm bg-zinc-900/20 rounded-2xl border border-white/5 border-dashed">
                          暂无保存的{title.slice(0, 2)}资产
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {items.map((item, idx) => (
                            <div key={idx} className="group bg-zinc-900/30 border border-white/5 rounded-2xl p-5 flex gap-5 hover:border-white/10 hover:bg-zinc-900/50 transition-all relative">
                              <div className="flex-1 space-y-3">
                                <div className="flex items-center justify-between">
                                  <h4 className="font-semibold text-indigo-300 text-lg">{item.name}</h4>
                                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button 
                                      onClick={() => {
                                        setAssets(prev => {
                                          const newItems = [...(prev[type as keyof typeof assets] || [])];
                                          newItems.push(item);
                                          return { ...prev, [type]: newItems };
                                        });
                                        showToast(`已添加到当前项目的${title.slice(0, 2)}中`);
                                      }}
                                      className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-indigo-400 transition-colors"
                                      title="添加到当前项目"
                                    >
                                      <Plus className="w-4 h-4" />
                                    </button>
                                    <button 
                                      onClick={() => {
                                        confirmAction('确定要从仓库中删除此资产吗？', () => {
                                          setRepository(prev => {
                                            const newItems = [...(prev[type as keyof typeof repository] || [])];
                                            newItems.splice(idx, 1);
                                            return { ...prev, [type]: newItems };
                                          });
                                        });
                                      }}
                                      className="p-1.5 hover:bg-red-500/10 rounded-lg text-zinc-500 hover:text-red-400 transition-colors"
                                      title="删除"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                                <p className="text-sm text-zinc-400 leading-relaxed line-clamp-3">{item.description}</p>
                              </div>
                              <div className="w-24 h-24 rounded-xl overflow-hidden bg-zinc-800/50 flex-shrink-0 border border-white/5 relative group/img">
                                {item.referenceImage ? (
                                  <img src={item.referenceImage} alt={item.name} className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-zinc-600">
                                    <ImageIcon className="w-8 h-8 opacity-50" />
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        </div>
      </div>
      {/* Image Preview Modal */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
          onClick={() => setPreviewImage(null)}
        >
          <button 
            className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
            onClick={() => setPreviewImage(null)}
          >
            <X className="w-6 h-6" />
          </button>
          <img 
            src={previewImage} 
            alt="Preview" 
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}

      {/* Edit Asset Modal */}
      {editingAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <h3 className="text-xl font-medium text-white">编辑{editingAsset.type === 'roles' ? '角色' : editingAsset.type === 'scenes' ? '场景' : '道具'}</h3>
              <button onClick={() => setEditingAsset(null)} className="text-zinc-500 hover:text-white transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">名称</label>
                <input 
                  type="text" 
                  value={editingAsset.data.name}
                  onChange={e => setEditingAsset({...editingAsset, data: {...editingAsset.data, name: e.target.value}})}
                  className="w-full bg-zinc-950 border border-white/10 rounded-xl px-4 py-2.5 text-zinc-100 focus:outline-none focus:border-indigo-500 transition-all"
                />
              </div>

              {editingAsset.type === 'roles' && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {[
                    { key: 'gender', label: '性别' },
                    { key: 'height', label: '身高' },
                    { key: 'bodyType', label: '体型' },
                    { key: 'faceShape', label: '脸型' },
                    { key: 'hairStyle', label: '发型' },
                    { key: 'hairColor', label: '发色' },
                    { key: 'skinColor', label: '肤色' },
                    { key: 'clothing', label: '服装' },
                    { key: 'features', label: '特征' },
                  ].map(field => (
                    <div key={field.key} className="space-y-1">
                      <label className="text-xs font-medium text-zinc-500">{field.label}</label>
                      <input 
                        type="text" 
                        value={editingAsset.data[field.key] || ''}
                        onChange={e => setEditingAsset({...editingAsset, data: {...editingAsset.data, [field.key]: e.target.value}})}
                        className="w-full bg-zinc-950/50 border border-white/5 rounded-lg px-3 py-1.5 text-sm text-zinc-200 focus:outline-none focus:border-indigo-500/50 transition-all"
                        placeholder={`输入${field.label}`}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">详细描述 (用于AI绘图)</label>
                <textarea 
                  value={editingAsset.data.description}
                  onChange={e => setEditingAsset({...editingAsset, data: {...editingAsset.data, description: e.target.value}})}
                  className="w-full h-32 bg-zinc-950 border border-white/10 rounded-xl px-4 py-2.5 text-zinc-100 focus:outline-none focus:border-indigo-500 transition-all resize-none"
                />
              </div>
            </div>
            <div className="p-6 bg-zinc-950/50 border-t border-white/5 flex justify-end gap-3">
              <button 
                onClick={() => setEditingAsset(null)}
                className="px-6 py-2 text-zinc-400 hover:text-zinc-200 font-medium transition-colors"
              >
                取消
              </button>
              <button 
                onClick={() => handleUpdateAsset(editingAsset.type, editingAsset.index, editingAsset.data)}
                className="px-8 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-indigo-500/20"
              >
                保存修改
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Project List Modal */}
      {showProjectList && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[80vh]">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FolderOpen className="w-6 h-6 text-indigo-400" />
                <h3 className="text-xl font-medium text-white">项目仓库</h3>
              </div>
              <button onClick={() => setShowProjectList(false)} className="text-zinc-500 hover:text-white transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              {projects.length === 0 ? (
                <div className="text-center py-12 text-zinc-500">
                  <Archive className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>暂无保存的项目</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[...projects].filter(Boolean).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map(project => (
                    <div 
                      key={project.id} 
                      onClick={() => loadProject(project)}
                      className={clsx(
                        "p-4 rounded-xl border transition-all cursor-pointer group relative",
                        project.id === projectId 
                          ? "bg-indigo-500/10 border-indigo-500/30" 
                          : "bg-zinc-950/50 border-white/5 hover:border-white/20 hover:bg-zinc-800"
                      )}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-medium text-zinc-200 truncate pr-8">{project.name}</h4>
                        {project.id === projectId && (
                          <span className="text-[10px] bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-full">当前</span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 mb-4 line-clamp-2">
                        {project.scriptContent || '无剧本内容'}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-zinc-600">
                        <span>{new Date(project.updatedAt).toLocaleString()}</span>
                        <span>{project.assets?.roles?.length || 0} 角色 · {project.assets?.scenes?.length || 0} 场景</span>
                      </div>
                      <button 
                        onClick={(e) => deleteProject(project.id, e)}
                        className="absolute top-4 right-4 p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                        title="删除项目"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-6 bg-zinc-950/50 border-t border-white/5 flex justify-between items-center">
              <span className="text-xs text-zinc-500">共 {projects.length} 个项目</span>
              <button 
                onClick={createNewProject}
                className="flex items-center gap-2 px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-indigo-500/20"
              >
                <FilePlus className="w-4 h-4" />
                新建项目
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6">
              <h3 className="text-lg font-medium text-white mb-2">确认操作</h3>
              <p className="text-zinc-400 text-sm">{confirmDialog.message}</p>
            </div>
            <div className="p-4 bg-zinc-950/50 border-t border-white/5 flex justify-end gap-3">
              <button 
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 text-zinc-400 hover:text-zinc-200 text-sm font-medium transition-colors"
              >
                取消
              </button>
              <button 
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog(null);
                }}
                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] animate-in slide-in-from-bottom-4 fade-in duration-300">
          <div className="bg-zinc-800 text-white px-6 py-3 rounded-full shadow-2xl border border-white/10 text-sm font-medium flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            {toastMessage}
          </div>
        </div>
      )}

      {/* JSON Modal */}
      {showJsonModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[80vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/50">
              <h3 className="text-lg font-medium text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-400" />
                项目数据 (JSON)
              </h3>
              <button onClick={() => setShowJsonModal(false)} className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-zinc-950">
              <pre className="text-xs text-zinc-300 font-mono whitespace-pre-wrap break-all">
                {JSON.stringify({
                  scriptContent,
                  assets,
                  storyboardContent
                }, null, 2)}
              </pre>
            </div>
            <div className="p-4 border-t border-zinc-800 bg-zinc-900/50 flex justify-end gap-3">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify({ scriptContent, assets, storyboardContent }, null, 2));
                  showToast('已复制到剪贴板');
                }}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-sm font-medium transition-colors"
              >
                复制 JSON
              </button>
              <button
                onClick={() => {
                  const blob = new Blob([JSON.stringify({ scriptContent, assets, storyboardContent }, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${settings.projectName || 'project'}_data.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
              >
                下载文件
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Root() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
