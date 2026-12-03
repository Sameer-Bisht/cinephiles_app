import { Notification } from '../models/Notification.js';
import { getIO } from '../sockets/index.js';

export const createNotification = async ({
  recipientId,
  actorId,
  type,
  entityId = null,
  meta = {},
}) => {
  if (!recipientId || !actorId || recipientId.toString() === actorId.toString()) {
    return null;
  }

  const notification =
    type === 'chat_message' && entityId
      ? await Notification.findOneAndUpdate(
          { recipient: recipientId, actor: actorId, type: 'chat_message', entityId },
          {
            $set: {
              isRead: false,
              seenCount: 0,
              meta,
              createdAt: new Date(),
            },
          },
          { upsert: true, new: true }
        )
      : await Notification.create({
          recipient: recipientId,
          actor: actorId,
          type,
          entityId,
          meta,
        });

  const populated = await notification.populate('actor', 'username displayName avatarUrl');

  const io = getIO();
  if (io) {
    io.to(`user:${recipientId.toString()}`).emit('notification:new', {
      notification: populated,
    });
  }

  return populated;
};

export const getMyNotifications = async (userId, page = 1, limit = 20) => {
  const safeLimit = Math.min(Math.max(limit, 1), 50);
  const safePage = Math.max(page, 1);
  const skip = (safePage - 1) * safeLimit;

  const [results, unreadCount, total] = await Promise.all([
    Notification.find({ recipient: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('actor', 'username displayName avatarUrl')
      .lean(),
    Notification.countDocuments({ recipient: userId, isRead: false }),
    Notification.countDocuments({ recipient: userId }),
  ]);

  return {
    results,
    unreadCount,
    page: safePage,
    totalPages: Math.ceil(total / safeLimit) || 1,
  };
};

export const markNotificationsRead = async (userId) => {
  // Remove notifications that were already seen twice, then increment seenCount for the rest
  await Notification.deleteMany({ recipient: userId, seenCount: { $gte: 2 } });
  await Notification.updateMany(
    { recipient: userId },
    { $set: { isRead: true }, $inc: { seenCount: 1 } }
  );
  return { unreadCount: 0 };
};
