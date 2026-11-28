(() => {
  const allowedTypes = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'video/mp4',
    'video/webm'
  ]);
  const maxFileSize = 25 * 1024 * 1024;

  function node(tag, className, text) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (text !== undefined && text !== null) result.textContent = String(text);
    return result;
  }

  function setStatus(target, message, isError) {
    if (!target) return;
    target.textContent = message || '';
    target.hidden = !message;
    target.classList.toggle('notice-error', Boolean(isError));
  }

  function setup(event) {
    const form = document.querySelector('[data-project-request]');
    if (!form) return;
    const projectStage = form.querySelector('[data-project-stage]');
    const contactStage = form.querySelector('[data-contact-stage]');
    const reviewStage = form.querySelector('[data-review-stage]');
    const status = form.querySelector('[data-project-status]');
    const attachmentStatus = form.querySelector('[data-attachment-status]');
    const fileInput = form.elements.attachments;
    const fileList = form.querySelector('[data-attachment-list]');
    const category = form.elements.service_category;
    const otherField = form.querySelector('[data-other-field]');
    const otherIdea = form.elements.other_idea;
    const confirmation = document.querySelector('[data-project-confirmation]');
    const selectedFiles = [];
    let user = event.detail.user;
    let profile = event.detail.profile;
    let submitting = false;

    if (event.detail.error) {
      setStatus(status, `The project service could not check your account: ${event.detail.error.message}`, true);
    }

    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    form.elements.deadline.min = localDate;

    const setStage = stage => {
      projectStage.hidden = stage !== 1;
      projectStage.disabled = stage !== 1;
      contactStage.hidden = stage !== 2;
      contactStage.disabled = stage !== 2;
      reviewStage.hidden = stage !== 3;
    };

    const updateOtherField = () => {
      const required = category.value === 'Other / I Have a New Idea';
      otherField.hidden = !required;
      otherIdea.required = required;
      if (!required) otherIdea.value = '';
    };

    const renderFiles = () => {
      fileList.replaceChildren();
      selectedFiles.forEach((file, index) => {
        const row = node('div', 'attachment-item');
        row.appendChild(node('span', 'attachment-name', `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`));
        const remove = node('button', '', 'Remove');
        remove.type = 'button';
        remove.setAttribute('aria-label', `Remove attachment ${file.name}`);
        remove.addEventListener('click', () => {
          selectedFiles.splice(index, 1);
          renderFiles();
        });
        row.appendChild(remove);
        fileList.appendChild(row);
      });
    };

    const addFiles = files => {
      const errors = [];
      Array.from(files).forEach(file => {
        if (!allowedTypes.has(file.type)) {
          errors.push(`${file.name}: unsupported file type.`);
        } else if (file.size < 1 || file.size > maxFileSize) {
          errors.push(`${file.name}: file must be no larger than 25 MB.`);
        } else {
          selectedFiles.push(file);
        }
      });
      setStatus(attachmentStatus, errors.join(' '), errors.length > 0);
      renderFiles();
    };

    const currentValues = () => {
      const read = name => String(form.elements[name].value || '').trim();
      return {
        title: read('title'),
        service_category: read('service_category'),
        description: read('description'),
        requirements: read('requirements'),
        reference_url: read('reference_url') || null,
        budget_range: read('budget_range'),
        deadline: read('deadline'),
        priority: read('priority'),
        other_idea: read('other_idea') || null,
        full_name: read('full_name'),
        email: read('email').toLowerCase(),
        phone: read('phone') || null,
        country: read('country'),
        city: read('city')
      };
    };

    const populateReview = () => {
      const values = currentValues();
      const list = form.querySelector('[data-project-review]');
      const rows = [
        ['Project title', values.title],
        ['Service', values.service_category],
        ['Description', values.description],
        ['Required features', values.requirements],
        ['Reference URL', values.reference_url || 'Not provided'],
        ['Budget', values.budget_range],
        ['Deadline', values.deadline],
        ['Priority', values.priority],
        ['Other idea', values.other_idea || 'Not applicable'],
        ['Attachments', selectedFiles.length ? selectedFiles.map(file => file.name).join(', ') : 'None'],
        ['Full name', values.full_name],
        ['Email', values.email],
        ['Phone', values.phone || 'Not provided'],
        ['Country', values.country],
        ['City', values.city]
      ];
      list.replaceChildren(...rows.flatMap(([label, value]) => {
        const term = node('dt', '', label);
        const description = node('dd', '', value);
        return [term, description];
      }));
      return values;
    };

    const validateAll = () => {
      const currentStage = !projectStage.hidden ? 1
        : !contactStage.hidden ? 2
          : !reviewStage.hidden ? 3 : 4;
      projectStage.disabled = false;
      contactStage.disabled = false;
      const projectValid = projectStage.checkValidity();
      const contactValid = contactStage.checkValidity();
      if (!projectValid) {
        setStage(1);
        projectStage.reportValidity();
      } else if (!contactValid) {
        setStage(2);
        contactStage.reportValidity();
      } else {
        setStage(currentStage);
      }
      return projectValid && contactValid;
    };

    const showConfirmation = (order, uploadResult) => {
      const message = confirmation.querySelector('[data-confirmation-message]');
      message.textContent = `Your project request was saved as ${order.order_number}. The Sixora team will review it and contact you through this account.`;
      const details = confirmation.querySelector('[data-confirmation-details]');
      const values = [
        ['Order number', order.order_number],
        ['Project', order.title],
        ['Service category', order.service_category],
        ['Submitted', new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.created_at))],
        ['Initial status', order.status]
      ];
      details.replaceChildren(...values.flatMap(([label, value]) => [node('dt', '', label), node('dd', '', value)]));
      const link = confirmation.querySelector('[data-order-link]');
      link.href = `order-details.html?id=${encodeURIComponent(order.id)}`;
      const failures = confirmation.querySelector('[data-attachment-failures]');
      if (uploadResult.failed.length) {
        const lines = uploadResult.failed.map(item => `${item.name}: ${item.message}`).join(' ');
        setStatus(failures, `${uploadResult.uploaded.length} attachment(s) uploaded. These files were not attached; contact support if you still need to share them: ${lines}`, true);
      } else if (uploadResult.uploaded.length) {
        setStatus(failures, `${uploadResult.uploaded.length} attachment(s) uploaded successfully.`, false);
      }
      form.hidden = true;
      confirmation.hidden = false;
      confirmation.classList.add('show');
    };

    const saveProject = async (verifiedUser, buttonSelector) => {
      if (submitting) return;
      if (!validateAll()) return;
      const values = currentValues();
      submitting = true;
      const button = form.querySelector(buttonSelector || '[data-submit-authenticated]');
      if (button) button.disabled = true;
      setStatus(status, 'Saving your project request…', false);

      try {
        const existingProfile = await CustomerServices.getProfile(verifiedUser.id);
        if (!existingProfile) throw new Error('Your verified account profile could not be found.');
        await CustomerServices.updateProfile({
          full_name: values.full_name,
          phone: values.phone,
          country: values.country,
          city: values.city
        }, verifiedUser.id);
        const order = await CustomerServices.createOrder({
          title: values.title,
          service_category: values.service_category,
          description: values.description,
          requirements: values.requirements,
          reference_url: values.reference_url,
          budget_range: values.budget_range,
          deadline: values.deadline,
          priority: values.priority,
          other_idea: values.other_idea
        });
        let uploadResult = { uploaded: [], failed: [] };
        if (selectedFiles.length) {
          try {
            uploadResult = await CustomerServices.uploadOrderAttachments(order, selectedFiles);
          } catch (error) {
            uploadResult.failed = selectedFiles.map(file => ({ name: file.name, message: error.message }));
          }
        }
        showConfirmation(order, uploadResult);
      } catch (error) {
        setStatus(status, `Your project request was not saved: ${error.message}`, true);
        if (button) button.disabled = false;
      } finally {
        submitting = false;
      }
    };

    category.addEventListener('change', updateOtherField);
    fileInput.addEventListener('change', () => {
      addFiles(fileInput.files);
      fileInput.value = '';
    });
    const zone = form.querySelector('[data-upload-zone]');
    zone.addEventListener('dragover', event => {
      event.preventDefault();
      zone.classList.add('dragging');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragging'));
    zone.addEventListener('drop', event => {
      event.preventDefault();
      zone.classList.remove('dragging');
      addFiles(event.dataTransfer.files || []);
    });

    form.querySelector('[data-next-to-contact]').addEventListener('click', () => {
      updateOtherField();
      if (!projectStage.reportValidity()) return;
      setStage(2);
      if (profile) {
        form.elements.full_name.value = profile.full_name || '';
        form.elements.email.value = user.email || profile.email || '';
        form.elements.phone.value = profile.phone || '';
        form.elements.country.value = profile.country || '';
        form.elements.city.value = profile.city || '';
        form.elements.email.readOnly = true;
      }
      form.elements.full_name.focus();
    });
    form.querySelector('[data-back-to-project]').addEventListener('click', () => setStage(1));
    form.querySelector('[data-review-project]').addEventListener('click', () => {
      if (!contactStage.reportValidity()) return;
      populateReview();
      setStage(3);
      setStatus(status, '', false);
    });
    form.querySelector('[data-back-to-contact]').addEventListener('click', () => setStage(2));
    form.querySelector('[data-submit-authenticated]').addEventListener('click', () => saveProject(user, '[data-submit-authenticated]'));

    setStage(1);
  }

  document.addEventListener('sixora:portal-ready', setup, { once: true });
})();
