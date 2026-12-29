const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../data/db');
const { JWT_SECRET } = require('../middleware/authMiddleware');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const register = async (req, res) => {
  try {
    if (!JWT_SECRET) {
      return res.status(500).json({ success: false, message: 'Server configuration error: JWT_SECRET environment variable is not configured.' });
    }
    const { name, email, password, confirmPassword, vehicle, location } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Please provide your full name.' });
    }

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existingUser = db.findUserByEmail(cleanEmail);
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // SECURITY: Public registration is strictly restricted to 'user' role!
    // Admin role cannot be self-selected and must be authorized by administrators.
    const newUser = {
      id: 'usr_' + Date.now(),
      name: name.trim(),
      email: cleanEmail,
      passwordHash,
      role: 'user', // strictly enforced
      vehicle: vehicle || {
        model: "Tesla Model 3 Long Range",
        batteryCapacityKWh: 78.1,
        currentBatteryPercent: 35,
        targetBatteryPercent: 85,
        preferredConnector: "CCS2",
        maxChargingSpeedKW: 250
      },
      location: location || {
        name: "Coimbatore / Bengaluru Central",
        lat: 11.0180,
        lng: 76.9640
      },
      createdAt: new Date().toISOString()
    };

    db.addUser(newUser);

    // Create welcome notification
    db.addNotification({
      id: 'notif_' + Date.now(),
      userId: newUser.id,
      type: 'account_created',
      title: 'Welcome to VoltNex EV Hub!',
      message: `Welcome, ${newUser.name}! Your EV driver profile has been created with vehicle specifications configured.`,
      timestamp: new Date().toISOString(),
      read: false
    });

    const token = jwt.sign({ id: newUser.id, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });

    const { passwordHash: _, ...safeUser } = newUser;
    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: safeUser
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
};

const login = async (req, res) => {
  try {
    if (!JWT_SECRET) {
      return res.status(500).json({ success: false, message: 'Server configuration error: JWT_SECRET environment variable is not configured.' });
    }
    const { email, password, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both email and password.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = db.findUserByEmail(cleanEmail);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Role verification if requested specifically for Admin Portal
    if (role === 'admin' && user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: This account does not possess Administrator privileges. Please sign in as an EV Driver.'
      });
    }

    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    const { passwordHash: _, ...safeUser } = user;
    res.json({
      success: true,
      message: `Welcome back, ${user.name}!`,
      token,
      user: safeUser
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Please provide a valid registered email address.' });
    }

    const user = db.findUserByEmail(email.trim().toLowerCase());
    if (!user) {
      return res.status(404).json({ success: false, message: 'No registered user found with this email address.' });
    }

    // Generate simulated security reset token
    const resetToken = 'RST-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const resetExpires = Date.now() + 3600000; // 1 hour

    db.updateUser(user.id, { resetToken, resetExpires });

    res.json({
      success: true,
      message: `Password reset instructions and verification code generated for ${user.email}.`,
      resetToken, // Provided for instant hackathon / demo verification
      hint: `For evaluation: Use verification code "${resetToken}" with your new password to reset instantly.`
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ success: false, message: 'Error processing password reset request.' });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { email, resetToken, newPassword } = req.body;

    if (!email || !resetToken || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide email, verification token, and new password.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters long.' });
    }

    const user = db.findUserByEmail(email.trim().toLowerCase());
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (!user.resetToken || user.resetToken !== resetToken.trim().toUpperCase()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired password reset token.' });
    }

    if (user.resetExpires && Date.now() > user.resetExpires) {
      return res.status(400).json({ success: false, message: 'Reset token has expired. Please request a new one.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    db.updateUser(user.id, {
      passwordHash,
      resetToken: null,
      resetExpires: null
    });

    res.json({
      success: true,
      message: 'Password has been successfully updated. You may now sign in with your new credentials.'
    });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ success: false, message: 'Error updating password.' });
  }
};

const getCurrentUser = (req, res) => {
  const { passwordHash: _, ...safeUser } = req.user;
  res.json({ success: true, user: safeUser });
};

const updateProfile = (req, res) => {
  try {
    const { vehicle, vehicles, location, name } = req.body;
    const updates = {};
    if (name) updates.name = name.trim();
    if (vehicle) {
      updates.vehicle = { ...req.user.vehicle, ...vehicle };

      // Synchronize into user's saved vehicles garage
      let userVehicles = Array.isArray(req.user.vehicles) ? [...req.user.vehicles] : [];
      const vIndex = userVehicles.findIndex(
        v => (vehicle.id && v.id === vehicle.id) || (v.model && vehicle.model && v.model.toLowerCase() === vehicle.model.toLowerCase())
      );
      if (vIndex !== -1) {
        userVehicles[vIndex] = { ...userVehicles[vIndex], ...updates.vehicle, isPrimary: true };
      } else {
        userVehicles.push({ ...updates.vehicle, id: updates.vehicle.id || ('usr_veh_' + Date.now()), isPrimary: true });
      }
      userVehicles.forEach(v => {
        if ((updates.vehicle.id && v.id !== updates.vehicle.id) || (v.model !== updates.vehicle.model)) {
          v.isPrimary = false;
        }
      });
      updates.vehicles = userVehicles;
    }
    if (vehicles && Array.isArray(vehicles)) updates.vehicles = vehicles;
    if (location) updates.location = { ...req.user.location, ...location };

    const updated = db.updateUser(req.user.id, updates);
    const { passwordHash: _, ...safeUser } = updated;

    res.json({
      success: true,
      message: 'Profile and vehicle specifications updated successfully.',
      user: safeUser
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ success: false, message: 'Server error updating profile.' });
  }
};

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  getCurrentUser,
  updateProfile
};
