import React from 'react';
import { Link, useLocation } from 'react-router';
import {
  LayoutDashboard,
  TrendingUp,
  TrendingDown,
  Heart,
  PiggyBank,
  X,
  Wallet,
  User,
  Settings,
} from 'lucide-react';
import { cn } from '../components/ui/utils';
import { useSession } from '../../lib/auth';
import { useT } from '../context/LanguageContext';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = true, onClose }) => {
  const location = useLocation();
  const { data: session } = useSession();
  const t = useT();

  const navItems = [
    { path: '/', label: t.sidebar.dashboard, icon: LayoutDashboard },
    { path: '/income', label: t.sidebar.income, icon: TrendingUp },
    { path: '/expenses', label: t.sidebar.expenses, icon: TrendingDown },
    { path: '/wishlist', label: t.sidebar.wishlist, icon: Heart },
    { path: '/savings', label: t.sidebar.savings, icon: PiggyBank },
    { path: '/wallet', label: t.sidebar.wallet, icon: Wallet },
    { path: '/settings', label: t.sidebar.settings, icon: Settings },
  ];

  const userName = session?.user?.name || 'User';
  const userEmail = session?.user?.email || '';

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 h-screen w-64 bg-white dark:bg-card border-r border-gray-200 dark:border-border z-50 transition-transform duration-300',
          'lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 dark:border-border">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center">
                <PiggyBank className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold text-gray-900 dark:text-foreground">FinanceApp</span>
            </div>
            <button
              onClick={onClose}
              className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-muted rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;

                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      onClick={onClose}
                      className={cn(
                        'flex items-center gap-3 px-3 py-3 sm:py-2.5 rounded-xl transition-all duration-200',
                        isActive
                          ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-medium'
                          : 'text-gray-700 dark:text-foreground hover:bg-gray-50 dark:hover:bg-muted/60'
                      )}
                    >
                      <Icon className="w-5 h-5" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-gray-200 dark:border-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-500/15 rounded-xl flex items-center justify-center">
                <User className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-900 dark:text-foreground truncate">{userName}</p>
                <p className="text-xs text-gray-500 dark:text-muted-foreground truncate">{userEmail}</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
