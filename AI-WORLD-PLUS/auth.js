
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyA8l6Ityudee0uAOT0HBPGKEqdPTjZhLDg",
  authDomain: "ai-world-plus.firebaseapp.com",
  projectId: "ai-world-plus",
  storageBucket: "ai-world-plus.firebasestorage.app",
  messagingSenderId: "493324713180",
  appId: "1:493324713180:web:66ce49926e6667a0e5c819",
  measurementId: "G-PYRNZC5K6X"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// HTML Elements
const openBtn = document.getElementById("auth-open");
const closeBtn = document.getElementById("auth-close");
const modal = document.getElementById("auth-modal");
const form = document.getElementById("auth-form");

const nameInput = document.getElementById("auth-name");
const emailInput = document.getElementById("auth-email");
const passwordInput = document.getElementById("auth-password");
const confirmInput = document.getElementById("auth-confirm");

const heading = document.getElementById("auth-heading");
const submitBtn = document.getElementById("auth-submit");
const switchBtn = document.getElementById("auth-switch");
const switchText = document.getElementById("auth-switch-text");
const message = document.getElementById("auth-message");

const userInfo = document.getElementById("user-info");
const logoutBtn = document.getElementById("logout-btn");

let isLogin = false;

// Show messages
function showMessage(text, error = false) {
  if (!message) return;

  message.textContent = text;
  message.style.color = error ? "#ff6b6b" : "#55e6a5";
}

// Open modal
function openModal() {
  if (!modal) return;

  modal.hidden = false;
  showMessage("");
}

// Close modal
function closeModal() {
  if (!modal || !form) return;

  modal.hidden = true;
  form.reset();
  showMessage("");
}

// Login / Signup mode
function setMode(loginMode) {
  isLogin = loginMode;

  if (!heading || !submitBtn || !nameInput ||
      !confirmInput || !switchText || !switchBtn) return;

  heading.textContent = isLogin ? "Welcome Back" : "Create Account";
  submitBtn.textContent = isLogin ? "Login" : "Create Account";

  nameInput.hidden = isLogin;
  confirmInput.hidden = isLogin;

  nameInput.required = !isLogin;
  confirmInput.required = !isLogin;

  switchText.textContent = isLogin
    ? "Don't have an account?"
    : "Already have an account?";

  switchBtn.textContent = isLogin ? "Sign Up" : "Login";

  showMessage("");
}

// Open button
openBtn?.addEventListener("click", () => {
  setMode(false);
  openModal();
});

// Close button
closeBtn?.addEventListener("click", closeModal);

// Close when clicking outside
modal?.addEventListener("click", (event) => {
  if (event.target === modal) {
    closeModal();
  }
});

// Switch Login / Signup
switchBtn?.addEventListener("click", () => {
  setMode(!isLogin);
});

// Signup and Login
form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const name = nameInput.value.trim();

  submitBtn.disabled = true;
  showMessage("Please wait...");

  try {
    if (isLogin) {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      showMessage("Login successful!");

    } else {
      if (password !== confirmInput.value) {
        throw new Error("Passwords do not match.");
      }

      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(result.user, {
        displayName: name
      });

      showMessage("Account created successfully!");
    }

    setTimeout(closeModal, 700);

  } catch (error) {
    const errors = {
      "auth/email-already-in-use":
        "This email is already registered.",

      "auth/invalid-email":
        "Please enter a valid email.",

      "auth/weak-password":
        "Password must be at least 6 characters.",

      "auth/invalid-credential":
        "Incorrect email or password.",

      "auth/network-request-failed":
        "Network error. Check your internet.",

      "auth/api-key-not-valid":
        "Firebase API Key is invalid. Check your Firebase configuration.",

      "auth/operation-not-allowed":
        "Enable Email/Password in Firebase Authentication."
    };

    showMessage(
      errors[error.code] || error.message || "Something went wrong.",
      true
    );

  } finally {
    submitBtn.disabled = false;
  }
});

// Logout
logoutBtn?.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    alert("Logout failed. Please try again.");
  }
});

// Check login status
onAuthStateChanged(auth, (user) => {
  if (user) {
    if (userInfo) {
      userInfo.textContent =
        "Welcome, " + (user.displayName || user.email);
    }

    if (logoutBtn) logoutBtn.hidden = false;
    if (openBtn) openBtn.textContent = "My Account";

  } else {
    if (userInfo) userInfo.textContent = "";
    if (logoutBtn) logoutBtn.hidden = true;
    if (openBtn) openBtn.textContent = "Sign Up / Login";
  }
});
