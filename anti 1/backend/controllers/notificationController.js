const db = require('../data/db');

const getUserNotifications = (req, res) => {
  try {
    const user = req.user;
    const notifs = db.getNotifications(user.id);
    notifs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    res.json({
      success: true,
      count: notifs.length,
      unreadCount: notifs.filter(n => !n.read).length,
      notifications: notifs
    });
  } catch (err) {
    console.error('Error fetching notifications:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving notifications.' });
  }
};

const markAsRead = (req, res) => {
  try {
    const notifId = req.params.id;
    const updated = db.markNotificationRead(notifId);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    res.json({ success: true, notification: updated });
  } catch (err) {
    console.error('Error marking notification read:', err);
    res.status(500).json({ success: false, message: 'Server error updating notification.' });
  }
};

const clearAll = (req, res) => {
  try {
    db.clearNotifications(req.user.id);
    res.json({ success: true, message: 'Notifications cleared.' });
  } catch (err) {
    console.error('Error clearing notifications:', err);
    res.status(500).json({ success: false, message: 'Server error clearing notifications.' });
  }
};

module.exports = {
  getUserNotifications,
  markAsRead,
  clearAll
};
