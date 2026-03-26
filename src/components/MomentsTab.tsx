import React, { useState, useEffect, useRef } from 'react';
import { Loader2, Heart, MessageCircle, Repeat2, Image as ImageIcon, Send, Globe, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Status {
  id: string;
  created_at: string;
  content: string;
  account: {
    display_name: string;
    username: string;
    avatar: string;
  };
  media_attachments: any[];
  replies_count: number;
  reblogs_count: number;
  favourites_count: number;
  favourited?: boolean;
  reblogged?: boolean;
}

export default function MomentsTab() {
  const [instance, setInstance] = useState(localStorage.getItem('friendica_instance') || '');
  const [setupUrl, setSetupUrl] = useState('');
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Composer state
  const [postContent, setPostContent] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile data
  const profileName = localStorage.getItem('profile_display_name') || 'Você';
  const profileAvatar = localStorage.getItem('profile_avatar') || 'https://picsum.photos/seed/myprofile/200';

  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('friendica_access_token');
    setIsLoggedIn(!!token);
    if (instance) {
      fetchTimeline(instance, false, token);
    }
  }, [instance]);

  const handleSetup = (e: React.FormEvent) => {
    e.preventDefault();
    let url = setupUrl.trim();
    if (!url) return;
    if (!url.startsWith('http')) {
      url = 'https://' + url;
    }
    localStorage.setItem('friendica_instance', url);
    setInstance(url);
  };

  const fetchTimeline = async (baseUrl: string, useProxy = false, token?: string | null) => {
    setLoading(true);
    setError('');
    
    const accessToken = token || localStorage.getItem('friendica_access_token');
    const proxyUrl = useProxy ? 'https://corsproxy.io/?' : '';
    const fetchUrl = (path: string) => useProxy 
      ? `${proxyUrl}${encodeURIComponent(`${baseUrl}${path}`)}`
      : `${baseUrl}${path}`;

    const headers: HeadersInit = {};
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    try {
      let data: any[] = [];
      
      // Se logado, tenta o feed home
      if (accessToken) {
        try {
          const response = await fetch(fetchUrl('/api/v1/timelines/home?limit=20'), { headers });
          if (response.ok) {
            data = await response.json();
          }
        } catch (e) {
          console.warn('Falha ao buscar timeline home.');
        }
      }

      if (data.length === 0) {
        try {
          const response = await fetch(fetchUrl('/api/v1/timelines/public?limit=20'), { headers });
          if (response.ok) {
            data = await response.json();
          } else {
            const localResponse = await fetch(fetchUrl('/api/v1/timelines/public?local=true&limit=20'), { headers });
            if (localResponse.ok) {
              data = await localResponse.json();
            }
          }
        } catch (e) {
          console.warn('Falha na conexão direta.');
        }
      }

      if (data.length === 0 && !useProxy) {
        return fetchTimeline(baseUrl, true);
      }

      if (data.length === 0) {
        throw new Error('Nenhum post encontrado ou erro de conexão');
      }

      setStatuses(data);
    } catch (err: any) {
      console.error('Erro ao buscar timeline:', err);
      
      // Fallback para dados de exemplo
      const mockStatuses: Status[] = [
        {
          id: 'mock1',
          created_at: new Date().toISOString(),
          content: '<p>Bem-vindo ao ZapLivre! Explore as redes descentralizadas e conecte-se com o mundo livre. 🚀 #ZapLivre #Fediverse</p>',
          account: {
            display_name: 'ZapLivre Oficial',
            username: 'zaplivre',
            avatar: 'https://picsum.photos/seed/zap/100'
          },
          media_attachments: [],
          replies_count: 5,
          reblogs_count: 12,
          favourites_count: 45
        },
        {
          id: 'mock2',
          created_at: new Date(Date.now() - 3600000).toISOString(),
          content: '<p>A liberdade de expressão começa com a soberania dos seus dados. Use Friendica e Mastodon! 🌐</p>',
          account: {
            display_name: 'Privacidade Digital',
            username: 'privacy',
            avatar: 'https://picsum.photos/seed/privacy/100'
          },
          media_attachments: [{ type: 'image', url: 'https://picsum.photos/seed/freedom/800/600', preview_url: 'https://picsum.photos/seed/freedom/800/600' }],
          replies_count: 2,
          reblogs_count: 8,
          favourites_count: 23
        }
      ];
      setStatuses(mockStatuses);
      setError(`Exibindo posts de demonstração (Erro ao conectar em ${baseUrl}).`);
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePost = async () => {
    if (!postContent.trim() && !selectedImage) return;
    
    const token = localStorage.getItem('friendica_access_token');
    const instanceUrl = localStorage.getItem('friendica_instance') || instance;

    if (token) {
      setLoading(true);
      try {
        let mediaIds: string[] = [];
        
        // 1. Upload Media if exists
        // (Simplified for this demo as we don't have the original File object easily accessible here)

        // 2. Post Status
        const statusRes = await fetch(`${instanceUrl}/api/v1/statuses`, {
          method: 'POST',
          headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            status: postContent,
            media_ids: mediaIds,
            visibility: 'public'
          })
        });

        if (!statusRes.ok) throw new Error('Falha ao publicar no Friendica');
        
        fetchTimeline(instanceUrl, false, token);
        setPostContent('');
        setSelectedImage(null);
      } catch (err: any) {
        console.error('Erro no post real:', err);
        setError('Falha ao publicar. Verifique sua conexão.');
      } finally {
        setLoading(false);
      }
    } else {
      // Mock post if not logged in
      const newPost: Status = {
        id: Date.now().toString(),
        created_at: new Date().toISOString(),
        content: `<p>${postContent}</p>`,
        account: {
          display_name: profileName,
          username: localStorage.getItem('profile_username') || 'usuario',
          avatar: profileAvatar
        },
        media_attachments: selectedImage ? [{ id: Date.now().toString(), url: selectedImage, preview_url: selectedImage }] : [],
        replies_count: 0,
        reblogs_count: 0,
        favourites_count: 0
      };
      
      setStatuses([newPost, ...statuses]);
      setPostContent('');
      setSelectedImage(null);
    }
  };

  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');

  const handleLike = async (id: string) => {
    const token = localStorage.getItem('friendica_access_token');
    const instanceUrl = localStorage.getItem('friendica_instance') || instance;

    if (token) {
      try {
        const isLiked = statuses.find(s => s.id === id)?.favourited;
        const endpoint = isLiked ? 'unfavourite' : 'favourite';
        await fetch(`${instanceUrl}/api/v1/statuses/${id}/${endpoint}`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        });
      } catch (e) { console.error(e); }
    }

    setStatuses(statuses.map(s => {
      if (s.id === id) {
        const isLiked = s.favourited;
        return { 
          ...s, 
          favourited: !isLiked,
          favourites_count: isLiked ? Math.max(0, s.favourites_count - 1) : s.favourites_count + 1 
        };
      }
      return s;
    }));
  };

  const handleReblog = async (id: string) => {
    const token = localStorage.getItem('friendica_access_token');
    const instanceUrl = localStorage.getItem('friendica_instance') || instance;

    if (token) {
      try {
        const isReblogged = statuses.find(s => s.id === id)?.reblogged;
        const endpoint = isReblogged ? 'unreblog' : 'reblog';
        await fetch(`${instanceUrl}/api/v1/statuses/${id}/${endpoint}`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        });
      } catch (e) { console.error(e); }
    }

    setStatuses(statuses.map(s => {
      if (s.id === id) {
        const isReblogged = s.reblogged;
        return { 
          ...s, 
          reblogged: !isReblogged,
          reblogs_count: isReblogged ? Math.max(0, s.reblogs_count - 1) : s.reblogs_count + 1 
        };
      }
      return s;
    }));
  };

  const handleComment = (id: string) => {
    setActiveCommentPostId(activeCommentPostId === id ? null : id);
    setCommentText('');
  };

  const submitComment = (id: string) => {
    if (!commentText.trim()) return;
    setStatuses(statuses.map(s => s.id === id ? { ...s, replies_count: s.replies_count + 1 } : s));
    setActiveCommentPostId(null);
    setCommentText('');
  };

  const createMarkup = (html: string) => {
    return { __html: html };
  };

  if (!instance) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 bg-gray-50">
        <div className="w-full max-w-sm bg-white p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center">
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center shadow-sm">
              <Globe className="w-8 h-8 text-blue-600" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-center text-gray-800 mb-2">Momentos Desconectados</h2>
          <p className="text-center text-gray-500 mb-6 text-sm">
            Para ver e publicar Momentos, conecte sua conta Friendica no seu Perfil Unificado.
          </p>
          <div className="px-4 py-2 bg-gray-100 rounded-lg text-sm text-gray-600 font-medium">
            Vá para a aba "Eu" para conectar
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-100">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between bg-white sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-gray-900">Momentos</h1>
          {!isLoggedIn && (
            <button 
              onClick={() => window.location.reload()} 
              className="text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded-full font-bold animate-pulse"
            >
              CONECTAR
            </button>
          )}
        </div>
        <div className="text-xs text-blue-600 font-medium bg-blue-50 px-2 py-1 rounded-md">
          {new URL(instance).hostname}
        </div>
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto">
        {/* Cover Photo / User Profile Header (WeChat style) */}
        <div className="bg-white pb-4 mb-2 relative">
          <div className="h-48 bg-gradient-to-r from-blue-400 to-indigo-500 w-full"></div>
          <div className="absolute right-4 bottom-0 transform translate-y-1/2 flex items-end">
            <span className="text-white font-bold text-lg mr-4 mb-6 drop-shadow-md">{profileName}</span>
            <div className="w-20 h-20 rounded-xl border-2 border-white bg-gray-200 overflow-hidden shadow-md">
              <img src={profileAvatar} alt="Profile" className="w-full h-full object-cover" />
            </div>
          </div>
          <div className="h-12"></div>
        </div>

        {/* Composer */}
        <div className="bg-white p-4 mb-2 shadow-sm">
          <div className="flex gap-3">
            <img src={profileAvatar} alt="You" className="w-10 h-10 rounded-full object-cover" />
            <div className="flex-1">
              <textarea
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder="No que você está pensando?"
                className="w-full resize-none outline-none text-gray-800 placeholder-gray-400 text-sm min-h-[60px]"
              />
              
              {/* Image Preview */}
              {selectedImage && (
                <div className="relative mt-2 mb-2 w-32 h-32 rounded-lg overflow-hidden border border-gray-200">
                  <img src={selectedImage} alt="Preview" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => setSelectedImage(null)}
                    className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-full hover:bg-black/70"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex justify-between items-center mt-2 border-t border-gray-100 pt-2">
                <div>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleImageSelect} 
                    accept="image/*" 
                    className="hidden" 
                  />
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="text-gray-400 hover:text-blue-500 transition-colors p-2 rounded-full hover:bg-blue-50"
                  >
                    <ImageIcon className="w-5 h-5" />
                  </button>
                </div>
                <button 
                  onClick={handlePost}
                  disabled={!postContent.trim() && !selectedImage}
                  className="bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1"
                >
                  <Send className="w-4 h-4" />
                  Publicar
                </button>
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-32">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          </div>
        ) : error ? (
          <div className="p-6 text-center text-red-500 bg-white m-4 rounded-xl shadow-sm">{error}</div>
        ) : (
          <div className="space-y-2 pb-20">
            {/* Posts */}
            {statuses.map((status) => (
              <div key={status.id} className="bg-white p-4 flex gap-3">
                <img 
                  src={status.account?.avatar || 'https://picsum.photos/seed/fallback/100'} 
                  alt={status.account?.display_name || 'Usuário'} 
                  className="w-10 h-10 rounded-lg object-cover flex-shrink-0 bg-gray-100"
                  onError={(e) => { (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/fallback/100'; }}
                />
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-blue-900 text-sm">
                    {status.account?.display_name || status.account?.username || 'Usuário'}
                  </h3>
                  
                  <div 
                    className="text-gray-800 text-sm mt-1 mb-2 break-words prose prose-sm max-w-none prose-a:text-blue-600"
                    dangerouslySetInnerHTML={createMarkup(status.content)}
                  />

                  {status.media_attachments && status.media_attachments.length > 0 && (
                    <div className={`grid gap-1 mb-2 ${status.media_attachments.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {status.media_attachments.slice(0, 4).map((media) => (
                        <img 
                          key={media.id}
                          src={media.preview_url || media.url}
                          alt={media.description || 'Media'}
                          className="w-full h-auto max-h-64 object-cover rounded-sm"
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-3">
                    <span className="text-xs text-gray-400">
                      {formatDistanceToNow(new Date(status.created_at), { addSuffix: true, locale: ptBR })}
                    </span>
                    
                    <div className="flex gap-4 text-gray-400">
                      <button 
                        onClick={() => handleComment(status.id)}
                        className={`flex items-center gap-1 transition-colors ${activeCommentPostId === status.id ? 'text-blue-500' : 'hover:text-blue-500'}`}
                      >
                        <MessageCircle className={`w-4 h-4 ${activeCommentPostId === status.id ? 'fill-current' : ''}`} />
                        <span className="text-xs">{status.replies_count > 0 ? status.replies_count : ''}</span>
                      </button>
                      <button 
                        onClick={() => handleReblog(status.id)}
                        className={`flex items-center gap-1 transition-colors ${status.reblogged ? 'text-green-500' : 'hover:text-green-500'}`}
                      >
                        <Repeat2 className="w-4 h-4" />
                        <span className="text-xs">{status.reblogs_count > 0 ? status.reblogs_count : ''}</span>
                      </button>
                      <button 
                        onClick={() => handleLike(status.id)}
                        className={`flex items-center gap-1 transition-colors ${status.favourited ? 'text-red-500' : 'hover:text-red-500'}`}
                      >
                        <Heart className={`w-4 h-4 ${status.favourited ? 'fill-current' : ''}`} />
                        <span className="text-xs">{status.favourites_count > 0 ? status.favourites_count : ''}</span>
                      </button>
                    </div>
                  </div>
                  
                  {activeCommentPostId === status.id && (
                    <div className="mt-3 flex gap-2 items-center animate-in fade-in slide-in-from-top-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Escreva um comentário..."
                        className="flex-1 bg-gray-100 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') submitComment(status.id);
                        }}
                      />
                      <button 
                        onClick={() => submitComment(status.id)}
                        disabled={!commentText.trim()}
                        className="text-blue-500 font-semibold text-sm px-2 disabled:opacity-50"
                      >
                        Enviar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


