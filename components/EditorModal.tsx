
import React, { useState, useRef, useEffect } from 'react';
import { X, Upload, Wand2, Save, Loader2, ImagePlus, Link as LinkIcon, AlertCircle, CheckCircle, Lock, Settings2, Key, Zap, Plus } from 'lucide-react';
import { PromptTemplate } from '../types';
import { generateStylePrompt } from '../services/geminiService';
import { generateStylePromptWithDeepSeek } from '../services/deepseekService';
import { fetchFigmaData } from '../services/figmaService';

interface EditorModalProps {
  isOpen: boolean;
  initialData: PromptTemplate | null;
  onClose: () => void;
  onSave: (template: PromptTemplate) => void;
}

type UploadTab = 'image' | 'figma';
type AIProvider = 'gemini' | 'deepseek';

export const EditorModal: React.FC<EditorModalProps> = ({
  isOpen,
  initialData,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [promptText, setPromptText] = useState('');
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Figma State
  const [activeTab, setActiveTab] = useState<UploadTab>('figma');
  const [figmaUrl, setFigmaUrl] = useState('');
  
  // 内置 Token (为空，需用户输入)
  const DEFAULT_FIGMA_TOKEN = '';
  const [figmaToken, setFigmaToken] = useState(DEFAULT_FIGMA_TOKEN);
  const [isEditingToken, setIsEditingToken] = useState(false); // 控制是否显示 Token 输入框
  const [figmaRawData, setFigmaRawData] = useState<any>(null);

  // AI Settings - Default to DeepSeek
  const [aiProvider, setAiProvider] = useState<AIProvider>('deepseek');
  // Use provided key as default or empty
  const [deepseekKey, setDeepseekKey] = useState('');
  const [showKeyInput, setShowKeyInput] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setName(initialData.name);
        setTags(initialData.tags);
        setPromptText(initialData.promptText);
        setCoverImage(initialData.coverImageUrl);
        setImageFile(null);
      } else {
        setName('新风格模板');
        setTags([]);
        setPromptText('');
        setCoverImage(null);
        setImageFile(null);
      }
      setError(null);
      setFigmaUrl('');
      setFigmaRawData(null);
      
      // Try to load tokens from local storage, otherwise use default
      const savedFigmaToken = localStorage.getItem('figma_pat');
      if (savedFigmaToken) {
        setFigmaToken(savedFigmaToken);
      } else {
        setFigmaToken(DEFAULT_FIGMA_TOKEN);
      }
      setIsEditingToken(false);

      const savedDsKey = localStorage.getItem('deepseek_api_key');
      if (savedDsKey) {
        setDeepseekKey(savedDsKey);
      }

      // Default to Figma tab when opening, as it's preferred for DeepSeek
      setActiveTab('figma');
      setAiProvider('deepseek');
    }
  }, [isOpen, initialData]);

  // Save DeepSeek key when it changes
  useEffect(() => {
    if (deepseekKey) {
      localStorage.setItem('deepseek_api_key', deepseekKey);
    }
  }, [deepseekKey]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('请上传有效的图片文件 (JPG, PNG)。');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('图片大小不能超过 5MB。');
      return;
    }

    setImageFile(file);
    setFigmaRawData(null); // Clear figma data if user manually uploads image
    setError(null);

    const reader = new FileReader();
    reader.onloadend = () => {
      setCoverImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleFigmaFetch = async () => {
    if (!figmaUrl.trim()) {
      setError('请输入 Figma 链接。');
      return;
    }
    if (!figmaToken.trim()) {
      setError('请输入 Figma Access Token。');
      return;
    }

    setIsGenerating(true);
    setError(null);
    localStorage.setItem('figma_pat', figmaToken);
    setIsEditingToken(false);

    try {
      const { blob, nodeData, name: figmaName } = await fetchFigmaData(figmaUrl, figmaToken);
      
      const file = new File([blob], "figma_export.png", { type: "image/png" });
      setImageFile(file);
      setFigmaRawData(nodeData);

      if (!name || name === '新风格模板') {
        if (figmaName) setName(figmaName);
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverImage(reader.result as string);
      };
      reader.readAsDataURL(blob);

      // Auto generate after fetch if provider is DeepSeek
      if (aiProvider === 'deepseek') {
        if (!deepseekKey) {
           setError('Figma 数据已提取，请配置 DeepSeek API Key 以生成代码。');
           setShowKeyInput(true);
           return;
        }
        const generatedText = await generateStylePromptWithDeepSeek(nodeData, deepseekKey, promptText);
        setPromptText(generatedText);
      } else {
        const generatedText = await generateStylePrompt(file, promptText, nodeData);
        setPromptText(generatedText);
      }

    } catch (err: any) {
      setError(err.message || '获取 Figma 内容失败。');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGeneratePrompt = async () => {
    setError(null);

    if (aiProvider === 'deepseek') {
      if (!deepseekKey) {
        setError('请填写 DeepSeek API Key。');
        setShowKeyInput(true);
        return;
      }
      if (!figmaRawData) {
        setError('DeepSeek 模式需要 Figma 原始数据。请使用左侧的 "Figma 链接" 功能提取数据。');
        setActiveTab('figma');
        return;
      }
      
      setIsGenerating(true);
      try {
        const generatedText = await generateStylePromptWithDeepSeek(figmaRawData, deepseekKey, promptText);
        setPromptText(generatedText);
      } catch (err: any) {
        setError(err.message || 'DeepSeek 生成失败，请检查 Key 或网络。');
      } finally {
        setIsGenerating(false);
      }

    } else {
      // Gemini Mode
      if (!imageFile && !initialData?.coverImageUrl) {
        setError('请先上传图片。');
        return;
      }
      if (!imageFile) {
          setError('如需生成新配置，请重新上传源图片。');
          return;
      }

      setIsGenerating(true);
      try {
        const generatedText = await generateStylePrompt(imageFile, promptText, figmaRawData);
        setPromptText(generatedText);
      } catch (err: any) {
        setError(err.message || '生成配置失败，请重试。');
      } finally {
        setIsGenerating(false);
      }
    }
  };

  const handleSave = () => {
    if (!name.trim()) {
      setError('请输入模板名称。');
      return;
    }
    if (!promptText.trim()) {
      setError('内容不能为空。');
      return;
    }
    if (!coverImage) {
      setError('请上传或生成封面图片。');
      return;
    }

    const template: PromptTemplate = {
      id: initialData ? initialData.id : Date.now().toString(),
      name,
      tags,
      coverImageUrl: coverImage,
      promptText,
      createdAt: initialData ? initialData.createdAt : Date.now(),
      updatedAt: Date.now(),
    };

    onSave(template);
    onClose();
  };

  const addTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const toggleTokenEdit = () => {
    setIsEditingToken(!isEditingToken);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6">
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />
      
      <div className="relative w-full max-w-6xl h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white z-10">
          <div className="flex-1">
             <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="text-xl font-bold text-slate-800 border-none focus:ring-0 p-0 placeholder-slate-300 w-full max-w-md"
              placeholder="模板名称..."
            />
             <div className="text-xs text-slate-400 mt-1">{initialData ? '编辑模板' : '创建新模板'}</div>
          </div>
         
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          
          {/* Left Column: Image Source */}
          <div className="w-full lg:w-[450px] bg-slate-50 border-r border-slate-200 flex flex-col overflow-y-auto">
            
            {/* Source Tabs */}
            <div className="flex border-b border-slate-200 bg-white">
              <button
                onClick={() => setActiveTab('figma')}
                className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors ${
                  activeTab === 'figma' 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <LinkIcon className="w-4 h-4" /> Figma 链接
              </button>
              <button
                onClick={() => setActiveTab('image')}
                className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors ${
                  activeTab === 'image' 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <Upload className="w-4 h-4" /> 图片上传
              </button>
            </div>

            <div className="p-6 flex flex-col gap-6">
              
              {/* Preview Area (Shared) */}
              <div 
                className={`aspect-[1000/1150] w-full rounded-xl border-2 border-dashed flex flex-col items-center justify-center relative overflow-hidden transition-colors shadow-sm
                  ${!coverImage ? 'border-slate-300 bg-slate-100' : 'border-slate-200 bg-white'}`}
              >
                {coverImage ? (
                  <>
                    <img src={coverImage} alt="Preview" className="w-full h-full object-contain" />
                    <div className="absolute inset-0 bg-black/0 hover:bg-black/30 transition-colors flex items-center justify-center group">
                       {activeTab === 'image' && (
                         <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="opacity-0 group-hover:opacity-100 bg-white/90 px-4 py-2 rounded-lg font-medium text-sm flex items-center gap-2 shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-all"
                        >
                          <ImagePlus className="w-4 h-4" /> 更换图片
                        </button>
                       )}
                    </div>
                  </>
                ) : (
                   <div className="text-center p-6">
                      {activeTab === 'image' ? (
                        <>
                          <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                            <ImagePlus className="w-8 h-8" />
                          </div>
                          <p className="text-sm text-slate-500 mb-4">支持 JPG, PNG (Max 5MB)</p>
                          <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
                          >
                            选择文件
                          </button>
                        </>
                      ) : (
                        // Figma Empty State
                        <>
                           <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                             <LinkIcon className="w-8 h-8" />
                           </div>
                           <p className="text-sm text-slate-500 mb-4">输入 Figma 链接以提取样式</p>
                           <p className="text-xs text-slate-400 max-w-[200px] mx-auto">DeepSeek 模式下，必须使用 Figma 链接获取原始数据。</p>
                        </>
                      )}
                   </div>
                )}
              </div>

              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleImageUpload} 
                accept="image/png, image/jpeg" 
                className="hidden" 
              />
              
              {/* Figma Inputs */}
              {activeTab === 'figma' && (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase">Figma 链接</label>
                    <input 
                      type="text" 
                      value={figmaUrl}
                      onChange={(e) => setFigmaUrl(e.target.value)}
                      placeholder="https://www.figma.com/design/..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-shadow"
                    />
                  </div>
                  
                  <div>
                     <div className="flex justify-between items-center mb-1.5">
                        <label className="block text-xs font-semibold text-slate-500 uppercase">Personal Access Token</label>
                        {!isEditingToken && figmaToken && (
                          <button onClick={toggleTokenEdit} className="text-xs text-indigo-600 hover:text-indigo-700">修改</button>
                        )}
                     </div>
                     
                     {isEditingToken ? (
                        <div className="relative">
                          <input 
                            type="password" 
                            value={figmaToken}
                            onChange={(e) => setFigmaToken(e.target.value)}
                            placeholder="figd_..."
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-shadow pr-10"
                          />
                          <div className="absolute right-3 top-1/2 -translate-y-1/2">
                            <Lock className="w-4 h-4 text-slate-300" />
                          </div>
                        </div>
                     ) : (
                        figmaToken ? (
                          <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm text-slate-600">
                             <CheckCircle className="w-4 h-4 text-green-500" />
                             <span className="truncate flex-1 font-mono text-xs">{figmaToken.slice(0, 8)}...{figmaToken.slice(-4)} (已保存)</span>
                          </div>
                        ) : (
                           <div className="relative">
                              <input 
                                type="password" 
                                value={figmaToken}
                                onChange={(e) => setFigmaToken(e.target.value)}
                                placeholder="figd_..."
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-shadow pr-10"
                              />
                           </div>
                        )
                     )}
                     <p className="text-[10px] text-slate-400 mt-1.5">
                       需要 Figma Token 来获取原始设计数据。
                     </p>
                  </div>

                  <button
                    onClick={handleFigmaFetch}
                    disabled={isGenerating || !figmaUrl || !figmaToken}
                    className="w-full py-2 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm flex items-center justify-center gap-2"
                  >
                    {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <LinkIcon className="w-4 h-4" />}
                    提取 Figma 数据
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Editor & Settings */}
          <div className="flex-1 flex flex-col min-w-0 bg-white">
            
            {/* Toolbar / Settings */}
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center bg-slate-50/50">
               
               {/* AI Selector */}
               <div className="flex items-center gap-3">
                  <div className="flex bg-white rounded-lg p-1 border border-slate-200 shadow-sm">
                    <button
                      onClick={() => setAiProvider('deepseek')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all ${
                        aiProvider === 'deepseek' 
                        ? 'bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200' 
                        : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" /> DeepSeek <span className="text-[9px] bg-indigo-100 text-indigo-600 px-1 rounded ml-1">推荐</span>
                    </button>
                    <button
                      onClick={() => setAiProvider('gemini')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all ${
                        aiProvider === 'gemini' 
                        ? 'bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200' 
                        : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                       <Wand2 className="w-3.5 h-3.5" /> Gemini 2.5
                    </button>
                  </div>

                  {aiProvider === 'deepseek' && (
                     <button 
                       onClick={() => setShowKeyInput(!showKeyInput)}
                       className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors"
                       title="设置 DeepSeek Key"
                     >
                       <Settings2 className="w-4 h-4" />
                     </button>
                  )}
               </div>

               <div className="flex items-center gap-2 w-full sm:w-auto">
                 <button
                    onClick={handleGeneratePrompt}
                    disabled={isGenerating || (!imageFile && !initialData?.coverImageUrl && !figmaRawData)}
                    className="flex-1 sm:flex-none px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium text-sm transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        AI 思考中...
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        生成样式代码
                      </>
                    )}
                  </button>
               </div>
            </div>

            {/* DeepSeek Key Input (Collapsible) */}
            {aiProvider === 'deepseek' && showKeyInput && (
              <div className="px-6 py-3 bg-indigo-50 border-b border-indigo-100 animate-in slide-in-from-top-2">
                <label className="block text-xs font-semibold text-indigo-800 mb-1.5">DeepSeek API Key</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input 
                      type="password" 
                      value={deepseekKey}
                      onChange={(e) => setDeepseekKey(e.target.value)}
                      placeholder="sk-..."
                      className="w-full pl-9 pr-3 py-2 bg-white border border-indigo-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none text-indigo-900 placeholder-indigo-300"
                    />
                    <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-400" />
                  </div>
                  <button 
                    onClick={() => setShowKeyInput(false)}
                    className="px-3 py-2 bg-white border border-indigo-200 text-indigo-700 rounded-lg text-sm font-medium hover:bg-indigo-100"
                  >
                    完成
                  </button>
                </div>
                <p className="text-[10px] text-indigo-600 mt-1.5">Key 仅存储在本地浏览器中。</p>
              </div>
            )}
            
            {/* Prompt Text Editor */}
            <div className="flex-1 p-6 relative flex flex-col overflow-hidden">
               {error && (
                 <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-red-700 text-sm animate-in slide-in-from-top-2">
                   <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                   <div>{error}</div>
                 </div>
               )}

               <div className="flex-1 flex flex-col relative rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                  <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tailwind Config Prompt</span>
                    <div className="flex gap-2">
                       {/* Toolbar placeholder */}
                    </div>
                  </div>
                  <textarea
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                    placeholder="在此处输入或生成提示词..."
                    className="flex-1 w-full p-4 font-mono text-sm text-slate-700 bg-white resize-none outline-none leading-relaxed"
                  />
               </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 bg-white flex justify-between items-center">
               <div className="flex items-center gap-2 max-w-[50%]">
                 <div className="relative">
                   <input
                     type="text"
                     value={tagInput}
                     onChange={(e) => setTagInput(e.target.value)}
                     onKeyDown={(e) => e.key === 'Enter' && addTag()}
                     placeholder="添加标签..."
                     className="pl-3 pr-8 py-1.5 bg-slate-100 border-none rounded-md text-sm w-32 focus:w-48 transition-all outline-none focus:ring-2 focus:ring-indigo-500/20"
                   />
                   <button 
                     onClick={addTag}
                     className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-indigo-600"
                   >
                     <Plus className="w-3 h-3" />
                   </button>
                 </div>
                 <div className="flex gap-1 overflow-x-auto no-scrollbar">
                    {tags.map(tag => (
                      <span key={tag} className="flex items-center gap-1 px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded-md whitespace-nowrap">
                        {tag}
                        <button onClick={() => removeTag(tag)} className="hover:text-red-500"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                 </div>
               </div>

               <div className="flex gap-3">
                  <button 
                    onClick={onClose}
                    className="px-4 py-2 text-slate-600 font-medium text-sm hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    取消
                  </button>
                  <button 
                    onClick={handleSave}
                    className="px-6 py-2 bg-slate-900 text-white font-medium text-sm rounded-lg hover:bg-slate-800 shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    保存模板
                  </button>
               </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
