// VoltNex: Authentication, Session & Role Guard Controller
// ==============================================================================
// Features:
// 1. Initial screen gating: Presents professional Sign In / Sign Up when unauthenticated
// 2. Separate entry points for EV Driver Login and Station Administrator Login
// 3. One-click demo switchers for rapid Hackathon / Capstone evaluation
// 4. Secure registration: Normal users strictly receive 'user' role (no self-assigned admin)
// 5. Password reset workflow with simulated security verification tokens
// 6. Complete UI separation between Admin Dashboard and User Dashboard
// 7. Session persistence via JWT token & reliable Logout
// ==============================================================================

window.currentUser = null;

/**
 * Format dynamic title for user dashboard
 */
function getDashboardTitle(user) {
  const activeUser = user || window.currentUser || (function() {
    try {
      const stored = localStorage.getItem('ev_user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  })();

  if (activeUser && activeUser.name && typeof activeUser.name === 'string' && activeUser.name.trim()) {
    return `${activeUser.name.trim()}'s EV Dashboard`;
  }
  return 'EV User Dashboard';
}
window.getDashboardTitle = getDashboardTitle;

/**
 * Check existing authentication session on initial page load
 */
async function checkAuthSession() {
  const token = localStorage.getItem('ev_token');
  const loggedOut = localStorage.getItem('ev_logged_out');

  // If user explicitly logged out or has no token, display Auth Screen as first screen
  if (!token || loggedOut === 'true') {
    showAuthScreen();
    return;
  }

  // Pre-load cached user for instant rendering
  const cachedUserStr = localStorage.getItem('ev_user');
  if (cachedUserStr) {
    try {
      const cached = JSON.parse(cachedUserStr);
      if (cached && cached.name) {
        window.currentUser = cached;
      }
    } catch (e) {}
  }

  try {
    const res = await api.getMe();
    if (res && res.success && res.user) {
      setCurrentUser(res.user);
      hideAuthScreen();
    } else {
      showAuthScreen();
    }
  } catch (err) {
    console.warn('Session verification failed, displaying authentication portal:', err);
    showAuthScreen();
  }
}

/**
 * Display full authentication screen as first screen
 */
function showAuthScreen(defaultTab = 'driver') {
  const authScreen = document.getElementById('authScreen');
  const appLayout = document.getElementById('appLayout');

  if (authScreen) authScreen.style.display = 'flex';
  if (appLayout) appLayout.style.display = 'none';

  switchAuthTab(defaultTab);
}

/**
 * Hide authentication screen and show authenticated application layout
 */
function hideAuthScreen() {
  const authScreen = document.getElementById('authScreen');
  const appLayout = document.getElementById('appLayout');

  if (authScreen) authScreen.style.display = 'none';
  if (appLayout) appLayout.style.display = 'flex';
}

/**
 * Tab switcher inside Auth Screen: 'driver' | 'admin' | 'register' | 'forgot'
 */
function switchAuthTab(tabName) {
  const forms = {
    driver: document.getElementById('authFormDriver'),
    admin: document.getElementById('authFormAdmin'),
    register: document.getElementById('authFormRegister'),
    forgot: document.getElementById('authFormForgot')
  };

  const tabs = {
    driver: document.getElementById('authTabDriver'),
    admin: document.getElementById('authTabAdmin'),
    register: document.getElementById('authTabRegister')
  };

  // Toggle active tab header buttons
  Object.keys(tabs).forEach(key => {
    if (tabs[key]) {
      tabs[key].classList.toggle('active', key === tabName);
    }
  });

  // Toggle visible form card
  Object.keys(forms).forEach(key => {
    if (forms[key]) {
      forms[key].style.display = key === tabName ? 'block' : 'none';
    }
  });

  // Clear any existing inline error badges
  document.querySelectorAll('.auth-error-msg').forEach(el => {
    el.textContent = '';
    el.style.display = 'none';
  });
}

/**
 * Set current user, store session, update role UI and redirect to appropriate dashboard
 */
function setCurrentUser(user) {
  window.currentUser = user;
  localStorage.removeItem('ev_logged_out');

  if (user) {
    try {
      localStorage.setItem('ev_user', JSON.stringify(user));
    } catch (e) {}
  } else {
    localStorage.removeItem('ev_user');
  }

  updateRoleInterface(user);
  window.dispatchEvent(new CustomEvent('ev_user_changed', { detail: user }));
}

/**
 * Configure UI based on authenticated role: Admin vs Normal EV Driver
 */
function updateRoleInterface(user) {
  if (!user) return;

  const body = document.body;
  const adminSidebar = document.getElementById('adminSidebar');
  const userSidebar = document.getElementById('userSidebar');
  const adminTopbar = document.getElementById('adminTopbar');
  const userTopbar = document.getElementById('userTopbar');

  if (user.role === 'admin') {
    // ADMIN DASHBOARD MODE
    body.classList.add('role-admin');
    body.classList.remove('role-user');

    if (adminSidebar) adminSidebar.style.display = 'flex';
    if (userSidebar) userSidebar.style.display = 'none';
    if (adminTopbar) adminTopbar.style.display = 'flex';
    if (userTopbar) userTopbar.style.display = 'none';

    // Populate Admin UI elements
    const adminNameEl = document.getElementById('adminUserName');
    if (adminNameEl) adminNameEl.textContent = user.name || 'System Administrator';

    // Route to Admin Overview
    if (window.switchView) {
      window.switchView('admin');
    }
    const currentHash = (window.location.hash || '').replace('#', '');
    const targetSection = (currentHash && currentHash.startsWith('admin-')) ? currentHash : 'admin-overview';
    if (window.switchAdminSection) {
      window.switchAdminSection(targetSection);
    }
    if (window.initAdminView) {
      window.initAdminView();
    }
  } else {
    // USER DASHBOARD MODE (Normal Driver)
    body.classList.add('role-user');
    body.classList.remove('role-admin');

    if (adminSidebar) adminSidebar.style.display = 'none';
    if (userSidebar) userSidebar.style.display = 'flex';
    if (adminTopbar) adminTopbar.style.display = 'none';
    if (userTopbar) userTopbar.style.display = 'flex';

    // Welcome section with user's actual name
    const welcomeNameEl = document.getElementById('userWelcomeName');
    if (welcomeNameEl) welcomeNameEl.textContent = user.name || 'EV Driver';

    const sidebarUserName = document.getElementById('userSidebarName');
    if (sidebarUserName) sidebarUserName.textContent = user.name || 'EV Driver';

    const avatarEl = document.getElementById('userAvatar');
    if (avatarEl) avatarEl.textContent = (user.name || 'U').charAt(0).toUpperCase();

    const titleEl = document.getElementById('topbarPageTitle');
    if (titleEl) titleEl.textContent = getDashboardTitle(user);

    // Sync vehicle specs if present
    if (user.vehicle && window.syncUserVehicleData) {
      window.syncUserVehicleData(user.vehicle);
    }

    // Refresh user dashboard data
    if (window.switchView) {
      window.switchView('dashboard');
    }
    if (window.refreshDashboardData) {
      window.refreshDashboardData();
    }
  }

  // Load user/admin notification badge
  if (window.loadNotificationsBadge) {
    window.loadNotificationsBadge();
  }
}

/**
 * Handle Driver Login form submission
 */
async function handleDriverLoginSubmit(event) {
  event.preventDefault();
  const emailInput = document.getElementById('driverEmail');
  const passwordInput = document.getElementById('driverPassword');
  const errorEl = document.getElementById('driverLoginError');
  const submitBtn = event.target ? event.target.querySelector('button[type="submit"]') : null;

  const email = emailInput ? emailInput.value.trim() : '';
  const password = passwordInput ? passwordInput.value.trim() : '';

  if (errorEl) {
    errorEl.textContent = '';
    errorEl.style.display = 'none';
  }

  if (!email || !password) {
    showAuthError(errorEl, 'Please enter both your email address and password.');
    return;
  }

  const originalBtnText = submitBtn ? submitBtn.innerHTML : '';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Signing In...</span>';
  }

  try {
    const res = await api.login(email, password, 'user');
    if (res && res.success) {
      setCurrentUser(res.user);
      hideAuthScreen();
      showToast(`Welcome back, ${res.user.name}!`, 'success');
    } else {
      showAuthError(errorEl, res?.message || 'Invalid email or password.');
    }
  } catch (err) {
    showAuthError(errorEl, err.message || 'Invalid email or password.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;
    }
  }
}

/**
 * Handle Admin Login form submission
 */
async function handleAdminLoginSubmit(event) {
  event.preventDefault();
  const emailInput = document.getElementById('adminEmail');
  const passwordInput = document.getElementById('adminPassword');
  const errorEl = document.getElementById('adminLoginError');
  const submitBtn = event.target ? event.target.querySelector('button[type="submit"]') : null;

  const email = emailInput ? emailInput.value.trim() : '';
  const password = passwordInput ? passwordInput.value.trim() : '';

  if (errorEl) {
    errorEl.textContent = '';
    errorEl.style.display = 'none';
  }

  if (!email || !password) {
    showAuthError(errorEl, 'Please enter your administrator email and password.');
    return;
  }

  const originalBtnText = submitBtn ? submitBtn.innerHTML : '';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Verifying Admin Credentials...</span>';
  }

  try {
    const res = await api.login(email, password, 'admin');
    if (res && res.success) {
      setCurrentUser(res.user);
      hideAuthScreen();
      if (window.switchView) window.switchView('admin');
      if (window.switchAdminSection) window.switchAdminSection('admin-overview');
      showToast(`Administrator authenticated: ${res.user.name}`, 'success');
    } else {
      showAuthError(errorEl, res?.message || 'Authentication failed. Administrator privileges required.');
    }
  } catch (err) {
    showAuthError(errorEl, err.message || 'Authentication failed. Administrator privileges required.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;
    }
  }
}

/**
 * Handle New Driver Registration form submission
 */
async function handleDriverRegisterSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirmPassword = document.getElementById('regConfirmPassword').value;
  const vehicleModel = document.getElementById('regVehicleModel').value;
  const preferredConnector = document.getElementById('regConnector').value;
  const errorEl = document.getElementById('registerError');

  if (!name || name.length < 2) {
    showAuthError(errorEl, 'Please enter your full name (minimum 2 characters).');
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    showAuthError(errorEl, 'Please provide a valid email address.');
    return;
  }

  if (!password || password.length < 6) {
    showAuthError(errorEl, 'Password must be at least 6 characters long.');
    return;
  }

  if (password !== confirmPassword) {
    showAuthError(errorEl, 'Passwords do not match. Please retype carefully.');
    return;
  }

  const vehicleMap = {
    'Tesla Model 3 Long Range': { capacity: 78.1, speed: 250 },
    'Tata Nexon EV Max': { capacity: 40.5, speed: 50 },
    'MG ZS EV': { capacity: 50.3, speed: 60 },
    'Hyundai Ioniq 5': { capacity: 72.6, speed: 220 },
    'Mahindra XUV400': { capacity: 39.4, speed: 50 },
    'Nissan Leaf e+': { capacity: 62.0, speed: 70 },
    'BMW i4 eDrive40': { capacity: 83.9, speed: 200 }
  };

  const vInfo = vehicleMap[vehicleModel] || { capacity: 70, speed: 120 };

  const userData = {
    name,
    email,
    password,
    confirmPassword,
    // Note: Public registrations are automatically assigned role: 'user' on the server!
    vehicle: {
      model: vehicleModel,
      batteryCapacityKWh: vInfo.capacity,
      currentBatteryPercent: 35,
      targetBatteryPercent: 85,
      preferredConnector: preferredConnector,
      maxChargingSpeedKW: vInfo.speed
    },
    location: {
      name: "Coimbatore / Bengaluru Central",
      lat: 11.0180,
      lng: 76.9640
    }
  };

  try {
    const res = await api.register(userData);
    if (res && res.success) {
      setCurrentUser(res.user);
      hideAuthScreen();
      showToast(`Welcome to VoltNex EV Hub, ${res.user.name}! Your account is active.`, 'success');
    }
  } catch (err) {
    showAuthError(errorEl, err.message || 'Registration failed.');
  }
}

/**
 * Handle Forgot Password request
 */
async function handleForgotPasswordSubmit(event) {
  event.preventDefault();
  const emailInput = document.getElementById('forgotEmail');
  const errorEl = document.getElementById('forgotError');
  const email = emailInput.value.trim();

  if (!email) {
    showAuthError(errorEl, 'Please enter your registered email address.');
    return;
  }

  try {
    const res = await api.forgotPassword(email);
    if (res && res.success) {
      showToast('Reset verification token generated!', 'success');
      // Show Step 2: Reset Password Form with code prefilled
      document.getElementById('forgotStep1').style.display = 'none';
      document.getElementById('forgotStep2').style.display = 'block';
      document.getElementById('resetCodeEmail').value = email;
      if (res.resetToken) {
        document.getElementById('resetCodeToken').value = res.resetToken;
      }
      const hintEl = document.getElementById('resetCodeHint');
      if (hintEl && res.hint) hintEl.textContent = res.hint;
    }
  } catch (err) {
    showAuthError(errorEl, err.message || 'Could not initiate password reset.');
  }
}

/**
 * Handle Reset Password submission with verification code
 */
async function handleResetPasswordSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('resetCodeEmail').value.trim();
  const resetToken = document.getElementById('resetCodeToken').value.trim();
  const newPassword = document.getElementById('resetNewPassword').value;
  const confirmPassword = document.getElementById('resetConfirmPassword').value;
  const errorEl = document.getElementById('resetError');

  if (!resetToken) {
    showAuthError(errorEl, 'Please enter the verification code.');
    return;
  }

  if (!newPassword || newPassword.length < 6) {
    showAuthError(errorEl, 'New password must be at least 6 characters long.');
    return;
  }

  if (newPassword !== confirmPassword) {
    showAuthError(errorEl, 'Passwords do not match.');
    return;
  }

  try {
    const res = await api.resetPassword({ email, resetToken, newPassword });
    if (res && res.success) {
      showToast('Password updated! You can now sign in.', 'success');
      // Return to Driver Login form
      document.getElementById('forgotStep1').style.display = 'block';
      document.getElementById('forgotStep2').style.display = 'none';
      switchAuthTab('driver');
      document.getElementById('driverEmail').value = email;
      document.getElementById('driverPassword').value = '';
    }
  } catch (err) {
    showAuthError(errorEl, err.message || 'Error updating password.');
  }
}

/**
 * Display inline error message with animation
 */
function showAuthError(element, message) {
  if (!element) {
    showToast(message, 'error');
    return;
  }
  element.textContent = message;
  element.style.display = 'block';
}

/**
 * One-click demo fillers for evaluation
 */
function quickFillDriver() {
  switchAuthTab('driver');
  const e = document.getElementById('driverEmail');
  const p = document.getElementById('driverPassword');
  if (e) e.value = 'alex@example.com';
  if (p) p.value = 'admin123';
  showToast('Filled credentials for Demo EV Driver (Alex Mercer)', 'info');
}

function quickFillAdmin() {
  switchAuthTab('admin');
  const e = document.getElementById('adminEmail');
  const p = document.getElementById('adminPassword');
  if (e) e.value = 'admin@evcharge.com';
  if (p) p.value = 'admin123';
  showToast('Filled credentials for System Administrator', 'info');
}

/**
 * Comprehensive User Logout
 */
function logoutUser() {
  api.setToken(null);
  localStorage.removeItem('ev_token');
  localStorage.removeItem('ev_user');
  localStorage.setItem('ev_logged_out', 'true');
  window.currentUser = null;

  showToast('You have been logged out. Showing authentication screen.', 'info');
  showAuthScreen('driver');
}

// Window Exports
window.checkAuthSession = checkAuthSession;
window.showAuthScreen = showAuthScreen;
window.hideAuthScreen = hideAuthScreen;
window.switchAuthTab = switchAuthTab;
window.setCurrentUser = setCurrentUser;
window.updateRoleInterface = updateRoleInterface;
window.handleDriverLoginSubmit = handleDriverLoginSubmit;
window.handleAdminLoginSubmit = handleAdminLoginSubmit;
window.handleDriverRegisterSubmit = handleDriverRegisterSubmit;
window.handleForgotPasswordSubmit = handleForgotPasswordSubmit;
window.handleResetPasswordSubmit = handleResetPasswordSubmit;
window.quickFillDriver = quickFillDriver;
window.quickFillAdmin = quickFillAdmin;
window.logoutUser = logoutUser;
