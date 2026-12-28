import React from 'react';
import { Menu, Bell, Search, LogOut, User, Eye, EyeOff, Moon, Sun, TrendingUp, TrendingDown, Wallet, PiggyBank, ListChecks, Receipt } from 'lucide-react';
import { signOut } from '../../lib/auth';
import { useSession } from '../../lib/auth';
import { useNavigate } from 'react-router';
import { useLanguage, useT } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useBalanceVisibility } from '../context/BalanceVisibilityContext';
import { useNotifications } from '../context/NotificationContext';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { ScrollArea } from './ui/scroll-area';
import type { Notification } from '../../lib/api';

interface TopbarProps {
  onMenuClick: () => void;
}

function timeAgo(dateStr: string, t: ReturnType<typeof useT>): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000)
  if (diff < 60) return t.notifications.justNow
  const mins = Math.floor(diff / 60)
  if (mins < 60) return t.notifications.minutesAgo(mins)
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return t.notifications.hoursAgo(hrs)
  return t.notifications.daysAgo(Math.floor(hrs / 24))
}

function notifLabel(n: Notification, t: ReturnType<typeof useT>): string {
  const map = t.notifications as unknown as Record<string, Record<string, string>>
  const entityMap = map[n.entity]
  const label = entityMap?.[n.action] ?? `${n.entity} ${n.action}`

  const meta = n.meta as Record<string, unknown>
  const parts: string[] = [label]
  if (meta.name) parts.push(`— ${meta.name}`)
  else if (meta.category) parts.push(`— ${meta.category}`)
  else if (meta.goalName) parts.push(`— ${meta.goalName}`)
  if (meta.amount) parts.push(`(Rp ${Number(meta.amount).toLocaleString('id-ID')})`)
  return parts.join(' ')
}

const entityIcon: Record<Notification['entity'], React.ReactNode> = {
  income: <TrendingUp className="w-4 h-4 text-green-500 dark:text-green-400" />,
  expense: <TrendingDown className="w-4 h-4 text-red-500 dark:text-red-400" />,
  wallet: <Wallet className="w-4 h-4 text-blue-500 dark:text-blue-400" />,
  saving: <PiggyBank className="w-4 h-4 text-purple-500 dark:text-purple-400" />,
  wishlist: <ListChecks className="w-4 h-4 text-yellow-500 dark:text-yellow-400" />,
  budget: <Receipt className="w-4 h-4 text-orange-500 dark:text-orange-400" />,
}

export const Topbar: React.FC<TopbarProps> = ({ onMenuClick }) => {
  const { data: session } = useSession();
  const navigate = useNavigate();
  const { lang, setLang } = useLanguage();
  const t = useT();
  const { isHidden, toggle } = useBalanceVisibility();
  const { isDark, toggleTheme } = useTheme();
  const { notifications, unreadCount, markAllRead, clearAll } = useNotifications();
  const [open, setOpen] = React.useState(false);

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (err) {
      console.error('signOut error:', err);
    }
    navigate('/login');
  };

  const handleOpenChange = async (next: boolean) => {
    setOpen(next);
    if (next && unreadCount > 0) {
      await markAllRead();
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-card border-b border-gray-200 dark:border-border">
      <div className="flex items-center justify-between px-4 py-3 lg:px-6">
        {/* Left Section */}
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-muted rounded-lg transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Search */}
          <div className="hidden sm:flex items-center gap-2 bg-gray-50 dark:bg-muted/60 px-3 py-2 rounded-xl w-64 lg:w-96">
            <Search className="w-4 h-4 text-gray-400 dark:text-muted-foreground" />
            <input
              type="text"
              placeholder={t.topbar.searchPlaceholder}
              className="bg-transparent outline-none text-sm w-full text-gray-700 dark:text-foreground placeholder:text-gray-400 dark:placeholder:text-muted-foreground"
            />
          </div>
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-3">
          {/* Language Toggle */}
          <div className="flex items-center rounded-lg border border-gray-200 dark:border-border overflow-hidden text-xs font-medium">
            <button
              onClick={() => setLang('id')}
              className={`px-2.5 py-1.5 transition-colors ${
                lang === 'id'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-card text-gray-500 dark:text-muted-foreground hover:bg-gray-50 dark:hover:bg-muted/60'
              }`}
            >
              ID
            </button>
            <button
              onClick={() => setLang('en')}
              className={`px-2.5 py-1.5 transition-colors ${
                lang === 'en'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-card text-gray-500 dark:text-muted-foreground hover:bg-gray-50 dark:hover:bg-muted/60'
              }`}
            >
              EN
            </button>
          </div>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            aria-label={isDark ? t.topbar.themeToLight : t.topbar.themeToDark}
            aria-pressed={isDark}
            title={isDark ? t.topbar.themeToLight : t.topbar.themeToDark}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-muted dark:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {isDark ? (
              <Sun className="w-5 h-5 text-gray-600 dark:text-muted-foreground dark:text-muted-foreground" />
            ) : (
              <Moon className="w-5 h-5 text-gray-600 dark:text-muted-foreground dark:text-muted-foreground" />
            )}
          </button>

          <button
            onClick={toggle}
            className="p-2 hover:bg-gray-100 dark:hover:bg-muted rounded-lg transition-colors"
            title={isHidden ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
          >
            {isHidden ? (
              <EyeOff className="w-5 h-5 text-gray-600 dark:text-muted-foreground" />
            ) : (
              <Eye className="w-5 h-5 text-gray-600 dark:text-muted-foreground" />
            )}
          </button>

          {/* Notification Bell */}
          <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>
              <button className="p-2 hover:bg-gray-100 dark:hover:bg-muted rounded-lg transition-colors relative">
                <Bell className="w-5 h-5 text-gray-600 dark:text-muted-foreground" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-0.5 bg-red-500 rounded-full flex items-center justify-center text-white text-[10px] font-bold leading-none">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" collisionPadding={8} className="w-[calc(100vw-1rem)] sm:w-80 p-0">
              <div className="flex items-center justify-between px-4 py-3 border-b">
                <span className="font-semibold text-sm text-gray-800 dark:text-foreground">{t.notifications.title}</span>
                {notifications.length > 0 && (
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        onClick={() => markAllRead()}
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 transition-colors"
                      >
                        {t.notifications.markAllRead}
                      </button>
                    )}
                    <button
                      onClick={() => clearAll()}
                      className="text-xs text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                    >
                      {t.notifications.clearAll}
                    </button>
                  </div>
                )}
              </div>
              <ScrollArea className="max-h-80">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-400 dark:text-muted-foreground">
                    {t.notifications.empty}
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-border">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                          !n.read ? 'bg-indigo-50/60 dark:bg-indigo-500/10' : 'bg-white dark:bg-card'
                        }`}
                      >
                        <div className="mt-0.5 flex-shrink-0">
                          {entityIcon[n.entity]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-700 dark:text-foreground leading-snug">
                            {notifLabel(n, t)}
                          </p>
                          <p className="text-[10px] text-gray-400 dark:text-muted-foreground mt-0.5">
                            {timeAgo(n.createdAt, t)}
                          </p>
                        </div>
                        {!n.read && (
                          <span className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </PopoverContent>
          </Popover>

          {/* User Menu */}
          <div className="flex items-center gap-2 pl-3 border-l border-gray-200 dark:border-border">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-sm font-medium text-gray-700 dark:text-foreground">
                {session?.user?.name || 'User'}
              </span>
              <span className="text-xs text-gray-500 dark:text-muted-foreground">
                {session?.user?.email || ''}
              </span>
            </div>
            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-500/15 flex items-center justify-center">
              <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors group"
              title={t.topbar.logout}
            >
              <LogOut className="w-4 h-4 text-gray-500 dark:text-muted-foreground group-hover:text-red-600 dark:group-hover:text-red-400" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
