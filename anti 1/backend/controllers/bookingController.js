const db = require('../data/db');
const { formatInr } = require('../config/currencyConfig');

const createBooking = (req, res) => {
  try {
    const user = req.user;
    const {
      stationId,
      slot,
      connectorType,
      date,
      timeSlot,
      durationMinutes,
      batteryAtBooking,
      targetBattery,
      estimatedKWh,
      totalEstimatedPrice
    } = req.body;

    if (!stationId || !date || !timeSlot) {
      return res.status(400).json({
        success: false,
        message: 'Station, reservation date, and time slot are required.'
      });
    }

    const station = db.findStationById(stationId);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Charging station not found.' });
    }

    if (station.operatingStatus === 'Maintenance') {
      return res.status(400).json({
        success: false,
        message: 'This charging station is currently under maintenance and cannot accept new reservations.'
      });
    }

    const assignedSlot = slot || (station.connectors && station.connectors.find(c => c.status === 'Available')?.slot) || 'Slot 1';

    // SERVER-SIDE DUPLICATE BOOKING CONFLICT PREVENTION:
    // Prevent duplicate bookings for the same connector bay and time slot on that date
    const existingBookings = db.getBookings();
    const isConflict = existingBookings.some(b =>
      b.stationId === stationId &&
      b.date === date &&
      b.timeSlot === timeSlot &&
      b.slot === assignedSlot &&
      b.status !== 'Cancelled'
    );

    if (isConflict) {
      return res.status(409).json({
        success: false,
        message: `Reservation Conflict: ${assignedSlot} at "${station.name}" is already reserved for ${date} (${timeSlot}). Please select another bay or a different time window.`
      });
    }

    if (station.availablePorts <= 0 && station.operatingStatus !== 'Online') {
      return res.status(400).json({ success: false, message: 'No bays are currently available at this station.' });
    }

    const bookingId = 'BK-' + Math.floor(100000 + Math.random() * 900000);
    const qrToken = `EV-${station.id.toUpperCase()}-${bookingId}-${Date.now().toString(36).toUpperCase()}`;

    // Mark specific connector bay as occupied
    if (station.connectors && assignedSlot) {
      const conn = station.connectors.find(c => c.slot === assignedSlot);
      if (conn) {
        conn.status = 'Occupied';
      }
    }
    const newAvailable = Math.max(0, station.availablePorts - 1);
    db.updateStation(station.id, {
      availablePorts: newAvailable,
      connectors: station.connectors
    });

    const parsedKWh = parseFloat(estimatedKWh) || 30.0;
    const calculatedPrice = parseFloat(totalEstimatedPrice) || Math.round(parsedKWh * station.pricePerKWh * 100) / 100;

    const newBooking = {
      id: bookingId,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      stationId: station.id,
      stationName: station.name,
      stationLocation: station.location,
      stationCoordinates: station.coordinates,
      slot: assignedSlot,
      connectorType: connectorType || (station.chargerTypes && station.chargerTypes[0]) || 'CCS2',
      powerKW: station.chargingSpeed,
      date,
      timeSlot,
      durationMinutes: parseInt(durationMinutes, 10) || 45,
      batteryAtBooking: batteryAtBooking !== undefined ? Number(batteryAtBooking) : (user.vehicle ? user.vehicle.currentBatteryPercent : 30),
      targetBattery: targetBattery !== undefined ? Number(targetBattery) : 85,
      estimatedKWh: parsedKWh,
      totalEstimatedPrice: calculatedPrice,
      status: 'Confirmed', // Confirmed, Charging, Completed, Cancelled
      createdAt: new Date().toISOString(),
      qrToken
    };

    db.addBooking(newBooking);

    // Record notification for user
    db.addNotification({
      id: 'notif_' + Date.now(),
      userId: user.id,
      type: 'booking_confirmed',
      title: `Reservation Confirmed: ${bookingId}`,
      message: `Your bay ${assignedSlot} at ${station.name} is confirmed for ${date} (${timeSlot}).`,
      timestamp: new Date().toISOString(),
      read: false
    });

    res.status(201).json({
      success: true,
      message: 'Charging slot reserved successfully!',
      booking: newBooking
    });
  } catch (err) {
    console.error('Booking creation error:', err);
    res.status(500).json({ success: false, message: 'Server error processing booking.' });
  }
};

const getUserBookings = (req, res) => {
  try {
    const bookings = db.findBookingsByUserId(req.user.id);
    res.json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    console.error('Error fetching user bookings:', err);
    res.status(500).json({ success: false, message: 'Server error fetching bookings.' });
  }
};

const getBookingById = (req, res) => {
  try {
    const booking = db.findBookingById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    if (booking.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access forbidden to this booking.' });
    }
    res.json({ success: true, booking });
  } catch (err) {
    console.error('Error getting booking:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving booking.' });
  }
};

const updateBookingStatus = (req, res) => {
  try {
    const bookingId = req.params.id;
    const { status } = req.body;
    const validStatuses = ['Confirmed', 'Charging', 'Completed', 'Cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid booking status. Must be one of: ${validStatuses.join(', ')}` });
    }

    const booking = db.findBookingById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    // Role check: User can modify their own bookings; Admin can modify any booking
    if (booking.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized to modify this reservation.' });
    }

    const previousStatus = booking.status;
    if (previousStatus === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Cancelled reservations cannot be modified.' });
    }

    const updated = db.updateBooking(bookingId, { status });

    // When a booking transitions to Cancelled or Completed from Confirmed/Charging, free up the station bay
    if ((status === 'Cancelled' || status === 'Completed') && previousStatus !== 'Cancelled' && previousStatus !== 'Completed') {
      const station = db.findStationById(booking.stationId);
      if (station) {
        if (station.connectors && booking.slot) {
          const conn = station.connectors.find(c => c.slot === booking.slot);
          if (conn) conn.status = 'Available';
        }
        const newAvail = Math.min(station.totalPorts, (station.availablePorts || 0) + 1);
        db.updateStation(station.id, {
          availablePorts: newAvail,
          connectors: station.connectors
        });
      }
    }

    // Notify user of status update
    db.addNotification({
      id: 'notif_' + Date.now(),
      userId: booking.userId,
      type: `booking_${status.toLowerCase()}`,
      title: `Booking ${status}: ${booking.id}`,
      message: status === 'Cancelled'
        ? `Your reservation at ${booking.stationName} was cancelled and the charging slot released.`
        : status === 'Charging'
        ? `Charging session active at ${booking.stationName} (${booking.slot}).`
        : `Charging completed at ${booking.stationName}. Thank you for using VoltNex!`,
      timestamp: new Date().toISOString(),
      read: false
    });

    res.json({
      success: true,
      message: `Booking status updated to ${status}.`,
      booking: updated
    });
  } catch (err) {
    console.error('Error updating booking status:', err);
    res.status(500).json({ success: false, message: 'Server error updating booking status.' });
  }
};

module.exports = {
  createBooking,
  getUserBookings,
  getBookingById,
  updateBookingStatus
};
