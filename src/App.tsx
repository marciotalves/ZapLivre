import React, { useState, useEffect } from 'react';
import { MessageCircle, Compass, PlaySquare, User } from 'lucide-react';
import ChatTab from './components/ChatTab';
import MomentsTab from './components/MomentsTab';
import FlashTab from './components/FlashTab';
import ProfileTab from './components/ProfileTab';
import LoginScreen from './components/LoginScreen';

export default function App() {
  const [activeTab, setActiveTab] = useState('chats');
  const [isMatrixLoggedIn, setIsMatrixLoggedIn] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('matrix_access_token');
    if (token) {
      setIsMatrixLoggedIn(true);
    }
    setIsChecking(false);
  }, []);

  if (isChecking) {
    return <div className="min-h-screen bg-gray-900 flex items-center justify-center"></div>;
  }

  if (!isMatrixLoggedIn) {
    return <LoginScreen onLogin={() => setIsMatrixLoggedIn(true)} />;
  }

  return (
    <div className="flex justify-center bg-gray-900 min-h-screen">
      {/* Mobile App Container */}
      <div className="w-full max-w-md bg-white h-[100dvh] flex flex-col relative shadow-2xl overflow-hidden">
        
        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden relative">
          {activeTab === 'chats' && <ChatTab />}
          {activeTab === 'moments' && <MomentsTab />}
          {activeTab === 'flash' && <FlashTab />}
          {activeTab === 'profile' && <ProfileTab onLogout={() => setIsMatrixLoggedIn(false)} />}
        </div>

        {/* Bottom Navigation Bar */}
        <div className="bg-gray-50 border-t border-gray-200 flex justify-around items-center pb-safe pt-1 z-50">
          <NavItem 
            icon={<MessageCircle className="w-6 h-6" />} 
            label="Conversas" 
            isActive={activeTab === 'chats'} 
            onClick={() => setActiveTab('chats')} 
          />
          <NavItem 
            icon={<Compass className="w-6 h-6" />} 
            label="Momentos" 
            isActive={activeTab === 'moments'} 
            onClick={() => setActiveTab('moments')} 
          />
          <NavItem 
            icon={<PlaySquare className="w-6 h-6" />} 
            label="Flash" 
            isActive={activeTab === 'flash'} 
            onClick={() => setActiveTab('flash')} 
          />
          <NavItem 
            icon={<User className="w-6 h-6" />} 
            label="Eu" 
            isActive={activeTab === 'profile'} 
            onClick={() => setActiveTab('profile')} 
          />
        </div>
      </div>
    </div>
  );
}

function NavItem({ icon, label, isActive, onClick }: { icon: React.ReactNode, label: string, isActive: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`flex flex-col items-center justify-center w-full py-2 gap-1 transition-colors ${
        isActive ? 'text-green-500' : 'text-gray-500 hover:text-gray-900'
      }`}
    >
      <div className={`${isActive ? 'scale-110' : 'scale-100'} transition-transform duration-200`}>
        {icon}
      </div>
      <span className="text-[10px] font-medium">{label}</span>
    </button>
  );
}

