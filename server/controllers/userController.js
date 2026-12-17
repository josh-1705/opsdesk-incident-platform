const mongoose = require('mongoose');
const User = require('../models/User');
const Incident = require('../models/Incident');
const { OPEN_STATUSES, RESOLVED_STATUSES } = require('../utils/incidentConstants');

const listUsers = async (req, res) => {
  const filter = {};
  if (req.user.role !== 'Admin' || req.query.includeInactive !== 'true') {
    filter.isActive = true;
  }

  if (req.query.assignable === 'true') {
    filter.role = { $in: ['Admin', 'Engineer'] };
  } else if (req.query.role && ['Admin', 'Engineer', 'Reporter'].includes(req.query.role)) {
    filter.role = req.query.role;
  }

  const users = await User.find(filter)
    .select('name email role avatar isActive createdAt')
    .sort({ role: 1, name: 1 })
    .lean();

  const incidentCounts = await Incident.aggregate([
    { $match: { isArchived: false, assignedTo: { $ne: null } } },
    {
      $group: {
        _id: '$assignedTo',
        activeCount: {
          $sum: {
            $cond: [{ $in: ['$status', OPEN_STATUSES] }, 1, 0],
          },
        },
        resolvedCount: {
          $sum: {
            $cond: [{ $in: ['$status', RESOLVED_STATUSES] }, 1, 0],
          },
        },
      },
    },
  ]);

  const countsMap = new Map(
    incidentCounts.map((entry) => [String(entry._id), entry])
  );

  const formattedUsers = users.map((user) => {
    const counts = countsMap.get(String(user._id));
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar || '',
      isActive: user.isActive !== false,
      activeAssigned: counts ? counts.activeCount : 0,
      resolvedCount: counts ? counts.resolvedCount : 0,
      createdAt: user.createdAt,
    };
  });

  return res.status(200).json({
    success: true,
    users: formattedUsers,
  });
};

// PATCH /api/users/:id (Admin only - update role or active status)
const updateUserAccess = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid user ID',
    });
  }

  if (String(req.params.id) === String(req.user._id)) {
    return res.status(400).json({
      success: false,
      message: 'Admins cannot modify their own role or deactivate their own account.',
    });
  }

  const targetUser = await User.findById(req.params.id).select('-password');
  if (!targetUser) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  const { role, isActive } = req.body;
  if (role !== undefined) {
    targetUser.role = role;
  }
  if (isActive !== undefined) {
    targetUser.isActive = Boolean(isActive);
  }

  await targetUser.save();

  return res.status(200).json({
    success: true,
    message: `Updated access for ${targetUser.name}`,
    user: {
      id: targetUser._id,
      name: targetUser.name,
      email: targetUser.email,
      role: targetUser.role,
      avatar: targetUser.avatar || '',
      isActive: targetUser.isActive,
      createdAt: targetUser.createdAt,
    },
  });
};

module.exports = { listUsers, updateUserAccess };
