(() => {
  const link = document.getElementById('customer-auth-link');
  const status = document.getElementById('customer-session-status');
  if (!link) return;

  const updateLink = user => {
    link.href = user ? '/customer/dashboard.html' : '/customer/login.html';
    link.textContent = user ? 'My Dashboard' : 'Login';
    if (status) {
      status.textContent = '';
      status.hidden = true;
    }
  };

  CustomerServices.getCurrentUser()
    .then(updateLink)
    .catch(error => {
      if (status) {
        status.textContent = `Unable to check your sign-in status: ${error.message}`;
        status.hidden = false;
      }
    });

  CustomerServices.onAuthStateChange((event, user, error) => {
    if (error) {
      if (status) {
        status.textContent = `Unable to monitor your sign-in status: ${error.message}`;
        status.hidden = false;
      }
      return;
    }
    updateLink(user);
  });
})();
