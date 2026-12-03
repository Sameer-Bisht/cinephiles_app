import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Heart,
  MessageCircle,
  MessageSquare,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { notificationsApi } from '../api/notifications.api';
import { useSocketStore } from '../store/socketStore';

const formatNotificationText = (n) => {
  switch (n.type) {
    case 'follow':
      return 'started following you';
    case 'review_like':
      return 'liked your review';
    case 'review_comment':
      return 'commented on your review';
    case 'chat_request':
      return 'sent you a message request';
    case 'chat_message':
      return 'sent you a message';
    default:
      return 'interacted with you';
  }
};

const getNotificationIcon = (type) => {
  switch (type) {
    case 'follow':
      return { Icon: UserPlus, bg: 'bg-emerald-500/15 text-emerald-400' };
    case 'review_like':
      return { Icon: Heart, bg: 'bg-rose-500/15 text-rose-400' };
    case 'review_comment':
      return { Icon: MessageCircle, bg: 'bg-amber-500/15 text-amber-400' };
    case 'chat_message':
    case 'chat_request':
      return { Icon: MessageSquare, bg: 'bg-sky-500/15 text-sky-400' };
    default:
      return { Icon: Bell, bg: 'bg-teal-500/15 text-teal-400' };
  }
};

const getNotificationLink = (n) => {
  if (n.type === 'follow') return `/u/${n.actor?.username}`;
  if (n.type === 'chat_request' || n.type === 'chat_message') return `/chat?c=${n.entityId}`;
  if (n.meta?.tmdbId) return `/title/movie/${n.meta.tmdbId}`;
  return '/community';
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const handledOpenRef = useRef(false);
  const queryClient = useQueryClient();
  const socket = useSocketStore((s) => s.socket);

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.getAll(1),
    refetchInterval: 20000,
    refetchOnWindowFocus: true,
  });

  const markReadMutation = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  useEffect(() => {
    if (!socket) return;
    const onNew = () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    const onInbox = () => {
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    socket.on('notification:new', onNew);
    socket.on('chat:inbox_update', onInbox);
    return () => {
      socket.off('notification:new', onNew);
      socket.off('chat:inbox_update', onInbox);
    };
  }, [socket, queryClient]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      const clickedButton = buttonRef.current?.contains(e.target);
      const clickedPanel = panelRef.current?.contains(e.target);
      if (!clickedButton && !clickedPanel) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const unreadCount = data?.unreadCount || 0;
  const items = data?.results || [];

  // Mark as seen once per open so notifications are read immediately and removed after 2 views
  useEffect(() => {
    if (!open) {
      handledOpenRef.current = false;
      return;
    }
    if (!handledOpenRef.current && items.length > 0 && !markReadMutation.isPending) {
      handledOpenRef.current = true;
      markReadMutation.mutate();
    }
  }, [open, items.length, markReadMutation]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-900 hover:text-white md:h-9 md:w-9"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5 md:h-4 md:w-4" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-500 px-1 text-[10px] font-bold text-slate-950">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-50">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-[2px] sm:bg-transparent sm:backdrop-blur-none"
              onClick={() => setOpen(false)}
            />

            {/* Notification Sheet (mobile) / Popover (desktop) */}
            <div
              ref={panelRef}
              className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-slate-800 bg-[#0d111a] shadow-2xl sm:inset-x-auto sm:right-6 sm:top-16 sm:w-96"
            >
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">Notifications</span>
                  {items.length > 0 && (
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                      {items.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white sm:hidden"
                  aria-label="Close notifications"
                >
                  <X className="h-4 w-4" />
                </button>
                <span className="hidden text-[11px] text-slate-500 sm:inline">
                  Auto-clears after 2 views
                </span>
              </div>

              <div className="max-h-[70vh] divide-y divide-slate-800/70 overflow-y-auto sm:max-h-96">
                {items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                    <Bell className="h-6 w-6 text-slate-600" />
                    <p className="text-xs text-slate-400">You're all caught up!</p>
                  </div>
                ) : (
                  items.map((n) => {
                    const { Icon, bg } = getNotificationIcon(n.type);
                    return (
                      <Link
                        key={n._id}
                        to={getNotificationLink(n)}
                        onClick={() => setOpen(false)}
                        className={`flex items-start gap-3 px-4 py-3.5 text-xs transition hover:bg-slate-900/90 ${
                          n.isRead ? 'text-slate-300' : 'bg-teal-500/8 text-white'
                        }`}
                      >
                        <div className="relative shrink-0">
                          {n.actor?.avatarUrl ? (
                            <img
                              src={n.actor.avatarUrl}
                              alt={n.actor.displayName || n.actor.username}
                              className="h-9 w-9 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-slate-400">
                              <UserIcon className="h-4 w-4" />
                            </div>
                          )}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-2 ring-[#0d111a] ${bg}`}
                          >
                            <Icon className="h-2.5 w-2.5" />
                          </span>
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="leading-snug">
                            <span className="font-semibold text-white">
                              @{n.actor?.username || 'someone'}
                            </span>{' '}
                            {formatNotificationText(n)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </div>

                        {!n.isRead && (
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal-400" />
                        )}
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
