const db = require('../data/db');

// User or Driver: Submit a new station issue report
const createReport = (req, res) => {
  try {
    const user = req.user;
    const { stationId, slot, issueType, description, severity } = req.body;

    if (!stationId || !issueType || !description) {
      return res.status(400).json({
        success: false,
        message: 'Station, issue category, and detailed description are required.'
      });
    }

    const station = db.findStationById(stationId);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Charging station not found.' });
    }

    const validSeverities = ['Low', 'Medium', 'High', 'Critical'];
    const chosenSeverity = validSeverities.includes(severity) ? severity : 'Medium';

    const reportId = 'rep_' + Date.now();
    const newReport = {
      id: reportId,
      stationId: station.id,
      stationName: station.name,
      stationLocation: station.location,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      slot: slot || 'General Station Issue',
      issueType,
      description: description.trim(),
      severity: chosenSeverity,
      status: 'Pending', // Pending, In Progress, Resolved, Dismissed
      createdAt: new Date().toISOString()
    };

    db.addReport(newReport);

    // If critical, optionally flag station
    if (chosenSeverity === 'Critical') {
      db.updateStation(station.id, {
        operatingStatus: 'Maintenance'
      });
    }

    // Trigger alert notification for system administrators
    db.addNotification({
      id: 'notif_admin_' + Date.now(),
      userId: 'usr_admin',
      type: 'station_issue',
      title: `Fault Alert: ${station.name} (${chosenSeverity})`,
      message: `${user.name} reported [${issueType}]: ${description.substring(0, 80)}`,
      timestamp: new Date().toISOString(),
      read: false
    });

    res.status(201).json({
      success: true,
      message: 'Issue report submitted successfully. Station maintenance team has been alerted.',
      report: newReport
    });
  } catch (err) {
    console.error('Error submitting station report:', err);
    res.status(500).json({ success: false, message: 'Server error processing issue report.' });
  }
};

// Admin: Get all station reports
const getAllReports = (req, res) => {
  try {
    const reports = db.getReports();
    reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, count: reports.length, reports });
  } catch (err) {
    console.error('Error fetching reports:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving reports.' });
  }
};

// Admin: Update report status (e.g. In Progress, Resolved) and optional station status
const updateReportStatus = (req, res) => {
  try {
    const reportId = req.params.id;
    const { status, resolutionNotes, setStationStatus } = req.body;

    const report = db.findReportById(reportId);
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    const updates = {};
    if (status) updates.status = status;
    if (resolutionNotes) updates.resolutionNotes = resolutionNotes;
    if (status === 'Resolved') updates.resolvedAt = new Date().toISOString();

    const updated = db.updateReport(reportId, updates);

    // If admin requests station status change as part of resolution
    if (setStationStatus && report.stationId) {
      db.updateStation(report.stationId, { operatingStatus: setStationStatus });
    }

    // Notify reporting user of progress
    if (report.userId) {
      db.addNotification({
        id: 'notif_' + Date.now(),
        userId: report.userId,
        type: 'report_updated',
        title: `Issue Report ${status}: ${report.stationName}`,
        message: `Your report regarding "${report.issueType}" at ${report.stationName} is now ${status}.`,
        timestamp: new Date().toISOString(),
        read: false
      });
    }

    res.json({
      success: true,
      message: `Report status updated to ${status}.`,
      report: updated
    });
  } catch (err) {
    console.error('Error updating report status:', err);
    res.status(500).json({ success: false, message: 'Server error updating report.' });
  }
};

// Admin: Delete report
const deleteReport = (req, res) => {
  try {
    const reportId = req.params.id;
    const deleted = db.deleteReport(reportId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }
    res.json({ success: true, message: 'Report removed successfully.' });
  } catch (err) {
    console.error('Error deleting report:', err);
    res.status(500).json({ success: false, message: 'Server error deleting report.' });
  }
};

module.exports = {
  createReport,
  getAllReports,
  updateReportStatus,
  deleteReport
};
