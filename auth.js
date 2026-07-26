const AUTH_USERS_STORAGE_KEY = "tariff_auth_users";
const CURRENT_USER_STORAGE_KEY = "tariff_current_user";
const PASSWORD_RESET_REQUESTS_STORAGE_KEY = "tariff_password_reset_requests";

function seedAdminUser() {
  const adminUser = {
    fullName: "System Administrator",
    email: "admin@tariff.gov",
    password: "admin123",
    role: "admin",
    approved: true,
  };

  localStorage.setItem(AUTH_USERS_STORAGE_KEY, JSON.stringify([adminUser]));
  return [adminUser];
}

function getUsers() {
  try {
    const saved = localStorage.getItem(AUTH_USERS_STORAGE_KEY);
    if (!saved) return seedAdminUser();

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.length === 0) return seedAdminUser();
    return parsed;
  } catch (error) {
    console.error("Unable to read user list", error);
    return seedAdminUser();
  }
}

function saveUsers(users) {
  localStorage.setItem(AUTH_USERS_STORAGE_KEY, JSON.stringify(users));
}

function getCurrentUser() {
  try {
    const saved = localStorage.getItem(CURRENT_USER_STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.error("Unable to read current user", error);
    return null;
  }
}

function setCurrentUser(user) {
  localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(user));
}

function clearCurrentUser() {
  localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
}

function getPasswordResetRequests() {
  try {
    const saved = localStorage.getItem(PASSWORD_RESET_REQUESTS_STORAGE_KEY);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Unable to read password reset requests", error);
    return [];
  }
}

function savePasswordResetRequests(requests) {
  localStorage.setItem(PASSWORD_RESET_REQUESTS_STORAGE_KEY, JSON.stringify(requests));
}

function renderChangePasswordModalContent() {
  const currentUser = getCurrentUser();
  const displayName = currentUser && currentUser.fullName ? currentUser.fullName : "your account";

  return `
    <div class="admin-modal-section">
      <h3 class="section-title display">Change password</h3>
      <p class="auth-muted">Update the password for ${displayName}.</p>
      <form id="change-password-form" class="change-password-form">
        <input type="password" name="currentPassword" placeholder="Current password" autocomplete="current-password" required />
        <input type="password" name="newPassword" placeholder="New password" autocomplete="new-password" required />
        <input type="password" name="confirmPassword" placeholder="Confirm new password" autocomplete="new-password" required />
        <div class="pending-actions">
          <button type="submit" class="change-password-btn">Update password</button>
          <button type="button" class="ignore-btn" data-action="close-modal">Cancel</button>
        </div>
        <div id="change-password-message" class="auth-message"></div>
      </form>
    </div>
  `;
}

function attachChangePasswordModalHandlers(modalBody) {
  const form = modalBody.querySelector("#change-password-form");
  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const currentPassword = form.currentPassword.value.trim();
      const newPassword = form.newPassword.value.trim();
      const confirmedPassword = form.confirmPassword.value.trim();
      const messageElement = document.getElementById("change-password-message");

      if (!currentPassword || !newPassword || !confirmedPassword) {
        showMessage(messageElement, "Password fields cannot be empty.", "error");
        return;
      }

      if (newPassword !== confirmedPassword) {
        showMessage(messageElement, "New passwords do not match.", "error");
        return;
      }

      const currentUser = getCurrentUser();
      const users = getUsers();
      const target = users.find((user) => user.email.toLowerCase() === currentUser?.email?.toLowerCase());
      if (!target) {
        showMessage(messageElement, "Unable to update your password right now.", "error");
        return;
      }

      if (target.password !== currentPassword) {
        showMessage(messageElement, "Your current password is incorrect.", "error");
        return;
      }

      target.password = newPassword;
      saveUsers(users);
      setCurrentUser(target);
      showMessage(messageElement, "Your password has been updated successfully.", "success");
      form.reset();
    });
  }

  const cancelButton = modalBody.querySelector("[data-action='close-modal']");
  if (cancelButton) {
    cancelButton.addEventListener("click", () => {
      const modal = document.getElementById("page-modal");
      if (modal) {
        modal.hidden = true;
      }
    });
  }
}

function openChangePasswordModal() {
  const modal = document.getElementById("page-modal");
  const modalTitle = document.getElementById("contact-modal-title");
  const modalBody = document.querySelector(".contact-modal-body");

  if (!modal || !modalTitle || !modalBody) return;

  modalTitle.textContent = "Change password";
  modalBody.innerHTML = renderChangePasswordModalContent();
  attachChangePasswordModalHandlers(modalBody);
  modal.hidden = false;
}

function renderAdminModalContent(mode) {
  const currentUser = getCurrentUser();
  const isAdmin = Boolean(currentUser && currentUser.role === "admin" && currentUser.approved);
  if (!isAdmin) {
    return '<p class="auth-muted">You need admin access to view this section.</p>';
  }

  const users = getUsers().filter((user) => user.role !== "admin");
  const pendingUsers = users.filter((user) => !user.approved);
  const registeredUsers = users.filter((user) => user.approved);
  const passwordResetRequests = getPasswordResetRequests().filter((request) => request.status === "pending");

  if (mode === "registered-users") {
    if (!registeredUsers.length) {
      return '<p class="auth-muted">No registered users yet.</p>';
    }

    return `
      <div class="admin-modal-section">
        <h3 class="section-title display">Registered users</h3>
        ${registeredUsers.map((user) => `
          <div class="pending-user">
            <div class="user-meta">
              <span>${user.fullName} (${user.email})</span>
              <span class="user-role">${user.role === "admin" ? "Admin" : "User"}</span>
            </div>
            <div class="pending-actions">
              <span class="status-pill">Approved</span>
              <button type="button" class="change-password-btn" data-admin-action="change-password-user" data-email="${user.email}">Change password</button>
              ${user.role !== "admin" ? `<button type="button" class="ignore-btn remove-btn" data-admin-action="remove-user" data-email="${user.email}">Remove</button>` : ""}
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  if (mode === "password-reset-requests") {
    if (!passwordResetRequests.length) {
      return '<p class="auth-muted">No pending password reset requests.</p>';
    }

    return `
      <div class="admin-modal-section">
        <h3 class="section-title display">Password reset requests</h3>
        ${passwordResetRequests.map((request) => `
          <div class="pending-user">
            <span>${request.fullName} (${request.email})</span>
            <div class="pending-actions">
              <button type="button" class="change-password-btn reset-request-btn" data-admin-action="reset-password-request" data-id="${request.id}">Reset password</button>
              <button type="button" class="ignore-btn" data-admin-action="ignore-password-reset" data-id="${request.id}">Ignore</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  return `
    <div class="admin-modal-section">
      <h3 class="section-title display">Pending approvals</h3>
      ${pendingUsers.length ? pendingUsers.map((user) => `
        <div class="pending-user">
          <span>${user.fullName} (${user.email})</span>
          <div class="pending-actions">
            <button type="button" class="approve-btn" data-admin-action="approve-user" data-email="${user.email}">Approve</button>
            <button type="button" class="ignore-btn" data-admin-action="ignore-user" data-email="${user.email}">Ignore</button>
          </div>
        </div>
      `).join("") : '<p class="auth-muted">No pending approvals.</p>'}
    </div>
  `;
}

function attachAdminModalHandlers(modalBody, mode) {
  modalBody.querySelectorAll("[data-admin-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.getAttribute("data-admin-action");
      if (action === "approve-user") {
        approveUser(button.dataset.email);
        openAdminModal(mode);
      } else if (action === "ignore-user") {
        ignoreUser(button.dataset.email);
        openAdminModal(mode);
      } else if (action === "remove-user") {
        removeUser(button.dataset.email);
        openAdminModal(mode);
      } else if (action === "change-password-user") {
        changePasswordForUser(button.dataset.email);
        openAdminModal(mode);
      } else if (action === "reset-password-request") {
        resetPasswordForRequest(button.dataset.id);
        openAdminModal(mode);
      } else if (action === "ignore-password-reset") {
        ignorePasswordResetRequest(button.dataset.id);
        openAdminModal(mode);
      }
    });
  });
}

function openAdminModal(mode) {
  const modal = document.getElementById("page-modal");
  const modalTitle = document.getElementById("contact-modal-title");
  const modalBody = document.querySelector(".contact-modal-body");

  if (!modal || !modalTitle || !modalBody) return;

  const titleMap = {
    "admin-approval": "Admin approval",
    "registered-users": "Registered users",
    "password-reset-requests": "Password reset requests"
  };

  modalTitle.textContent = titleMap[mode] || "Admin";
  modalBody.innerHTML = renderAdminModalContent(mode);
  attachAdminModalHandlers(modalBody, mode);
  modal.hidden = false;
}

function showMessage(element, message, type = "info") {
  if (!element) return;
  element.textContent = message;
  element.className = `auth-message ${type}`;
}

function redirectToMain() {
  window.location.href = "index.html";
}

function openInfoModal(action) {
  const modal = document.getElementById("page-modal");
  const modalTitle = document.getElementById("contact-modal-title");
  const modalBody = document.querySelector(".contact-modal-body");

  if (!modal || !modalTitle || !modalBody) return;

  if (action === "contacts") {
    modalTitle.textContent = "Contact us";
    modalBody.innerHTML = [
      '<p class="contact-item"><strong>Email:</strong> <a href="mailto:christoskatchomoza@gmail.com">christoskatchomoza@gmail.com</a></p>',
      '<p class="contact-item"><strong>Phone:</strong> <a href="tel:+265992593853">+265 992 593 853</a></p>'
    ].join("");
  } else if (action === "about") {
    modalTitle.textContent = "About";
    modalBody.innerHTML = [
      '<p class="contact-item">This Customs & Excise Tariff Book was built to give traders, clearing agents, and customs officers a fast, reliable access to HS code classifications, duty rates, and cross-references — all in one searchable tool.</p>',
      '<p class="contact-item">It draws on EAC/COMESA tariff schedules and is designed to simplify what is normally a slow, manual lookup process.</p>',
      '<p class="contact-item">Developed by <strong>McDonald Christos Katchomoza</strong>, a Customs Officer with the Malawi Revenue Authority.</p>',
      '<p class="contact-item">Idea inspired by <strong>Lucia Antonio</strong>.</p>'
    ].join("");
  }

  modal.hidden = false;
}

function setupLogoutButton() {
  const logoutButton = document.getElementById("logout-button");
  const welcomeLabel = document.getElementById("user-welcome");
  const menuToggle = document.getElementById("menu-toggle");
  const accountMenu = document.getElementById("account-menu");
  const menuDetails = document.getElementById("menu-details");
  const modal = document.getElementById("page-modal");
  const closeModalButton = document.getElementById("close-modal");
  const adminApprovalButton = document.getElementById("admin-approval-button");
  const registeredUsersButton = document.getElementById("registered-users-button");
  const passwordResetButton = document.getElementById("password-reset-button");
  if (!logoutButton) return;

  const currentUser = getCurrentUser();
  const isAdmin = Boolean(currentUser && currentUser.role === "admin" && currentUser.approved);
  if (!currentUser || !currentUser.approved) {
    if (menuToggle) menuToggle.style.display = "none";
    if (accountMenu) accountMenu.style.display = "none";
    if (logoutButton) logoutButton.style.display = "none";
    if (welcomeLabel) welcomeLabel.textContent = "";
    return;
  }

  if (menuToggle) menuToggle.style.display = "inline-block";
  [adminApprovalButton, registeredUsersButton, passwordResetButton].forEach((button) => {
    if (button) {
      button.style.display = isAdmin ? "block" : "none";
    }
  });
  if (welcomeLabel) {
    welcomeLabel.textContent = `Welcome, ${currentUser.fullName}`;
  }

  logoutButton.addEventListener("click", () => {
    clearCurrentUser();
    window.location.href = "login.html";
  });

  const syncMenuState = () => {
    if (menuToggle) {
      menuToggle.setAttribute("aria-expanded", String(Boolean(menuDetails && menuDetails.open)));
    }
  };

  if (menuDetails) {
    menuDetails.addEventListener("toggle", syncMenuState);
    syncMenuState();
  }

  document.addEventListener("click", (event) => {
    if (!menuDetails || !menuDetails.open) return;
    if (!menuDetails.contains(event.target)) {
      menuDetails.open = false;
      syncMenuState();
    }
  });

  document.querySelectorAll(".menu-item").forEach((item) => {
    item.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const action = item.getAttribute("data-action");
      if (menuDetails) {
        menuDetails.open = false;
        syncMenuState();
      }

      if (action === "contacts" || action === "about") {
        openInfoModal(action);
      } else if (action === "admin-approval") {
        openAdminModal("admin-approval");
      } else if (action === "registered-users") {
        openAdminModal("registered-users");
      } else if (action === "password-reset-requests") {
        openAdminModal("password-reset-requests");
      } else if (action === "change-password") {
        openChangePasswordModal();
      }
    });
  });

  document.querySelectorAll(".footer-link[data-action]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openInfoModal(link.getAttribute("data-action"));
    });
  });

  if (closeModalButton && modal) {
    closeModalButton.addEventListener("click", () => {
      modal.hidden = true;
    });
  }

  if (modal) {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) {
        modal.hidden = true;
      }
    });
  }
}

function setupPasswordChangeButton() {
  const changePasswordButton = document.getElementById("change-password-button");
  if (!changePasswordButton) return;

  const currentUser = getCurrentUser();
  if (!currentUser || !currentUser.approved) {
    changePasswordButton.style.display = "none";
    return;
  }

  changePasswordButton.style.display = "inline-block";
  changePasswordButton.addEventListener("click", () => openChangePasswordModal());
}

function toggleApprovalSection() {
  const approvalSection = document.getElementById("approval-section");
  if (!approvalSection) return;

  const currentUser = getCurrentUser();
  const isAdmin = Boolean(currentUser && currentUser.role === "admin" && currentUser.approved);
  approvalSection.style.display = isAdmin ? "block" : "none";

  if (!isAdmin) {
    const list = document.getElementById("pending-users-list");
    const resetList = document.getElementById("password-reset-requests-list");
    if (list) list.innerHTML = "";
    if (resetList) resetList.innerHTML = "";
    return;
  }

  renderPendingUsers();
  renderPasswordResetRequests();
}

function renderPendingUsers() {
  const list = document.getElementById("pending-users-list");
  const registeredList = document.getElementById("registered-users-list");
  if (!list || !registeredList) return;

  const currentUser = getCurrentUser();
  if (!currentUser || currentUser.role !== "admin") {
    list.innerHTML = '<p class="auth-muted">Sign in as the administrator to approve new user accounts.</p>';
    registeredList.innerHTML = '';
    return;
  }

  const users = getUsers().filter((user) => user.role !== "admin");
  const pendingUsers = users.filter((user) => !user.approved);
  const registeredUsers = users.filter((user) => user.approved);

  if (!pendingUsers.length) {
    list.innerHTML = '<p class="auth-muted">No pending approvals.</p>';
  } else {
    list.innerHTML = pendingUsers
      .map((user) => `
        <div class="pending-user">
          <span>${user.fullName} (${user.email})</span>
          <div class="pending-actions">
            <button type="button" class="approve-btn" data-email="${user.email}">Approve</button>
            <button type="button" class="ignore-btn" data-email="${user.email}">Ignore</button>
          </div>
        </div>
      `)
      .join("");
  }

  list.querySelectorAll(".approve-btn").forEach((button) => {
    button.addEventListener("click", () => approveUser(button.dataset.email));
  });

  list.querySelectorAll(".ignore-btn").forEach((button) => {
    button.addEventListener("click", () => ignoreUser(button.dataset.email));
  });

  if (!registeredUsers.length) {
    registeredList.innerHTML = '<p class="auth-muted">No registered users yet.</p>';
    return;
  }

  registeredList.innerHTML = registeredUsers
    .map((user) => `
      <div class="pending-user">
        <div class="user-meta">
          <span>${user.fullName} (${user.email})</span>
          <span class="user-role">${user.role === "admin" ? "Admin" : "User"}</span>
        </div>
        <div class="pending-actions">
          <span class="status-pill">Approved</span>
          <button type="button" class="change-password-btn" data-email="${user.email}">Change password</button>
          ${user.role !== "admin" ? `<button type="button" class="ignore-btn remove-btn" data-email="${user.email}">Remove</button>` : ""}
        </div>
      </div>
    `)
    .join("");

  registeredList.querySelectorAll(".change-password-btn").forEach((button) => {
    button.addEventListener("click", () => changePasswordForUser(button.dataset.email));
  });

  registeredList.querySelectorAll(".remove-btn").forEach((button) => {
    button.addEventListener("click", () => removeUser(button.dataset.email));
  });
}

function renderPasswordResetRequests() {
  const list = document.getElementById("password-reset-requests-list");
  if (!list) return;

  const currentUser = getCurrentUser();
  if (!currentUser || currentUser.role !== "admin") {
    list.innerHTML = '<p class="auth-muted">Sign in as the administrator to manage password reset requests.</p>';
    return;
  }

  const requests = getPasswordResetRequests().filter((request) => request.status === "pending");

  if (!requests.length) {
    list.innerHTML = '<p class="auth-muted">No pending password reset requests.</p>';
    return;
  }

  list.innerHTML = requests
    .map((request) => `
      <div class="pending-user">
        <span>${request.fullName} (${request.email})</span>
        <div class="pending-actions">
          <button type="button" class="change-password-btn reset-request-btn" data-id="${request.id}">Reset password</button>
          <button type="button" class="ignore-btn" data-id="${request.id}">Ignore</button>
        </div>
      </div>
    `)
    .join("");

  list.querySelectorAll(".reset-request-btn").forEach((button) => {
    button.addEventListener("click", () => resetPasswordForRequest(button.dataset.id));
  });

  list.querySelectorAll(".ignore-btn").forEach((button) => {
    button.addEventListener("click", () => ignorePasswordResetRequest(button.dataset.id));
  });
}

function changePasswordForUser(email) {
  const users = getUsers();
  const target = users.find((user) => user.email.toLowerCase() === email.toLowerCase());
  if (!target) return;

  const newPassword = window.prompt(`Enter a new password for ${target.fullName}:`, "");
  if (newPassword === null) return;

  const confirmedPassword = window.prompt(`Confirm the new password for ${target.fullName}:`, "");
  if (confirmedPassword === null) return;

  const trimmedPassword = newPassword.trim();
  const trimmedConfirmedPassword = confirmedPassword.trim();
  if (!trimmedPassword || !trimmedConfirmedPassword) {
    const message = document.getElementById("auth-message");
    showMessage(message, "Password cannot be empty.", "error");
    return;
  }

  if (trimmedPassword !== trimmedConfirmedPassword) {
    const message = document.getElementById("auth-message");
    showMessage(message, "New passwords do not match.", "error");
    return;
  }

  target.password = trimmedPassword;
  saveUsers(users);
  const message = document.getElementById("auth-message");
  showMessage(message, `Password updated for ${target.fullName}.`, "success");
  renderPendingUsers();
}

function resetPasswordForRequest(requestId) {
  const requests = getPasswordResetRequests();
  const request = requests.find((item) => item.id === requestId);
  if (!request) return;

  const users = getUsers();
  const target = users.find((user) => user.email.toLowerCase() === request.email.toLowerCase());
  if (!target) {
    request.status = "ignored";
    savePasswordResetRequests(requests);
    renderPasswordResetRequests();
    return;
  }

  const newPassword = window.prompt(`Enter a new password for ${target.fullName}:`, "");
  if (newPassword === null) return;

  const confirmedPassword = window.prompt(`Confirm the new password for ${target.fullName}:`, "");
  if (confirmedPassword === null) return;

  const trimmedPassword = newPassword.trim();
  const trimmedConfirmedPassword = confirmedPassword.trim();

  if (!trimmedPassword || !trimmedConfirmedPassword) {
    const message = document.getElementById("auth-message");
    showMessage(message, "Password cannot be empty.", "error");
    return;
  }

  if (trimmedPassword !== trimmedConfirmedPassword) {
    const message = document.getElementById("auth-message");
    showMessage(message, "New passwords do not match.", "error");
    return;
  }

  target.password = trimmedPassword;
  request.status = "resolved";
  request.resolvedAt = new Date().toISOString();
  saveUsers(users);
  savePasswordResetRequests(requests);

  const message = document.getElementById("auth-message");
  showMessage(message, `Password reset for ${target.fullName}.`, "success");
  renderPasswordResetRequests();
}

function ignorePasswordResetRequest(requestId) {
  const requests = getPasswordResetRequests();
  const request = requests.find((item) => item.id === requestId);
  if (!request) return;

  request.status = "ignored";
  savePasswordResetRequests(requests);
  const message = document.getElementById("auth-message");
  showMessage(message, `Password reset request for ${request.email} was ignored.`, "info");
  renderPasswordResetRequests();
}

function requestPasswordReset(email) {
  const users = getUsers();
  const target = users.find((user) => user.email.toLowerCase() === email.toLowerCase());

  if (!target) {
    return { success: false, message: "No account was found for that email." };
  }

  if (!target.approved && target.role !== "admin") {
    return { success: false, message: "That account is still pending admin approval." };
  }

  const requests = getPasswordResetRequests();
  const existing = requests.find((request) => request.email.toLowerCase() === email.toLowerCase() && request.status === "pending");
  if (existing) {
    return { success: false, message: "A password reset request is already pending for that account." };
  }

  requests.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    email: target.email,
    fullName: target.fullName,
    status: "pending",
    requestedAt: new Date().toISOString(),
  });

  savePasswordResetRequests(requests);
  return { success: true, message: "A password reset request has been sent to the administrator." };
}

function approveUser(email) {
  const users = getUsers();
  const target = users.find((user) => user.email.toLowerCase() === email.toLowerCase());
  if (!target) return;

  target.approved = true;
  saveUsers(users);
  const message = document.getElementById("auth-message");
  showMessage(message, `${target.fullName} has been approved.`, "success");
  renderPendingUsers();
}

function ignoreUser(email) {
  const users = getUsers();
  const target = users.find((user) => user.email.toLowerCase() === email.toLowerCase());
  if (!target) return;

  const remainingUsers = users.filter((user) => user.email.toLowerCase() !== email.toLowerCase());
  saveUsers(remainingUsers);
  const message = document.getElementById("auth-message");
  showMessage(message, `${target.fullName} has been ignored and removed from the pending list.`, "info");
  renderPendingUsers();
}

function removeUser(email) {
  const users = getUsers();
  const target = users.find((user) => user.email.toLowerCase() === email.toLowerCase());
  if (!target || target.role === "admin") return;

  const remainingUsers = users.filter((user) => user.email.toLowerCase() !== email.toLowerCase());
  saveUsers(remainingUsers);
  const message = document.getElementById("auth-message");
  showMessage(message, `${target.fullName} has been removed from the system.`, "info");
  renderPendingUsers();
}

function initAuthPage() {
  const registerForm = document.getElementById("register-form");
  const loginForm = document.getElementById("login-form");
  const authMessage = document.getElementById("auth-message");
  const forgotPasswordToggle = document.getElementById("forgot-password-toggle");
  const forgotPasswordSection = document.getElementById("forgot-password-section");
  const forgotPasswordSubmit = document.getElementById("forgot-password-submit");
  const resetEmailInput = document.getElementById("reset-email");

  if (getCurrentUser() && getCurrentUser().approved) {
    if (window.location.pathname.endsWith("login.html") || window.location.pathname.includes("/login.html")) {
      redirectToMain();
    }
    return;
  }

  if (registerForm) {
    registerForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const fullName = registerForm.fullName.value.trim();
      const email = registerForm.email.value.trim().toLowerCase();
      const password = registerForm.password.value.trim();

      if (!fullName || !email || !password) {
        showMessage(authMessage, "Please complete all registration fields.", "error");
        return;
      }

      const users = getUsers();
      const exists = users.some((user) => user.email.toLowerCase() === email);
      if (exists) {
        showMessage(authMessage, "A user with that email already exists.", "error");
        return;
      }

      users.push({ fullName, email, password, role: "user", approved: false });
      saveUsers(users);
      registerForm.reset();
      showMessage(authMessage, "Registration submitted successfully. Please wait for admin approval.", "success");
      renderPendingUsers();
    });
  }

  if (loginForm) {
    loginForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const email = loginForm.email.value.trim().toLowerCase();
      const password = loginForm.password.value.trim();

      if (!email || !password) {
        showMessage(authMessage, "Please enter your email and password.", "error");
        return;
      }

      const users = getUsers();
      const match = users.find((user) => user.email.toLowerCase() === email && user.password === password);

      if (!match) {
        showMessage(authMessage, "Invalid email or password.", "error");
        return;
      }

      if (!match.approved && match.role !== "admin") {
        showMessage(authMessage, "Your account is still pending admin approval.", "error");
        return;
      }

      setCurrentUser(match);
      showMessage(authMessage, "Login successful. Redirecting...", "success");
      window.setTimeout(redirectToMain, 400);
    });
  }

  if (forgotPasswordToggle && forgotPasswordSection) {
    forgotPasswordToggle.addEventListener("click", () => {
      const isHidden = forgotPasswordSection.hidden;
      forgotPasswordSection.hidden = !isHidden;
      if (!forgotPasswordSection.hidden && resetEmailInput) {
        resetEmailInput.focus();
      }
    });
  }

  if (forgotPasswordSubmit) {
    forgotPasswordSubmit.addEventListener("click", () => {
      const email = (resetEmailInput ? resetEmailInput.value : "").trim().toLowerCase();
      if (!email) {
        showMessage(authMessage, "Please enter your email address.", "error");
        return;
      }

      const result = requestPasswordReset(email);
      showMessage(authMessage, result.message, result.success ? "success" : "error");
      if (result.success && forgotPasswordSection) {
        forgotPasswordSection.hidden = true;
      }
      if (resetEmailInput) {
        resetEmailInput.value = "";
      }
      renderPasswordResetRequests();
    });
  }

  toggleApprovalSection();
}

function protectProtectedPage() {
  const currentUser = getCurrentUser();
  if (!currentUser || !currentUser.approved) {
    window.location.replace("login.html");
    return;
  }

  toggleApprovalSection();
}

document.addEventListener("DOMContentLoaded", () => {
  setupLogoutButton();
  setupPasswordChangeButton();

  if (window.location.pathname.endsWith("login.html") || window.location.pathname.includes("/login.html")) {
    initAuthPage();
    return;
  }

  protectProtectedPage();
});
