import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Home, MessageSquare, Search, Users, User as UserIcon } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { chatApi } from '../api/chat.api';

export function MobileBottomNav() {
  const { user } = useAuthStore();
  const { pathname } = useLocation();

  const conversationsQuery = useQuery({
    queryKey: ['chat', 'conversations'],
    queryFn: chatApi.getConversations,
    enabled: Boolean(user),
  });

  const unreadMessages = (conversationsQuery.data || []).reduce(
    (sum, c) => sum + (c.myUnreadCount || 0),
    0
  );

  const profilePath = user ? `/u/${user.username}` : '/login';

  const items = [
    { to: '/', label: 'Home', icon: Home, match: (p) => p === '/' },
    { to: '/search', label: 'Search', icon: Search, match: (p) => p.startsWith('/search') },
    { to: '/community', label: 'Feed', icon: Users, match: (p) => p.startsWith('/community') },
    {
      to: '/chat',
      label: 'Messages',
      icon: MessageSquare,
      match: (p) => p.startsWith('/chat'),
      badge: unreadMessages,
    },
  ];

  const isProfileActive = user
    ? pathname.toLowerCase() === `/u/${user.username.toLowerCase()}`
    : pathname === '/login';

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/80 bg-[#0a0d14]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        {items.map(({ to, label, icon: Icon, match, badge }) => {
          const active = match(pathname);
          return (
            <Link
              key={to}
              to={to}
              aria-label={label}
              className={`relative flex h-full flex-col items-center justify-center gap-1 transition ${
                active ? 'text-teal-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="relative">
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                {badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-500 px-1 text-[9px] font-bold text-slate-950">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-medium leading-none">{label}</span>
            </Link>
          );
        })}

        <Link
          to={profilePath}
          aria-label="Profile"
          className={`flex h-full flex-col items-center justify-center gap-1 transition ${
            isProfileActive ? 'text-teal-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.displayName || user.username}
              className={`h-5 w-5 rounded-full object-cover ${
                isProfileActive ? 'ring-2 ring-teal-400' : 'ring-1 ring-slate-700'
              }`}
            />
          ) : (
            <UserIcon className={`h-5 w-5 ${isProfileActive ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
          )}
          <span className="text-[10px] font-medium leading-none">
            {user ? 'Profile' : 'Log in'}
          </span>
        </Link>
      </div>
    </nav>
  );
}
