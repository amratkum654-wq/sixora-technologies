(() => {
  const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1';
  const fields = 'id,order_number,customer_id,title,service_category,description,requirements,reference_url,budget_range,deadline,priority,other_idea,status,assigned_founder_id,quotation_amount,quotation_currency,quotation_details,expected_completion_date,quotation_response,created_at,updated_at';
  const profileFields = 'id,email,full_name,phone,country,city,avatar_path,created_at,updated_at';
  let clientPromise;

  function loadSdk() {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SDK_URL;
      script.async = true;
      script.onload = () => {
        if (window.supabase && typeof window.supabase.createClient === 'function') {
          resolve();
        } else {
          reject(new Error('The Supabase JavaScript SDK did not initialize.'));
        }
      };
      script.onerror = () => reject(new Error('The Supabase JavaScript SDK could not be loaded.'));
      document.head.appendChild(script);
    });
  }

  function ready() {
    if (!clientPromise) {
      clientPromise = loadSdk().then(() => {
        const config = window.SIXORA_SUPABASE_CONFIG;
        if (!config || !config.url || !config.publishableKey) {
          throw new Error('Supabase URL and publishable key are not configured.');
        }

        return window.supabase.createClient(config.url, config.publishableKey, {
          auth: {
            autoRefreshToken: true,
            detectSessionInUrl: false,
            persistSession: true
          }
        });
      });
    }

    return clientPromise;
  }

  async function unwrap(result) {
    if (result.error) {
      const error = new Error(result.error.message || 'The Supabase request failed.');
      error.code = result.error.code || null;
      error.status = result.error.status || result.status || null;
      error.name = result.error.name || 'SupabaseRequestError';
      throw error;
    }
    return result.data;
  }

  async function getCurrentUser() {
    const client = await ready();
    const sessionResult = await client.auth.getSession();
    if (sessionResult.error) throw new Error(sessionResult.error.message);
    if (!sessionResult.data.session) return null;

    const userResult = await client.auth.getUser();
    if (userResult.error) throw new Error(userResult.error.message);
    return userResult.data.user || null;
  }

  const api = {
    ready,

    onAuthStateChange(callback) {
      let subscription;
      ready().then(client => {
        subscription = client.auth.onAuthStateChange((event, session) => {
          callback(event, session ? session.user : null);
        }).data.subscription;
      }).catch(error => {
        callback('ERROR', null, error);
      });
      return () => subscription && subscription.unsubscribe();
    },

    getCurrentUser,

    async submitIdea(values) {
      const client = await ready();
      return unwrap(await client.rpc('submit_idea', {
        p_name: values.name || null,
        p_email: values.email || null,
        p_category: values.category,
        p_thought: values.thought,
        p_honeypot: values.honeypot || ''
      }));
    },

    async listFounderIdeas(options) {
      const client = await ready();
      const settings = options || {};
      return unwrap(await client.rpc('list_founder_ideas', {
        p_offset: settings.offset || 0,
        p_limit: settings.limit || 25
      }));
    },

    async markIdeaReviewed(ideaId) {
      const client = await ready();
      return unwrap(await client.rpc('mark_idea_reviewed', { p_idea_id: ideaId }));
    },

    async signOut(options) {
      const client = await ready();
      return unwrap(await client.auth.signOut(options));
    },

    async signUp(email, password, metadata) {
      const client = await ready();
      return unwrap(await client.auth.signUp({
        email: String(email || '').trim().toLowerCase(),
        password,
        options: { data: metadata || undefined }
      }));
    },

    async signInWithPassword(email, password) {
      const client = await ready();
      return unwrap(await client.auth.signInWithPassword({
        email: String(email || '').trim().toLowerCase(),
        password
      }));
    },

    async verifySignupCode(email, token) {
      const client = await ready();
      return unwrap(await client.auth.verifyOtp({
        email: String(email || '').trim().toLowerCase(),
        token: String(token || '').trim(),
        type: 'signup'
      }));
    },

    async resendSignupCode(email) {
      const client = await ready();
      return unwrap(await client.auth.resend({
        type: 'signup',
        email: String(email || '').trim().toLowerCase()
      }));
    },

    async requestPasswordRecovery(email) {
      const client = await ready();
      return unwrap(await client.auth.resetPasswordForEmail(
        String(email || '').trim().toLowerCase()
      ));
    },

    async verifyRecoveryCode(email, token) {
      const client = await ready();
      return unwrap(await client.auth.verifyOtp({
        email: String(email || '').trim().toLowerCase(),
        token: String(token || '').trim(),
        type: 'recovery'
      }));
    },

    async updatePassword(password) {
      const client = await ready();
      return unwrap(await client.auth.updateUser({ password }));
    },

    async getProfile(userId) {
      const client = await ready();
      const user = userId ? { id: userId } : await getCurrentUser();
      if (!user) throw new Error('Sign in to load your profile.');
      return unwrap(await client.from('profiles')
        .select(profileFields)
        .eq('id', user.id)
        .maybeSingle());
    },

    async updateProfile(values, userId) {
      const client = await ready();
      const user = userId ? { id: userId } : await getCurrentUser();
      if (!user) throw new Error('Sign in to update your profile.');
      return unwrap(await client.from('profiles')
        .update(values)
        .eq('id', user.id)
        .select(profileFields)
        .single());
    },

    async createOrder(values) {
      const client = await ready();
      return unwrap(await client.from('orders')
        .insert(values)
        .select(fields)
        .single());
    },

    async searchOrders(options) {
      const client = await ready();
      const settings = options || {};
      return unwrap(await client.rpc('search_my_orders', {
        p_query: settings.query || null,
        p_status: settings.status || null,
        p_sort: settings.sort || 'newest',
        p_offset: settings.offset || 0,
        p_limit: settings.limit || 25
      }));
    },

    async getOrder(orderId) {
      const client = await ready();
      const isOrderNumber = /^SIX-\d+$/i.test(orderId);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId);
      if (!isOrderNumber && !isUuid) return null;
      return unwrap(await client.from('orders')
        .select(fields)
        .eq(isOrderNumber ? 'order_number' : 'id', orderId)
        .maybeSingle());
    },

    async respondToQuote(orderId, response) {
      const client = await ready();
      return unwrap(await client.rpc('respond_to_quote', {
        p_order_id: orderId,
        p_response: response
      }));
    },

    async getOverview() {
      const client = await ready();
      const count = async query => {
        const result = await query;
        if (result.error) throw new Error(result.error.message);
        return result.count || 0;
      };
      const [total, pending, inProgress, completed, recentOrders, activity, unread] = await Promise.all([
        count(client.from('orders').select('id', { count: 'exact', head: true })),
        count(client.from('orders').select('id', { count: 'exact', head: true })
          .in('status', ['New Request', 'Under Review', 'Need More Information', 'Quotation Sent', 'Awaiting Approval'])),
        count(client.from('orders').select('id', { count: 'exact', head: true })
          .in('status', ['In Progress', 'Review/Revision'])),
        count(client.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'Completed')),
        unwrap(await client.from('orders').select(fields).order('created_at', { ascending: false }).limit(5)),
        unwrap(await client.from('order_status_history')
          .select('id,order_id,old_status,new_status,note,created_at')
          .order('created_at', { ascending: false })
          .limit(5)),
        count(client.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null))
      ]);
      return { total, pending, inProgress, completed, recentOrders, activity, unread };
    },

    async getOrderHistory(orderId) {
      const client = await ready();
      return unwrap(await client.from('order_status_history')
        .select('id,old_status,new_status,note,created_at,changed_by')
        .eq('order_id', orderId)
        .order('created_at', { ascending: true }));
    },

    async getOrderAttachments(orderId) {
      const client = await ready();
      return unwrap(await client.from('order_attachments')
        .select('id,storage_path,original_filename,content_type,size_bytes,created_at')
        .eq('order_id', orderId)
        .order('created_at', { ascending: true }));
    },

    async uploadOrderAttachments(order, files) {
      const client = await ready();
      const extensions = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'application/pdf': 'pdf',
        'application/msword': 'doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
        'video/mp4': 'mp4',
        'video/webm': 'webm'
      };
      const uploaded = [];
      const failed = [];

      for (const file of files) {
        if (!extensions[file.type] || file.size < 1 || file.size > 25 * 1024 * 1024) {
          failed.push({ name: file.name, message: 'File type or size is not allowed.' });
          continue;
        }

        const path = `${order.customer_id}/${order.id}/${crypto.randomUUID()}.${extensions[file.type]}`;
        let upload;
        try {
          upload = await client.storage.from('project-attachments').upload(path, file, {
            contentType: file.type,
            upsert: false
          });
        } catch (error) {
          failed.push({ name: file.name, message: error.message });
          continue;
        }

        if (upload.error) {
          failed.push({ name: file.name, message: upload.error.message });
          continue;
        }

        try {
          const metadata = await client.from('order_attachments').insert({
            order_id: order.id,
            storage_path: path,
            original_filename: Array.from(file.name).slice(0, 255).join(''),
            content_type: file.type,
            size_bytes: file.size
          });
          if (metadata.error) throw new Error(metadata.error.message);
          uploaded.push(file.name);
        } catch (error) {
          let cleanupMessage = '';
          try {
            const cleanup = await client.storage.from('project-attachments').remove([path]);
            if (cleanup.error) cleanupMessage = ` Cleanup also failed: ${cleanup.error.message}`;
          } catch (cleanupError) {
            cleanupMessage = ` Cleanup also failed: ${cleanupError.message}`;
          }
          failed.push({
            name: file.name,
            message: `${error.message}${cleanupMessage}`
          });
        }
      }

      return { uploaded, failed };
    },

    async getSignedFileUrl(bucket, path) {
      const client = await ready();
      const result = await client.storage.from(bucket).createSignedUrl(path, 60);
      if (result.error) throw new Error(result.error.message);
      return result.data.signedUrl;
    },

    async uploadAvatar(file, userId, previousPath) {
      const client = await ready();
      const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
      if (!extension || file.size < 1 || file.size > 5 * 1024 * 1024) {
        throw new Error('Choose a JPEG, PNG or WebP image no larger than 5 MB.');
      }

      const path = `${userId}/${crypto.randomUUID()}.${extension}`;
      const upload = await client.storage.from('profile-avatars').upload(path, file, {
        contentType: file.type,
        upsert: false
      });
      if (upload.error) throw new Error(upload.error.message);

      let profile;
      try {
        profile = await api.updateProfile({ avatar_path: path }, userId);
      } catch (error) {
        const cleanup = await client.storage.from('profile-avatars').remove([path]);
        if (cleanup.error) {
          throw new Error(`${error.message} The uploaded image could not be cleaned up: ${cleanup.error.message}`);
        }
        throw error;
      }

      let cleanupWarning = '';
      if (previousPath) {
        const cleanup = await client.storage.from('profile-avatars').remove([previousPath]);
        if (cleanup.error) cleanupWarning = cleanup.error.message;
      }
      return { profile, cleanupWarning };
    },

    async listNotifications(limit) {
      const client = await ready();
      return unwrap(await client.from('notifications')
        .select('id,order_id,title,body,notification_type,read_at,created_at')
        .order('created_at', { ascending: false })
        .limit(limit || 50));
    },

    async markNotificationRead(notificationId) {
      const client = await ready();
      return unwrap(await client.from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', notificationId)
        .is('read_at', null));
    },

    async listOrdersForMessages() {
      const client = await ready();
      return unwrap(await client.from('orders')
        .select('id,order_number,title')
        .order('created_at', { ascending: false })
        .limit(100));
    },

    async listOrderMessages(orderId) {
      const client = await ready();
      return unwrap(await client.from('order_messages')
        .select('id,order_id,sender_id,body,created_at,read_at')
        .eq('order_id', orderId)
        .order('created_at', { ascending: true }));
    },

    async sendOrderMessage(orderId, body) {
      const client = await ready();
      return unwrap(await client.from('order_messages')
        .insert({ order_id: orderId, body: body.trim() })
        .select('id,order_id,sender_id,body,created_at,read_at')
        .single());
    },

    async markOrderMessagesRead(orderId, userId) {
      const client = await ready();
      return unwrap(await client.from('order_messages')
        .update({ read_at: new Date().toISOString() })
        .eq('order_id', orderId)
        .neq('sender_id', userId)
        .is('read_at', null));
    },

    async listSupportTickets() {
      const client = await ready();
      return unwrap(await client.from('support_tickets')
        .select('id,ticket_number,subject,topic,status,created_at,updated_at')
        .order('created_at', { ascending: false }));
    },

    async listFounderTickets(options) {
      const client = await ready();
      const settings = options || {};
      let query = client.from('support_tickets')
        .select('id,ticket_number,customer_id,subject,topic,status,created_at,updated_at')
        .order('created_at', { ascending: false });
      if (settings.status) query = query.eq('status', settings.status);
      return unwrap(await query.range(settings.offset || 0, (settings.offset || 0) + (settings.limit || 25) - 1));
    },

    async createSupportTicket(values) {
      const client = await ready();
      return unwrap(await client.rpc('create_support_ticket', values));
    },

    async listSupportMessages(ticketId) {
      const client = await ready();
      return unwrap(await client.from('support_messages')
        .select('id,ticket_id,sender_id,body,created_at')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true }));
    },

    async sendSupportMessage(ticketId, body) {
      const client = await ready();
      return unwrap(await client.from('support_messages')
        .insert({ ticket_id: ticketId, body: body.trim() })
        .select('id,ticket_id,sender_id,body,created_at')
        .single());
    },

    async listFounderOrders(options) {
      const client = await ready();
      const settings = options || {};
      return unwrap(await client.rpc('search_founder_orders', {
        p_query: settings.query || null,
        p_status: settings.status || null,
        p_from_date: settings.fromDate || null,
        p_to_date: settings.toDate || null,
        p_offset: settings.offset || 0,
        p_limit: settings.limit || 25
      }));
    },

    async listFounders() {
      const client = await ready();
      return unwrap(await client.from('founder_members')
        .select('user_id,display_name')
        .eq('active', true)
        .order('display_name'));
    },

    async getFounderMember(userId) {
      const client = await ready();
      return unwrap(await client.from('founder_members')
        .select('user_id,display_name')
        .eq('user_id', userId)
        .maybeSingle());
    },

    async getAssignedFounder(userId) {
      const client = await ready();
      return unwrap(await client.from('founder_members')
        .select('display_name')
        .eq('user_id', userId)
        .eq('active', true)
        .maybeSingle());
    },

    async getFounderCustomers() {
      const client = await ready();
      return unwrap(await client.rpc('founder_customer_directory'));
    },

    async updateOrderAsFounder(orderId, values) {
      const client = await ready();
      return unwrap(await client.from('orders')
        .update(values)
        .eq('id', orderId)
        .select(fields)
        .single());
    },

    async updateSupportStatus(ticketId, status) {
      const client = await ready();
      return unwrap(await client.from('support_tickets')
        .update({ status })
        .eq('id', ticketId)
        .select('id,ticket_number,customer_id,subject,topic,status,created_at,updated_at')
        .single());
    },

    async subscribeToOrder(orderId, onChange) {
      const client = await ready();
      return client.channel(`order-${orderId}`)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${orderId}`
        }, onChange)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'order_messages',
          filter: `order_id=eq.${orderId}`
        }, onChange)
        .subscribe();
    },

    async subscribeToNotifications(userId, onChange) {
      const client = await ready();
      return client.channel(`notifications-${userId}`)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        }, onChange)
        .subscribe();
    },

    async subscribeToSupportTicket(ticketId, onChange) {
      const client = await ready();
      return client.channel(`support-${ticketId}`)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'support_messages',
          filter: `ticket_id=eq.${ticketId}`
        }, onChange)
        .subscribe();
    },

    async removeChannel(channel) {
      if (!channel) return;
      const client = await ready();
      await client.removeChannel(channel);
    }
  };

  window.CustomerServices = Object.freeze(api);
})();
