const db = require('../data/db');

const getAdminStats = (req, res) => {
  try {
    const stations = db.getStations();
    const bookings = db.getBookings();
    const users = db.getUsers();
    const reports = db.getReports();

    const totalStations = stations.length;
    let activeStations = 0;
    let unavailableStations = 0;
    let totalPorts = 0;
    let availablePorts = 0;
    const connectorTypeCounts = {};

    stations.forEach(s => {
      totalPorts += s.totalPorts || 0;
      availablePorts += s.availablePorts || 0;
      if (s.operatingStatus === 'Online') {
        activeStations++;
      } else {
        unavailableStations++;
      }
      (s.chargerTypes || []).forEach(type => {
        connectorTypeCounts[type] = (connectorTypeCounts[type] || 0) + 1;
      });
    });

    const occupiedPorts = Math.max(0, totalPorts - availablePorts);

    // Bookings statistics
    const totalBookings = bookings.length;
    let totalRevenue = 0;
    let totalEnergyKWh = 0;
    const bookingsByStatus = {
      Confirmed: 0,
      Charging: 0,
      Completed: 0,
      Cancelled: 0
    };

    const stationUsageMap = {};
    stations.forEach(s => {
      stationUsageMap[s.id] = {
        id: s.id,
        name: s.name,
        city: s.city,
        bookingsCount: 0,
        revenue: 0,
        energyKWh: 0
      };
    });

    bookings.forEach(b => {
      if (b.status !== 'Cancelled') {
        totalRevenue += b.totalEstimatedPrice || 0;
        totalEnergyKWh += b.estimatedKWh || 0;
      }
      if (bookingsByStatus[b.status] !== undefined) {
        bookingsByStatus[b.status]++;
      } else {
        bookingsByStatus[b.status] = 1;
      }

      if (stationUsageMap[b.stationId]) {
        stationUsageMap[b.stationId].bookingsCount++;
        if (b.status !== 'Cancelled') {
          stationUsageMap[b.stationId].revenue += b.totalEstimatedPrice || 0;
          stationUsageMap[b.stationId].energyKWh += b.estimatedKWh || 0;
        }
      }
    });

    const activeUsers = users.filter(u => u.role === 'user').length;
    const pendingReports = reports.filter(r => r.status === 'Pending').length;

    res.json({
      success: true,
      stats: {
        totalStations,
        activeStations,
        unavailableStations,
        totalPorts,
        availablePorts,
        occupiedPorts,
        utilizationRatePercent: totalPorts > 0 ? Math.round((occupiedPorts / totalPorts) * 100) : 0,
        totalBookings,
        bookingsByStatus,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalEnergyKWh: Math.round(totalEnergyKWh * 10) / 10,
        activeUsers,
        totalUsers: users.length,
        totalReports: reports.length,
        pendingReports,
        connectorTypeCounts,
        stationUsage: Object.values(stationUsageMap),
        recentBookings: bookings.slice(0, 8),
        recentReports: reports.slice(0, 5)
      }
    });
  } catch (err) {
    console.error('Error computing admin statistics:', err);
    res.status(500).json({ success: false, message: 'Server error computing dashboard statistics.' });
  }
};

const getAllUsers = (req, res) => {
  try {
    const users = db.getUsers().map(u => {
      const { passwordHash: _, resetToken: __, ...safeUser } = u;
      const userBookings = db.findBookingsByUserId(u.id);
      return {
        ...safeUser,
        bookingsCount: userBookings.length,
        lastActive: userBookings.length > 0 ? userBookings[0].createdAt : u.createdAt
      };
    });
    res.json({ success: true, count: users.length, users });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ success: false, message: 'Server error fetching user list.' });
  }
};

const getAllBookings = (req, res) => {
  try {
    const bookings = db.getBookings();
    res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    console.error('Error fetching all bookings:', err);
    res.status(500).json({ success: false, message: 'Server error fetching bookings.' });
  }
};

const resetDatabase = (req, res) => {
  try {
    db.resetData();
    res.json({ success: true, message: 'Database reset to initial sample data successfully.' });
  } catch (err) {
    console.error('Error resetting database:', err);
    res.status(500).json({ success: false, message: 'Error resetting database.' });
  }
};

module.exports = {
  getAdminStats,
  getAllUsers,
  getAllBookings,
  resetDatabase
};
