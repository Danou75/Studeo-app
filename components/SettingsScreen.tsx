import React, { useState } from 'react';
import { Button } from './ui/Button';
import { useAIConfig } from '../contexts/AIConfigContext';
import { useToast } from '../contexts/ToastContext';
import { save, open } from '@tauri-apps/api/dialog';
import { writeTextFile, readTextFile } from '@tauri-apps/api/fs';
import { useConfirmation } from '../contexts/ConfirmationContext';
import { useTranslation } from '../contexts/LanguageContext';
import { supabase } from '../services/supabaseClient';
import { QuickThemePicker } from './ui/QuickThemePicker';
import { useLabDraftStore } from '../stores/useLabDraftStore';

interface SettingsScreenProps {
  onBack: () => void;
  onSyncPush?: () => void;
  onSyncPull?: () => void;
  onReloadApp?: () => void;
  onShowAuth?: () => void;
  user: any;
  latestVersion: string | null;
  updateStatus: UpdateStatus;
  isCheckingUpdate: boolean;
  updateNotes?: string | null;
  onCheckUpdate: (silent?: boolean) => void;
  onInstallUpdate?: () => Promise<void>;
}

import { UpdateStatus } from '../types';

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ 
  onBack, 
  onSyncPush, 
  onSyncPull,
  onReloadApp,
  onShowAuth,
  user,
  latestVersion,
  updateStatus,
  isCheckingUpdate,
  updateNotes,
  onCheckUpdate,
  onInstallUpdate,
}) => {
  const { config, updateConfig, setGeminiApiKey } = useAIConfig();
  const { showToast } = useToast();
  const { showConfirmation } = useConfirmation();
  const { t } = useTranslation();
  const [showApiKey, setShowApiKey] = useState(false);
  const [backupStatus, setBackupStatus] = useState<{message: string, type: 'success' | 'error'} | null>(null);
  


  const [knownDevices, setKnownDevices] = useState<string[]>(() => {
    const saved = localStorage.getItem('studeo_known_devices');
    return saved ? JSON.parse(saved) : ["iPad", "MacBook", "iPhone"];
  });

  const DEFAULT_GEMINI_MODELS = [
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Recommandé ✨)' },
    { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash (Stable ✅)' },
    { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro (Haute Précision)' },
  ];

  // Initialize from localStorage or defaults, but ALWAYS ensure the current config model is present
  const getInitialModels = (key: string, defaults: {id: string, name: string}[], currentId: string | undefined): {id: string, name: string}[] => {
    const saved = localStorage.getItem(key);
    let models = saved ? JSON.parse(saved) : [...defaults];
    
    // Ensure current selected model is in the list
    if (currentId && !models.find((m: any) => m.id === currentId)) {
        models.unshift({ id: currentId, name: currentId });
    }
    return models;
  };

  const [geminiModelsList, setGeminiModelsList] = useState(() => 
    getInitialModels('studeo_gemini_models', DEFAULT_GEMINI_MODELS, config.geminiModel)
  );
  const [isFetchingModels, setIsFetchingModels] = useState(false);

  const checkGeminiModels = async () => {
    if (!config.geminiApiKey) {
        showToast(t('settings.ai.noApiKey', { name: 'Gemini' }), 'warning');
        return;
    }
    
    setIsFetchingModels(true);
    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${config.geminiApiKey}`);
        const data = await response.json();
        
        if (data.models) {
            const models = data.models
                .filter((m: any) => m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent'))
                .map((m: any) => ({
                    id: m.name.replace('models/', ''), 
                    name: m.displayName ? `${m.displayName} (${m.name.replace('models/', '')})` : m.name.replace('models/', '')
                }))
                .sort((a: any, b: any) => b.id.localeCompare(a.id));
            
            // Deduplicate models by ID to avoid React key warnings
            const uniqueModels = Array.from(new Map<string, {id: string, name: string}>(models.map((m: any) => [m.id, m])).values());
            
            setGeminiModelsList(uniqueModels);
            localStorage.setItem('studeo_gemini_models', JSON.stringify(uniqueModels));

            // Auto-select 2.5 Flash if available
            if (uniqueModels.some((m: {id: string}) => m.id === 'gemini-2.5-flash')) {
                updateConfig({ geminiModel: 'gemini-2.5-flash' });
            } else if (!config.geminiModel && uniqueModels.length > 0) {
                updateConfig({ geminiModel: uniqueModels[0].id });
            }
        } else if (data.error) {
            throw new Error(data.error.message);
        }
    } catch (e: any) {
        console.error(e);
        showToast(t('settings.ai.errorModels', { error: e.message || e }), 'error', 5000);
    } finally {
        setIsFetchingModels(false);
    }
  };

  /* --- OPENAI LOGIC --- */
  const DEFAULT_OPENAI_MODELS = [
    { id: 'gpt-4o', name: 'GPT-4o (Polyvalent)' },
    { id: 'gpt-4-turbo', name: 'GPT-4 Turbo' },
    { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo (Rapide)' },
  ];
  const [openAIModelsList, setOpenAIModelsList] = useState(() => 
    getInitialModels('studeo_openai_models', DEFAULT_OPENAI_MODELS, config.openaiModel)
  );

  const checkOpenAIModels = async () => {
      if (!config.openaiApiKey) {
          showToast(t('settings.ai.noApiKey', { name: 'OpenAI' }), 'warning');
          return;
      }
      setIsFetchingModels(true);
      try {
          const response = await fetch('https://api.openai.com/v1/models', {
              headers: { 'Authorization': `Bearer ${config.openaiApiKey}` }
          });
          if (!response.ok) throw new Error("Erreur OpenAI: " + response.statusText);
          const data = await response.json();
          const models = data.data
            .filter((m: any) => m.id.includes('gpt'))
            .map((m: any) => ({ id: m.id, name: m.id }))
            .sort((a: any, b: any) => b.id.localeCompare(a.id));
          
          if (models.length > 0) {
              setOpenAIModelsList(models);
              localStorage.setItem('studeo_openai_models', JSON.stringify(models));
          } else throw new Error(t('settings.ai.noGptFound'));

      } catch (e: any) {
          showToast(t('settings.ai.errorModels', { error: e.message }), 'error', 5000);
      } finally {
          setIsFetchingModels(false);
      }
  };

  /* --- ANTHROPIC LOGIC --- */
  const DEFAULT_ANTHROPIC_MODELS = [
    { id: 'claude-3-5-sonnet-latest', name: 'Claude 3.5 Sonnet (Latest)' },
    { id: 'claude-3-5-sonnet-20240620', name: 'Claude 3.5 Sonnet (Juin 2024)' },
    { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus (Puissant)' },
    { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku (Rapide)' },
  ];
  const [anthropicModelsList, setAnthropicModelsList] = useState(() => 
    getInitialModels('studeo_anthropic_models', DEFAULT_ANTHROPIC_MODELS, config.anthropicModel)
  );

  const checkAnthropicModels = async () => {
    if (!config.anthropicApiKey) {
        showToast(t('settings.ai.noApiKey', { name: 'Anthropic' }), 'warning');
        return;
    }
    setIsFetchingModels(true);
    setTimeout(() => {
        setIsFetchingModels(false);
        setAnthropicModelsList(DEFAULT_ANTHROPIC_MODELS);
        localStorage.setItem('studeo_anthropic_models', JSON.stringify(DEFAULT_ANTHROPIC_MODELS));
        showToast(t('settings.ai.claudeRefresh'), 'success');
    }, 1000);
  };

  /* --- MISTRAL LOGIC --- */
  const DEFAULT_MISTRAL_MODELS = [
    { id: 'mistral-large-latest', name: 'Mistral Large' },
    { id: 'mistral-medium', name: 'Mistral Medium' },
    { id: 'mistral-small', name: 'Mistral Small' },
    { id: 'open-mixtral-8x22b', name: 'Mixtral 8x22B' },
  ];
  const [mistralModelsList, setMistralModelsList] = useState(() => 
    getInitialModels('studeo_mistral_models', DEFAULT_MISTRAL_MODELS, config.mistralModel)
  );

  const checkMistralModels = async () => {
    if (!config.mistralApiKey) {
        showToast(t('settings.ai.noApiKey', { name: 'Mistral' }), 'warning');
        return;
    }
    setIsFetchingModels(true);
    try {
        const response = await fetch('https://api.mistral.ai/v1/models', {
            headers: { 'Authorization': `Bearer ${config.mistralApiKey}` }
        });
        if (!response.ok) throw new Error("Erreur Mistral: " + response.statusText);
        const data = await response.json();
        const models = data.data
          .map((m: any) => ({ id: m.id, name: m.id }))
          .sort((a: any, b: any) => a.id.localeCompare(b.id));
        
        if (models.length > 0) {
            setMistralModelsList(models);
            localStorage.setItem('studeo_mistral_models', JSON.stringify(models));
        } else throw new Error(t('settings.ai.noMistralFound'));

    } catch (e: any) {
        showToast(t('settings.ai.errorModels', { error: e.message }), 'error', 5000);
    } finally {
        setIsFetchingModels(false);
    }
  };

  /* --- OPENROUTER LOGIC --- */
  const DEFAULT_OPENROUTER_MODELS = [
    { id: 'openai/gpt-4o', name: 'GPT-4o (OpenAI)' },
    { id: 'openai/gpt-4-turbo', name: 'GPT-4 Turbo (OpenAI)' },
    { id: 'anthropic/claude-3-5-sonnet', name: 'Claude 3.5 Sonnet (Anthropic)' },
    { id: 'anthropic/claude-3-opus', name: 'Claude 3 Opus (Anthropic)' },
    { id: 'google/gemini-2.5-flash', name: 'Gemini 2.5 Flash (Google)' },
    { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Llama 3.3 70B (Meta)' },
    { id: 'mistralai/mistral-large', name: 'Mistral Large' },
  ];
  const [openrouterModelsList, setOpenrouterModelsList] = useState<{id: string, name: string, isFree?: boolean}[]>(() =>
    getInitialModels('studeo_openrouter_models', DEFAULT_OPENROUTER_MODELS, config.openrouterModel)
  );
  const [openrouterSearchQuery, setOpenrouterSearchQuery] = useState('');
  const [openrouterFreeOnly, setOpenrouterFreeOnly] = useState(false);

  const checkOpenRouterModels = async () => {
    if (!config.openrouterApiKey) {
        showToast(t('settings.ai.noApiKey', { name: 'OpenRouter' }), 'warning');
        return;
    }
    setIsFetchingModels(true);
    try {
        // Sur Safari iOS (WKWebView/PWA), le fetch direct vers openrouter.ai peut
        // échouer avec "load failing" à cause des restrictions CORS. On passe
        // par le proxy Vercel côté serveur pour éviter ce problème.
        // En dev local (localhost), on appelle directement l'API OpenRouter.
        const isLocalDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        const isWebPWA = !window.__TAURI__;
        const modelsUrl = (!isWebPWA || isLocalDev)
            ? 'https://openrouter.ai/api/v1/models'
            : '/api/openrouter-models';


        const response = await fetch(modelsUrl, {
            headers: {
                'Authorization': `Bearer ${config.openrouterApiKey}`,
                ...(!isWebPWA || isLocalDev ? {
                    'HTTP-Referer': 'https://studeo.app',
                    'X-Title': 'Studeo'
                } : {})
            }
        });
        if (!response.ok) {
            const errText = await response.text().catch(() => response.statusText);
            throw new Error(`OpenRouter ${response.status}: ${errText}`);
        }
        const data = await response.json();
        const models = data.data
          .map((m: any) => {
            // Un modèle est gratuit si son ID contient ":free" OU si son pricing prompt+completion = 0
            const isFree =
              m.id?.includes(':free') ||
              (m.pricing &&
                (parseFloat(m.pricing.prompt) === 0 ||
                  m.pricing.prompt === '0') &&
                (parseFloat(m.pricing.completion) === 0 ||
                  m.pricing.completion === '0'));
            return { id: m.id, name: m.name ? `${m.name} (${m.id})` : m.id, isFree: !!isFree };
          })
          .sort((a: any, b: any) => {
            // Les modèles gratuits apparaissent en premier
            if (a.isFree && !b.isFree) return -1;
            if (!a.isFree && b.isFree) return 1;
            return a.id.localeCompare(b.id);
          });

        if (models.length > 0) {
            setOpenrouterModelsList(models);
            const freeCount = models.filter((m: any) => m.isFree).length;
            localStorage.setItem('studeo_openrouter_models', JSON.stringify(models));
            showToast(`${models.length} modèles chargés dont ${freeCount} gratuits 🆓`, 'success', 4000);
        } else throw new Error('Aucun modèle OpenRouter trouvé');

    } catch (e: any) {
        showToast(t('settings.ai.errorModels', { error: e.message }), 'error', 5000);
    } finally {
        setIsFetchingModels(false);
    }
  };


  /* --- LOCAL LOGIC --- */
  const [localModelsList, setLocalModelsList] = useState<{id: string, name: string}[]>([
    { id: config.localModelName || 'local-model', name: config.localModelName || t('settings.ai.currentModel') }
  ]);

  const checkLocalModels = async () => {
    if (!config.localApiUrl) {
        showToast(t('settings.ai.noLocalUrl'), 'warning');
        return;
    }
    
    setIsFetchingModels(true);
    try {
        let baseUrl = config.localApiUrl;
        if (baseUrl.endsWith('/chat/completions')) {
            baseUrl = baseUrl.replace('/chat/completions', '/models');
        } else if (baseUrl.endsWith('/v1')) {
            baseUrl = `${baseUrl}/models`;
        } else {
             if (!baseUrl.endsWith('/models')) {
                 baseUrl = baseUrl.replace(/\/$/, '') + '/models';
             }
        }

        const response = await fetch(baseUrl);
        if (!response.ok) throw new Error("Erreur Local: " + response.statusText);
        const data = await response.json();
        
        let models: {id: string, name: string}[] = [];

        if (data.data && Array.isArray(data.data)) {
            models = data.data.map((m: any) => ({ id: m.id, name: m.id }));
        } 
        else if (data.models && Array.isArray(data.models)) {
             models = data.models.map((m: any) => ({ id: m.name, name: m.name }));
        } 
        else {
            throw new Error("Format de réponse inconnu");
        }

        if (models.length > 0) {
            models.sort((a, b) => a.id.localeCompare(b.id));
            setLocalModelsList(models);
            localStorage.setItem('studeo_local_models', JSON.stringify(models));
            if (!config.localModelName) {
                updateConfig({ localModelName: models[0].id });
            }
        } else {
            throw new Error(t('settings.ai.noLocalFound'));
        }

    } catch (e: any) {
        console.error(e);
        showToast(t('settings.ai.localCheckError'), 'error', 6000);
    } finally {
        setIsFetchingModels(false);
    }
  };



  // Récupérer les appareils connus depuis le cloud
  React.useEffect(() => {
    if (!user) return;
    
    const fetchProfile = async () => {
        try {
            const { data } = await supabase
                .from('profiles')
                .select('last_sync_device, known_devices')
                .eq('id', user.id)
                .single();
            
            if (data) {
                let devices = [...knownDevices];
                if (data.last_sync_device && !devices.includes(data.last_sync_device)) {
                    devices.push(data.last_sync_device);
                }
                if (data.known_devices && Array.isArray(data.known_devices)) {
                    data.known_devices.forEach((d: string) => {
                        if (d && !devices.includes(d)) devices.push(d);
                    });
                }
                
                // Nettoyage et tri
                devices = Array.from(new Set(devices.filter(Boolean))).sort();
                setKnownDevices(devices);
                localStorage.setItem('studeo_known_devices', JSON.stringify(devices));
            }
        } catch (e) {
            console.warn("Could not fetch known devices from cloud profile:", e);
        }
    };
    
    fetchProfile();
  }, [user]);

  const handleExportBackup = async () => {
    try {
      const data: Record<string, any> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          data[key] = localStorage.getItem(key);
        }
      }

      const backup = {
        version: 1,
        timestamp: new Date().toISOString(),
        data: data
      };

      // @ts-ignore
      if (window.__TAURI_IPC__) {
        const filePath = await save({
          filters: [{
             name: 'Backup Studeo',
             extensions: ['json']
          }],
          defaultPath: `studeo_backup_${new Date().toISOString().split('T')[0]}.json`
        });

        if (filePath) {
          await writeTextFile(filePath, JSON.stringify(backup, null, 2));
          setBackupStatus({ message: t('settings.backup.successExport'), type: 'success' });
        }
      } else {
        const blob = new Blob([JSON.stringify(backup, null, 2)], {type: "application/json"});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); 
        a.href = url; 
        a.download = `studeo_backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        setBackupStatus({ message: t('settings.backup.successDownload'), type: 'success' });
      }
    } catch (err) {
      console.error(err);
      setBackupStatus({ message: t('settings.backup.errorExport'), type: 'error' });
    }
  };

  const handleImportBackup = async () => {
    showConfirmation({
        title: t('settings.backup.confirmTitle'),
        message: t('settings.backup.confirmMessage'),
        variant: 'danger',
        confirmText: t('settings.backup.import'),
        onConfirm: async () => {
            try {
                let content = '';
                
                // @ts-ignore
                if (window.__TAURI_IPC__) {
                    const selected = await open({
                        multiple: false,
                        filters: [{
                            name: 'Backup Studeo',
                            extensions: ['json']
                        }]
                    });

                    if (selected && typeof selected === 'string') {
                        content = await readTextFile(selected);
                    } else {
                        return;
                    }
                } else {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = '.json';
                    input.onchange = async (e: any) => {
                        const file = e.target.files[0];
                        if (file) {
                             const text = await file.text();
                             processBackupContent(text);
                        }
                    };
                    input.click();
                    return;
                }

                if (content) {
                    processBackupContent(content);
                }

            } catch (err) {
                console.error(err);
                setBackupStatus({ message: t('settings.backup.errorImport'), type: 'error' });
            }
        }
    });
  };

  const processBackupContent = (content: string) => {
      try {
        const backup = JSON.parse(content);
        if (backup.data) {
            useLabDraftStore.getState().resetAll();
            localStorage.clear();
            Object.entries(backup.data).forEach(([key, value]) => {
                if (typeof value === 'string') {
                    localStorage.setItem(key, value);
                }
            });
            
            showToast(t('settings.backup.restoreDone'), 'success');
            setTimeout(() => window.location.reload(), 2000);
        } else {
            throw new Error(t('settings.backup.formatError'));
        }
      } catch (err) {
          console.error(err);
          setBackupStatus({ message: t('settings.backup.errorRead'), type: 'error' });
      }
  };

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden relative text-text">
      {/* Header */}
      <div className="pt-safe p-3 md:p-8 shrink-0 border-b border-border bg-background-secondary shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <Button variant="secondary" onClick={onBack} size="sm" className="mb-2 md:mb-0 text-gray-600 border-gray-200 hover:bg-gray-50 dark:text-gray-400 dark:border-gray-700 dark:hover:bg-gray-800">
            <i className="fas fa-arrow-left mr-2"></i> {t('common.back') === 'common.back' ? 'Retour' : t('common.back')}
          </Button>
          <h1 className="text-xl md:text-3xl font-bold bg-gradient-to-r from-gray-700 to-gray-900 dark:from-gray-100 dark:to-gray-300 bg-clip-text text-transparent flex-1">
            {t('settings.title')}
          </h1>
          <QuickThemePicker />
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-background/50 min-h-0 pb-32">
        <div className="max-w-4xl mx-auto space-y-6">
        
          {/* 0. Général / Appareil */}
          <div className="bg-background-secondary rounded-xl p-4 md:p-6 shadow-lg border border-border space-y-6">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <i className="fas fa-desktop text-2xl text-primary"></i>
              <div>
                <h2 className="text-xl font-bold">{t('settings.general.title')}</h2>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-text-secondary">{t('settings.general.deviceName')}</label>
                <div className="relative">
                  <input 
                    id="input-device-name"
                    type="text" 
                    value={config.deviceName || ''} 
                    onChange={(e) => {
                        updateConfig({ deviceName: e.target.value });
                    }} 
                    placeholder={t('settings.general.deviceNamePlaceholder')} 
                    className="w-full p-3 pr-10 rounded-lg bg-background border border-border focus:border-primary outline-none text-text transition-all" 
                  />
                  <button 
                    type="button"
                    onClick={(e) => {
                        e.preventDefault();
                        const menu = document.getElementById('device-dropdown-menu');
                        if (menu) menu.classList.toggle('hidden');
                    }}
                    className="absolute right-0 top-0 h-full px-3 text-text-muted hover:text-primary transition-colors"
                  >
                    <i className="fas fa-chevron-down text-xs"></i>
                  </button>
                  
                  <div 
                    id="device-dropdown-menu" 
                    className="hidden absolute z-50 w-full mt-1 bg-background-secondary border border-border rounded-lg shadow-xl overflow-hidden animate-fade-in"
                  >
                    {knownDevices.length > 0 ? (
                        <div className="py-1">
                            {knownDevices.map(device => (
                                <button
                                    key={device}
                                    onClick={() => {
                                        updateConfig({ deviceName: device });
                                        document.getElementById('device-dropdown-menu')?.classList.add('hidden');
                                    }}
                                    className="w-full text-left px-4 py-2 text-sm hover:bg-primary/10 hover:text-primary transition-colors flex items-center justify-between"
                                >
                                    <span>{device}</span>
                                    {config.deviceName === device && <i className="fas fa-check text-[10px]"></i>}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="p-4 text-xs text-text-muted text-center italic">
                            Aucun appareil enregistré
                        </div>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-text-muted mt-2 italic">
                  {t('settings.general.deviceNameHint')}
                </p>
              </div>
            </div>

            {onReloadApp && (
                <div className="pt-4 border-t border-border space-y-4">
                    <div className="flex flex-col items-center">
                        <p className="text-xs text-text-muted mb-3 text-center">
                            {t('settings.general.updateText')}
                        </p>
                        <button 
                            id="btn-reload-app"
                            onClick={onReloadApp}
                            className="px-6 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary-dark transition-all flex items-center gap-2 shadow-lg"
                        >
                            <i className="fas fa-sync-alt"></i>
                            {t('settings.general.updateButton')}
                        </button>
                    </div>

                    <div className="mt-4 p-4 bg-background rounded-xl border border-border/50">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-semibold flex items-center gap-2">
                                <i className="fas fa-code-branch text-primary"></i>
                                {t('settings.general.versionCheckTitle')}
                            </h3>
                            <button 
                                id="btn-check-update"
                                onClick={() => onCheckUpdate(false)}
                                disabled={isCheckingUpdate}
                                className="text-xs text-primary hover:underline flex items-center gap-1"
                            >
                                {isCheckingUpdate ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-search"></i>}
                                {t('settings.general.checkButton')}
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-xs">
                            <div className="p-3 bg-background-secondary rounded-lg border border-border">
                                <div className="text-text-muted mb-1">{t('settings.general.currentVersion')}</div>
                                <div className="font-mono font-bold text-sm">v{__APP_VERSION__}</div>
                            </div>
                            <div className="p-3 bg-background-secondary rounded-lg border border-border">
                                <div className="text-text-muted mb-1">{t('settings.general.latestVersion')}</div>
                                <div className="font-mono font-bold text-sm">
                                    {latestVersion ? `v${latestVersion}` : '---'}
                                </div>
                            </div>
                        </div>

                        {updateStatus === 'up-to-date' && (
                            <div className="mt-3 text-center text-green-600 dark:text-green-400 text-xs font-bold animate-fade-in">
                                {t('settings.general.upToDate')}
                            </div>
                        )}
                        {updateStatus === 'available' && (
                            <div className="mt-3 space-y-2">
                                <div className="text-center text-accent text-xs font-bold animate-pulse">
                                    {`🚀 v${latestVersion} disponible !`}
                                </div>
                                {updateNotes && (
                                    <p className="text-[10px] text-text-muted text-center leading-snug">{updateNotes}</p>
                                )}
                                {onInstallUpdate && (
                                    <button
                                        id="btn-install-update"
                                        onClick={onInstallUpdate}
                                        className="w-full mt-2 px-4 py-2 bg-accent text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 transition-all shadow"
                                    >
                                        <i className="fas fa-download"></i>
                                        Télécharger et installer v{latestVersion}
                                    </button>
                                )}
                            </div>
                        )}
                        {updateStatus === 'error' && (
                            <div className="mt-3 text-center text-red-500 text-[10px] leading-tight">
                                Impossible de joindre le serveur.<br/>
                                <span className="opacity-70 font-normal">Vérifiez la connexion au dépôt public GitHub.</span>
                            </div>
                        )}
                    </div>
                </div>
            )}
          </div>

          {/* 1. Configuration IA */}
          <div className="bg-background-secondary rounded-xl p-4 md:p-6 shadow-lg border border-border space-y-6">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <i className="fas fa-robot text-2xl text-primary"></i>
              <div>
                <h2 className="text-xl font-bold">{t('settings.ai.title')}</h2>
                <p className="text-sm text-text-muted">{t('settings.ai.subtitle')}</p>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-3 text-text-secondary">{t('settings.ai.activeProvider')}</label>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3">
                {[
                    { id: 'gemini', name: 'Gemini', icon: 'fa-google', sub: 'Google' },
                    { id: 'openai', name: 'OpenAI', icon: 'fa-microchip', sub: 'GPT-4' },
                    { id: 'anthropic', name: 'Claude', icon: 'fa-brain', sub: 'Anthropic' },
                    { id: 'mistral', name: 'Mistral', icon: 'fa-wind', sub: 'Mistral AI' },
                    { id: 'openrouter', name: 'OpenRouter', icon: 'fa-route', sub: 'Multi-LLM' },
                    { id: 'local', name: 'Local', icon: 'fa-server', sub: 'Ollama/LM' },
                ].map((p) => (
                    <button
                        key={p.id}
                        id={`btn-provider-${p.id}`}
                        onClick={() => updateConfig({ provider: p.id as any })}
                        className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-2 ${
                            config.provider === p.id
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border hover:border-primary/50 text-text-secondary'
                        }`}
                    >
                        <i className={`fas ${p.icon} text-xl`}></i>
                        <div className="text-center leading-tight">
                            <div className="font-bold text-sm">{p.name}</div>
                            <div className="text-[10px] opacity-70">{p.sub}</div>
                        </div>
                    </button>
                ))}
              </div>
            </div>

            {config.provider === 'gemini' && (
              <div className="space-y-4 animate-fade-in p-4 bg-background rounded-lg border border-border/50">
                <h3 className="font-semibold flex items-center gap-2"><i className="fas fa-google text-blue-500"></i> {t('settings.ai.title')} Gemini</h3>
                <div>
                  <label className="block text-sm font-medium mb-2 text-text-secondary">{t('settings.ai.apiKey', { name: 'Gemini' })}</label>
                  <div className="flex gap-2">
                    <input type={showApiKey ? 'text' : 'password'} value={config.geminiApiKey} onChange={(e) => setGeminiApiKey(e.target.value)} placeholder="AIza..." className="flex-1 p-3 rounded-lg bg-background-secondary border border-border focus:border-primary outline-none" />
                    <button onClick={() => setShowApiKey(!showApiKey)} className="px-4 border border-border rounded-lg text-text"><i className={`fas fa-eye${showApiKey ? '-slash' : ''}`}></i></button>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                      <label className="block text-sm font-medium text-text-secondary">{t('settings.ai.model')}</label>
                      <button 
                        onClick={checkGeminiModels}
                        disabled={isFetchingModels}
                        className="text-xs text-primary hover:text-primary-dark underline flex items-center gap-1"
                      >
                        {isFetchingModels ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-sync-alt"></i>}
                        {t('settings.ai.refresh')}
                      </button>
                  </div>
                  <select value={config.geminiModel} onChange={(e) => updateConfig({ geminiModel: e.target.value })} className="w-full p-3 rounded-lg bg-background-secondary border border-border outline-none text-text">
                    {geminiModelsList.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              </div>
            )}

            {config.provider === 'openai' && (
              <div className="space-y-4 animate-fade-in p-4 bg-background rounded-lg border border-border/50">
                <h3 className="font-semibold flex items-center gap-2"><i className="fas fa-microchip text-green-500"></i> {t('settings.ai.title')} OpenAI</h3>
                <div>
                  <label className="block text-sm font-medium mb-2 text-text-secondary">{t('settings.ai.apiKey', { name: 'OpenAI' })}</label>
                  <div className="flex gap-2">
                    <input type={showApiKey ? 'text' : 'password'} value={config.openaiApiKey || ''} onChange={(e) => updateConfig({ openaiApiKey: e.target.value })} placeholder="sk-..." className="flex-1 p-3 rounded-lg bg-background-secondary border border-border focus:border-primary outline-none" />
                    <button onClick={() => setShowApiKey(!showApiKey)} className="px-4 border border-border rounded-lg text-text"><i className={`fas fa-eye${showApiKey ? '-slash' : ''}`}></i></button>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                      <label className="block text-sm font-medium text-text-secondary">{t('settings.ai.model')}</label>
                      <button 
                        onClick={checkOpenAIModels}
                        disabled={isFetchingModels}
                        className="text-xs text-primary hover:text-primary-dark underline flex items-center gap-1"
                      >
                        {isFetchingModels ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-sync-alt"></i>}
                        {t('settings.ai.refresh')}
                      </button>
                  </div>
                  <select value={config.openaiModel || 'gpt-4o'} onChange={(e) => updateConfig({ openaiModel: e.target.value })} className="w-full p-3 rounded-lg bg-background-secondary border border-border outline-none text-text">
                    {openAIModelsList.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              </div>
            )}

            {config.provider === 'anthropic' && (
              <div className="space-y-4 animate-fade-in p-4 bg-background rounded-lg border border-border/50">
                <h3 className="font-semibold flex items-center gap-2"><i className="fas fa-brain text-orange-500"></i> {t('settings.ai.title')} Claude</h3>
                <div>
                  <label className="block text-sm font-medium mb-2 text-text-secondary">{t('settings.ai.apiKey', { name: 'Anthropic' })}</label>
                  <div className="flex gap-2">
                    <input type={showApiKey ? 'text' : 'password'} value={config.anthropicApiKey || ''} onChange={(e) => updateConfig({ anthropicApiKey: e.target.value })} placeholder="sk-ant-..." className="flex-1 p-3 rounded-lg bg-background-secondary border border-border focus:border-primary outline-none" />
                    <button onClick={() => setShowApiKey(!showApiKey)} className="px-4 border border-border rounded-lg text-text"><i className={`fas fa-eye${showApiKey ? '-slash' : ''}`}></i></button>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                      <label className="block text-sm font-medium text-text-secondary">{t('settings.ai.model')}</label>
                      <button 
                        onClick={checkAnthropicModels}
                        disabled={isFetchingModels}
                        className="text-xs text-primary hover:text-primary-dark underline flex items-center gap-1"
                      >
                        {isFetchingModels ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-sync-alt"></i>}
                        {t('settings.ai.refresh')}
                      </button>
                  </div>
                  <select value={config.anthropicModel || 'claude-3-5-sonnet-20240620'} onChange={(e) => updateConfig({ anthropicModel: e.target.value })} className="w-full p-3 rounded-lg bg-background-secondary border border-border outline-none text-text">
                    {anthropicModelsList.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              </div>
            )}
            
            {config.provider === 'mistral' && (
              <div className="space-y-4 animate-fade-in p-4 bg-background rounded-lg border border-border/50">
                <h3 className="font-semibold flex items-center gap-2"><i className="fas fa-wind text-primary"></i> {t('settings.ai.title')} Mistral</h3>
                <div>
                  <label className="block text-sm font-medium mb-2 text-text-secondary">{t('settings.ai.apiKey', { name: 'Mistral' })}</label>
                  <div className="flex gap-2">
                    <input type={showApiKey ? 'text' : 'password'} value={config.mistralApiKey || ''} onChange={(e) => updateConfig({ mistralApiKey: e.target.value })} placeholder="..." className="flex-1 p-3 rounded-lg bg-background-secondary border border-border focus:border-primary outline-none" />
                    <button onClick={() => setShowApiKey(!showApiKey)} className="px-4 border border-border rounded-lg text-text"><i className={`fas fa-eye${showApiKey ? '-slash' : ''}`}></i></button>
                  </div>
                </div>
                <div>
                   <div className="flex justify-between items-center mb-2">
                      <label className="block text-sm font-medium text-text-secondary">{t('settings.ai.model')}</label>
                      <button 
                        onClick={checkMistralModels}
                        disabled={isFetchingModels}
                        className="text-xs text-primary hover:text-primary-dark underline flex items-center gap-1"
                      >
                        {isFetchingModels ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-sync-alt"></i>}
                        {t('settings.ai.refresh')}
                      </button>
                  </div>
                  <select value={config.mistralModel || 'mistral-large-latest'} onChange={(e) => updateConfig({ mistralModel: e.target.value })} className="w-full p-3 rounded-lg bg-background-secondary border border-border outline-none text-text">
                    {mistralModelsList.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              </div>
            )}

            {config.provider === 'openrouter' && (
              <div className="space-y-4 animate-fade-in p-4 bg-background rounded-lg border border-border/50">
                <h3 className="font-semibold flex items-center gap-2">
                  <i className="fas fa-route text-purple-500"></i>
                  Configuration OpenRouter
                </h3>
                <p className="text-xs text-text-muted">
                  OpenRouter vous donne accès à des centaines de modèles via une seule clé API.
                  <a
                    href="https://openrouter.ai/keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-1 text-purple-500 hover:underline font-medium"
                  >
                    Obtenir une clé API OpenRouter →
                  </a>
                </p>
                <div>
                  <label className="block text-sm font-medium mb-2 text-text-secondary">
                    {t('settings.ai.apiKey', { name: 'OpenRouter' })}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      value={config.openrouterApiKey || ''}
                      onChange={(e) => updateConfig({ openrouterApiKey: e.target.value })}
                      placeholder="sk-or-..."
                      className="flex-1 p-3 rounded-lg bg-background-secondary border border-border focus:border-primary outline-none"
                    />
                    <button onClick={() => setShowApiKey(!showApiKey)} className="px-4 border border-border rounded-lg text-text">
                      <i className={`fas fa-eye${showApiKey ? '-slash' : ''}`}></i>
                    </button>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-sm font-medium text-text-secondary">{t('settings.ai.model')}</label>
                    <button
                      onClick={checkOpenRouterModels}
                      disabled={isFetchingModels}
                      className="text-xs text-primary hover:text-primary-dark underline flex items-center gap-1"
                    >
                      {isFetchingModels ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-sync-alt"></i>}
                      {t('settings.ai.refresh')}
                    </button>
                  </div>

                  {/* Barre de recherche + filtre gratuit */}
                  {openrouterModelsList.length > 5 && (
                    <div className="mb-2 space-y-2">
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-xs"></i>
                          <input
                            type="text"
                            value={openrouterSearchQuery}
                            onChange={(e) => setOpenrouterSearchQuery(e.target.value)}
                            placeholder="Rechercher un modèle…"
                            className="w-full pl-8 pr-3 py-2 text-sm rounded-lg bg-background-secondary border border-border focus:border-primary outline-none text-text"
                          />
                          {openrouterSearchQuery && (
                            <button
                              onClick={() => setOpenrouterSearchQuery('')}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text text-xs"
                            >
                              <i className="fas fa-times"></i>
                            </button>
                          )}
                        </div>
                        <button
                          onClick={() => setOpenrouterFreeOnly(!openrouterFreeOnly)}
                          className={`flex-shrink-0 px-3 py-2 text-xs rounded-lg border font-medium transition-colors ${
                            openrouterFreeOnly
                              ? 'bg-green-600 text-white border-green-600'
                              : 'bg-background-secondary border-border text-text-secondary hover:border-green-500 hover:text-green-600'
                          }`}
                          title="Afficher uniquement les modèles gratuits"
                        >
                          🆓 {openrouterFreeOnly ? 'Gratuits' : 'Gratuits ?'}
                        </button>
                      </div>
                      {/* Compteur */}
                      <p className="text-xs text-text-muted">
                        {(() => {
                          const filtered = openrouterModelsList.filter(m => {
                            const q = openrouterSearchQuery.toLowerCase();
                            const matchSearch = !q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q);
                            const matchFree = !openrouterFreeOnly || m.isFree;
                            return matchSearch && matchFree;
                          });
                          const freeTotal = openrouterModelsList.filter(m => m.isFree).length;
                          return `${filtered.length} modèle${filtered.length > 1 ? 's' : ''} affiché${filtered.length > 1 ? 's' : ''} · ${freeTotal} gratuit${freeTotal > 1 ? 's' : ''} 🆓 sur ${openrouterModelsList.length} total`;
                        })()}
                      </p>
                    </div>
                  )}

                  <select
                    value={config.openrouterModel || 'openai/gpt-4o'}
                    onChange={(e) => updateConfig({ openrouterModel: e.target.value })}
                    className="w-full p-3 rounded-lg bg-background-secondary border border-border outline-none text-text"
                    size={Math.min(8, openrouterModelsList.filter(m => {
                      const q = openrouterSearchQuery.toLowerCase();
                      return (!q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)) && (!openrouterFreeOnly || m.isFree);
                    }).length) || 1}
                  >
                    {openrouterModelsList
                      .filter(m => {
                        const q = openrouterSearchQuery.toLowerCase();
                        const matchSearch = !q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q);
                        const matchFree = !openrouterFreeOnly || m.isFree;
                        return matchSearch && matchFree;
                      })
                      .map(m => (
                        <option key={m.id} value={m.id}>
                          {m.isFree ? '🆓 ' : ''}{m.name}
                        </option>
                      ))
                    }
                  </select>
                  <p className="text-xs text-text-muted mt-2">
                    Cliquez sur "Actualiser" pour charger tous les modèles depuis OpenRouter. Les modèles gratuits 🆓 sont mis en avant.
                  </p>
                </div>
              </div>
            )}

            {config.provider === 'local' && (
              <div className="space-y-4 animate-fade-in p-4 bg-background rounded-lg border border-border/50">
                <h3 className="font-semibold flex items-center gap-2"><i className="fas fa-server text-gray-500"></i> {t('settings.ai.title')} Locale</h3>
                <div>
                  <label className="block text-sm font-medium mb-2 text-text-secondary">
                    {t('settings.ai.localUrl')}
                  </label>
                  <input
                    type="text"
                    value={config.localApiUrl}
                    onChange={(e) => updateConfig({ localApiUrl: e.target.value })}
                    className="w-full p-3 rounded-lg bg-background-secondary border border-border focus:border-primary focus:outline-none font-mono text-sm text-text"
                  />
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => updateConfig({ localApiUrl: 'http://localhost:11434/v1/chat/completions' })}
                      className="text-xs bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700 transition-colors"
                    >
                      🦙 Ollama
                    </button>
                    <button
                      onClick={() => updateConfig({ localApiUrl: 'http://localhost:1234/v1/chat/completions' })}
                      className="text-xs bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition-colors"
                    >
                      🖥️ LM Studio
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-sm font-medium text-text-secondary">
                        {t('settings.ai.model')}
                    </label>
                    <button 
                        onClick={checkLocalModels}
                        disabled={isFetchingModels}
                        className="text-xs text-primary hover:text-primary-dark underline flex items-center gap-1"
                    >
                        {isFetchingModels ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-sync-alt"></i>}
                        {t('settings.ai.refresh')}
                    </button>
                  </div>
                  {localModelsList.length > 1 || (localModelsList.length === 1 && localModelsList[0].id !== 'local-model') ? (
                      <select 
                        value={config.localModelName} 
                        onChange={(e) => updateConfig({ localModelName: e.target.value })}
                        className="w-full p-3 rounded-lg bg-background border border-border focus:border-primary focus:outline-none text-text"
                      >
                        {localModelsList.map(m => (
                            <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                  ) : (
                      <input
                        type="text"
                        value={config.localModelName}
                        onChange={(e) => updateConfig({ localModelName: e.target.value })}
                        placeholder={t('settings.ai.localModelPlaceholder')}
                        className="w-full p-3 rounded-lg bg-background border border-border focus:border-primary focus:outline-none text-text"
                      />
                  )}
                  <p className="text-xs text-text-muted mt-2">
                    {t('settings.ai.localDesc')}
                  </p>
                </div>
              </div>
            )}

            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <div className="flex gap-3">
                <i className="fas fa-info-circle text-blue-600 dark:text-blue-400 mt-1"></i>
                <div className="text-sm text-blue-900 dark:text-blue-100">
                  <p className="font-medium mb-1">{t('settings.ai.adviceTitle')}</p>
                  <p>
                    {t('settings.ai.adviceText')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Synchronisation Cloud */}
          <div className="bg-background-secondary rounded-xl p-4 md:p-6 shadow-lg border border-border space-y-6">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <i className="fas fa-cloud text-2xl text-blue-500"></i>
              <div>
                <h2 className="text-xl font-bold">{t('settings.sync.title')}</h2>
                <p className="text-sm text-text-muted">{t('settings.sync.subtitle')}</p>
              </div>
            </div>

            {!user && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-center gap-4 mb-4">
                <i className="fas fa-exclamation-triangle text-amber-500 text-xl"></i>
                <div className="flex-1">
                  <p className="text-sm font-bold text-amber-500">Vous n'êtes pas connecté</p>
                  <p className="text-xs text-text-muted">Connectez-vous pour sauvegarder vos professeurs et vos progrès sur le Cloud.</p>
                </div>
                <button 
                  onClick={onShowAuth}
                  className="px-4 py-2 bg-amber-500 text-white rounded-lg text-xs font-bold hover:bg-amber-600 transition-colors"
                >
                  Se connecter
                </button>
              </div>
            )}

            <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 ${!user ? 'opacity-50 pointer-events-none' : ''}`}>
                <button
                    onClick={onSyncPush}
                    disabled={!onSyncPush}
                    className="p-4 rounded-lg border-2 border-border hover:border-blue-500/50 hover:bg-blue-500/5 transition-all group flex flex-col items-center justify-center text-center"
                >
                    <div className="flex items-center gap-3">
                        <i className="fas fa-cloud-upload-alt text-xl text-blue-500 group-hover:scale-110 transition-transform"></i>
                        <div className="font-bold">{t('settings.sync.push')}</div>
                    </div>
                    <div className="text-xs text-text-muted mt-2">{t('settings.sync.pushDesc')}</div>
                </button>

                <button
                    onClick={onSyncPull}
                    disabled={!onSyncPull}
                    className="p-4 rounded-lg border-2 border-border hover:border-primary/50 hover:bg-primary/5 transition-all group flex flex-col items-center justify-center text-center"
                >
                    <div className="flex items-center gap-3">
                        <i className="fas fa-cloud-download-alt text-xl text-primary group-hover:scale-110 transition-transform"></i>
                        <div className="font-bold">{t('settings.sync.pull')}</div>
                    </div>
                    <div className="text-xs text-text-muted mt-2">{t('settings.sync.pullDesc')}</div>
                </button>
            </div>
          </div>

          {/* 3. Sauvegarde & Restauration */}
          <div className="bg-background-secondary rounded-xl p-4 md:p-6 shadow-lg border border-border space-y-6">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <i className="fas fa-save text-2xl text-primary"></i>
              <div>
                <h2 className="text-xl font-bold">{t('settings.backup.title')}</h2>
                <p className="text-sm text-text-muted">{t('settings.backup.subtitle')}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                    onClick={handleExportBackup}
                    className="p-4 rounded-lg border-2 border-border hover:border-primary/50 hover:bg-primary/5 transition-all group"
                >
                    <div className="flex items-center gap-3 justify-center">
                        <i className="fas fa-download text-xl group-hover:scale-110 transition-transform"></i>
                        <div className="font-bold">{t('settings.backup.export')}</div>
                    </div>
                    <div className="text-xs text-text-muted mt-2 text-center">{t('settings.backup.exportDesc')}</div>
                </button>

                <button
                    onClick={handleImportBackup}
                    className="p-4 rounded-lg border-2 border-border hover:border-red-500/50 hover:bg-red-500/5 transition-all group"
                >
                    <div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400">
                        <i className="fas fa-upload text-xl group-hover:scale-110 transition-transform"></i>
                        <div className="font-bold">{t('settings.backup.import')}</div>
                    </div>
                    <div className="text-xs text-text-muted mt-2 text-center">{t('settings.backup.importDesc')}</div>
                </button>
            </div>

            {backupStatus && (
                <div className={`p-3 rounded-lg text-sm text-center font-medium ${backupStatus.type === 'success' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                    {backupStatus.message}
                </div>
            )}
          </div>
          
        </div>
      </div>
    </div>
  );
};
