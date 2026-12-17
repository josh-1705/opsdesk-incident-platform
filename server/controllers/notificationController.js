const mongoose = require('mongoose');
const Notification = require('../models/Notification');

function formatNotification(doc) {
  return {
    id: doc._id,
    type: doc.type,
    title: doc.title,
    message: doc.message,
    incidentObjectId: doc.incident,
    incidentId: doc.incidentId,
    isRead: Boolean(doc.isRead),
    readAt: doc.readAt,
    createdAt: doc.createdAt,
    actor:
      doc.actor && typeof doc.actor === 'object' && doc.actor._id
        ? {
            id: doc.actor._id,
            name: doc.actor.name,
            role: doc.actor.role,
          }
        : null,
  };
}

// GET /api/notifications
const getNotifications = async (req, res) => {
  const [items, unreadCount] = await Promise.all([
    Notification.find({ recipient: req.user._id })
      .populate('actor', 'name role')
      .sort({ createdAt: -1, _id: -1 })
      .limit(25)
      .lean(),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);

  return res.status(200).json({
    success: true,
    notifications: items.map(formatNotification),
    unreadCount,
  });
};

// PATCH /api/notifications/:id/read
const markNotificationRead = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid notification ID',
    });
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { isRead: true, readAt: new Date() } },
    { returnDocument: 'after' }
  ).populate('actor', 'name role');

  if (!notification) {
    return res.status(404).json({
      success: false,
      message: 'Notification not found',
    });
  }

  const unreadCount = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false,
  });

  return res.status(200).json({
    success: true,
    notification: formatNotification(notification),
    unreadCount,
  });
};

// PATCH /api/notifications/read-all
const markAllNotificationsRead = async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  return res.status(200).json({
    success: true,
    message: 'All notifications marked as read',
    unreadCount: 0,
  });
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
