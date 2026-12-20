import React, { useState } from 'react';
import { Outlet } from 'react-router';
import { Sidebar } from '../components/Sidebar';
import { Topbar } from '../components/Topbar';
import { WhatsNewModal } from '../components/WhatsNewModal';
import { useWhatsNew } from '../hooks/useWhatsNew';

export const RootLayout: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { isOpen, dismiss } = useWhatsNew();

  return (
    <div className="min-h-screen bg-[#F9FAFB] dark:bg-background">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <div className="lg:pl-64">
        <Topbar onMenuClick={() => setIsSidebarOpen(!isSidebarOpen)} />

        <main className="p-4 lg:p-6">
          <Outlet />
        </main>
      </div>

      <WhatsNewModal isOpen={isOpen} onDismiss={dismiss} />
    </div>
  );
};
