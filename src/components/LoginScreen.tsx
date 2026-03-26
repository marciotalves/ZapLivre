import React, { useState } from 'react';
import { MessageSquare, Loader2, Video, Share2, ArrowRight, CheckCircle2 } from 'lucide-react';

type Platform = 'matrix' | 'loops' | 'friendica';

export default function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [activePlatform, setActivePlatform] = useState<Platform>('matrix');
  const [instance, setInstance] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const platforms = [
    { id: 'matrix' as Platform, name: 'Matrix', icon: MessageSquare, color: 'bg-green-500', desc: 'Chat e Grupos' },
    { id: 'loops' as Platform, name: 'Loops', icon: Video, color: 'bg-pink-500', desc: 'Vídeos Curtos' },
    { id: 'friendica' as Platform, name: 'Friendica', icon: Share2, color: 'bg-blue-500', desc: 'Rede Social' },
  ];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      if (activePlatform === 'matrix') {
        const server = instance || 'https://matrix.org';
        const response = await fetch(`${server}/_matrix/client/v3/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'm.login.password',
            identifier: { type: 'm.id.user', user: username },
            password: password
          })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Erro no Matrix');

        localStorage.setItem('matrix_access_token', data.access_token);
        localStorage.setItem('matrix_user_id', data.user_id);
        localStorage.setItem('matrix_instance', server);
        setSuccess(true);
      } else {
        // Mastodon-compatible login (Loops/Friendica)
        // Note: For production, OAuth is better, but implementing password grant for simplicity as requested
        const server = instance.startsWith('http') ? instance : `https://${instance}`;
        
        // 1. Register App (Simplified for demo/real use if instance allows)
        const regRes = await fetch(`${server}/api/v1/apps`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_name: 'ZapLivre',
            redirect_uris: window.location.origin,
            scopes: 'read write follow push',
            website: 'https://zaplivre.app'
          })
        });
        
        if (!regRes.ok) throw new Error('Falha ao registrar aplicativo na instância');
        const appData = await regRes.json();

        // 2. Get Token via Password Grant
        const tokenRes = await fetch(`${server}/oauth/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grant_type: 'password',
            username: username,
            password: password,
            client_id: appData.client_id,
            client_secret: appData.client_secret,
            scope: 'read write follow push'
          })
        });

        const tokenData = await tokenRes.json();
        if (!tokenRes.ok) throw new Error(tokenData.error_description || 'Credenciais inválidas');

        localStorage.setItem(`${activePlatform}_access_token`, tokenData.access_token);
        localStorage.setItem(`${activePlatform}_instance`, server);
        setSuccess(true);
      }
      
      // If Matrix is logged in, we can proceed to main app
      if (localStorage.getItem('matrix_access_token')) {
        setTimeout(() => onLogin(), 1000);
      }
    } catch (err: any) {
      console.error(`${activePlatform} login failed`, err);
      setError(err.message || 'Erro de conexão');
    } finally {
      setLoading(false);
    }
  };

  const isMatrixLoggedIn = !!localStorage.getItem('matrix_access_token');

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-gray-900 w-full overflow-y-auto">
      <div className="w-full max-w-md bg-white p-8 rounded-3xl shadow-2xl border border-gray-100 my-8">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 bg-green-500 rounded-2xl flex items-center justify-center shadow-lg transform rotate-3">
            <MessageSquare className="w-8 h-8 text-white -rotate-3" />
          </div>
        </div>
        <h2 className="text-3xl font-bold text-center text-gray-800 mb-1">ZapLivre</h2>
        <p className="text-center text-gray-500 mb-8 text-sm">Conecte suas contas descentralizadas</p>
        
        <div className="grid grid-cols-3 gap-3 mb-8">
          {platforms.map((p) => (
            <button
              key={p.id}
              onClick={() => { setActivePlatform(p.id); setError(''); setSuccess(false); }}
              className={`flex flex-col items-center p-3 rounded-2xl border-2 transition-all ${
                activePlatform === p.id 
                  ? 'border-gray-800 bg-gray-50' 
                  : 'border-transparent hover:bg-gray-50'
              }`}
            >
              <div className={`w-10 h-10 ${p.color} rounded-xl flex items-center justify-center text-white mb-2 shadow-sm`}>
                <p.icon className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-gray-700">{p.name}</span>
              {localStorage.getItem(`${p.id}_access_token`) && (
                <CheckCircle2 className="w-3 h-3 text-green-500 mt-1" />
              )}
            </button>
          ))}
        </div>

        <div className="bg-gray-50 p-4 rounded-2xl mb-6">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Status</p>
          <p className="text-sm text-gray-600">
            {activePlatform === 'matrix' 
              ? 'O Matrix é obrigatório para as funções de chat.' 
              : `Conecte ao ${activePlatform} para ver seu feed real.`}
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Instância / Servidor</label>
            <input
              type="text"
              value={instance}
              onChange={(e) => setInstance(e.target.value)}
              placeholder={activePlatform === 'matrix' ? 'matrix.org' : 'ex: loops.video ou friendica.social'}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-gray-800 focus:border-transparent outline-none transition-all bg-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Usuário</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Seu nome de usuário"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-gray-800 focus:border-transparent outline-none transition-all bg-white"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-gray-800 focus:border-transparent outline-none transition-all bg-white"
              required
            />
          </div>
          
          {error && <p className="text-red-500 text-xs text-center font-medium">{error}</p>}
          {success && <p className="text-green-600 text-xs text-center font-medium">Conectado com sucesso!</p>}
          
          <button
            type="submit"
            disabled={loading}
            className={`w-full text-white font-bold py-3.5 rounded-xl transition-all flex items-center justify-center disabled:opacity-70 shadow-lg mt-2 ${
              activePlatform === 'matrix' ? 'bg-green-500 hover:bg-green-600 shadow-green-100' :
              activePlatform === 'loops' ? 'bg-pink-500 hover:bg-pink-600 shadow-pink-100' :
              'bg-blue-500 hover:bg-blue-600 shadow-blue-100'
            }`}
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : `Conectar ao ${activePlatform}`}
          </button>
        </form>

        {isMatrixLoggedIn && (
          <button
            onClick={onLogin}
            className="w-full mt-6 flex items-center justify-center gap-2 text-gray-500 hover:text-gray-800 font-semibold transition-colors group"
          >
            Pular para o App <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        )}
      </div>
    </div>
  );
}
