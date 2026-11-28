(() => {
  const pageSizes = 25;
  const statusOptions = [
    'New Request', 'Under Review', 'Need More Information', 'Quotation Sent',
    'Awaiting Approval', 'In Progress', 'Review/Revision', 'Completed', 'Cancelled'
  ];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function setStatus(node, message, isError) {
    if (!node) return;
    node.textContent = message || '';
    node.hidden = !message;
    node.classList.toggle('notice-error', Boolean(isError));
  }

  function formatDate(value, includeTime) {
    if (!value) return 'Not available';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Not available';
    return new Intl.DateTimeFormat(undefined, includeTime
      ? { dateStyle: 'medium', timeStyle: 'short' }
      : { dateStyle: 'medium' }).format(date);
  }

  function statusClass(status) {
    return `status ${String(status || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  }

  function makeStatus(status) {
    return element('span', statusClass(status), status || 'Unknown status');
  }

  function emptyRow(tbody, columns, message, actionHref, actionLabel) {
    const row = element('tr');
    const cell = element('td');
    cell.colSpan = columns;
    const empty = element('div', 'empty-state', message);
    if (actionHref) {
      const link = element('a', 'secondary-button', actionLabel);
      link.href = actionHref;
      empty.appendChild(document.createElement('br'));
      empty.appendChild(link);
    }
    cell.appendChild(empty);
    row.appendChild(cell);
    tbody.replaceChildren(row);
  }

  function createShell(mount, page) {
    const slot = mount.querySelector('[data-page-slot]');
    const pageNodes = slot ? Array.from(slot.childNodes) : [];
    const shell = element('div', 'dashboard-shell');
    const sidebar = element('aside', 'dashboard-sidebar');
    sidebar.id = 'dashboard-sidebar';

    const brand = element('a', 'dashboard-brand');
    brand.href = '../index.html';
    const logo = element('img');
    logo.src = '../sixora-logo-lockup.webp';
    logo.alt = 'Sixora Technologies';
    brand.appendChild(logo);
    sidebar.appendChild(brand);

    const nav = element('nav', 'dashboard-nav');
    nav.setAttribute('aria-label', 'Customer portal');
    const routes = [
      ['dashboard', 'Dashboard', '▦', 'dashboard.html'],
      ['orders', 'My Orders', '□', 'orders.html'],
      ['new-project', 'New Project Request', '＋', 'new-project.html'],
      ['messages', 'Messages', '◌', 'messages.html'],
      ['notifications', 'Notifications', '◉', 'notifications.html'],
      ['profile', 'My Profile', '○', 'profile.html'],
      ['support', 'Help & Support', '?', 'support.html']
    ];
    routes.forEach(([key, label, icon, href]) => {
      const link = element('a');
      link.href = href;
      link.classList.toggle('active', key === page || (page === 'order-details' && key === 'orders'));
      if (link.classList.contains('active')) link.setAttribute('aria-current', 'page');
      link.appendChild(element('span', 'nav-icon', icon));
      link.appendChild(document.createTextNode(label));
      nav.appendChild(link);
    });

    const sidebarBottom = element('div', 'sidebar-bottom');
    const signIn = element('a');
    signIn.href = 'login.html';
    signIn.dataset.signInLink = '';
    signIn.appendChild(element('span', 'nav-icon', '↪'));
    signIn.appendChild(document.createTextNode('Sign in'));
    sidebarBottom.appendChild(signIn);
    sidebar.appendChild(nav);
    sidebar.appendChild(sidebarBottom);
    sidebar.appendChild(element('div', 'sidebar-status', 'Your account data is private to your customer session.'));

    const backdrop = element('button', 'sidebar-toggle-backdrop');
    backdrop.type = 'button';
    backdrop.setAttribute('aria-label', 'Close navigation');
    const main = element('main', 'dashboard-main');
    const topbar = element('header', 'dashboard-topbar');
    const menuButton = element('button', 'mobile-menu-button', '☰');
    menuButton.type = 'button';
    menuButton.setAttribute('aria-label', 'Open navigation');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-controls', sidebar.id);
    const welcome = element('div', 'welcome-copy');
    welcome.appendChild(element('strong', '', 'Customer portal'));
    welcome.appendChild(element('span', '', 'Secure project workspace'));
    const actions = element('div', 'topbar-actions');
    const newProject = element('a', 'primary-button', '＋ New Project');
    newProject.href = 'new-project.html';
    const notifications = element('a', 'icon-button', '◉');
    notifications.href = 'notifications.html';
    notifications.setAttribute('aria-label', 'Notifications');
    const profileButton = element('button', 'profile-button');
    profileButton.type = 'button';
    profileButton.setAttribute('aria-label', 'Open profile menu');
    profileButton.setAttribute('aria-expanded', 'false');
    profileButton.setAttribute('aria-controls', 'profile-dropdown');
    profileButton.appendChild(element('span', 'profile-avatar', 'S'));
    profileButton.appendChild(element('span', '', 'Account ⌄'));
    const topbarSignIn = element('a', 'secondary-button', 'Sign in');
    topbarSignIn.href = 'login.html';
    topbarSignIn.hidden = true;
    actions.append(newProject, notifications, topbarSignIn, profileButton);

    const dropdown = element('div', 'profile-dropdown');
    dropdown.id = 'profile-dropdown';
    const profileLink = element('a', '', 'My Profile');
    profileLink.href = 'profile.html';
    const supportLink = element('a', '', 'Help & Support');
    supportLink.href = 'support.html';
    const signOut = element('button', 'dropdown-action', 'Sign out');
    signOut.type = 'button';
    signOut.dataset.signOut = '';
    dropdown.append(profileLink, supportLink, signOut);
    topbar.append(menuButton, welcome, actions, dropdown);

    const content = element('div', 'dashboard-content');
    pageNodes.forEach(node => content.appendChild(node));
    main.append(topbar, content);
    shell.append(sidebar, backdrop, main);
    mount.replaceChildren(shell);
    bindShell(sidebar, backdrop, menuButton, profileButton, dropdown, signOut);
    return { content, signIn, signOut, profileButton, dropdown, topbarSignIn, welcome };
  }

  function bindShell(sidebar, backdrop, menuButton, profileButton, dropdown, signOutButton) {
    const closeSidebar = () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
    };
    menuButton.addEventListener('click', () => {
      const open = !sidebar.classList.contains('open');
      sidebar.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    });
    backdrop.addEventListener('click', closeSidebar);
    sidebar.querySelectorAll('a').forEach(link => link.addEventListener('click', closeSidebar));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && sidebar.classList.contains('open')) {
        closeSidebar();
        menuButton.focus();
      }
    });

    profileButton.addEventListener('click', () => {
      const open = dropdown.classList.toggle('open');
      profileButton.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', event => {
      if (dropdown.classList.contains('open') &&
          !dropdown.contains(event.target) &&
          !profileButton.contains(event.target)) {
        dropdown.classList.remove('open');
        profileButton.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && dropdown.classList.contains('open')) {
        dropdown.classList.remove('open');
        profileButton.setAttribute('aria-expanded', 'false');
        profileButton.focus();
      }
    });
    signOutButton.addEventListener('click', async () => {
      signOutButton.disabled = true;
      try {
        await CustomerServices.signOut();
        sessionStorage.removeItem('sixora-email-verification');
        window.location.assign('../index.html');
      } catch (error) {
        signOutButton.disabled = false;
        const status = document.querySelector('[data-page-error]');
        setStatus(status, `Could not sign out: ${error.message}`, true);
      }
    });
  }

  function updateHeader(shell, user, profile) {
    const name = profile && profile.full_name ? profile.full_name : user && user.email;
    const strong = shell.profileButton.querySelector('.profile-avatar');
    const text = shell.profileButton.querySelector('span:last-child');
    if (user) {
      shell.signIn.hidden = true;
      shell.topbarSignIn.hidden = true;
      shell.profileButton.hidden = false;
      shell.signOut.hidden = false;
      shell.welcome.querySelector('strong').textContent = `Welcome, ${profile && profile.full_name ? profile.full_name : user.email}`;
      shell.welcome.querySelector('span').textContent = user.email || 'Customer account';
      if (strong) strong.textContent = (name || 'S').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
      if (text) text.textContent = `${name || 'Account'} ⌄`;
    } else {
      shell.signIn.hidden = false;
      shell.topbarSignIn.hidden = false;
      shell.profileButton.hidden = true;
      shell.signOut.hidden = true;
      shell.welcome.querySelector('strong').textContent = 'Start a project';
      shell.welcome.querySelector('span').textContent = 'Email verification required to submit';
      if (strong) strong.textContent = 'S';
      if (text) text.textContent = 'Sign in ⌄';
    }
  }

  function showPageError(message) {
    const node = document.querySelector('[data-page-error]');
    setStatus(node, message, true);
  }

  function redirectToLogin() {
    const next = `${window.location.pathname}${window.location.search}`;
    window.location.replace(`login.html?next=${encodeURIComponent(next)}`);
  }

  function renderOrderRow(order, columns) {
    const row = element('tr');
    const orderNumber = element('td');
    orderNumber.appendChild(element('strong', '', order.order_number));
    row.appendChild(orderNumber);
    row.appendChild(element('td', '', order.title));
    row.appendChild(element('td', '', order.service_category));
    row.appendChild(element('td', '', formatDate(order.created_at)));
    const status = element('td');
    status.appendChild(makeStatus(order.status));
    row.appendChild(status);
    row.appendChild(element('td', '', formatDate(order.updated_at)));
    if (columns > 6) {
      const details = element('td');
      const link = element('a', 'secondary-button', 'View details');
      link.href = `order-details.html?id=${encodeURIComponent(order.id)}`;
      details.appendChild(link);
      row.appendChild(details);
    }
    return row;
  }

  async function renderDashboard() {
    const stats = document.querySelector('[data-overview-stats]');
    try {
      const overview = await CustomerServices.getOverview();
      const values = [
        ['[data-total-projects]', overview.total],
        ['[data-pending-projects]', overview.pending],
        ['[data-in-progress-projects]', overview.inProgress],
        ['[data-completed-projects]', overview.completed],
        ['[data-unread-count]', overview.unread]
      ];
      values.forEach(([selector, value]) => {
        const node = document.querySelector(selector);
        if (node) node.textContent = String(value);
      });

      const recent = document.querySelector('[data-recent-orders]');
      if (recent) {
        if (!overview.recentOrders.length) {
          emptyRow(recent, 4, 'You have no project orders yet.', 'new-project.html', 'Start a project');
        } else {
          recent.replaceChildren(...overview.recentOrders.map(order => {
            const row = element('tr');
            const orderLink = element('a', '', order.order_number);
            orderLink.href = `order-details.html?id=${encodeURIComponent(order.id)}`;
            const idCell = element('td');
            idCell.appendChild(orderLink);
            row.append(idCell, element('td', '', order.title));
            const statusCell = element('td');
            statusCell.appendChild(makeStatus(order.status));
            row.append(statusCell, element('td', '', formatDate(order.updated_at)));
            return row;
          }));
        }
      }

      const activity = document.querySelector('[data-recent-activity]');
      if (activity) {
        if (!overview.activity.length) {
          activity.replaceChildren(element('li', 'empty-state', 'Your project updates will appear here.'));
        } else {
          activity.replaceChildren(...overview.activity.map(item => {
            const li = element('li');
            li.appendChild(element('i'));
            const copy = element('div');
            const link = element('a', '', item.new_status || 'Project update');
            link.href = `order-details.html?id=${encodeURIComponent(item.order_id)}`;
            copy.append(link, document.createElement('br'));
            copy.appendChild(element('small', '', formatDate(item.created_at, true)));
            li.appendChild(copy);
            return li;
          }));
        }
      }
    } finally {
      if (stats) stats.setAttribute('aria-busy', 'false');
    }
  }

  function initOrders() {
    const root = document.querySelector('[data-orders]');
    if (!root) return;
    const results = root.querySelector('[data-order-results]');
    const search = root.querySelector('[data-order-search]');
    const filter = root.querySelector('[data-order-filter]');
    const sort = root.querySelector('[data-order-sort]');
    const status = root.querySelector('[data-orders-status]');
    const more = root.querySelector('[data-load-more]');
    let offset = 0;
    let loading = false;
    let debounce;

    const load = async (reset) => {
      if (loading) return;
      loading = true;
      if (reset) {
        offset = 0;
        results.replaceChildren();
        setStatus(status, 'Loading your orders…', false);
      }
      more.disabled = true;
      try {
        const orders = await CustomerServices.searchOrders({
          query: search.value.trim(),
          status: filter.value,
          sort: sort.value,
          offset,
          limit: pageSizes
        });
        if (!Array.isArray(orders)) throw new Error('The orders response was not in the expected format.');
        if (reset && orders.length === 0) {
          emptyRow(results, 7, 'You have no orders matching these filters.', 'new-project.html', 'Start a project');
        } else {
          results.append(...orders.map(order => renderOrderRow(order, 7)));
        }
        offset += orders.length;
        more.hidden = orders.length < pageSizes;
        setStatus(status, '', false);
      } catch (error) {
        setStatus(status, `Could not load orders: ${error.message}`, true);
      } finally {
        loading = false;
        more.disabled = false;
      }
    };

    search.addEventListener('input', () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => load(true), 250);
    });
    filter.addEventListener('change', () => load(true));
    sort.addEventListener('change', () => load(true));
    more.addEventListener('click', () => load(false));
    load(true);
  }

  function renderTimeline(target, history) {
    if (!target) return;
    if (!history.length) {
      target.replaceChildren(element('p', 'empty-state', 'No status updates are available yet.'));
      return;
    }
    target.replaceChildren(...history.map(item => {
      const step = element('div', 'timeline-step done');
      step.appendChild(element('i'));
      const copy = element('div');
      copy.appendChild(element('strong', '', item.new_status));
      if (item.note) copy.appendChild(element('p', '', item.note));
      copy.appendChild(element('small', '', formatDate(item.created_at, true)));
      step.appendChild(copy);
      return step;
    }));
  }

  async function loadOrderDetails(orderId, userId) {
    const root = document.querySelector('[data-order-details]');
    const state = root.querySelector('[data-order-detail-state]');
    const content = root.querySelector('[data-order-detail-content]');
    const actionStatus = root.querySelector('[data-order-action-status]');
    setStatus(state, 'Loading order details…', false);
    content.hidden = true;
    const [order, history, attachments] = await Promise.all([
      CustomerServices.getOrder(orderId),
      CustomerServices.getOrderHistory(orderId),
      CustomerServices.getOrderAttachments(orderId)
    ]);
    if (!order) {
      setStatus(state, 'No order was found for that order ID. Check the link or return to My Orders.', true);
      return;
    }
    const assignedFounder = order.assigned_founder_id
      ? await CustomerServices.getAssignedFounder(order.assigned_founder_id)
      : null;

    const write = (selector, value) => {
      const node = root.querySelector(selector);
      if (node) node.textContent = value === null || value === undefined || value === '' ? 'Not provided' : String(value);
    };
    write('[data-order-number]', order.order_number);
    write('[data-order-title]', order.title);
    write('[data-order-submitted]', formatDate(order.created_at, true));
    write('[data-order-service]', order.service_category);
    write('[data-order-budget]', order.budget_range);
    write('[data-order-deadline]', formatDate(order.deadline));
    write('[data-order-priority]', order.priority);
    write('[data-order-description]', order.description);
    write('[data-order-requirements]', order.requirements);
    write('[data-order-updated]', formatDate(order.updated_at, true));
    write('[data-order-founder]', assignedFounder ? assignedFounder.display_name : (order.assigned_founder_id ? 'Assigned Sixora founder' : 'Not assigned yet'));
    write('[data-order-quotation-details]', order.quotation_details);
    write('[data-order-completion]', formatDate(order.expected_completion_date));
    write('[data-order-quote-response]', order.quotation_response || (order.status === 'Awaiting Approval' ? 'Awaiting your response' : 'No response recorded'));
    const amount = order.quotation_amount === null
      ? 'No quotation has been sent yet.'
      : `${order.quotation_currency || ''} ${Number(order.quotation_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    write('[data-order-quotation]', amount);
    const status = root.querySelector('[data-order-status]');
    status.className = statusClass(order.status);
    status.textContent = order.status;
    const reference = root.querySelector('[data-order-reference]');
    if (order.reference_url) {
      reference.href = order.reference_url;
      reference.textContent = order.reference_url;
      reference.hidden = false;
    } else {
      reference.parentElement.hidden = true;
    }
    const otherRow = root.querySelector('[data-other-idea-row]');
    if (order.other_idea) {
      write('[data-other-idea]', order.other_idea);
      otherRow.hidden = false;
    } else {
      otherRow.hidden = true;
    }
    root.querySelector('[data-order-messages]').href = `messages.html?id=${encodeURIComponent(order.id)}`;
    renderTimeline(root.querySelector('[data-order-timeline]'), history);
    await renderAttachments(root.querySelector('[data-order-attachments]'), attachments);

    const quoteActions = root.querySelector('[data-quote-actions]');
    quoteActions.hidden = !(order.status === 'Awaiting Approval' &&
      order.quotation_amount !== null &&
      order.quotation_response === null);
    quoteActions.querySelectorAll('[data-quote-response]').forEach(button => {
      button.onclick = async () => {
        const response = button.dataset.quoteResponse;
        if (!window.confirm(`${response} this quotation?`)) return;
        quoteActions.querySelectorAll('button').forEach(item => { item.disabled = true; });
        setStatus(actionStatus, 'Saving your response…', false);
        try {
          await CustomerServices.respondToQuote(order.id, response);
          await loadOrderDetails(order.id, userId);
          setStatus(actionStatus, `Your quotation response (${response.toLowerCase()}) was saved.`, false);
        } catch (error) {
          setStatus(actionStatus, `Could not save your response: ${error.message}`, true);
          quoteActions.querySelectorAll('button').forEach(item => { item.disabled = false; });
        }
      };
    });
    content.hidden = false;
    state.hidden = true;
  }

  async function renderAttachments(target, attachments) {
    target.replaceChildren();
    if (!attachments.length) {
      target.appendChild(element('li', 'empty-state', 'No attachments were uploaded for this order.'));
      return;
    }
    for (const attachment of attachments) {
      const item = element('li', 'attachment-item');
      const name = element('span', 'attachment-name', `${attachment.original_filename} · ${(attachment.size_bytes / 1024 / 1024).toFixed(2)} MB`);
      const link = element('button', 'secondary-button', 'Download');
      link.type = 'button';
      link.addEventListener('click', async () => {
        link.disabled = true;
        try {
          const url = await CustomerServices.getSignedFileUrl('project-attachments', attachment.storage_path);
          const anchor = element('a');
          anchor.href = url;
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          anchor.download = attachment.original_filename;
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
        } catch (error) {
          setStatus(document.querySelector('[data-page-error]'), `Could not open this attachment: ${error.message}`, true);
        } finally {
          link.disabled = false;
        }
      });
      item.append(name, link);
      target.appendChild(item);
    }
  }

  function initOrderDetails(userId) {
    const root = document.querySelector('[data-order-details]');
    if (!root) return;
    const ids = new URLSearchParams(window.location.search).getAll('id');
    const id = ids.length === 1 ? ids[0].trim() : '';
    const validUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
    const validOrderNumber = /^SIX-\d{4,}$/i.test(id);
    if (!validUuid && !validOrderNumber) {
      setStatus(root.querySelector('[data-order-detail-state]'), 'The order ID is invalid. Return to My Orders and select an order.', true);
      return;
    }
    loadOrderDetails(id, userId).catch(error => {
      showPageError(`Could not load order details: ${error.message}`);
      setStatus(root.querySelector('[data-order-detail-state]'), 'Order details could not be loaded.', true);
    });
  }

  async function initProfile(profile, user) {
    const form = document.querySelector('[data-profile-form]');
    if (!form) return;
    const name = form.elements.full_name;
    const email = form.elements.email;
    const phone = form.elements.phone;
    const country = form.elements.country;
    const city = form.elements.city;
    name.value = profile.full_name || '';
    email.value = user.email || profile.email || '';
    phone.value = profile.phone || '';
    country.value = profile.country || '';
    city.value = profile.city || '';
    document.querySelector('[data-profile-name]').textContent = profile.full_name || user.email;
    document.querySelector('[data-profile-created]').textContent = formatDate(profile.created_at);

    const avatar = document.querySelector('[data-avatar-preview]');
    if (profile.avatar_path) {
      try {
        const url = await CustomerServices.getSignedFileUrl('profile-avatars', profile.avatar_path);
        const image = element('img');
        image.src = url;
        image.alt = '';
        avatar.replaceChildren(image);
      } catch (error) {
        showPageError(`Could not load your profile picture: ${error.message}`);
      }
    } else {
      avatar.textContent = (profile.full_name || user.email || 'S').trim().charAt(0).toUpperCase();
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const save = form.querySelector('[type="submit"]');
      const notice = form.querySelector('[data-profile-notice]');
      save.disabled = true;
      setStatus(notice, 'Saving profile…', false);
      try {
        const updated = await CustomerServices.updateProfile({
          full_name: name.value.trim(),
          phone: phone.value.trim() || null,
          country: country.value.trim() || null,
          city: city.value.trim() || null
        }, user.id);
        let message = 'Your profile was saved.';
        const file = form.elements.avatar_file.files[0];
        if (file) {
          try {
            const result = await CustomerServices.uploadAvatar(file, user.id, updated.avatar_path);
            updated.avatar_path = result.profile.avatar_path;
            form.elements.avatar_file.value = '';
            try {
              const url = await CustomerServices.getSignedFileUrl('profile-avatars', updated.avatar_path);
              const image = element('img');
              image.src = url;
              image.alt = '';
              avatar.replaceChildren(image);
            } catch (error) {
              message += ` Your profile picture was saved but could not be displayed: ${error.message}`;
            }
            if (result.cleanupWarning) message += ` The previous picture could not be removed: ${result.cleanupWarning}`;
          } catch (error) {
            document.querySelector('[data-profile-name]').textContent = updated.full_name || user.email;
            setStatus(notice, `Your contact details were saved, but the profile picture was not: ${error.message}`, true);
            return;
          }
        }
        document.querySelector('[data-profile-name]').textContent = updated.full_name || user.email;
        setStatus(notice, message, false);
      } catch (error) {
        setStatus(notice, `Could not save your profile: ${error.message}`, true);
      } finally {
        save.disabled = false;
      }
    });
  }

  async function initMessages(user) {
    const select = document.querySelector('[data-message-order]');
    const form = document.querySelector('[data-message-composer]');
    if (!select || !form) return;
    const history = document.querySelector('[data-message-history]');
    const status = document.querySelector('[data-message-status]');
    let channel;
    let selectedOrder;

    const render = async () => {
      selectedOrder = select.value;
      if (channel) {
        await CustomerServices.removeChannel(channel);
        channel = null;
      }
      const order = Array.from(select.options).find(option => option.value === selectedOrder);
      if (!order || !selectedOrder) {
        history.replaceChildren(element('p', 'empty-state', 'Select one of your orders to view its messages.'));
        return;
      }
      document.querySelector('[data-message-heading]').textContent = `${order.textContent}`;
      const messages = await CustomerServices.listOrderMessages(selectedOrder);
      renderMessageList(history, messages, user.id);
      await CustomerServices.markOrderMessagesRead(selectedOrder, user.id);
      channel = await CustomerServices.subscribeToOrder(selectedOrder, () => {
        CustomerServices.listOrderMessages(selectedOrder)
          .then(items => renderMessageList(history, items, user.id))
          .catch(error => setStatus(status, `Could not refresh messages: ${error.message}`, true));
      });
    };

    try {
      const orders = await CustomerServices.listOrdersForMessages();
      select.replaceChildren(element('option', '', 'Select a project'));
      select.options[0].value = '';
      orders.forEach(order => {
        const option = element('option', '', `${order.order_number} · ${order.title}`);
        option.value = order.id;
        select.appendChild(option);
      });
      const requestedId = new URLSearchParams(window.location.search).get('id');
      if (requestedId && orders.some(order => order.id === requestedId)) select.value = requestedId;
      select.addEventListener('change', () => render().catch(error => setStatus(status, `Could not load messages: ${error.message}`, true)));
      if (orders.length) await render();
      else history.replaceChildren(element('p', 'empty-state', 'You do not have any orders to message about yet.'));
    } catch (error) {
      setStatus(status, `Could not load your message conversations: ${error.message}`, true);
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!select.value || !form.reportValidity()) {
        if (!select.value) setStatus(status, 'Select one of your orders before sending a message.', true);
        return;
      }
      const field = form.elements.message;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await CustomerServices.sendOrderMessage(select.value, field.value);
        field.value = '';
        await render();
        setStatus(status, 'Your message was sent.', false);
      } catch (error) {
        setStatus(status, `Could not send your message: ${error.message}`, true);
      } finally {
        button.disabled = false;
      }
    });
  }

  function renderMessageList(target, messages, userId) {
    if (!messages.length) {
      target.replaceChildren(element('p', 'empty-state', 'No messages yet. Send a message to start the conversation.'));
      return;
    }
    target.replaceChildren(...messages.map(message => {
      const bubble = element('article', `message-bubble ${message.sender_id === userId ? 'customer' : 'team'}`);
      bubble.appendChild(element('p', '', message.body));
      bubble.appendChild(element('time', '', formatDate(message.created_at, true)));
      return bubble;
    }));
    target.scrollTop = target.scrollHeight;
  }

  async function initNotifications(user) {
    const list = document.querySelector('[data-notification-list]');
    const status = document.querySelector('[data-notification-status]');
    if (!list) return;
    const render = async () => {
      const notifications = await CustomerServices.listNotifications(50);
      if (!notifications.length) {
        list.replaceChildren(element('li', 'empty-state', 'You have no notifications yet.'));
        return;
      }
      list.replaceChildren(...notifications.map(item => {
        const li = element('li', item.read_at ? 'is-read' : 'is-unread');
        li.appendChild(element('i', 'notification-dot'));
        const content = element('div');
        content.appendChild(element('strong', '', item.title));
        content.appendChild(element('p', '', item.body));
        content.appendChild(element('small', '', formatDate(item.created_at, true)));
        if (item.order_id) {
          const link = element('a', 'notification-order-link', 'View order');
          link.href = `order-details.html?id=${encodeURIComponent(item.order_id)}`;
          content.appendChild(link);
        }
        if (!item.read_at) {
          const button = element('button', 'text-button', 'Mark as read');
          button.type = 'button';
          button.addEventListener('click', async () => {
            button.disabled = true;
            try {
              await CustomerServices.markNotificationRead(item.id);
              await render();
            } catch (error) {
              button.disabled = false;
              setStatus(status, `Could not update notification: ${error.message}`, true);
            }
          });
          content.appendChild(button);
        }
        li.appendChild(content);
        return li;
      }));
    };
    try {
      await render();
      const channel = await CustomerServices.subscribeToNotifications(user.id, () => {
        render().catch(error => setStatus(status, `Could not refresh notifications: ${error.message}`, true));
      });
      window.addEventListener('beforeunload', () => CustomerServices.removeChannel(channel));
    } catch (error) {
      setStatus(status, `Could not load notifications: ${error.message}`, true);
    }
  }

  async function initSupport() {
    const list = document.querySelector('[data-support-tickets]');
    const createForm = document.querySelector('[data-support-form]');
    const replyForm = document.querySelector('[data-support-reply]');
    const panel = document.querySelector('[data-support-thread]');
    const status = document.querySelector('[data-support-status]');
    if (!list || !createForm || !replyForm || !panel) return;
    let selectedTicket;
    let selectedTicketRecord;
    let channel;

    const loadTickets = async () => {
      const tickets = await CustomerServices.listSupportTickets();
      list.replaceChildren();
      if (!tickets.length) {
        list.appendChild(element('li', 'empty-state', 'You have no support tickets yet.'));
        panel.hidden = true;
        return tickets;
      }
      tickets.forEach(ticket => {
        const item = element('li');
        const button = element('button', 'support-ticket-button');
        button.type = 'button';
        button.classList.toggle('active', ticket.id === selectedTicket);
        button.appendChild(element('strong', '', `${ticket.ticket_number} · ${ticket.subject}`));
        button.appendChild(element('span', '', `${ticket.topic} · ${ticket.status} · ${formatDate(ticket.created_at)}`));
        button.addEventListener('click', () => loadThread(ticket).catch(error => setStatus(status, `Could not load ticket: ${error.message}`, true)));
        item.appendChild(button);
        list.appendChild(item);
      });
      return tickets;
    };

    const loadThread = async ticket => {
      selectedTicket = ticket.id;
      selectedTicketRecord = ticket;
      if (channel) {
        await CustomerServices.removeChannel(channel);
        channel = null;
      }
      document.querySelector('[data-support-thread-title]').textContent = `${ticket.ticket_number} · ${ticket.subject}`;
      document.querySelector('[data-support-thread-status]').textContent = `${ticket.topic} · ${ticket.status}`;
      panel.hidden = false;
      await loadTickets();
      const messages = await CustomerServices.listSupportMessages(ticket.id);
      renderMessageList(document.querySelector('[data-support-history]'), messages, CustomerPortal.user.id);
      channel = await CustomerServices.subscribeToSupportTicket(ticket.id, () => {
        CustomerServices.listSupportMessages(ticket.id)
          .then(items => renderMessageList(document.querySelector('[data-support-history]'), items, CustomerPortal.user.id))
          .catch(error => setStatus(status, `Could not refresh ticket messages: ${error.message}`, true));
      });
    };

    try {
      const tickets = await loadTickets();
      const requested = new URLSearchParams(window.location.search).get('ticket');
      const initial = tickets.find(ticket => ticket.id === requested) || tickets[0];
      if (initial) await loadThread(initial);
    } catch (error) {
      setStatus(status, `Could not load support tickets: ${error.message}`, true);
    }

    createForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!createForm.reportValidity()) return;
      const button = createForm.querySelector('[type="submit"]');
      button.disabled = true;
      const values = new FormData(createForm);
      try {
        const result = await CustomerServices.createSupportTicket({
          p_subject: String(values.get('subject') || '').trim(),
          p_topic: String(values.get('topic') || ''),
          p_message: String(values.get('message') || '').trim()
        });
        const ticket = Array.isArray(result) ? result[0] : result;
        if (!ticket || !ticket.id) throw new Error('The ticket was not confirmed by the database.');
        createForm.reset();
        await loadTickets();
        await loadThread(ticket);
        setStatus(status, `Support ticket ${ticket.ticket_number} was created.`, false);
      } catch (error) {
        setStatus(status, `Could not create support ticket: ${error.message}`, true);
      } finally {
        button.disabled = false;
      }
    });

    replyForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!selectedTicket || !replyForm.reportValidity()) return;
      const button = replyForm.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await CustomerServices.sendSupportMessage(selectedTicket, replyForm.elements.message.value);
        replyForm.reset();
        await loadThread(selectedTicketRecord);
        setStatus(status, 'Your reply was sent.', false);
      } catch (error) {
        setStatus(status, `Could not send your reply: ${error.message}`, true);
      } finally {
        button.disabled = false;
      }
    });
  }

  async function startPortal() {
    const mount = document.querySelector('[data-dashboard-app]');
    if (!mount) return;
    const page = mount.dataset.page || 'dashboard';
    const shell = createShell(mount, page);
    let user = null;
    let profile = null;
    const publicPage = false;

    try {
      user = await CustomerServices.getCurrentUser();
      if (!user && !publicPage) {
        redirectToLogin();
        return;
      }
      if (user) {
        profile = await CustomerServices.getProfile(user.id);
        if (!profile) throw new Error('Your authenticated account has no customer profile. Contact Sixora support.');
      }
      updateHeader(shell, user, profile);
      window.CustomerPortal = Object.freeze({ page, user, profile });
      document.addEventListener('sixora:session-updated', event => {
        updateHeader(shell, event.detail.user, event.detail.profile);
      });
      const unsubscribe = CustomerServices.onAuthStateChange((event, changedUser, error) => {
        if (error) {
          showPageError(`Could not monitor your session: ${error.message}`);
          return;
        }
        if (event === 'SIGNED_OUT' && !publicPage) {
          redirectToLogin();
          return;
        }
        if (publicPage && event === 'SIGNED_OUT') updateHeader(shell, null, null);
        if (publicPage && changedUser) updateHeader(shell, changedUser, null);
      });
      window.addEventListener('beforeunload', unsubscribe, { once: true });
      document.dispatchEvent(new CustomEvent('sixora:portal-ready', { detail: { page, user, profile } }));

      switch (page) {
        case 'dashboard':
          await renderDashboard();
          break;
        case 'orders':
          initOrders();
          break;
        case 'order-details':
          initOrderDetails(user.id);
          break;
        case 'profile':
          await initProfile(profile, user);
          break;
        case 'messages':
          await initMessages(user);
          break;
        case 'notifications':
          await initNotifications(user);
          break;
        case 'support':
          await initSupport();
          break;
      }
    } catch (error) {
      showPageError(`Customer portal could not load: ${error.message}`);
      if (publicPage) {
        window.CustomerPortal = Object.freeze({ page, user: null, profile: null, error });
        document.dispatchEvent(new CustomEvent('sixora:portal-ready', { detail: { page, user: null, profile: null, error } }));
      }
    }
  }

  document.addEventListener('DOMContentLoaded', startPortal, { once: true });
})();
