
import React, { useState, useEffect } from 'react';
import { Plus, Search, LayoutGrid, Edit3, SlidersHorizontal, RefreshCw } from 'lucide-react';
import { PromptTemplate, ViewMode, ToastState, MOCK_TEMPLATES } from './types';
import { TemplateCard } from './components/TemplateCard';
import { EditorModal } from './components/EditorModal';
import { Toast } from './components/Toast';
import { indexedDBService } from './services/indexedDBService';

function App() {
  // State
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [mode, setMode] = useState<ViewMode>(ViewMode.READ);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<PromptTemplate | null>(null);
  
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', type: 'info' });

  // Load initial data
  useEffect(() => {
    const loadTemplates = async () => {
      try {
        const templatesFromDB = await indexedDBService.getAllTemplates();
        if (templatesFromDB.length > 0) {
          setTemplates(templatesFromDB);
        } else {
          // 如果数据库中没有数据，使用mock数据并保存到数据库
          setTemplates(MOCK_TEMPLATES);
          await indexedDBService.saveTemplates(MOCK_TEMPLATES);
        }
      } catch (error) {
        console.error("Failed to load templates from IndexedDB", error);
        // 如果IndexedDB加载失败，尝试从localStorage加载
        const saved = localStorage.getItem('style_prompts_db_v2');
        if (saved) {
          try {
            const templatesFromLocal = JSON.parse(saved);
            setTemplates(templatesFromLocal);
            // 将localStorage数据迁移到IndexedDB
            await indexedDBService.saveTemplates(templatesFromLocal);
          } catch (e) {
            console.error("Failed to parse templates from localStorage", e);
            setTemplates(MOCK_TEMPLATES);
            await indexedDBService.saveTemplates(MOCK_TEMPLATES);
          }
        } else {
          setTemplates(MOCK_TEMPLATES);
          await indexedDBService.saveTemplates(MOCK_TEMPLATES);
        }
      } finally {
        setIsLoaded(true);
      }
    };

    loadTemplates();
  }, []);

  // Persist data to IndexedDB
  useEffect(() => {
    if (isLoaded && templates.length > 0) {
      const saveToDB = async () => {
        try {
          await indexedDBService.saveTemplates(templates);
        } catch (error) {
          console.error("Failed to save templates to IndexedDB", error);
          // 保存失败时，回退到localStorage
          localStorage.setItem('style_prompts_db_v2', JSON.stringify(templates));
        }
      };
      saveToDB();
    }
  }, [templates, isLoaded]);

  // Actions
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ show: true, message, type });
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('配置已复制到剪贴板！', 'success');
    } catch (err) {
      showToast('复制失败', 'error');
    }
  };

  const handleSaveTemplate = (template: PromptTemplate) => {
    if (editingTemplate) {
      // Update existing
      setTemplates(prev => prev.map(t => t.id === template.id ? template : t));
      showToast('模板更新成功', 'success');
    } else {
      // Create new
      setTemplates(prev => [template, ...prev]);
      showToast('新模板已创建', 'success');
    }
  };

  const handleDeleteTemplate = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = () => {
    if (deleteConfirmId) {
      setTemplates(prev => prev.filter(t => t.id !== deleteConfirmId));
      showToast('模板已删除', 'info');
      setDeleteConfirmId(null);
    }
  };

  const handleRestoreDefaults = async () => {
    if (window.confirm('确定要恢复默认模板吗？这将覆盖当前列表。')) {
      try {
        // 清空数据库并保存默认模板
        await indexedDBService.clearAllTemplates();
        await indexedDBService.saveTemplates(MOCK_TEMPLATES);
        setTemplates(MOCK_TEMPLATES);
        showToast('默认模板已恢复', 'success');
      } catch (error) {
        console.error("Failed to restore default templates", error);
        // 恢复失败时，直接更新状态并回退到localStorage
        setTemplates(MOCK_TEMPLATES);
        localStorage.setItem('style_prompts_db_v2', JSON.stringify(MOCK_TEMPLATES));
        showToast('默认模板已恢复', 'success');
      }
    }
  };

  const openCreateModal = () => {
    setEditingTemplate(null);
    setIsModalOpen(true);
  };

  const openEditModal = (template: PromptTemplate) => {
    setEditingTemplate(template);
    setIsModalOpen(true);
  };

  // Filter Logic
  const allTags = Array.from(new Set(templates.flatMap(t => t.tags)));
  const filteredTemplates = templates.filter(t => {
    const matchesSearch = t.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          t.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesTag = selectedTag ? t.tags.includes(selectedTag) : true;
    return matchesSearch && matchesTag;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-indigo-200 shadow-md">
               <LayoutGrid className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-lg font-bold text-slate-800 tracking-tight">风格提示词管理器</h1>
          </div>

          {/* Center: Mode Switcher */}
          <div className="hidden md:flex bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => setMode(ViewMode.READ)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                mode === ViewMode.READ 
                ? 'bg-white text-slate-800 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              预览模式
            </button>
            <button
              onClick={() => setMode(ViewMode.EDIT)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                mode === ViewMode.EDIT
                ? 'bg-white text-slate-800 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              编辑模式
            </button>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-3">
            <div className="md:hidden">
                {/* Mobile Mode Toggle */}
               <button onClick={() => setMode(mode === ViewMode.READ ? ViewMode.EDIT : ViewMode.READ)} className="p-2 text-slate-600">
                 {mode === ViewMode.READ ? <Edit3 className="w-5 h-5" /> : <LayoutGrid className="w-5 h-5" />}
               </button>
            </div>
            
            <button 
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium text-sm transition-all shadow-sm hover:shadow-md active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">新建模板</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        
        {/* Filters */}
        <div className="mb-8 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text"
                placeholder="搜索模板..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm shadow-sm transition-shadow"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-2 sm:pb-0 no-scrollbar">
              <SlidersHorizontal className="w-4 h-4 text-slate-400 mr-2 flex-shrink-0" />
              <button 
                onClick={() => setSelectedTag(null)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
                  selectedTag === null 
                  ? 'bg-slate-800 text-white border-slate-800' 
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                全部
              </button>
              {allTags.map(tag => (
                <button 
                  key={tag}
                  onClick={() => setSelectedTag(tag === selectedTag ? null : tag)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
                    selectedTag === tag 
                    ? 'bg-indigo-600 text-white border-indigo-600' 
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Grid */}
        {filteredTemplates.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredTemplates.map(template => (
              <TemplateCard 
                key={template.id} 
                template={template} 
                mode={mode}
                onCopy={handleCopy}
                onEdit={openEditModal}
                onDelete={handleDeleteTemplate}
              />
            ))}
            
            {/* New Item Placeholder in Edit Mode */}
            {mode === ViewMode.EDIT && (
              <button 
                onClick={openCreateModal}
                className="group flex flex-col items-center justify-center min-h-[320px] rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/50 transition-all"
              >
                <div className="w-12 h-12 bg-slate-100 group-hover:bg-white rounded-full flex items-center justify-center mb-4 text-slate-400 group-hover:text-indigo-600 group-hover:shadow-md transition-all">
                  <Plus className="w-6 h-6" />
                </div>
                <span className="font-medium text-slate-600 group-hover:text-indigo-700">创建新模板</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
             <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <Search className="w-10 h-10 text-slate-300" />
             </div>
             <p className="text-lg font-medium text-slate-600">未找到模板</p>
             <p className="text-sm">尝试调整搜索关键词或创建一个新模板。</p>
             <div className="flex gap-3 mt-6">
                <button 
                  onClick={openCreateModal}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium text-sm hover:bg-indigo-700 shadow-sm"
                >
                  创建模板
                </button>
                <button 
                  onClick={handleRestoreDefaults}
                  className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg font-medium text-sm hover:bg-slate-50 hover:text-slate-800 transition-colors flex items-center gap-2 shadow-sm"
                >
                  <RefreshCw className="w-4 h-4" />
                  恢复默认
                </button>
             </div>
          </div>
        )}
      </main>

      {/* Modals & Overlays */}
      <EditorModal 
        isOpen={isModalOpen}
        initialData={editingTemplate}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTemplate}
      />
      
      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
            onClick={() => setDeleteConfirmId(null)}
          />
          <div className="relative bg-white rounded-xl shadow-xl p-6 max-w-sm w-full animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-slate-800 mb-2">确认删除</h3>
            <p className="text-slate-600 mb-6 text-sm leading-relaxed">
              您确定要删除此风格模板吗？此操作无法撤销。
            </p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 text-slate-600 font-medium text-sm hover:bg-slate-50 rounded-lg transition-colors"
              >
                取消
              </button>
              <button 
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 text-white font-medium text-sm rounded-lg hover:bg-red-700 shadow-sm transition-colors"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
      
      <Toast state={toast} onClose={() => setToast(prev => ({ ...prev, show: false }))} />

    </div>
  );
}

export default App;
