import React, { useState, useRef, useEffect } from 'react';
import { Settings, ChevronRight, Bookmark, Shield, HelpCircle, Edit2, Camera, Check, X, LogOut, MessageSquare, Globe, Video, Link as LinkIcon } from 'lucide-react';

export default function ProfileTab({ onLogout }: { onLogout: () => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState('Usuário ZapLivre');
  const [username, setUsername] = useState('zaplivre_user_123');
  const [avatar, setAvatar] = useState('https://picsum.photos/seed/myprofile/200');
  
  const [tempDisplayName, setTempDisplayName] = useState('');
  const [tempUsername, setTempUsername] = useState('');
  const [tempAvatar, setTempAvatar] = useState('');

  const [friendicaInstance, setFriendicaInstance] = useState('');
  const [loopsInstance, setLoopsInstance] = useState('https://loops.video');

  // Modals for connection
  const [showFriendicaSetup, setShowFriendicaSetup] = useState(false);
  const [tempFriendicaUrl, setTempFriendicaUrl] = useState('');
  
  const [showLoopsSetup, setShowLoopsSetup] = useState(false);
  const [tempLoopsUrl, setTempLoopsUrl] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const storedName = localStorage.getItem('profile_display_name');
    const storedUsername = localStorage.getItem('profile_username');
    const storedAvatar = localStorage.getItem('profile_avatar');
    
    if (storedName) setDisplayName(storedName);
    if (storedUsername) setUsername(storedUsername);
    if (storedAvatar) setAvatar(storedAvatar);

    setFriendicaInstance(localStorage.getItem('friendica_instance') || '');
    setLoopsInstance(localStorage.getItem('loops_instance') || 'https://loops.video');
  }, []);

  const startEditing = () => {
    setTempDisplayName(displayName);
    setTempUsername(username);
    setTempAvatar(avatar);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
  };

  const saveProfile = () => {
    setDisplayName(tempDisplayName);
    setUsername(tempUsername);
    setAvatar(tempAvatar);
    
    localStorage.setItem('profile_display_name', tempDisplayName);
    localStorage.setItem('profile_username', tempUsername);
    localStorage.setItem('profile_avatar', tempAvatar);
    
    setIsEditing(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempAvatar(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const connectFriendica = () => {
    let url = tempFriendicaUrl.trim();
    if (!url) return;
    if (!url.startsWith('http')) {
      url = 'https://' + url;
    }
    localStorage.setItem('friendica_instance', url);
    setFriendicaInstance(url);
    setShowFriendicaSetup(false);
  };

  const connectLoops = () => {
    let url = tempLoopsUrl.trim();
    if (!url) return;
    if (!url.startsWith('http')) {
      url = 'https://' + url;
    }
    localStorage.setItem('loops_instance', url);
    setLoopsInstance(url);
    setShowLoopsSetup(false);
  };

  return (
    <div className="flex flex-col h-full bg-gray-100 overflow-y-auto pb-20">
      {/* Profile Header */}
      <div className="bg-white pt-12 pb-6 px-6 relative mb-2 shadow-sm">
        {!isEditing ? (
          <>
            <button 
              onClick={startEditing}
              className="absolute top-4 right-4 p-2 text-gray-400 hover:text-green-600 transition-colors"
            >
              <Edit2 className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-gray-200 flex-shrink-0 shadow-md border border-gray-100">
                <img src={avatar} alt="Profile" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-gray-900">{displayName}</h2>
                <p className="text-gray-500 text-sm mt-1">ID: {username}</p>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-800">Editar Perfil Unificado</h2>
              <div className="flex gap-2">
                <button onClick={cancelEditing} className="p-2 text-red-500 bg-red-50 rounded-full">
                  <X className="w-5 h-5" />
                </button>
                <button onClick={saveProfile} className="p-2 text-green-600 bg-green-50 rounded-full">
                  <Check className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="flex flex-col items-center gap-2">
              <div className="relative w-24 h-24 rounded-2xl overflow-hidden bg-gray-200 shadow-inner group">
                <img src={tempAvatar} alt="Profile Preview" className="w-full h-full object-cover" />
                <div 
                  className="absolute inset-0 bg-black/40 flex items-center justify-center cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="w-8 h-8 text-white" />
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImageUpload} 
                  accept="image/*" 
                  className="hidden" 
                />
              </div>
              <span className="text-xs text-gray-500">Toque para alterar a foto global</span>
            </div>

            <div className="space-y-3 mt-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1 uppercase tracking-wider">Nome de Exibição</label>
                <input 
                  type="text" 
                  value={tempDisplayName}
                  onChange={(e) => setTempDisplayName(e.target.value)}
                  className="w-full px-3 py-2 border-b-2 border-green-500 bg-gray-50 rounded-t-md outline-none focus:bg-green-50 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1 uppercase tracking-wider">Nome de Usuário (ID)</label>
                <input 
                  type="text" 
                  value={tempUsername}
                  onChange={(e) => setTempUsername(e.target.value)}
                  className="w-full px-3 py-2 border-b-2 border-green-500 bg-gray-50 rounded-t-md outline-none focus:bg-green-50 transition-colors"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Unified Networks Status */}
      <div className="bg-white mb-2 shadow-sm py-4 px-4">
        <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-3 ml-2">Identidade Fediverso</h3>
        <p className="text-xs text-gray-400 mb-4 ml-2">Seu perfil unificado conecta você a todas as redes descentralizadas.</p>
        <div className="space-y-3">
          {/* Matrix */}
          <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 text-green-600 rounded-lg">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-800">Matrix</p>
                <p className="text-xs text-gray-500">Conversas & Grupos</p>
              </div>
            </div>
            <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full">Conectado</span>
          </div>

          {/* Friendica */}
          <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-800">Friendica</p>
                <p className="text-xs text-gray-500">{friendicaInstance ? new URL(friendicaInstance).hostname : 'Momentos'}</p>
              </div>
            </div>
            {friendicaInstance ? (
              <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full">Conectado</span>
            ) : (
              <button 
                onClick={() => setShowFriendicaSetup(true)}
                className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full transition-colors"
              >
                <LinkIcon className="w-3 h-3" /> Conectar
              </button>
            )}
          </div>

          {/* Loops */}
          <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 text-purple-600 rounded-lg">
                <Video className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-800">Loops</p>
                <p className="text-xs text-gray-500">{loopsInstance ? new URL(loopsInstance).hostname : 'Vídeos Curtos (Flash)'}</p>
              </div>
            </div>
            {loopsInstance ? (
              <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full">Conectado</span>
            ) : (
              <button 
                onClick={() => setShowLoopsSetup(true)}
                className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-full transition-colors"
              >
                <LinkIcon className="w-3 h-3" /> Conectar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Menu Groups */}
      <div className="bg-white mb-2 shadow-sm">
        <MenuRow icon={<Bookmark className="w-6 h-6 text-blue-500" />} title="Favoritos" />
        <div className="h-[1px] bg-gray-100 ml-14"></div>
        <MenuRow icon={<Shield className="w-6 h-6 text-indigo-500" />} title="Privacidade e Segurança" />
      </div>

      <div className="bg-white mb-2 shadow-sm">
        <MenuRow icon={<Settings className="w-6 h-6 text-gray-500" />} title="Configurações" />
        <div className="h-[1px] bg-gray-100 ml-14"></div>
        <MenuRow icon={<HelpCircle className="w-6 h-6 text-orange-500" />} title="Ajuda e Suporte" />
      </div>
      
      <div className="bg-white mb-2 shadow-sm mt-4">
        <button 
          onClick={onLogout}
          className="w-full flex items-center justify-center px-4 py-4 hover:bg-red-50 transition-colors text-red-500 font-medium"
        >
          <LogOut className="w-5 h-5 mr-2" />
          Sair da Conta Unificada
        </button>
      </div>
      
      <div className="mt-6 px-4 pb-8">
        <p className="text-center text-xs text-gray-400">
          ZapLivre v1.1.0<br/>
          Rede Descentralizada (Matrix, Friendica, Loops)
        </p>
      </div>

      {/* Friendica Setup Modal */}
      {showFriendicaSetup && (
        <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm relative">
            <button 
              onClick={() => setShowFriendicaSetup(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center">
                <Globe className="w-8 h-8 text-blue-600" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-center mb-2">Conectar Friendica</h2>
            <p className="text-gray-500 text-center text-sm mb-6">
              Insira a URL da sua instância Friendica ou Mastodon para unificar seus Momentos.
            </p>
            <input 
              type="text" 
              placeholder="ex: friendica.world"
              value={tempFriendicaUrl}
              onChange={(e) => setTempFriendicaUrl(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button 
              onClick={connectFriendica}
              disabled={!tempFriendicaUrl.trim()}
              className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              Conectar Conta
            </button>
          </div>
        </div>
      )}

      {/* Loops Setup Modal */}
      {showLoopsSetup && (
        <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm relative">
            <button 
              onClick={() => setShowLoopsSetup(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 bg-purple-100 rounded-2xl flex items-center justify-center">
                <Video className="w-8 h-8 text-purple-600" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-center mb-2">Conectar Loops</h2>
            <p className="text-gray-500 text-center text-sm mb-6">
              Insira a URL da sua instância Loops ou Mastodon para unificar seus vídeos Flash.
            </p>
            <input 
              type="text" 
              placeholder="ex: loops.video"
              value={tempLoopsUrl}
              onChange={(e) => setTempLoopsUrl(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl mb-4 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button 
              onClick={connectLoops}
              disabled={!tempLoopsUrl.trim()}
              className="w-full bg-purple-600 text-white font-bold py-3 rounded-xl hover:bg-purple-700 transition-colors disabled:opacity-50"
            >
              Conectar Conta
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuRow({ icon, title }: { icon: React.ReactNode, title: string }) {
  return (
    <button className="w-full flex items-center px-4 py-4 hover:bg-gray-50 transition-colors active:bg-gray-100">
      <div className="w-8 flex justify-center">{icon}</div>
      <span className="ml-3 flex-1 text-left text-gray-800 text-base">{title}</span>
      <ChevronRight className="w-5 h-5 text-gray-300" />
    </button>
  );
}

