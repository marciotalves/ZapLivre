import React, { useState, useEffect, useRef } from 'react';
import { Heart, MessageCircle, Share2, Music, Plus, UserCircle, Video, X } from 'lucide-react';

interface VideoPost {
  id: string;
  url: string;
  author: string;
  description: string;
  likes: number;
  comments: number;
  avatar?: string;
}

export default function FlashTab() {
  const [videos, setVideos] = useState<VideoPost[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Loops integration state
  const [loopsInstance, setLoopsInstance] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [uploadDescription, setUploadDescription] = useState('');
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const instance = localStorage.getItem('loops_instance') || 'https://loops.video';
    const token = localStorage.getItem('loops_access_token');
    setLoopsInstance(instance);
    setIsLoggedIn(!!token);
    fetchVideos(instance, false, token);
  }, []);

  const fetchVideos = async (baseUrl: string, useProxy = false, token?: string | null) => {
    setLoading(true);
    setError('');
    
    const accessToken = token || localStorage.getItem('loops_access_token');
    
    // Lista de proxies CORS públicos para contornar restrições do navegador
    const proxyUrl = useProxy ? 'https://corsproxy.io/?' : '';
    const fetchUrl = (path: string) => useProxy 
      ? `${proxyUrl}${encodeURIComponent(`${baseUrl}${path}`)}`
      : `${baseUrl}${path}`;

    const headers: HeadersInit = {};
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    try {
      let videosToFetch: any[] = [];
      
      // Se logado, tenta o feed fyp ou home
      if (accessToken) {
        try {
          const response = await fetch(fetchUrl('/api/v1/timelines/home?limit=20'), { headers });
          if (response.ok) {
            const data = await response.json();
            videosToFetch = data.filter((item: any) => 
              item.media_attachments && 
              item.media_attachments.some((m: any) => m.type === 'video' || m.type === 'gifv')
            );
          }
        } catch (e) {
          console.warn('Falha ao buscar timeline home.');
        }
      }

      if (videosToFetch.length === 0) {
        try {
          const response = await fetch(fetchUrl('/api/v1/timelines/public?limit=20'), { headers });
          if (response.ok) {
            const data = await response.json();
            videosToFetch = data.filter((item: any) => 
              item.media_attachments && 
              item.media_attachments.some((m: any) => m.type === 'video' || m.type === 'gifv')
            );
          }
        } catch (e) {
          console.warn('Falha ao buscar timeline público.');
        }
      }

      // Se falhou o público, tenta tendências (Mastodon standard)
      if (videosToFetch.length === 0) {
        try {
          const response = await fetch(fetchUrl('/api/v1/trends/statuses?limit=20'));
          if (response.ok) {
            const data = await response.json();
            videosToFetch = data.filter((item: any) => 
              item.media_attachments && 
              item.media_attachments.some((m: any) => m.type === 'video' || m.type === 'gifv')
            );
          }
        } catch (e) {
          console.warn('Falha ao buscar tendências.');
        }
      }

      // Se falhou, tenta tags (Loops specific)
      if (videosToFetch.length === 0) {
        try {
          const tagsResponse = await fetch(fetchUrl('/api/v1/explore/tags'));
          if (tagsResponse.ok) {
            const tagsData = await tagsResponse.json();
            const tags = Array.isArray(tagsData) ? tagsData : (tagsData.data || []);
            if (tags.length > 0) {
              const topTag = tags[0].name;
              const feedResponse = await fetch(fetchUrl(`/api/v1/explore/tag-feed/${topTag}`));
              const feedData = await feedResponse.json();
              if (feedData.data) {
                videosToFetch = feedData.data.slice(0, 15);
              } else if (Array.isArray(feedData)) {
                videosToFetch = feedData.slice(0, 15);
              }
            }
          }
        } catch (e) {
          console.warn('Falha ao buscar por tags.');
        }
      }

      if (videosToFetch.length === 0) {
        // Se falhou sem proxy, tenta com proxy antes de desistir
        if (!useProxy) {
          return fetchVideos(baseUrl, true);
        }
        throw new Error('Nenhum vídeo encontrado ou erro de conexão');
      }

      const fetchedVideos: VideoPost[] = videosToFetch.map((v: any) => {
        const media = v.media_attachments ? v.media_attachments.find((m: any) => m.type === 'video' || m.type === 'gifv') : v.media;
        
        let videoUrl = media?.url || media?.src_url || '';
        
        // Se for Loops e não tiver URL direta, tenta construir a partir do thumbnail
        if (!videoUrl && media?.thumbnail) {
          // Loops costuma ter o vídeo no mesmo diretório do thumbnail com extensão .720p.mp4
          videoUrl = media.thumbnail.replace(/\.(jpg|jpeg|png|webp)$/i, '.720p.mp4');
        }

        return {
          id: v.id,
          url: videoUrl,
          author: v.account ? `@${v.account.username}` : '@anonimo',
          description: v.content ? v.content.replace(/<[^>]*>/g, '') : (v.caption || ''),
          likes: v.favourites_count || v.likes || 0,
          comments: v.replies_count || v.comments || 0,
          avatar: v.account ? v.account.avatar : undefined
        };
      }).filter(v => v.url);
        
      if (fetchedVideos.length === 0) {
        throw new Error('Nenhum vídeo com URL válida encontrado');
      }

      setVideos(fetchedVideos);
    } catch (err: any) {
      console.error('Erro ao buscar vídeos do Loops:', err);
      
      // Fallback para dados de exemplo
      const mockVideos: VideoPost[] = [
        {
          id: 'mock1',
          url: 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-1282-large.mp4',
          author: '@cyber_girl',
          description: 'Vibe neon de hoje! #neon #cyberpunk',
          likes: 1240,
          comments: 85,
          avatar: 'https://picsum.photos/seed/cyber/100'
        },
        {
          id: 'mock2',
          url: 'https://assets.mixkit.co/videos/preview/mixkit-tree-with-yellow-leaves-low-angle-shot-1571-large.mp4',
          author: '@nature_lover',
          description: 'Outono chegando... 🍂 #natureza #outono',
          likes: 890,
          comments: 42,
          avatar: 'https://picsum.photos/seed/nature/100'
        },
        {
          id: 'mock3',
          url: 'https://assets.mixkit.co/videos/preview/mixkit-waves-in-the-ocean-near-the-shore-1662-large.mp4',
          author: '@ocean_vibes',
          description: 'Paz profunda. 🌊 #mar #relax',
          likes: 2100,
          comments: 156,
          avatar: 'https://picsum.photos/seed/ocean/100'
        }
      ];
      setVideos(mockVideos);
      setError(`Não foi possível conectar ao servidor ${baseUrl}. Exibindo vídeos de demonstração.`);
    } finally {
      setLoading(false);
    }
  };

  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, clientHeight } = containerRef.current;
    const index = Math.round(scrollTop / clientHeight);
    if (index !== currentIndex) {
      setCurrentIndex(index);
    }
  };

  const handleUpload = async () => {
    if (!uploadDescription || !selectedVideoFile) return;
    
    const token = localStorage.getItem('loops_access_token');
    const instance = localStorage.getItem('loops_instance') || 'https://loops.video';

    if (token) {
      setLoading(true);
      try {
        // 1. Upload Media
        const formData = new FormData();
        formData.append('file', selectedVideoFile);
        formData.append('description', uploadDescription);

        const mediaRes = await fetch(`${instance}/api/v1/media`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData
        });

        if (!mediaRes.ok) throw new Error('Falha no upload do vídeo');
        const mediaData = await mediaRes.json();

        // 2. Post Status
        const statusRes = await fetch(`${instance}/api/v1/statuses`, {
          method: 'POST',
          headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            status: uploadDescription,
            media_ids: [mediaData.id],
            visibility: 'public'
          })
        });

        if (!statusRes.ok) throw new Error('Falha ao publicar status');
        
        fetchVideos(instance, false, token);
        setShowUpload(false);
        setUploadDescription('');
        setSelectedVideoFile(null);
      } catch (err: any) {
        console.error('Erro no upload real:', err);
        setError('Falha ao publicar no Loops. Tente novamente.');
      } finally {
        setLoading(false);
      }
    } else {
      // Mock upload if not logged in
      const videoUrl = URL.createObjectURL(selectedVideoFile);
      const newVideo: VideoPost = {
        id: Date.now().toString(),
        url: videoUrl,
        author: '@' + (localStorage.getItem('profile_username') || 'eu'),
        description: uploadDescription,
        likes: 0,
        comments: 0,
        avatar: localStorage.getItem('profile_avatar') || `https://picsum.photos/seed/${Date.now()}/100`
      };
      
      setVideos([newVideo, ...videos]);
      setShowUpload(false);
      setUploadDescription('');
      setSelectedVideoFile(null);
      setCurrentIndex(0);
      if (containerRef.current) containerRef.current.scrollTop = 0;
    }
  };

  return (
    <div className="flex flex-col h-full bg-black relative">
      {/* Header Transparente */}
      <div className="absolute top-0 left-0 right-0 px-4 py-4 flex items-center justify-between z-20 bg-gradient-to-b from-black/60 to-transparent">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-white drop-shadow-md">Flash</h1>
          {!isLoggedIn && (
            <button 
              onClick={() => window.location.reload()} // Force back to login screen or we could show a modal
              className="text-[10px] bg-pink-500 text-white px-2 py-0.5 rounded-full font-bold animate-pulse"
            >
              CONECTAR
            </button>
          )}
        </div>
        <div className="flex gap-4 text-white font-semibold drop-shadow-md">
          <span className="opacity-70">Seguindo</span>
          <span className="border-b-2 border-white pb-1">Para Você</span>
        </div>
        <button 
          onClick={() => setShowUpload(true)}
          className="text-white hover:text-gray-300 transition-colors drop-shadow-md"
        >
          <Plus className="w-6 h-6" />
        </button>
      </div>

      {/* Video Feed */}
      <div 
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-scroll snap-y snap-mandatory hide-scrollbar"
        style={{ scrollBehavior: 'smooth' }}
      >
        {error && (
          <div className="absolute top-16 left-0 right-0 z-30 px-4">
            <div className="bg-black/60 backdrop-blur-md border border-white/10 p-3 rounded-xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-4">
              <p className="text-white text-xs flex-1">{error}</p>
              <button 
                onClick={() => fetchVideos(loopsInstance)}
                className="bg-white/20 hover:bg-white/30 text-white text-xs px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap"
              >
                Tentar Novamente
              </button>
            </div>
          </div>
        )}

        {loading && videos.length === 0 ? (
          <div className="flex items-center justify-center h-full text-white">Carregando vídeos...</div>
        ) : videos.length === 0 ? (
          <div className="flex items-center justify-center h-full text-white">Nenhum vídeo encontrado.</div>
        ) : (
          videos.map((video, index) => (
            <div key={video.id} className="h-full w-full snap-start relative bg-black flex items-center justify-center">
              {/* Video Player */}
              <video
                src={video.url}
                className="h-full w-full object-cover"
                loop
                muted={true}
                playsInline
                autoPlay={index === currentIndex}
              />

              {/* Overlay Controls */}
              <div className="absolute bottom-0 left-0 right-0 p-4 pb-20 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-end justify-between">
                {/* Info */}
                <div className="flex-1 text-white pr-12">
                  <h3 className="font-bold text-lg mb-1">{video.author}</h3>
                  <p className="text-sm mb-3 line-clamp-2">{video.description}</p>
                  <div className="flex items-center gap-2 text-sm bg-white/20 w-fit px-3 py-1 rounded-full backdrop-blur-sm">
                    <Music className="w-4 h-4" />
                    <span className="truncate max-w-[150px]">Som original - {video.author}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col items-center gap-6 pb-4">
                  <div className="w-12 h-12 rounded-full border-2 border-white overflow-hidden mb-2">
                    <img src={video.avatar || `https://picsum.photos/seed/${video.author}/100`} alt="Avatar" className="w-full h-full object-cover" />
                  </div>
                  
                  <button className="flex flex-col items-center gap-1 text-white">
                    <div className="p-3 bg-black/20 rounded-full backdrop-blur-sm">
                      <Heart className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-semibold">{video.likes}</span>
                  </button>
                  
                  <button className="flex flex-col items-center gap-1 text-white">
                    <div className="p-3 bg-black/20 rounded-full backdrop-blur-sm">
                      <MessageCircle className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-semibold">{video.comments}</span>
                  </button>
                  
                  <button className="flex flex-col items-center gap-1 text-white">
                    <div className="p-3 bg-black/20 rounded-full backdrop-blur-sm">
                      <Share2 className="w-7 h-7" />
                    </div>
                    <span className="text-xs font-semibold">Compartilhar</span>
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Upload Modal */}
      {showUpload && (
        <div className="absolute inset-0 z-50 bg-black/90 flex flex-col animate-in slide-in-from-bottom-full">
          <div className="p-4 flex justify-between items-center border-b border-gray-800">
            <button onClick={() => { setShowUpload(false); setSelectedVideoFile(null); }} className="text-white">Cancelar</button>
            <h2 className="text-white font-bold">Novo Flash</h2>
            <button 
              onClick={handleUpload}
              disabled={!uploadDescription || !selectedVideoFile}
              className="text-pink-500 font-bold disabled:opacity-50"
            >
              Publicar
            </button>
          </div>
          <div className="p-4 flex-1 flex flex-col">
            <label className="w-full aspect-[9/16] bg-gray-900 rounded-xl flex items-center justify-center mb-4 border border-gray-800 relative overflow-hidden cursor-pointer group">
              <input 
                type="file" 
                accept="video/*" 
                className="hidden" 
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setSelectedVideoFile(e.target.files[0]);
                  }
                }}
              />
              {selectedVideoFile ? (
                <video 
                  src={URL.createObjectURL(selectedVideoFile)} 
                  className="w-full h-full object-cover"
                  muted
                  autoPlay
                  loop
                />
              ) : (
                <div className="flex flex-col items-center">
                  <Video className="w-12 h-12 text-gray-600 mb-2" />
                  <span className="text-gray-400 font-medium">Toque para selecionar um vídeo</span>
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-white font-medium">{selectedVideoFile ? 'Trocar Vídeo' : 'Selecionar Vídeo'}</span>
              </div>
            </label>
            <textarea 
              value={uploadDescription}
              onChange={(e) => setUploadDescription(e.target.value)}
              placeholder="Descreva seu vídeo... adicione #hashtags"
              className="w-full bg-transparent text-white resize-none outline-none border-b border-gray-800 pb-2"
              rows={3}
            />
          </div>
        </div>
      )}
      
      <style>{`
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}

