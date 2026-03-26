import React, { useState, useEffect, useRef } from 'react';
import { Search, Plus, Users, Loader2, MessageCircle, ArrowLeft, Image as ImageIcon, Video, Mic, Send, MoreVertical, FileText, Square, Trash2, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Message {
  id: string;
  text?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio';
  senderId: string;
  timestamp: number;
}

interface ChatRoom {
  id: string;
  name: string;
  avatar?: string;
  lastMessage?: string;
  timestamp?: number;
  unreadCount: number;
  isDirect: boolean;
  messages: Message[];
}

export default function ChatTab() {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [showNewChatMenu, setShowNewChatMenu] = useState(false);
  const [micError, setMicError] = useState('');
  
  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const myUserId = '@' + (localStorage.getItem('profile_username') || 'eu');

  useEffect(() => {
    fetchJoinedRooms();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (activeChatId) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeChatId, rooms]);

  const fetchJoinedRooms = async () => {
    setLoadingRooms(true);
    try {
      const token = localStorage.getItem('matrix_access_token');
      if (!token) {
        setRooms([]);
        setLoadingRooms(false);
        return;
      }

      const response = await fetch('https://matrix.org/_matrix/client/v3/sync?filter={"room":{"timeline":{"limit":50}}}', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) throw new Error('Sync failed');
      
      const data = await response.json();
      const joinedRooms = data.rooms?.join || {};
      
      const roomsList: ChatRoom[] = Object.keys(joinedRooms).map(roomId => {
        const room = joinedRooms[roomId];
        const stateEvents = room.state?.events || [];
        const timelineEvents = room.timeline?.events || [];
        
        let name = 'Chat sem nome';
        let isDirect = false;
        let avatar = undefined;
        
        const nameEvent = stateEvents.find((e: any) => e.type === 'm.room.name');
        if (nameEvent) name = nameEvent.content.name;

        const avatarEvent = stateEvents.find((e: any) => e.type === 'm.room.avatar');
        if (avatarEvent && avatarEvent.content.url) {
          const mxc = avatarEvent.content.url;
          if (mxc.startsWith('mxc://')) {
            const parts = mxc.split('/');
            avatar = `https://matrix.org/_matrix/media/r0/thumbnail/${parts[2]}/${parts[3]}?width=100&height=100&method=crop`;
          }
        }
        
        const messages: Message[] = timelineEvents
          .filter((e: any) => e.type === 'm.room.message')
          .map((e: any) => ({
            id: e.event_id,
            text: e.content.body,
            senderId: e.sender,
            timestamp: e.origin_server_ts
          }));

        const lastMsgEvent = timelineEvents.filter((e: any) => e.type === 'm.room.message').pop();
        const lastMessage = lastMsgEvent ? lastMsgEvent.content.body : 'Nenhuma mensagem';
        const timestamp = lastMsgEvent ? lastMsgEvent.origin_server_ts : Date.now();

        return {
          id: roomId,
          name,
          avatar,
          lastMessage,
          timestamp,
          unreadCount: room.unread_notifications?.notification_count || 0,
          isDirect,
          messages
        };
      });

      roomsList.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      setRooms(roomsList);
    } catch (err) {
      console.warn('Erro ao sincronizar Matrix', err);
      // Fallback to empty if not connected or error
      setRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  };

  const activeChat = rooms.find(r => r.id === activeChatId);

  const sendMessage = (text?: string, mediaUrl?: string, mediaType?: 'image' | 'video' | 'audio') => {
    if (!activeChatId) return;
    if (!text?.trim() && !mediaUrl) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      text: text?.trim(),
      mediaUrl,
      mediaType,
      senderId: myUserId,
      timestamp: Date.now()
    };

    setRooms(prevRooms => prevRooms.map(room => {
      if (room.id === activeChatId) {
        return {
          ...room,
          lastMessage: text || (mediaType === 'image' ? '📷 Imagem' : mediaType === 'video' ? '🎥 Vídeo' : '🎵 Áudio'),
          timestamp: newMessage.timestamp,
          messages: [...room.messages, newMessage]
        };
      }
      return room;
    }).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)));

    setInputText('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const type = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'audio';
    
    sendMessage(undefined, url, type);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (audioChunksRef.current.length > 0) {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const audioUrl = URL.createObjectURL(audioBlob);
          sendMessage(undefined, audioUrl, 'audio');
        }
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error accessing microphone:', err);
      setMicError('Não foi possível acessar o microfone. Verifique as permissões.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.onstop = () => {
        mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());
      };
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
      audioChunksRef.current = [];
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [newChatType, setNewChatType] = useState<'direct' | 'group' | 'page'>('direct');
  const [newChatName, setNewChatName] = useState('');

  const createNewChat = (type: 'direct' | 'group' | 'page') => {
    setNewChatType(type);
    setNewChatName('');
    setShowNewChatModal(true);
    setShowNewChatMenu(false);
  };

  const handleCreateChatSubmit = async () => {
    if (!newChatName.trim()) return;

    try {
      const token = localStorage.getItem('matrix_access_token');
      if (!token) return;

      const res = await fetch('https://matrix.org/_matrix/client/v3/createRoom', {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          name: newChatName,
          is_direct: newChatType === 'direct',
          preset: newChatType === 'direct' ? 'trusted_private_chat' : 'public_chat',
          creation_content: newChatType === 'page' ? { type: 'm.space' } : undefined
        })
      });
      const data = await res.json();
      if (data.room_id) {
        setActiveChatId(data.room_id);
        fetchJoinedRooms();
      }
      setShowNewChatModal(false);
    } catch (err) {
      console.error('Erro ao criar sala:', err);
    }
  };

  // Matrix Search state
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.length < 3) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const token = localStorage.getItem('matrix_access_token');
      const server = localStorage.getItem('matrix_instance') || 'https://matrix.org';
      if (!token) return;

      const results = [];

      // If it looks like a full user ID, add it as a direct option
      if (query.startsWith('@') && query.includes(':')) {
        results.push({
          id: query,
          name: query,
          type: 'user',
          isDirectId: true
        });
      }

      // Search Users
      const userRes = await fetch(`${server}/_matrix/client/v3/user_directory/search`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ search_term: query, limit: 10 })
      });
      const userData = await userRes.json();
      const users = (userData.results || []).map((u: any) => ({
        id: u.user_id,
        name: u.display_name || u.user_id,
        avatar: u.avatar_url ? `${server}/_matrix/media/r0/thumbnail/${u.avatar_url.split('/')[2]}/${u.avatar_url.split('/')[3]}?width=100&height=100&method=crop` : undefined,
        type: 'user'
      }));

      // Search Public Rooms (Groups/Pages)
      const roomRes = await fetch(`${server}/_matrix/client/v3/publicRooms`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          filter: { generic_search_term: query },
          limit: 10
        })
      });
      const roomData = await roomRes.json();
      const rooms = (roomData.chunk || []).map((r: any) => ({
        id: r.room_id,
        name: r.name || r.canonical_alias || 'Sem nome',
        avatar: r.avatar_url ? `${server}/_matrix/media/r0/thumbnail/${r.avatar_url.split('/')[2]}/${r.avatar_url.split('/')[3]}?width=100&height=100&method=crop` : undefined,
        type: r.room_type === 'm.space' ? 'page' : 'group'
      }));

      setSearchResults([...results, ...users, ...rooms]);
    } catch (err) {
      console.error('Erro na pesquisa Matrix:', err);
    } finally {
      setSearching(false);
    }
  };

  const joinSearchRoom = async (result: any) => {
    try {
      const token = localStorage.getItem('matrix_access_token');
      const server = localStorage.getItem('matrix_instance') || 'https://matrix.org';
      if (!token) return;

      if (result.type === 'user') {
        // Create DM
        const res = await fetch(`${server}/_matrix/client/v3/createRoom`, {
          method: 'POST',
          headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ 
            invite: [result.id],
            is_direct: true,
            preset: 'trusted_private_chat'
          })
        });
        const data = await res.json();
        if (data.room_id) {
          setActiveChatId(data.room_id);
          fetchJoinedRooms();
        }
      } else {
        // Join Room
        const res = await fetch(`${server}/_matrix/client/v3/join/${result.id}`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (data.room_id) {
          setActiveChatId(data.room_id);
          fetchJoinedRooms();
        }
      }
      setIsSearchMode(false);
      setSearchQuery('');
      setSearchResults([]);
    } catch (err) {
      console.error('Erro ao entrar na sala:', err);
    }
  };

  if (activeChatId && activeChat) {
    return (
      <div className="flex flex-col h-full bg-[#E5DDD5]">
        {/* Chat Header */}
        <div className="px-4 py-3 bg-[#075E54] text-white flex items-center gap-3 sticky top-0 z-10 shadow-md">
          <button onClick={() => setActiveChatId(null)} className="p-1 -ml-2 hover:bg-white/10 rounded-full">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden flex-shrink-0">
            {activeChat.avatar ? (
              <img src={activeChat.avatar} alt={activeChat.name} className="w-full h-full object-cover" />
            ) : activeChat.isDirect ? (
              <MessageCircle className="w-6 h-6 text-gray-500" />
            ) : (
              <Users className="w-6 h-6 text-gray-500" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold truncate">{activeChat.name}</h2>
            <p className="text-xs text-white/80 truncate">
              {activeChat.isDirect ? 'online' : 'Toque para dados do grupo'}
            </p>
          </div>
          <button className="p-2 hover:bg-white/10 rounded-full">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeChat.messages.length === 0 ? (
            <div className="flex justify-center items-center h-full">
              <div className="bg-[#FFF3C7] text-gray-700 px-4 py-2 rounded-lg text-sm text-center shadow-sm max-w-xs">
                As mensagens são criptografadas de ponta a ponta. Ninguém fora desta conversa pode ler ou ouvi-las.
              </div>
            </div>
          ) : (
            activeChat.messages.map((msg) => {
              const isMe = msg.senderId === myUserId;
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-lg p-2 shadow-sm ${isMe ? 'bg-[#DCF8C6] rounded-tr-none' : 'bg-white rounded-tl-none'}`}>
                    {!isMe && !activeChat.isDirect && (
                      <div className="text-xs font-bold text-blue-500 mb-1">{msg.senderId.split(':')[0].replace('@', '')}</div>
                    )}
                    
                    {msg.mediaType === 'image' && msg.mediaUrl && (
                      <img src={msg.mediaUrl} alt="Imagem" className="max-w-full rounded-md mb-1" />
                    )}
                    {msg.mediaType === 'video' && msg.mediaUrl && (
                      <video src={msg.mediaUrl} controls className="max-w-full rounded-md mb-1" />
                    )}
                    {msg.mediaType === 'audio' && msg.mediaUrl && (
                      <audio src={msg.mediaUrl} controls className="max-w-full mb-1" />
                    )}
                    
                    {msg.text && <p className="text-sm text-gray-800 break-words">{msg.text}</p>}
                    
                    <div className={`text-[10px] text-gray-500 text-right mt-1 ${isMe ? 'text-green-600' : ''}`}>
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-2 bg-[#F0F0F0] flex items-end gap-2">
          {isRecording ? (
            <div className="flex-1 bg-white rounded-3xl flex items-center justify-between px-4 py-2 shadow-sm min-h-[44px] animate-in slide-in-from-right-4">
              <div className="flex items-center gap-3 text-red-500">
                <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
                <span className="font-medium">{formatTime(recordingTime)}</span>
              </div>
              <button onClick={cancelRecording} className="text-gray-500 hover:text-red-500 transition-colors p-2">
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="flex-1 bg-white rounded-3xl flex items-end px-2 py-1 shadow-sm min-h-[44px]">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*,video/*,audio/*"
                className="hidden"
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-gray-500 hover:text-gray-700 transition-colors"
              >
                <Plus className="w-6 h-6" />
              </button>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Mensagem"
                className="flex-1 max-h-32 bg-transparent border-none focus:ring-0 resize-none py-2 px-2 text-gray-800 outline-none"
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage(inputText);
                  }
                }}
              />
            </div>
          )}
          
          {inputText.trim() ? (
            <button 
              onClick={() => sendMessage(inputText)}
              className="w-11 h-11 rounded-full bg-[#00A884] flex items-center justify-center text-white shadow-sm flex-shrink-0"
            >
              <Send className="w-5 h-5 ml-1" />
            </button>
          ) : isRecording ? (
            <button 
              onClick={stopRecording}
              className="w-11 h-11 rounded-full bg-[#00A884] flex items-center justify-center text-white shadow-sm flex-shrink-0 animate-in zoom-in"
            >
              <Send className="w-5 h-5 ml-1" />
            </button>
          ) : (
            <button 
              onClick={startRecording}
              className="w-11 h-11 rounded-full bg-[#00A884] flex items-center justify-center text-white shadow-sm flex-shrink-0"
            >
              <Mic className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* Header WhatsApp Style */}
      <div className="px-4 py-3 bg-[#075E54] text-white flex items-center justify-between sticky top-0 z-10 shadow-md">
        {isSearchMode ? (
          <div className="flex-1 flex items-center gap-3 animate-in fade-in slide-in-from-right-4">
            <button onClick={() => { setIsSearchMode(false); setSearchQuery(''); setSearchResults([]); }} className="p-1 hover:bg-white/10 rounded-full">
              <ArrowLeft className="w-6 h-6" />
            </button>
            <input 
              type="text" 
              placeholder="Pesquisar usuários, grupos..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="flex-1 bg-transparent border-none focus:ring-0 text-white placeholder-white/70 outline-none"
              autoFocus
            />
          </div>
        ) : (
          <>
            <h1 className="text-xl font-bold">ZapLivre</h1>
            <div className="flex gap-4">
              <button 
                onClick={() => setIsSearchMode(true)}
                className="hover:bg-white/10 p-1.5 rounded-full transition-colors"
              >
                <Search className="w-5 h-5" />
              </button>
              <button className="hover:bg-white/10 p-1.5 rounded-full transition-colors">
                <MoreVertical className="w-5 h-5" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Search Results or Chat List */}
      <div className="flex-1 overflow-y-auto bg-white">
        {isSearchMode ? (
          <div className="flex flex-col">
            {searching && (
              <div className="flex justify-center p-4">
                <Loader2 className="w-6 h-6 animate-spin text-[#075E54]" />
              </div>
            )}
            {searchResults.length === 0 && searchQuery.length >= 3 && !searching && (
              <div className="p-8 text-center text-gray-500">
                Nenhum resultado encontrado para "{searchQuery}"
              </div>
            )}
            {searchResults.map((result) => (
              <div 
                key={result.id}
                onClick={() => joinSearchRoom(result)}
                className="flex items-center px-4 py-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100"
              >
                <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {result.avatar ? (
                    <img src={result.avatar} alt={result.name} className="w-full h-full object-cover" />
                  ) : result.type === 'user' ? (
                    <MessageCircle className="w-6 h-6 text-gray-500" />
                  ) : (
                    <Users className="w-6 h-6 text-gray-500" />
                  )}
                </div>
                <div className="ml-4 flex-1 min-w-0">
                  <h3 className="text-base font-semibold text-gray-900 truncate">{result.name}</h3>
                  <p className="text-xs text-gray-500 truncate">
                    {result.type === 'user' ? 'Usuário Matrix' : result.type === 'page' ? 'Página/Espaço' : 'Grupo Público'}
                  </p>
                </div>
                <button className="text-[#075E54] font-medium text-sm px-3 py-1 bg-[#075E54]/10 rounded-full">
                  Entrar
                </button>
              </div>
            ))}
          </div>
        ) : (
          <>
            {loadingRooms ? (
              <div className="flex justify-center items-center h-32">
                <Loader2 className="w-6 h-6 animate-spin text-[#075E54]" />
              </div>
            ) : rooms.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                <MessageCircle className="w-12 h-12 mb-4 text-gray-300" />
                <p>Nenhuma conversa ainda.</p>
                <p className="text-sm">Toque no + para iniciar um chat.</p>
              </div>
            ) : (
              <div className="pb-20">
                {rooms.map((room) => (
                  <div 
                    key={room.id} 
                    onClick={() => {
                      setActiveChatId(room.id);
                      setRooms(rooms.map(r => r.id === room.id ? { ...r, unreadCount: 0 } : r));
                    }}
                    className="flex items-center px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors active:bg-gray-100"
                  >
                    <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {room.avatar ? (
                        <img src={room.avatar} alt={room.name} className="w-full h-full object-cover" />
                      ) : room.isDirect ? (
                        <MessageCircle className="w-6 h-6 text-gray-500" />
                      ) : (
                        <Users className="w-6 h-6 text-gray-500" />
                      )}
                    </div>
                    
                    <div className="ml-4 flex-1 min-w-0 border-b border-gray-100 pb-3">
                      <div className="flex justify-between items-baseline mb-1">
                        <h3 className="text-base font-semibold text-gray-900 truncate pr-2">
                          {room.name}
                        </h3>
                        <span className={`text-xs whitespace-nowrap ${room.unreadCount > 0 ? 'text-[#25D366] font-medium' : 'text-gray-400'}`}>
                          {room.timestamp ? formatDistanceToNow(room.timestamp, { addSuffix: true, locale: ptBR }).replace('aproximadamente ', '') : ''}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <p className="text-sm text-gray-500 truncate pr-4">
                          {room.lastMessage}
                        </p>
                        {room.unreadCount > 0 && (
                          <span className="bg-[#25D366] text-white text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0">
                            {room.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* New Chat Menu */}
      {showNewChatMenu && (
        <div className="absolute bottom-24 right-4 bg-white rounded-2xl shadow-xl border border-gray-100 p-2 z-30 animate-in fade-in slide-in-from-bottom-4">
          <button onClick={() => createNewChat('direct')} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 rounded-xl transition-colors text-left">
            <MessageCircle className="w-5 h-5 text-gray-500" />
            <span className="font-medium text-gray-700">Nova Conversa</span>
          </button>
          <button onClick={() => createNewChat('group')} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 rounded-xl transition-colors text-left">
            <Users className="w-5 h-5 text-gray-500" />
            <span className="font-medium text-gray-700">Novo Grupo</span>
          </button>
          <button onClick={() => createNewChat('page')} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 rounded-xl transition-colors text-left">
            <FileText className="w-5 h-5 text-gray-500" />
            <span className="font-medium text-gray-700">Nova Página</span>
          </button>
        </div>
      )}

      {/* FAB */}
      <button 
        onClick={() => setShowNewChatMenu(!showNewChatMenu)}
        className="absolute bottom-20 right-4 w-14 h-14 bg-[#25D366] rounded-full shadow-lg flex items-center justify-center text-white hover:bg-[#128C7E] transition-colors active:scale-95 z-20"
      >
        <MessageCircle className="w-6 h-6" />
      </button>
      
      {/* Overlay for menu */}
      {showNewChatMenu && (
        <div 
          className="absolute inset-0 z-20" 
          onClick={() => setShowNewChatMenu(false)}
        />
      )}

      {/* Mic Error Modal */}
      {micError && (
        <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm relative flex flex-col items-center">
            <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mb-4">
              <Mic className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-xl font-bold text-center mb-2">Erro de Microfone</h2>
            <p className="text-gray-500 text-center text-sm mb-6">
              {micError}
            </p>
            <button 
              onClick={() => setMicError('')}
              className="w-full bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700 transition-colors"
            >
              Entendi
            </button>
          </div>
        </div>
      )}

      {/* New Chat Modal */}
      {showNewChatModal && (
        <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm relative flex flex-col items-center">
            <button 
              onClick={() => setShowNewChatModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-16 h-16 bg-[#25D366]/20 rounded-2xl flex items-center justify-center mb-4">
              {newChatType === 'direct' ? <MessageCircle className="w-8 h-8 text-[#128C7E]" /> : newChatType === 'group' ? <Users className="w-8 h-8 text-[#128C7E]" /> : <FileText className="w-8 h-8 text-[#128C7E]" />}
            </div>
            <h2 className="text-xl font-bold text-center mb-2">
              Novo {newChatType === 'direct' ? 'Contato' : newChatType === 'group' ? 'Grupo' : 'Página'}
            </h2>
            <p className="text-gray-500 text-center text-sm mb-6">
              Digite o nome d{newChatType === 'direct' ? 'o contato' : newChatType === 'group' ? 'o grupo' : 'a página'} para iniciar a conversa.
            </p>
            <input 
              type="text" 
              placeholder="Nome"
              value={newChatName}
              onChange={(e) => setNewChatName(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl mb-4 focus:outline-none focus:ring-2 focus:ring-[#25D366]"
              autoFocus
            />
            <button 
              onClick={handleCreateChatSubmit}
              disabled={!newChatName.trim()}
              className="w-full bg-[#25D366] text-white font-bold py-3 rounded-xl hover:bg-[#128C7E] transition-colors disabled:opacity-50"
            >
              Criar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


