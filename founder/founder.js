(() => {
  const pageSize = 25;
  const state = {
    user: null,
    orders: [],
    customers: new Map(),
    founders: [],
    selectedOrder: null,
    selectedTicket: null,
    ideas: [],
    ideaOffset: 0,
    orderOffset: 0,
    ticketChannel: null,
    orderChannel: null
  };

  function node(tag, className, text) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (text !== undefined && text !== null) result.textContent = String(text);
    return result;
  }

  function setStatus(message, isError) {
    const target = document.querySelector('[data-founder-status]');
    target.textContent = message || '';
    target.hidden = !message;
    target.classList.toggle('notice-error', Boolean(isError));
  }

  function setError(message) {
    const target = document.querySelector('[data-founder-error]');
    target.textContent = message;
    target.hidden = false;
  }

  function formatDate(value) {
    if (!value) return 'Not provided';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Not provided'
      : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  }

  function statusBadge(status) {
    return node('span', `status ${String(status || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, status);
  }

  function renderOrders() {
    const body = document.querySelector('[data-founder-order-list]');
    const query = document.querySelector('[data-founder-order-search]').value.trim().toLowerCase();
    const customerMap = state.customers;
    const orders = state.orders.filter(order => {
      const customer = customerMap.get(order.customer_id);
      return [
        order.order_number, order.title, order.service_category,
        customer && customer.full_name, customer && customer.email
      ].filter(Boolean).join(' ').toLowerCase().includes(query);
    });
    if (!orders.length) {
      const row = node('tr');
      const cell = node('td');
      cell.colSpan = 6;
      cell.appendChild(node('div', 'empty-state', state.orders.length ? 'No orders match this search.' : 'No customer orders have been submitted yet.'));
      row.appendChild(cell);
      body.replaceChildren(row);
      return;
    }
    body.replaceChildren(...orders.map(order => {
      const customer = customerMap.get(order.customer_id);
      const row = node('tr');
      row.append(
        node('td', '', order.order_number),
        node('td', '', order.title),
        node('td', '', customer ? customer.full_name || customer.email : 'Customer'),
        node('td'),
        node('td', '', formatDate(order.created_at))
      );
      row.children[3].appendChild(statusBadge(order.status));
      const openCell = node('td');
      const button = node('button', 'secondary-button', 'Open');
      button.type = 'button';
      button.addEventListener('click', () => openOrder(order).catch(error => setError(`Could not load order details: ${error.message}`)));
      openCell.appendChild(button);
      row.appendChild(openCell);
      return row;
    }));
  }

  async function loadOrders(reset) {
    const body = document.querySelector('[data-founder-order-list]');
    const more = document.querySelector('[data-founder-order-more]');
    const filter = document.querySelector('[data-founder-order-status]').value;
    const query = document.querySelector('[data-founder-order-search]').value.trim();
    const fromDate = document.querySelector('[data-founder-date-from]').value;
    const toDate = document.querySelector('[data-founder-date-to]').value;
    if (fromDate && toDate && fromDate > toDate) {
      setStatus('The submission start date must be on or before the end date.', true);
      return;
    }
    if (reset) {
      state.orderOffset = 0;
      state.orders = [];
      body.replaceChildren();
    }
    more.disabled = true;
    setStatus('Loading customer orders…', false);
    try {
      const orders = await CustomerServices.listFounderOrders({
        query,
        status: filter,
        fromDate,
        toDate,
        offset: state.orderOffset,
        limit: pageSize
      });
      if (!Array.isArray(orders)) throw new Error('The orders response was not in the expected format.');
      state.orders.push(...orders);
      state.orderOffset += orders.length;
      more.hidden = orders.length < pageSize;
      renderOrders();
      setStatus('', false);
    } finally {
      more.disabled = false;
    }
  }

  async function openOrder(order) {
    state.selectedOrder = order;
    const panel = document.querySelector('[data-founder-order-detail]');
    const customer = state.customers.get(order.customer_id);
    panel.hidden = false;
    document.querySelector('[data-founder-detail-number]').textContent = order.order_number;
    document.querySelector('[data-founder-detail-title]').textContent = order.title;
    document.querySelector('[data-founder-customer]').textContent = customer
      ? [customer.full_name, customer.email, customer.phone, [customer.city, customer.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')
      : 'Customer contact details are not available.';
    document.querySelector('[data-founder-service]').textContent = order.service_category;
    document.querySelector('[data-founder-budget]').textContent = order.budget_range;
    document.querySelector('[data-founder-deadline]').textContent = order.deadline || 'Not provided';
    document.querySelector('[data-founder-priority]').textContent = order.priority;
    document.querySelector('[data-founder-description]').textContent = order.description;
    document.querySelector('[data-founder-requirements]').textContent = order.requirements;

    const form = document.querySelector('[data-founder-order-form]');
    form.elements.status.value = order.status;
    const assignee = form.elements.assigned_founder_id;
    assignee.replaceChildren(node('option', '', 'Unassigned'));
    assignee.options[0].value = '';
    state.founders.forEach(founder => {
      const option = node('option', '', founder.display_name);
      option.value = founder.user_id;
      assignee.appendChild(option);
    });
    assignee.value = order.assigned_founder_id || '';

    const quoteForm = document.querySelector('[data-founder-quote-form]');
    quoteForm.elements.quotation_amount.value = order.quotation_amount === null ? '' : order.quotation_amount;
    quoteForm.elements.quotation_currency.value = order.quotation_currency || 'USD';
    quoteForm.elements.expected_completion_date.value = order.expected_completion_date || '';
    quoteForm.elements.quotation_details.value = order.quotation_details || '';

    const [history, attachments, messages] = await Promise.all([
      CustomerServices.getOrderHistory(order.id),
      CustomerServices.getOrderAttachments(order.id),
      CustomerServices.listOrderMessages(order.id)
    ]);
    renderHistory(document.querySelector('[data-founder-history]'), history);
    await renderAttachments(document.querySelector('[data-founder-attachments]'), attachments);
    renderMessages(document.querySelector('[data-founder-message-history]'), messages);
    if (state.orderChannel) await CustomerServices.removeChannel(state.orderChannel);
    state.orderChannel = await CustomerServices.subscribeToOrder(order.id, () => {
      Promise.all([
        CustomerServices.getOrderHistory(order.id),
        CustomerServices.getOrderAttachments(order.id),
        CustomerServices.listOrderMessages(order.id)
      ]).then(async ([nextHistory, nextAttachments, nextMessages]) => {
        renderHistory(document.querySelector('[data-founder-history]'), nextHistory);
        await renderAttachments(document.querySelector('[data-founder-attachments]'), nextAttachments);
        renderMessages(document.querySelector('[data-founder-message-history]'), nextMessages);
      }).catch(error => setError(`Could not refresh order updates: ${error.message}`));
    });
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderHistory(target, history) {
    target.replaceChildren();
    if (!history.length) {
      target.appendChild(node('p', 'empty-state', 'No status changes yet.'));
      return;
    }
    history.forEach(item => {
      const step = node('div', 'timeline-step done');
      step.appendChild(node('i'));
      const detail = node('div');
      detail.appendChild(node('strong', '', item.new_status));
      if (item.note) detail.appendChild(node('p', '', item.note));
      detail.appendChild(node('small', '', formatDate(item.created_at)));
      step.appendChild(detail);
      target.appendChild(step);
    });
  }

  async function renderAttachments(target, attachments) {
    target.replaceChildren();
    if (!attachments.length) {
      target.appendChild(node('li', 'empty-state', 'No attachments.'));
      return;
    }
    for (const attachment of attachments) {
      const row = node('li', 'attachment-item');
      row.appendChild(node('span', 'attachment-name', `${attachment.original_filename} · ${(attachment.size_bytes / 1024 / 1024).toFixed(2)} MB`));
      const button = node('button', 'secondary-button', 'Download');
      button.type = 'button';
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          const url = await CustomerServices.getSignedFileUrl('project-attachments', attachment.storage_path);
          const link = node('a');
          link.href = url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.download = attachment.original_filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
        } catch (error) {
          setError(`Could not download attachment: ${error.message}`);
        } finally {
          button.disabled = false;
        }
      });
      row.appendChild(button);
      target.appendChild(row);
    }
  }

  function renderMessages(target, messages) {
    target.replaceChildren();
    if (!messages.length) {
      target.appendChild(node('p', 'empty-state', 'No messages in this order yet.'));
      return;
    }
    messages.forEach(message => {
      const bubble = node('article', `message-bubble ${message.sender_id === state.user.id ? 'customer' : 'team'}`);
      bubble.appendChild(node('p', '', message.body));
      bubble.appendChild(node('time', '', formatDate(message.created_at)));
      target.appendChild(bubble);
    });
    target.scrollTop = target.scrollHeight;
  }

  async function loadTickets() {
    const target = document.querySelector('[data-founder-ticket-list]');
    const tickets = await CustomerServices.listFounderTickets({ limit: 50 });
    target.replaceChildren();
    if (!tickets.length) {
      target.appendChild(node('li', 'empty-state', 'No support tickets have been submitted yet.'));
      return;
    }
    tickets.forEach(ticket => {
      const item = node('li');
      const button = node('button', 'support-ticket-button');
      button.type = 'button';
      button.appendChild(node('strong', '', `${ticket.ticket_number} · ${ticket.subject}`));
      button.appendChild(node('span', '', `${ticket.status} · ${formatDate(ticket.created_at)}`));
      button.addEventListener('click', () => openTicket(ticket).catch(error => setError(`Could not load support ticket: ${error.message}`)));
      item.appendChild(button);
      target.appendChild(item);
    });
  }

  async function openTicket(ticket) {
    state.selectedTicket = ticket;
    const panel = document.querySelector('[data-founder-ticket-detail]');
    panel.hidden = false;
    document.querySelector('[data-founder-ticket-title]').textContent = `${ticket.ticket_number} · ${ticket.subject}`;
    const customer = state.customers.get(ticket.customer_id);
    document.querySelector('[data-founder-ticket-customer]').textContent = customer
      ? `${customer.full_name || 'Customer'} · ${customer.email}`
      : 'Customer';
    const status = document.querySelector('[data-founder-ticket-status]');
    status.value = ticket.status;
    const messages = await CustomerServices.listSupportMessages(ticket.id);
    renderMessages(document.querySelector('[data-founder-ticket-messages]'), messages);
    if (state.ticketChannel) await CustomerServices.removeChannel(state.ticketChannel);
    state.ticketChannel = await CustomerServices.subscribeToSupportTicket(ticket.id, () => {
      CustomerServices.listSupportMessages(ticket.id)
        .then(items => renderMessages(document.querySelector('[data-founder-ticket-messages]'), items))
        .catch(error => setError(`Could not refresh support messages: ${error.message}`));
    });
  }

  function renderIdeas(reset) {
    const body = document.querySelector('[data-founder-idea-list]');
    if (reset) body.replaceChildren();
    if (!state.ideas.length) {
      const row = node('tr');
      const cell = node('td');
      cell.colSpan = 6;
      cell.appendChild(node('div', 'empty-state', 'No public ideas or suggestions have been submitted.'));
      row.appendChild(cell);
      body.replaceChildren(row);
      return;
    }
    body.replaceChildren(...state.ideas.map(idea => {
      const row = node('tr');
      row.append(
        node('td', '', formatDate(idea.created_at)),
        node('td', '', idea.category),
        node('td', '', idea.thought),
        node('td', '', [idea.name, idea.email].filter(Boolean).join(' · ') || 'Anonymous'),
        node('td', '', idea.reviewed ? 'Reviewed' : 'Needs review')
      );
      const action = node('td');
      if (!idea.reviewed) {
        const button = node('button', 'secondary-button', 'Mark reviewed');
        button.type = 'button';
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            await CustomerServices.markIdeaReviewed(idea.id);
            idea.reviewed = true;
            idea.reviewed_at = new Date().toISOString();
            renderIdeas(false);
            setStatus('Idea marked as reviewed.', false);
          } catch (error) {
            setError(`Could not review idea: ${error.message}`);
            button.disabled = false;
          }
        });
        action.appendChild(button);
      }
      row.appendChild(action);
      return row;
    }));
  }

  function renderCustomers(customers) {
    const body = document.querySelector('[data-founder-customer-list]');
    if (!customers.length) {
      const row = node('tr');
      const cell = node('td');
      cell.colSpan = 5;
      cell.appendChild(node('div', 'empty-state', 'No registered customer profiles yet.'));
      row.appendChild(cell);
      body.replaceChildren(row);
      return;
    }
    body.replaceChildren(...customers.map(customer => {
      const row = node('tr');
      row.append(
        node('td', '', customer.full_name || 'Customer'),
        node('td', '', customer.email),
        node('td', '', customer.phone || 'Not provided'),
        node('td', '', [customer.city, customer.country].filter(Boolean).join(', ') || 'Not provided'),
        node('td', '', formatDate(customer.created_at))
      );
      return row;
    }));
  }

  function renderOverview(customers, ideas, orders, tickets) {
    const activeStatuses = new Set(['In Progress', 'Review/Revision']);
    document.querySelector('[data-founder-overview-ideas]').textContent =
      String(ideas.filter(idea => !idea.reviewed).length);
    document.querySelector('[data-founder-overview-customers]').textContent =
      String(customers.length);
    document.querySelector('[data-founder-overview-new-orders]').textContent =
      String(orders.filter(order => order.status === 'New Request').length);
    document.querySelector('[data-founder-overview-active-orders]').textContent =
      String(orders.filter(order => activeStatuses.has(order.status)).length);
    document.querySelector('[data-founder-overview-completed]').textContent =
      String(orders.filter(order => order.status === 'Completed').length);
    document.querySelector('[data-founder-overview-support]').textContent =
      String(tickets.filter(ticket => !['Resolved', 'Closed'].includes(ticket.status)).length);
  }

  async function loadIdeas(reset) {
    const more = document.querySelector('[data-founder-idea-more]');
    if (reset) {
      state.ideaOffset = 0;
      state.ideas = [];
    }
    more.disabled = true;
    try {
      const ideas = await CustomerServices.listFounderIdeas({
        offset: state.ideaOffset,
        limit: 25
      });
      if (!Array.isArray(ideas)) throw new Error('The ideas response was not in the expected format.');
      state.ideas.push(...ideas);
      state.ideaOffset += ideas.length;
      more.hidden = ideas.length < 25;
      renderIdeas(reset);
    } finally {
      more.disabled = false;
    }
  }

  function bindActions() {
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    if (requestedTab) {
      const target = document.querySelector(`[data-founder-tab="${requestedTab}"]`);
      if (target) target.click();
    }

    document.querySelectorAll('[data-founder-tab]').forEach(button => {
      button.addEventListener('click', () => {
        const selected = button.dataset.founderTab;
        document.querySelectorAll('[data-founder-tab]').forEach(tab => {
          const active = tab === button;
          tab.classList.toggle('active', active);
          tab.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('[data-founder-section]').forEach(section => {
          section.hidden = section.dataset.founderSection !== selected;
        });
      });

      document.querySelector('[data-founder-idea-more]').addEventListener('click', () => {
        loadIdeas(false).catch(error => setError(`Could not load more ideas: ${error.message}`));
      });
    });

    let searchTimer;
    document.querySelector('[data-founder-order-search]').addEventListener('input', () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => loadOrders(true).catch(error => setError(`Could not search orders: ${error.message}`)), 250);
    });
    document.querySelector('[data-founder-order-status]').addEventListener('change', () => loadOrders(true).catch(error => setError(`Could not load orders: ${error.message}`)));
    document.querySelector('[data-founder-date-from]').addEventListener('change', () => loadOrders(true).catch(error => setError(`Could not filter orders: ${error.message}`)));
    document.querySelector('[data-founder-date-to]').addEventListener('change', () => loadOrders(true).catch(error => setError(`Could not filter orders: ${error.message}`)));
    document.querySelector('[data-founder-refresh]').addEventListener('click', () => loadOrders(true).catch(error => setError(`Could not refresh orders: ${error.message}`)));
    document.querySelector('[data-founder-order-more]').addEventListener('click', () => loadOrders(false).catch(error => setError(`Could not load more orders: ${error.message}`)));
    document.querySelector('[data-founder-close-order]').addEventListener('click', async () => {
      document.querySelector('[data-founder-order-detail]').hidden = true;
      state.selectedOrder = null;
      if (state.orderChannel) {
        await CustomerServices.removeChannel(state.orderChannel);
        state.orderChannel = null;
      }
    });

    document.querySelector('[data-founder-order-form]').addEventListener('submit', async event => {
      event.preventDefault();
      if (!state.selectedOrder) return;
      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const updated = await CustomerServices.updateOrderAsFounder(state.selectedOrder.id, {
          status: form.elements.status.value,
          assigned_founder_id: form.elements.assigned_founder_id.value || null
        });
        state.selectedOrder = updated;
        state.orders = state.orders.map(order => order.id === updated.id ? updated : order);
        renderOrders();
        await openOrder(updated);
        setStatus(`Order ${updated.order_number} was updated.`, false);
      } catch (error) {
        setError(`Could not update order: ${error.message}`);
      } finally {
        button.disabled = false;
      }
    });

    document.querySelector('[data-founder-quote-form]').addEventListener('submit', async event => {
      event.preventDefault();
      if (!state.selectedOrder) return;
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const amount = Number(form.elements.quotation_amount.value);
        if (!Number.isFinite(amount) || amount < 0) throw new Error('Enter a valid non-negative quotation amount.');
        const updated = await CustomerServices.updateOrderAsFounder(state.selectedOrder.id, {
          quotation_amount: amount,
          quotation_currency: form.elements.quotation_currency.value.trim().toUpperCase(),
          quotation_details: form.elements.quotation_details.value.trim() || null,
          expected_completion_date: form.elements.expected_completion_date.value || null,
          quotation_response: null,
          status: 'Awaiting Approval'
        });
        state.selectedOrder = updated;
        state.orders = state.orders.map(order => order.id === updated.id ? updated : order);
        renderOrders();
        await openOrder(updated);
        setStatus(`Quotation sent for ${updated.order_number}; the customer can now accept or decline it.`, false);
      } catch (error) {
        setError(`Could not send quotation: ${error.message}`);
      } finally {
        button.disabled = false;
      }
    });

    document.querySelector('[data-founder-message-form]').addEventListener('submit', async event => {
      event.preventDefault();
      if (!state.selectedOrder) return;
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await CustomerServices.sendOrderMessage(state.selectedOrder.id, form.elements.message.value);
        form.reset();
        renderMessages(document.querySelector('[data-founder-message-history]'), await CustomerServices.listOrderMessages(state.selectedOrder.id));
        setStatus('Your customer message was sent.', false);
      } catch (error) {
        setError(`Could not send customer message: ${error.message}`);
      } finally {
        button.disabled = false;
      }
    });

    document.querySelector('[data-founder-ticket-save-status]').addEventListener('click', async event => {
      if (!state.selectedTicket) return;
      const button = event.currentTarget;
      button.disabled = true;
      try {
        state.selectedTicket = await CustomerServices.updateSupportStatus(
          state.selectedTicket.id,
          document.querySelector('[data-founder-ticket-status]').value
        );
        await loadTickets();
        await openTicket(state.selectedTicket);
        setStatus(`Ticket ${state.selectedTicket.ticket_number} was updated.`, false);
      } catch (error) {
        setError(`Could not update ticket status: ${error.message}`);
      } finally {
        button.disabled = false;
      }
    });

    document.querySelector('[data-founder-ticket-reply]').addEventListener('submit', async event => {
      event.preventDefault();
      if (!state.selectedTicket) return;
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await CustomerServices.sendSupportMessage(state.selectedTicket.id, form.elements.message.value);
        form.reset();
        renderMessages(document.querySelector('[data-founder-ticket-messages]'), await CustomerServices.listSupportMessages(state.selectedTicket.id));
        setStatus('Your support reply was sent.', false);
      } catch (error) {
        setError(`Could not send support reply: ${error.message}`);
      } finally {
        button.disabled = false;
      }
    });

    document.querySelector('[data-founder-save-content]').addEventListener('click', async event => {
      const button = event.currentTarget;
      const status = document.querySelector('[data-founder-content-status]');
      button.disabled = true;
      status.hidden = false;
      status.textContent = 'Loading and validating portfolio JSON…';
      status.classList.remove('notice-error');
      try {
        const response = await fetch('../data/portfolio.json', { cache: 'no-store' });
        if (!response.ok) throw new Error('The current portfolio JSON could not be loaded.');
        const portfolio = await response.json();
        const client = await CustomerServices.ready();
        const invocation = await client.functions.invoke('save-portfolio', {
          body: { portfolio }
        });
        if (invocation.error) throw new Error(invocation.error.message || 'The protected save failed.');
        const commit = invocation.data && invocation.data.commit;
        status.textContent = commit
          ? `Portfolio saved successfully. GitHub commit: ${commit}`
          : 'Portfolio saved successfully.';
      } catch (error) {
        status.textContent = `Could not save portfolio content: ${error.message}`;
        status.classList.add('notice-error');
      } finally {
        button.disabled = false;
      }
    });
  }

  async function initialize() {
    document.querySelector('[data-founder-sign-out]').addEventListener('click', async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        await CustomerServices.signOut();
        window.location.assign('../index.html');
      } catch (error) {
        button.disabled = false;
        setError(`Could not sign out: ${error.message}`);
      }
    });
    const status = document.querySelector('[data-founder-status]');
    try {
      state.user = await CustomerServices.getCurrentUser();
      if (!state.user) {
        const next = `${window.location.pathname}${window.location.search}`;
        window.location.replace(`../customer/login.html?next=${encodeURIComponent(next)}`);
        return;
      }
      const member = await CustomerServices.getFounderMember(state.user.id);
      if (!member) {
        setStatus('This account is not an active founder account. Founder access must be added by an authorized administrator.', true);
        return;
      }
      document.querySelector('[data-founder-identity]').textContent = member.display_name;
      const content = document.querySelector('[data-founder-content]');
      content.hidden = false;
      setStatus(`Signed in as ${member.display_name}.`, false);

      const [customers, founders] = await Promise.all([
        CustomerServices.getFounderCustomers(),
        CustomerServices.listFounders()
      ]);
      customers.forEach(customer => state.customers.set(customer.user_id, customer));
      state.founders = founders;
      renderCustomers(customers);
      bindActions();
      await Promise.all([loadIdeas(true), loadOrders(true), loadTickets()]);
      const tickets = await CustomerServices.listFounderTickets({ limit: 100 });
      renderOverview(customers, state.ideas, state.orders, tickets);
    } catch (error) {
      setStatus('', false);
      setError(`Founder workspace could not load: ${error.message}`);
    } finally {
      if (status.hidden) status.textContent = '';
    }
  }

  document.addEventListener('DOMContentLoaded', initialize, { once: true });
})();
