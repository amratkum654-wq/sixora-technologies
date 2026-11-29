(() => {
  const contextKey = 'sixora-email-verification';
  const cooldownSeconds = 60;

  function setStatus(element, message, isError) {
    if (!element) return;
    element.textContent = message || '';
    element.hidden = !message;
    element.classList.toggle('notice-error', Boolean(isError));
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      button.dataset.originalLabel = button.textContent;
      button.disabled = true;
      button.textContent = label;
    } else {
      button.disabled = false;
      button.textContent = button.dataset.originalLabel || label;
    }
  }

  function emailRequestError(error, fallback) {
    const message = String(error && error.message || '');
    if (error && (error.status === 429 ||
        error.code === 'over_email_send_rate_limit' ||
        /over_email_send_rate_limit|email rate limit exceeded/i.test(message))) {
      return 'Supabase has reached its email sending limit. No retry time was provided; wait before trying again. Repeated requests will not bypass the limit.';
    }
    if (/550|only send testing emails|verify a domain|sender.*(not verified|not allowed)|domain.*(not verified|not authorized)|smtp.*(reject|fail)|error sending confirmation email/i.test(message)) {
      return 'The email provider rejected this verification message. Check whether custom SMTP is enabled in Supabase Auth. If you are using Supabase's built-in email service, its testing limits may restrict recipients and sending volume. For reliable customer delivery, configure an authorized SMTP provider and verified sender domain.';
    }
    return fallback;
  }

  function signupError(error) {
    const limited = emailRequestError(error, null);
    if (limited) return limited;
    const code = String(error && error.code || '').toLowerCase();
    const message = String(error && error.message || '').toLowerCase();
    if (code === 'existing_account' || /user_already_exists|email_exists|already registered|already been registered/.test(message)) {
      return 'An account may already use this email. Sign in, then use “Resend verification code” if it still needs verification.';
    }
    if (code === 'weak_password' || /weak_password|password.*(weak|short|characters)/.test(message)) {
      return 'Choose a stronger password that meets the password requirements and try again.';
    }
    if (code === 'invalid_email' || /invalid.*email/.test(message)) {
      return 'Enter a valid email address.';
    }
    return 'We could not create your account or request a verification code. Check your details, sign in, or use the verification resend option on the login page.';
  }

  function safeNext(value) {
    const fallback = '/customer/dashboard.html';
    if (!value) return fallback;
    try {
      const url = new URL(value, window.location.origin);
      if (url.origin !== window.location.origin ||
          !url.pathname.startsWith('/customer/') ||
          /\/(?:login|signup|verify-email|reset-password)\.html$/i.test(url.pathname)) return fallback;
      return `${url.pathname}${url.search}${url.hash}`;
    } catch (_) {
      return fallback;
    }
  }

  function saveContext(context) {
    sessionStorage.setItem(contextKey, JSON.stringify(context));
  }

  function getContext() {
    try {
      const value = JSON.parse(sessionStorage.getItem(contextKey) || 'null');
      return value && value.flow === 'signup' && typeof value.email === 'string' ? value : null;
    } catch (_) {
      return null;
    }
  }

  function maskEmail(email) {
    const [local, domain] = email.split('@');
    if (!local || !domain) return 'your email address';
    const visible = local.length > 2
      ? `${local[0]}${'•'.repeat(Math.min(local.length - 2, 6))}${local[local.length - 1]}`
      : `${local[0]}•`;
    return `${visible}@${domain}`;
  }

  async function ensureProfile(user, metadata) {
    let profile = await CustomerServices.getProfile(user.id);
    if (!profile) {
      await CustomerServices.updateProfile({
        full_name: metadata.full_name || user.user_metadata?.full_name || null,
        phone: metadata.phone || null,
        country: metadata.country || null,
        city: metadata.city || null
      }, user.id);
      profile = await CustomerServices.getProfile(user.id);
    }
    if (!profile) throw new Error('Your customer profile could not be created.');
    return profile;
  }

  function initSignup() {
    const form = document.querySelector('[data-auth-form]');
    const status = form.querySelector('[data-auth-status]');
    const button = form.querySelector('[type="submit"]');
    const next = safeNext(new URLSearchParams(window.location.search).get('next'));

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const fullName = String(data.get('full_name') || '').trim();
      const email = String(data.get('email') || '').trim().toLowerCase();
      const password = String(data.get('password') || '');
      const confirmation = String(data.get('confirm_password') || '');

      if (password.length < 6) {
        setStatus(status, 'Use a password with at least 6 characters.', true);
        form.elements.password.focus();
        return;
      }
      if (password !== confirmation) {
        form.elements.confirm_password.setCustomValidity('Passwords do not match.');
        form.reportValidity();
        form.elements.confirm_password.setCustomValidity('');
        return;
      }

      const metadata = {
        full_name: fullName,
        phone: String(data.get('phone') || '').trim() || null,
        country: String(data.get('country') || '').trim(),
        city: String(data.get('city') || '').trim()
      };

      setBusy(button, true, 'Creating account…');
      setStatus(status, 'Creating your account…', false);
      try {
        const result = await CustomerServices.signUp(email, password, metadata);
        if (!result || !result.user) {
          throw new Error('The account creation could not be confirmed.');
        }
        if (Array.isArray(result.user.identities) && result.user.identities.length === 0) {
          const error = new Error('An account may already use this email.');
          error.code = 'existing_account';
          throw error;
        }
        if (result.session) {
          await CustomerServices.signOut({ scope: 'local' });
          throw new Error('Email verification is not enabled for this project. Please contact Sixora support.');
        }
        saveContext({ email, flow: 'signup', next, resendAfter: Date.now() + cooldownSeconds * 1000, metadata });
        window.location.assign('verify-email.html');
      } catch (error) {
        const message = error.message || '';
        setStatus(status, /verification is not enabled/i.test(message)
          ? message
          : signupError(error), true);
      } finally {
        setBusy(button, false, 'Create account');
      }
    });
  }

  function initLogin() {
    const form = document.querySelector('[data-auth-form]');
    const status = form.querySelector('[data-auth-status]');
    const button = form.querySelector('[type="submit"]');
    const resendButton = document.querySelector('[data-login-resend]');
    const emailInput = form.elements.email;
    const next = safeNext(new URLSearchParams(window.location.search).get('next'));
    let resendInFlight = false;
    let cooldownTimer;

    CustomerServices.getCurrentUser().then(async user => {
      if (user) {
        window.location.replace(next);
      }
    }).catch(() => {});

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const email = String(data.get('email') || '').trim();
      const password = String(data.get('password') || '');
      setBusy(button, true, 'Signing in…');
      setStatus(status, 'Signing in…', false);
      try {
        await CustomerServices.signInWithPassword(email, password);
        const user = await CustomerServices.getCurrentUser();
        if (!user) throw new Error('Sign-in succeeded, but no authenticated session was restored.');
        if (!user.email_confirmed_at) throw new Error('Please verify your email before accessing customer services.');
        const profile = await CustomerServices.getProfile(user.id);
        if (!profile) throw new Error('Your account is verified, but the customer profile could not be found.');
        window.location.replace(next);
      } catch (error) {
        if (error && (error.code === 'email_not_confirmed' || /email not confirmed|email_not_confirmed/i.test(error.message || ''))) {
          setStatus(status, 'Email or password is incorrect, or this account still needs email verification. You can request a code below.', true);
        } else {
          setStatus(status, 'Email or password is incorrect. Please try again or use Account recovery.', true);
        }
      } finally {
        setBusy(button, false, 'Sign in');
      }
    });

    resendButton.addEventListener('click', async () => {
      if (resendInFlight || resendButton.disabled) return;
      if (!emailInput.checkValidity()) {
        emailInput.reportValidity();
        return;
      }

      const email = String(emailInput.value || '').trim().toLowerCase();
      const existingContext = getContext();
      if (existingContext && existingContext.email === email && existingContext.resendAfter > Date.now()) {
        setStatus(status, 'Please wait for the resend cooldown to finish before requesting another code.', true);
        return;
      }

      resendInFlight = true;
      resendButton.disabled = true;
      resendButton.textContent = 'Requesting code…';
      const context = {
        email,
        flow: 'signup',
        next,
        resendAfter: Date.now() + cooldownSeconds * 1000,
        metadata: null
      };
      saveContext(context);
      if (cooldownTimer) clearInterval(cooldownTimer);
      cooldownTimer = setInterval(() => {
        if (context.resendAfter > Date.now()) return;
        clearInterval(cooldownTimer);
        cooldownTimer = null;
        resendButton.disabled = false;
        resendButton.textContent = 'Resend verification code';
      }, 1000);

      try {
        await CustomerServices.resendSignupCode(email);
        setStatus(status, 'If this address has an unverified Sixora account, a code has been requested. Enter it on the verification page.', false);
        window.location.assign('verify-email.html');
      } catch (error) {
        setStatus(status, emailRequestError(error, 'The verification code could not be requested. Please wait and try again later.'), true);
      } finally {
        resendInFlight = false;
        if (context.resendAfter > Date.now()) {
          const remaining = Math.ceil((context.resendAfter - Date.now()) / 1000);
          resendButton.textContent = `Resend verification code (${remaining}s)`;
        }
      }
    });
  }

  function initVerification() {
    const form = document.querySelector('[data-verify-form]');
    const status = document.querySelector('[data-verify-status]');
    const code = form.elements.token;
    const verifyButton = form.querySelector('[type="submit"]');
    const resendButton = document.querySelector('[data-resend]');
    const countdown = document.querySelector('[data-resend-countdown]');
    let context = getContext();
    let timer;
    let resendInFlight = false;

    if (!context) setStatus(status, 'No verification request is active in this browser session. Return to signup to request a code.', true);
    if (context) document.querySelector('[data-verify-email]').textContent = maskEmail(context.email);

    code.addEventListener('input', () => {
      code.value = code.value.replace(/\D/g, '').slice(0, 6);
      code.setCustomValidity('');
    });

    const updateCooldown = () => {
      if (!context || !resendButton) return;
      const remaining = Math.max(0, Math.ceil((context.resendAfter - Date.now()) / 1000));
      resendButton.disabled = remaining > 0;
      if (countdown) countdown.textContent = remaining ? `(${remaining}s)` : '';
      if (!remaining && timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    if (context) {
      updateCooldown();
      if (context.resendAfter > Date.now()) timer = setInterval(updateCooldown, 1000);
    }

    resendButton.addEventListener('click', async () => {
      if (!context || resendButton.disabled || resendInFlight) return;
      resendInFlight = true;
      context.resendAfter = Date.now() + cooldownSeconds * 1000;
      saveContext(context);
      resendButton.disabled = true;
      updateCooldown();
      if (timer) clearInterval(timer);
      timer = setInterval(updateCooldown, 1000);
      setStatus(status, 'Sending another code…', false);
      try {
        await CustomerServices.resendSignupCode(context.email);
        setStatus(status, 'Supabase accepted the resend request. Check your inbox if the account is still unverified; this response does not confirm delivery.', false);
      } catch (error) {
        setStatus(status, emailRequestError(error, 'The code could not be resent right now. Please wait before trying again.'), true);
      } finally {
        resendInFlight = false;
      }
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!context) return;
      if (!/^\d{6}$/.test(code.value)) {
        code.setCustomValidity('Enter the six-digit code from your email.');
        form.reportValidity();
        return;
      }
      setBusy(verifyButton, true, 'Verifying…');
      setStatus(status, 'Verifying your email…', false);
      try {
        let verified;
        try {
          verified = await CustomerServices.verifySignupCode(context.email, code.value);
        } catch (error) {
          const message = String(error && error.message || '');
          if ((error && (error.status === 400 || error.status === 422)) ||
              /otp_expired|invalid.*(token|otp)|token.*(not found|expired)/i.test(message)) {
            setStatus(status, 'That code is invalid or expired. Check the latest email and try again, or request a new code.', true);
          } else {
            setStatus(status, emailRequestError(error, 'We could not verify the code because of a temporary connection problem. Please try again.'), true);
          }
          return;
        }
        if (!verified || !verified.user || !verified.session) {
          setStatus(status, 'Supabase did not confirm the code with an authenticated session. Please request a new code or contact support.', true);
          return;
        }
        try {
          const user = await CustomerServices.getCurrentUser();
          if (!user) throw new Error('Authenticated user could not be confirmed.');
          await ensureProfile(user, context.metadata || {
            full_name: user.user_metadata?.full_name || null,
            phone: null,
            country: null,
            city: null
          });
        } catch (_) {
          setStatus(status, 'The code was accepted, but your account could not be fully loaded. Try signing in or contact Sixora support.', true);
          return;
        }
        sessionStorage.removeItem(contextKey);
        window.location.replace(context.next || '/customer/dashboard.html');
      } finally {
        setBusy(verifyButton, false, 'Verify and continue');
      }
    });
  }

  function initReset() {
    const requestForm = document.querySelector('[data-reset-request-form]');
    const updateForm = document.querySelector('[data-reset-update-form]');
    const requestStatus = document.querySelector('[data-reset-request-status]');
    const updateStatus = document.querySelector('[data-reset-update-status]');
    let recoveryEmail = '';

    requestForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!requestForm.reportValidity()) return;
      const data = new FormData(requestForm);
      recoveryEmail = String(data.get('email') || '').trim().toLowerCase();
      const button = requestForm.querySelector('[type="submit"]');
      setBusy(button, true, 'Sending…');
      setStatus(requestStatus, 'Sending a recovery code…', false);
      try {
        await CustomerServices.requestPasswordRecovery(recoveryEmail);
        requestForm.hidden = true;
        updateForm.hidden = false;
        setStatus(updateStatus, 'If this email belongs to an account, Supabase accepted the recovery request. Check your inbox; delivery is not confirmed by this response.', false);
      } catch (error) {
        setStatus(requestStatus, emailRequestError(error, 'A recovery code could not be requested. Please try again later.'), true);
      } finally {
        setBusy(button, false, 'Send recovery code');
      }
    });

    updateForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!updateForm.reportValidity()) return;
      const data = new FormData(updateForm);
      const token = String(data.get('token') || '').trim();
      const password = String(data.get('password') || '');
      const confirmation = String(data.get('confirm_password') || '');
      if (!recoveryEmail) {
        setStatus(updateStatus, 'Request a recovery code first.', true);
        return;
      }
      if (password.length < 6) {
        setStatus(updateStatus, 'Use a password with at least 6 characters.', true);
        return;
      }
      if (password !== confirmation) {
        setStatus(updateStatus, 'Passwords do not match.', true);
        return;
      }
      const button = updateForm.querySelector('[type="submit"]');
      setBusy(button, true, 'Updating…');
      setStatus(updateStatus, 'Verifying the code…', false);
      try {
        const verified = await CustomerServices.verifyRecoveryCode(recoveryEmail, token);
        if (!verified || !verified.user || !verified.session) {
          throw new Error('The recovery code did not establish a secure session. Request a new code and try again.');
        }
        const currentUser = await CustomerServices.getCurrentUser();
        if (!currentUser || currentUser.id !== verified.user.id) {
          throw new Error('The recovery session could not be confirmed. Request a new code and try again.');
        }
        await CustomerServices.updatePassword(password);
        await CustomerServices.signOut();
        window.location.assign('login.html');
      } catch (error) {
        setStatus(updateStatus, error.message || 'The recovery code is invalid or expired.', true);
      } finally {
        setBusy(button, false, 'Update password');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.dataset.authPage;
    if (page === 'signup') initSignup();
    if (page === 'login') initLogin();
    if (page === 'verify') initVerification();
    if (page === 'reset') initReset();
  });
})();
