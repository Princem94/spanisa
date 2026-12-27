// ==========================================================================
// SPANISA CV BUILDER — LOCAL STORAGE STATE
// ==========================================================================
const STORAGE_KEY = 'spanisa_cv_draft';

/**
 * @returns {Record<string, any>}
 */
function loadDraft() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch (error) {
    console.warn('Could not read from localStorage:', error);
    return {};
  }
}

/**
 * @param {Record<string, any>} updates
 */
function saveDraft(updates) {
  try {
    const current = loadDraft();
    const updated = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (error) {
    console.warn('Could not save to localStorage:', error);
  }
}

// ==========================================================================
// STEP NAVIGATION CONTROLLER
// ==========================================================================
/**
 * @param {number} stepNumber
 */
function goToStep(stepNumber) {
  const targetSection = document.getElementById(`step-${stepNumber}`);
  if (!targetSection) return;

  const sections = document.querySelectorAll('.builder-step');
  const pills = document.querySelectorAll('.step-pill');

  sections.forEach((section) => {
    if (section.id === `step-${stepNumber}`) {
      section.removeAttribute('hidden');
    } else {
      section.setAttribute('hidden', '');
    }
  });

  pills.forEach((pill) => {
    const pillStep = Number(pill.getAttribute('data-step'));
    if (pillStep === stepNumber) {
      pill.setAttribute('aria-current', 'step');
    } else {
      pill.removeAttribute('aria-current');
    }
  });

  if (stepNumber === 3 && typeof window.syncStep3ExperienceState === 'function') {
    window.syncStep3ExperienceState();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================================================
// INITIALIZE BUILDER ON LOAD
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  const draft = loadDraft();

  /** @type {NodeListOf<HTMLButtonElement>} */
  const stepPills = document.querySelectorAll('.step-pill');
  stepPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const targetStep = Number(pill.getAttribute('data-step'));
      goToStep(targetStep);
    });
  });

  // ------------------------------------------------------------------------
  // STEP 1: INDUSTRY SELECTION & FLOATING BAR
  // ------------------------------------------------------------------------
  /** @type {NodeListOf<HTMLInputElement>} */
  const industryRadios = document.querySelectorAll('input[name="industry"]');
  /** @type {HTMLInputElement | null} */
  const customInput = document.querySelector('#custom-industry');
  /** @type {HTMLButtonElement | null} */
  const toStep2Btn = document.querySelector('#to-step-2');
  const floatingBar = document.getElementById('step-1-floating-bar');
  const floatingLabel = document.getElementById('step-1-floating-label');
  /** @type {HTMLButtonElement | null} */
  const toStep2FloatingBtn = document.querySelector('#to-step-2-floating');

  /**
   * @param {string} industryName
   */
  function updateStep1FloatingBar(industryName) {
    if (!floatingBar || !floatingLabel) return;
    if (industryName) {
      floatingLabel.textContent = '1 of 4';
      floatingBar.removeAttribute('hidden');
    } else {
      floatingBar.setAttribute('hidden', '');
    }
  }

  if (draft.industry) {
    const matchingRadio = Array.from(industryRadios).find(
      (radio) => radio.value === draft.industry
    );
    if (matchingRadio) {
      matchingRadio.checked = true;
    } else if (customInput) {
      customInput.value = draft.industry;
    }
    updateStep1FloatingBar(draft.industry);
  }

  industryRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        if (customInput) customInput.value = '';
        saveDraft({ industry: radio.value, industryType: 'suggested' });
        updateStep1FloatingBar(radio.value);
      }
    });
  });

  if (customInput) {
    customInput.addEventListener('input', () => {
      const typedValue = customInput.value.trim();
      if (typedValue.length > 0) {
        industryRadios.forEach((radio) => {
          radio.checked = false;
        });
      }
      saveDraft({
        industry: typedValue,
        industryType: typedValue ? 'custom' : ''
      });
      updateStep1FloatingBar(typedValue);
    });
  }
  function handleStep1Continue() {
    const selectedRadio = Array.from(industryRadios).find((r) => r.checked);
    const finalIndustry = selectedRadio
      ? selectedRadio.value
      : customInput
        ? customInput.value.trim()
        : '';

    saveDraft({ industry: finalIndustry });
    goToStep(2);
  }

  if (toStep2Btn) {
    toStep2Btn.addEventListener('click', handleStep1Continue);
  }

  if (toStep2FloatingBtn) {
    toStep2FloatingBtn.addEventListener('click', handleStep1Continue);
  }

  // ------------------------------------------------------------------------
  // STEP 2: EXPERIENCE LEVEL SELECTION
  // ------------------------------------------------------------------------
  /** @type {NodeListOf<HTMLInputElement>} */
  const levelRadios = document.querySelectorAll('input[name="experienceLevel"]');
  const step2Error = document.getElementById('step-2-error');
  /** @type {HTMLButtonElement | null} */
  const backToStep1Btn = document.querySelector('#back-to-step-1');
  /** @type {HTMLButtonElement | null} */
  const toStep3Btn = document.querySelector('#to-step-3');

  if (draft.experienceLevel) {
    levelRadios.forEach((radio) => {
      radio.checked = radio.value === draft.experienceLevel;
    });
  }

  levelRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        if (step2Error) step2Error.setAttribute('hidden', '');
        saveDraft({ experienceLevel: radio.value });
        syncStep3ExperienceState();
      }
    });
  });

  if (backToStep1Btn) {
    backToStep1Btn.addEventListener('click', () => {
      goToStep(1);
    });
  }

  if (toStep3Btn) {
    toStep3Btn.addEventListener('click', () => {
      const selectedLevel = Array.from(levelRadios).find((r) => r.checked);
      if (!selectedLevel) {
        if (step2Error) step2Error.removeAttribute('hidden');
        return;
      }

      saveDraft({ experienceLevel: selectedLevel.value });
      syncStep3ExperienceState();
      goToStep(3);
    });
  }

  // ------------------------------------------------------------------------
  // STEP 3: DYNAMIC TIPS & EXPERIENCE-LEVEL SYNC
  // ------------------------------------------------------------------------
  const missingExpBanner = document.getElementById('missing-exp-banner');
  /** @type {HTMLButtonElement | null} */
  const jumpToStep2Btn = document.querySelector('#jump-to-step-2');
  const step3TipText = document.getElementById('step-3-tip-text');
  const workExpCard = document.getElementById('work-experience-card');

  function syncStep3ExperienceState() {
    const currentLevel = loadDraft().experienceLevel || '';

    if (missingExpBanner) {
      if (!currentLevel) {
        missingExpBanner.removeAttribute('hidden');
      } else {
        missingExpBanner.setAttribute('hidden', '');
      }
    }

    if (step3TipText) {
      if (currentLevel === 'entry') {
        step3TipText.textContent =
          'No formal job yet? Highlight your Matric or college subjects, school leadership, community volunteering, and practical skills like computer literacy or customer care.';
      } else if (currentLevel === 'experienced') {
        step3TipText.textContent =
          'Add your most recent job or qualification first. Use one line per achievement, and include numbers where you can (e.g. "Served 80+ customers daily").';
      } else {
        step3TipText.textContent =
          'Add your most recent experience or qualification first. Use one line per achievement, and include numbers where you can.';
      }
    }

    if (workExpCard) {
      if (currentLevel === 'entry') {
        workExpCard.setAttribute('hidden', '');
      } else {
        workExpCard.removeAttribute('hidden');
      }
    }
  }

  window.syncStep3ExperienceState = syncStep3ExperienceState;

  if (jumpToStep2Btn) {
    jumpToStep2Btn.addEventListener('click', () => {
      goToStep(2);
    });
  }

  // ------------------------------------------------------------------------
  // STEP 3A: PERSONAL DETAILS
  // ------------------------------------------------------------------------
  /** @type {HTMLInputElement | null} */
  const fullNameInput = document.querySelector('#full-name');
  /** @type {HTMLInputElement | null} */
  const emailInput = document.querySelector('#email-address');
  /** @type {HTMLInputElement | null} */
  const phoneInput = document.querySelector('#phone-number');
  /** @type {HTMLInputElement | null} */
  const cityInput = document.querySelector('#city-town');

  if (fullNameInput && draft.fullName) fullNameInput.value = draft.fullName;
  if (emailInput && draft.email) emailInput.value = draft.email;
  if (phoneInput && draft.phone) phoneInput.value = draft.phone;
  if (cityInput && draft.city) cityInput.value = draft.city;

  const photoInput = document.getElementById('profile-photo-input');
  const removePhotoBtn = document.getElementById('remove-photo-btn');
  if (removePhotoBtn && draft.profilePhoto) removePhotoBtn.removeAttribute('hidden');
  if (photoInput) {
    photoInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 240; canvas.height = 240;
          const ctx = canvas.getContext('2d');
          const m = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 240, 240);
          saveDraft({ profilePhoto: canvas.toDataURL('image/jpeg', 0.82) });
          if (removePhotoBtn) removePhotoBtn.removeAttribute('hidden');
          applyPaletteAttr();
  renderPreviewAndOrder();
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }
  if (removePhotoBtn) {
    removePhotoBtn.addEventListener('click', () => {
      saveDraft({ profilePhoto: '' });
      if (photoInput) photoInput.value = '';
      removePhotoBtn.setAttribute('hidden', '');
      renderPreviewAndOrder();
    });
  }


  /** @type {Array<[HTMLInputElement | null, string]>} */
  const personalFields = [
    [fullNameInput, 'fullName'],
    [emailInput, 'email'],
    [phoneInput, 'phone'],
    [cityInput, 'city']
  ];

  personalFields.forEach(([inputEl, key]) => {
    if (inputEl) {
      inputEl.addEventListener('input', () => {
        saveDraft({ [key]: inputEl.value });
      });
    }
  });


  // ------------------------------------------------------------------------
  // STEP 3B: PROFESSIONAL SUMMARY & ENTER-SEPARATED CORE SKILLS
  // ------------------------------------------------------------------------
  /** @type {HTMLTextAreaElement | null} */
  const summaryInput = document.querySelector('#professional-summary');
  /** @type {HTMLTextAreaElement | null} */
  const skillsInput = document.querySelector('#core-skills-input');
  const skillsPreview = document.getElementById('skills-preview');

  /**
   * @param {string} rawText
   * @returns {string[]}
   */
  function parseSkills(rawText) {
    const lines = rawText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return Array.from(new Set(lines));
  }

  /**
   * @param {string[]} skillsList
   */
  function renderSkillChips(skillsList) {
    if (!skillsPreview) return;

    if (skillsList.length === 0) {
      skillsPreview.innerHTML = '<p class="skills-empty-text">No skills added yet.</p>';
      return;
    }

    const ul = document.createElement('ul');
    ul.className = 'skill-chip-list';
    ul.setAttribute('role', 'list');

    skillsList.forEach((skill) => {
      const li = document.createElement('li');
      li.className = 'skill-chip';

      const textSpan = document.createElement('span');
      textSpan.textContent = skill;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'skill-chip-remove';
      removeBtn.setAttribute('aria-label', `Remove ${skill}`);
      removeBtn.innerHTML = '&times;';

      removeBtn.addEventListener('click', () => {
        const updatedSkills = skillsList.filter((item) => item !== skill);
        if (skillsInput) skillsInput.value = updatedSkills.join('\n');
        saveDraft({ skills: updatedSkills });
        renderSkillChips(updatedSkills);
      });

      li.appendChild(textSpan);
      li.appendChild(removeBtn);
      ul.appendChild(li);
    });

    skillsPreview.innerHTML = '';
    skillsPreview.appendChild(ul);
  }

  if (summaryInput && draft.summary) summaryInput.value = draft.summary;
  if (summaryInput) {
    summaryInput.addEventListener('input', () => {
      saveDraft({ summary: summaryInput.value });
    });
  }

  if (skillsInput && Array.isArray(draft.skills) && draft.skills.length > 0) {
    skillsInput.value = draft.skills.join('\n');
    renderSkillChips(draft.skills);
  }

  if (skillsInput) {
    skillsInput.addEventListener('input', () => {
      const parsed = parseSkills(skillsInput.value);
      saveDraft({ skills: parsed });
      renderSkillChips(parsed);
    });
  }

  // ------------------------------------------------------------------------
  // HELPER: BUILD LABELED FORM FIELD GROUP
  // ------------------------------------------------------------------------
  /**
   * @param {string} id
   * @param {string} labelText
   * @param {string} tagText
   * @param {string} hintText
   * @param {'input' | 'textarea'} tagType
   * @param {string} fieldName
   * @param {Record<string, string>} [attrs]
   */
  function buildFieldGroup(id, labelText, tagText, hintText, tagType, fieldName, attrs = {}) {
    const group = document.createElement('div');
    group.className = 'form-group';

    const label = document.createElement('label');
    label.htmlFor = id;
    label.className = 'field-label';
    label.textContent = `${labelText} `;

    const tagSpan = document.createElement('span');
    tagSpan.className = 'optional-tag';
    tagSpan.textContent = tagText;
    label.appendChild(tagSpan);
    group.appendChild(label);

    if (hintText) {
      const hint = document.createElement('p');
      hint.id = `${id}-hint`;
      hint.className = 'field-hint';
      hint.textContent = hintText;
      group.appendChild(hint);
    }

    const control = document.createElement(tagType);
    control.id = id;
    control.className = tagType === 'textarea' ? 'text-input textarea-input' : 'text-input';
    control.setAttribute('data-field', fieldName);
    if (hintText) control.setAttribute('aria-describedby', `${id}-hint`);

    Object.entries(attrs).forEach(([k, v]) => control.setAttribute(k, v));
    group.appendChild(control);

    return { group, control };
  }
  // ------------------------------------------------------------------------
  // STEP 3C: EDUCATION (REPEATABLE QUALIFICATIONS)
  // ------------------------------------------------------------------------
  const educationList = document.getElementById('education-list');
  /** @type {HTMLButtonElement | null} */
  const addEducationBtn = document.querySelector('#add-education-btn');

  function syncEducationToStorage() {
    if (!educationList) return;
    const items = educationList.querySelectorAll('.education-item');
    /** @type {Array<Record<string, any>>} */
    const education = [];

    items.forEach((item) => {
      /** @type {HTMLInputElement | null} */
      const qualEl = item.querySelector('[data-field="qualification"]');
      /** @type {HTMLInputElement | null} */
      const schoolEl = item.querySelector('[data-field="institution"]');
      /** @type {HTMLInputElement | null} */
      const startYearEl = item.querySelector('[data-field="startYear"]');
      /** @type {HTMLInputElement | null} */
      const endYearEl = item.querySelector('[data-field="endYear"]');
      /** @type {HTMLTextAreaElement | null} */
      const detailsEl = item.querySelector('[data-field="details"]');

      education.push({
        qualification: qualEl ? qualEl.value : '',
        institution: schoolEl ? schoolEl.value : '',
        startYear: startYearEl ? startYearEl.value : '',
        endYear: endYearEl ? endYearEl.value : '',
        details: detailsEl ? detailsEl.value : ''
      });
    });

    saveDraft({ education });
  }

  function refreshEducationHeadings() {
    if (!educationList) return;
    const items = educationList.querySelectorAll('.education-item');
    items.forEach((item, index) => {
      const title = item.querySelector('.repeatable-item-title');
      if (title) title.textContent = `Education ${index + 1}`;

      /** @type {HTMLButtonElement | null} */
      const removeBtn = item.querySelector('.btn-remove-item');
      if (removeBtn) {
        if (items.length === 1) removeBtn.setAttribute('hidden', '');
        else removeBtn.removeAttribute('hidden');
      }
    });
  }

  /**
   * @param {Record<string, any>} [eduData]
   */
  function createEducationItem(eduData = {}) {
    if (!educationList) return;
    const index = educationList.children.length + 1;
    const uid = `${Date.now()}_${index}`;

    const block = document.createElement('div');
    block.className = 'repeatable-item education-item';

    const header = document.createElement('div');
    header.className = 'repeatable-item-header';

    const title = document.createElement('h3');
    title.className = 'repeatable-item-title';
    title.textContent = `Education ${index}`;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove-item';
    removeBtn.textContent = 'Remove';

    header.appendChild(title);
    header.appendChild(removeBtn);
    block.appendChild(header);

    const stack = document.createElement('div');
    stack.className = 'form-stack';

    const qualField = buildFieldGroup(`edu-qual-${uid}`, 'Qualification or grade', '(recommended)', 'For example: Matric (NSC), Grade 11, N4 Business Management.', 'input', 'qualification', { type: 'text' });
    const schoolField = buildFieldGroup(`edu-school-${uid}`, 'School, college or university', '(recommended)', '', 'input', 'institution', { type: 'text' });
    const startField = buildFieldGroup(`edu-start-${uid}`, 'Start year', '(optional)', '', 'input', 'startYear', { type: 'text', inputmode: 'numeric', maxlength: '4' });
    const endField = buildFieldGroup(`edu-end-${uid}`, 'End year', '(optional)', 'Or the year you expect to finish.', 'input', 'endYear', { type: 'text', inputmode: 'numeric', maxlength: '4' });
    const detailsField = buildFieldGroup(`edu-details-${uid}`, 'Subjects or details', '(optional)', 'For example: Maths, English, Accounting.', 'textarea', 'details', { rows: '3' });

    stack.appendChild(qualField.group);
    stack.appendChild(schoolField.group);
    stack.appendChild(startField.group);
    stack.appendChild(endField.group);
    stack.appendChild(detailsField.group);
    block.appendChild(stack);

    if (eduData.qualification) qualField.control.value = eduData.qualification;
    if (eduData.institution) schoolField.control.value = eduData.institution;
    if (eduData.startYear) startField.control.value = eduData.startYear;
    if (eduData.endYear) endField.control.value = eduData.endYear;
    if (eduData.details) detailsField.control.value = eduData.details;

    block.querySelectorAll('input, textarea').forEach((field) => {
      field.addEventListener('input', syncEducationToStorage);
    });

    removeBtn.addEventListener('click', () => {
      block.remove();
      refreshEducationHeadings();
      syncEducationToStorage();
    });

    educationList.appendChild(block);
    refreshEducationHeadings();
  }

  if (Array.isArray(draft.education) && draft.education.length > 0) {
    draft.education.forEach((edu) => createEducationItem(edu));
  } else {
    createEducationItem();
  }

  if (addEducationBtn) {
    addEducationBtn.addEventListener('click', () => {
      createEducationItem();
      syncEducationToStorage();
    });
  }

  // ------------------------------------------------------------------------
  // STEP 3D: WORK EXPERIENCE (CONDITIONAL ON STEP 2 + REPEATABLE ROLES)
  // ------------------------------------------------------------------------
  const experienceList = document.getElementById('experience-list');
  /** @type {HTMLButtonElement | null} */
  const addExperienceBtn = document.querySelector('#add-experience-btn');

  function syncExperienceToStorage() {
    if (!experienceList) return;
    const items = experienceList.querySelectorAll('.experience-item');
    /** @type {Array<Record<string, any>>} */
    const experience = [];

    items.forEach((item) => {
      /** @type {HTMLInputElement | null} */
      const titleEl = item.querySelector('[data-field="jobTitle"]');
      /** @type {HTMLInputElement | null} */
      const companyEl = item.querySelector('[data-field="company"]');
      /** @type {HTMLInputElement | null} */
      const startEl = item.querySelector('[data-field="startDate"]');
      /** @type {HTMLInputElement | null} */
      const endEl = item.querySelector('[data-field="endDate"]');
      /** @type {HTMLInputElement | null} */
      const currentEl = item.querySelector('[data-field="isCurrent"]');
      /** @type {HTMLTextAreaElement | null} */
      const dutiesEl = item.querySelector('[data-field="duties"]');

      experience.push({
        jobTitle: titleEl ? titleEl.value : '',
        company: companyEl ? companyEl.value : '',
        startDate: startEl ? startEl.value : '',
        endDate: endEl ? endEl.value : '',
        isCurrent: currentEl ? currentEl.checked : false,
        duties: dutiesEl ? dutiesEl.value : ''
      });
    });

    saveDraft({ experience });
  }

  function refreshExperienceHeadings() {
    if (!experienceList) return;
    const items = experienceList.querySelectorAll('.experience-item');
    items.forEach((item, index) => {
      const title = item.querySelector('.repeatable-item-title');
      if (title) title.textContent = `Experience ${index + 1}`;

      /** @type {HTMLButtonElement | null} */
      const removeBtn = item.querySelector('.btn-remove-item');
      if (removeBtn) {
        if (items.length === 1) removeBtn.setAttribute('hidden', '');
        else removeBtn.removeAttribute('hidden');
      }
    });
  }

  /**
   * @param {Record<string, any>} [expData]
   */
  function createExperienceItem(expData = {}) {
    if (!experienceList) return;
    const index = experienceList.children.length + 1;
    const uid = `${Date.now()}_${index}`;

    const block = document.createElement('div');
    block.className = 'repeatable-item experience-item';

    const header = document.createElement('div');
    header.className = 'repeatable-item-header';

    const title = document.createElement('h3');
    title.className = 'repeatable-item-title';
    title.textContent = `Experience ${index}`;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove-item';
    removeBtn.textContent = 'Remove';

    header.appendChild(title);
    header.appendChild(removeBtn);
    block.appendChild(header);

    const stack = document.createElement('div');
    stack.className = 'form-stack';

    const titleField = buildFieldGroup(`exp-title-${uid}`, 'Job title or role', '(recommended)', 'For example: Cashier, Call Centre Agent, Security Officer.', 'input', 'jobTitle', { type: 'text' });
    const companyField = buildFieldGroup(`exp-company-${uid}`, 'Company or organisation', '(recommended)', '', 'input', 'company', { type: 'text' });
    const startField = buildFieldGroup(`exp-start-${uid}`, 'Start date', '(recommended)', 'For example: Jan 2024', 'input', 'startDate', { type: 'text' });
    const endField = buildFieldGroup(`exp-end-${uid}`, 'End date', '(optional)', 'For example: Nov 2025', 'input', 'endDate', { type: 'text' });

    const currentLabel = document.createElement('label');
    currentLabel.className = 'checkbox-label';
    const currentCheckbox = document.createElement('input');
    currentCheckbox.type = 'checkbox';
    currentCheckbox.setAttribute('data-field', 'isCurrent');
    const currentSpan = document.createElement('span');
    currentSpan.textContent = 'I currently work here';
    currentLabel.appendChild(currentCheckbox);
    currentLabel.appendChild(currentSpan);
    endField.group.appendChild(currentLabel);

    const dutiesField = buildFieldGroup(`exp-duties-${uid}`, 'Main duties and achievements', '(recommended)', 'Press Enter after each point (one per line).', 'textarea', 'duties', { rows: '4' });

    stack.appendChild(titleField.group);
    stack.appendChild(companyField.group);
    stack.appendChild(startField.group);
    stack.appendChild(endField.group);
    stack.appendChild(dutiesField.group);
    block.appendChild(stack);

    if (expData.jobTitle) titleField.control.value = expData.jobTitle;
    if (expData.company) companyField.control.value = expData.company;
    if (expData.startDate) startField.control.value = expData.startDate;
    if (expData.endDate) endField.control.value = expData.endDate;
    if (expData.duties) dutiesField.control.value = expData.duties;

    if (expData.isCurrent) {
      currentCheckbox.checked = true;
      endField.control.value = 'Present';
      endField.control.disabled = true;
    }

    currentCheckbox.addEventListener('change', () => {
      if (currentCheckbox.checked) {
        endField.control.value = 'Present';
        endField.control.disabled = true;
      } else {
        endField.control.value = '';
        endField.control.disabled = false;
      }
      syncExperienceToStorage();
    });

    block.querySelectorAll('input, textarea').forEach((field) => {
      field.addEventListener('input', syncExperienceToStorage);
    });

    removeBtn.addEventListener('click', () => {
      block.remove();
      refreshExperienceHeadings();
      syncExperienceToStorage();
    });

    experienceList.appendChild(block);
    refreshExperienceHeadings();
  }

  syncStep3ExperienceState();
  if (Array.isArray(draft.experience) && draft.experience.length > 0) {
    draft.experience.forEach((exp) => createExperienceItem(exp));
  } else {
    createExperienceItem();
  }

  if (addExperienceBtn) {
    addExperienceBtn.addEventListener('click', () => {
      createExperienceItem();
      syncExperienceToStorage();
    });
  }
  // ------------------------------------------------------------------------
  // STEP 3E: LANGUAGES (12 OFFICIAL SA LANGUAGES + PROFICIENCY)
  // ------------------------------------------------------------------------
  const SA_LANGUAGES = [
    'English', 'isiZulu', 'isiXhosa', 'Afrikaans', 'Sepedi',
    'Setswana', 'Sesotho', 'Xitsonga', 'siSwati', 'Tshivenda',
    'isiNdebele', 'South African Sign Language (SASL)', 'Other'
  ];

  const PROFICIENCY_LEVELS = [
    'Home language (Native)',
    'Fluent (Speak, read & write)',
    'Conversational (Everyday speaking)',
    'Basic'
  ];

  const languagesList = document.getElementById('languages-list');
  /** @type {HTMLButtonElement | null} */
  const addLanguageBtn = document.querySelector('#add-language-btn');

  function syncLanguagesToStorage() {
    if (!languagesList) return;
    const items = languagesList.querySelectorAll('.language-item');
    /** @type {Array<{ language: string, customLanguage: string, proficiency: string }>} */
    const languages = [];

    items.forEach((item) => {
      /** @type {HTMLSelectElement | null} */
      const langSelect = item.querySelector('[data-field="language"]');
      /** @type {HTMLInputElement | null} */
      const customInput = item.querySelector('[data-field="customLanguage"]');
      /** @type {HTMLSelectElement | null} */
      const levelSelect = item.querySelector('[data-field="proficiency"]');

      const selectedLang = langSelect ? langSelect.value : '';
      const customName = customInput ? customInput.value.trim() : '';

      languages.push({
        language: selectedLang === 'Other' && customName ? customName : selectedLang,
        customLanguage: customName,
        proficiency: levelSelect ? levelSelect.value : ''
      });
    });

    saveDraft({ languages });
  }

  function refreshLanguageHeadings() {
    if (!languagesList) return;
    const items = languagesList.querySelectorAll('.language-item');
    items.forEach((item, index) => {
      const title = item.querySelector('.repeatable-item-title');
      if (title) title.textContent = `Language ${index + 1}`;

      /** @type {HTMLButtonElement | null} */
      const removeBtn = item.querySelector('.btn-remove-item');
      if (removeBtn) {
        if (items.length === 1) removeBtn.setAttribute('hidden', '');
        else removeBtn.removeAttribute('hidden');
      }
    });
  }

  /**
   * @param {{ language?: string, customLanguage?: string, proficiency?: string }} [langData]
   */
  function createLanguageItem(langData = {}) {
    if (!languagesList) return;
    const index = languagesList.children.length + 1;
    const uid = `${Date.now()}_${index}`;

    const block = document.createElement('div');
    block.className = 'repeatable-item language-item';

    const header = document.createElement('div');
    header.className = 'repeatable-item-header';

    const title = document.createElement('h3');
    title.className = 'repeatable-item-title';
    title.textContent = `Language ${index}`;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove-item';
    removeBtn.textContent = 'Remove';

    header.appendChild(title);
    header.appendChild(removeBtn);
    block.appendChild(header);

    const stack = document.createElement('div');
    stack.className = 'form-stack';

    const langGroup = document.createElement('div');
    langGroup.className = 'form-group';
    const langLabel = document.createElement('label');
    langLabel.htmlFor = `lang-select-${uid}`;
    langLabel.className = 'field-label';
    langLabel.innerHTML = 'Language <span class="optional-tag">(optional)</span>';

    const langSelect = document.createElement('select');
    langSelect.id = `lang-select-${uid}`;
    langSelect.className = 'text-input select-input';
    langSelect.setAttribute('data-field', 'language');
    langSelect.innerHTML = '<option value="">Choose a language</option>' +
      SA_LANGUAGES.map((l) => `<option value="${l}">${l}</option>`).join('');

    langGroup.appendChild(langLabel);
    langGroup.appendChild(langSelect);

    const customGroup = document.createElement('div');
    customGroup.className = 'form-group';
    customGroup.setAttribute('hidden', '');
    const customLabel = document.createElement('label');
    customLabel.htmlFor = `lang-custom-${uid}`;
    customLabel.className = 'field-label';
    customLabel.textContent = 'Specify language';

    const customInput = document.createElement('input');
    customInput.type = 'text';
    customInput.id = `lang-custom-${uid}`;
    customInput.className = 'text-input';
    customInput.setAttribute('data-field', 'customLanguage');
    customInput.placeholder = 'For example: Portuguese, Shona, French';
    customGroup.appendChild(customLabel);
    customGroup.appendChild(customInput);

    const levelGroup = document.createElement('div');
    levelGroup.className = 'form-group';
    const levelLabel = document.createElement('label');
    levelLabel.htmlFor = `lang-level-${uid}`;
    levelLabel.className = 'field-label';
    levelLabel.innerHTML = 'Proficiency <span class="optional-tag">(optional)</span>';

    const levelSelect = document.createElement('select');
    levelSelect.id = `lang-level-${uid}`;
    levelSelect.className = 'text-input select-input';
    levelSelect.setAttribute('data-field', 'proficiency');
    levelSelect.innerHTML = '<option value="">Select level</option>' +
      PROFICIENCY_LEVELS.map((lvl) => `<option value="${lvl}">${lvl}</option>`).join('');

    levelGroup.appendChild(levelLabel);
    levelGroup.appendChild(levelSelect);

    stack.appendChild(langGroup);
    stack.appendChild(customGroup);
    stack.appendChild(levelGroup);
    block.appendChild(stack);

    if (langData.language) {
      if (SA_LANGUAGES.includes(langData.language) && langData.language !== 'Other') {
        langSelect.value = langData.language;
      } else {
        langSelect.value = 'Other';
        customGroup.removeAttribute('hidden');
        customInput.value = langData.customLanguage || langData.language;
      }
    }
    if (langData.proficiency) levelSelect.value = langData.proficiency;

    langSelect.addEventListener('change', () => {
      if (langSelect.value === 'Other') {
        customGroup.removeAttribute('hidden');
        customInput.focus();
      } else {
        customGroup.setAttribute('hidden', '');
        customInput.value = '';
      }
      syncLanguagesToStorage();
    });

    customInput.addEventListener('input', syncLanguagesToStorage);
    levelSelect.addEventListener('change', syncLanguagesToStorage);

    removeBtn.addEventListener('click', () => {
      block.remove();
      refreshLanguageHeadings();
      syncLanguagesToStorage();
    });

    languagesList.appendChild(block);
    refreshLanguageHeadings();
  }

  if (Array.isArray(draft.languages) && draft.languages.length > 0) {
    draft.languages.forEach((lang) => createLanguageItem(lang));
  } else {
    createLanguageItem();
  }

  if (addLanguageBtn) {
    addLanguageBtn.addEventListener('click', () => {
      createLanguageItem();
      syncLanguagesToStorage();
    });
  }
  // ------------------------------------------------------------------------
  // STEP 3F: OPTIONAL SECTIONS (LEADERSHIP, PROJECTS, CERTIFICATES)
  // ------------------------------------------------------------------------
  /**
   * @param {{
   *   listId: string,
   *   addBtnId: string,
   *   itemClass: string,
   *   itemTitlePrefix: string,
   *   storageKey: string,
   *   fields: Array<{ name: string, label: string, tag: string, hint: string, type: 'input' | 'textarea', attrs?: Record<string, string> }>
   * }} config
   */
  function setupOptionalRepeatableSection(config) {
    const listEl = document.getElementById(config.listId);
    /** @type {HTMLButtonElement | null} */
    const addBtn = document.querySelector(`#${config.addBtnId}`);

    function syncToStorage() {
      if (!listEl) return;
      const items = listEl.querySelectorAll(`.${config.itemClass}`);
      /** @type {Array<Record<string, string>>} */
      const records = [];

      items.forEach((item) => {
        /** @type {Record<string, string>} */
        const entry = {};
        config.fields.forEach((f) => {
          /** @type {HTMLInputElement | HTMLTextAreaElement | null} */
          const el = item.querySelector(`[data-field="${f.name}"]`);
          entry[f.name] = el ? el.value : '';
        });
        records.push(entry);
      });

      saveDraft({ [config.storageKey]: records });
    }

    function refreshHeadings() {
      if (!listEl) return;
      const items = listEl.querySelectorAll(`.${config.itemClass}`);
      items.forEach((item, idx) => {
        const title = item.querySelector('.repeatable-item-title');
        if (title) title.textContent = `${config.itemTitlePrefix} ${idx + 1}`;
      });
    }

    /**
     * @param {Record<string, string>} [existingData]
     */
    function createItem(existingData = {}) {
      if (!listEl) return;
      const index = listEl.children.length + 1;
      const uid = `${Date.now()}_${Math.floor(Math.random() * 1000)}_${index}`;

      const block = document.createElement('div');
      block.className = `repeatable-item ${config.itemClass}`;

      const header = document.createElement('div');
      header.className = 'repeatable-item-header';

      const title = document.createElement('h3');
      title.className = 'repeatable-item-title';
      title.textContent = `${config.itemTitlePrefix} ${index}`;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-remove-item';
      removeBtn.textContent = 'Remove';

      header.appendChild(title);
      header.appendChild(removeBtn);
      block.appendChild(header);

      const stack = document.createElement('div');
      stack.className = 'form-stack';

      config.fields.forEach((f) => {
        const built = buildFieldGroup(
          `${config.storageKey}-${f.name}-${uid}`,
          f.label,
          f.tag,
          f.hint,
          f.type,
          f.name,
          f.attrs || {}
        );
        if (existingData[f.name]) built.control.value = existingData[f.name];
        built.control.addEventListener('input', syncToStorage);
        stack.appendChild(built.group);
      });

      block.appendChild(stack);

      removeBtn.addEventListener('click', () => {
        block.remove();
        refreshHeadings();
        syncToStorage();
      });

      listEl.appendChild(block);
      refreshHeadings();
    }

    if (Array.isArray(draft[config.storageKey]) && draft[config.storageKey].length > 0) {
      draft[config.storageKey].forEach((entry) => createItem(entry));
    }

    if (addBtn) {
      addBtn.addEventListener('click', () => {
        createItem();
        syncToStorage();
      });
    }

    return syncToStorage;
  }

  const syncLeadershipToStorage = setupOptionalRepeatableSection({
    listId: 'leadership-list',
    addBtnId: 'add-leadership-btn',
    itemClass: 'leadership-item',
    itemTitlePrefix: 'Leadership role',
    storageKey: 'leadership',
    fields: [
      { name: 'role', label: 'Role', tag: '(recommended)', hint: 'For example: Team Leader, SRC member, Netball captain.', type: 'input', attrs: { type: 'text' } },
      { name: 'organisation', label: 'Organisation, school or group', tag: '(optional)', hint: '', type: 'input', attrs: { type: 'text' } },
      { name: 'startDate', label: 'Start date', tag: '(optional)', hint: 'For example: Jan 2023', type: 'input', attrs: { type: 'text' } },
      { name: 'endDate', label: 'End date', tag: '(optional)', hint: 'Leave empty if you are still in this role.', type: 'input', attrs: { type: 'text' } },
      { name: 'achievements', label: 'What you led or achieved', tag: '(optional)', hint: 'One point per line.', type: 'textarea', attrs: { rows: '3' } }
    ]
  });

  const syncProjectsToStorage = setupOptionalRepeatableSection({
    listId: 'projects-list',
    addBtnId: 'add-project-btn',
    itemClass: 'project-item',
    itemTitlePrefix: 'Project',
    storageKey: 'projects',
    fields: [
      { name: 'title', label: 'Project name', tag: '(recommended)', hint: 'For example: Community Clean-Up Drive, Matric Science Expo.', type: 'input', attrs: { type: 'text' } },
      { name: 'context', label: 'Where or when you did it', tag: '(optional)', hint: 'For example: Grade 12 CAT Project, 2024', type: 'input', attrs: { type: 'text' } },
      { name: 'description', label: 'What you built or achieved', tag: '(optional)', hint: 'One point per line.', type: 'textarea', attrs: { rows: '3' } }
    ]
  });

  const syncVolunteeringToStorage = setupOptionalRepeatableSection({
    listId: 'volunteering-list',
    addBtnId: 'add-volunteering-btn',
    itemClass: 'volunteering-item',
    itemTitlePrefix: 'Volunteering',
    storageKey: 'volunteering',
    fields: [
      { name: 'role', label: 'Role', tag: '(recommended)', hint: 'For example: Youth Mentor, Soup Kitchen Volunteer.', type: 'input', attrs: { type: 'text' } },
      { name: 'organisation', label: 'Organisation or community', tag: '(optional)', hint: '', type: 'input', attrs: { type: 'text' } },
      { name: 'dates', label: 'Dates', tag: '(optional)', hint: 'For example: Jan 2024 – Nov 2024', type: 'input', attrs: { type: 'text' } },
      { name: 'details', label: 'What you did', tag: '(optional)', hint: 'One point per line.', type: 'textarea', attrs: { rows: '3' } }
    ]
  });

  const syncAwardsToStorage = setupOptionalRepeatableSection({
    listId: 'awards-list',
    addBtnId: 'add-award-btn',
    itemClass: 'award-item',
    itemTitlePrefix: 'Award',
    storageKey: 'awards',
    fields: [
      { name: 'title', label: 'Award or honour', tag: '(recommended)', hint: 'For example: Golden Key International Honour Society, Top Matric Learner.', type: 'input', attrs: { type: 'text' } },
      { name: 'issuer', label: 'Institution or organisation', tag: '(optional)', hint: 'For example: University of Pretoria', type: 'input', attrs: { type: 'text' } },
      { name: 'year', label: 'Year', tag: '(optional)', hint: 'For example: 2024', type: 'input', attrs: { type: 'text', inputmode: 'numeric', maxlength: '4' } }
    ]
  });

  const syncCertificatesToStorage = setupOptionalRepeatableSection({
    listId: 'certificates-list',
    addBtnId: 'add-certificate-btn',
    itemClass: 'certificate-item',
    itemTitlePrefix: 'Certificate',
    storageKey: 'certificates',
    fields: [
      { name: 'name', label: 'Certificate, course or licence', tag: '(recommended)', hint: 'For example: Code 10 Driver’s Licence, PSIRA Grade C, First Aid Level 1.', type: 'input', attrs: { type: 'text' } },
      { name: 'issuer', label: 'Provider or authority', tag: '(optional)', hint: 'For example: DLTC, PSIRA, St John Ambulance.', type: 'input', attrs: { type: 'text' } },
      { name: 'year', label: 'Year obtained', tag: '(optional)', hint: 'For example: 2024', type: 'input', attrs: { type: 'text', inputmode: 'numeric', maxlength: '4' } }
    ]
  });

  // ------------------------------------------------------------------------
  // STEP 3G: REFERENCES (RADIO MODE + LIST WITH TRASH REMOVE BUTTON)
  // ------------------------------------------------------------------------
  /** @type {NodeListOf<HTMLInputElement>} */
  const refModeRadios = document.querySelectorAll('input[name="referenceMode"]');
  const refDetailsWrapper = document.getElementById('references-details-wrapper');
  const referencesList = document.getElementById('references-list');
  /** @type {HTMLButtonElement | null} */
  const addReferenceBtn = document.querySelector('#add-reference-btn');

  function syncReferencesToStorage() {
    if (!referencesList) return;
    const items = referencesList.querySelectorAll('.reference-item');
    /** @type {Array<{ name: string, jobTitle: string, company: string, contact: string }>} */
    const references = [];

    items.forEach((item) => {
      /** @type {HTMLInputElement | null} */
      const nameEl = item.querySelector('[data-field="name"]');
      /** @type {HTMLInputElement | null} */
      const titleEl = item.querySelector('[data-field="jobTitle"]');
      /** @type {HTMLInputElement | null} */
      const companyEl = item.querySelector('[data-field="company"]');
      /** @type {HTMLInputElement | null} */
      const contactEl = item.querySelector('[data-field="contact"]');

      references.push({
        name: nameEl ? nameEl.value : '',
        jobTitle: titleEl ? titleEl.value : '',
        company: companyEl ? companyEl.value : '',
        contact: contactEl ? contactEl.value : ''
      });
    });

    const checkedRadio = Array.from(refModeRadios).find((r) => r.checked);
    saveDraft({
      referenceMode: checkedRadio ? checkedRadio.value : 'request',
      references
    });
  }

  function refreshReferenceHeadings() {
    if (!referencesList) return;
    const items = referencesList.querySelectorAll('.reference-item');
    items.forEach((item, idx) => {
      const num = idx + 1;
      const title = item.querySelector('.repeatable-item-title');
      if (title) title.textContent = `Reference ${num}`;
      const labelSpan = item.querySelector('.remove-ref-text');
      if (labelSpan) labelSpan.textContent = `Remove reference ${num}`;
    });
  }

  /**
   * @param {{ name?: string, jobTitle?: string, company?: string, contact?: string }} [refData]
   */
  function createReferenceItem(refData = {}) {
    if (!referencesList) return;
    const index = referencesList.children.length + 1;
    const uid = `${Date.now()}_${Math.floor(Math.random() * 1000)}_${index}`;

    const block = document.createElement('div');
    block.className = 'repeatable-item reference-item';

    const header = document.createElement('div');
    header.className = 'repeatable-item-header';

    const title = document.createElement('h3');
    title.className = 'repeatable-item-title';
    title.textContent = `Reference ${index}`;

    header.appendChild(title);
    block.appendChild(header);

    const stack = document.createElement('div');
    stack.className = 'form-stack';

    const nameField = buildFieldGroup(`ref-name-${uid}`, 'Full name', '(recommended)', '', 'input', 'name', { type: 'text' });
    const titleField = buildFieldGroup(`ref-title-${uid}`, 'Job title', '(optional)', '', 'input', 'jobTitle', { type: 'text' });
    const companyField = buildFieldGroup(`ref-company-${uid}`, 'Company or organisation', '(optional)', '', 'input', 'company', { type: 'text' });
    const contactField = buildFieldGroup(`ref-contact-${uid}`, 'Phone or email', '(recommended)', '', 'input', 'contact', { type: 'text' });

    stack.appendChild(nameField.group);
    stack.appendChild(titleField.group);
    stack.appendChild(companyField.group);
    stack.appendChild(contactField.group);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove-outline';
    removeBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg><span class="remove-ref-text">Remove reference ${index}</span>`;

    stack.appendChild(removeBtn);
    block.appendChild(stack);

    if (refData.name) nameField.control.value = refData.name;
    if (refData.jobTitle) titleField.control.value = refData.jobTitle;
    if (refData.company) companyField.control.value = refData.company;
    if (refData.contact) contactField.control.value = refData.contact;

    block.querySelectorAll('input').forEach((field) => {
      field.addEventListener('input', syncReferencesToStorage);
    });

    removeBtn.addEventListener('click', () => {
      block.remove();
      refreshReferenceHeadings();
      if (referencesList.children.length === 0 && refDetailsWrapper) {
        refDetailsWrapper.setAttribute('hidden', '');
        refModeRadios.forEach((r) => {
          r.checked = r.value === 'request';
        });
      }
      syncReferencesToStorage();
    });

    referencesList.appendChild(block);
    refreshReferenceHeadings();
  }

  /**
   * @param {string} mode
   */
  function applyReferenceMode(mode) {
    if (!refDetailsWrapper || !referencesList) return;
    if (mode === 'list') {
      refDetailsWrapper.removeAttribute('hidden');
      if (referencesList.children.length === 0) {
        createReferenceItem();
      }
    } else {
      refDetailsWrapper.setAttribute('hidden', '');
    }
    syncReferencesToStorage();
  }

  const savedRefMode = draft.referenceMode === 'list' ? 'list' : 'request';
  refModeRadios.forEach((radio) => {
    radio.checked = radio.value === savedRefMode;
    radio.addEventListener('change', () => {
      if (radio.checked) applyReferenceMode(radio.value);
    });
  });

  if (Array.isArray(draft.references) && draft.references.length > 0) {
    draft.references.forEach((ref) => createReferenceItem(ref));
  }
  applyReferenceMode(savedRefMode);

  if (addReferenceBtn) {
    addReferenceBtn.addEventListener('click', () => {
      createReferenceItem();
      syncReferencesToStorage();
    });
  }

  // ------------------------------------------------------------------------
  // STEP 3 VALIDATION & NAVIGATION BUTTONS
  // ------------------------------------------------------------------------
  const step3Section = document.getElementById('step-3');
  const step3Error = document.getElementById('step-3-error');
  /** @type {HTMLButtonElement | null} */
  const backToStep2Btn = document.querySelector('#back-to-step-2');
  /** @type {HTMLButtonElement | null} */
  const toStep4Btn = document.querySelector('#to-step-4');

  if (step3Section) {
    step3Section.addEventListener('input', (event) => {
      const target = /** @type {HTMLElement} */ (event.target);
      if (target && target.classList.contains('input-invalid')) {
        target.classList.remove('input-invalid');
      }
      if (step3Error && !step3Section.querySelector('.input-invalid')) {
        step3Error.setAttribute('hidden', '');
      }
    });
  }

  /**
   * @returns {boolean}
   */
  function validateStep3() {
    if (step3Error) step3Error.setAttribute('hidden', '');
    return true;
  }

  if (backToStep2Btn) {
    backToStep2Btn.addEventListener('click', () => {
      syncEducationToStorage();
      syncExperienceToStorage();
      syncLanguagesToStorage();
      syncLeadershipToStorage();
      syncProjectsToStorage();
      syncCertificatesToStorage();
      syncVolunteeringToStorage();
      syncAwardsToStorage();
      syncReferencesToStorage();
      goToStep(2);
    });
  }

  if (toStep4Btn) {
    toStep4Btn.addEventListener('click', () => {
      syncEducationToStorage();
      syncExperienceToStorage();
      syncLanguagesToStorage();
      syncLeadershipToStorage();
      syncProjectsToStorage();
      syncCertificatesToStorage();
      syncVolunteeringToStorage();
      syncAwardsToStorage();
      syncReferencesToStorage();
      if (!validateStep3()) return;
      goToStep(4);
    });
  }

    /* ==========================================================================
     STEP 4: PREVIEW, TEMPLATE SWITCHER, SECTION ORDER & PDF DOWNLOAD
     ========================================================================== */
  const SECTION_LABELS = {
    summary: 'Professional Summary',
    skills: 'Core Skills',
    experience: 'Work Experience',
    education: 'Education',
    leadership: 'Leadership & Activities',
    projects: 'Projects & Volunteering',
    certifications: 'Certificates & Licences',
    volunteering: 'Volunteering & Community Work',
    awards: 'Honours & Awards',
    languages: 'Languages',
    references: 'References'
  };

  let sectionOrder = [
    'summary',
    'skills',
    'experience',
    'education',
    'leadership',
    'projects',
    'certifications',
    'volunteering',
    'awards',
    'languages',
    'references'
  ];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function collectCvData() {
    const d = loadDraft();

    const fullName = (d.fullName || '').trim();
    const contactParts = [d.city, d.phone, d.email]
      .map((v) => (v || '').trim())
      .filter(Boolean);

    const summary = (d.summary || '').trim();
    const skillsList = Array.isArray(d.skills)
      ? d.skills.map((s) => s.trim()).filter(Boolean)
      : [];

    const experience = (Array.isArray(d.experience) ? d.experience : [])
      .map((item) => {
        const end = item.isCurrent ? 'Present' : (item.endDate || '').trim();
        return {
          title: (item.jobTitle || '').trim(),
          company: (item.company || '').trim(),
          start: (item.startDate || '').trim(),
          end,
          bullets: (item.duties || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
        };
      })
      .filter((item) => item.title || item.company || item.bullets.length);

    const education = (Array.isArray(d.education) ? d.education : [])
      .map((item) => {
        const years = [item.startYear, item.endYear]
          .map((y) => (y || '').trim())
          .filter(Boolean)
          .join(' – ');
        return {
          qual: (item.qualification || '').trim(),
          inst: (item.institution || '').trim(),
          year: years,
          notes: (item.details || '').trim()
        };
      })
      .filter((item) => item.qual || item.inst);

    const leadership = (Array.isArray(d.leadership) ? d.leadership : [])
      .map((item) => ({
        role: (item.role || '').trim(),
        org: (item.organisation || '').trim(),
        dates: [item.startDate, item.endDate].map((v) => (v || '').trim()).filter(Boolean).join(' – '),
        bullets: (item.achievements || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      }))
      .filter((item) => item.role || item.org);

    const projects = (Array.isArray(d.projects) ? d.projects : [])
      .map((item) => ({
        name: (item.title || '').trim(),
        role: (item.context || '').trim(),
        desc: (item.description || '').trim()
      }))
      .filter((item) => item.name || item.desc);

    const volunteering = (Array.isArray(d.volunteering) ? d.volunteering : []).map((item) => ({ role: (item.role || '').trim(), org: (item.organisation || '').trim(), dates: (item.dates || '').trim(), bullets: (item.details || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean) })).filter((i) => i.role || i.org);
    const awards = (Array.isArray(d.awards) ? d.awards : []).map((item) => ({ title: (item.title || '').trim(), issuer: (item.issuer || '').trim(), year: (item.year || '').trim() })).filter((i) => i.title);
    const certifications = (Array.isArray(d.certificates) ? d.certificates : [])
      .map((item) => ({
        name: (item.name || '').trim(),
        issuer: (item.issuer || '').trim(),
        year: (item.year || '').trim()
      }))
      .filter((item) => item.name);

    const languages = (Array.isArray(d.languages) ? d.languages : [])
      .map((item) => {
        const lang = (item.language || '').trim();
        const prof = (item.proficiency || '').trim();
        return lang ? (prof ? `${lang} (${prof})` : lang) : '';
      })
      .filter(Boolean);

    const refMode = d.referenceMode === 'list' ? 'list' : 'request';
    const references = (Array.isArray(d.references) ? d.references : [])
      .map((item) => ({
        name: (item.name || '').trim(),
        role: [item.jobTitle, item.company].map((v) => (v || '').trim()).filter(Boolean).join(', '),
        contact: (item.contact || '').trim()
      }))
      .filter((item) => item.name || item.contact);

    return {
      fullName,
      profilePhoto: d.profilePhoto || '',
      city: (d.city || '').trim(),
      phone: (d.phone || '').trim(),
      email: (d.email || '').trim(),
      contactParts,
      summary,
      skillsList,
      experience,
      education,
      leadership,
      projects,
      certifications,
      volunteering,
      awards,
      languages,
      refMode,
      references
    };
  }
  function getActiveSectionKeys(data) {
    return sectionOrder.filter((key) => {
      if (key === 'skills' || key === 'education' || key === 'references') return true;
      if (key === 'summary') return Boolean(data.summary);
      if (key === 'experience') return data.experience.length > 0;
      if (key === 'leadership') return data.leadership.length > 0;
      if (key === 'projects') return data.projects.length > 0;
      if (key === 'certifications') return data.certifications.length > 0;
      if (key === 'volunteering') return data.volunteering.length > 0;
      if (key === 'awards') return data.awards.length > 0;
      if (key === 'languages') return data.languages.length > 0;
      return false;
    });
  }

  function renderSectionHtml(key, data) {
    switch (key) {
      case 'summary':
        return `<section class="cv-section"><h2 class="cv-section-title">Professional Summary</h2><p class="cv-text">${escapeHtml(data.summary)}</p></section>`;
      case 'skills':
        return `<section class="cv-section"><h2 class="cv-section-title">Core Skills</h2>${
          data.skillsList.length
            ? `<p class="cv-text">${escapeHtml(data.skillsList.join(' • '))}</p>`
            : `<p class="cv-empty-note">No skills added yet.</p>`
        }</section>`;
      case 'experience':
        return `<section class="cv-section"><h2 class="cv-section-title">Work Experience</h2>${data.experience.map((e) => `
          <div class="cv-entry">
            <div class="cv-entry-head"><span>${escapeHtml(e.title)}</span><span class="cv-entry-date">${escapeHtml([e.start, e.end].filter(Boolean).join(' – '))}</span></div>
            ${e.company ? `<div class="cv-entry-sub">${escapeHtml(e.company)}</div>` : ''}
            ${e.bullets.length ? `<ul class="cv-bullets">${e.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
          </div>`).join('')}</section>`;
      case 'education':
        return `<section class="cv-section"><h2 class="cv-section-title">Education</h2>${
          data.education.length
            ? data.education.map((ed) => `
                <div class="cv-entry">
                  <div class="cv-entry-head"><span>${escapeHtml(ed.qual)}</span><span class="cv-entry-date">${escapeHtml(ed.year)}</span></div>
                  ${ed.inst ? `<div class="cv-entry-sub">${escapeHtml(ed.inst)}</div>` : ''}
                  ${ed.notes ? `<div class="cv-entry-sub">${escapeHtml(ed.notes)}</div>` : ''}
                </div>`).join('')
            : `<p class="cv-empty-note">No education added yet.</p>`
        }</section>`;
      case 'leadership':
        return `<section class="cv-section"><h2 class="cv-section-title">Leadership &amp; Activities</h2>${data.leadership.map((l) => `
          <div class="cv-entry">
            <div class="cv-entry-head"><span>${escapeHtml(l.role)}</span><span class="cv-entry-date">${escapeHtml(l.dates)}</span></div>
            ${l.org ? `<div class="cv-entry-sub">${escapeHtml(l.org)}</div>` : ''}
            ${l.bullets.length ? `<ul class="cv-bullets">${l.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
          </div>`).join('')}</section>`;
      case 'projects':
        return `<section class="cv-section"><h2 class="cv-section-title">Projects &amp; Volunteering</h2>${data.projects.map((p) => `
          <div class="cv-entry">
            <div class="cv-entry-head"><span>${escapeHtml(p.name)}</span><span class="cv-entry-date">${escapeHtml(p.role)}</span></div>
            ${p.desc ? `<p class="cv-text" style="margin-top:0.2rem;">${escapeHtml(p.desc)}</p>` : ''}
          </div>`).join('')}</section>`;
      case 'volunteering':
        return `<section class="cv-section"><h2 class="cv-section-title">Volunteering &amp; Community Work</h2>${data.volunteering.map((v) => `<div class="cv-entry"><div class="cv-entry-head"><span>${escapeHtml(v.role)}</span><span class="cv-entry-date">${escapeHtml(v.dates)}</span></div>${v.org ? `<div class="cv-entry-sub">${escapeHtml(v.org)}</div>` : ''}${v.bullets.length ? `<ul class="cv-bullets">${v.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>`;
      case 'awards':
        return `<section class="cv-section"><h2 class="cv-section-title">Honours &amp; Awards</h2>${data.awards.map((a) => `<div class="cv-entry"><div class="cv-entry-head"><span>${escapeHtml(a.title)}</span><span class="cv-entry-date">${escapeHtml(a.year)}</span></div>${a.issuer ? `<div class="cv-entry-sub">${escapeHtml(a.issuer)}</div>` : ''}</div>`).join('')}</section>`;
      case 'certifications':
        return `<section class="cv-section"><h2 class="cv-section-title">Certificates &amp; Licences</h2>${data.certifications.map((c) => `
          <div class="cv-entry">
            <div class="cv-entry-head"><span>${escapeHtml(c.name)}</span><span class="cv-entry-date">${escapeHtml(c.year)}</span></div>
            ${c.issuer ? `<div class="cv-entry-sub">${escapeHtml(c.issuer)}</div>` : ''}
          </div>`).join('')}</section>`;
      case 'languages':
        return `<section class="cv-section"><h2 class="cv-section-title">Languages</h2><p class="cv-text">${escapeHtml(data.languages.join(' • '))}</p></section>`;
      case 'references':
        return `<section class="cv-section"><h2 class="cv-section-title">References</h2>${
          data.refMode === 'list' && data.references.length
            ? data.references.map((r) => `
                <div class="cv-entry">
                  <div class="cv-entry-head"><span>${escapeHtml(r.name)}</span></div>
                  <div class="cv-entry-sub">${escapeHtml([r.role, r.contact].filter(Boolean).join(' • '))}</div>
                </div>`).join('')
            : `<p class="cv-text">Available upon request.</p>`
        }</section>`;
      default:
        return '';
    }
  }

  function renderPreviewAndOrder() {
    const paper = document.getElementById('cv-paper');
    const orderList = document.getElementById('section-order-list');
    const warningEl = document.getElementById('preview-missing-warning');
    if (!paper) return;

    const data = collectCvData();
    const activeKeys = getActiveSectionKeys(data);

    const nameHtml = escapeHtml(data.fullName || 'Your name');
    const contactHtml = escapeHtml(
      data.contactParts.length ? data.contactParts.join(' • ') : 'Your contact details'
    );

    const selectedTpl = document.querySelector('input[name="cvTemplate"]:checked')?.value || 'ats';
    const selectedPal = document.querySelector('input[name="cvPalette"]:checked')?.value || 'spanisa';
    paper.setAttribute('data-palette', selectedPal);
    const photoTag = data.profilePhoto ? `<img src="${data.profilePhoto}" alt="Profile photo" class="cv-profile-photo">` : '';
    if (selectedTpl === 'executive') {
      const sideKeys = new Set(['skills', 'languages', 'certifications',
    'volunteering',
    'awards', 'references']);
      const sidebarHtml = activeKeys.filter((k) => sideKeys.has(k)).map((k) => renderSectionHtml(k, data)).join('');
      const mainHtml = activeKeys.filter((k) => !sideKeys.has(k)).map((k) => renderSectionHtml(k, data)).join('');
      paper.innerHTML = `<div class="cv-exec-layout"><aside class="cv-exec-sidebar">${photoTag}<h1 class="cv-name">${nameHtml}</h1><div class="cv-exec-contact">${data.contactParts.map((c) => `<div>${escapeHtml(c)}</div>`).join('')}</div>${sidebarHtml}</aside><div class="cv-exec-main">${mainHtml}</div></div>`;
    } else if (selectedTpl === 'student') {
      paper.innerHTML = `<header class="cv-header cv-banner-header"><div class="cv-banner-flex">${photoTag}<div><h1 class="cv-name">${nameHtml}</h1><p class="cv-contact">${contactHtml}</p></div></div></header>${activeKeys.map((key) => renderSectionHtml(key, data)).join('')}`;
    } else if (selectedTpl === 'minimalist') {
      const parts = (data.fullName || 'Your Name').trim().split(/\s+/);
      const first = escapeHtml(parts[0] || '');
      const rest = escapeHtml(parts.slice(1).join(' '));
      const splitName = rest ? `<span class="cv-name-light">${first}</span> <strong>${rest}</strong>` : first;
      paper.innerHTML = `<header class="cv-header"><h1 class="cv-name">${splitName}</h1><p class="cv-contact">${contactHtml}</p></header>${activeKeys.map((key) => renderSectionHtml(key, data)).join('')}`;
    } else {
      paper.innerHTML = `<header class="cv-header"><h1 class="cv-name">${nameHtml}</h1><p class="cv-contact">${contactHtml}</p></header>${activeKeys.map((key) => renderSectionHtml(key, data)).join('')}`;
    }

    if (warningEl) {
      const isMissingRequired =
        !data.fullName ||
        !data.city ||
        !data.phone ||
        !data.email ||
        data.skillsList.length === 0 ||
        data.education.length === 0;
      warningEl.hidden = !isMissingRequired;
    }

    if (orderList) {
      orderList.innerHTML = activeKeys.map((key, idx) => `
        <li class="section-order-item" draggable="true" data-section-key="${key}">
          <div class="section-order-left">
            <span class="drag-grip" aria-hidden="true">&#8942;&#8942;</span>
            <span>${escapeHtml(SECTION_LABELS[key] || key)}</span>
          </div>
          <div class="section-order-arrows">
            <button type="button" class="btn-order-arrow" data-move="up" data-key="${key}" ${idx === 0 ? 'disabled' : ''} aria-label="Move ${escapeHtml(SECTION_LABELS[key])} up">&#8593;</button>
            <button type="button" class="btn-order-arrow" data-move="down" data-key="${key}" ${idx === activeKeys.length - 1 ? 'disabled' : ''} aria-label="Move ${escapeHtml(SECTION_LABELS[key])} down">&#8595;</button>
          </div>
        </li>
      `).join('');
    }
  }
  function moveActiveSection(key, direction) {
    const data = collectCvData();
    const activeKeys = getActiveSectionKeys(data);
    const idx = activeKeys.indexOf(key);
    if (idx === -1) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= activeKeys.length) return;

    const targetKey = activeKeys[targetIdx];
    const fullIdxA = sectionOrder.indexOf(key);
    const fullIdxB = sectionOrder.indexOf(targetKey);
    [sectionOrder[fullIdxA], sectionOrder[fullIdxB]] = [sectionOrder[fullIdxB], sectionOrder[fullIdxA]];

    renderPreviewAndOrder();
  }

  document.querySelectorAll('input[name="cvTemplate"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      const paper = document.getElementById('cv-paper');
      if (paper) {
        paper.className = `cv-paper template-${radio.value}`;
        renderPreviewAndOrder();
      }
    });
  });

  const sectionOrderListEl = document.getElementById('section-order-list');
  if (sectionOrderListEl) {
    sectionOrderListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-order-arrow');
      if (!btn || btn.disabled) return;
      moveActiveSection(btn.dataset.key, btn.dataset.move);
    });

    let draggedKey = null;
    sectionOrderListEl.addEventListener('dragstart', (e) => {
      const item = e.target.closest('.section-order-item');
      if (!item) return;
      draggedKey = item.dataset.sectionKey;
      item.classList.add('dragging');
    });

    sectionOrderListEl.addEventListener('dragend', (e) => {
      const item = e.target.closest('.section-order-item');
      if (item) item.classList.remove('dragging');
      draggedKey = null;
    });

    sectionOrderListEl.addEventListener('dragover', (e) => {
      e.preventDefault();
    });

    sectionOrderListEl.addEventListener('drop', (e) => {
      e.preventDefault();
      const targetItem = e.target.closest('.section-order-item');
      if (!targetItem || !draggedKey || targetItem.dataset.sectionKey === draggedKey) return;

      const fromIdx = sectionOrder.indexOf(draggedKey);
      const toIdx = sectionOrder.indexOf(targetItem.dataset.sectionKey);
      if (fromIdx === -1 || toIdx === -1) return;

      sectionOrder.splice(fromIdx, 1);
      sectionOrder.splice(toIdx, 0, draggedKey);
      renderPreviewAndOrder();
    });
  }

  const editDetailsBtn = document.getElementById('edit-details-btn');
  if (editDetailsBtn) {
    editDetailsBtn.addEventListener('click', () => {
      goToStep(3);
    });
  }

    const downloadPdfBtn = document.getElementById('download-pdf-btn');
  if (downloadPdfBtn) {
    downloadPdfBtn.addEventListener('click', () => {
      const origTitle = document.title;
      const rawName = (loadDraft().fullName || '').trim() || 'My_CV';
      document.title = `${rawName.replace(/[^a-zA-Z0-9_-]+/g, '_')}_CV`;

      // Detect Acode / in-app WebViews where window.print() is disabled
      const ua = navigator.userAgent || '';
      const isInAppWebView = /\bwv\b|FBAN|FBAV|Instagram|WhatsApp/i.test(ua);

      if (isInAppWebView) {
        alert('To save your PDF: tap the menu (⋮) at the top right, choose "Open in Chrome", then tap Download PDF and select "Save as PDF".');
      }

      window.print();
      setTimeout(() => {
        document.title = origTitle;
      }, 500);
    });
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-step="4"], #to-step-4')) {
      setTimeout(renderPreviewAndOrder, 0);
    }
  });

  renderPreviewAndOrder();
    // ------------------------------------------------------------------------
  // UNIFORM FLOATING ACTION BARS FOR STEPS 2, 3 & 4
  // ------------------------------------------------------------------------
  const step2FloatingLabel = document.getElementById('step-2-floating-label');
  const toStep3FloatingBtn = document.getElementById('to-step-3-floating');
  const toStep4FloatingBtn = document.getElementById('to-step-4-floating');
  const step4FloatingLabel = document.getElementById('step-4-floating-label');
  const downloadPdfFloatingBtn = document.getElementById('download-pdf-floating-btn');

  const TEMPLATE_NAMES = {
    ats: 'ATS-Friendly',
    minimalist: 'Minimalist',
    student: 'Editorial Banner',
    timeline: 'Clean Left-Rail Timeline',
    serif: 'Classic Left-Label Formal',
    executive: 'Executive Split',
    print: 'Print-Optimised',
    tech: 'Developer / Tech'
  };

  function updateStep2FloatingLabel() {
    if (!step2FloatingLabel) return;
    const checked = Array.from(levelRadios).find((r) => r.checked);
    if (checked) {
      step2FloatingLabel.textContent =
        checked.value === 'entry' ? 'Selected: Entry-level' : 'Selected: Experienced';
    } else {
      step2FloatingLabel.textContent = 'Select experience level';
    }
  }

  updateStep2FloatingLabel();
  levelRadios.forEach((radio) => {
    radio.addEventListener('change', updateStep2FloatingLabel);
  });

  if (toStep3FloatingBtn && toStep3Btn) {
    toStep3FloatingBtn.addEventListener('click', () => {
      toStep3Btn.click();
    });
  }

    const previewFloatingBtn = document.getElementById('to-step-4-floating');
  if (previewFloatingBtn) {
    previewFloatingBtn.addEventListener('click', () => {
      if (typeof syncEducationToStorage === 'function') syncEducationToStorage();
      if (typeof syncExperienceToStorage === 'function') syncExperienceToStorage();
      if (typeof syncLanguagesToStorage === 'function') syncLanguagesToStorage();
      if (typeof syncLeadershipToStorage === 'function') syncLeadershipToStorage();
      if (typeof syncProjectsToStorage === 'function') syncProjectsToStorage();
      if (typeof syncCertificatesToStorage === 'function') syncCertificatesToStorage();
      syncVolunteeringToStorage();
      syncAwardsToStorage();
      if (typeof syncReferencesToStorage === 'function') syncReferencesToStorage();

      if (typeof renderPreviewAndOrder === 'function') renderPreviewAndOrder();

      const step4Pill = document.querySelector('[data-step="4"]');
      if (step4Pill) {
        step4Pill.click();
      } else if (typeof goToStep === 'function') {
        goToStep(4);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  document.querySelectorAll('input[name="cvTemplate"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (step4FloatingLabel && radio.checked) {
        step4FloatingLabel.textContent = `Template: ${TEMPLATE_NAMES[radio.value] || 'ATS-Friendly'}`;
      }
    });
  });

  if (downloadPdfFloatingBtn && downloadPdfBtn) {
    downloadPdfFloatingBtn.addEventListener('click', () => {
      downloadPdfBtn.click();
    });
  }

    // ------------------------------------------------------------------------
  // SHARED-DEVICE "CLEAR DATA" BUTTON (WIPES LOCALSTORAGE & RESETS BUILDER)
  // ------------------------------------------------------------------------
  document.querySelectorAll('[data-clear-draft]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const confirmed = window.confirm(
        'Clear all your saved CV details from this device?\n\nUse this if you are on a public computer at a library or internet café. This cannot be undone.'
      );
      if (!confirmed) return;

      try {
        localStorage.removeItem('spanisa_cv_draft');
        // Remove any other SpaniSA draft keys if present
        Object.keys(localStorage).forEach((k) => {
          if (k.toLowerCase().includes('spanisa')) {
            localStorage.removeItem(k);
          }
        });
      } catch (e) {
        // Ignore storage errors in restricted modes
      }

      window.scrollTo(0, 0);
      window.location.reload();
    });
  });

    // ------------------------------------------------------------------------
  // AUTO-HIDE FLOATING BARS WHEN FOOTER SCROLLS INTO VIEW
  // ------------------------------------------------------------------------
  const siteFooter = document.querySelector('footer');
  const allFloatingBars = document.querySelectorAll('.floating-action-bar');

  if (siteFooter && allFloatingBars.length > 0 && 'IntersectionObserver' in window) {
    const footerObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          allFloatingBars.forEach((bar) => {
            bar.classList.toggle('is-at-footer', entry.isIntersecting);
          });
        });
      },
      { threshold: 0.1 }
    );
    footerObserver.observe(siteFooter);
  }
});

  

// ==========================================================================
// OFFLINE CV BACKUP EXPORT & IMPORT (.JSON)
// ==========================================================================
(function initCvBackup() {
  const exportBtn = document.getElementById('export-cv-backup-btn');
  const fileInput = document.getElementById('import-cv-backup-input');
  const loadTriggers = document.querySelectorAll('[data-load-cv-backup]');

  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const raw = localStorage.getItem('spanisa_cv_draft');
      if (!raw) {
        alert('No CV details saved yet to back up.');
        return;
      }
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'spanisa-cv-backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  if (fileInput && loadTriggers.length > 0) {
    loadTriggers.forEach((btn) => {
      btn.addEventListener('click', () => {
        fileInput.value = '';
        fileInput.click();
      });
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          if (!parsed || typeof parsed !== 'object') {
            throw new Error('Invalid backup format');
          }
          localStorage.setItem('spanisa_cv_draft', JSON.stringify(parsed));
          window.location.reload();
        } catch (err) {
          alert('Could not read that backup file. Please select a valid spanisa-cv-backup.json file.');
        }
      };
      reader.readAsText(file);
    });
  }
})();


// Instant live preview for Colour Palette & Template selection
document.addEventListener('change', (e) => {
  const target = e.target;
  if (!target || target.name !== 'cvPalette') return;
  const pal = target.value || 'spanisa';
  const paperEl = document.getElementById('cv-paper');
  if (paperEl) paperEl.setAttribute('data-palette', pal);
  try {
    const raw = localStorage.getItem('spanisa_cv_draft_v1');
    const obj = raw ? JSON.parse(raw) : {};
    obj.cvPalette = pal;
    const tplRadio = document.querySelector('input[name="cvTemplate"]:checked');
    if (tplRadio && tplRadio.value === 'ats' && pal !== 'spanisa') {
      const minRadio = document.querySelector('input[name="cvTemplate"][value="minimalist"]');
      if (minRadio) {
        minRadio.checked = true;
        obj.cvTemplate = 'minimalist';
        if (paperEl) paperEl.className = 'cv-paper template-minimalist';
      }
    }
    localStorage.setItem('spanisa_cv_draft_v1', JSON.stringify(obj));
  } catch (err) {}
});
window.addEventListener('DOMContentLoaded', () => {
  const checkedPal = document.querySelector('input[name="cvPalette"]:checked');
  const paperEl = document.getElementById('cv-paper');
  if (checkedPal && paperEl) paperEl.setAttribute('data-palette', checkedPal.value);
});


// Auto-disappearing guidance toast when tapping "Load CV"
document.addEventListener('click', (e) => {
  const loadBtn = e.target && e.target.closest('[data-load-cv-backup]');
  if (!loadBtn) return;
  let toast = document.getElementById('spanisa-load-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'spanisa-load-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.className = 'spanisa-toast';
    document.body.appendChild(toast);
  }
  toast.innerHTML = '<strong>Load saved backup (.json):</strong> Pick <em>spanisa-cv-backup.json</em> from your <strong>Downloads</strong> folder (available once you have saved a backup in Step 4).';
  toast.classList.add('is-visible');
  clearTimeout(window.__spanisaToastTimer);
  window.__spanisaToastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 4500);
}, true);


// South African 3-3-4 phone number formatter (082 123 4567)
function formatSaPhone(val) {
  let digits = String(val || '').replace(/\D/g, '');
  if (digits.startsWith('27') && digits.length === 11) digits = '0' + digits.slice(2);
  if (digits.length > 10) digits = digits.slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return digits.slice(0, 3) + ' ' + digits.slice(3);
  return digits.slice(0, 3) + ' ' + digits.slice(3, 6) + ' ' + digits.slice(6);
}
document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el || el.tagName !== 'INPUT') return;
  if (el.id === 'phone-input' || el.classList.contains('ref-phone') || el.type === 'tel') {
    const formatted = formatSaPhone(el.value);
    if (el.value !== formatted) el.value = formatted;
  }
}, true);


// Quick-pick NSC Matric subject appends cleanly to the Education subjects textarea
document.addEventListener('change', (e) => {
  const sel = e.target;
  if (!sel || !sel.classList.contains('nsc-subject-picker') || !sel.value) return;
  const card = sel.closest('.repeatable-card, .entry-card, div');
  const ta = card && card.querySelector('.edu-subjects');
  if (ta) {
    const entry = sel.value + ' (%)';
    ta.value = ta.value.trim() ? ta.value.trim().replace(/,\s*$/, '') + ', ' + entry : entry;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.focus();
  }
  sel.selectedIndex = 0;
});

(function initTranscriptEducation() {
  const NSC = [
    'English HL', 'English FAL', 'isiZulu HL', 'isiXhosa HL', 'Sepedi HL',
    'Setswana HL', 'Afrikaans FAL', 'Mathematics', 'Maths Literacy',
    'Physical Sciences', 'Life Sciences', 'Accounting', 'Business Studies',
    'Economics', 'Geography', 'History', 'Information Tech', 'CAT',
    'Tourism', 'Life Orientation'
  ];

  const sync = (grid, ta, wrap) => {
    const out = [];
    const activeNames = new Set();
    grid.querySelectorAll('.tr-row').forEach((r) => {
      const s = r.querySelector('.tr-subj').value.trim();
      const g = r.querySelector('.tr-grd').value.trim();
      if (s) {
        activeNames.add(s.toLowerCase());
        out.push(g ? `${s} | ${g}` : s);
      }
    });
    if (wrap) {
      wrap.querySelectorAll('.tr-chip').forEach((ch) => {
        ch.classList.toggle('is-selected', activeNames.has(ch.dataset.n.toLowerCase()));
      });
    }
    ta.value = out.join('\n');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const addRow = (grid, ta, wrap, subj = '', grd = '', focusGrade = false) => {
    const row = document.createElement('div');
    row.className = 'tr-row';
    row.innerHTML = `<input type="text" class="field-input tr-subj" placeholder="Subject / Module"><input type="text" class="field-input tr-grd" placeholder="Grade"><button type="button" class="tr-del" aria-label="Remove">&times;</button>`;
    const subjIn = row.querySelector('.tr-subj');
    const grdIn = row.querySelector('.tr-grd');
    subjIn.value = subj;
    grdIn.value = grd;
    row.addEventListener('input', () => sync(grid, ta, wrap));
    row.querySelector('.tr-del').onclick = () => { row.remove(); sync(grid, ta, wrap); };
    grid.appendChild(row);
    sync(grid, ta, wrap);
    if (focusGrade) grdIn.focus();
  };

  const mount = (ta) => {
    if (!ta || ta.dataset.trMounted) return;
    ta.dataset.trMounted = '1';
    const wrap = document.createElement('div');
    wrap.className = 'tr-widget';
    wrap.innerHTML = `<div class="tr-nsc-panel"><span class="tr-panel-title">Suggested subjects for Grade 12 (NSC):</span><div class="tr-chip-list">${NSC.map((n) => `<button type="button" class="tr-chip" data-n="${n}">${n}</button>`).join('')}</div></div><div class="tr-head"><span>Subject / Module</span><span>Grade (opt.)</span><span></span></div><div class="tr-grid"></div><button type="button" class="btn-secondary tr-add-btn" style="margin-top:0.4rem;padding:0.35rem 0.65rem;font-size:0.8rem;">+ Add subject / module</button>`;
    const grid = wrap.querySelector('.tr-grid');

    (ta.value || '').split(/\r?\n|,(?![^(]*\))/).map(l => l.trim()).filter(Boolean).forEach((l) => {
      const p = l.split('|').map(x => x.trim());
      if (p.length >= 3) addRow(grid, ta, wrap, p[1] || p[0], p[2] || '');
      else addRow(grid, ta, wrap, p[0] || '', p[1] || '');
    });

    wrap.querySelectorAll('.tr-chip').forEach((ch) => {
      ch.onclick = () => {
        const target = ch.dataset.n;
        const existingRow = Array.from(grid.querySelectorAll('.tr-row')).find(
          (r) => r.querySelector('.tr-subj').value.trim().toLowerCase() === target.toLowerCase()
        );
        if (existingRow) {
          existingRow.remove();
          sync(grid, ta, wrap);
        } else {
          addRow(grid, ta, wrap, target, '', true);
        }
      };
    });

    wrap.querySelector('.tr-add-btn').onclick = () => addRow(grid, ta, wrap, '', '', false);
    ta.style.display = 'none';
    ta.parentNode.insertBefore(wrap, ta);
  };

  const scan = () => document.querySelectorAll('textarea').forEach((ta) => {
    const lbl = ta.closest('.form-group')?.querySelector('label')?.textContent || '';
    if (/subjects or details/i.test(lbl) || ta.classList.contains('edu-details') || ta.classList.contains('edu-subjects')) mount(ta);
  });

  window.addEventListener('DOMContentLoaded', () => {
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  });
})();

(function initEduPreviewTable() {
  const renderTables = () => {
    const paper = document.getElementById('cv-paper'); if (!paper) return;
    const isAts = paper.classList.contains('template-ats');
    paper.querySelectorAll('p, div').forEach((el) => {
      if (el.children.length > 0 || !(el.textContent || '').includes('|')) return;
      const lines = el.textContent.split(/\r?\n|,(?![^(]*\))/).map(l => l.trim()).filter(Boolean);
      if (!lines.length) return;
      if (isAts) {
        el.textContent = lines.map(l => l.split('|').map(x => x.trim()).filter(Boolean).join(': ')).join(' • ');
        return;
      }
      const tbl = document.createElement('table'); tbl.className = 'cv-transcript-table';
      tbl.innerHTML = '<tbody>' + lines.map(l => {
        let [s, g] = l.split('|').map(x => x.trim()); if (g && /^\d{1,3}$/.test(g)) g = g + '%';
        return `<tr><td>${s || ''}</td><td>${g || ''}</td></tr>`;
      }).join('') + '</tbody>';
      el.replaceWith(tbl);
    });
  };
  window.addEventListener('DOMContentLoaded', () => {
    const p = document.getElementById('cv-paper');
    if (p) { new MutationObserver(renderTables).observe(p, { childList: true, subtree: true }); renderTables(); }
  });
})();

// ============================================================================
// STEP 1: COMPACT INDUSTRY DROPDOWN WITH "OTHER INDUSTRY" CUSTOM INPUT
// ============================================================================
(function initIndustryDropdown() {
  function mountIndustrySelect() {
    if (document.getElementById('industry-select-dropdown')) return;
    const listWrap = document.querySelector('#step-1 .industry-list');
    const radios = Array.from(document.querySelectorAll('#step-1 input[name="industry"]'));
    if (!listWrap || !radios.length) return;

    const customInput = document.getElementById('custom-industry');
    const customGroup = document.querySelector('.custom-industry-group');
    const sel = document.createElement('select');
    sel.className = 'select-input';
    sel.id = 'industry-select-dropdown';
    sel.setAttribute('aria-label', 'Suggested industries');
    sel.innerHTML = '<option value="">Choose an industry (optional)...</option>' +
      radios.map((r) => {
        const title = r.closest('label')?.querySelector('.option-title')?.textContent.trim() || r.value;
        return `<option value="${r.value}" ${r.checked ? 'selected' : ''}>${title}</option>`;
      }).join('') +
      '<option value="__other__">Other industry (type your own)</option>';

    if (customInput && customInput.value.trim() && !radios.some((r) => r.checked)) {
      sel.value = '__other__';
    } else if (customGroup && !radios.some((r) => r.checked)) {
      customGroup.style.display = 'none';
    }

    sel.addEventListener('change', () => {
      if (sel.value === '__other__') {
        radios.forEach((r) => { r.checked = false; });
        if (customGroup) customGroup.style.display = '';
        if (customInput) customInput.focus();
      } else {
        if (customGroup) customGroup.style.display = 'none';
        if (customInput) {
          customInput.value = '';
          customInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
        const match = radios.find((r) => r.value === sel.value);
        if (match) {
          match.checked = true;
          match.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    });

    listWrap.style.display = 'none';
    listWrap.parentNode.insertBefore(sel, listWrap);
  }

  window.addEventListener('DOMContentLoaded', mountIndustrySelect);
  if (document.readyState !== 'loading') mountIndustrySelect();
})();

// ============================================================================
// INDUSTRY-TO-CORE-SKILLS CLICK-TO-TOGGLE SUGGESTIONS
// ============================================================================
(function initIndustrySkillsHelper() {
  const SKILL_BANK = {
    administration: ['Office Administration', 'Microsoft Office (Word, Excel)', 'Data Capturing', 'Records Management', 'Filing & Archiving', 'Minute Taking', 'Calendar & Diary Management', 'Switchboard & Reception', 'Report Writing', 'Customer Service'],
    retail: ['Point of Sale (POS)', 'Cash Handling & Till Balancing', 'Stock Control & Merchandising', 'Customer Service', 'Sales & Upselling', 'Stocktaking', 'Loss Prevention', 'Store Opening & Closing', 'Product Knowledge', 'Teamwork'],
    bpo: ['Inbound & Outbound Calls', 'CRM Systems', 'Customer Query Resolution', 'Active Listening', 'Typing & Data Capture', 'Call Centre Etiquette', 'Complaint Handling', 'Time Management', 'Escalation Management', 'Multitasking'],
    hospitality: ['Food & Beverage Service', 'POS Order Processing', 'Hygiene & Food Safety', 'Guest Relations', 'Table Management', 'Cash & Card Reconciliation', 'Stock Rotation (FIFO)', 'Housekeeping Standards', 'Team Coordination', 'Problem Solving'],
    it: ['Technical Support', 'Microsoft 365 Administration', 'Hardware & Software Troubleshooting', 'Networking Fundamentals', 'HTML, CSS & JavaScript', 'SQL & Databases', 'Ticketing Systems', 'Cybersecurity Awareness', 'System Documentation', 'Attention to Detail'],
    finance: ['Bookkeeping', 'Accounts Payable & Receivable', 'Bank Reconciliations', 'Microsoft Excel (Pivot Tables)', 'Payroll Administration', 'Invoicing & Billing', 'VAT & SARS eFiling Basics', 'Sage / Pastel', 'Financial Reporting', 'Accuracy & Numeracy'],
    healthcare: ['Patient Care & Triage', 'Vital Signs Monitoring', 'Infection Control', 'Medical Record Keeping', 'First Aid & BLS', 'Patient Confidentiality (POPIA)', 'Medication Administration', 'Empathy & Communication', 'Clinical Hygiene', 'Teamwork'],
    logistics: ['Valid Driver’s Licence (Code 8/10/14)', 'PrDP (Professional Driving Permit)', 'Route Planning & Navigation', 'Delivery Verification & PODs', 'Vehicle Pre-Trip Inspections', 'Warehouse Picking & Packing', 'Inventory Control', 'Load Securing', 'Timekeeping', 'Safety Compliance'],
    security: ['PSIRA Registered', 'Access Control & Visitor Screening', 'Patrol & Perimeter Monitoring', 'CCTV Surveillance', 'Incident Reporting', 'Emergency Response', 'Conflict De-escalation', 'Radio Communication', 'Vigilance & Integrity', 'First Aid'],
    education: ['Lesson Planning & Facilitation', 'Classroom Management', 'Learner Assessment & Marking', 'SA-SAMS Administration', 'Learner Support & Mentoring', 'Parent Communication', 'Record Keeping', 'Curriculum Delivery', 'Patience & Adaptability', 'Microsoft Office'],
    general: ['Communication Skills', 'Microsoft Office (Word, Excel)', 'Customer Service', 'Time Management', 'Problem Solving', 'Teamwork & Collaboration', 'Data Capturing', 'Attention to Detail', 'Adaptability', 'Work Ethic']
  };

  function getSelectedIndustry() {
    const sel = document.getElementById('industry-select-dropdown');
    const custom = document.querySelector('#step-1 input[type="text"]');
    if (sel && sel.value && sel.value !== '__other__') {
      return { key: sel.value.toLowerCase(), label: sel.options[sel.selectedIndex]?.text || sel.value };
    }
    if (custom && custom.value.trim()) {
      return { key: custom.value.trim().toLowerCase(), label: custom.value.trim() };
    }
    const checkedRadio = document.querySelector('#step-1 input[type="radio"]:checked');
    if (checkedRadio) {
      const lbl = checkedRadio.closest('label')?.querySelector('.radio-card-title')?.textContent.trim() || checkedRadio.value;
      return { key: checkedRadio.value.toLowerCase(), label: lbl };
    }
    return { key: 'general', label: '' };
  }

  function matchSkills(key) {
    if (/admin|office|clerk|recept/i.test(key)) return SKILL_BANK.administration;
    if (/retail|sales|shop|store|cashier/i.test(key)) return SKILL_BANK.retail;
    if (/bpo|call|contact|support/i.test(key)) return SKILL_BANK.bpo;
    if (/hospit|hotel|food|chef|wait/i.test(key)) return SKILL_BANK.hospitality;
    if (/it|tech|software|data|computer/i.test(key)) return SKILL_BANK.it;
    if (/financ|account|bank|bookkeep/i.test(key)) return SKILL_BANK.finance;
    if (/health|nurs|care|medic/i.test(key)) return SKILL_BANK.healthcare;
    if (/logist|driv|warehous|supply|transport/i.test(key)) return SKILL_BANK.logistics;
    if (/secur|guard|protect/i.test(key)) return SKILL_BANK.security;
    if (/educat|teach|school|tutor/i.test(key)) return SKILL_BANK.education;
    return SKILL_BANK.general;
  }

  function refreshSkillPanel() {
    const skillsBox = Array.from(document.querySelectorAll('textarea, input[type="text"]')).find((el) => {
      const lbl = el.closest('.form-group')?.querySelector('label')?.textContent || '';
      return /core skills|skills/i.test(lbl) && !el.closest('#step-1');
    });
    if (!skillsBox) return;

    let panel = document.getElementById('industry-skills-panel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'industry-skills-panel';
      panel.className = 'ind-skills-panel';
      skillsBox.parentNode.insertBefore(panel, skillsBox);
      skillsBox.addEventListener('input', syncChipStates);
    }

    const { key, label } = getSelectedIndustry();
    const list = matchSkills(key);
    panel.innerHTML = `<span class="ind-skills-title">Suggested skills${label ? ' for ' + label : ''} (tap to add/remove):</span><div class="ind-skills-cloud">${list.map((s) => `<button type="button" class="ind-skill-chip" data-skill="${s}">${s}</button>`).join('')}</div>`;

    panel.querySelectorAll('.ind-skill-chip').forEach((chip) => {
      chip.onclick = () => {
        const sk = chip.dataset.skill;
        const current = skillsBox.value.split(',').map((x) => x.trim()).filter(Boolean);
        const idx = current.findIndex((x) => x.toLowerCase() === sk.toLowerCase());
        if (idx >= 0) current.splice(idx, 1);
        else current.push(sk);
        skillsBox.value = current.join(', ');
        skillsBox.dispatchEvent(new Event('input', { bubbles: true }));
        syncChipStates();
      };
    });
    syncChipStates();
  }

  function syncChipStates() {
    const panel = document.getElementById('industry-skills-panel');
    const skillsBox = panel?.nextElementSibling;
    if (!panel || !skillsBox) return;
    const active = new Set(skillsBox.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean));
    panel.querySelectorAll('.ind-skill-chip').forEach((ch) => {
      ch.classList.toggle('is-picked', active.has(ch.dataset.skill.toLowerCase()));
    });
  }

  document.addEventListener('change', (e) => {
    if (e.target && (e.target.id === 'industry-select-dropdown' || e.target.closest('#step-1'))) {
      const sel = document.getElementById('industry-select-dropdown');
      const customWrap = document.querySelector('#step-1 input[type="text"]')?.closest('.form-group');
      if (sel && customWrap) {
        customWrap.style.display = (sel.value === '__other__' || !sel.value) ? '' : 'none';
      }
      refreshSkillPanel();
    }
  });

  window.addEventListener('DOMContentLoaded', () => {
    refreshSkillPanel();
    
  });
})();


// Safe event-driven refresh for Education & Industry Skills (zero MutationObserver loops)
document.addEventListener('click', (e) => {
  if (e.target && e.target.closest('#add-education-btn, #to-step-3, #to-step-3-floating, [data-step="3"]')) {
    setTimeout(() => {
      document.querySelectorAll('textarea').forEach((ta) => {
        const lbl = ta.closest('.form-group')?.querySelector('label')?.textContent || '';
        if ((/subjects or details/i.test(lbl) || ta.classList.contains('edu-details') || ta.classList.contains('edu-subjects')) && !ta.dataset.trMounted) {
          ta.dispatchEvent(new Event('spanisa:mount-edu'));
        }
      });
    }, 30);
  }
});


// Link Step 4 floating bar buttons directly to their in-page partner buttons
document.addEventListener('click', (e) => {
  if (e.target && e.target.closest('[data-save-cv-backup]')) {
    const partnerSave = document.getElementById('export-cv-backup-btn');
    if (partnerSave) partnerSave.click();
  }
  if (e.target && e.target.closest('#download-pdf-floating, #download-pdf-floating-btn')) {
    const partnerPdf = document.getElementById('download-pdf-btn');
    if (partnerPdf && e.target.closest('#download-pdf-floating, #download-pdf-floating-btn') !== partnerPdf) {
      partnerPdf.click();
    }
  }
});


// Format Education subjects/modules so each subject takes its own line in CV preview & PDF
(function enhanceEducationPreviewFormatting() {
  function splitSubjectsIntoLines() {
    document.querySelectorAll('#cv-paper .cv-entry-details, #cv-paper .cv-edu-details').forEach((el) => {
      if (el.dataset.subjectsFormatted === '1') return;
      const raw = (el.innerText || el.textContent || '').trim();
      if (!raw) return;
      // Split by newline, semicolon, or comma when multiple subjects/modules are listed
      const parts = raw.includes('\n')
        ? raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
        : raw.split(/\s*[;,]\s*/).map((s) => s.trim()).filter(Boolean);
      if (parts.length > 1) {
        el.innerHTML = '<ul class="cv-edu-subjects-list">' +
          parts.map((p) => `<li>${p.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</li>`).join('') +
          '</ul>';
        el.dataset.subjectsFormatted = '1';
      }
    });
  }

  document.addEventListener('input', (e) => {
    if (e.target && e.target.closest('#education-list, #step-3')) {
      setTimeout(splitSubjectsIntoLines, 60);
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest('#to-step-4, #to-step-4-floating, [data-step="4"], .template-radio, .palette-swatch')) {
      setTimeout(splitSubjectsIntoLines, 60);
    }
  });
  window.addEventListener('DOMContentLoaded', () => setTimeout(splitSubjectsIntoLines, 120));
})();


// Universal Matric-style bold subject rows for ALL Education qualifications (Matric, Bachelor, Diploma, etc.)
(function unifyEducationSubjectRows() {
  function parseSubjectLine(line) {
    const clean = line.trim();
    if (!clean) return null;
    // Match optional trailing grade/mark like "73%", "85%", "A", "Distinction", "(75%)"
    const m = clean.match(/^(.+?)(?:\s*[-–:|()]\s*|\s+)(\d{1,3}%|[A-F][+-]?|Distinction)\)?$/i);
    if (m) {
      return { name: m[1].trim(), mark: m[2].trim() };
    }
    return { name: clean, mark: '' };
  }

  function splitFreeformSubjects(raw) {
    if (!raw) return [];
    if (/\r?\n/.test(raw)) {
      return raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    }
    if (/[;,]/.test(raw)) {
      return raw.split(/\s*[;,]\s*/).map((s) => s.trim()).filter(Boolean);
    }
    // Handle space-separated capitalized subjects like "Drama and film studies History English Setswana for beginners Heritage Studies"
    const chunks = raw.split(/\s+(?=[A-Z][a-z]+(?:\s+(?:and|for|of|in|studies|Studies|HL|FAL|SAL)\b)?)/);
    return chunks.length > 1 ? chunks.map((s) => s.trim()).filter(Boolean) : [raw.trim()];
  }

  function renderUniversalEduRows() {
    document.querySelectorAll('#cv-paper .cv-entry-details, #cv-paper .cv-edu-details, #cv-paper .cv-text').forEach((el) => {
      const entry = el.closest('.cv-entry');
      const secTitle = entry?.closest('.cv-section')?.querySelector('.cv-section-title')?.textContent || '';
      if (!/education/i.test(secTitle)) return;
      if (el.querySelector('table, .cv-nsc-table, .cv-subjects-table')) return;

      const raw = (el.innerText || el.textContent || '').trim();
      if (!raw) return;

      const lines = splitFreeformSubjects(raw);
      const parsed = lines.map(parseSubjectLine).filter(Boolean);
      if (!parsed.length) return;

      const rowsHtml = parsed.map((item) => `
        <tr class="cv-nsc-row">
          <td class="cv-nsc-subj" style="font-weight:700; padding:0.28rem 0; border-bottom:1px solid rgba(20,20,20,0.08);">${item.name.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</td>
          ${item.mark ? `<td class="cv-nsc-mark" style="font-weight:700; text-align:right; padding:0.28rem 0; border-bottom:1px solid rgba(20,20,20,0.08);">${item.mark.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</td>` : '<td class="cv-nsc-mark" style="padding:0.28rem 0; border-bottom:1px solid rgba(20,20,20,0.08);"></td>'}
        </tr>
      `).join('');

      el.innerHTML = `<table class="cv-nsc-table cv-subjects-table" style="width:100%; border-collapse:collapse; margin-top:0.35rem;"><tbody>${rowsHtml}</tbody></table>`;
    });
  }

  // Re-run whenever preview updates (typing, step navigation, template/palette switch)
  const preview = document.getElementById('cv-paper');
  if (preview) {
    let timer = null;
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(renderUniversalEduRows, 25);
    }).observe(preview, { childList: true, subtree: true });
  }
  window.addEventListener('DOMContentLoaded', () => setTimeout(renderUniversalEduRows, 100));
  setTimeout(renderUniversalEduRows, 150);
})();


// Direct renderer for manually typed Education subjects/modules (preserves textarea newlines!)
(function fixManuallyTypedEducationSubjects() {
  function splitSubjectsPreservingNewlines(rawText) {
    if (!rawText) return [];
    // 1. If typed on separate lines (Enter key), split strictly by newline
    if (/\r?\n/.test(rawText.trim())) {
      return rawText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    }
    // 2. If separated by commas or semicolons
    if (/[;,]/.test(rawText)) {
      return rawText.split(/\s*[;,]\s*/).map((s) => s.trim()).filter(Boolean);
    }
    // 3. Fallback for space-separated subjects typed on one line
    const chunks = rawText.trim().split(/\s+(?=[A-Z][a-z]+(?:\s+(?:and|for|of|in|studies|Studies|HL|FAL|SAL)\b)?)/);
    return chunks.length > 1 ? chunks.map((s) => s.trim()).filter(Boolean) : [rawText.trim()];
  }

  function parseSubjectAndOptionalMark(line) {
    const m = line.match(/^(.+?)(?:\s*[-–:|()]\s*|\s+)(\d{1,3}%|[A-F][+-]?|Distinction)\)?$/i);
    if (m) return { name: m[1].trim(), mark: m[2].trim() };
    return { name: line.trim(), mark: '' };
  }

  function convertManualEducationBlocks() {
    const paper = document.getElementById('cv-paper');
    if (!paper) return;

    paper.querySelectorAll('.cv-section').forEach((sec) => {
      const heading = sec.querySelector('.cv-section-title');
      if (!heading || !/education/i.test(heading.textContent || '')) return;

      sec.querySelectorAll('.cv-entry').forEach((entry) => {
        if (entry.querySelector('table')) return; // Already rendered as Matric-style table

        // Find the 3rd child or any <p>/<div> after .cv-entry-head and institution (.cv-entry-sub)
        const children = Array.from(entry.children);
        const detailEls = children.filter((el, idx) => idx >= 2 && !el.classList.contains('cv-entry-head'));
        if (!detailEls.length) return;

        detailEls.forEach((el) => {
          // Use textContent (NOT innerText) so textarea \n newlines are preserved!
          const raw = (el.textContent || '').trim();
          if (!raw) return;

          const items = splitSubjectsPreservingNewlines(raw)
            .map(parseSubjectAndOptionalMark)
            .filter((x) => x.name);

          if (!items.length) return;

          const tbody = items.map((item) => `
            <tr class="cv-nsc-row">
              <td class="cv-nsc-subj" style="font-weight:700; padding:0.32rem 0.25rem; border-bottom:1px solid rgba(20,20,20,0.08);">${item.name.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</td>
              <td class="cv-nsc-mark" style="font-weight:700; text-align:right; padding:0.32rem 0.25rem; border-bottom:1px solid rgba(20,20,20,0.08);">${item.mark ? item.mark.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') : ''}</td>
            </tr>
          `).join('');

          const table = document.createElement('table');
          table.className = 'cv-nsc-table cv-subjects-table';
          table.style.cssText = 'width:100%; border-collapse:collapse; margin-top:0.4rem;';
          table.innerHTML = `<tbody>${tbody}</tbody>`;
          el.replaceWith(table);
        });
      });
    });
  }

  const paper = document.getElementById('cv-paper');
  if (paper) {
    let t = null;
    new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(convertManualEducationBlocks, 20);
    }).observe(paper, { childList: true, subtree: true });
  }
  window.addEventListener('DOMContentLoaded', () => setTimeout(convertManualEducationBlocks, 80));
  setTimeout(convertManualEducationBlocks, 120);
})();

// SPANISA 2-COLUMN LIVE PREVIEW + PALETTE SYNC
(function() {
  const SIDE = ['skill', 'language', 'certif', 'award', 'honour', 'interest', 'refer'];
  const isSide = (t) => SIDE.some((k) => (t || '').toLowerCase().includes(k));
  const getTpl = () => (document.querySelector('input[name="cvTemplate"]:checked') || {}).value || '';
  const initials = (n) => {
    const p = (n || 'Your Name').trim().split(/\s+/);
    return ((p[0]?.[0] || 'S') + (p[1]?.[0] || '')).toUpperCase();
  };

  function makeBars(sec) {
    const h = sec.querySelector('.cv-section-title, h2, h3');
    if (!h || !h.textContent.toLowerCase().includes('skill')) return;
    let items = Array.from(sec.querySelectorAll('li, .cv-skill-tag, .skill-pill, span'))
      .map((e) => e.textContent.trim()).filter((t) => t && t !== h.textContent && t.length < 48);
    if (!items.length && sec.querySelector('p')) {
      items = sec.querySelector('p').textContent.split(/[,•|·]/).map((s) => s.trim()).filter(Boolean);
    }
    items = Array.from(new Set(items)).slice(0, 10);
    if (!items.length) return;
    const w = [95, 90, 88, 92, 85, 89, 86, 91];
    const box = document.createElement('div');
    box.className = 'sp-bars';
    items.forEach((sk, i) => {
      const pct = w[i % w.length];
      box.innerHTML += `<div class="sp-bar-row"><div class="sp-bar-lbl"><span>${sk}</span></div><div class="sp-bar-bg"><div class="sp-bar-fill" style="width:${pct}%"></div></div></div>`;
    });
    Array.from(sec.children).forEach((c) => { if (c !== h) c.remove(); });
    sec.appendChild(box);
  }

  function render2Col() {
    const paper = document.getElementById('cv-paper');
    const tpl = getTpl();
    if (!paper || (tpl !== 'pro-sidebar' && tpl !== 'asymmetric-split')) return;
    if (paper.querySelector('.sp-grid-sidebar, .sp-grid-split')) return;

    const name = (paper.querySelector('.cv-name, h1')?.textContent || 'Your Name').trim();
    const contactTxt = paper.querySelector('.cv-contact, .cv-header-contact')?.textContent || '';
    const contacts = contactTxt.split(/[•|·]/).map((s) => s.trim()).filter(Boolean);
    // 1. Grab uploaded photo directly from existing rendered paper/preview DOM first
    const domImg = paper.querySelector('img[src^="data:image"], img[src^="blob:"], img[src^="http"]') ||
                   document.querySelector('#photo-preview img[src^="data:image"], .photo-preview img[src^="data:image"]');
    let pic = domImg ? domImg.getAttribute('src') : '';
    const role = '';
    // 2. Fallback: scan all localStorage keys for saved draft photo & role
    for (let i = 0; i < localStorage.length; i++) {
      try {
        const val = localStorage.getItem(localStorage.key(i)) || '';
        if (!val.startsWith('{')) continue;
        const d = JSON.parse(val);
        if (!pic) {
          pic = d.photoDataUrl || d.profilePhoto || d.photo || d.avatar || d.image || '';
          if (!pic) {
            const found = Object.values(d).find((v) => typeof v === 'string' && v.startsWith('data:image'));
            if (found) pic = found;
          }
        }
        if (!role) role = d.targetRole || d.jobTitle || '';
      } catch (e) {}
    }

    const av = document.createElement('div');
    av.className = 'sp-round-pic';
    if (pic.startsWith('data:image')) av.innerHTML = `<img src="${pic}" alt="${name}" />`;
    else { av.classList.add('sp-round-initials'); av.textContent = initials(name); }

    const sideSecs = [], mainSecs = [];
    paper.querySelectorAll('.cv-section, section').forEach((sec) => {
      const clone = sec.cloneNode(true);
      const h = clone.querySelector('.cv-section-title, h2, h3');
      if (h && isSide(h.textContent)) { makeBars(clone); sideSecs.push(clone); }
      else mainSecs.push(clone);
    });
    if (!sideSecs.length && !mainSecs.length) return;

    const wrap = document.createElement('div');
    if (tpl === 'pro-sidebar') {
      wrap.className = 'sp-grid-sidebar';
      const aside = document.createElement('aside');
      aside.className = 'sp-side';
      aside.appendChild(av);
      aside.innerHTML += `<div class="sp-id"><h1 class="cv-name">${name}</h1></div>` +
        (contacts.length ? `<div class="sp-contacts">${contacts.map((c) => `<span>${c}</span>`).join('')}</div>` : '');
      sideSecs.forEach((s) => aside.appendChild(s));
      const main = document.createElement('div');
      main.className = 'sp-main';
      mainSecs.forEach((m) => main.appendChild(m));
      wrap.append(aside, main);
    } else {
      wrap.className = 'sp-grid-split';
      const head = document.createElement('header');
      head.className = 'sp-banner';
      head.appendChild(av);
      head.innerHTML += `<div class="sp-banner-info"><h1 class="cv-name">${name}</h1>` +
        (contacts.length ? `<div class="sp-banner-contacts">${contacts.map((c) => `<span>${c}</span>`).join('')}</div>` : '') + `</div>`;
      const cols = document.createElement('div');
      cols.className = 'sp-split-cols';
      const main = document.createElement('div');
      main.className = 'sp-main';
      mainSecs.forEach((m) => main.appendChild(m));
      const aside = document.createElement('aside');
      aside.className = 'sp-side';
      sideSecs.forEach((s) => aside.appendChild(s));
      cols.append(main, aside);
      wrap.append(head, cols);
    }
    paper.innerHTML = '';
    paper.appendChild(wrap);
  }

  const boot = () => {
    const p = document.getElementById('cv-paper');
    if (!p) return;
    new MutationObserver(render2Col).observe(p, { childList: true });
    render2Col();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();

// ============================================================================
// GROUP INDIVIDUAL CV ENTRIES INTO UNBREAKABLE PRINT CHUNKS (ZERO ORPHANS, v66)
// ============================================================================
(function initOrphanChunkGuard() {
  function groupEntryChunks() {
    const paper = document.getElementById('cv-paper');
    if (!paper) return;

    paper.querySelectorAll('.cv-section').forEach(function(sec) {
      if (sec.dataset.chunksGrouped === '1') return;

      // If builder.js already uses .cv-entry / .cv-item wrappers, mark them as unbreakable chunks
      const existingEntries = sec.querySelectorAll('.cv-entry, .cv-item, .cv-ref-item');
      if (existingEntries.length) {
        existingEntries.forEach(function(el) { el.classList.add('sp-chunk'); });
        sec.dataset.chunksGrouped = '1';
        return;
      }

      // Otherwise group flat sibling elements (title line + date/issuer/bullets) into .sp-chunk cards
      const titleEl = sec.querySelector('.cv-section-title, h2, h3');
      const children = Array.from(sec.children).filter(function(c) { return c !== titleEl; });
      if (children.length < 2) return;

      // Detect start of a new item (bold title block / .cv-entry-head / strong first child)
      const isItemStart = function(el) {
        if (el.classList.contains('sp-bars') || el.classList.contains('sp-bar-row')) return false;
        if (el.matches('.cv-entry-head, .cv-item-title, h3, h4')) return true;
        const first = el.firstElementChild;
        return !!(first && (first.tagName === 'STRONG' || first.tagName === 'B'));
      };

      const groups = [];
      let current = [];
      children.forEach(function(el) {
        if (isItemStart(el) && current.length) {
          groups.push(current);
          current = [el];
        } else {
          current.push(el);
        }
      });
      if (current.length) groups.push(current);

      if (groups.length > 1) {
        groups.forEach(function(grp) {
          const box = document.createElement('div');
          box.className = 'sp-chunk';
          sec.insertBefore(box, grp[0]);
          grp.forEach(function(node) { box.appendChild(node); });
        });
      }
      sec.dataset.chunksGrouped = '1';
    });
  }

  function bootChunkGuard() {
    const paper = document.getElementById('cv-paper');
    if (!paper) return;
    new MutationObserver(groupEntryChunks).observe(paper, { childList: true, subtree: true });
    groupEntryChunks();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootChunkGuard);
  } else {
    bootChunkGuard();
  }
})();

// ============================================================================
// STEP 2 & 3 FLOATING "← Back" + BORDERLESS GOLD EDIT + TEMPLATE SYNC (v72)
// ============================================================================
(function initSpaniSaStepFloaterAndTemplates() {
  function switchWizardStep(targetStep) {
    const pill = document.querySelector('.step-pill[data-step="' + targetStep + '"]');
    if (pill) {
      pill.click();
    } else if (typeof goToStep === 'function') {
      goToStep(targetStep);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setupFloatersAndEditBtn() {
    [
      { barId: 'step-2-floating-bar', targetStep: 1 },
      { barId: 'step-3-floating-bar', targetStep: 2 }
    ].forEach(function(cfg) {
      const bar = document.getElementById(cfg.barId);
      if (!bar || bar.querySelector('.sp-floater-back-btn')) return;

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'sp-floater-back-btn';
      backBtn.setAttribute('aria-label', 'Back to step ' + cfg.targetStep);
      backBtn.textContent = '← Back';

      backBtn.addEventListener('click', function(ev) {
        ev.preventDefault();
        ev.stopPropagation();
        switchWizardStep(cfg.targetStep);
      });

      bar.insertBefore(backBtn, bar.firstChild);
    });

    const editBtn = document.getElementById('edit-details-btn');
    if (editBtn) editBtn.classList.add('sp-gold-edit-btn');
  }

  // Ensure template and palette changes always refresh #cv-paper cleanly
  document.addEventListener('change', function(e) {
    if (e.target && (e.target.name === 'cvTemplate' || e.target.name === 'cvPalette')) {
      const paper = document.getElementById('cv-paper');
      if (paper && e.target.name === 'cvTemplate') {
        paper.className = 'cv-paper template-' + e.target.value;
      }
      if (typeof renderPreviewAndOrder === 'function') {
        renderPreviewAndOrder();
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupFloatersAndEditBtn);
  } else {
    setupFloatersAndEditBtn();
  }
})();


// ============================================================================
// SYNC BORDERLESS HERITAGE GOLD (#D4A843) ON DYNAMIC ADD BUTTONS & ATS BADGE (v78)
// ============================================================================
(function syncGoldAddButtonsAndBadges() {
  function applyGoldStyle(el) {
    el.style.setProperty('background', '#D4A843', 'important');
    el.style.setProperty('background-color', '#D4A843', 'important');
    el.style.setProperty('color', '#1C1917', 'important');
    el.style.setProperty('border', 'none', 'important');
    el.style.setProperty('box-shadow', 'none', 'important');
    el.style.setProperty('font-weight', '800', 'important');
  }

  function scanAndApply() {
    document.querySelectorAll('button, span').forEach(function(el) {
      const txt = (el.textContent || '').trim();
      if (el.tagName === 'BUTTON' && /^\+\s*Add/i.test(txt)) {
        applyGoldStyle(el);
        el.style.setProperty('border-radius', '10px', 'important');
      } else if (el.tagName === 'SPAN' && /^ATS-Friendly$/i.test(txt)) {
        applyGoldStyle(el);
        el.style.setProperty('border-radius', '999px', 'important');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scanAndApply);
  } else {
    scanAndApply();
  }
  document.addEventListener('click', function() {
    setTimeout(scanAndApply, 50);
  });
})();


// ============================================================================
// SEPARATE REMOVABLE SKILL CHIPS + CLEAN 2ND-TAP DESELECT (v84)
// ============================================================================
(function fixSeparateSkillChipsAndToggle() {
  function parseSkills(raw) {
    return String(raw || '')
      .split(/\r?\n|,+/)
      .map(function(s) { return s.trim(); })
      .filter(Boolean);
  }

  function formatSkills(list) {
    return list.join('\n');
  }

  function findSkillsInput() {
    return document.getElementById('skills-input') ||
           document.querySelector('textarea[name="skills"], input[name="skills"]');
  }

  function findChipsHost(inputEl) {
    if (!inputEl) return null;
    var host = document.getElementById('skills-chips-container') ||
               document.querySelector('.skill-chips-row');
    if (!host) {
      host = document.createElement('div');
      host.id = 'skills-chips-container';
      host.className = 'skill-chips-row';
      inputEl.insertAdjacentElement('afterend', host);
    }
    return host;
  }

  function renderSeparateChipsAndSyncPills() {
    var inputEl = findSkillsInput();
    if (!inputEl) return;
    var skills = parseSkills(inputEl.value);
    var lowerSet = new Set(skills.map(function(s) { return s.toLowerCase(); }));

    // Render each skill in its own separate pill with its own X button
    var host = findChipsHost(inputEl);
    if (host) {
      host.innerHTML = '';
      skills.forEach(function(skill, idx) {
        var chip = document.createElement('span');
        chip.className = 'skill-chip';

        var label = document.createElement('span');
        label.textContent = skill;

        var removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'skill-chip-remove';
        removeBtn.setAttribute('aria-label', 'Remove ' + skill);
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', function(e) {
          e.preventDefault();
          e.stopPropagation();
          var next = parseSkills(inputEl.value).filter(function(_, i) { return i !== idx; });
          inputEl.value = formatSkills(next);
          inputEl.dispatchEvent(new Event('input', { bubbles: true }));
          inputEl.dispatchEvent(new Event('change', { bubbles: true }));
          renderSeparateChipsAndSyncPills();
        });

        chip.appendChild(label);
        chip.appendChild(removeBtn);
        host.appendChild(chip);
      });
    }

    // Sync active/inactive state of suggested skill pills
    var card = inputEl.closest('.step-card');
    if (card) {
      var suggBox = card.querySelector('div[style*="background"]');
      if (suggBox) {
        suggBox.style.setProperty('border', 'none', 'important');
        suggBox.querySelectorAll('button[type="button"]').forEach(function(btn) {
          var txt = (btn.textContent || '').trim();
          if (!txt) return;
          var isSelected = lowerSet.has(txt.toLowerCase());
          if (isSelected) {
            btn.classList.add('active', 'is-selected');
            btn.style.setProperty('background-color', '#1C1917', 'important');
            btn.style.setProperty('color', '#FFFFFF', 'important');
          } else {
            btn.classList.remove('active', 'is-selected');
            btn.style.setProperty('background-color', '#FFFFFF', 'important');
            btn.style.setProperty('color', '#111111', 'important');
          }
        });
      }
    }
  }

  function initSkillToggleOverride() {
    var inputEl = findSkillsInput();
    if (!inputEl) return;

    // Normalize any existing comma-separated skills into one-per-line immediately
    var initial = parseSkills(inputEl.value);
    if (initial.length > 0 && inputEl.value.indexOf(',') !== -1) {
      inputEl.value = formatSkills(initial);
    }

    inputEl.addEventListener('input', renderSeparateChipsAndSyncPills);

    // Intercept clicks on Suggested Skills pills in capture phase so 1st tap adds & 2nd tap cleanly deselects
    var card = inputEl.closest('.step-card');
    if (card) {
      card.addEventListener('click', function(e) {
        var btn = e.target.closest('button[type="button"]');
        if (!btn) return;
        if (btn.classList.contains('skill-chip-remove')) return;
        if (btn.closest('#skills-chips-container') || btn.closest('.skill-chips-row')) return;

        var suggBox = btn.closest('div[style*="background"]');
        if (!suggBox) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        var skillName = (btn.textContent || '').trim();
        if (!skillName) return;

        var current = parseSkills(inputEl.value);
        var existingIdx = current.findIndex(function(s) {
          return s.toLowerCase() === skillName.toLowerCase();
        });

        if (existingIdx !== -1) {
          // 2nd click -> deselect / remove!
          current.splice(existingIdx, 1);
        } else {
          // 1st click -> add!
          current.push(skillName);
        }

        inputEl.value = formatSkills(current);
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
        renderSeparateChipsAndSyncPills();
      }, true);
    }

    renderSeparateChipsAndSyncPills();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSkillToggleOverride);
  } else {
    initSkillToggleOverride();
  }
  document.addEventListener('click', function() {
    setTimeout(renderSeparateChipsAndSyncPills, 60);
  });
})();


// ============================================================================
// OVERRIDE EXISTING CHIP CONTAINER WITH SEPARATE #85CED1 CHIPS (v85)
// ============================================================================
(function enforceSeparateAquaSkillChips() {
  function splitSkillsSmart(raw) {
    return String(raw || '')
      .split(/\r?\n|,(?![^(]*\))/)
      .map(function(s) { return s.trim(); })
      .filter(Boolean);
  }

  function renderAllSkillChipContainers() {
    var inputEl = document.getElementById('skills-input') ||
                  document.querySelector('textarea[name="skills"], input[name="skills"]');
    if (!inputEl) return;

    var card = inputEl.closest('.step-card');
    if (!card) return;

    // Remove any duplicate chip containers so only one clean container sits directly after the textarea
    var containers = Array.from(card.querySelectorAll('#skills-chips-container, .skill-chips-row, [id*="skill"][id*="chip"], [class*="skill"][class*="chip"]'))
      .filter(function(el) { return el.tagName === 'DIV'; });

    var host = containers[0];
    for (var i = 1; i < containers.length; i++) {
      containers[i].remove();
    }
    if (!host) {
      host = document.createElement('div');
      host.id = 'skills-chips-container';
      host.className = 'skill-chips-row';
      inputEl.insertAdjacentElement('afterend', host);
    }

    var skills = splitSkillsSmart(inputEl.value);
    host.innerHTML = '';

    skills.forEach(function(skill, idx) {
      var chip = document.createElement('span');
      chip.className = 'skill-chip';

      var lbl = document.createElement('span');
      lbl.textContent = skill;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-chip-remove';
      btn.setAttribute('aria-label', 'Remove ' + skill);
      btn.textContent = '×';
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        var updated = splitSkillsSmart(inputEl.value).filter(function(_, j) { return j !== idx; });
        inputEl.value = updated.join('\n');
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
        renderAllSkillChipContainers();
      });

      chip.appendChild(lbl);
      chip.appendChild(btn);
      host.appendChild(chip);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderAllSkillChipContainers);
  } else {
    renderAllSkillChipContainers();
  }
  document.addEventListener('input', function(e) {
    if (e.target && (e.target.id === 'skills-input' || e.target.name === 'skills')) {
      setTimeout(renderAllSkillChipContainers, 10);
    }
  });
  document.addEventListener('click', function() {
    setTimeout(renderAllSkillChipContainers, 80);
  });
})();
